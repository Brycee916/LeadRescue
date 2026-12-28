# Architectural Decisions — LeadRescue

## ADR-001: Modular Monolith in Next.js App Router + TypeScript
- **Context:** Independent plumbing businesses need a fast, dependable missed-call inbox and consent-aware follow-up system with minimal operational overhead and $0 local development cost.
- **Decision:** Build a single TypeScript Next.js App Router repository with strict domain modules (`src/modules/*`) rather than separate frontend/backend microservices.
- **Consequences:** Shared Zod schemas and TypeScript types across API routes and server components, zero cross-service deployment cost, and straightforward local testing.

## ADR-002: Real Embedded PostgreSQL (`@electric-sql/pglite`) + Hosted Supabase Compatibility
- **Context:** The specification requires PostgreSQL UUID/timestamptz schema, real Supabase migrations, persisted records, and tested Row Level Security (RLS) across two businesses—while also requiring zero cloud account setup or spend to run demo mode and automated tests locally.
- **Decision:** Author standard Supabase SQL migrations (`supabase/migrations/0001_initial_schema_and_rls.sql`) with an idempotent `auth` schema shim (`auth.users`, `auth.uid()`, `authenticated` role) that runs unchanged on both embedded PostgreSQL (`@electric-sql/pglite` stored in `.data/pglite`) and hosted Supabase Postgres. Execute tenant queries inside `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub', userId, true);` transactions locally and via `@supabase/ssr` when hosted Supabase credentials are provided.
- **Consequences:** 100% genuine Postgres SQL and Postgres RLS policy enforcement during local development, Vitest RLS tests, and Playwright E2E tests, with zero external accounts required.

## ADR-003: Deterministic Rules & Templates Only (No LLM in MVP Runtime)
- **Context:** Runtime LLM calls add recurring API billing, latency, and compliance risk when messaging consumers.
- **Decision:** Do not include any Gemini, OpenAI, or Vertex AI SDK or runtime call. Use deterministic call-status mapping, explicit consent-state enums, exact opt-out keyword matching (`STOP`, `STOPALL`, `UNSUBSCRIBE`, `CANCEL`, `END`, `QUIT`, plus `HELP`), and approved business templates.
- **Consequences:** Zero AI inference cost and completely predictable, auditable messaging behavior.

## ADR-004: Strict Separation of Demo Mode vs. Dormant Live Mode
- **Context:** Simulated calls and automated tests must never trigger real telephony charges or message real phone numbers.
- **Decision:** Default `COMMUNICATIONS_PROVIDER=mock`, `LIVE_CALLS_ENABLED=false`, `LIVE_SMS_ENABLED=false`, and `GLOBAL_SMS_KILL_SWITCH=true`. Demo simulator endpoints (`/api/demo/*`) reject requests for `live` businesses, and `MockCommunicationsProvider` contains zero network transport code.
