# Seeding staging for the MVP acceptance run (2026-11-21)

Why this exists: `project-control/completion/evidence/STAGING_ACCEPTANCE_4018cb962f.json`
records every journey step BLOCKED on two grounds — no account can sign in to
staging and the public garage directory is empty. Both are fixed by three
workflow dispatches that are already written and green-tested in this
repository. This file is the exact order of operations; nothing here needs
writing new code. Written by the seeding task (2026-11-21), which could not
execute the dispatches itself: GitHub Actions was billing-blocked (below), and
the staging credentials live only in repository Actions secrets, which no agent
session can read.

## Step 0 — unblock GitHub Actions (owner, nothing in the repo can do this)

Every workflow run since at least 2026-11-20 fails at startup (0–1 s, no jobs
created, `startup_failure`, across unrelated workflows and branches). The
annotation GitHub attaches states the cause:

> The job was not started because recent account payments have failed or your
> spending limit needs to be increased. Please check the 'Billing & plans'
> section in your settings

**Settings → Billing & plans** on the account: settle the failed payment or
raise the spending limit. One dispatch of any workflow afterwards is the
confirmation (a run that starts a job, not `startup_failure`).

## Step 1 — land the seed fix on `main` first

The working tree carries the one thing the seed was missing: `latMicro`/
`lngMicro` on every branch `scripts/seed.ts` plants and on the UAT tenant's
branch in `scripts/uat-tenant.ts`, with the affected tests updated
(`tests/vehicle-identity.test.ts`). The public garage directory
(`GET /api/v1/public/garages`) lists only branches carrying a pin — the
workflows below would otherwise seed tenants whose garages the directory still
could not show, and journey step REG-03 ("find a garage") would still fail.
Land those changes on `main` before dispatching: the workflows check out the
ref you dispatch them on, so both dispatches below must run on a `main` that
includes the fix.

## Step 2 — set the two missing secrets

Settings → Secrets and variables → Actions → **New repository secret**, twice.
Both are read by existing workflows only; values are stored as argon2id hashes
by the scripts, never printed, never committed.

| Secret | Who consumes it | Effect |
|--------|-----------------|--------|
| `STAGING_DEMO_PASSWORD` | *Staging DB setup* → `scripts/set-demo-passwords.ts` | Gives all 15 seeded demo accounts (owner@salisauto.sa, admin@salisauto.com, …) a usable password. Without it they keep no hash and login returns 401 by design. |
| `STAGING_UAT_PASSWORD` | *Staging UAT tenant* → `scripts/uat-tenant.ts` | The pilot tenant's shared login password. The generator refuses a weak one. |

Generate the values yourself (e.g. `openssl rand -base64 24`); hand them to the
pilot workshop out of band. The pre-flight `tools/staging/staging-config-check.mjs`
in each workflow validates the shape of everything before any staging write.

## Step 3 — three dispatches, in this order

1. **Deploy API** (environment `stage`, ref `main`). Re-establishes which commit
   staging serves; the last verified deploy was 2026-11-19 and the served
   commit could not be confirmed from outside since.
2. **Staging DB setup (MVP-03)** (ref `main`). Journal-driven migration, then —
   because the organizations table is empty — the full design-fixture seed
   (garage, branches, customers, vehicles, jobs, invoices, suppliers…), then
   the demo-account passwords. It verifies RLS and the read path and refuses
   to reset a database that already holds data.
3. **Staging UAT tenant (MVP-09)** (ref `main`, inputs: slug `uat-pilot`,
   seed `1`). Creates the pilot garage tenant (synthetic names throughout)
   with `owner@uat.salisauto.test`, proves the login through the real
   `POST /api/v1/auth/login` from the runner, and treats an already-existing
   slug as a no-op success (a re-run doubles as a health check).

## Step 4 — verify from outside (no runner needed)

```bash
curl -s https://api.salisauto.app/api/v1/public/garages   # must not be {"garages":[]}
curl -s -X POST https://api.salisauto.app/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"owner@uat.salisauto.test","password":"<STAGING_UAT_PASSWORD>"}'
```

Both green → the acceptance run can start. The journey suite then overwrites
`STAGING_ACCEPTANCE_4018cb962f.json` with real per-step results pinned to a
commit — a BLOCKED record is never read as a soft pass.

## Known remaining gaps the journeys will meet (documented, not blockers)

- `MESSAGING_TRANSPORT=unconfigured` — step REG-01's phone OTP and CYC-06's
  approval OTP need a messaging provider or their documented manual fallback.
- Card checkout (steps 7 and 21) is unconfigured by decision
  (`project-control/decisions/DEC-MVP-PAYMENT.md`); the counter-tender path in
  step 21 needs no provider.
- `OBD_BRIDGE_URL` unset — CYC-04 diagnosis uses the documented manual entry.
