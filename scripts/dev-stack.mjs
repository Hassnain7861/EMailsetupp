/**
 * Starts api-server + campaign-workspace with matching ports (default API 3000, UI 5173).
 * Requires: DATABASE_URL, pnpm, Node 20+.
 *
 * Usage (from repo `bulk-mailer/`):
 *   set DATABASE_URL=postgresql://user:pass@localhost:5432/db && pnpm dev
 * PowerShell:
 *   $env:DATABASE_URL="postgresql://..."; pnpm dev
 */
import { spawn, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(fileURLToPath(import.meta.url), "..", "..");

if (!process.env.DATABASE_URL?.trim()) {
  console.error(
    "[dev-stack] Set DATABASE_URL to your Postgres connection string, then run again.\n" +
      "Example: postgresql://bulk:secret@localhost:5433/bulk_mailer",
  );
  process.exit(1);
}

const apiPort = process.env.API_STACK_PORT || "3000";
const webPort = process.env.PORT || "5173";

const shared = {
  ...process.env,
  API_PORT: apiPort,
  VITE_API_PORT: apiPort,
};

const apiEnv = {
  ...shared,
  NODE_ENV: "development",
  PORT: apiPort,
};

const webEnv = {
  ...shared,
  PORT: webPort,
  BASE_PATH: "/",
};

console.info(
  `[dev-stack] Building api-server, then starting API :${apiPort} + Vite :${webPort} (VITE_API_PORT=${apiPort})`,
);

execSync("pnpm --filter @workspace/api-server run build", {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});

function run(cmd, env) {
  return spawn(cmd, {
    cwd: root,
    stdio: "inherit",
    shell: true,
    env,
  });
}

const api = run("pnpm --filter @workspace/api-server run start", apiEnv);
const web = run("pnpm --filter @workspace/campaign-workspace run dev", webEnv);

function shutdown(code = 0) {
  try {
    api.kill("SIGTERM");
  } catch {
    /* ignore */
  }
  try {
    web.kill("SIGTERM");
  } catch {
    /* ignore */
  }
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

api.on("exit", (code) => {
  if (code !== 0 && code !== null) {
    console.error(`[dev-stack] api-server exited with ${code}`);
    try {
      web.kill("SIGTERM");
    } catch {
      /* ignore */
    }
    process.exit(code ?? 1);
  }
});

web.on("exit", (code) => {
  if (code !== 0 && code !== null) {
    console.error(`[dev-stack] campaign-workspace exited with ${code}`);
    try {
      api.kill("SIGTERM");
    } catch {
      /* ignore */
    }
    process.exit(code ?? 1);
  }
});
