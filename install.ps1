# ==============================================================================
# Tycho installer for Windows — installs the Tycho core (tycho.exe) from git.qtrn.io
#   irm https://qtrn.io/install.ps1 | iex
# Options (environment variables, set before running):
#   TYCHO_VERSION=v1.0.0          version to install (default: v1.0.0)
#   TYCHO_CHANNEL=next            unstable pre-release built from develop (same as
#                                 TYCHO_VERSION=next); keep it set so that modules
#                                 come from the next channel too
#   TYCHO_MODULES="forge security" modules to install right after the core
#   TYCHO_BASE_URL=...            release mirror (default: git.qtrn.io releases)
#   TYCHO_INSTALL_DIR=...         target directory (default: %LOCALAPPDATA%\Programs\tycho)
#   TYCHO_NO_MODIFY_PATH=1        do not add the target directory to the user PATH (CI)
# License: AGPL-3.0-only | Copyright: Quatrain Technologies
# ==============================================================================
$ErrorActionPreference = 'Stop'

function Stop-Install([string]$Message) {
   Write-Host "$([char]0x2716) $Message" -ForegroundColor Red
   exit 1
}

$channel = if ($env:TYCHO_CHANNEL) { $env:TYCHO_CHANNEL } else { 'stable' }
switch ($channel) {
   'stable' { $defaultVersion = 'v1.0.0' }
   'next' { $defaultVersion = 'next' }
   default { Stop-Install "TYCHO_CHANNEL must be stable or next (got $channel)" }
}
$version = if ($env:TYCHO_VERSION) { $env:TYCHO_VERSION } else { $defaultVersion }
$baseUrl = if ($env:TYCHO_BASE_URL) { $env:TYCHO_BASE_URL } else { "https://git.qtrn.io/tycho/tycho/releases/download/$version" }

# 1. Platform (only amd64 is built for Windows; arm64 runs it through emulation)
$arch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString()
if ($arch -notin @('X64', 'Arm64')) {
   Stop-Install "unsupported architecture: $arch"
}
$asset = 'tycho-windows-amd64.exe'

# 2. Target directory
$installDir = if ($env:TYCHO_INSTALL_DIR) { $env:TYCHO_INSTALL_DIR } else { Join-Path $env:LOCALAPPDATA 'Programs\tycho' }
New-Item -ItemType Directory -Force -Path $installDir | Out-Null

# 3. Download and verify (SHA-256 published with the release)
$tmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("tycho-" + [System.Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tmpDir | Out-Null
try {
   Write-Host "Installing Tycho $version ($asset) into $installDir"
   $binary = Join-Path $tmpDir $asset
   $sums = Join-Path $tmpDir 'SHA256SUMS'
   try { Invoke-WebRequest -UseBasicParsing -Uri "$baseUrl/$asset" -OutFile $binary } catch { Stop-Install "download failed: $baseUrl/$asset" }
   try { Invoke-WebRequest -UseBasicParsing -Uri "$baseUrl/SHA256SUMS" -OutFile $sums } catch { Stop-Install "download failed: $baseUrl/SHA256SUMS" }

   $expected = Get-Content $sums |
      ForEach-Object { $parts = $_ -split '\s+'; if ($parts.Count -ge 2 -and $parts[1] -eq $asset) { $parts[0] } } |
      Select-Object -First 1
   if (-not $expected) { Stop-Install "no checksum published for $asset" }
   $actual = (Get-FileHash -Algorithm SHA256 -Path $binary).Hash.ToLowerInvariant()
   if ($expected.ToLowerInvariant() -ne $actual) { Stop-Install "checksum mismatch for ${asset}: refusing to install" }

   $target = Join-Path $installDir 'tycho.exe'
   Move-Item -Force -Path $binary -Destination $target
}
finally {
   Remove-Item -Recurse -Force -Path $tmpDir -ErrorAction SilentlyContinue
}
Write-Host "$([char]0x2714) $(& $target version) (sha256 verified)" -ForegroundColor Green

# 4. Optional modules
if ($env:TYCHO_MODULES) {
   & $target module add @($env:TYCHO_MODULES -split '\s+' | Where-Object { $_ })
}

# 5. User PATH (no admin rights needed)
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
$entries = @($userPath -split ';' | Where-Object { $_ })
if ($env:TYCHO_NO_MODIFY_PATH -eq '1') {
   if ($entries -notcontains $installDir) {
      Write-Host "Add $installDir to your PATH to run tycho."
   }
}
elseif ($entries -notcontains $installDir) {
   [Environment]::SetEnvironmentVariable('Path', (($entries + $installDir) -join ';'), 'User')
   $env:Path = "$env:Path;$installDir"
   Write-Host "Added $installDir to your user PATH (open a new terminal to use it everywhere)."
}
if ($version -eq 'next') {
   Write-Host "Unstable channel: set TYCHO_CHANNEL=next so that modules come from it too."
}
Write-Host "Next: tycho module add forge (see tycho help for all modules)"
