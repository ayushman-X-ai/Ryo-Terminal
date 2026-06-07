import { homedir } from "os";
import { join } from "path";

const RYO_HOME = join(homedir(), ".ryo");

/**
 * Resolve the binary install directory.
 * Override with the RYO_INSTALL_DIR environment variable.
 */
export function getInstallDir() {
  return process.env.RYO_INSTALL_DIR || join(RYO_HOME, "bin");
}

/**
 * Full path to the installed binary.
 */
export function getBinaryPath() {
  const name = process.platform === "win32" ? "ryo.exe" : "ryo";
  return join(getInstallDir(), name);
}

/**
 * Path to the .version file that stores the currently installed version.
 */
export function getVersionFilePath() {
  return join(RYO_HOME, ".version");
}

/**
 * Path to the RYO config directory (~/.ryo).
 */
export function getRyoHome() {
  return RYO_HOME;
}

/**
 * Temporary download path used during updates.
 * The binary is downloaded here first, verified, then atomically moved into place.
 */
export function getTempDownloadPath() {
  return join(getInstallDir(), `.ryo.download-${Date.now()}`);
}
