#!/usr/bin/env bash
# Runs ON THE VPS, called by the deploy workflow ONLY after its external HTTPS
# verification succeeded:
#
#   bash /opt/salis/staging/src/deploy/staging/mark-verified.sh <revision>
#
# Promotes the image now serving traffic to the rollback baseline:
#   salis-api:verified  = the newest image that passed external verification
#   salis-api:previous  = the verified image before that
# A deploy that came up healthy but failed verification never reaches this
# script, so re-running deploy.sh cannot overwrite the last known-good image.
# Idempotent. Refuses if <revision> is not the revision deploy.sh last deployed.
set -euo pipefail

ROOT="${SALIS_STAGING_ROOT:-/opt/salis/staging}"
ENV_FILE="$ROOT/.env"
REVISION="${1:?usage: mark-verified.sh <revision>}"

cd "$(dirname "$0")"
compose() { docker compose --env-file "$ENV_FILE" -f docker-compose.yml "$@"; }

deployed="$(cat "$ROOT/DEPLOYED_REVISION" 2>/dev/null || true)"
[ "$deployed" = "$REVISION" ] || { echo "refusing: deployed revision is '$deployed', not '$REVISION'" >&2; exit 1; }

cid="$(compose ps -q api 2>/dev/null || true)"
[ -n "$cid" ] || { echo "refusing: no running api container" >&2; exit 1; }
[ "$(docker inspect -f '{{.State.Health.Status}}' "$cid")" = "healthy" ] || { echo "refusing: api is not healthy" >&2; exit 1; }

candidate="$(docker inspect -f '{{.Image}}' "$cid")"
current="$(docker image inspect -f '{{.Id}}' salis-api:verified 2>/dev/null || true)"
if [ "$current" = "$candidate" ]; then
  echo "salis-api:verified already points at this image"
else
  # The revision the rotated-out image was verified for, so rollback.sh can
  # name what salis-api:previous is (the image alone does not say).
  [ -f "$ROOT/VERIFIED_REVISION" ] && cp "$ROOT/VERIFIED_REVISION" "$ROOT/PREVIOUS_REVISION"
  [ -z "$current" ] || docker tag "$current" salis-api:previous
  docker tag "$candidate" salis-api:verified
fi
echo "$REVISION" > "$ROOT/VERIFIED_REVISION"
echo "marked $REVISION verified (salis-api:verified); rollback baseline updated"
