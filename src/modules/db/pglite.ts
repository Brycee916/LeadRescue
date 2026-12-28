import { PGlite } from "@electric-sql/pglite";
import fs from "fs";
import path from "path";
import { seedDemoWorkspaceIfEmpty } from "./seed";

export interface QueryResult<TRow = Record<string, unknown>> {
  rows: TRow[];
  affectedRows?: number;
}

export interface SqlExecutor {
  query<TRow = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<QueryResult<TRow>>;
  exec(sql: string): Promise<unknown>;
}

declare global {
  var __leadRescuePgPromise: Promise<PGlite> | undefined;
  var __leadRescuePgMutex: Promise<unknown> | undefined;
}

function enqueueOnMutex<T>(task: () => Promise<T>): Promise<T> {
  const prev = globalThis.__leadRescuePgMutex ?? Promise.resolve();
  const next = prev.then(task, task);
  globalThis.__leadRescuePgMutex = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function resolveDataDir(): string {
  const override = process.env.LEADRESCUE_PGDATA_DIR?.trim();
  if (override) return override;
  const dir = path.join(process.cwd(), ".data", "pglite");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function initPgInstance(dataDir: string): Promise<PGlite> {
  const pg =
    dataDir === "memory://"
      ? new PGlite({ relaxedDurability: true })
      : new PGlite(dataDir);
  await pg.waitReady;

  const migrationPath = path.join(
    process.cwd(),
    "supabase",
    "migrations",
    "0001_initial_schema_and_rls.sql"
  );
  const migrationSql = fs.readFileSync(migrationPath, "utf8");
  await pg.exec(migrationSql);

  if (process.env.LEADRESCUE_SKIP_SEED !== "true") {
    await seedDemoWorkspaceIfEmpty(pg);
  }

  return pg;
}

export async function getPg(): Promise<PGlite> {
  if (!globalThis.__leadRescuePgPromise) {
    const dataDir = resolveDataDir();
    globalThis.__leadRescuePgPromise = initPgInstance(dataDir).catch((err) => {
      globalThis.__leadRescuePgPromise = undefined;
      throw err;
    });
  }
  return globalThis.__leadRescuePgPromise;
}

/**
 * Creates a clean isolated in-memory Postgres instance with full schema & RLS for automated tests.
 */
export async function createIsolatedTestPg(options?: { seedDemo?: boolean }): Promise<PGlite> {
  const pg = new PGlite();
  await pg.waitReady;
  const migrationPath = path.join(
    process.cwd(),
    "supabase",
    "migrations",
    "0001_initial_schema_and_rls.sql"
  );
  const migrationSql = fs.readFileSync(migrationPath, "utf8");
  await pg.exec(migrationSql);
  if (options?.seedDemo) {
    await seedDemoWorkspaceIfEmpty(pg);
  }
  return pg;
}

/**
 * Executes queries inside a serialized transaction scoped to `ROLE authenticated` and
 * `auth.uid() = userId`, enforcing PostgreSQL Row Level Security policies identically to Supabase.
 */
export async function withUserRls<T>(
  userId: string,
  fn: (tx: SqlExecutor) => Promise<T>,
  pgOverride?: PGlite
): Promise<T> {
  const runTx = async () => {
    const pg = pgOverride ?? (await getPg());
    return pg.transaction(async (tx) => {
      await tx.query("SET LOCAL ROLE authenticated;");
      await tx.query("SELECT set_config('request.jwt.claim.sub', $1, true);", [userId]);
      return fn(tx as unknown as SqlExecutor);
    });
  };
  return pgOverride ? runTx() : enqueueOnMutex(runTx);
}

/**
 * Executes server-only administrative/webhook operations under `ROLE service_role` (BYPASSRLS).
 * Never invoke with untrusted client parameters without explicit server authorization checks.
 */
export async function withServiceRole<T>(
  fn: (tx: SqlExecutor) => Promise<T>,
  pgOverride?: PGlite
): Promise<T> {
  const runTx = async () => {
    const pg = pgOverride ?? (await getPg());
    return pg.transaction(async (tx) => {
      await tx.query("SET LOCAL ROLE service_role;");
      return fn(tx as unknown as SqlExecutor);
    });
  };
  return pgOverride ? runTx() : enqueueOnMutex(runTx);
}
