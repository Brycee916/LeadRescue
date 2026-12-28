import { spawn, execSync } from "node:child_process";
import fs from "node:fs";

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

async function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return;
    } catch {
      // still booting
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  fs.rmSync(".data/pglite-e2e", { recursive: true, force: true });
  fs.mkdirSync(".data", { recursive: true });
  const outFd = fs.openSync(".data/e2e-server.log", "w");
  const server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)],
    {
      stdio: ["ignore", outFd, outFd],
      windowsHide: true,
      env: { ...process.env, LEADRESCUE_PGDATA_DIR: ".data/pglite-e2e" },
    }
  );

  let exitCode = 1;
  try {
    await waitForServer(BASE_URL);
    const pw = spawn(
      process.execPath,
      ["node_modules/@playwright/test/cli.js", "test"],
      {
        stdio: "inherit",
        env: { ...process.env },
      }
    );
    exitCode = await new Promise((resolve) => {
      pw.on("close", (code) => resolve(code ?? 1));
    });
  } finally {
    if (server.pid) {
      try {
        if (process.platform === "win32") {
          execSync(`taskkill /PID ${server.pid} /T /F`, { stdio: "ignore" });
        } else {
          server.kill("SIGKILL");
        }
      } catch {
        // already exited
      }
    }
  }

  process.exit(exitCode);
}

main();
