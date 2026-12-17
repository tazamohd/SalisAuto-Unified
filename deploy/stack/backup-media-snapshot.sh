#!/usr/bin/env bash
# Runs ON THE VPS, called by the backup subsystem (BACKUP_MEDIA_SNAPSHOT, set by
# backup.sh) after it has dumped the database and before it archives media.
# Copies the photos and documents out of the running api container, whose
# named volume the deploy user cannot read on disk, into the snapshot
# directory backup.sh named in BACKUP_MEDIA_SNAPSHOT_DIR.
#
# It runs after the dump on purpose: a copy taken before it could miss an
# upload whose row the dump then holds, and that document would restore with
# no file. A copy taken after can only hold extra files, which a restore
# ignores.
set -euo pipefail

. "$(dirname "$0")/env.sh"
cd "$(dirname "$0")"

media="${BACKUP_MEDIA_SNAPSHOT_DIR:?BACKUP_MEDIA_SNAPSHOT_DIR is not set}"
case "$media" in /*) ;; *) echo "BACKUP_MEDIA_SNAPSHOT_DIR must be absolute" >&2; exit 1 ;; esac
rm -rf -- "$media"
mkdir -p -m 700 "$media"
docker compose --env-file "$ENV_FILE" -f docker-compose.yml cp api:/repo/server/var/. "$media/" >/dev/null
