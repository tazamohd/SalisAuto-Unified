#!/usr/bin/env bash
# Runs ON THE VPS, called by the deploy workflow ONLY after its external HTTPS
# verification succeeded:
#
#   SALIS_ENV=stage bash /opt/salis/staging/src/deploy/stack/mark-verified.sh <revision>
#
# Promotes the image now serving traffic to the rollback baseline:
#   <image>:verified  = the newest image that passed external verification
#   <image>:previous  = the verified image before that
# (<image> is salis-api for stage, salis-api-<env> otherwise; see env.sh.)
# A deploy that came up healthy but failed verification never reaches this
# script, so re-running deploy.sh cannot overwrite the last known-good image.
# Idempotent. Refuses if <revision> is not the revision deploy.sh last deployed.
set -euo pipefail

REVISION="${1:?usage: mark-verified.sh <revision>}"
. "$(dirname "$0")/env.sh"

cd "$(dirname "$0")"
compose() { docker compose --env-file "$ENV_FILE" -f docker-compose.yml "$@"; }

deployed="$(cat "$ROOT/DEPLOYED_REVISION" 2>/dev/null || true)"
[ "$deployed" = "$REVISION" ] || { echo "refusing: deployed revision is '$deployed', not '$REVISION'" >&2; exit 1; }

cid="$(compose ps -q api 2>/dev/null || true)"
[ -n "$cid" ] || { echo "refusing: no running api container" >&2; exit 1; }
[ "$(docker inspect -f '{{.State.Health.Status}}' "$cid")" = "healthy" ] || { echo "refusing: api is not healthy" >&2; exit 1; }

candidate="$(docker inspect -f '{{.Image}}' "$cid")"
current="$(docker image inspect -f '{{.Id}}' "$SALIS_IMAGE_REPO:verified" 2>/dev/null || true)"
if [ "$current" = "$candidate" ]; then
  echo "$SALIS_IMAGE_REPO:verified already points at this image"
else
  # The revision the rotated-out image was verified for, so rollback.sh can
  # name what <image>:previous is (the image alone does not say).
  [ -f "$ROOT/VERIFIED_REVISION" ] && cp "$ROOT/VERIFIED_REVISION" "$ROOT/PREVIOUS_REVISION"
  [ -z "$current" ] || docker tag "$current" "$SALIS_IMAGE_REPO:previous"
  docker tag "$candidate" "$SALIS_IMAGE_REPO:verified"
fi
echo "$REVISION" > "$ROOT/VERIFIED_REVISION"
echo "marked $REVISION verified ($SALIS_IMAGE_REPO:verified, $SALIS_ENV); rollback baseline updated"
