#!/bin/bash
set -euo pipefail

# SessionStart hook — Claude Code cloud sessions.
#
# Claude Code's Linux shell sandbox (used by the delegate-skills relays) needs
# bubblewrap (bwrap) and socat. Without them the relay fails closed with
# "sandbox required but unavailable", so install them at session start.
# Local macOS uses its own sandbox and needs neither, so this only runs in a
# remote (cloud) session. Idempotent: it no-ops once the tools are present.

# Cloud sessions only.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0

# Already installed → nothing to do.
if command -v bwrap >/dev/null 2>&1 && command -v socat >/dev/null 2>&1; then
  exit 0
fi

# Only know how to install via apt (Debian/Ubuntu cloud image). On any other
# base, say so and leave the session usable rather than failing it.
if ! command -v apt-get >/dev/null 2>&1; then
  echo "session-start: apt-get not found; install bubblewrap and socat manually for delegate-skills" >&2
  exit 0
fi

export DEBIAN_FRONTEND=noninteractive
SUDO=""
[ "$(id -u)" -eq 0 ] || SUDO="sudo"

log=/tmp/session-start-sandbox-deps.log
if ! { $SUDO apt-get update && $SUDO apt-get install -y --no-install-recommends bubblewrap socat; } >"$log" 2>&1; then
  echo "session-start: failed to install bubblewrap/socat; see $log" >&2
  exit 1
fi
