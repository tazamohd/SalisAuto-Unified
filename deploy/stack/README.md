# The API stack (stage, delivery, production)

The Fastify API (`server/`, built by `server/Dockerfile`) runs on one host per
environment, behind Caddy, which gets and renews the TLS certificate by itself.
The database is external. Every environment runs this same folder; which one a
host is comes from `SALIS_ENV` (`stage`, `delivery` or `production`), and
`env.sh` turns that name into the paths and image names below. Deploys come from
GitHub Actions (`deploy-api.yml`, triggered per environment; see
[`deploy/env/README.md`](../env/README.md) for when each one deploys).

```
client --443--> Caddy (proxy) --> api:3001 (serves only) --> external PostgreSQL 16

deploy.sh, on the host, first runs the guarded migrator against that database
```

| | stage | delivery | production |
|---|---|---|---|
| `<root>` on the host | `/opt/salis/staging` | `/opt/salis/delivery` | `/opt/salis/production` |
| compose project | `salis-staging` | `salis-delivery` | `salis-production` |
| `<image>` (rollback tags `:verified`, `:previous`) | `salis-api` | `salis-api-delivery` | `salis-api-production` |
| running tag | `salis-api:staging` | `salis-api-delivery:current` | `salis-api-production:current` |

Stage keeps the names the original staging VPS used, so that host carries on
with its volumes, certificates and rollback images. On the host, run every
script with the environment named: `SALIS_ENV=production bash <root>/src/deploy/stack/deploy.sh`.
Without `SALIS_ENV` the scripts assume `stage`. If `<root>/.env` sets `APP_ENV`
to a different environment, every script refuses to run, which catches the
wrong host or the wrong variable.

