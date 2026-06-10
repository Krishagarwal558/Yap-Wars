$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$mongod = Join-Path $root "tools\mongodb\bin\mongod.exe"
$dbPath = Join-Path $root "data\mongo\db"
$logPath = Join-Path $root "data\mongo\mongod.log"
$pidPath = Join-Path $root "data\mongo\mongod.pid"

if (!(Test-Path $mongod)) {
  throw "MongoDB portable install not found. Run scripts\install-mongo-portable.ps1 first."
}

New-Item -ItemType Directory -Force -Path $dbPath | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $logPath) | Out-Null

$existing = Get-NetTCPConnection -LocalPort 27017 -State Listen -ErrorAction SilentlyContinue
if ($existing) {
  Write-Host "MongoDB or another service is already listening on 127.0.0.1:27017."
  exit 0
}

$process = Start-Process -FilePath $mongod -ArgumentList @(
  "--dbpath", "`"$dbPath`"",
  "--bind_ip", "127.0.0.1",
  "--port", "27017",
  "--logpath", "`"$logPath`"",
  "--logappend"
) -PassThru -WindowStyle Hidden

$process.Id | Set-Content -LiteralPath $pidPath
Start-Sleep -Seconds 2

$listening = Get-NetTCPConnection -LocalPort 27017 -State Listen -ErrorAction SilentlyContinue
if ($listening) {
  Write-Host "MongoDB is running on 127.0.0.1:27017."
} else {
  Write-Host "MongoDB did not start. Check log: $logPath"
  exit 1
}
