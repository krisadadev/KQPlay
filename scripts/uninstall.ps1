# KQPlay uninstaller (Windows). Removes shortcuts and downloaded dependencies; optionally the whole folder.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

Write-Host "`n== KQPlay uninstaller ==`n" -ForegroundColor Magenta

# 1. Stop a running KQPlay server (a node.exe listening on the KQPlay port)
$port = if ($env:PORT) { [int]$env:PORT } else { 3000 }
Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
  $proc = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue
  if ($proc -and $proc.ProcessName -eq 'node') { Stop-Process -Id $proc.Id -Force; Write-Host "Stopped server (PID $($proc.Id))" }
}

# 2. Shortcuts
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  foreach ($n in @('KQPlay.lnk', 'CarQueue.lnk')) { $p = Join-Path $dir $n
    if (Test-Path $p) { Remove-Item $p -Force; Write-Host "Removed shortcut: $p" }
  }
}

# 3. Dependencies
$nm = Join-Path $root 'node_modules'
if (Test-Path $nm) { Remove-Item $nm -Recurse -Force; Write-Host 'Removed node_modules' }

Write-Host "`nKQPlay is uninstalled. (Node.js was left in place; remove it from Windows Settings > Apps if you no longer need it.)" -ForegroundColor Green

# 4. Optionally delete the project folder itself
$ans = Read-Host "`nAlso delete this folder ($root)? [y/N]"
if ($ans -match '^[yY]') {
  if (-not (Test-Path (Join-Path $root 'server.js')) -or -not (Select-String -Path (Join-Path $root 'package.json') -Pattern '"name": "(kqplay|carqueue)"' -Quiet)) {
    Write-Host 'This does not look like a KQPlay folder - not deleting.' -ForegroundColor Red; exit 1
  }
  Start-Process cmd.exe -ArgumentList "/c ping -n 3 127.0.0.1 >nul & rmdir /s /q `"$root`"" -WindowStyle Hidden
  Write-Host 'Folder will be deleted in a moment. Bye!'
}
