# Sourced by deploy.sh, rollback.sh and mark-verified.sh. Not run directly.
#
# One stack, three environments. Which one this host runs is SALIS_ENV:
#
#   stage       internal testing; deployed after every green merge to main
#   delivery    client acceptance; deployed from a release candidate tag
#   production  real customers; deployed from a release tag, after approval
#
# Everything that differs between them is derived here, so the scripts below
# never spell an environment name themselves. `stage` keeps every name the
# staging VPS already uses (/opt/salis/staging, compose project
# salis-staging, image salis-api:staging), so an existing staging host needs
# no change: its volumes, certificates and rollback images carry over.
#
# Each environment is meant for its own host: the proxy binds ports 80 and 443.
# To run stage and production on ONE host, set PROXY_REPLICAS=0 in both .env
# files and run the shared front proxy in deploy/edge (README section 9).

die() { echo "${0##*/}: $*" >&2; exit 1; }

SALIS_ENV="${SALIS_ENV:-stage}"
case "$SALIS_ENV" in
  stage)
    default_root=/opt/salis/staging
    SALIS_COMPOSE_PROJECT=salis-staging
    SALIS_IMAGE_REPO=salis-api
    SALIS_API_IMAGE=salis-api:staging
    SALIS_WEB_IMAGE=salis-web:staging
    ;;
  delivery|production)
    default_root="/opt/salis/$SALIS_ENV"
    SALIS_COMPOSE_PROJECT="salis-$SALIS_ENV"
    SALIS_IMAGE_REPO="salis-api-$SALIS_ENV"
    SALIS_API_IMAGE="salis-api-$SALIS_ENV:current"
    SALIS_WEB_IMAGE="salis-web-$SALIS_ENV:current"
    ;;
  *) die "SALIS_ENV must be stage, delivery or production (got '$SALIS_ENV')" ;;
esac

# SALIS_STAGING_ROOT is the name the staging scripts used; still honoured for stage.
if [ "$SALIS_ENV" = "stage" ]; then
  ROOT="${SALIS_STACK_ROOT:-${SALIS_STAGING_ROOT:-$default_root}}"
else
  ROOT="${SALIS_STACK_ROOT:-$default_root}"
fi
ENV_FILE="$ROOT/.env"
SALIS_ENV_FILE="$ENV_FILE"

# A host's .env may name its environment. If it names a different one, this is
# the wrong host or the wrong SALIS_ENV: stop before touching anything.
if [ -f "$ENV_FILE" ]; then
  declared="$(sed -n 's/^[[:space:]]*APP_ENV[[:space:]]*=[[:space:]]*["'\'']\{0,1\}\([a-z]*\).*/\1/p' "$ENV_FILE" | tail -n 1)"
  if [ -n "$declared" ] && [ "$declared" != "$SALIS_ENV" ]; then
    die "$ENV_FILE says APP_ENV=$declared but SALIS_ENV=$SALIS_ENV — refusing to act on the wrong environment"
  fi
fi

export SALIS_ENV SALIS_COMPOSE_PROJECT SALIS_API_IMAGE SALIS_WEB_IMAGE SALIS_ENV_FILE
