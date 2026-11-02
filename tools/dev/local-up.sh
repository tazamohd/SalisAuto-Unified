#!/usr/bin/env bash
# Bring up the SALIS AUTO stack on the host, without Docker.
#
# `docker compose up --build` (see docker-compose.yml) is still the documented
# path. This script is the same stack when no Docker daemon is available: a
# local PostgreSQL 16 cluster, the Fastify API, and the Vite dev server.
#
#   tools/dev/local-up.sh            # db + migrate + seed + API + SPA
#   tools/dev/local-up.sh --api-only # no SPA
#   tools/dev/local-up.sh --no-seed  # migrate, but do not seed the demo tenant
#
# Demo login: owner@salisauto.sa / Salis-Demo-2026 (DEMO_PASSWORD in
# packages/contract/src/demo.ts). Development only — every credential below is
# a local-only default, the same ones docker-compose.yml uses, and none of them
# is fit for a deployment.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PG_PORT="${POSTGRES_PORT:-5432}"
API_PORT="${API_PORT:-3001}"
SPA_PORT="${SPA_PORT:-5173}"
# The hostname the SPA is served on, which is therefore the Origin the browser
# sends to the API and the host the API URL must use. One name for all three, or
# CORS refuses the calls (see CORS_ORIGINS below).
SPA_HOST="${SPA_HOST:-localhost}"
# As root the cluster must be owned by the system `postgres` account (initdb and
# the server refuse to run as root), so it lives where that account can write.
# As an ordinary user it is owned by that user, under their data directory.
if [ -n "${SALIS_PGDATA:-}" ]; then
  PGDATA_DIR="$SALIS_PGDATA"
elif [ "$(id -u)" -eq 0 ]; then
  PGDATA_DIR=/var/lib/postgresql/salisdata
else
  PGDATA_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/salis-auto/pgdata"
fi
RUN_DIR="${SALIS_RUN_DIR:-$REPO/.local-run}"

api_only=0
seed=1
for arg in "$@"; do
  case "$arg" in
    --api-only) api_only=1 ;;
    --no-seed) seed=0 ;;
    -h|--help) sed -n '2,15p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done

say() { printf '\n== %s\n' "$1"; }

PGBIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)"
if [ -z "$PGBIN" ] && ! command -v pg_ctl >/dev/null 2>&1; then
  echo "PostgreSQL server binaries not found (looked in /usr/lib/postgresql/*/bin and \$PATH)." >&2
  echo "Install postgresql-16, or use: docker compose up --build" >&2
  exit 1
fi
PG_CTL="${PGBIN:+$PGBIN/}pg_ctl"
INITDB="${PGBIN:+$PGBIN/}initdb"

# initdb and postgres refuse to run as root, so when this script is root the
# cluster is owned by the system `postgres` account instead.
as_pg() {
  if [ "$(id -u)" -eq 0 ]; then su postgres -c "$1"; else bash -c "$1"; fi
}

say "PostgreSQL cluster at $PGDATA_DIR"
if [ ! -f "$PGDATA_DIR/PG_VERSION" ]; then
  mkdir -p "$PGDATA_DIR"
  if [ "$(id -u)" -eq 0 ]; then chown postgres:postgres "$PGDATA_DIR"; fi
  chmod 700 "$PGDATA_DIR"
  as_pg "$INITDB -D '$PGDATA_DIR' -U postgres --auth-local=trust --auth-host=trust -E UTF8"
fi
if ! pg_isready -h 127.0.0.1 -p "$PG_PORT" >/dev/null 2>&1; then
  as_pg "$PG_CTL -D '$PGDATA_DIR' -l '$PGDATA_DIR/server.log' -o '-p $PG_PORT -k /tmp -c listen_addresses=127.0.0.1' start"
fi
pg_isready -h 127.0.0.1 -p "$PG_PORT"

# The owner role runs the migrations; scripts/migrate.ts then creates the
# non-superuser salis_app role the API connects as, so row-level security
# applies to every API query.
say "Roles and database"
psql -h 127.0.0.1 -p "$PG_PORT" -U postgres -v ON_ERROR_STOP=1 -q <<'SQL'
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'salis') THEN
    CREATE ROLE salis LOGIN SUPERUSER PASSWORD 'salis-local-dev';
  END IF;
END $$;
SQL
psql -h 127.0.0.1 -p "$PG_PORT" -U postgres -tAc \
  "SELECT 1 FROM pg_database WHERE datname = 'salis_auto'" | grep -q 1 ||
  createdb -h 127.0.0.1 -p "$PG_PORT" -U postgres -O salis salis_auto

export NODE_ENV="${NODE_ENV:-development}"
export PORT="$API_PORT"
export HOST="${HOST:-127.0.0.1}"
export LOG_LEVEL="${LOG_LEVEL:-info}"
export DATABASE_ADMIN_URL="postgresql://salis:salis-local-dev@127.0.0.1:$PG_PORT/salis_auto"
export DATABASE_URL="postgresql://salis_app:salis-app-local-dev@127.0.0.1:$PG_PORT/salis_auto"
export DB_APP_PASSWORD="salis-app-local-dev"
export JWT_SECRET="${JWT_SECRET:-local-dev-only-jwt-secret-do-not-deploy-0123456789}"
# Both loopback spellings, because the browser sends whichever one is in the
# address bar and `@fastify/cors` matches the Origin exactly: a SPA opened on
# http://127.0.0.1:5173 against an allowlist naming only http://localhost:5173
# has every API call blocked, login included. The script advertises
# SPA_HOST below and allows the other spelling anyway.
export CORS_ORIGINS="${CORS_ORIGINS:-http://localhost:$SPA_PORT,http://127.0.0.1:$SPA_PORT}"
export SALIS_SEED_DEMO="${SALIS_SEED_DEMO:-true}"

