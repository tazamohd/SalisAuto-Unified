#!/usr/bin/env bash
# Runs ON THE VPS: the scheduled, encrypted backup of one environment's
# database AND its inspection photos and documents, shipped off the host by
# the backup subsystem (`npm run ops:backup -- run`, server/scripts/
# backup-scheduled.ts). The systemd timer in ./systemd runs it nightly:
#
#   SALIS_ENV=production bash /opt/salis/production/src/deploy/stack/backup.sh
#
# It is NOT the pre-migration dump that deploy.sh takes; that one stays in
# <root>/backups and only covers the moment of a deploy.
#
# Everything it needs comes from <root>/.env, which must set at least
# BACKUP_ENCRYPTION_KEY, BACKUP_OFFHOST (s3 or directory) and that driver's
# settings, and BACKUP_DATABASE_URL (a BYPASSRLS role; defaults to
# DATABASE_ADMIN_URL). The subsystem refuses, and backs up nothing, when any of
# them is missing. Its state lives under <root>, not in src/, because src/ is
# replaced on every deploy: status <root>/backup/status.json, lock
# <root>/backup/.lock, scratch space <root>/backup/work.
#
# Exit status is the subsystem's: non-zero when the backup did not complete, so
# systemd marks the run failed. `ops:backup -- check` answers whether the last
# good backup is late.
set -euo pipefail

. "$(dirname "$0")/env.sh"

[ -f "$ENV_FILE" ] || { echo "missing $ENV_FILE — see deploy/stack/README.md" >&2; exit 1; }
cd "$(dirname "$0")"
SRC="$(cd ../.. && pwd)"
compose() { docker compose --env-file "$ENV_FILE" -f docker-compose.yml "$@"; }

[ -d "$SRC/server/node_modules" ] || { echo "no $SRC/server/node_modules: run a deploy first (deploy.sh installs them)" >&2; exit 1; }
if [ -z "${PG_BIN:-}" ] && [ -d /usr/lib/postgresql/16/bin ]; then export PG_BIN=/usr/lib/postgresql/16/bin; fi

STATE="$ROOT/backup"
WORK="$STATE/work"
mkdir -p -m 700 "$STATE" "$WORK"
export BACKUP_STATUS_FILE="${BACKUP_STATUS_FILE:-$STATE/status.json}"
export BACKUP_LOCK_FILE="${BACKUP_LOCK_FILE:-$STATE/.lock}"
export BACKUP_WORK_DIR="${BACKUP_WORK_DIR:-$WORK}"
export BACKUP_RELEASE_SHA="${BACKUP_RELEASE_SHA:-$(cat "$ROOT/DEPLOYED_REVISION" 2>/dev/null || echo unknown)}"
export BACKUP_MODE=live

# The photos and documents live in the api container's named volume, which
# the deploy user cannot read on disk. The subsystem calls
# backup-media-snapshot.sh to copy them out of the running container AFTER it
# has dumped the database (a copy taken before could miss an upload whose row
# the dump holds), then archives the snapshot directory.
media="$WORK/media"
rm -rf -- "$media"
export BACKUP_MEDIA_SNAPSHOT="$(pwd)/backup-media-snapshot.sh"
export BACKUP_MEDIA_SNAPSHOT_DIR="$media"
export BACKUP_MEDIA_DIRS="$media/inspection-media,$media/documents"
cleanup() { rm -rf -- "$media"; }
trap cleanup EXIT

# Same as deploy.sh: `host.docker.internal` names the VPS host only inside the
# containers; this runs on the host, where it is 127.0.0.1.
host_side_url() {
  node --env-file="$ENV_FILE" -e 'const u = process.env[process.argv[1]] ?? ""; if (u.includes("@host.docker.internal")) process.stdout.write(u.replace("@host.docker.internal", "@127.0.0.1"))' "$1"
}
for var in DATABASE_URL DATABASE_ADMIN_URL BACKUP_DATABASE_URL; do
  rewritten="$(host_side_url "$var")"
  if [ -n "$rewritten" ]; then export "$var=$rewritten"; fi
done

cd "$SRC/server"
node --env-file="$ENV_FILE" --import tsx scripts/backup-scheduled.ts run
