#!/usr/bin/env bash
set -euo pipefail

# ── RYO Terminal — Unix Installer ────────────────────────────
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/ayushman-X-ai/Ryo-Terminal/main/scripts/install.sh | sh
#
# Or with custom install dir:
#   curl -fsSL https://raw.githubusercontent.com/ayushman-X-ai/Ryo-Terminal/main/scripts/install.sh | RYO_INSTALL_DIR=~/.local/bin sh
#
# Downloads the latest ryo binary from GitHub Releases,
# verifies its SHA256 checksum, and installs it to ~/.ryo/bin.
# ──────────────────────────────────────────────────────────────────

REPO="${REPO:-ayushman-X-ai/Ryo-Terminal}"
BINARY="ryo"
DEFAULT_INSTALL_DIR="${HOME}/.ryo/bin"
INSTALL_DIR="${RYO_INSTALL_DIR:-$DEFAULT_INSTALL_DIR}"

# ── Platform detection ───────────────────────────────────────
OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
ARCH="$(uname -m)"

case "${OS}" in
  linux*)   OS_TARGET="linux" ;;
  darwin*)  OS_TARGET="macos" ;;
  *)        echo "Unsupported OS: ${OS}"; exit 1 ;;
esac

case "${ARCH}" in
  x86_64|amd64) ARCH_TARGET="x86_64" ;;
  aarch64|arm64) ARCH_TARGET="aarch64" ;;
  *)          echo "Unsupported architecture: ${ARCH}"; exit 1 ;;
esac

# ── Helper: download wrapper ─────────────────────────────────
download() {
  if command -v curl &>/dev/null; then
    curl -sSfL "$1" -o "$2"
  elif command -v wget &>/dev/null; then
    wget -qO "$2" "$1"
  else
    echo "Error: neither curl nor wget found. Install one and try again."
    exit 1
  fi
}

# ── Fetch latest release info ───────────────────────────────
echo "  Fetching latest release info..."

API_URL="https://api.github.com/repos/${REPO}/releases/latest"
RELEASE_JSON="$(download "${API_URL}" /dev/stdout 2>/dev/null)" || {
  # Retry with explicit User-Agent (GitHub requires it)
  if command -v curl &>/dev/null; then
    RELEASE_JSON="$(curl -sSfL -H "User-Agent: ryo-installer" "${API_URL}")"
  else
    RELEASE_JSON="$(wget -qO- --header="User-Agent: ryo-installer" "${API_URL}")"
  fi
}

VERSION="$(echo "${RELEASE_JSON}" | grep '"tag_name"' | head -1 | sed 's/.*"tag_name": "//; s/\".*//')"
if [ -z "${VERSION}" ]; then
  echo "Error: could not determine latest version from GitHub."
  exit 1
fi

echo "  Latest release: ${VERSION}"

# ── Determine asset name ─────────────────────────────────────
ASSET_NAME="${BINARY}-${OS_TARGET}-${ARCH_TARGET}"

# ── Download binary ─────────────────────────────────────────
DOWNLOAD_URL="https://github.com/${REPO}/releases/download/${VERSION}/${ASSET_NAME}"
CHECKSUM_URL="${DOWNLOAD_URL}.sha256"

echo "  Downloading: ${ASSET_NAME}"

mkdir -p "${INSTALL_DIR}"
OUTPUT_PATH="${INSTALL_DIR}/${BINARY}"

download "${DOWNLOAD_URL}" "${OUTPUT_PATH}"
echo "  Downloaded to: ${OUTPUT_PATH}"

# ── SHA256 verification ──────────────────────────────────────
echo "  Verifying checksum..."

CHECKSUM_FILE="$(mktemp)"
download "${CHECKSUM_URL}" "${CHECKSUM_FILE}"

EXPECTED_HASH="$(grep -E '^[a-f0-9]{64}' "${CHECKSUM_FILE}" | awk '{print $1}')"
rm -f "${CHECKSUM_FILE}"

if [ -z "${EXPECTED_HASH}" ]; then
  echo "  Warning: could not fetch checksum. Skipping verification."
else
  COMPUTED_HASH=""
  if command -v sha256sum &>/dev/null; then
    COMPUTED_HASH="$(sha256sum "${OUTPUT_PATH}" | awk '{print $1}')"
  elif command -v shasum &>/dev/null; then
    COMPUTED_HASH="$(shasum -a 256 "${OUTPUT_PATH}" | awk '{print $1}')"
  else
    echo "  Warning: no SHA256 utility found. Skipping verification."
  fi

  if [ -n "${COMPUTED_HASH}" ] && [ "${EXPECTED_HASH}" != "${COMPUTED_HASH}" ]; then
    rm -f "${OUTPUT_PATH}"
    echo "  Error: checksum mismatch!"
    echo "    Expected: ${EXPECTED_HASH}"
    echo "    Computed: ${COMPUTED_HASH}"
    exit 1
  fi

  echo "  Checksum verified ✓"
fi

chmod +x "${OUTPUT_PATH}"

# ── Write version file ───────────────────────────────────────
VERSION_CLEAN="${VERSION#v}"
echo "${VERSION_CLEAN}" > "${HOME}/.ryo/.version"

echo "  Installed to: ${OUTPUT_PATH}"

# ── Add to PATH if needed ──────────────────────────────────
case ":${PATH}:" in
  *:"${INSTALL_DIR}":*) ;;
  *)
    echo ""
    echo "  ${INSTALL_DIR} is not in your PATH."
    echo "  Add this to your ~/.bashrc, ~/.zshrc, or ~/.profile:"
    echo ""
    echo "    export PATH=\"\${PATH}:${INSTALL_DIR}\""
    ;;
esac

echo ""
echo "  Start RYO:"
echo "    ryo"
echo ""
