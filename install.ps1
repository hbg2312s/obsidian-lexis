# Build the custom Lexis plugin and copy it into one or more Obsidian vaults.
# Usage:
#   .\install.ps1 -Vault "F:\path\to\vault"
#   .\install.ps1 -Vault "F:\vault-a","F:\vault-b" -NoBuild
# The previous main.js / manifest.json / styles.css are backed up next to the plugin folder.

param(
  [Parameter(Mandatory = $true)][string[]]$Vault,
  [switch]$NoBuild
)

$ErrorActionPreference = "Stop"
$repo = $PSScriptRoot
$assets = @("main.js", "manifest.json", "styles.css")

# Read the plugin id from manifest.json so a rename needs no edits here.
$manifestText = Get-Content -LiteralPath (Join-Path $repo "manifest.json") -Raw
$idMatch = [regex]::Match($manifestText, '"id"\s*:\s*"([^"]+)"')
if (-not $idMatch.Success) { throw "manifest.json missing id" }
$pluginId = $idMatch.Groups[1].Value

if (-not $NoBuild) {
  Push-Location $repo
  try {
    npm run build
  } finally {
    Pop-Location
  }
}

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"

foreach ($vaultPath in $Vault) {
  if (-not (Test-Path -LiteralPath $vaultPath)) { throw "Vault not found: $vaultPath" }
  $pluginDir = Join-Path $vaultPath ".obsidian\plugins\$pluginId"
  if (-not (Test-Path -LiteralPath $pluginDir)) { New-Item -ItemType Directory -Force -Path $pluginDir | Out-Null }

  $existing = Join-Path $pluginDir "main.js"
  if (Test-Path -LiteralPath $existing) {
    $backupDir = Join-Path $vaultPath ".obsidian\plugins\$pluginId-backup-$stamp"
    New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
    foreach ($name in $assets) {
      $source = Join-Path $pluginDir $name
      if (Test-Path -LiteralPath $source) { Copy-Item -LiteralPath $source -Destination (Join-Path $backupDir $name) -Force }
    }
    Write-Output "Backup: $backupDir"
  }

  foreach ($name in $assets) {
    Copy-Item -LiteralPath (Join-Path $repo $name) -Destination (Join-Path $pluginDir $name) -Force
  }
  Write-Output "Installed: $pluginDir"
}

Write-Output "Reload Obsidian (Ctrl+R) before checking behaviour."