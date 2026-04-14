/**
 * Run Drizzle push using DATABASE_URL from environment or repo `.env`.
 */
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { loadDotEnv } from "./load-dotenv.mjs";

const root = path.resolve(fileURLToPath(import.meta.url), "..", "..");
loadDotEnv(root);

if (!process.env.DATABASE_URL?.trim()) {
  console.error(
    "[db-push] Set DATABASE_URL or create `.env` (see `.env.example`).",
  );
  process.exit(1);
}

execSync("pnpm --filter @workspace/db push", {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});
