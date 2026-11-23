# Deployment

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-DEP-001 |
| Type | Normative |
| Owner | 03 Integration & Release (facts) / 24 Documentation (structure) |
| Source of truth | `Dockerfile`, `docker-compose.yml`, `vercel.json`, `.github/workflows/deploy-pages.yml`, `nginx.conf`, `app/security-headers.mjs`, `app/scripts/gen-headers.mjs` |
| Generated | Partly — security headers are generated |
| Last verified | 2026-09-05 against `7d83317a`; hosting facts re-verified 2026-09-21 |

Related: [Operations](OPERATIONS.md) · [Database](DATABASE.md) · [Backup and Restore](BACKUP_RESTORE.md) · [Disaster Recovery](DISASTER_RECOVERY.md)

> **Read this first.** The committed deployment artifacts cover the **frontend
> only**. There is no committed manifest that deploys the Fastify API or
> provisions PostgreSQL. That is a release blocker, recorded in §5, not an
> omission from this document.

---

## 1. Deployable units

| Unit | Path | Committed deployment artifact |
|------|------|-------------------------------|
| Web app (SPA) | `app/` | Yes — Vercel (production), GitHub Pages mirror, Docker image |
| API server | `server/` | **No** |
| Shared contract | `packages/contract/` | Library, not deployed |
| Marketing site | `sites/` | Not covered here |
| Mobile shells | `app/android`, `app/ios` | Capacitor, built locally |

---

## 2. Frontend

### Build

```bash
cd app
npm ci
npm run build        # tsc -b && vite build  ->  app/dist
```

The build type-checks first. A type error fails the build rather than shipping.

### Container

`Dockerfile` is a two-stage build: `node:22-alpine` builds `app/dist` (matching
`.nvmrc`), then `nginx:alpine` serves it with `nginx.conf`.

```bash
docker compose up --build      # published on :3000 -> container :80
```

`docker-compose.yml` defines one service (`salisauto`) with
`restart: unless-stopped`. It does **not** define a database or an API.

### Vercel (production)

`vercel.json`: builds from `app`, output `app/dist`, framework `vite`, SPA
rewrite of `/(.*)` to `/index.html`. Vercel deploys automatically on every push
to `main`; this is the production frontend host.

### GitHub Pages (mirror)

