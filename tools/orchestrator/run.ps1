<#
  SALIS Fleet — Windows runner for the HP / Dell devices.

  Sets FLEET_DEVICE, then calls the node CLI. Run from the repository root.

      # one-time, per device (sets which machine this is for every later command)
      .\tools\orchestrator\run.ps1 -Device HP  status
      .\tools\orchestrator\run.ps1 -Device DELL status

      .\tools\orchestrator\run.ps1 plan tools\orchestrator\sprints\sprint-0.json
      .\tools\orchestrator\run.ps1 ready all
      .\tools\orchestrator\run.ps1 assign
      .\tools\orchestrator\run.ps1 -Device HP   run --loop      # HP works its lane
      .\tools\orchestrator\run.ps1 -Device DELL run --loop      # Dell works its lane
      .\tools\orchestrator\run.ps1 review --loop                # the review gate
      .\tools\orchestrator\run.ps1 dashboard
      .\tools\orchestrator\run.ps1 ask
      .\tools\orchestrator\run.ps1 answer ask_xxx "use the existing helper"

  Device defaults to the FLEET_DEVICE environment variable, then to the computer
  name if it contains HP or DELL. Pass -Device to override.
#>
param(
  [string]$Device,
  [Parameter(ValueFromRemainingArguments = $true)][string[]]$Args
)

$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$cli  = Join-Path $PSScriptRoot "bin\salis-fleet.mjs"

if (-not $Device) { $Device = $env:FLEET_DEVICE }
if (-not $Device) {
  if ($env:COMPUTERNAME -match "HP")   { $Device = "HP" }
  elseif ($env:COMPUTERNAME -match "DELL") { $Device = "DELL" }
}
if ($Device) { $env:FLEET_DEVICE = $Device }

Push-Location $repo
try {
  & node $cli @Args
  if ($LASTEXITCODE -ne 0) { Write-Host "fleet exited $LASTEXITCODE" -ForegroundColor Red; exit $LASTEXITCODE }
} finally { Pop-Location }
