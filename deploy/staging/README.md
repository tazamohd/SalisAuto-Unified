# Staging API on a VPS

The Fastify API (`server/`, built by `server/Dockerfile`) runs on one VPS behind
Caddy, which gets and renews the TLS certificate by itself. The database is
external. Deploys are one click: **Actions > Deploy API to staging VPS > Run
workflow**, or automatically after green CI on `main`.

```
client --443--> Caddy (proxy) --> api:3001 (serves only) --> external PostgreSQL 16

deploy.sh, on the VPS host, first runs the guarded migrator against that database
```

Files: `docker-compose.yml` (stack + inline Caddyfile), `deploy.sh` (runs on the
VPS: guarded migration, build, start, wait for `/ready`), `mark-verified.sh`
(runs after the workflow's external check passes; maintains the rollback tags),
`../../.github/workflows/deploy-api-staging.yml`.

Migrations are **not** run by the api container here (`SALIS_SKIP_MIGRATE=true`).
`deploy.sh` runs `npm run db:migrate:deploy` (`server/scripts/deploy-migrate.ts`)
first: advisory lock, a `pg_dump` backup, distinct owner/app roles, and
post-migration RLS verification. It is the only supported migrator for a
database that holds real data (`docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md`).
If it fails, the deploy stops before the api is touched.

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
- **Node >= 22 and npm**, and the **PostgreSQL 16 client tools**
  (`sudo apt-get install -y postgresql-client-16`; provides `pg_dump` and
  `pg_restore`, whose major version must equal the server's) for the deploy
  user: `deploy.sh` runs the guarded migrator on the host. The pre-migration
  backups land in `/opt/salis/staging/backups` (mode 700) and **stay on the
  VPS**: copy them off-host and prune them yourself (`BACKUP_RESTORE_DRILL.md`
  section 7).
- An external PostgreSQL 16 with an owner/admin role and an empty database. The
  backup is taken as `DATABASE_ADMIN_URL` unless you set `BACKUP_DATABASE_URL`
  in `.env`; that role must be a superuser or `BYPASSRLS` (the migrator refuses
  otherwise; see `BACKUP_RESTORE_DRILL.md` section 2 for creating `salis_backup`).
  (To run Postgres on this VPS instead, follow the comment block at the bottom
  of `docker-compose.yml`.)
- **If PostgreSQL is installed on the VPS host itself** (not in this stack):
  write the host in both database URLs as `host.docker.internal`, never as the
  Docker bridge's IP (`172.17.0.1` and the like). That IP is picked when the
  Docker daemon starts and can change across a reboot; the api then cannot
  reach the database, crash-loops, and Caddy answers 502. The compose file
  maps the name to the host for the api container, and `deploy.sh` swaps it
  for `127.0.0.1` for the host-side migrator. PostgreSQL must therefore accept
  both roles from `127.0.0.1` and from the Docker networks in `pg_hba.conf`,
  and the firewall must allow port 5432 from the Docker range only.

## 2. `/opt/salis/staging/.env` (on the VPS, mode 600, never committed)

Read by compose (`--env-file`) and by the api container. Placeholders only:

```dotenv
# --- compose / proxy ---------------------------------------------------------
# Public hostname Caddy serves and gets a certificate for. Must equal the
# GitHub variable API_DOMAIN. Hostname only: no scheme, no path.
API_DOMAIN=<api-hostname>
# Optional (section 8). Hostnames that open the web app, comma-separated, and a
# short link that redirects to DECK_URL. Defaults: salisauto.tech, www and app;
# deck.salisauto.tech -> https://salisauto.tech/.
# WEB_DOMAINS=salisauto.tech, www.salisauto.tech, app.salisauto.tech
# DECK_DOMAIN=deck.salisauto.tech
# DECK_URL=<https-url-the-short-link-opens>

# --- API: required (server/src/env.ts refuses to boot without them) ---------
NODE_ENV=production
# The least-privileged role the API serves requests as (row-level security
# applies to it). Created by the first migration run if it does not exist.
# Managed Postgres usually needs ?sslmode=require. URL-encode special characters.
DATABASE_URL=postgresql://salis_app:<app-role-password>@<db-host>:5432/<db-name>?sslmode=require
# The owner role: used ONLY by deploy.sh's guarded migrator (it creates the
# schema and the salis_app role). Never the same user as DATABASE_URL's, and the
# migrator refuses to run if it is. (The api container receives it too, via
# env_file, but does not use it: it does not migrate.)
DATABASE_ADMIN_URL=postgresql://<owner-user>:<owner-password>@<db-host>:5432/<db-name>?sslmode=require
# >= 32 bytes in production:  openssl rand -base64 48
JWT_SECRET=<generated-secret>
# 26-character id of the organization public marketing leads are written to.
# Production refuses to boot without one, and refuses a placeholder: the demo
# org's id, or any id of one repeated character like the zeros below. On the very
# first deploy no organization exists yet, so use the placeholder AND the
# bootstrap line with it; section 4 replaces both.
PUBLIC_LEAD_ORG_ID=00000000000000000000000000
# First deploy only. Delete this line in the section 4 deploy - while it is set,
# the marketing form accepts submissions it cannot store.
PUBLIC_LEAD_BOOTSTRAP=true

# --- API: needed for a usable staging, not enforced at boot ------------------
# Origins allowed to call the API from a browser, comma-separated. This is only
# half of what a browser needs: the app's Content-Security-Policy must also
# permit the API origin, and by default it does not (section 7). Leave it empty
# if the app reaches the API through a same-origin proxy (no CORS involved).
CORS_ORIGINS=
# Base of the customer estimate-approval links (the default is localhost).
APPROVAL_LINK_URL_BASE=https://<staging-app-origin>/estimate-approval
# Base of vehicle-history share links: the public page /shared-vehicle-history
# on the app's domain (production refuses the localhost default).
VEHICLE_HISTORY_URL_BASE=https://<staging-app-origin>/shared-vehicle-history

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
| Secret | `STAGING_DEMO_PASSWORD` | optional, used only by the *Staging DB setup* workflow: the password it sets on the seeded demo accounts (owner, superadmin...). Without it those accounts have **no** usable password. The public `DEMO_PASSWORD` is never applied to this internet-facing database |
| Variable | `API_DOMAIN` | the same hostname as in the VPS `.env` |
| Variable | `STAGING_AUTO_DEPLOY` | optional; `true` deploys automatically after green CI on `main` when the API or its contract changed |

Before setting or changing any of these, run the pre-flight in the
[staging configuration checklist](CONFIGURATION_CHECKLIST.md). It validates the
two database URLs and the UAT password by shape (scheme, user, password, host,
database, percent-encoding, distinct roles) and prints no part of a value, so
its output is safe to paste into a run log or an evidence record.

## 4. First deploy

1. Create `/opt/salis/staging/.env` (section 2). `chmod 600` it.
2. Run the workflow (**Run workflow**, ref `main`). It packages the tested
   commit, ships it over ssh, migrates the database with the guarded migrator
   (a backup is taken first), builds the image on the VPS, starts the stack, then checks from the runner that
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
4. Put that id into `PUBLIC_LEAD_ORG_ID` in the VPS `.env`, **delete the
   `PUBLIC_LEAD_BOOTSTRAP=true` line**, and run the workflow again (a deploy
   restarts the api with the new value). Leaving the bootstrap line in place is
   the failure this guard exists to catch: the api boots, the marketing form
   accepts submissions, and every one of them fails its foreign key.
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
  `/opt/salis/staging/DEPLOYED_REVISION`; the last one that also passed the
  workflow's external HTTPS check is in `VERIFIED_REVISION`.

## 6. Rollback

Migrations only move forward, so first check that the older code can run on the
schema the newer code left behind. If it can:

- **Redeploy an older commit** (clean, rebuilds from the tested sha): run the
  workflow with `ref` set to the older tag or sha.
- **Instant, no rebuild** (on the VPS). Only an image that passed the
  workflow's external HTTPS verification becomes a rollback target
  (`mark-verified.sh` runs as the last workflow step), so a deploy that came up
  healthy but failed verification, or a re-run after one, can never overwrite
  the last known-good image. Two tags: `salis-api:verified` (the newest
  verified image) and `salis-api:previous` (the verified image before it).
  Prefer the guarded command to copy-pasting the steps — it refuses to roll
  back onto the image that is already running, refuses without
  schema-compatibility evidence, and writes the rollback event to
  `ROLLBACK_LOG`:

  ```bash
  bash /opt/salis/staging/src/deploy/staging/rollback.sh \
    --reason "what failed, and the check that showed it" \
    --assume-additive "rehearsal record <stamp> phase C"
  # --to previous when :verified itself is the broken one; --dry-run to rehearse
  ```

  Manually, the raw steps (what `rollback.sh` automates): pick the tag that is
  **not** the broken image —

  ```bash
  cd /opt/salis/staging/src/deploy/staging
  # latest deploy FAILED verification (or never finished): back to the last good one
  docker tag salis-api:verified salis-api:staging
  # latest deploy PASSED verification but is bad: one verified deploy further back
  # docker tag salis-api:previous salis-api:staging
  docker compose --env-file /opt/salis/staging/.env up -d --no-build api
  ```

  The full procedure set — schema compatibility, the recovery decision tree,
  and the rehearsal that proves them with representative writes — is
  `docs/29_OPERATIONS_DEVOPS/DEPLOY_ROLLBACK_REHEARSAL.md`.

- **Stop the stack**: `docker compose --env-file /opt/salis/staging/.env down`
  (keeps volumes: media and certificates). Add `-v` only to destroy them.
- **Database**: the pre-migration backup of every deploy is in
  `/opt/salis/staging/backups`; restore procedure in
  `docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md` section 8.

## 7. Which browser app can use this API

The web app ships a Content-Security-Policy with `connect-src 'self'`
(`app/security-headers.mjs`, generated into `vercel.json` and `nginx.conf`),
which makes a browser refuse every request to another origin **regardless of
CORS**. So `CORS_ORIGINS` alone does not make a separately hosted app work. A
browser app can reach this API only:

- **(a) same-origin, through a proxy** (what the repo does today): the app is
  built with `VITE_API_URL=/api/v1` and the web server forwards `/api/` to the
  API, as the `location ^~ /api/` block in the repo's `nginx.conf` does for the
  docker-compose stack. No CORS and no CSP change are involved; leave
  `CORS_ORIGINS` empty.
- **(b) cross-origin, after regenerating the CSP**: name the exact https origin
  in `API_CSP_ORIGINS` (`app/api-config.mjs`), run `npm run gen:headers` in
  `app/` (rewrites `vercel.json` and `nginx.conf`; `npm run check-headers` is
  the CI gate), build the app with
  `VITE_API_URL=https://<api-hostname>/api/v1` and
  `SALIS_BUILD_KIND=production`, redeploy it, and set
  `CORS_ORIGINS=https://<app-origin>` here. The build refuses a
  `VITE_API_URL` the list does not name exactly — and refuses a list broader
  than the build uses — so the browser is never handed an API its own policy
  blocks (`app/scripts/check-api-config.mjs`). Not done yet: tracked as MVP-05.

curl and the workflow's own probes are unaffected (no browser, no CSP).

## 8. The web app on the same VPS

The stack also runs the SPA as the `web` service: the root `Dockerfile`
(Vite build served by nginx, `nginx.conf`) built with `VITE_API_URL=/api/v1`,
`SALIS_BUILD_KIND=production` and `SALIS_PRODUCTION_DELIVERY=1`. That is
option (a) of section 7: nginx forwards `/api/` to the `api` service, so the
browser only calls its own origin, `connect-src 'self'` holds and the security
headers come from the generated `nginx.conf`. Leave `CORS_ORIGINS` empty for it.

Caddy routes three groups of hostnames:

| Hostnames | Goes to |
| --- | --- |
| `API_DOMAIN` | `api:3001` (unchanged) |
| `WEB_DOMAINS` (default `salisauto.tech, www.salisauto.tech, app.salisauto.tech`) | `web:80` |
| `DECK_DOMAIN` (default `deck.salisauto.tech`) | a 302 redirect to `DECK_URL` |

Each hostname's DNS must point at the VPS (A and AAAA) before Caddy can get its
certificate; until then Caddy keeps retrying and the other sites are unaffected.
The normal deploy (`deploy.sh`, so the "Deploy API to staging VPS" workflow)
builds and starts `web` with everything else. The rollback tags in section 6
cover the api image only; a bad web build is rolled back by redeploying the
previous revision.

The `web` service talks to this stack's API, so it shows this stack's data.
A production web app needs a production API and database of its own (its own
`.env`, its own database); this service does not create one.

