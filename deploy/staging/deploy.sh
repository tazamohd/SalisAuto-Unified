#!/usr/bin/env bash
# Runs ON THE VPS, from the checkout the deploy workflow just unpacked
# (/opt/salis/staging/src). Also the manual redeploy:
#
#   bash /opt/salis/staging/src/deploy/staging/deploy.sh [revision-label]
#
# Builds the api image, (re)starts the stack, and does not return success until
# the api's /ready healthcheck is green. It exits non-zero — with the api's
# last log lines on stderr — if it never gets there, so a bad deploy fails the
# workflow instead of looking finished.
set -euo pipefail

ROOT="${SALIS_STAGING_ROOT:-/opt/salis/staging}"
ENV_FILE="$ROOT/.env"
REVISION="${1:-unknown}"

[ -f "$ENV_FILE" ] || { echo "missing $ENV_FILE — see deploy/staging/README.md" >&2; exit 1; }
# The file holds database passwords and the JWT key.
chmod 600 "$ENV_FILE"

cd "$(dirname "$0")"
compose() { docker compose --env-file "$ENV_FILE" -f docker-compose.yml "$@"; }

compose config --quiet   # fails early, with a readable message, on a bad .env

# Keep the image that is serving traffic as :previous, for a one-command
# rollback — but only while it is healthy, so re-running after a failed deploy
# cannot overwrite the last known-good image with the broken one.
running="$(compose ps -q api 2>/dev/null || true)"
if [ -n "$running" ] && [ "$(docker inspect -f '{{.State.Health.Status}}' "$running" 2>/dev/null)" = "healthy" ]; then
  docker tag "$(docker inspect -f '{{.Image}}' "$running")" salis-api:previous
fi

compose up -d --build --remove-orphans --wait --wait-timeout 300 || {
  echo "deploy FAILED — api did not become healthy. Last api logs:" >&2
  compose logs --tail 80 api >&2 || true
  exit 1
}

echo "$REVISION" > "$ROOT/DEPLOYED_REVISION"
docker image prune -f >/dev/null   # dangling layers only; tagged images stay
echo "deployed $REVISION; api healthy"
