#!/usr/bin/env bash
# Final verification chain for the 2026-12-01 MVP pass — run sequentially so
# the heavy suites never contend with one another. Every step writes its own
# log and exit code under outputs/mvp-final-2026-12-01/.
#
# Environment notes:
#  - TEMP is pointed inside the workspace: this session's sandbox denies
#    deletes under %TEMP%, which is what made `vite build` fail in esbuild's
#    temporary-file cleanup. Not a product change.
#  - The server suites run as the non-superuser, non-BYPASSRLS application
#    role `salis_app`; only the admin URL is the superuser, because the harness
#    creates and drops its own databases.
set -u
REPO="C:/Users/Salisco/OneDrive/Desktop/SalisAuto-Unified"
OUT="$REPO/outputs/mvp-final-2026-12-01"
export TEMP="$OUT/tmp" TMP="$OUT/tmp"
export PLAYWRIGHT_CHROMIUM_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"
export MOCK_WEBSERVER_TIMEOUT=420000
export DATABASE_URL='postgresql://salis_app:salis_app_local_test@127.0.0.1:55432/postgres'
export DATABASE_ADMIN_URL='postgresql://postgres:postgres@127.0.0.1:55432/postgres'
export PG_BIN='M:/C_Offload/pgsrc/pgsql/bin'
export RELEASE_GATES_SUITE_TIMEOUT_MIN=240
# A disposable secret for the disposable database the suite builds itself —
# never the deployment's own (server/.env is not read here, and not edited).
export JWT_SECRET='release-gates-disposable-2026-12-01'
export PATH="$PG_BIN:$PATH"
SUMMARY="$OUT/chain-summary.txt"
: > "$SUMMARY"

step() {
  local name="$1" dir="$2" log="$3"; shift 3
  echo "=== $name — started $(date +%H:%M:%S)" | tee -a "$SUMMARY"
  ( cd "$dir" && "$@" ) > "$OUT/$log" 2>&1
  local code=$?
  echo "=== $name — exit $code — $(date +%H:%M:%S)" | tee -a "$SUMMARY"
}

step "app gates"            "$REPO/app"               10-app-gates.log        npm run gates
step "app typecheck"        "$REPO/app"               11-app-typecheck.log     npm run typecheck
step "app test (full)"      "$REPO/app"               12-app-test.log          npm test
step "app golden paths"     "$REPO/app"               13-golden.log            npm run golden
step "contract typecheck"   "$REPO/packages/contract" 14-contract-typecheck.log npm run typecheck
step "contract test"        "$REPO/packages/contract" 15-contract-test.log     npm test
step "server typecheck"     "$REPO/server"            16-server-typecheck.log  npm run typecheck
step "server check-migrations" "$REPO/server"         17-server-check-migrations.log npm run check-migrations
step "server test (full)"   "$REPO/server"            18-server-test.log       npm test
step "release gates"        "$REPO"                   19-release-gates.log     node project-control/release-gates.mjs
echo "=== chain finished $(date +%H:%M:%S)" | tee -a "$SUMMARY"
