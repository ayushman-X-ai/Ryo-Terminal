import { createHash } from "crypto";
import { createReadStream } from "fs";

/**
 * Compute the SHA256 hex digest of a file.
 */
export function computeSHA256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

/**
 * Fetch a .sha256 checksum file and extract the hex hash.
 * Expected format (single line): "<sha256hex>  <filename>"
 */
export async function fetchChecksum(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Failed to fetch checksum: HTTP ${response.status} ${response.statusText}`
    );
  }
  const text = await response.text();
  const match = text.match(/^([a-f0-9]{64})\s+/);
  if (!match) {
    throw new Error("Invalid checksum file format — expected '<sha256>  <filename>'");
  }
  return match[1];
}

/**
 * Download a binary, verify it against its .sha256 checksum file,
 * and return the file path.
 *
 * @param {string} binaryUrl  - URL to the binary
 * @param {string} checksumUrl - URL to the .sha256 checksum file
 * @param {string} destPath   - Local path to save the binary to
 * @returns {Promise<string>} The destination path on success
 */
export async function downloadWithVerification(binaryUrl, checksumUrl, destPath) {
  // Fetch the expected checksum first
  const expectedHash = await fetchChecksum(checksumUrl);

  // Download the binary
  const response = await fetch(binaryUrl);
  if (!response.ok) {
    throw new Error(
      `Download failed: HTTP ${response.status} ${response.statusText}`
    );
  }

  // Stream to file while computing SHA256
  const { writeFile, unlink } = await import("fs/promises");
  const buffer = Buffer.from(await response.arrayBuffer());
  await writeFile(destPath, buffer);

  // Verify
  const actualHash = await computeSHA256(destPath);
  if (expectedHash !== actualHash) {
    await unlink(destPath).catch(() => {});
    throw new Error(
      `Checksum mismatch!\n  Expected: ${expectedHash}\n  Got:      ${actualHash}`
    );
  }

  return destPath;
}