Files: `env.sh` (environment name to paths; sourced by the scripts),
`docker-compose.yml` (stack + inline Caddyfile), `deploy.sh` (runs on the host:
guarded migration, build, start, wait for `/ready`), `mark-verified.sh` (runs
after the workflow's external check passes; maintains the rollback tags),
`rollback.sh`, and `../../.github/workflows/deploy-api.yml`.

Migrations are **not** run by the api container here (`SALIS_SKIP_MIGRATE=true`).
`deploy.sh` runs `npm run db:migrate:deploy` (`server/scripts/deploy-migrate.ts`)
first: advisory lock, a `pg_dump` backup, distinct owner/app roles, and
post-migration RLS verification. It is the only supported migrator for a
database that holds real data (`docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md`).
If it fails, the deploy stops before the api is touched.

## 1. Host prerequisites (once per environment)

- Docker Engine with the **compose plugin >= 2.23** (`docker compose version`).
- A DNS **A record** (and AAAA if the VPS has IPv6) for your chosen API hostname
  pointing at the VPS. Caddy cannot get a certificate until it resolves.
- Inbound **80/tcp, 443/tcp and 443/udp** open (cloud firewall and `ufw`). Port
  80 is needed for the certificate challenge even though traffic is HTTPS.
- A deploy user that is in the `docker` group and owns the install directory:

  ```bash
  sudo adduser --disabled-password --gecos "" deploy
  sudo usermod -aG docker deploy
  sudo install -d -o deploy -g deploy -m 750 /opt/salis/<staging|delivery|production>
  ```

  Add the **public** half of a fresh key pair to `~deploy/.ssh/authorized_keys`
  (`ssh-keygen -t ed25519 -N "" -f salis-<env>-deploy`; one key per environment; the private half goes
  into GitHub, below).
- **Node >= 22 and npm**, and the **PostgreSQL 16 client tools**
  (`sudo apt-get install -y postgresql-client-16`; provides `pg_dump` and
  `pg_restore`, whose major version must equal the server's) for the deploy
  user: `deploy.sh` runs the guarded migrator on the host. The pre-migration
  backups land in `<root>/backups` (mode 700) and **stay on the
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

## 2. `<root>/.env` (on the host, mode 600, never committed)

Read by compose (`--env-file`) and by the api container. Start from the
template for the environment: [`deploy/env/stage/.env.example`](../env/stage/.env.example),
[`delivery`](../env/delivery/.env.example) or
[`production`](../env/production/.env.example) (names only), and see
`server/.env.example` for what each variable does. Points that bite:

- `DATABASE_ADMIN_URL` is the owner role, used only by `deploy.sh`'s guarded
  migrator, which also creates the `salis_app` role. It must never be the same
  user as `DATABASE_URL`'s; the migrator refuses to run if it is.
- `PUBLIC_LEAD_ORG_ID`: production mode refuses to boot without one, and
  refuses a placeholder (the demo org's id, or one character repeated). On the
  very first deploy no organization exists yet, so use
  `PUBLIC_LEAD_ORG_ID=00000000000000000000000000` together with
  `PUBLIC_LEAD_BOOTSTRAP=true`; section 4 replaces both.
- `CORS_ORIGINS` is only half of what a browser needs (section 7). Leave it
  empty if the app reaches the API through a same-origin proxy.
- `APP_ENV` is optional; set it to the environment's name so the scripts can
  refuse a mismatch.

Quote any value containing `$` in single quotes (compose treats `$` in env
files as substitution). `PORT`, `TRUST_PROXY`, the storage paths and
`SALIS_SEED_DEMO` are pinned in `docker-compose.yml` and cannot be set here.

## 3. GitHub configuration

Each environment is a GitHub Environment (Settings > Environments) with its own
`DEPLOY_SSH_HOST`, `DEPLOY_SSH_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_SSH_PORT`,
`DEPLOY_SSH_KNOWN_HOSTS` secrets and `DEPLOY_API_DOMAIN` variable; production
also needs a required reviewer. The full table is in
[`deploy/env/README.md`](../env/README.md).

Stage still accepts the original repository-level names until the `stage`
environment has its own:

| Kind | Name | Value |
|------|------|-------|
| Secret | `STAGING_SSH_HOST` | VPS hostname or IP |
| Secret | `STAGING_SSH_USER` | `deploy` (the user from section 1) |
| Secret | `STAGING_SSH_KEY` | the **private** key (whole file, including the BEGIN/END lines) |
| Secret | `STAGING_SSH_PORT` | optional; defaults to 22 |
| Secret | `STAGING_SSH_KNOWN_HOSTS` | optional but recommended: `ssh-keyscan -p <port> <host>` run from your own machine. Without it the run trusts the host key it sees on first contact and logs a warning (production refuses to run without a pinned key) |
| Secret | `STAGING_DEMO_PASSWORD` | optional, stage only, used only by the *Staging DB setup* workflow: the password it sets on the seeded demo accounts (owner, superadmin...). Without it those accounts have **no** usable password. The public `DEMO_PASSWORD` is never applied to this internet-facing database |
| Variable | `API_DOMAIN` | the same hostname as in the stage host's `.env` |
| Variable | `STAGING_AUTO_DEPLOY` | `true` deploys stage automatically after green CI on `main` when the API or its contract changed |

Before setting or changing any of these, run the pre-flight in the
[staging configuration checklist](CONFIGURATION_CHECKLIST.md). It validates the
two database URLs and the UAT password by shape (scheme, user, password, host,
database, percent-encoding, distinct roles) and prints no part of a value, so
its output is safe to paste into a run log or an evidence record.

## 4. First deploy

1. Create `<root>/.env` (section 2). `chmod 600` it.
2. Run **Actions > Deploy API > Run workflow** with the environment and a ref
   (`main` for stage; a `vX.Y.Z-rc.N` tag for delivery; a `vX.Y.Z` tag for production). It packages the tested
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
4. Put that id into `PUBLIC_LEAD_ORG_ID` in the host's `.env`, **delete the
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

- **Deploy**: stage follows `main` (with `STAGING_AUTO_DEPLOY=true`); delivery
  and production follow tags (`deploy/env/README.md`); any of them can be run by hand.
- **Env change**: edit `<root>/.env`, then
  `SALIS_ENV=<env> bash <root>/src/deploy/stack/deploy.sh` on the host (or run the
  workflow again).
- **Logs / state** (on the VPS):
  `cd <root>/src/deploy/stack && SALIS_COMPOSE_PROJECT=<project> docker compose --env-file <root>/.env ps`
  (`logs -f api`, `logs proxy`). The deployed commit is in
  `<root>/DEPLOYED_REVISION`; the last one that also passed the
  workflow's external HTTPS check is in `VERIFIED_REVISION`.

## 6. Rollback

Migrations only move forward, so first check that the older code can run on the
schema the newer code left behind. If it can:

- **Redeploy an older commit** (clean, rebuilds from the tested sha): run
  **Deploy API** with `ref` set to the older tag or sha (production: an older
  release tag).
- **Instant, no rebuild** (on the VPS). Only an image that passed the
  workflow's external HTTPS verification becomes a rollback target
  (`mark-verified.sh` runs as the last workflow step), so a deploy that came up
  healthy but failed verification, or a re-run after one, can never overwrite
  the last known-good image. Two tags: `<image>:verified` (the newest
  verified image) and `<image>:previous` (the verified image before it).
  Prefer the guarded command to copy-pasting the steps — it refuses to roll
  back onto the image that is already running, refuses without
  schema-compatibility evidence, and writes the rollback event to
  `ROLLBACK_LOG`:

  ```bash
  SALIS_ENV=<env> bash <root>/src/deploy/stack/rollback.sh \
    --reason "what failed, and the check that showed it" \
    --assume-additive "rehearsal record <stamp> phase C"
  # --to previous when :verified itself is the broken one; --dry-run to rehearse
  ```

  Manually, the raw steps (what `rollback.sh` automates): pick the tag that is
  **not** the broken image —

  ```bash
  # stage shown; for delivery/production use the names from the table at the top
  cd /opt/salis/staging/src/deploy/stack
  # latest deploy FAILED verification (or never finished): back to the last good one
  docker tag salis-api:verified salis-api:staging
  # latest deploy PASSED verification but is bad: one verified deploy further back
  # docker tag salis-api:previous salis-api:staging
  docker compose --env-file /opt/salis/staging/.env up -d --no-build api
  ```

  The full procedure set — schema compatibility, the recovery decision tree,
  and the rehearsal that proves them with representative writes — is
  `docs/29_OPERATIONS_DEVOPS/DEPLOY_ROLLBACK_REHEARSAL.md`.

- **Stop the stack**: `SALIS_COMPOSE_PROJECT=<project> docker compose --env-file <root>/.env down`
  (keeps volumes: media and certificates). Add `-v` only to destroy them.
- **Database**: the pre-migration backup of every deploy is in
  `<root>/backups`; restore procedure in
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

## 8. Serving the web app from the same host (optional)

The stack can also serve the web app itself, which is how an environment runs
without Vercel. The `web` service builds the root `Dockerfile` (the SPA behind
the repo's `nginx.conf`) with `VITE_API_URL=/api/v1` and
`SALIS_BUILD_KIND=production`, so the browser calls its own origin and nginx
forwards `/api/` to the api over the compose network: option (a) of section 7,
with no CORS or CSP change. Caddy gets certificates for, and routes, the
hostnames in `WEB_DOMAINS` to it. The api keeps its own hostname
(`API_DOMAIN`).

To turn it on for an environment, add to `<root>/.env`:

```
COMPOSE_PROFILES=web
WEB_DOMAINS=salisauto.app, www.salisauto.app, app.salisauto.app
```

(use `COMPOSE_PROFILES=web,localdb` if the database also runs in this stack).
Point each hostname's DNS at the host **before** the next deploy, or Caddy
cannot get their certificates and keeps retrying. The next deploy builds the
SPA on the host and starts it; `deploy.sh` waits for its health check as for
the api's. Without `COMPOSE_PROFILES=web` nothing changes: no web image is
built and `WEB_DOMAINS` is ignored.

`nginx.conf` sends `/` on `salisauto.app` and `www.salisauto.app` to the 2030
public page (`/2030/`); every other hostname in `WEB_DOMAINS` (for example
`app.salisauto.app`) opens the app.

Rollback (section 6) covers the api image only. The web image is rebuilt from
the shipped commit on every deploy, so to roll the web app back, run the
deploy workflow for the older release.
