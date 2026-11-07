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

# The major version this stack is built for (docker-compose.yml pins postgres:16),
# not merely the newest installed: binaries of one major cannot start another
# major's cluster, so picking the highest version would break a machine that has
# both -- it would initialize a newer cluster than the stack expects, or fail to
# start the existing 16 one.
PG_MAJOR="${SALIS_PG_MAJOR:-16}"
PGBIN=""
for candidate in \
  "/usr/lib/postgresql/$PG_MAJOR/bin" \
  "/usr/pgsql-$PG_MAJOR/bin" \
  "/opt/homebrew/opt/postgresql@$PG_MAJOR/bin" \
  "/usr/local/opt/postgresql@$PG_MAJOR/bin"
do
  if [ -x "$candidate/initdb" ]; then PGBIN="$candidate"; break; fi
done
if [ -z "$PGBIN" ]; then
  # Nothing version-specific found: accept a PATH pg_ctl only if it is the right
  # major, so we never silently drive the cluster with the wrong binaries.
  if command -v pg_ctl >/dev/null 2>&1 && pg_ctl --version 2>/dev/null | grep -qE "[( ]$PG_MAJOR\."; then
    PGBIN=""
  else
    echo "PostgreSQL $PG_MAJOR server binaries not found." >&2
    echo "Looked in /usr/lib/postgresql/$PG_MAJOR/bin, /usr/pgsql-$PG_MAJOR/bin," >&2
    echo "the Homebrew postgresql@$PG_MAJOR prefixes, and \$PATH." >&2
    echo "Install postgresql-$PG_MAJOR, or use: docker compose up --build" >&2
    exit 1
  fi
fi
# Every PostgreSQL tool is resolved here, the client ones included. Locating only
# the server binaries and then calling `psql`, `pg_isready` and `createdb` by
# bare name made them depend on $PATH -- and the directories searched above
# (/usr/pgsql-16/bin, the Homebrew prefixes) are commonly not on it, so the
# script would start the cluster and then die on `pg_isready: command not found`.
# Resolving them together also keeps every call on the chosen major version
# rather than whichever client happens to come first on $PATH.
pg_tool() {
  local name="$1"
  if [ -n "$PGBIN" ] && [ -x "$PGBIN/$name" ]; then
    printf '%s\n' "$PGBIN/$name"
    return 0
  fi
  if command -v "$name" >/dev/null 2>&1; then
    command -v "$name"
    return 0
  fi
  echo "PostgreSQL tool '$name' not found (looked in ${PGBIN:-\$PATH} and \$PATH)." >&2
  echo "Install the postgresql-$PG_MAJOR client tools, or use: docker compose up --build" >&2
  return 1
}
PG_CTL="$(pg_tool pg_ctl)"
INITDB="$(pg_tool initdb)"
PG_ISREADY="$(pg_tool pg_isready)"
PSQL="$(pg_tool psql)"
CREATEDB="$(pg_tool createdb)"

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
  # `--auth-host=scram-sha-256`, not trust: a TCP listener that trusts every
  # caller lets any process on the machine connect as the superuser without a
  # password, which loopback binding does not prevent -- it keeps other hosts
  # out, not other local users. The API and the migrations authenticate with
  # the passwords set below, so they are unaffected.
  #
  # Local socket connections stay on trust, but the socket is placed inside
  # PGDATA (mode 0700, owned by the cluster's own user) rather than in /tmp,
  # so reaching it already requires being that user or root. That is what the
  # bootstrap `psql`/`createdb` below use, as that user.
  as_pg "$INITDB -D '$PGDATA_DIR' -U postgres --auth-local=trust --auth-host=scram-sha-256 -E UTF8"
else
  existing="$(cat "$PGDATA_DIR/PG_VERSION" 2>/dev/null || echo '')"
  if [ -n "$existing" ] && [ "$existing" != "$PG_MAJOR" ]; then
    echo "The cluster at $PGDATA_DIR is PostgreSQL $existing, but this script drives $PG_MAJOR." >&2
    echo "Binaries of one major refuse to start another major's cluster. Either point this" >&2
    echo "run at its own directory (SALIS_PGDATA=... tools/dev/local-up.sh), or drive the" >&2
    echo "existing one (SALIS_PG_MAJOR=$existing), or remove it if it is disposable." >&2
    exit 1
  fi
fi

