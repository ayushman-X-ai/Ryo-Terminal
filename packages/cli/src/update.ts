/**
 * RYO Terminal — Self-update module
 *
 * Compiled into the binary so `ryo update` works across all
 * distribution methods (npm, Homebrew, Scoop, curl|sh).
 *
 * The current version is injected at compile time via
 * `bun build --define.RYO_VERSION` so this module knows
 * which version is running without reading any file.
 */

import { createHash } from "crypto";
import { writeFile, unlink, rename, readdir } from "fs/promises";
import { existsSync, chmodSync } from "fs";
import { homedir } from "os";
import { join } from "path";

// ── Compile-time constant ─────────────────────────────────────
// Injected by `bun build --compile --define.RYO_VERSION="\"2.0.0\""`.
// Falls back safely in dev mode (where RYO_VERSION is undefined).
declare const RYO_VERSION: string | undefined;
const CURRENT_VERSION =
  typeof RYO_VERSION !== "undefined" ? RYO_VERSION : "0.0.0";

// ── Constants ─────────────────────────────────────────────────
const REPO = "ayushman-X-ai/Ryo-Terminal";
const HOME = homedir();
const INSTALL_DIR = join(HOME, ".ryo", "bin");
const VERSION_FILE = join(HOME, ".ryo", ".version");
const BINARY_NAME = process.platform === "win32" ? "ryo.exe" : "ryo";
const BINARY_PATH = join(INSTALL_DIR, BINARY_NAME);

// ── Semver helpers ────────────────────────────────────────────
function parseVersion(v: string) {
  const s = v.replace(/^v/, "");
  const [major = 0, minor = 0, patch = 0] = s.split(".").map(Number);
  return { major, minor, patch };
}

function isGreaterThan(a: string, b: string) {
  const va = parseVersion(a);
  const vb = parseVersion(b);
  if (va.major !== vb.major) return va.major > vb.major;
  if (va.minor !== vb.minor) return va.minor > vb.minor;
  return va.patch > vb.patch;
}

// ── Platform detection ────────────────────────────────────────
function detectPlatform() {
  const osMap: Record<string, string> = {
    win32: "windows",
    darwin: "macos",
    linux: "linux",
  };
  const archMap: Record<string, string> = {
    x64: "x86_64",
    arm64: "aarch64",
  };

  const os = osMap[process.platform];
  if (!os) throw new Error(`Unsupported OS: ${process.platform}`);

  const arch = archMap[process.arch];
  if (!arch) throw new Error(`Unsupported arch: ${process.arch}`);

  return {
    os,
    arch,
    assetName: os === "windows" ? "ryo.exe" : `ryo-${os}-${arch}`,
  };
}

// ── SHA256 ────────────────────────────────────────────────────
async function computeSHA256(data: Buffer): Promise<string> {
  return createHash("sha256").update(data).digest("hex");
}

async function downloadBuffer(url: string): Promise<Buffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

// ── GitHub API ────────────────────────────────────────────────
async function fetchLatestRelease() {
  const response = await fetch(
    `https://api.github.com/repos/${REPO}/releases/latest`,
    { headers: { "User-Agent": "ryo-update" } },
  );
  if (!response.ok) {
    throw new Error(`GitHub API: HTTP ${response.status}`);
  }
  return response.json() as Promise<{ tag_name: string }>;
}

