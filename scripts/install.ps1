# KQPlay installer (Windows). Installs Node.js if missing, installs dependencies, creates shortcuts.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function Node-Ok {
  $n = Get-Command node -ErrorAction SilentlyContinue
  if (-not $n) { return $false }
  return ([int](((& node -v) -replace '^v', '') -split '\.')[0]) -ge 18
}

Write-Host "`n== KQPlay installer ==`n" -ForegroundColor Magenta

if (-not (Node-Ok)) {
  Write-Host 'Node.js 18+ not found. Installing Node.js LTS with winget...' -ForegroundColor Yellow
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    throw 'winget is not available. Please install Node.js LTS manually from https://nodejs.org and run install.cmd again.'
  }
  winget install OpenJS.NodeJS.LTS --silent --accept-package-agreements --accept-source-agreements
  Refresh-Path
  if (-not (Node-Ok)) { throw 'Node.js was installed but is not visible yet. Close this window and run install.cmd again.' }
}
Write-Host ("Node.js " + (& node -v) + " OK") -ForegroundColor Green

Write-Host 'Installing dependencies...' -ForegroundColor Yellow
& npm install --omit=dev --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }

# Shortcuts (Desktop + Start Menu)
$shell = New-Object -ComObject WScript.Shell
$targets = @(
  [Environment]::GetFolderPath('Desktop'),
  (Join-Path ([Environment]::GetFolderPath('Programs')) '')
)
foreach ($dir in $targets) {
  Remove-Item (Join-Path $dir 'CarQueue.lnk') -Force -ErrorAction SilentlyContinue   # old name before the rename
  $lnk = $shell.CreateShortcut((Join-Path $dir 'KQPlay.lnk'))
  $lnk.TargetPath = Join-Path $root 'start.cmd'
  $lnk.WorkingDirectory = $root
  $lnk.IconLocation = "$env:SystemRoot\System32\shell32.dll,168"
  $lnk.Description = 'Start KQPlay'
  $lnk.Save()
}

Write-Host "`nInstalled! Double-click the 'KQPlay' shortcut on your Desktop to start." -ForegroundColor Green
Write-Host 'To remove everything later, run uninstall.cmd.' -ForegroundColor DarkGray
