# ============================================================================
#  SALIS ARMY — one-time Dell setup
#  Gets the Dell laptop ready as the second machine (minimax + commandcode +
#  manus lanes, codex reviewer). The two laptops coordinate through the git
#  fleet/control branch on GitHub, so there is NO network wiring to do.
# ============================================================================
#  HOW TO USE (on the DELL laptop, in PowerShell):
#     1) Install the prerequisites first (see the checklist printed at the end
#        if anything is missing): Node 22, Git, and Claude Code.
#     2) Run this script:
#          powershell -ExecutionPolicy Bypass -File setup-dell.ps1
#        (download it anywhere and run it — it clones to C:\dev for you)
#     3) Copy your .env.fleet from the HP laptop into
#          C:\dev\SalisAuto-Unified\tools\orchestrator\.env.fleet
#        (it holds your keys and is NOT in git — bring it by USB / OneDrive /
#         secure transfer).
#     4) Re-run this script — it will verify the keys and the lanes.
# ============================================================================

$ErrorActionPreference = "Continue"
$repo   = "C:\dev\SalisAuto-Unified"
$branch = "claude/determined-hawking-ve91dr"
$envf   = Join-Path $repo "tools\orchestrator\.env.fleet"

function Check($name, $cmd) {
  $v = (& $cmd 2>$null)
  if ($LASTEXITCODE -eq 0 -and $v) { Write-Host ("  [ok] {0}: {1}" -f $name, ($v | Select-Object -First 1)) -ForegroundColor Green; return $true }
  Write-Host ("  [MISSING] {0}" -f $name) -ForegroundColor Red; return $false
}

Write-Host "`n=== SALIS ARMY — Dell setup ===`n" -ForegroundColor Cyan

Write-Host "[1/5] Checking prerequisites..." -ForegroundColor Yellow
$okNode   = Check "Node.js (need v22)" { node --version }
$okGit    = Check "Git"                { git --version }
$okClaude = Check "Claude Code (runs minimax + commandcode)" { claude --version }
if (-not ($okNode -and $okGit -and $okClaude)) {
  Write-Host "`nInstall the MISSING items above, then re-run this script:" -ForegroundColor Red
  Write-Host "  Node 22 : https://nodejs.org (LTS)   Git: https://git-scm.com/download/win" -ForegroundColor Red
  Write-Host "  Claude Code : same install you used on HP (then 'claude' and log in with claude.ai)" -ForegroundColor Red
  Write-Host "  (Codex CLI is optional — only the Dell-side reviewer uses it.)" -ForegroundColor DarkGray
  return
}

Write-Host "`n[2/5] Cloning the repo to C:\dev (off OneDrive, to avoid file-lock errors)..." -ForegroundColor Yellow
if (-not (Test-Path "C:\dev")) { New-Item -ItemType Directory -Path "C:\dev" | Out-Null }
if (Test-Path $repo) {
  Write-Host "  repo already exists — pulling latest" -ForegroundColor DarkGray
  Push-Location $repo; git fetch origin; git checkout $branch; git pull origin $branch; Pop-Location
} else {
  git clone https://github.com/tazamohd/SalisAuto-Unified.git $repo
  Push-Location $repo; git checkout $branch; Pop-Location
}

Write-Host "`n[3/5] Checking for your keys file (.env.fleet)..." -ForegroundColor Yellow
if (-not (Test-Path $envf)) {
  Write-Host "  [ACTION NEEDED] .env.fleet is not here yet." -ForegroundColor Red
  Write-Host "  Copy it from the HP laptop to:" -ForegroundColor Red
  Write-Host "    $envf" -ForegroundColor Red
  Write-Host "  (It's on HP at the same path. Bring it by USB / OneDrive / secure transfer.)" -ForegroundColor Red
  Write-Host "  Then re-run this script.`n" -ForegroundColor Red
  return
}
Write-Host "  [ok] .env.fleet found" -ForegroundColor Green

Write-Host "`n[4/5] Setting this machine as DELL and reading fleet status..." -ForegroundColor Yellow
$env:FLEET_DEVICE = "DELL"
Push-Location $repo
node tools\orchestrator\bin\salis-fleet.mjs status
Pop-Location

Write-Host "`n[5/5] Testing the Dell lanes (minimax + commandcode)..." -ForegroundColor Yellow
Push-Location $repo
node tools\orchestrator\bin\test-agent.mjs minimax
node tools\orchestrator\bin\test-agent.mjs commandcode
Pop-Location

Write-Host "`n=== Dell is set up. ===" -ForegroundColor Cyan
Write-Host "To work its lane (leave this window running):" -ForegroundColor Green
Write-Host "  .\tools\orchestrator\run.ps1 -Device DELL run --loop" -ForegroundColor Green
Write-Host "Meanwhile on HP:  .\tools\orchestrator\run.ps1 -Device HP run --loop" -ForegroundColor Green
Write-Host "And the review gate (either machine):  .\tools\orchestrator\run.ps1 review --loop" -ForegroundColor Green
