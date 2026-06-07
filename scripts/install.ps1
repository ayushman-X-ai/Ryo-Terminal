# RYO Terminal — Windows Installer (PowerShell 5+)
# Usage:
#   powershell -c "irm https://raw.githubusercontent.com/ayushman-X-ai/Ryo-Terminal/main/scripts/install.ps1 | iex"
#
# Or PowerShell 7+:
#   irm https://raw.githubusercontent.com/ayushman-X-ai/Ryo-Terminal/main/scripts/install.ps1 | iex

param(
  [string]$Repo = "ayushman-X-ai/Ryo-Terminal",
  [string]$InstallDir = "$env:USERPROFILE\.ryo\bin"
)

$ErrorActionPreference = "Stop"

Write-Host "Installing RYO Terminal..." -ForegroundColor Cyan

# ── Fetch latest release ─────────────────────────────────────
$apiUrl = "https://api.github.com/repos/$Repo/releases/latest"
try {
  $release = Invoke-RestMethod -Uri $apiUrl -UseBasicParsing
} catch {
  Write-Error "Could not fetch latest release from GitHub"
  exit 1
}

$version = $release.tag_name
Write-Host "Latest release: $version" -ForegroundColor Cyan

# ── Find the Windows asset (ryo.exe) ─────────────────────────
$assetName = "ryo.exe"
$asset = $release.assets | Where-Object { $_.name -eq $assetName }
if (-not $asset) {
  Write-Error "No Windows binary found in release $version (expected: $assetName)"
  exit 1
}

$downloadUrl = $asset.browser_download_url
$checksumUrl = "${downloadUrl}.sha256"

# ── Create install directory ─────────────────────────────────
New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
$outputPath = Join-Path $InstallDir "ryo.exe"

# ── Download binary ──────────────────────────────────────────
Write-Host "Downloading from $downloadUrl" -ForegroundColor Yellow
Invoke-WebRequest -Uri $downloadUrl -OutFile $outputPath -UseBasicParsing
Write-Host "Downloaded to $outputPath"

# ── SHA256 verification ──────────────────────────────────────
Write-Host "Verifying checksum..." -ForegroundColor Yellow

try {
  $checksumContent = (Invoke-RestMethod -Uri $checksumUrl -UseBasicParsing).Trim()
  $expectedHash = if ($checksumContent -match '^([a-f0-9]{64})') { $matches[1] } else { $null }

  if (-not $expectedHash) {
    Write-Warning "Could not parse checksum file. Skipping verification."
  } else {
    $computedHash = (Get-FileHash -Path $outputPath -Algorithm SHA256).Hash.ToLower()

    if ($expectedHash -ne $computedHash) {
      Remove-Item -Path $outputPath -Force -ErrorAction SilentlyContinue
      Write-Error "Checksum mismatch!`n  Expected: $expectedHash`n  Computed: $computedHash"
      exit 1
    }

    Write-Host "Checksum verified ✓" -ForegroundColor Green
  }
} catch {
  Write-Warning "Could not verify checksum: $($_.Exception.Message). Skipping."
}

# ── Write version file ───────────────────────────────────────
$versionClean = $version -replace "^v", ""
$ryoHome = "$env:USERPROFILE\.ryo"
New-Item -ItemType Directory -Path $ryoHome -Force | Out-Null
Set-Content -Path "$ryoHome\.version" -Value "$versionClean`n"

Write-Host "Installed to $outputPath" -ForegroundColor Green

# ── Add to PATH if needed ────────────────────────────────────
$userPath = [Environment]::GetEnvironmentVariable("PATH", "User")
if ($userPath -notlike "*$InstallDir*") {
  $newPath = "$InstallDir;$userPath"
  [Environment]::SetEnvironmentVariable("PATH", $newPath, "User")
  $env:PATH = "$InstallDir;$env:PATH"
  Write-Host "Added $InstallDir to your PATH" -ForegroundColor Green
}

Write-Host ""
Write-Host "Start RYO:" -ForegroundColor Cyan
Write-Host "  ryo" -ForegroundColor White
