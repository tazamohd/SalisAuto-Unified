# Staging configuration checklist (MVP-06, DEF-092)

**Status:** OPERATOR CHECKLIST · **Prepared by:** MVP-06, 2026-10-25 · **Owner of the values:** the repository owner / authorized operator

This file contains **no secret value** and must never contain one. Every name below is a name only; the values live in the secret store.

---

## 1. What this checklist is for

DEF-092 records that the repository secrets `STAGING_DATABASE_ADMIN_URL` and `STAGING_DATABASE_URL` hold a **truncated** connection string: the `postgresql://<user>:<password>@` head was lost, so libpq read the rest in keyword/value mode and took a fragment for a hostname. Every staging dispatch since 2026-10-14 has failed at the same point, and `STAGING_UAT_PASSWORD` does not exist, so the UAT tenant workflow refuses at its own guard.

Repository secrets are write-only. **No agent can read, verify or reconstruct them**, and none did. This checklist is the operator's sequence: what to supply, where, in what order to dispatch, and what to copy into the evidence record so the result is reviewable without exposing a value.

**DEF-092 closes when all four hold:**

| # | Close condition (from `project-control/DEFECTS.json`) | Proved by |
|---|---|---|
| 1 | Both connection-string secrets are re-set as **complete, URL-encoded `postgresql://` strings** | Step 1 (local pre-flight) and the `Connection string shape` step of the DB setup run |
| 2 | A dispatch of `staging-db-setup.yml` reaches **Connectivity (admin role)** and prints the server version | Step 4 |
| 3 | `STAGING_UAT_PASSWORD` is set **if MVP-09 is to run** | Step 5 |
| 4 | The stray secret named **`NEW`** is renamed or removed | Step 3 (owner decision) |

Current state, so a reader does not mistake preparation for completion:

| Item | State on 2026-10-25 |
|---|---|
| This checklist | **Prepared.** Not executed: no secret can be read from an agent session. |
| `staging-db-setup.yml` (MVP-03) | Committed (`5e2d99c7e`, 2026-10-14). **No successful run is recorded anywhere in the tree**; DEF-092 says every run since 2026-10-14 failed at connectivity. |
| `staging-uat-tenant.yml` (MVP-09) | Committed (`3d4531d29`, 2026-10-14). Cannot pass its own `Config present` guard until `STAGING_UAT_PASSWORD` exists. |
| Cross-origin CSP (`deploy/stack/README.md` §7 calls this "MVP-05") | **Not implemented**: `app/security-headers.mjs:77` still ships `connect-src 'self'`. The queue's MVP-05 is a different task (CI and branch protection), so the README's label collides. See §9. |
| GitHub Actions dispatch (DEF-091) | Still failing to start with `startup_failure` since 2026-10-20 (rechecked 2026-10-27, PRIORITY-01): a push of `3bb443530` to `mvp-06/staging-config` produced CI run `40417636470` with zero jobs plus an anonymous `BuildFailed` run `40417638156`, both `startup_failure`; the `BuildFailed` record is workflow id `390288753`, state `deleted`. Re-check before dispatching: if the run fails to start, this is DEF-091, not this checklist. The support package is `docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md` (2026-10-27 recheck section added). |

---

## 2. The values in scope

| Name | Kind | Consumed by | What it must be |
|---|---|---|---|
| `STAGING_DATABASE_ADMIN_URL` | secret | `staging-db-setup.yml`, `staging-uat-tenant.yml`, `staging-backup-drill.yml` | Complete `postgresql://<owner-user>:<owner-password>@<db-host>:<port>/<db-name>?sslmode=require`. The owner/admin role; it migrates and creates the app role. |
| `STAGING_DATABASE_URL` | secret | `staging-db-setup.yml`, `staging-uat-tenant.yml`, `staging-backup-drill.yml` | Complete `postgresql://salis_app:<app-role-password>@<db-host>:<port>/<db-name>?sslmode=require`. The least-privileged application role; RLS applies to it. **Must be a different role, and a different value, from the admin URL.** |
| `STAGING_UAT_PASSWORD` | secret | `staging-uat-tenant.yml` | The shared password for every UAT login. At least 12 characters, at most 200, not whitespace only (`server/src/auth/password.ts`). The generator refuses a missing or weak value and stores only an argon2id hash. |
| `STAGING_DEMO_PASSWORD` | secret | `staging-db-setup.yml`, `staging-uat-tenant.yml` (shape check only) | Optional. When set, the seeded demo accounts get this password. **Unset is the intended safe default** — those accounts then have no usable password, and the public `DEMO_PASSWORD` is never applied to this internet-facing database. |
| `STAGING_SSH_HOST`, `STAGING_SSH_USER`, `STAGING_SSH_KEY`, `API_DOMAIN` | 3 secrets + 1 variable | `deploy-api-staging.yml` | Only if the VPS API deploy is used. `STAGING_SSH_PORT` (default 22) and `STAGING_SSH_KNOWN_HOSTS` (recommended; without it the deploy trusts the host key it sees on first contact) are optional. |
| `STAGING_AUTO_DEPLOY` | variable | `deploy-api-staging.yml` | Optional. `true` deploys after green CI on `main`; leave unset to deploy only by dispatch. |
| `HOSTINGER_*`, `ANDROID_*`, `IOS_*` | secrets/variables | `deploy-hostinger.yml`, `mobile.yml` | Not staging. Listed only so the owner can tell them apart while reviewing the list. |

