#!/usr/bin/env bash
# Runs ON THE VPS. The application half of README.md section 6, as a guarded
# command instead of four copy-pasted lines an incident responder must get
# right at 2am:
#
#   SALIS_ENV=stage bash /opt/salis/staging/src/deploy/stack/rollback.sh \
#     --reason "login 500s after 3a1b2c; verified image serves fine" \
#     --to verified
#
# What it does:
#   1. re-tags <image>:<verified|previous> as the tag compose runs (env.sh
#      names both per environment; for stage, salis-api:verified ->
#      salis-api:staging) and restarts the api with --no-build --wait;
#   2. waits for the healthcheck, prints the state;
#   3. appends one JSON line to $ROOT/ROLLBACK_LOG — the versioned record of
#      who rolled what back to which image, and why;
#   4. rewrites $ROOT/DEPLOYED_REVISION so a stale mark-verified.sh run
#      (its check is "the revision I deployed is still the one serving")
#      refuses rather than promoting an image that is no longer serving.
#
# What it refuses:
#   - no --reason: a rollback nobody wrote a reason for is an unauditable one;
#   - the target tag does not exist locally (nothing to roll back to);
#   - the running image IS the target image ("rolling back" onto the broken
#     image itself changes nothing and looks like success);
#   - no evidence the previous release runs on the current schema. Either
#     --prev-server-dir <dir> (a checkout of the target revision; the scanner
#     runs and must say additive) or --assume-additive "<where it was proved>"
#     naming the rehearsal record or drill that proved it. The database
#     restore path is NOT here: it loses writes and needs the owner
#     (GO_LIVE_RUNBOOK.md section 9.3, BACKUP_RESTORE_DRILL.md section 8).
#
# Options:
#   --to verified|previous   rollback target (default: verified)
#   --reason "text"          required; recorded verbatim in the log
#   --prev-server-dir <dir>  server/ checkout of the target revision; runs
#                            scripts/check-schema-compat.mjs against the
#                            deployed src and hard-fails on incompatible
#   --assume-additive "text" cites the evidence when no checkout is at hand
#   --dry-run                check everything, tag and restart nothing
set -euo pipefail

SRC=""
TO="verified"
REASON=""
PREV_SERVER_DIR=""
ASSUME_ADDITIVE=""
DRY_RUN=0

die() { echo "rollback: $*" >&2; exit 1; }
while [ $# -gt 0 ]; do
  case "$1" in
    --to) TO="${2:?}"; shift 2 ;;
    --reason) REASON="${2:?}"; shift 2 ;;
    --prev-server-dir) PREV_SERVER_DIR="${2:?}"; shift 2 ;;
    --assume-additive) ASSUME_ADDITIVE="${2:?}"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    *) die "unknown argument $1" ;;
  esac
done

[ "$TO" = "verified" ] || [ "$TO" = "previous" ] || die "--to must be 'verified' or 'previous'"
HERE="$(cd "$(dirname "$0")" && pwd)"
. "$HERE/env.sh"
SRC="$ROOT/src"
[ -n "$REASON" ] || die "a --reason is required: the rollback log is evidence, not decoration"
[ -f "$ENV_FILE" ] || die "missing $ENV_FILE — see deploy/stack/README.md"
cd "$(dirname "$0")"
compose() { docker compose --env-file "$ENV_FILE" -f docker-compose.yml "$@"; }
compose config --quiet || die "compose cannot read the stack configuration"

# ── the rollback target must exist, and must not be what is already running ──
target_id="$(docker image inspect -f '{{.Id}}' "$SALIS_IMAGE_REPO:$TO" 2>/dev/null || true)"
[ -n "$target_id" ] || die "$SALIS_IMAGE_REPO:$TO does not exist on this host — no verified image to roll back to"
if [ "$TO" = "previous" ]; then
  docker image inspect "$SALIS_IMAGE_REPO:verified" >/dev/null 2>&1 || \
    die "--to previous makes no sense without $SALIS_IMAGE_REPO:verified (the chain is broken)"