// ── Main update logic ─────────────────────────────────────────
async function performUpdate(latestTag: string): Promise<void> {
  const platform = detectPlatform();
  const tag = latestTag.replace(/^v/, "");

  console.log(`\n  Downloading RYO ${tag} (${platform.os}, ${platform.arch})...`);

  const binaryUrl = `https://github.com/${REPO}/releases/download/${latestTag}/${platform.assetName}`;
  const checksumUrl = `${binaryUrl}.sha256`;
  const tempPath = join(INSTALL_DIR, `.ryo.update-${Date.now()}`);

  // Ensure install dir exists
  await writeFile(VERSION_FILE, "").catch(() => {});
  // Actually create the directory
  const { mkdir } = await import("fs/promises");
  await mkdir(INSTALL_DIR, { recursive: true });

  // Download checksum file for expected hash
  let expectedHash: string | null = null;
  try {
    const checksumContent = await downloadBuffer(checksumUrl);
    const match = checksumContent.toString("utf-8").match(/^([a-f0-9]{64})\s+/);
    if (match) expectedHash = match[1];
  } catch {
    console.log("  Warning: could not fetch checksum. Skipping verification.");
  }

  // Download binary
  const binaryData = await downloadBuffer(binaryUrl);

  // Verify checksum
  if (expectedHash) {
    const actualHash = await computeSHA256(binaryData);
    if (expectedHash !== actualHash) {
      throw new Error(
        `Checksum mismatch!\n  Expected: ${expectedHash}\n  Got:      ${actualHash}`,
      );
    }
    console.log("  Checksum verified ✓");
  }

  // Write to temp location
  await writeFile(tempPath, binaryData);

  // Make executable (Unix)
  if (process.platform !== "win32") {
    chmodSync(tempPath, 0o755);
  }

  // Replace the running binary
  // On Unix: rename is atomic — running process keeps the old inode
  // On Windows: the running binary is locked (EBUSY), so rename old → .old first
  if (existsSync(BINARY_PATH)) {
    try {
      await unlink(BINARY_PATH);
    } catch (err: any) {
      // Windows: EBUSY means the file is in use — rename it away
      if (process.platform === "win32" && err.code === "EBUSY") {
        await rename(BINARY_PATH, BINARY_PATH + ".old");
      } else {
        throw err;
      }
    }
  }
  await rename(tempPath, BINARY_PATH);

  // Clean up any stale .old files from previous updates
  try {
    await unlink(BINARY_PATH + ".old");
  } catch {
    // Ignore — .old might not exist
  }

  // Write version file
  await writeFile(VERSION_FILE, tag + "\n");

  console.log(`\n  ✓ Updated to v${tag}`);
  console.log(`    Installed at: ${BINARY_PATH}\n`);
}

// ── Exported API ──────────────────────────────────────────────

/**
 * Check the GitHub API for a newer version.
 * Returns { available, currentVersion, latestVersion, tag }
 */
export async function checkForUpdate() {
  const release = await fetchLatestRelease();
  const latestTag = release.tag_name;
  const latestVersion = latestTag.replace(/^v/, "");

  return {
    available: isGreaterThan(latestVersion, CURRENT_VERSION),
    currentVersion: CURRENT_VERSION,
    latestVersion,
    tag: latestTag,
  };
}

/**
 * Run the full update: check → download → verify → replace.
 * Prints progress to stdout.
 */
export default async function runUpdate(): Promise<void> {
  // Clean up stale files from aborted or partial updates
  // (.ryo.update-* = partially downloaded binaries, .old = Windows leftovers)
  try {
    const files = await readdir(INSTALL_DIR);
    for (const file of files) {
      if (file.startsWith(".ryo.update-") || file.endsWith(".old")) {
        await unlink(join(INSTALL_DIR, file)).catch(() => {});
      }
    }
  } catch {
    // Install dir might not exist yet
  }

  console.log("\n  ── RYO Terminal Update ──");
  console.log(`  Current version: v${CURRENT_VERSION}\n`);

  if (CURRENT_VERSION === "0.0.0") {
    console.log("  (Development build — skipping version check)\n");
    return;
  }

  // Check GitHub for latest
  let info: Awaited<ReturnType<typeof checkForUpdate>>;
  try {
    info = await checkForUpdate();
  } catch (err) {
    console.error(`  Could not check for updates: ${(err as Error).message}\n`);
    process.exit(1);
  }

  console.log(`  Latest version:  ${info.tag}`);

  if (!info.available) {
    console.log("\n  ✓ You're on the latest version!\n");
    return;
  }

  console.log(`  Update available: v${info.currentVersion} → ${info.tag}\n`);

  try {
    await performUpdate(info.tag);
    console.log("  Restart RYO to use the new version.\n");
  } catch (err) {
    console.error(`\n  Update failed: ${(err as Error).message}\n`);
    process.exit(1);
  }
}

/**
 * Print the current version to stdout.
 */
export function printVersion(): void {
  if (CURRENT_VERSION !== "0.0.0") {
    console.log(`ryo v${CURRENT_VERSION}`);
  } else {
    console.log("ryo (development build)");
  }
}
