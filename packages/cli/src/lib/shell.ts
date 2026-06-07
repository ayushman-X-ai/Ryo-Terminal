/**
 * Cross-platform shell execution.
 *
 * On Unix (macOS/Linux): spawns `bash -c <command>`
 * On Windows: spawns `cmd.exe /c <command>`
 *
 * This is the only place in the codebase that knows about OS-specific shells.
 */

const IS_WINDOWS = process.platform === "win32";

/**
 * Get the shell command and arguments for the current platform.
 */
export function getShellCommand(): [string, string[]] {
  if (IS_WINDOWS) {
    // cmd.exe /c runs the command and exits
    return ["cmd.exe", ["/c"]];
  }
  return ["bash", ["-c"]];
}

/**
 * Detect if a given binary is available on the system PATH.
 */
export function isBinaryAvailable(name: string): boolean {
  const found = Bun.which(name);
  return found !== null;
}