### Rules for a value

1. **Copy the complete connection string from the provider dashboard** ("Copy connection string"). Do not assemble it from parts by hand — losing the head is exactly DEF-092.
2. **Percent-encode** anything reserved in the user or password (`@ : / ? # [ ] %` and spaces). A raw `@` in the password is indistinguishable from the userinfo separator.
3. **One line, no surrounding spaces or quotes.** A trailing newline is part of the value.
4. `sslmode=require` (or the provider's equivalent) for a managed host; a private-network Postgres may not need it.
5. **Admin and app are different roles.** `server/scripts/migrate.ts` creates the app role from `DATABASE_URL`; `server/scripts/deploy-migrate.ts` refuses an admin URL that is the app URL.
6. The same values have to agree where they are duplicated: the VPS `/opt/salis/staging/.env` (for the deployed API) and the two GitHub secrets (for the workflows). A mismatch is a separate failure from DEF-092.

---

## 3. Before you start

- You are a repository admin (Settings → Secrets and variables → Actions is owner/admin-only).
- You have the provider dashboard or secret store open. **Do not** put a value in an issue, a pull request, a chat, a commit message, this file, or the evidence file.
- You have a private shell on your own machine. Export values from the secret store there; do **not** pass them as command-line arguments, where they land in shell history and process lists.
- You have checked whether Actions can start at all. If a dispatch fails instantly with "startup_failure", DEF-091 is the blocker and no repository change fixes it (see §10).

---

## 4. Step 1 — pre-flight the values on your own machine

In the private shell, export the values **under their secret names** and run the checker. It prints names, pass/fail and the missing *component*; it never prints a value, a slice, or a hash, so its output is safe to paste into the evidence record.

```powershell
# PowerShell. Fill each value from the secret store, never from this file.
$env:STAGING_DATABASE_ADMIN_URL = <from the secret store>
$env:STAGING_DATABASE_URL       = <from the secret store>
$env:STAGING_UAT_PASSWORD       = <from the secret store>

node tools/staging/staging-config-check.mjs
```

```bash
# bash, same thing.
export STAGING_DATABASE_ADMIN_URL='…'   # from the secret store
export STAGING_DATABASE_URL='…'
export STAGING_UAT_PASSWORD='…'
node tools/staging/staging-config-check.mjs
```

Expected on success — five passes, one skip, exit 0:

```
staging configuration pre-flight (full) — names only; no value is printed

  PASS  STAGING_DATABASE_ADMIN_URL      complete URL: scheme, user, password, host, database
  PASS  STAGING_DATABASE_URL            complete URL: scheme, user, password, host, database
  PASS  admin/app role separation
  PASS  STAGING_UAT_PASSWORD
  PASS  STAGING_DEMO_PASSWORD
        · not set — seeded demo accounts keep no usable password, which is the intended safe default
  SKIP  staging deploy credentials
        · not configured — the VPS deploy workflow will refuse until they are; this does not affect the database or UAT checks

5 passed, 0 failed, 0 warning(s), 1 skipped
```

Each failure names the component to fix:

| Message | What it means | Fix |
|---|---|---|
| `does not start with postgresql:// … DEF-092` | The head is missing; libpq will read it in keyword/value mode. | Copy the complete string again. |
| `contains a placeholder` | A `<user>` / `<password>` template was pasted instead of the value. | Paste the real string. |
| `has no password` / `names no database` / `has no host` | The string is incomplete. | Copy the complete string. |
| `contains a reserved character … raw` | An `@` or space in the password was not percent-encoded. | Re-copy an encoded string; encode in the secret store, not in a chat. |
| `both URLs name the same database role` | The app would run as the owner. | Create/use a distinct `salis_app` role. |
| `shorter than the application's minimum` | The UAT password is under 12 characters. | Choose a longer one. |

Also run the inventory check once, and keep its output:

```bash
node tools/staging/staging-config-check.mjs --inventory
```

It lists every secret/variable name this repository's workflows read. A name in GitHub that is not in that list is read by **no workflow** — the evidence for the owner review in Step 3.

---

## 5. Step 2 — set the values in the secret store

Settings → Secrets and variables → Actions → **Secrets**:

| Name | Action |
|---|---|
| `STAGING_DATABASE_ADMIN_URL` | **Update** with the complete string. |
| `STAGING_DATABASE_URL` | **Update** with the complete string (different role, different value). |
| `STAGING_UAT_PASSWORD` | **New** secret, 12–200 characters. |
| `STAGING_DEMO_PASSWORD` | Leave unset unless a supervised pilot needs demo logins. |
| `STAGING_SSH_*`, `API_DOMAIN` | Only when the VPS API deploy is used; see `deploy/stack/README.md` §3. |

Update both URLs in the same sitting. GitHub masks values in logs, but the workflows are written to print names and booleans only; if a line would ever contain a value, do not copy it into the evidence.

If the VPS API is already deployed, update `/opt/salis/staging/.env` (mode 600) to the same values and redeploy; the workflows do not read or write that file.

---

## 6. Step 3 — owner review of obsolete and unknown secret names

Repository secrets are write-only, so the review is a comparison, not an audit trail: GitHub's list against the inventory. This worksheet records the owner's decision. **An agent must not sign it.**

| Name | Where it is seen | Why it is in question | Decision (owner) |
|---|---|---|---|
| `NEW` | GitHub secret, created 2026-09-23; named in DEF-092's evidence | Read by no workflow in this repository. A mis-named secret. | ☐ keep ☐ **remove** ☐ rename to: ______ |
| `STAGING_DEMO_PASSWORD` | `staging-db-setup.yml` | Intentional optional: unset is the safe default. Keep only if a supervised pilot wants demo logins. | ☐ **keep** ☐ remove |
| `STAGING_SSH_HOST`, `STAGING_SSH_USER`, `STAGING_SSH_KEY`, `STAGING_SSH_PORT`, `STAGING_SSH_KNOWN_HOSTS` | `deploy-api-staging.yml` | Needed only if the VPS API deploy is used. | ☐ keep ☐ remove |
| `API_DOMAIN`, `STAGING_AUTO_DEPLOY` | `deploy-api-staging.yml` | Variables, not secrets; same condition as above. | ☐ keep ☐ remove |
| `STAGING_DATABASE_ADMIN_URL`, `STAGING_DATABASE_URL` | three staging workflows | Being repaired under DEF-092. | ☐ keep (required) |
| `STAGING_UAT_PASSWORD` | `staging-uat-tenant.yml` | Required for MVP-09. | ☐ set (required) |

Procedure:

1. Open Settings → Secrets and variables → Actions.
2. Run `node tools/staging/staging-config-check.mjs --inventory` and keep the printed list.
3. Every name in GitHub that is **not** in that list is read by no workflow. Either remove it, rename it to the name a workflow reads, or add the workflow that should read it — in a task, not by guessing here.
4. Every name in the list that is **absent** from GitHub will fail its workflow's `Config present` guard. That is the intended failure, not a fallback.
5. The owner records a decision for each row above. No agent signs on the owner's behalf.

Owner: ______________________  Date: ____________

---

## 7. Step 4 — dispatch `Staging DB setup (MVP-03)`

Actions → **Staging DB setup (MVP-03)** → Run workflow, ref `main`. It is manual-only and changes nothing outside its single migrate/seed path; it never drops, truncates or resets.

Read the run in this order, and copy the quoted lines (never a value) into the evidence record:

| Step | What must appear | What it proves for MVP-06 |
|---|---|---|
| Config present | No `Missing repository secret(s)` | Both names exist. |
| **Connection string shape (MVP-06)** | `3 passed, 0 failed` (two URLs and their role separation) | Both values are complete, encoded URLs and the roles differ — **before** psql sees them. |
| Connectivity (admin role) | `PostgreSQL 16…` (the server version), the database name, `N tables in public` | **DEF-092 close condition 2**: the admin role really reaches the database. |
| Migrate | The journal-driven migration output, exit 0 | The schema is applied as the owner role. |
| Seed (only when the database is empty) | `Database already holds data; seed skipped` **or** the seed output | Nothing is reset; the rule holds. |
| Verify RLS on tenant tables | `tenant_tables | gaps` with **gaps 0** | Every `org_id` table has RLS active+forced and at least one policy. |
| Verify read path as salis_app | The `pg_roles` row shows `rolsuper = f`, `rolbypassrls = f`, `rolcreatedb = f`, `rolcreaterole = f`; `with tenant context: N customers readable` with N > 0; `without tenant context: 0 customers readable`; no exception about `audit_log` | **App-role restrictions**: the app role is not privileged, RLS is effective, and the audit trail is append-only at the grant level. |
| Evidence summary | The five bullet lines | The run's own record. |

If the run **fails to start** ("startup_failure", no steps), stop: that is DEF-091, not configuration. Record it and escalate to the owner; the remedy recorded in DEF-091 is a GitHub Support ticket.

---

## 8. Step 5 — dispatch `Staging UAT tenant (MVP-09)`

Actions → **Staging UAT tenant (MVP-09)** → Run workflow. Inputs: `slug` (default `uat-pilot`) and `seed` (default `1`). Re-running the same slug is a reported no-op, not a replacement.

| Step | What must appear | What it proves for MVP-06 |
|---|---|---|
| Config present | No `Missing repository secret(s): … STAGING_UAT_PASSWORD` | **DEF-092 close condition 3**: the UAT credential exists. |
| **Connection string and UAT password shape (MVP-06)** | `0 failed` — typically `5 passed, 0 failed, 1 skipped`; a set `STAGING_DEMO_PASSWORD` turns the demo row into a warning, which does not fail | The UAT password meets the application policy and both URLs are complete — before any staging write. |
| Generator test (runner-local PostgreSQL) | `tests/uat-tenant.test.ts` green | The generator works before it is pointed at staging. |
| Connectivity (staging, admin role) | The database name and `N organizations` | The admin role reaches staging. |
| Create the UAT tenant | `created` or `already-exists` (the designed refusal) | One transaction; nothing deleted or replaced. |
| Prove the tenant admin can log in | Two `ok … 200, accessToken …` lines, with and without `orgSlug` | The UAT admin can sign in through the real endpoint. |
| Evidence summary | The run's own four lines | The run's record. |

The login proof is `curl`, not a browser. A browser app on a **different origin** still cannot call this API until the cross-origin CSP is widened (the item `deploy/stack/README.md` §7 labels "MVP-05") or the app is served same-origin through a proxy (§9). UAT over a browser needs one of those; the workflow's proof does not.

---

## 9. Known boundary: the cross-origin CSP

`app/security-headers.mjs:77` sets `connect-src 'self'`. A browser app served from another origin will refuse every call to the staging API **regardless of CORS**, until that directive names the API origin and `npm run gen:headers` regenerates the deploy files. `deploy/stack/README.md` §7 records both paths:

- same-origin through a proxy (what the repository does today) — no CSP change, leave `CORS_ORIGINS` empty;
- cross-origin after regenerating the CSP — **not done**. The README calls this item "MVP-05"; the queue's MVP-05 is the CI and branch-protection task, so the two labels are not the same work.

This checklist does not claim a browser UAT pass. The workflow's login proof is unaffected.

---

## 10. Failure → cause

| Symptom | Cause | Action |
|---|---|---|
| `startup_failure`, no step runs | DEF-091 — GitHub is not registering this repository's workflows | Owner files the GitHub Support ticket; a repository change does not fix it. |
| `Missing repository secret(s): …` | A name is absent in GitHub | Set it under exactly that name. |
| `Connection string shape` fails on scheme | The value lost its `postgresql://` head (DEF-092) | Re-copy the complete string from the provider. |
| `Connection string shape` fails on encoding | A raw `@` or space in the password | Re-copy an encoded string. |
| `psql: could not translate host name` | The value is not a URI at all — libpq read it as keyword/value | Same: re-copy the complete string. The shape step should have caught it; if it did not, the value changed after it. |
| `password authentication failed for user` | Wrong password, or a pooler/direct host mix-up | Re-copy from the provider; do not retype. |
| `application role bypasses RLS — verification is meaningless` | `DATABASE_URL` names a superuser, `BYPASSRLS` role, or the owner | Create/use the least-privileged `salis_app` role; re-run migrations so `migrate.ts` grants it. |
| `rows visible without tenant context — RLS not effective` | RLS not forced on a tenant table, or the app role is the owner | Do not proceed; inspect `npm run audit:rls-coverage` against the database. |
| `no customers readable under tenant context` | Seed skipped on a non-empty database, or a policy denies everything | Run the seed into an empty database, or check the policy; the check refuses to pass on an empty table because it would prove nothing. |
| UAT login `401` | The UAT password was rotated after the tenant was created, or the account has no password | Re-run the UAT workflow with the current `STAGING_UAT_PASSWORD`; the generator rotates only its own accounts. |
| UAT login `MFA required` | The tenant admin has MFA enabled | Use the account the generator created, or clear MFA for the pilot account under supervision. |

---

## 11. Step 6 — record the evidence

Put this in `project-control/completion/evidence/MVP-06.md` (or a follow-up note if that file is already committed), with **names, run URLs and booleans only**:

```
DEF-092 repair — executed evidence
Date (UTC):
Operator (name/role):
Environment: staging — database host role only (no host string), project SalisAuto-Unified
Mode: live staging (no fixture)
Run: Staging DB setup (MVP-03) — <run URL>
  Config present: pass
  Connection string shape: pass (admin, app; roles distinct)
  Connectivity (admin role): pass — server version <major.minor>, database <name>, <n> tables in public
  Migrate: pass — <n> migrations applied / 0 pending
  Verify RLS on tenant tables: pass — <n> tenant tables, 0 gaps
  Verify read path as salis_app: pass — rolsuper f, rolbypassrls f, rolcreatedb f, rolcreaterole f;
    <n> customers readable with tenant context, 0 without; audit_log append-only
Run: Staging UAT tenant (MVP-09) — <run URL>
  Config present: pass
  Connection string and UAT password shape: pass
  Create the UAT tenant: created | already-exists
  Login proof: 200 with accessToken, with and without orgSlug
Owner secret review: NEW = removed|renamed|kept (date); STAGING_DEMO_PASSWORD = kept|removed (date)
Secrets in this record: none
```

Close DEF-092 only when all four close conditions hold and this record exists. Do not mark it closed on a preparation step.

---

## 12. The ZATCA settings on a host

These are lines in the environment's `.env` (`/opt/salis/<environment>/.env`, mode 600), not GitHub secrets. The templates in `deploy/env/*/.env.example` name all four, with the mode `off` and no key.

| Name | What to put there |
|---|---|
| `ZATCA_MODE` | `off`, until the owner records a decision in [`docs/gov-access/zatca-tax-mode.md`](../../docs/gov-access/zatca-tax-mode.md), section 9. An agent never changes it. |
| `ZATCA_KEY_ENCRYPTION_KEY` | Empty while the mode is `off`. Then 32 random bytes in base64 (`openssl rand -base64 32`), a different key for each environment. |
| `ZATCA_API_BASE` | Empty. The mode chooses ZATCA's address. |
| `ZATCA_HTTP_TIMEOUT_MS` | `15000`. An empty value stops the API from booting. |

- **Who sets them:** the authorized operator of the host, once the owner has recorded the mode. The key is typed on the server, never into a chat, a file in the repository or GitHub.
- **Where the key is kept:** in the secret store, with a second copy held **apart from the database backups**. The backups hold every workshop's signing key sealed with this one, so a backup and the key in the same place protect nothing.
- **If the key is lost:** no sealed signing key can be opened again, and every workshop has to onboard with ZATCA again, with a new one-time code from its own portal account.
- **After a change:** restart the API, then read `GET /api/v1/zatca/status` as the owner. It shows the mode, and names anything missing.

---

## 13. What this checklist does not do

- It does not read, print, store, hash or reconstruct a secret. The checker is value-blind by construction and is tested for it.
- It does not call a government, payment or provider endpoint. No external authority is involved in staging configuration.
- It does not deploy, reset or seed anything by itself. The dispatches are the operator's.
- It does not claim a pass. The current state is prepared and pending execution; the evidence file says so.

## 14. Related files

| File | Relationship |
|---|---|
| `tools/staging/staging-config-check.mjs` | The pre-flight and the workflow guard (names only). |
| `tools/staging/staging-config-check.test.mjs` | 18 `node:test` cases, including the DEF-092 shape and a no-value-in-output assertion. |
| `.github/workflows/staging-db-setup.yml` | MVP-03; now runs the shape check and the extended app-role checks. |
| `.github/workflows/staging-uat-tenant.yml` | MVP-09; now runs the shape and UAT-password check. |
| `deploy/env/*/.env.example` | The names each environment's `.env` fills in, ZATCA's included. |
| `deploy/stack/README.md` | VPS `.env`, GitHub secrets and first deploy. |
| `project-control/DEFECTS.json` | DEF-092 (this work) and DEF-091 (Actions dispatch). |
| `project-control/completion/evidence/MVP-06.md` | The evidence record and the current outcome. |
