#!/usr/bin/env bash
# Register a self-hosted GitHub Actions runner on the staging VPS.
#
# Why: the repository is private on the Free plan and GitHub-hosted runs stop
# starting when the monthly minutes run out (DEF-091, OA-10). Jobs on a
# self-hosted runner use none of those minutes.
#
# Run as root on the VPS:
#   sudo bash deploy/ci-runner/setup-runner.sh
# It prompts for a registration token. Get one from GitHub:
#   repo -> Settings -> Actions -> Runners -> New self-hosted runner
#   (copy only the value after --token; it expires after one hour)
#
# What it does:
#   - creates a dedicated `ghrunner` user (no sudo) under /opt/actions-runner
#   - downloads the latest actions/runner release and checks its SHA-256
#     against the one published in the release notes
#   - registers ONE runner with labels self-hosted, linux, salis-vps
#   - installs it as a systemd service that starts on boot
#
# Safe to re-run: an existing registration is replaced (--replace).
#
# Security note: CI jobs start Postgres as a Docker service container, so the
# runner user must be in the `docker` group, which is root-equivalent on this
# box. That is acceptable only because the repository is private and only its
# collaborators can push code that runs here. If the repository ever becomes
# public, remove this runner first.

set -euo pipefail

REPO_URL="https://github.com/tazamohd/SalisAuto-Unified"
RUNNER_USER="ghrunner"
RUNNER_DIR="/opt/actions-runner"
RUNNER_LABELS="salis-vps"
RUNNER_NAME="${RUNNER_NAME:-salis-vps-1}"

fail() { echo "ERROR: $*" >&2; exit 1; }
note() { echo "==> $*"; }

[[ $EUID -eq 0 ]] || fail "run as root (sudo bash $0)"
command -v docker >/dev/null || fail "docker is not installed; the staging API should already need it"
command -v curl >/dev/null || fail "curl is not installed"

case "$(uname -m)" in
  x86_64) ARCH="x64" ;;
  aarch64) ARCH="arm64" ;;
  *) fail "unsupported architecture $(uname -m)" ;;
esac

note "Host: $(nproc) vCPU, $(free -h | awk '/^Mem:/{print $2}') RAM, $(df -h / | awk 'NR==2{print $4}') free on /"

# CI maps its Postgres service to host port 5432. If something on this box
# already listens there, those jobs will fail to start their database.
if ss -ltn 2>/dev/null | awk '{print $4}' | grep -qE '(^|:)5432$'; then
  echo "WARNING: something already listens on port 5432 on this host."
  echo "         CI jobs with a Postgres service will collide with it."
  read -r -p "Continue anyway? [y/N] " answer
  [[ "$answer" == "y" || "$answer" == "Y" ]] || exit 1
fi

if [[ -z "${RUNNER_TOKEN:-}" ]]; then
  read -r -s -p "Registration token (input hidden): " RUNNER_TOKEN
  echo
fi
[[ -n "$RUNNER_TOKEN" ]] || fail "no registration token given"

if ! id "$RUNNER_USER" >/dev/null 2>&1; then
  note "Creating user $RUNNER_USER"
  useradd --create-home --shell /bin/bash "$RUNNER_USER"
fi
usermod -aG docker "$RUNNER_USER"

note "Finding the latest actions/runner release"
RELEASE_JSON="$(curl -fsSL https://api.github.com/repos/actions/runner/releases/latest)"
TAG="$(printf '%s' "$RELEASE_JSON" | grep -m1 '"tag_name"' | sed -E 's/.*"v([^"]+)".*/\1/')"
[[ -n "$TAG" ]] || fail "could not read the latest runner version"
# The release notes carry each tarball's hash between markers, e.g.
# <!-- BEGIN SHA linux-x64 -->abc...<!-- END SHA linux-x64 -->
EXPECTED_SHA="$(printf '%s' "$RELEASE_JSON" \
  | grep -oE "BEGIN SHA linux-${ARCH} -->[0-9a-f]{64}" | grep -oE '[0-9a-f]{64}$' || true)"
[[ -n "$EXPECTED_SHA" ]] || fail "could not find the published SHA-256 for linux-${ARCH} ${TAG}"

TARBALL="actions-runner-linux-${ARCH}-${TAG}.tar.gz"
mkdir -p "$RUNNER_DIR"
cd "$RUNNER_DIR"

# Stop and remove an existing service before replacing its files (the GitHub
# registration itself is replaced below by --replace).
if [[ -f ./svc.sh ]] && ./svc.sh status >/dev/null 2>&1; then
  note "Stopping the existing runner service"
  ./svc.sh stop || true
  ./svc.sh uninstall || true
fi

note "Downloading runner ${TAG} (linux-${ARCH})"
curl -fsSL -o "$TARBALL" "https://github.com/actions/runner/releases/download/v${TAG}/${TARBALL}"
echo "${EXPECTED_SHA}  ${TARBALL}" | sha256sum -c - || fail "checksum mismatch; not installing"
tar xzf "$TARBALL"
rm -f "$TARBALL"
chown -R "$RUNNER_USER:$RUNNER_USER" "$RUNNER_DIR"

note "Installing the runner's OS dependencies"
./bin/installdependencies.sh

note "Registering runner ${RUNNER_NAME}"
sudo -u "$RUNNER_USER" ./config.sh \
  --unattended \
  --replace \
  --url "$REPO_URL" \
  --token "$RUNNER_TOKEN" \
  --name "$RUNNER_NAME" \
  --labels "$RUNNER_LABELS" \
  --work _work

note "Installing and starting the systemd service"
./svc.sh install "$RUNNER_USER"
./svc.sh start
./svc.sh status | head -n 5 || true

note "Done. The runner should show as Idle under Settings -> Actions -> Runners."
