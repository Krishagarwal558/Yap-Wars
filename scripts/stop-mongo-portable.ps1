$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$pidPath = Join-Path $root "data\mongo\mongod.pid"

if (!(Test-Path $pidPath)) {
  Write-Host "No portable MongoDB PID file found."
  exit 0
}

$pidValue = Get-Content -LiteralPath $pidPath -Raw
$pidValue = $pidValue.Trim()

if (!$pidValue) {
  Remove-Item -LiteralPath $pidPath -Force
  Write-Host "Portable MongoDB PID file was empty."
  exit 0
}

$process = Get-Process -Id ([int]$pidValue) -ErrorAction SilentlyContinue
if ($process) {
  Stop-Process -Id $process.Id -Force
  Write-Host "Stopped portable MongoDB process $pidValue."
} else {
  Write-Host "Portable MongoDB process $pidValue was not running."
}

Remove-Item -LiteralPath $pidPath -Force
