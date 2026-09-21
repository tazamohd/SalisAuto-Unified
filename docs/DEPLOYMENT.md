# Deployment

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-DEP-001 |
| Type | Normative |
| Owner | 03 Integration & Release (facts) / 24 Documentation (structure) |
| Source of truth | `Dockerfile`, `docker-compose.yml`, `vercel.json`, `.github/workflows/deploy-pages.yml`, `nginx.conf`, `app/scripts/gen-headers.mjs` |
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

`Dockerfile` is a two-stage build: `node:20-alpine` builds `app/dist`, then
`nginx:alpine` serves it with `nginx.conf`.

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

`.github/workflows/deploy-pages.yml` publishes the same build to GitHub Pages on
every push to `main`. It is a static mirror, not the production host.

Netlify was an earlier target and has been retired; `netlify.toml` no longer
exists in the repository.

---

## 3. Security headers

Headers are **generated**, not hand-written, by `app/scripts/gen-headers.mjs`
and written into `vercel.json` (the `headers` key is rewritten wholesale).

```bash
cd app
npm run gen:headers      # write
npm run check-headers    # verify - CI gate, part of `npm run gates`
```

Editing the generated block by hand fails `check-headers`. Change the
generator.

The current policy set:

| Header | Value |
|--------|-------|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` |
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `no-referrer` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `Permissions-Policy` | camera, microphone, geolocation, payment, USB and others all disabled |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |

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
| No API deployment manifest | The API cannot be deployed reproducibly |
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