`.github/workflows/deploy-pages.yml` publishes the same build to GitHub Pages
after CI succeeds on a push to `main`, building the exact commit CI tested (it
is triggered by the CI workflow's completion, not by the push). A manual
dispatch is also available. It is a static mirror, not the production host.

Netlify was an earlier target and has been retired; `netlify.toml` no longer
exists in the repository.

---

## 3. Security headers

Headers are **defined** once, in `app/security-headers.mjs` (which `vite
preview` also serves, so the E2E suite runs under the real policy), and
**generated** into the deploy configs by `app/scripts/gen-headers.mjs`, which
rewrites the `headers` key of the root `vercel.json` wholesale and a fenced
block in `nginx.conf`. `app/vercel.json` and `app/public/.htaccess` carry the
same CSP today, but neither the generator nor the check covers them.

```bash
cd app
npm run gen:headers      # write
npm run check-headers    # verify - CI gate (build job), part of `npm run gates`
```

Editing the generated block by hand fails `check-headers`. Change
`app/security-headers.mjs`, then run `npm run gen:headers`.

The current policy set:

| Header | Value |
|--------|-------|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` |
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `no-referrer` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `Permissions-Policy` | camera, microphone, geolocation, payment, USB and others all disabled |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |

The single off-origin exception is `script-src https://cdnjs.cloudflare.com`,
pinned to that one host. `app/security-headers.mjs` gives the reason as
three.js r128, loaded from cdnjs at runtime by
`app/src/screens/public/landing/scenes.ts` for the landing page's WebGL scenes.
That file is no longer in the tree, and no source under `app/` references
cdnjs, so the allowance appears to be unused. Taking `script-src` back to a
bare `'self'` means changing `app/security-headers.mjs`, regenerating, and
updating `app/e2e/security-headers.spec.ts`, which pins the allowed host list.

**`connect-src 'self'` is load-bearing.** An API served from a different origin
than the app will be blocked by CSP. Deploying the API to a separate host
requires a deliberate generator change and a security review — not an ad-hoc
edit to the deployed header.

---

## 4. API server — what a deployment would need

No manifest exists. Recorded here as the requirement, not as a description of
something that runs:

- Node runtime; start with `npm start` (`tsx src/index.ts`) from `server/`.
- Binds `HOST` (default `0.0.0.0`) and `PORT` (default 3001).
- Requires `DATABASE_URL`, and `JWT_SECRET` in production — the process
  refuses to boot in production without it rather than defaulting to a literal.
- Requires `CORS_ORIGINS` to be set to the app's origin.
- Needs `/health` and `/ready` wired to the platform's liveness and readiness
  probes — see [Operations](OPERATIONS.md).
- Needs a migration step that runs before, not alongside, the new version.

### Vercel (API) — `api.salisauto.app`

The API has a Vercel manifest at `server/vercel.json`. A Vercel project named
`salisauto-api` with root directory `server` deploys it; the custom domain
`api.salisauto.app` is attached to that project. The deployable unit is one
serverless function:

- `server/scripts/vercel-bundle.mjs` (the Vercel build command) bundles
  `server/src/vercel.ts` and everything it imports — including the shared
  `@salis/contract` sources outside the root directory — into
  `server/dist/vercel.mjs` with esbuild, and copies the ZATCA XSD files next to
  it. Node dependencies stay external and come from `npm ci`.
- `server/api/index.js` re-exports that bundle; `server/vercel.json` rewrites
  every path to it and includes `dist/**` in the function.
- `server/src/vercel.ts` boots Fastify once per function instance (`env()`,
  `createDb`, `assertNotSuperuser`, `buildApp`, `app.ready()`) and hands each
  request to the Fastify HTTP server. Nothing listens on a port.

Vercel builds every push and every pull request; the production branch is
`main`. Differences from a long-running process:

| Concern | On Vercel |
|---------|-----------|
| Connections | Each function instance has its own pool. Keep `DATABASE_POOL_MAX` small (5) and connect through a transaction-mode pooler (the client sets `prepare: false`, so one works). |
| Uploads | The filesystem is read-only. `STORAGE_DRIVER=local` (the default) boots but every upload fails; set `STORAGE_DRIVER=s3` and the S3 variables for media and documents. |
| Scheduled work | In-process `setInterval` jobs only run while an instance is warm. Run the cron scripts from a scheduler instead (`deploy/staging/README.md` lists them). |
| Proxy | `TRUST_PROXY=true` so rate limits and audit rows see the client address. |
| Migrations | Still a discrete step: `npm run db:migrate` from `server/` with the production `DATABASE_URL` / `DATABASE_ADMIN_URL`, before the deployment that needs them. Vercel never runs migrations. |

Non-secret variables set on the project (production and preview):
`NODE_ENV=production`, `TRUST_PROXY=true`, `DATABASE_POOL_MAX=5`,
`CORS_ORIGINS=https://app.salisauto.app,https://www.salisauto.app`,
`APP_PUBLIC_URL=https://app.salisauto.app`,
`APPROVAL_LINK_URL_BASE=https://app.salisauto.app/estimate-approval`,
`VEHICLE_HISTORY_URL_BASE=https://app.salisauto.app/shared-vehicle-history`,
`PUBLIC_LEAD_BOOTSTRAP=true` with the placeholder `PUBLIC_LEAD_ORG_ID` (replace
both once the first organisation exists), `LOG_LEVEL=info`.

Secrets are entered in the Vercel dashboard as sensitive environment variables
and never committed or pasted anywhere else: `DATABASE_URL` (the non-superuser
application role; boot refuses a superuser), optionally `DATABASE_ADMIN_URL`,
`JWT_SECRET` (at least 32 bytes), `FIELD_ENCRYPTION_KEYS` (`1:<base64 32-byte key>`),
and the S3 variables when `STORAGE_DRIVER=s3`. The first deployment fails its
`/ready` probe until these exist.

The app does not call `api.salisauto.app` from the browser. The root
`vercel.json` rewrites `/api/(.*)` on the app's own origin to
`https://api.salisauto.app/api/$1`, so a production build of the app sets
`VITE_API_URL=/api/v1` and `SALIS_BUILD_KIND=production`, the shipped CSP keeps
`connect-src 'self'`, cookies stay first-party, and `API_CSP_ORIGINS` in
`app/api-config.mjs` stays empty (`check-api-config` refuses a non-empty list
with a same-origin path). `CORS_ORIGINS` on the API still lists the app
origins for any direct call.

Verify a deployment with `GET https://api.salisauto.app/health` (process up)
and `GET https://api.salisauto.app/ready` (database reachable).

### Migrations at deploy time

1. Migrations are forward-only.
2. Run `npm run db:migrate` as a discrete step, once, before the new version
   serves traffic.
3. A migration that takes a lock on a large table is a deployment event with a
   window, not a routine step.
4. Never run `db:reset` outside development. It drops data.

---

## 5. Release blockers in this area

| Blocker | Why it blocks |
|---------|---------------|
| No API deployment manifest for a long-running host | `server/vercel.json` covers Vercel only; Docker/VM deployment still has no manifest |
| No database provisioning manifest | Environment parity is unverifiable |
| No environment promotion path documented | Staging and production are not distinguished |
| No rollback procedure | Recovery from a bad release is improvised |
| No backup/restore drill result | See [Backup and Restore](BACKUP_RESTORE.md) |

Per the release policy, a release is forbidden while a critical golden path is
unverified. These blockers prevent verifying any golden path end to end in a
production-shaped environment.

---

## 6. Pre-deployment gates

```bash
cd app && npm run gates && npm run build && npm test
cd server && npm run typecheck && npm run check-migrations && npm test
```

`app`'s `gates` runs registry, assertion expansion, `check-no-fake`,
`check-tokens`, `check-i18n`, `check-a11y`, `check-headers`,
`check-registry-ratchet`, `lint:css` and `lint:a11y`.

Gates ratchet. They may tighten, never regress.
