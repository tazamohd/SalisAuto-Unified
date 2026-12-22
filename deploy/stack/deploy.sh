#!/usr/bin/env bash
# Runs ON THE VPS, from the checkout the deploy workflow just unpacked
# ($ROOT/src; env.sh says where $ROOT is for each environment). Also the
# manual redeploy:
#
#   SALIS_ENV=stage bash /opt/salis/staging/src/deploy/stack/deploy.sh [revision-label]
#
# SALIS_ENV is stage (the default), delivery or production.
# 1. Migrates the database with the GUARDED migrator (`npm run
#    db:migrate:deploy`, server/scripts/deploy-migrate.ts): advisory lock,
#    pg_dump backup first (kept in $ROOT/backups), distinct owner/app roles,
#    post-migration RLS verification. The api container does NOT migrate on
#    start in this stack (SALIS_SKIP_MIGRATE=true in docker-compose.yml): the
#    database holds real data, and docs/29_OPERATIONS_DEVOPS/
#    BACKUP_RESTORE_DRILL.md makes this the only supported migrator for it.
# 2. Builds the api image and (re)starts the stack, and does not return success
#    until the api's /ready healthcheck is green. It exits non-zero — with the
#    api's last log lines on stderr, scrubbed by failure-logs.sh — if it never gets there, so a bad deploy
#    fails the workflow instead of looking finished.
#
# It does NOT touch the rollback tags: an image only becomes the rollback
# baseline after the workflow's external HTTPS verification succeeds
# (mark-verified.sh, called by the workflow). See README.md section 6.
set -euo pipefail

. "$(dirname "$0")/env.sh"
REVISION="${1:-unknown}"

[ -f "$ENV_FILE" ] || { echo "missing $ENV_FILE — see deploy/stack/README.md" >&2; exit 1; }
# The file holds database passwords and the JWT key.
chmod 600 "$ENV_FILE"

cd "$(dirname "$0")"
SRC="$(cd ../.. && pwd)"
compose() { docker compose --env-file "$ENV_FILE" -f docker-compose.yml "$@"; }

compose config --quiet   # fails early, with a readable message, on a bad .env

# ── 1. Guarded migration (host-side; needs node >= 22, npm, pg client 16) ────
# deploy-migrate resolves pg_dump/pg_restore via PG_BIN when set; prefer the
# Debian/Ubuntu postgresql-client-16 directory when it exists (the client must
# match the server's major version — BACKUP_RESTORE_DRILL.md section 3).
if [ -z "${PG_BIN:-}" ] && [ -d /usr/lib/postgresql/16/bin ]; then export PG_BIN=/usr/lib/postgresql/16/bin; fi
for tool in node npm; do
  command -v "$tool" >/dev/null 2>&1 || { echo "missing '$tool' on the VPS — see 'VPS prerequisites' in deploy/stack/README.md" >&2; exit 1; }
done
for tool in pg_dump pg_restore; do
  if [ -n "${PG_BIN:-}" ]; then [ -x "$PG_BIN/$tool" ] || { echo "PG_BIN=$PG_BIN has no $tool" >&2; exit 1; }
  else command -v "$tool" >/dev/null 2>&1 || { echo "missing '$tool' on the VPS (apt install postgresql-client-16) — see deploy/stack/README.md" >&2; exit 1; }
  fi
done
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] || { echo "node >= 22 required (found $(node -v))" >&2; exit 1; }
# Backups must outlive this checkout (src/ is replaced on every deploy).
export DEPLOY_BACKUP_DIR="${DEPLOY_BACKUP_DIR:-$ROOT/backups}"
mkdir -p -m 700 "$DEPLOY_BACKUP_DIR"

echo "migrating (guarded): npm ci, then db:migrate:deploy"
npm ci --include=dev --no-audit --no-fund --prefix "$SRC/packages/contract" >/dev/null
npm ci --include=dev --no-audit --no-fund --prefix "$SRC/server" >/dev/null
# `node --env-file` reads the same .env the api container gets (it never
# overrides a variable already set in the shell). server/package.json's
# db:migrate:deploy is `tsx scripts/deploy-migrate.ts`; this is that entry
# point with the env loaded.
#
# `host.docker.internal` (docker-compose.yml's extra_hosts) names the VPS host
# only INSIDE the api container. This migrator runs on the host itself, where
# that name does not resolve, so here — and only here — it becomes 127.0.0.1.
# The value is exported inside the subshell, so it never reaches `compose`.
host_side_url() {
  node --env-file="$ENV_FILE" -e 'const u = process.env[process.argv[1]] ?? ""; if (u.includes("@host.docker.internal")) process.stdout.write(u.replace("@host.docker.internal", "@127.0.0.1"))' "$1"
}
(
  for var in DATABASE_URL DATABASE_ADMIN_URL BACKUP_DATABASE_URL; do
    rewritten="$(host_side_url "$var")"
    if [ -n "$rewritten" ]; then export "$var=$rewritten"; fi
  done
  cd "$SRC/server" && node --env-file="$ENV_FILE" --import tsx scripts/deploy-migrate.ts
) || {
  echo "deploy FAILED — guarded migration did not complete; the api was NOT restarted." >&2
  echo "The pre-migration backup (if it got that far) is in $DEPLOY_BACKUP_DIR." >&2
  exit 1
}

# ── 2. Build and start ───────────────────────────────────────────────────────
compose up -d --build --remove-orphans --wait --wait-timeout 300 || {
  echo "deploy FAILED — a service did not become healthy." >&2
  # This lands in the public Actions log, so it goes through failure-logs.sh,
  # which removes codes, reset/invite links and tokens. The web service's log
  # is not printed: its nginx logs no requests (nginx.conf), and the api's
  # log already shows whether the app could reach it.
  bash "$(pwd)/failure-logs.sh" 80 api >&2 || true
  exit 1
}

echo "$REVISION" > "$ROOT/DEPLOYED_REVISION"
docker image prune -f >/dev/null   # dangling layers only; tagged images stay
echo "deployed $REVISION to $SALIS_ENV; api healthy (not yet externally verified — see mark-verified.sh)"
