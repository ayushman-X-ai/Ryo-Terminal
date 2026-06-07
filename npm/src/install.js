#!/usr/bin/env node

/**
 * RYO Terminal — binary installer
 *
 * Runs during `npm install -g @ryo/cli` (postinstall hook).
 * Downloads the correct platform binary from GitHub Releases,
 * verifies its SHA256 checksum, and installs it to ~/.ryo/bin/.
 *
 * Also exported so bin/ryo.js can call it on first run
 * (e.g. if postinstall was skipped via --ignore-scripts).
 */

import { mkdir, writeFile } from "fs/promises";
import { existsSync } from "fs";
import { chmod } from "fs/promises";
import { join } from "path";
import { fileURLToPath } from "url";

import { getInstallDir, getBinaryPath, getVersionFilePath } from "./paths.js";
import { detect } from "./platform.js";
import { downloadWithVerification } from "./checksum.js";

const REPO = "ayushman-X-ai/Ryo-Terminal";

function githubReleaseUrl(tag, assetName) {
  return `https://github.com/${REPO}/releases/download/${tag}/${assetName}`;
}

export default async function install() {
  const binaryPath = getBinaryPath();
  const installDir = getInstallDir();

  // ── Already installed? ──────────────────────────────────────
  if (existsSync(binaryPath)) {
    console.log(`  RYO is already installed at ${binaryPath}`);
    console.log(`  Run 'ryo' to start, or 'ryo update' to check for updates.\n`);
    return;
  }

  // ── Detect platform ─────────────────────────────────────────
  let platform;
  try {
    platform = detect();
  } catch (err) {
    console.error(`  ${err.message}`);
    process.exit(1);
  }

  console.log(`\n  Installing RYO Terminal for ${platform.os} (${platform.arch})...\n`);

  // ── Get latest release ──────────────────────────────────────
  let release;
  try {
    const res = await fetch(
      `https://api.github.com/repos/${REPO}/releases/latest`,
      { headers: { "User-Agent": "ryo-installer" } }
    );
    if (!res.ok) {
      throw new Error(`GitHub API responded with HTTP ${res.status}`);
    }
    release = await res.json();
  } catch (err) {
    console.error(`  Could not fetch latest release: ${err.message}`);
    console.error(`  Check your internet connection and try again.\n`);
    process.exit(1);
  }

  const tag = release.tag_name;
  console.log(`  Latest release: ${tag}`);

  // ── Build download URLs ─────────────────────────────────────
  const binaryUrl = githubReleaseUrl(tag, platform.assetName);
  const checksumUrl = githubReleaseUrl(tag, `${platform.assetName}.sha256`);

  // ── Download & verify ───────────────────────────────────────
  console.log(`  Downloading: ${platform.assetName}`);

  try {
    await mkdir(installDir, { recursive: true });
    await downloadWithVerification(binaryUrl, checksumUrl, binaryPath);
  } catch (err) {
    console.error(`\n  Installation failed: ${err.message}\n`);
    process.exit(1);
  }

  // ── Make executable (Unix) ──────────────────────────────────
  if (process.platform !== "win32") {
    await chmod(binaryPath, 0o755);
  }

  // ── Write version file ──────────────────────────────────────
  const version = tag.replace(/^v/, "");
  await writeFile(getVersionFilePath(), version + "\n");

  console.log(`  Installed to: ${binaryPath}\n`);
  console.log(`  Start RYO:`);
  console.log(`    ryo\n`);
}

// ── Auto-run when executed directly (postinstall) ─────────────
const isDirectRun =
  process.argv[1] &&
  (process.argv[1] === fileURLToPath(import.meta.url) ||
    process.argv[1].endsWith("install.js"));

if (isDirectRun) {
  install();
}
