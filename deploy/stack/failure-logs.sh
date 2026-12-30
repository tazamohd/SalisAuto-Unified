#!/usr/bin/env bash
# Runs ON THE VPS. Prints what a failed deploy needs for diagnosis — container
# state and the last log lines of the named services — with every credential
# the logs can carry taken out first:
#
#   SALIS_ENV=stage bash /opt/salis/staging/src/deploy/stack/failure-logs.sh <lines> <service>...
#
# Called by deploy.sh when the stack does not come up healthy, and by the
# deploy workflow's "Show the failure on the host" step. Both print into the
# GitHub Actions log, which every reader of this public repository can open
# and which outlives the container. So this is the one way a container's log
# reaches CI, and nothing here prints a log line unscrubbed.
#
# What a log line can carry, and why each pattern below exists:
#   - OTP_TRANSPORT=log (server/src/auth/otp.ts) writes one-time codes and
#     whole password-reset and invite messages, links included, to the api's
#     log. The line is withheld from its marker on.
#   - Reset and invite links carry `?token=…` (integrations/otp-delivery.ts),
#     and estimate approval links do too; whoever opens them shows up in a
#     proxy or nginx log with the query string.
#   - An invite token is also a path segment: /auth/invite/<token>. The api's
#     request serialiser keeps the path (server/src/logger.ts).
#   - Bearer tokens, in case a header is ever logged.
# A credential that matches none of these still leaks, so the tail stays short
# and the full log stays on the host (`docker compose logs`).
set -euo pipefail

LINES="${1:?usage: failure-logs.sh <lines> <service>...}"
shift
[ "$#" -gt 0 ] || { echo "usage: failure-logs.sh <lines> <service>..." >&2; exit 2; }
case "$LINES" in ''|*[!0-9]*) echo "failure-logs.sh: <lines> must be a number" >&2; exit 2 ;; esac

. "$(dirname "$0")/env.sh"
cd "$(dirname "$0")"
compose() { docker compose --env-file "$ENV_FILE" -f docker-compose.yml "$@"; }

scrub() {
  sed -E \
    -e 's/(\[development OTP transport\]).*/\1 [rest of line withheld: it carries a one-time code or link]/' \
    -e 's/([?&;](token|code|otp|key|signature|sig)=)[^&;"'"'"'[:space:]]+/\1[redacted]/g' \
    -e 's#(/auth/invite/)[^/?#"'"'"'[:space:]]+#\1[redacted]#g' \
    -e 's/([Bb]earer[[:space:]]+)[A-Za-z0-9._~+/=-]+/\1[redacted]/g'
}

compose ps 2>&1 | scrub || true
echo "── last $LINES log lines of: $* (credentials removed; full log on the host) ──"
compose logs --no-color --tail "$LINES" "$@" 2>&1 | scrub || true
