/**
 * Detect the user's operating system and CPU architecture,
 * then map to the correct GitHub Release asset name.
 */

const OS_MAP = {
  win32: "windows",
  darwin: "macos",
  linux: "linux",
};

const ARCH_MAP = {
  x64: "x86_64",
  arm64: "aarch64",
};

export function detect() {
  const os = process.platform;
  const arch = process.arch;

  const osName = OS_MAP[os];
  if (!osName) {
    throw new Error(`Unsupported operating system: ${os}`);
  }

  const archName = ARCH_MAP[arch];
  if (!archName) {
    throw new Error(`Unsupported architecture: ${arch}`);
  }

  const isWindows = os === "win32";

  // Asset name on GitHub Releases
  // Windows: ryo.exe (no suffix)
  // Others: ryo-{os}-{arch} (e.g. ryo-macos-aarch64, ryo-linux-x86_64)
  let assetName;
  if (isWindows) {
    assetName = "ryo.exe";
  } else {
    assetName = `ryo-${osName}-${archName}`;
  }

  return {
    os: osName,
    arch: archName,
    assetName,
    isWindows,
    isMacOS: os === "darwin",
    isLinux: os === "linux",
  };
}
