# ============================================================================
#  SALIS ARMY — load the whole master plan into the backlog, in order
# ============================================================================
#  Loads every sprint file. Tasks carry their preferredAgent, so `assign`
#  routes each to its chosen subscription (falling back to any capable lane
#  if that one is out of budget). Idempotent: re-running skips tasks already
#  in the backlog.
#
#  USAGE (PowerShell, on the HP laptop):
#     cd C:\dev\SalisAuto-Unified
#     git pull origin claude/determined-hawking-ve91dr
#     powershell -ExecutionPolicy Bypass -File tools\orchestrator\plan-all.ps1
#
#  Then drive it:
#     node tools\orchestrator\bin\salis-fleet.mjs ready all
#     node tools\orchestrator\bin\salis-fleet.mjs assign     # auto-routes by preferredAgent
#     node tools\orchestrator\bin\salis-fleet.mjs run --once
#     node tools\orchestrator\bin\salis-fleet.mjs review --once
#  ...or flip Autopilot on in the SALIS ARMY GUI to work the backlog hands-free.
# ============================================================================
Set-Location "C:\dev\SalisAuto-Unified"
$fleet = "tools\orchestrator\bin\salis-fleet.mjs"
$order = @(
  "sprint-1-certify",
  "sprint-2-blocker",
  "sprint-3-decisions",
  "sprint-4-customer",
  "sprint-5-polish",
  "sprint-0-owner"
)
Write-Host "`n=== SALIS ARMY: loading master plan ===" -ForegroundColor Cyan
foreach ($s in $order) {
  Write-Host "`n[plan] $s" -ForegroundColor Yellow
  node $fleet plan "tools\orchestrator\sprints\$s.json"
}
Write-Host "`n=== backlog now holds the full plan. Status: ===" -ForegroundColor Cyan
node $fleet status
Write-Host "`nNext: 'ready all' then 'assign' (auto-routes to each task's model), or use the GUI Autopilot." -ForegroundColor Green
