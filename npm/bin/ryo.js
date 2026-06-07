#!/usr/bin/env node

/**
 * RYO Terminal — cross-platform binary launcher shim
 *
 * This is the `ryo` command. npm creates a symlink to this file
 * in the user's PATH when they run `npm install -g @ryo/cli`.
 *
 * Responsibilities:
 *   1. Check if the binary exists at ~/.ryo/bin/ryo
 *   2. If not, run the installer (first-run scenario)
 *   3. If "update" arg, run the updater
 *   4. Forward all other arguments to the binary
 */

import { existsSync } from "fs";
import { spawnSync } from "child_process";
import { getBinaryPath } from "../src/paths.js";

function log(msg) {
  process.stderr.write(msg + "\n");
}

async function ensureBinary() {
  const binaryPath = getBinaryPath();
  if (existsSync(binaryPath)) {
    return binaryPath;
  }

  // Binary not found — run the installer
  log("\n  RYO Terminal — first run detected. Installing binary...\n");
  const { default: install } = await import("../src/install.js");
  await install();

  if (!existsSync(binaryPath)) {
    log("  Error: binary was not installed successfully.\n");
    process.exit(1);
  }

  return binaryPath;
}

function launchBinary(binaryPath) {
  const result = spawnSync(binaryPath, process.argv.slice(2), {
    stdio: "inherit",
    windowsHide: true,
  });
  process.exit(result.status ?? 1);
}

// ── Main ──────────────────────────────────────────────────────
async function main() {
  const binaryPath = await ensureBinary();
  launchBinary(binaryPath);
}

main().catch((err) => {
  log(`  Error: ${err.message}`);
  process.exit(1);
});
