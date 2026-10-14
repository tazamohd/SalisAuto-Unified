# Staging API on a VPS

The Fastify API (`server/`, built by `server/Dockerfile`) runs on one VPS behind
Caddy, which gets and renews the TLS certificate by itself. The database is
external. Deploys are one click: **Actions > Deploy API to staging VPS > Run
workflow**, or automatically after green CI on `main`.

```
client --443--> Caddy (proxy) --> api:3001 (migrates, then serves) --> external PostgreSQL 16
```

Files: `docker-compose.yml` (stack + inline Caddyfile), `deploy.sh` (runs on the
VPS: build, start, wait for `/ready`), `../../.github/workflows/deploy-api-staging.yml`.

## 1. VPS prerequisites (once)

- Docker Engine with the **compose plugin >= 2.23** (`docker compose version`).
- A DNS **A record** (and AAAA if the VPS has IPv6) for your chosen API hostname
  pointing at the VPS. Caddy cannot get a certificate until it resolves.
- Inbound **80/tcp, 443/tcp and 443/udp** open (cloud firewall and `ufw`). Port
  80 is needed for the certificate challenge even though traffic is HTTPS.
- A deploy user that is in the `docker` group and owns the install directory:

  ```bash
  sudo adduser --disabled-password --gecos "" deploy
  sudo usermod -aG docker deploy
  sudo install -d -o deploy -g deploy -m 750 /opt/salis/staging
  ```

  Add the **public** half of a fresh key pair to `~deploy/.ssh/authorized_keys`
  (`ssh-keygen -t ed25519 -N "" -f salis-staging-deploy`; the private half goes
  into GitHub, below).
- An external PostgreSQL 16 with an owner/admin role and an empty database. (To
  run Postgres on this VPS instead, follow the comment block at the bottom of
  `docker-compose.yml`.)

## 2. `/opt/salis/staging/.env` (on the VPS, mode 600, never committed)

Read by compose (`--env-file`) and by the api container. Placeholders only:

```dotenv
# --- compose / proxy ---------------------------------------------------------
# Public hostname Caddy serves and gets a certificate for. Must equal the
# GitHub variable API_DOMAIN. Hostname only: no scheme, no path.
API_DOMAIN=<api-hostname>

# --- API: required (server/src/env.ts refuses to boot without them) ---------
NODE_ENV=production
# The least-privileged role the API serves requests as (row-level security
# applies to it). Created by the first migration run if it does not exist.
# Managed Postgres usually needs ?sslmode=require. URL-encode special characters.
DATABASE_URL=postgresql://salis_app:<app-role-password>@<db-host>:5432/<db-name>?sslmode=require
# The owner role: used ONLY by the entrypoint's migration step (it creates the
# schema and the salis_app role). Never the same as DATABASE_URL's user.
DATABASE_ADMIN_URL=postgresql://<owner-user>:<owner-password>@<db-host>:5432/<db-name>?sslmode=require
# >= 32 bytes in production:  openssl rand -base64 48
JWT_SECRET=<generated-secret>
# 26-character id of the organization public marketing leads are written to.
# Production refuses to boot without one (and refuses the demo org's id). On the
# very first deploy use the placeholder below, then replace it - section 4.
PUBLIC_LEAD_ORG_ID=00000000000000000000000000

# --- API: needed for a usable staging, not enforced at boot ------------------
# Origins of the web app(s) allowed to call the API, comma-separated.
CORS_ORIGINS=https://<staging-app-origin>
# Base of the customer estimate-approval links (the default is localhost).
APPROVAL_LINK_URL_BASE=https://<staging-app-origin>/estimate-approval

# --- optional ----------------------------------------------------------------
# LOG_LEVEL=info
# Every other variable is documented in server/.env.example.
```

Quote any value containing `$` in single quotes (compose treats `$` in env
files as substitution). `PORT`, `TRUST_PROXY`, the storage paths and
`SALIS_SEED_DEMO` are pinned in `docker-compose.yml` and cannot be set here.

## 3. GitHub configuration

Settings > Secrets and variables > Actions:

| Kind | Name | Value |
|------|------|-------|
| Secret | `STAGING_SSH_HOST` | VPS hostname or IP |
| Secret | `STAGING_SSH_USER` | `deploy` (the user from section 1) |
| Secret | `STAGING_SSH_KEY` | the **private** key (whole file, including the BEGIN/END lines) |
| Secret | `STAGING_SSH_PORT` | optional; defaults to 22 |
| Secret | `STAGING_SSH_KNOWN_HOSTS` | optional but recommended: `ssh-keyscan -p <port> <host>` run from your own machine. Without it the run trusts the host key it sees on first contact and logs a warning |
| Variable | `API_DOMAIN` | the same hostname as in the VPS `.env` |
| Variable | `STAGING_AUTO_DEPLOY` | optional; `true` deploys automatically after green CI on `main` when the API or its contract changed |

## 4. First deploy

1. Create `/opt/salis/staging/.env` (section 2). `chmod 600` it.
2. Run the workflow (**Run workflow**, ref `main`). It packages the tested
   commit, ships it over ssh, builds the image on the VPS, migrates the
   database, starts the stack, then checks from the runner that
   `https://<api>/ready` is green and that a login with invalid credentials gets
   the API's structured `401`. The first run takes a minute or two longer: Caddy
   is obtaining the certificate (the check retries for about two minutes).
3. Create the first organization and owner (public sign-up; no demo data is
   ever seeded here):

   ```bash
   curl -sS -X POST https://<api>/api/v1/auth/register \
     -H 'content-type: application/json' \
     -d '{"name":"<your name>","email":"<your email>","password":"<strong password>","organizationName":"<org name>"}'
   ```

   The response's `user.orgId` is the 26-character organization id.
4. Put that id into `PUBLIC_LEAD_ORG_ID` in the VPS `.env` and run the workflow
   again (a deploy restarts the api with the new value).
5. Login round-trip:

   ```bash
   curl -sS -X POST https://<api>/api/v1/auth/login \
     -H 'content-type: application/json' \
     -d '{"email":"<your email>","password":"<your password>"}'
   ```

   returns `user` and tokens. Sign-in is rate-limited and locks an address after
   repeated failures; if you are locked out, wait `LOGIN_LOCKOUT_SECONDS` (300).

## 5. Day-to-day

- **Deploy**: run the workflow, or set `STAGING_AUTO_DEPLOY=true`.
- **Env change**: edit `/opt/salis/staging/.env`, then
  `bash /opt/salis/staging/src/deploy/staging/deploy.sh` on the VPS (or run the
  workflow again).
- **Logs / state** (on the VPS):
  `cd /opt/salis/staging/src/deploy/staging && docker compose --env-file /opt/salis/staging/.env ps`
  (`logs -f api`, `logs proxy`). The deployed commit is in
  `/opt/salis/staging/DEPLOYED_REVISION`.

## 6. Rollback

Migrations only move forward, so first check that the older code can run on the
schema the newer code left behind. If it can:

- **Redeploy an older commit** (clean, rebuilds from the tested sha): run the
  workflow with `ref` set to the older tag or sha.
- **Instant, no rebuild** (on the VPS): every deploy keeps the previously
  healthy image as `salis-api:previous`:

  ```bash
  cd /opt/salis/staging/src/deploy/staging
  docker tag salis-api:previous salis-api:staging
  docker compose --env-file /opt/salis/staging/.env up -d --no-build api
  ```

- **Stop the stack**: `docker compose --env-file /opt/salis/staging/.env down`
  (keeps volumes: media and certificates). Add `-v` only to destroy them.