# packages/contract is imported from source, so it needs its own install.
# `npm ci` rather than `npm install`: it installs exactly the lockfile and never
# rewrites it, so bringing the stack up leaves no diff in the working tree.
for pkg in packages/contract server $([ "$api_only" -eq 1 ] || echo app); do
  if [ ! -d "$REPO/$pkg/node_modules" ]; then
    say "install ($pkg)"
    if [ -f "$REPO/$pkg/package-lock.json" ]; then
      (cd "$REPO/$pkg" && npm ci --no-audit --no-fund)
    else
      (cd "$REPO/$pkg" && npm install --no-audit --no-fund)
    fi
  fi
done

say "Migrations"
(cd "$REPO/server" && npm run db:migrate)

# scripts/seed.ts inserts fixed ids and is not idempotent, so it only runs on a
# database that has not been seeded yet. To reseed from scratch, which drops and
# rebuilds the schema: cd server && npm run db:reset && npm run db:seed:passwords
#
# The password step is deliberately NOT conditional on that. `seed.ts` never
# writes a password hash ("a seeded password hash in a repository is a
# credential in a repository"), and `db:reset` does not run
# set-demo-passwords.ts either, so a database that has been reset has the demo
# org but no account anyone can sign in to. Keying the password step off the
# org's existence would print credentials that return 401. It is idempotent, so
# it simply runs whenever the demo tenant is wanted.
if [ "$seed" -eq 1 ]; then
  seeded="$(psql "$DATABASE_ADMIN_URL" -tAc \
    "SELECT count(*) FROM organizations WHERE id = '01JAAAAAAAAAAAAAAAAAAAAAA1'" 2>/dev/null || echo 0)"
  if [ "${seeded:-0}" -eq 0 ]; then
    say "Demo tenant"
    (cd "$REPO/server" && npm run db:seed)
  else
    say "Demo tenant already present - skipping seed"
  fi
  say "Demo passwords"
  (cd "$REPO/server" && npm run db:seed:passwords)
fi

mkdir -p "$RUN_DIR"

# A port already answering is a server this script did not start — most often
# one orphaned by an earlier run. Starting anyway is the dangerous case: the new
# `npm run start` loses the bind, exits, and the health check below passes
# against the stale process, so the script reports a stack that is not the one
# it just built. Refuse instead, and say what to do.
assert_port_free() {
  local port="$1" what="$2"
  if curl -fsS -m 2 "http://127.0.0.1:$port/" >/dev/null 2>&1 ||
     curl -fsS -m 2 "http://127.0.0.1:$port/health" >/dev/null 2>&1; then
    echo "Something is already listening on port $port, where the $what goes." >&2
    echo "Stop it first (an earlier run of this script, perhaps), or pick another" >&2
    echo "port: API_PORT=... SPA_PORT=... tools/dev/local-up.sh" >&2
    exit 1
  fi
}

# Job control, so each background job below becomes the leader of its own
# process group. `npm run start` is a chain -- subshell, npm, sh, tsx, node --
# and a signal sent to the job's pid reaches only the subshell: the node server
# survives, keeps the port, and outlives the launcher. Killing the group
# reaches the whole chain.
set -m

pids=()
stop_tree() {
  local pid="$1" signal="${2:-TERM}"
  kill -"$signal" "-$pid" 2>/dev/null || kill -"$signal" "$pid" 2>/dev/null || true
}
cleanup() {
  trap - EXIT INT TERM
  for pid in "${pids[@]:-}"; do [ -n "$pid" ] && stop_tree "$pid" TERM; done
  # Give them a moment to go down cleanly, then insist.
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    local alive=0
    for pid in "${pids[@]:-}"; do
      [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null && alive=1
    done
    [ "$alive" -eq 0 ] && return 0
    sleep 0.5
  done
  for pid in "${pids[@]:-}"; do [ -n "$pid" ] && stop_tree "$pid" KILL; done
}
trap cleanup EXIT INT TERM

assert_port_free "$API_PORT" "API"
[ "$api_only" -eq 0 ] && assert_port_free "$SPA_PORT" "SPA"

say "API on http://$SPA_HOST:$API_PORT"
(cd "$REPO/server" && npm run start >"$RUN_DIR/api.log" 2>&1) &
pids+=("$!")

for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:$API_PORT/health" >/dev/null 2>&1; then break; fi
  sleep 1
done
if ! curl -fsS "http://127.0.0.1:$API_PORT/health"; then
  echo; echo "API did not become healthy. Last log lines:" >&2
  tail -30 "$RUN_DIR/api.log" >&2
  exit 1
fi
echo

if [ "$api_only" -eq 0 ]; then
  say "SPA on http://$SPA_HOST:$SPA_PORT"
  (cd "$REPO/app" && VITE_API_URL="http://$SPA_HOST:$API_PORT/api/v1" \
    npx vite --host "$SPA_HOST" --port "$SPA_PORT" >"$RUN_DIR/spa.log" 2>&1) &
  pids+=("$!")
fi

cat <<EOF

SALIS AUTO is up.
  API   http://$SPA_HOST:$API_PORT/api/v1   (health: /health)
$([ "$api_only" -eq 0 ] && echo "  SPA   http://$SPA_HOST:$SPA_PORT")
  Login owner@salisauto.sa / Salis-Demo-2026
  Logs  $RUN_DIR/

Ctrl-C stops the API and SPA. The PostgreSQL cluster keeps running:
  $PG_CTL -D $PGDATA_DIR stop
EOF

wait