# Whether OUR cluster is up, not merely whether something answers on the port.
# `pg_isready` only proves a server is listening: if another cluster holds the
# port, skipping the start and carrying on would create roles and run this
# stack's migrations inside someone else's database.
cluster_is_running() { as_pg "$PG_CTL status -D '$PGDATA_DIR'" >/dev/null 2>&1; }

if cluster_is_running; then
  :
elif "$PG_ISREADY" -h 127.0.0.1 -p "$PG_PORT" >/dev/null 2>&1; then
  echo "A PostgreSQL server is already listening on port $PG_PORT, and it is not the" >&2
  echo "cluster at $PGDATA_DIR. Refusing to create roles or run migrations in it." >&2
  echo "Stop it, or use another port: POSTGRES_PORT=... tools/dev/local-up.sh" >&2
  exit 1
else
  as_pg "$PG_CTL -D '$PGDATA_DIR' -l '$PGDATA_DIR/server.log' -o '-p $PG_PORT -k \"$PGDATA_DIR\" -c listen_addresses=127.0.0.1' start"
fi
"$PG_ISREADY" -h 127.0.0.1 -p "$PG_PORT"

# The owner role runs the migrations; scripts/migrate.ts then creates the
# non-superuser salis_app role the API connects as, so row-level security
# applies to every API query.
say "Roles and database"
bootstrap_sql="$(mktemp)"
chmod a+r "$bootstrap_sql"
cat >"$bootstrap_sql" <<'SQL'
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'salis') THEN
    CREATE ROLE salis LOGIN SUPERUSER PASSWORD 'salis-local-dev';
  END IF;
END $$;
SQL
as_pg "\"$PSQL\" -h '$PGDATA_DIR' -p $PG_PORT -U postgres -v ON_ERROR_STOP=1 -q -f '$bootstrap_sql'"
rm -f "$bootstrap_sql"
if ! as_pg "\"$PSQL\" -h '$PGDATA_DIR' -p $PG_PORT -U postgres -tAc \"SELECT 1 FROM pg_database WHERE datname = 'salis_auto'\"" | grep -q 1; then
  as_pg "\"$CREATEDB\" -h '$PGDATA_DIR' -p $PG_PORT -U postgres -O salis salis_auto"
fi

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
# Both loopback spellings, plus SPA_HOST itself when it is neither of them: the
# SPA is served on SPA_HOST, so that is the Origin the browser sends, and a
# custom one (demo.localhost, say) would otherwise be missing from the list and
# have its API calls blocked.
default_cors_origins="http://localhost:$SPA_PORT,http://127.0.0.1:$SPA_PORT"
case "$SPA_HOST" in
  localhost | 127.0.0.1) ;;
  *) default_cors_origins="http://$SPA_HOST:$SPA_PORT,$default_cors_origins" ;;
esac
export CORS_ORIGINS="${CORS_ORIGINS:-$default_cors_origins}"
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

# The bootstrap above went through the socket inside PGDATA; everything from
# here on -- the migrations, the seed, the API -- goes over TCP through
# DATABASE_ADMIN_URL/DATABASE_URL. Those are two different doors, and nothing so
# far has established that they open onto the same cluster: `pg_ctl status`
# proves our cluster runs, `pg_isready` proves something answers on the port,
# and a cluster running socket-only leaves that TCP port free for a different
# server entirely. The roles would then be created in ours and the migrations
# run in theirs. The cluster's own identifier is what settles it.
#
# What identifies a server here is the data directory it is actually serving,
# asked of each connection in turn. `system_identifier` looks like the obvious
# answer and is not: a physical copy of a cluster inherits it, so an original
# and a running copy of it compare equal while being two different servers.
# Measured, with a copy of this stack's own cluster on the TCP port:
#     system_identifier  socket 7703600696029773239 == TCP 7703600696029773239
#     data_directory     socket /…/salis-scram      != TCP /…/salis-copy
# Nor is it enough to check either side against PGDATA_DIR, because
# postgresql.conf may set `data_directory` and override the -D this script
# passed. The two connections being on the same directory is the actual
# requirement, so that is what is compared.
say "Cluster identity"
resolve_path() {
  if command -v realpath >/dev/null 2>&1; then realpath -m -- "$1" 2>/dev/null || printf '%s\n' "$1"
  else printf '%s\n' "$1"; fi
}
trim() { sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//'; }
socket_dir="$(as_pg "\"$PSQL\" -h '$PGDATA_DIR' -p $PG_PORT -U postgres -tAc 'SHOW data_directory'" \
  2>/dev/null | trim || true)"
