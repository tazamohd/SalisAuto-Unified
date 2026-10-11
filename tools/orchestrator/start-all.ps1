<#
  SALIS ARMY - one-click launcher.

  Opens the whole fleet for THIS machine, each piece in its own window:
    1. Scheduler loop  - assigns ready tasks to free lanes   (HP by default)
    2. Worker loop     - runs assigned tasks on this device
    3. Review loop     - reviews finished work, commits + pushes
    4. Live board      - http://localhost:7800  (Live Board + Roadmap)

  Usage (from the repo root, in PowerShell):
    .\tools\orchestrator\start-all.ps1                 # auto-detects HP / DELL
    .\tools\orchestrator\start-all.ps1 -Device HP
    .\tools\orchestrator\start-all.ps1 -Device DELL
    .\tools\orchestrator\start-all.ps1 -Scheduler      # force the scheduler on
    .\tools\orchestrator\start-all.ps1 -NoScheduler    # never run the scheduler here
    .\tools\orchestrator\start-all.ps1 -NoBoard        # skip the board window
    .\tools\orchestrator\start-all.ps1 -BoardPort 7801

  Each loop opens in its own PowerShell window so you can watch it and close it
  independently. Close a window to stop that one loop. Re-run this script to
  relaunch. The scheduler assigns work, so run it on ONE machine (HP) - the Dell
  just needs its worker + review loops (its worker picks up tasks the HP
  scheduler assigned to the Dell lane).
#>
param(
  [string]$Device,
  [switch]$Scheduler,
  [switch]$NoScheduler,
  [switch]$NoBoard,
  [int]$BoardPort = 7800,
  [int]$SchedulerEverySec = 20
)

$ErrorActionPreference = "Stop"
$here  = $PSScriptRoot
$repo  = Split-Path -Parent (Split-Path -Parent $here)
$cli   = Join-Path $here "bin\salis-fleet.mjs"
$board = Join-Path $here "bin\live-board.mjs"

# --- resolve which machine this is ---
if (-not $Device) { $Device = $env:FLEET_DEVICE }
if (-not $Device) {
  if     ($env:COMPUTERNAME -match "HP")   { $Device = "HP" }
  elseif ($env:COMPUTERNAME -match "DELL") { $Device = "DELL" }
}
if (-not $Device) {
  Write-Host "Could not detect this device. Pass -Device HP or -Device DELL." -ForegroundColor Red
  exit 1
}

# Scheduler: ON for HP by default, OFF elsewhere. -Scheduler / -NoScheduler override.
$doSched = ($Device -eq "HP")
if ($Scheduler)   { $doSched = $true }
if ($NoScheduler) { $doSched = $false }

# Open a titled PowerShell window that stays open running one command.
# We build ONE argument string (not an array): Windows PowerShell 5.1's
# Start-Process does not quote space-containing array elements, which would break
# repo paths that contain spaces. A single verbatim string is reliable on 5.1 and 7+.
function Start-Win([string]$Title, [string]$Command, [string]$Color) {
  $pre = "`$host.UI.RawUI.WindowTitle='$Title'; " +
         "`$env:FLEET_DEVICE='$Device'; " +
         "Write-Host '=== $Title ===' -ForegroundColor $Color; " +
         "Set-Location '$repo'; "
  $inner = ($pre + $Command) -replace '"','\"'   # command uses single quotes only; this is a safety net
  $full  = '-NoExit -ExecutionPolicy Bypass -Command "' + $inner + '"'
  Start-Process powershell -ArgumentList $full
  Write-Host ("  launched  {0}" -f $Title) -ForegroundColor $Color
  Start-Sleep -Milliseconds 700
}

Write-Host ""
Write-Host "SALIS ARMY - starting the fleet on $Device" -ForegroundColor Cyan
Write-Host "-------------------------------------------" -ForegroundColor DarkGray

# 1. Scheduler (assign ready -> free lanes), looped every N seconds.
if ($doSched) {
  $schedCmd = "while(`$true){ node '$cli' assign; Start-Sleep -Seconds $SchedulerEverySec }"
  Start-Win "SALIS scheduler ($Device)" $schedCmd "Yellow"
} else {
  Write-Host "  skipped   scheduler loop (runs on HP; use -Scheduler to force here)" -ForegroundColor DarkGray
}

# 2. Worker loop - runs assigned tasks on this device.
Start-Win "SALIS worker ($Device)" "node '$cli' run --loop" "Green"

# 3. Review loop - reviews, commits, pushes.
Start-Win "SALIS review ($Device)" "node '$cli' review --loop" "Magenta"

# 4. Live board.
if (-not $NoBoard) {
  $boardCmd = "`$env:FLEET_BOARD_PORT=$BoardPort; node '$board'"
  Start-Win "SALIS board :$BoardPort" $boardCmd "Cyan"
}

Write-Host ""
if (-not $NoBoard) {
  Write-Host ("Board:  http://localhost:{0}   (Live Board + Roadmap)" -f $BoardPort) -ForegroundColor Cyan
}
Write-Host "All windows launched. Close a window to stop that loop." -ForegroundColor Green
Write-Host ""
