# ============================================================================
#  SALIS ARMY  —  run ONE real SalisAuto task, end to end
#  worker writes code  ->  static gates  ->  Claude reviews  ->  commit + push
# ============================================================================
#  HOW TO USE (PowerShell, on the HP laptop):
#     cd C:\dev\SalisAuto-Unified
#     powershell -ExecutionPolicy Bypass -File tools\orchestrator\run-real-task.ps1
#
#  Optional: pick a different task or pin a worker:
#     ... run-real-task.ps1 -Task task_arabic_coverage
#     ... run-real-task.ps1 -Task task_mobile_responsive -Agent glm
# ============================================================================

param(
  [string]$Task  = "task_mobile_responsive",   # which backlog task to run
  [string]$Agent = "",                         # "" = let the scheduler pick the cheapest capable worker
  [string]$Branch = "claude/determined-hawking-ve91dr"
)

$ErrorActionPreference = "Continue"
Set-Location "C:\dev\SalisAuto-Unified"
$fleet = "tools\orchestrator\bin\salis-fleet.mjs"

function Step($n, $msg) { Write-Host "`n[$n] $msg" -ForegroundColor Yellow }

Write-Host "`n==================================================================" -ForegroundColor Cyan
Write-Host "  SALIS ARMY - real task run  ->  $Task" -ForegroundColor Cyan
Write-Host "==================================================================" -ForegroundColor Cyan

Step "1/6" "Pulling the latest fleet config..."
git pull origin $Branch

Step "2/6" "Marking the task READY (backlog -> ready)..."
node $fleet ready $Task

Step "3/6" "Assigning it to a worker..."
if ($Agent -ne "") { node $fleet assign --task $Task --agent $Agent }
else               { node $fleet assign --task $Task }

Step "4/6" "Worker is writing the code now - this can take a few minutes. Please wait..."
node $fleet run --once

Step "5/6" "Claude reviews the change, runs the gates, then commits + pushes..."
node $fleet review --once

Step "6/6" "Final state:"
node $fleet status

Write-Host "`n------------------------------------------------------------------" -ForegroundColor Cyan
Write-Host " WHAT THE RESULT MEANS:" -ForegroundColor Cyan
Write-Host "   $Task -> pushed / approved  =  SUCCESS. A PR is open on GitHub." -ForegroundColor Green
Write-Host "   $Task -> changes_requested  =  the reviewer or a gate found an issue." -ForegroundColor Green
Write-Host "        See exactly why with:" -ForegroundColor Green
Write-Host "           node $fleet why $Task" -ForegroundColor Green
Write-Host "           type tools\orchestrator\.fleet-last-output.log" -ForegroundColor Green
Write-Host "        Then just run this script again - it will re-work the task." -ForegroundColor Green
Write-Host "------------------------------------------------------------------`n" -ForegroundColor Cyan
