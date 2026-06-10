$ErrorActionPreference = "Stop"

$version = "8.0.23"
$root = Split-Path -Parent $PSScriptRoot
$toolsDir = Join-Path $root "tools"
$zipPath = Join-Path $toolsDir "mongodb-windows-x86_64-$version.zip"
$installDir = Join-Path $toolsDir "mongodb"
$downloadUrl = "https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-$version.zip"
$expectedBytes = 802559209

New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null

if ((Test-Path $zipPath) -and ((Get-Item -LiteralPath $zipPath).Length -eq 0)) {
  Remove-Item -LiteralPath $zipPath -Force
}

if (!(Test-Path $zipPath)) {
  Write-Host "Downloading MongoDB $version portable zip..."
  curl.exe -L --fail --output $zipPath $downloadUrl
} elseif ((Get-Item -LiteralPath $zipPath).Length -lt $expectedBytes) {
  Write-Host "Resuming MongoDB download..."
  curl.exe -L --fail --continue-at - --output $zipPath $downloadUrl
} else {
  Write-Host "MongoDB zip already exists at $zipPath"
}

if (Test-Path $installDir) {
  Write-Host "MongoDB portable files already exist."
} else {
  Write-Host "Extracting MongoDB..."
  Expand-Archive -LiteralPath $zipPath -DestinationPath $toolsDir -Force
  $extracted = Get-ChildItem -LiteralPath $toolsDir -Directory |
    Where-Object { $_.Name -like "mongodb-win32-x86_64-windows-*" -or $_.Name -like "mongodb-windows-x86_64-*" } |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

  if (!$extracted) {
    throw "Could not find extracted MongoDB directory."
  }

  Rename-Item -LiteralPath $extracted.FullName -NewName "mongodb"
}

$mongod = Join-Path $installDir "bin\mongod.exe"

if (!(Test-Path $mongod)) {
  throw "mongod.exe was not found at $mongod"
}

Write-Host "MongoDB portable install ready at $installDir"
Write-Host "Start it with: powershell -ExecutionPolicy Bypass -File scripts\start-mongo-portable.ps1"