tcp_dir="$("$PSQL" "$DATABASE_ADMIN_URL" -tAc 'SHOW data_directory' 2>/dev/null | trim || true)"
if [ -z "$socket_dir" ]; then
  echo "Could not ask the server on the socket in $PGDATA_DIR which data directory it serves." >&2
  echo "Refusing to migrate, because nothing here can confirm which cluster that is." >&2
  exit 1
fi
if [ -z "$tcp_dir" ]; then
  echo "Could not ask the server at 127.0.0.1:$PG_PORT which data directory it serves." >&2
  echo "Refusing to migrate: the port answers, but not as this stack's own cluster." >&2
  exit 1
fi
socket_dir="$(resolve_path "$socket_dir")"
tcp_dir="$(resolve_path "$tcp_dir")"
if [ "$socket_dir" != "$tcp_dir" ]; then
  echo "127.0.0.1:$PG_PORT is a different PostgreSQL server from the socket in $PGDATA_DIR." >&2
  echo "  socket  (bootstrap went here) -> $socket_dir" >&2
  echo "  TCP     (migrations go here)  -> $tcp_dir" >&2
  echo "Refusing to migrate: the roles would be created in one cluster and this" >&2
  echo "stack's migrations run in the other. Stop whatever else holds the port, or" >&2
  echo "use another one: POSTGRES_PORT=... tools/dev/local-up.sh" >&2
  exit 1
fi
echo "  $socket_dir (socket and TCP serve the same data directory)"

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
  # `|| echo 0` would be wrong here: it cannot tell "the query says no tenant"
  # from "the query did not run", and the second answer must not lead to a seed.
  # seed.ts inserts fixed ids, so seeding an already-seeded database aborts the
  # whole startup on a duplicate key. A probe that fails is a reason to stop and
  # say so, not to guess.
  if ! seeded="$("$PSQL" "$DATABASE_ADMIN_URL" -tAc \
    "SELECT count(*) FROM organizations WHERE id = '01JAAAAAAAAAAAAAAAAAAAAAA1'" 2>/dev/null)"; then
    echo "Could not ask the database whether the demo tenant already exists." >&2
    echo "Refusing to seed: if it does exist, seeding fails on duplicate ids." >&2
    echo "Check the cluster is reachable, or skip the seed: tools/dev/local-up.sh --no-seed" >&2
    exit 1
  fi
  seeded="$(printf '%s' "$seeded" | tr -d '[:space:]')"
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
# A TCP connect, not an HTTP request: what matters is whether anything holds the
# port, not what it would answer. `curl -f` treats 4xx as failure, so a service
# replying 404 or 401 read as "free" and the guard below waved it through -- the
# API then died with EADDRINUSE instead of saying which port was taken.
port_in_use() {
  local port="$1"
  if (exec 3<>"/dev/tcp/127.0.0.1/$port") >/dev/null 2>&1; then return 0; fi
  # Fallbacks, for a bash built without /dev/tcp: a port scan, then any HTTP
  # answer at all (no -f, so 4xx and 5xx count as "something is there").
  if command -v nc >/dev/null 2>&1 && nc -z 127.0.0.1 "$port" >/dev/null 2>&1; then return 0; fi
  curl -sS -o /dev/null -m 2 "http://127.0.0.1:$port/" >/dev/null 2>&1
}

assert_port_free() {
  local port="$1" what="$2"
  if port_in_use "$port"; then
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
  # --strictPort: without it Vite quietly moves to the next free port, while the
  # banner below, VITE_API_URL and CORS_ORIGINS all still name SPA_PORT -- so the
  # address printed would serve nothing, or something else entirely.
  (cd "$REPO/app" && VITE_API_URL="http://$SPA_HOST:$API_PORT/api/v1" \
    npx vite --host "$SPA_HOST" --port "$SPA_PORT" --strictPort >"$RUN_DIR/spa.log" 2>&1) &
  pids+=("$!")

  # And then prove it: --strictPort turns a taken port into an exit rather than a
  # silent move, which is only an improvement if we notice. Same contract as the
  # API check above -- the banner claims nothing this script has not reached.
  for _ in $(seq 1 30); do
    if curl -fsS -m 2 "http://$SPA_HOST:$SPA_PORT/" >/dev/null 2>&1; then break; fi
    sleep 1
  done
  if ! curl -fsS -m 2 "http://$SPA_HOST:$SPA_PORT/" >/dev/null 2>&1; then
    echo "The SPA did not come up on port $SPA_PORT. Last log lines:" >&2
    tail -30 "$RUN_DIR/spa.log" >&2
    exit 1
  fi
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
