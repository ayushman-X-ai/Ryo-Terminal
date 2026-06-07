#!/usr/bin/env node

/**
 * RYO Terminal — update command
 *
 * Checks GitHub Releases for a newer version and updates the
 * local binary if one is found.
 *
 * The binary itself should implement its own `ryo update` command.
 * This file serves as a fallback for:
 *   - Users running versions built without the self-update feature
 *   - The npm shim when the binary doesn't exist yet
 *
 * The actual `ryo update` command should eventually live inside
 * the compiled binary so it works across all distribution methods
 * (npm, Homebrew, Scoop, curl|sh, etc.).
 */

import { readFile, writeFile, chmod, unlink } from "fs/promises";
import { existsSync } from "fs";

import { getBinaryPath, getVersionFilePath } from "./paths.js";
import { detect } from "./platform.js";
import { downloadWithVerification } from "./checksum.js";

const REPO = "ayushman-X-ai/Ryo-Terminal";

function githubReleaseUrl(tag, assetName) {
  return `https://github.com/${REPO}/releases/download/${tag}/${assetName}`;
}

/**
 * Parse a version string to a comparable object.
 * Supports SemVer (2.0.0) and optional "v" prefix.
 */
function parseVersion(v) {
  const s = String(v).replace(/^v/, "");
  const parts = s.split(".").map(Number);
  return { major: parts[0] ?? 0, minor: parts[1] ?? 0, patch: parts[2] ?? 0 };
}

function isGreaterThan(a, b) {
  const va = parseVersion(a);
  const vb = parseVersion(b);
  if (va.major !== vb.major) return va.major > vb.major;
  if (va.minor !== vb.minor) return va.minor > vb.minor;
  return va.patch > vb.patch;
}

/**
 * Check the GitHub API for a newer release version.
 * Returns { available, currentVersion, latestVersion, tag }.
 */
export async function checkForUpdate() {
  // Read current version from ~/.ryo/.version
  let currentVersion = "0.0.0";
  try {
    currentVersion = (await readFile(getVersionFilePath(), "utf-8")).trim();
  } catch {
    // No version file — do nothing
  }

  // Fetch latest release from GitHub
  const res = await fetch(
    `https://api.github.com/repos/${REPO}/releases/latest`,
    { headers: { "User-Agent": "ryo-updater" } }
  );
  if (!res.ok) {
    throw new Error(`GitHub API responded with HTTP ${res.status}`);
  }
  const release = await res.json();
  const latestTag = release.tag_name;
  const latestVersion = latestTag.replace(/^v/, "");

  return {
    available: isGreaterThan(latestVersion, currentVersion),
    currentVersion,
    latestVersion,
    tag: latestTag,
  };
}

/**
 * Perform the update: download, verify, replace binary.
 */
export default async function update() {
  let platform;
  try {
    platform = detect();
  } catch (err) {
    console.error(`  ${err.message}`);
    process.exit(1);
  }

  // ── Check for update ────────────────────────────────────────
  console.log("  Checking for updates...\n");

  let info;
  try {
    info = await checkForUpdate();
  } catch (err) {
    console.error(`  Could not check for updates: ${err.message}\n`);
    process.exit(1);
  }

  console.log(`  Current: v${info.currentVersion}`);
  console.log(`  Latest:  ${info.tag}`);

  if (!info.available) {
    console.log("\n  You're on the latest version!\n");
    return;
  }

  // ── Download & verify ───────────────────────────────────────
  const binaryPath = getBinaryPath();
  const binaryUrl = githubReleaseUrl(info.tag, platform.assetName);
  const checksumUrl = githubReleaseUrl(info.tag, `${platform.assetName}.sha256`);

  console.log(`\n  Downloading RYO ${info.tag} (${platform.os}, ${platform.arch})...`);

  // Download to a temp path, then swap atomically
  const tempPath = binaryPath + ".update-tmp";

  try {
    await downloadWithVerification(binaryUrl, checksumUrl, tempPath);
  } catch (err) {
    console.error(`\n  Update failed: ${err.message}\n`);
    process.exit(1);
  }

  // ── Make executable (Unix) ──────────────────────────────────
  if (process.platform !== "win32") {
    await chmod(tempPath, 0o755);
  }

  // ── Replace old binary ──────────────────────────────────────
  // On Unix: rename is atomic
  // On Windows: must unlink first, then rename
  if (existsSync(binaryPath)) {
    await unlink(binaryPath);
  }
  // Rename temp → binary
  const { rename } = await import("fs/promises");
  await rename(tempPath, binaryPath);

  // ── Update version file ─────────────────────────────────────
  await writeFile(getVersionFilePath(), info.latestVersion + "\n");

  console.log(`  Updated to ${info.tag}\n`);
  console.log(`  Restart RYO to use the new version.\n`);
}
