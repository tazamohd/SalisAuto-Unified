<#
  SALIS ARMY - one-click launcher (Autopilot).

  Opens the whole fleet for THIS machine, each piece in its own window:
    1. Scheduler loop  - assigns ready tasks to free lanes   (HP by default)
    2. Worker loops    - run assigned tasks on this device (one WINDOW per lane,
                         because a single worker runs tasks one at a time; the
                         run mode decides how many windows open)
    3. Review loop     - reviews finished work, commits + pushes
    4. Live board      - http://localhost:7800  (Autopilot dashboard)

  Run modes (-Mode):
    normal  one worker per machine - gentle, lowest load
    high    a few lanes per machine in parallel (default)
    max     every lane on both machines at once - maximum throughput

  Usage (from the repo root, in PowerShell):
    .\tools\orchestrator\start-all.ps1                 # auto-detects HP/DELL, keeps current mode
    .\tools\orchestrator\start-all.ps1 -Mode max
    .\tools\orchestrator\start-all.ps1 -Device DELL -Mode high
    .\tools\orchestrator\start-all.ps1 -Scheduler      # force the scheduler on here
    .\tools\orchestrator\start-all.ps1 -NoBoard        # skip the board window
    .\tools\orchestrator\start-all.ps1 -BoardPort 7801

  Each loop opens in its own window; close a window to stop that loop. Re-run to
  relaunch. The scheduler assigns work, so run it on ONE machine (HP) - the Dell
  just runs its worker + review loops and picks up what the HP scheduler routes
  to the Dell lane.
#>
param(
  [ValidateSet('normal','high','max')]
  [string]$Mode,
  [string]$Device,
  [switch]$Scheduler,
  [switch]$NoScheduler,
  [switch]$NoBoard,
  [int]$BoardPort = 7800,
  [int]$SchedulerEverySec = 20
)

$ErrorActionPreference = "Stop"
$here      = $PSScriptRoot
$repo      = Split-Path -Parent (Split-Path -Parent $here)
$cli       = Join-Path $here "bin\salis-fleet.mjs"
$board     = Join-Path $here "bin\live-board.mjs"
$modesFile = Join-Path $here "config\modes.json"

# --- resolve which machine this is (remembered across runs) ---
Push-Location $repo
try {
  if ($Device) { node $cli device $Device | Out-Null }   # persist the chosen device
  if (-not $Device) { $Device = $env:FLEET_DEVICE }
  if (-not $Device) { $Device = (node $cli device).Trim() }  # read the saved device
} finally { Pop-Location }
if (-not $Device) {
  if     ($env:COMPUTERNAME -match "HP")   { $Device = "HP" }
  elseif ($env:COMPUTERNAME -match "DELL") { $Device = "DELL" }
}
if (-not $Device) {
  Write-Host "Could not detect this device. Run once with -Device HP or -Device DELL (it will be remembered)." -ForegroundColor Red
  exit 1
}

# --- resolve the run mode ---
Push-Location $repo
try {
  if ($Mode) { node $cli mode $Mode | Out-Null }        # persist the chosen mode
  $Mode = (node $cli mode).Trim()                        # read the active mode back
} finally { Pop-Location }
if (-not $Mode) { $Mode = "high" }

# How many worker windows for this device+mode (one per concurrent lane).
$workers = 1
try {
  $modes = (Get-Content $modesFile -Raw | ConvertFrom-Json).modes
  $w = $modes.$Mode.workers.$Device
  if ($w) { $workers = [int]$w }
} catch {}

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
         "`$env:FLEET_DEVICE='$Device'; `$env:FLEET_MODE='$Mode'; " +
         "Write-Host '=== $Title ===' -ForegroundColor $Color; " +
         "Set-Location '$repo'; "
  $inner = ($pre + $Command) -replace '"','\"'   # command uses single quotes only; this is a safety net
  $full  = '-NoExit -ExecutionPolicy Bypass -Command "' + $inner + '"'
  Start-Process powershell -ArgumentList $full
  Write-Host ("  launched  {0}" -f $Title) -ForegroundColor $Color
  Start-Sleep -Milliseconds 700
}

Write-Host ""
Write-Host "SALIS ARMY - starting $Device in '$Mode' mode ($workers worker lane(s))" -ForegroundColor Cyan
Write-Host "-----------------------------------------------------------" -ForegroundColor DarkGray

# 1. Scheduler (assign ready -> free lanes), looped every N seconds.
if ($doSched) {
  $schedCmd = "while(`$true){ node '$cli' assign; Start-Sleep -Seconds $SchedulerEverySec }"
  Start-Win "SALIS scheduler ($Device)" $schedCmd "Yellow"
} else {
  Write-Host "  skipped   scheduler loop (runs on HP; use -Scheduler to force here)" -ForegroundColor DarkGray
}

# 2. Worker loops - one window per concurrent lane (run --loop is sequential).
for ($i = 1; $i -le $workers; $i++) {
  Start-Win "SALIS worker $i/$workers ($Device)" "node '$cli' run --loop" "Cyan"
}

# 3. Review loop - reviews, commits, pushes.
Start-Win "SALIS review ($Device)" "node '$cli' review --loop" "Magenta"

# 4. Heartbeat - publishes this machine's CPU/RAM so the dashboard shows both devices.
Start-Win "SALIS heartbeat ($Device)" "node '$cli' heartbeat --loop" "DarkGray"

# 5. Live board / Autopilot dashboard.
if (-not $NoBoard) {
  $boardCmd = "`$env:FLEET_BOARD_PORT=$BoardPort; node '$board'"
  Start-Win "SALIS Autopilot :$BoardPort" $boardCmd "Blue"
}

Write-Host ""
if (-not $NoBoard) {
  Write-Host ("Dashboard:  http://localhost:{0}" -f $BoardPort) -ForegroundColor Cyan
}
Write-Host "All windows launched. Close a window to stop that loop." -ForegroundColor Green
Write-Host ""
