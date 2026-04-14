"use strict";
/**
 * Cross-platform preinstall: enforce pnpm and remove foreign lockfiles.
 */
const fs = require("fs");
const path = require("path");

const ua = process.env.npm_config_user_agent ?? "";
if (!ua.includes("pnpm/")) {
  console.error("Use pnpm instead");
  process.exit(1);
}

const root = path.resolve(__dirname, "..");
for (const name of ["package-lock.json", "yarn.lock"]) {
  const p = path.join(root, name);
  if (!fs.existsSync(p)) continue;
  try {
    fs.unlinkSync(p);
  } catch {
    /* ignore */
  }
}
