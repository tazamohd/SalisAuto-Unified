# Operations

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-OPS-001 |
| Type | Normative |
| Owner | 03 Integration & Release (facts) / 24 Documentation (structure) |
| Source of truth | `server/src/env.ts`, `server/.env.example`, `server/package.json` |
| Generated | No |
| Last verified | 2026-09-05 against `7d83317a` |

Related: [Deployment](DEPLOYMENT.md) · [Observability](OBSERVABILITY.md) · [Backup and Restore](BACKUP_RESTORE.md) · [Disaster Recovery](DISASTER_RECOVERY.md) · [Incident response](system/incident-response.md)

---

## 1. Configuration

All configuration is validated **once, at boot**, by a Zod schema in
`server/src/env.ts`. An invalid environment stops the process with a message
naming each offending key. There is no lazy read of `process.env` deeper in the
codebase.

### No secret has a default literal

A missing `JWT_SECRET` stops the process in production rather than letting the
API run on a value an attacker can read in the repository.

### `.env` precedence

`loadDotEnvFile()` reads `server/.env` into `process.env` **without
overwriting anything already set**, so a real deployment's environment always
wins over a developer's file. `.env` is git-ignored; only `.env.example` is
committed, and it lists key names with no values beside them.

### Keys

Names only. Never record a value in this repository.

| Group | Keys |
|-------|------|
| Runtime | `NODE_ENV`, `PORT`, `HOST`, `LOG_LEVEL` |
| Database | `DATABASE_URL`, `DATABASE_ADMIN_URL`, `DATABASE_POOL_MAX` |
| Tokens | `JWT_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE`, `ACCESS_TOKEN_TTL_MINUTES`, `REFRESH_TOKEN_TTL_DAYS` |
| Password hashing | `ARGON2_MEMORY_KIB`, `ARGON2_TIME_COST`, `ARGON2_PARALLELISM` |
| One-time codes | `OTP_TRANSPORT`, `OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_SECONDS`, `PASSWORD_RESET_TTL_MINUTES` |
| Rate limiting | `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_PER_MINUTE`, `LOGIN_RATE_LIMIT_PER_MINUTE`, `LOGIN_MAX_ATTEMPTS`, `LOGIN_LOCKOUT_SECONDS`, `PUBLIC_LEAD_RATE_LIMIT` |
| CORS | `CORS_ORIGINS` |
| Public leads | `PUBLIC_LEAD_ORG_ID` |
| Tax | `VAT_RATE_BPS` |
| SSO / WebAuthn | `SSO_ISSUER_URL`, `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET`, `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN` |
| Integrations | `OBD_TRANSPORT`, `OBD_BRIDGE_URL`, `OBD_BRIDGE_TOKEN` |

### Two settings that are business decisions

- **`PUBLIC_LEAD_ORG_ID`** — the organization every unauthenticated marketing
  lead is written to. The caller never chooses an org, so a public POST cannot
  escalate into another tenant. Development and test default to the demo org
  so the endpoint works out of the box; with `NODE_ENV=production` the server
  **refuses to boot** unless it is set, and refuses the demo org's id.
- **`TRUST_PROXY`** — which upstream hops may set `X-Forwarded-For`. Unset or
  `false` trusts none (the right answer with no proxy in front); `true` trusts
  any; otherwise a comma-separated list of IPs/CIDRs or the presets
  `loopback`, `linklocal`, `uniquelocal`. Behind a load balancer it **must** name
  the balancer, or every client shares its IP and one rate-limit bucket. Hop
  counts are refused at boot, because Fastify ignores them silently.
- **`JWT_SECRET`** — required everywhere; with `NODE_ENV=production` it must be
  at least 32 bytes or the server refuses to boot.
- **`VAT_RATE_BPS`** — the ZATCA VAT rate in basis points, default 1500 (15%).
  A Saudi rate change is a deployment setting, not a code change, and the
  tax-return endpoint always names the rate it computed under.

---

## 2. Startup

```bash
cd server
npm run db:migrate     # discrete step, before serving
npm start              # tsx src/index.ts
```

Boot order: load and validate environment, connect the pool, register routes,
bind `HOST:PORT`.

A boot failure is loud and immediate. There is no degraded-start mode.

---

## 3. Shutdown

Stop accepting new connections, let in-flight transactions finish, close the
pool. Every request runs inside a transaction, so an abrupt kill rolls back
rather than half-applying — but it will surface to users as errors.

---

## 4. Health checks

| Probe | Endpoint |
|-------|----------|
| Liveness | `GET /health` — never touches the database |
| Readiness | `GET /ready` — `select 1`, `503` on failure |

Do not point liveness at `/ready`. See [Observability](OBSERVABILITY.md).

---

## 5. Safety rules

1. **`npm run db:reset` drops data.** It is a development command. Confirm
   `DATABASE_URL` points at a local database before running it.
2. **Never hand-edit an applied migration.** Forward-only, always.
3. **Never edit generated blocks.** Security headers in `vercel.json`
   are generated; `check-headers` fails on manual edits.
4. **Never commit a `.env`.** Only `.env.example`, values omitted.
5. **Rotate any exposed secret immediately**, then look for the same class of
   exposure elsewhere.
6. **An unconfigured integration must stay unconfigured.** The OTP transport
   and the OBD bridge refuse rather than pretending — see
   [Notifications](NOTIFICATIONS.md). Do not "fix" a 503 by faking a success.

---

## 6. Routine runbook

| Task | Command / action |
|------|------------------|
| Apply migrations | `cd server && npm run db:migrate` |
| Verify RLS and scopes | `cd server && npm run rbac-lab` (needs a live DB) |
| Check migration hygiene | `cd server && npm run check-migrations` |
| Run static gates | `cd app && npm run gates` |
| Smoke the app | `cd app && npm run smoke` |
| Verify a live API | `cd app && npm run verify:api` |
| Check bundle budget | `cd app && npm run check-bundle` |

---

## 7. Incident response

The general procedure lives in
[`system/incident-response.md`](system/incident-response.md). Additions
specific to this system:

- **Quote the request id.** It is the correlation handle and discloses nothing.
- **A cross-tenant read returning 404 is correct behaviour**, not a bug report.
- **A 503 from an integration means unconfigured or down**, not broken service.
  Check `OTP_TRANSPORT` / `OBD_TRANSPORT` before escalating.
- **A suspected data-isolation failure is a P0.** Stop, preserve the audit log,
  do not attempt a cleanup that writes to it — it is append-only by design and
  an attempted write will be refused.

---

## 8. Known gaps

- No documented environment promotion path (dev to staging to production).
- No alerting: nothing pages on readiness failure or error-rate rise.
- No log destination or retention period defined.
- No rollback procedure. See [Deployment](DEPLOYMENT.md).
- No on-call rota or escalation contacts recorded in this repository.