fi
cid="$(compose ps -q api 2>/dev/null || true)"
[ -n "$cid" ] || die "no running api container — the stack is down, this is a recovery, not a rollback"
running_id="$(docker inspect -f '{{.Image}}' "$cid")"
[ "$running_id" = "$target_id" ] && \
  die "the api is already running $SALIS_IMAGE_REPO:$TO — rolling back onto it would change nothing. If $TO is the broken image, the target is the OTHER tag (README section 6)."

# ── schema compatibility: the older code must run on the newer schema ───────
# Migrations only move forward, so the rolled-back image will face the schema
# the current deploy left behind. Prove it here, or cite where it was proved.
deployed_rev="$(cat "$ROOT/DEPLOYED_REVISION" 2>/dev/null || echo unknown)"
compat_evidence=""
if [ -n "$PREV_SERVER_DIR" ]; then
  command -v node >/dev/null 2>&1 || die "--prev-server-dir needs node on the VPS (deploy.sh requires it too)"
  [ -d "$PREV_SERVER_DIR/drizzle" ] || die "$PREV_SERVER_DIR has no drizzle/ — pass the server/ checkout of the target revision"
  echo "checking schema compatibility ($PREV_SERVER_DIR -> $SRC/server)"
  if ! (cd "$SRC/server" && node scripts/check-schema-compat.mjs "$PREV_SERVER_DIR" .); then
    die "schema is NOT additive for this range: an application rollback cannot run the older code. The database restore path (GO_LIVE_RUNBOOK section 9.3) needs the owner's approval and loses writes — it is not performed by this script."
  fi
  compat_evidence="scanner: additive ($PREV_SERVER_DIR vs deployed $deployed_rev)"
elif [ -n "$ASSUME_ADDITIVE" ]; then
  compat_evidence="assumed additive: $ASSUME_ADDITIVE"
else
  die "no schema-compatibility evidence: pass --prev-server-dir <target revision's server/> so the scanner can decide, or --assume-additive \"<rehearsal or drill record that proved it>\""
fi

target_rev="unknown"
if [ "$TO" = "verified" ] && [ -f "$ROOT/VERIFIED_REVISION" ]; then
  target_rev="$(cat "$ROOT/VERIFIED_REVISION")"
elif [ "$TO" = "previous" ] && [ -f "$ROOT/PREVIOUS_REVISION" ]; then
  target_rev="$(cat "$ROOT/PREVIOUS_REVISION")"
fi

echo "rollback $SALIS_IMAGE_REPO:$TO (image ${target_id%%:*} truncated; revision $target_rev) over $deployed_rev"
if [ "$DRY_RUN" = "1" ]; then
  echo "dry run: checks passed; nothing tagged, nothing restarted"
  exit 0
fi

docker tag "$SALIS_IMAGE_REPO:$TO" "$SALIS_API_IMAGE"
compose up -d --no-build --remove-orphans --wait --wait-timeout 300 || {
  echo "rollback FAILED — api did not become healthy on $TO. Last logs:" >&2
  compose logs --tail 80 api >&2 || true
  exit 1
}

now="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
operator="${SUDO_USER:-${USER:-unknown}}"
printf '%s\n' "{\"at\":\"$now\",\"from\":\"$deployed_rev\",\"toTag\":\"$TO\",\"toImage\":\"$target_id\",\"toRevision\":\"$target_rev\",\"reason\":\"$REASON\",\"compat\":\"$compat_evidence\",\"operator\":\"$operator\"}" >> "$ROOT/ROLLBACK_LOG"
printf 'rollback:%s:%s\n' "$TO" "$target_rev" > "$ROOT/DEPLOYED_REVISION"
echo "rolled back to $SALIS_IMAGE_REPO:$TO ($target_rev); api healthy"
echo "next: run the external HTTPS verification (README section 4 step 2's checks) before treating it as the new baseline"
