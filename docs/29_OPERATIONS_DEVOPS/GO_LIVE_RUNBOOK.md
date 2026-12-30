**Status:** NORMATIVE — unexecuted (no production cutover has taken place) · **Owner:** Operations architect · **Decision owner:** tazamohd (repository owner) · **Pack:** Batch 12 RC3 (S14-T4)

# Go-live runbook

How SALIS AUTO moves from "the SPA on `salisauto.app` runs on fixtures" to "real workshops transact against a real API and database". The runbook gives the prerequisites, the go/no-go decision, the T-minus timeline, the numbered cutover with the repository's real commands, DNS, smoke checks, rollback for each component, communications and the hyper-care week.

Read this first. It describes what the repository provides today:

- **No production API or database exists.** The host and region are owner decision OA-14, still open. Every step that depends on that host is marked **[D]**. The repository ships no API image, no process-manager unit and no infrastructure-as-code (`ENVIRONMENTS_AND_DEPLOYMENT.md` §10). The commands below are the ones the repository does ship, run on whatever host OA-14 picks.
- **`salisauto.app` is served today by Vercel, in fixture mode.** The Vercel project `salisauto-unified` builds `app/` on every push to `main` (comment in `.github/workflows/deploy-hostinger.yml`). `app/.env.example` records that the deployed bundle has no API origin, so every screen currently reads design fixtures.
- **Nothing in this runbook has been run.** Timings are targets. Evidence comes from the files named in §2. No step here is claimed done.

Markers: **[H]** is a human action or sign-off that only the owner, or someone the owner delegates, can perform. **[D]** is an owner decision. **[D] proposed** is a value an engineer put forward that is not yet ratified. OA-nn ids refer to [`OWNER_ACTIONS.md`](../03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md).

---

## 1. Components and who serves them

| Component | Source | Served by | Deployed how | Rollback unit |
| --- | --- | --- | --- | --- |
| Web app (SPA) | `app/` | Vercel project `salisauto-unified` → `salisauto.app` | Vercel builds on every push to `main`. The root `vercel.json` builds `cd app && npm install && npm run build` to `app/dist`; `app/vercel.json` is a second config that redirects `/` to `/2030/`. Which one this project uses is a project setting, **[D]** to confirm in the Vercel dashboard | A previous Vercel deployment (§9.1) |
| API | `server/` | **[D] OA-14** — host and region not chosen | `npm start` = `tsx src/index.ts` from `server/` (there is no `build` script; `RUNBOOK_INDEX.md` §5) | The previous commit (§9.2) |
| Database | `server/drizzle/` (64 forward-only migrations at the 2026-10-03 drill) | **[D] OA-14** — PostgreSQL 16 (CI and the drill run 16; the client tools must match the major version) | `npm run db:migrate:deploy` (§6, step 9) | Restore the pre-migrate backup (§9.3) |
| Uploaded files | `MEDIA_STORAGE_DIR`, `DOCUMENT_STORAGE_DIR`, or S3 with `STORAGE_DRIVER=s3` | Persistent volume or an in-region S3-compatible bucket — **[D] OA-22** | Configuration only | Not rolled back; files are additive |
| ZATCA retry drain | `server/src/jobs/zatca-drain.ts` | The API process itself, every 5 minutes, when ZATCA is configured | With the API. `npm run zatca:drain` (`server/scripts/zatca-drain.ts`) runs the same pass by hand | With the API |
| Campaign sender | `server/src/jobs/campaign-sends.ts` | The API process itself, every minute. A campaign that comes due while no messaging provider is configured is marked as not sent | With the API | With the API |
| Mobile apps | `app/android`, `app/ios` | App stores — **[H]** release | `.github/workflows/mobile.yml` (`MOBILE_BUILDS.md`) | Store-side; **not part of this cutover** |
| Company site | `site/` | Hostinger | `.github/workflows/deploy-hostinger.yml` | Not part of this cutover |

## 2. Evidence an operator reads

Every go/no-go input is a file. When this runbook and a file disagree, the file wins.

| File | Fields to read | What it decides |
| --- | --- | --- |
| `project-control/RELEASE_GATES.json` | Each gate's `status`, plus the evidence string | Go needs 14/14 PASS from a run at the go-live commit or close to it (§4) |
| [`CERTIFICATION_REPORT_2026-10-03.md`](../30_RELEASE_CERTIFICATION/CERTIFICATION_REPORT_2026-10-03.md), or the latest RC4 report that replaces it | §1 gate table, §5 "what this does not certify", §6 residual risks R1–R8, §7 owner decisions | Whether the owner accepted the residual risks and countersigned |
| `project-control/BACKUP_RESTORE_DRILL.json` | `ranAt` (no older than 30 days, or RB-12 fails), `source` (which database was drilled), `passed`, `rowCountsMatch`, `rlsForced`, `rlsEnforced`, `journalIntact`, `durationMs` (dump → restore → verify, end to end), `tableCount`, `evidence.dumpBytes`, `evidence.toolVersions`, `evidence.journal.matchesRepo`, plus any RTO/RPO timing fields the RC3 scaled drill adds | The measured restore time behind the RTO in §9.3. **See the latest evidence file for the numbers.** None are quoted here. |
| `project-control/LOAD_TEST.json` (written by the RC3 load test) | The target concurrency, and for each endpoint tested: request count, error rate and latency percentiles, plus the overall verdict. Read the field names as they appear in the file. | Whether the top 10 endpoints hold at the target concurrency, and the latency baseline the alert thresholds in [`ON_CALL.md`](ON_CALL.md) are tuned against. **See the latest evidence file.** |
| `project-control/DEFECTS.json` | Every entry with `status: open`, and its `severity` | Go needs no open P0 or P1 |
| `project-control/REQUIREMENTS_BASELINE.json` | `signoff.countersignature` | Go needs a real countersignature, not `PENDING` |

**Scope caveat on the drill (BACKUP_RESTORE_DRILL.md §1).** The record committed on 2026-10-03 drilled a local database (`source` names `localhost`). That proves the tooling. It does not prove that production backups restore. OA-15 asks for a drill against a real environment, and §5 of this runbook schedules one at T-2d against the production database once it holds the rehearsal data.

---

## 3. Prerequisites — every one closed before T-0

No item below has been done. Each row needs a named person and a date in the go/no-go record (§4.3).

### 3.1 Owner actions and sign-offs [H]/[D]

| # | Item | Source | Why it blocks cutover |
| --- | --- | --- | --- |
| P-01 | **[D]** Choose the production host and region for the API and database. Choose a KSA region if the DPA is to keep saying "Kingdom of Saudi Arabia" | OA-14 | Nothing in §6 can run without it |
| P-02 | **[D]** Ratify `salisauto.app` as the canonical production domain. The sitemap, `robots.txt` and canonical URLs still assume `salisauto.sa` | OA-26 | DNS (§7), `CORS_ORIGINS`, `WEBAUTHN_RP_ID`, the approval-link base and the email links all embed it |
| P-03 | **[H]** Restore GitHub Actions runners | OA-10 | No CI result means no gate run at the go-live commit |
| P-04 | **[H]** Apply the branch-protection ruleset to `main` | OA-11, [`BRANCH_PROTECTION.md`](BRANCH_PROTECTION.md) | Vercel deploys every push to `main`. An unprotected `main` during the freeze is an unchecked production deploy |
| P-05 | **[H]** Run a backup and restore drill against a real environment, and commit its record | OA-15 | RB-12 must be PASS with a production `source`, not `localhost` |
| P-06 | **[H]** Countersign `REQUIREMENTS_BASELINE.json`, and accept or defer residual risks R1–R8 | Certification report §7 | RC scope acceptance |
| P-07 | **[H]** The external penetration test and its report. Every finding becomes a DEF entry | PARALLEL_TRACKS H.12 RC1 | An open P0 or P1 from the test is a no-go |
| P-08 | **[H]** Run UAT with a real pilot workshop and sign the exit report | PARALLEL_TRACKS H.12 RC2 | Go-live without UAT is a no-go unless the owner records an explicit waiver |
| P-09 | **[D]** Confirm or remove each sub-processor (SP-01 to SP-07), and choose the vendors for SMS, payments, email, object storage and AI (SP-08, SP-09, SP-12 to SP-14) **before production data exists** | OA-21, OA-22 | Each provider in §6.5 needs a contracted vendor |
| P-10 | **[D]** Correct the DPA. It names Stripe while the product uses Moyasar or HyperPay, and it claims KSA hosting with no host chosen | OA-23 | It must not be sent to a pilot customer as it stands |
| P-11 | **[H]** Supply the legal entity name, CR number and registered address. **[D]** Name a DPO or privacy contact | OA-19, OA-20 | Terms and Privacy Policy |
| P-12 | **[H]** Confirm that the published contact channels are real and monitored | OA-25 | The comms plan (§10) sends customers to them |
| P-13 | **[D]** Approve replacement wording for the public Privacy Policy line that points at an internal filename | OA-28 | It is a public page |
| P-14 | **[H]** Qualified Saudi counsel's sign-off on the legal pages, the DPA and the sub-processor list | OA-30 | PDPL exposure from day one |
| P-15 | **[H]** Tax-adviser sign-off on the nine decisions in `ZATCA_PHASE2_DESIGN.md` §12 | S6-T8 (no OA id; [`ZATCA_PHASE2_DESIGN.md`](../26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md) §12) | Needed before any `ZATCA_MODE` other than `off` |
| P-16 | **[D]** Choose the ZATCA mode at T-0: `off` (Phase-1 QR, no clearance, exactly as before) or `production` | `server/src/integrations/config.ts` | Decides steps 15–16 and smoke check S-09 |
| P-17 | **[H]** For each pilot organization that goes live on Phase 2: the **real Fatoora portal OTP**, entered by that organization's admin. No code path fabricates one | `ZATCA_PHASE2_DESIGN.md` §10.1, §12 | Without it the organization keeps issuing Phase-1 invoices |
| P-18 | **[H]** Complete the Moyasar merchant onboarding and live activation, and confirm the webhook signing scheme with Moyasar | [`PROVIDERS.md`](../17_API_INTEGRATION/PROVIDERS.md) §3.3 | Card payments stay at 503 until then. Counter payments are unaffected |
| P-19 | **[H]** Register the Unifonic sender ID with the CST, and get the WhatsApp templates approved if WhatsApp is used | `PROVIDERS.md` §4.3 | OTP by SMS stays at 503 until then |
| P-20 | **[H]** Authorize the SMTP relay with SPF, DKIM and DMARC for the `EMAIL_FROM` domain, and capture delivery evidence for a reset, an invite and an approval link | `PROVIDERS.md` §5.1, `deploy/email/SENDING_DOMAIN.md` (MVP-20: the checklist, the pre-flight and the evidence table) | Invites and password resets stay at 503 until then. The pre-flight proves the configuration; only a real mailbox proves delivery |
| P-21 | **[D]** Name the organization that public marketing leads land in (`PUBLIC_LEAD_ORG_ID`) | `server/src/env.ts` | The API refuses to boot in production without it (§6, step 12) |
| P-22 | **[D]** Name the cutover window, the incident commander and the on-call rota for the hyper-care week | [`ON_CALL.md`](ON_CALL.md) §4 | No rota means no one owns an incident |
| P-23 | **[H]** Choose and pay for the alerting stack (Prometheus or equivalent, plus a notification target) and an external uptime check on `/ready` | `OBSERVABILITY.md` §5 priority 1 | Without it, detection during hyper-care is "a human notices" |

### 3.2 Engineering prerequisites (an agent can close these; each must be merged and green before T-1d)

| # | Item | Grounding |
| --- | --- | --- |
| E-01 | Add the API origin (for example `https://api.salisauto.app`, **[D]**) to `connect-src` in `app/security-headers.mjs`, then run `npm run gen:headers` in `app/`. `npm run check-headers` (inside `npm run gates`) must pass | `connect-src` is `'self'` only. Without this change the browser blocks every API call. `ENVIRONMENTS_AND_DEPLOYMENT.md` §4 calls it the most likely first-deployment failure |
| E-02 | Set `VITE_API_URL=https://<api-host>/api/v1` as a **build-time** variable on the Vercel project, for the production environment only | `app/.env.example`: `VITE_API_URL` is the only variable the app reads. `VITE_API_BASE_URL` does nothing |
| E-03 | Triage the red tests listed in the certification report §2 (21 server, 11 app at 2026-10-03). Fix them, or record each as a DEF with a severity | Certification report §2, R4 |
| E-04 | A fresh `node project-control/release-gates.mjs` at the go-live commit, with the server suite running under a non-superuser application role | `ENVIRONMENTS_AND_DEPLOYMENT.md` §9 |
| E-05 | An off-host copy job for `DEPLOY_BACKUP_DIR`, and a scheduled backup or point-in-time recovery on the database host | `BACKUP_RESTORE_DRILL.md` §7: nothing in this repository ships backups off-host, encrypts them at rest or schedules them. The 1-hour RPO in `DISASTER_RECOVERY.md` §1 needs this |

### 3.3 Production environment — values checked before first boot

Names only. Values live in the deployment's secret store, never in a file in this repository. The **Enforced** column states what the code refuses. Every other row is a rule this runbook adds.

| Variable | Production rule | Enforced by code? |
| --- | --- | --- |
| `NODE_ENV` | `production` | It switches on every check in this table, plus the seed, demo-password and `migrate --reset` refusals |
| `DATABASE_URL` | The application role: `LOGIN`, not superuser, no `BYPASSRLS` | **Yes.** `assertNotSuperuser` (`server/src/db/client.ts`) refuses to boot |
| `DATABASE_ADMIN_URL` | The owner role. A different user from `DATABASE_URL` | **Yes**, in `deploy-migrate.ts`: refuses when it is missing or the same user |
| `BACKUP_DATABASE_URL` | A dedicated `LOGIN BYPASSRLS` role with `pg_read_all_data` (SQL in `BACKUP_RESTORE_DRILL.md` §2) | **Yes.** The dump refuses a role that cannot bypass RLS |
| `DATABASE_POOL_MAX` | Default 10, range 1–100. Instances × pool must fit under the server's `max_connections` minus a reserve for the admin, backup and drain connections | Range only |
| `JWT_SECRET` | At least 32 bytes. Generate with `openssl rand -base64 48` | **Yes.** Boot refuses |
| `PUBLIC_LEAD_ORG_ID` | A real 26-character organization id. Not the demo id `01JAAAAAAAAAAAAAAAAAAAAAA1`, and not an id of one repeated character such as `00000000000000000000000000` | **Yes.** Boot refuses when it is missing or is a placeholder, unless `PUBLIC_LEAD_BOOTSTRAP=true` is set for the first deploy |
| `METRICS_TOKEN` | At least 32 bytes (`openssl rand -base64 48`). Without it, `/metrics` does not exist | **Yes.** Boot refuses a short token in production |
| `CORS_ORIGINS` | `https://salisauto.app` (plus `https://www.salisauto.app` if it serves) | No. Empty means CORS is refused, which shows up as a browser failure in smoke check S-08 |
| `TRUST_PROXY` | The reverse proxy's addresses or CIDRs. A hop count is refused | **Yes**, on format |
| `APPROVAL_LINK_URL_BASE` | `https://salisauto.app/estimate-approval` | No. The default is `http://localhost:5173/...`, so customers would get broken approval links |
| `VEHICLE_HISTORY_URL_BASE` | `https://salisauto.app/shared-vehicle-history` | **Yes.** The public page `/shared-vehicle-history` on the app's domain; boot refuses the localhost default or a non-https URL in production |
| `APP_PUBLIC_URL` | `https://salisauto.app` | No. Needed for the links in invite and reset emails |
| `MEDIA_STORAGE_DIR`, `DOCUMENT_STORAGE_DIR` | A persistent volume, unless `STORAGE_DRIVER=s3` | No |
| `DEPLOY_BACKUP_DIR` | A directory on a volume with room for at least two full dumps, mode `0700` | It warns when the directory is group- or world-readable |
| `PG_BIN` | The PostgreSQL 16 client directory, for example `/usr/lib/postgresql/16/bin` | **Yes.** It refuses on version skew, or when `PG_BIN` lacks the binary |
| `OTP_TRANSPORT` | `live`. Never `log`, which writes codes to the server log, and never `memory` | No |
| `ZATCA_MODE`, `ZATCA_KEY_ENCRYPTION_KEY`, `ZATCA_API_BASE` | As decided in P-16. The KEK is 32 bytes base64 (`openssl rand -base64 32`), and it is the only ZATCA secret the process reads. **Losing it means every organization must re-onboard.** Keep it in the secret manager, with a backup copy held separately from the database backups | Reported in `zatcaMissing` |
| `AUTH_ENCRYPTION_KEY` | 32 bytes (64 hex characters or base64). Without it, TOTP and per-organization SSO stay unconfigured | Format check |
| `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN` | `salisauto.app` and `https://salisauto.app` | No. A wrong value breaks every passkey registered against it |
| Provider selectors and keys | §6.5 | A live selector with a key missing stays unconfigured and answers 503. **It never falls back to mock** |

---

## 4. Go/no-go

### 4.1 Criteria — all must hold

| # | Criterion | Evidence |
| --- | --- | --- |
| G-1 | Release gates **14/14 PASS**, from a run on the commit being deployed or one with no server or schema changes since | `project-control/RELEASE_GATES.json`. The snapshot is under `docs/30_RELEASE_CERTIFICATION/evidence/` |
| G-2 | RB-12 PASS **with a production or production-restored `source`**, dated within 30 days | `project-control/BACKUP_RESTORE_DRILL.json` |
| G-3 | The latest certification report states the scope is certifiable, and its §7 owner decisions are signed | [`CERTIFICATION_REPORT_2026-10-03.md`](../30_RELEASE_CERTIFICATION/CERTIFICATION_REPORT_2026-10-03.md) or its RC4 successor. The 2026-10-03 report records the countersignature as **PENDING** |
| G-4 | No open P0 or P1 in `DEFECTS.json`, including findings from the pentest (P-07) and UAT (P-08) | `project-control/DEFECTS.json` |
| G-5 | The load test met its target, or the owner accepted the shortfall in writing | `project-control/LOAD_TEST.json` |
| G-6 | Every row in §3.1 is closed or explicitly waived, with the waiver's name and date | The go/no-go record |
| G-7 | The T-2d rehearsal (§5) completed every step of §6 and §8 on the production stack, including a rollback | The rehearsal log |
| G-8 | Alert routes from [`ON_CALL.md`](ON_CALL.md) §5 are loaded, and one test alert reached the on-call phone | A screenshot or a log line |
| G-9 | The on-call rota and the incident commander are named for T-0 through T+7d | [`ON_CALL.md`](ON_CALL.md) §4 |

### 4.2 The meeting [H]

- **When:** T-1d, and again at T-0 minus 2 hours as a short confirmation, reviewing only what changed since.
- **Who (roles):** the repository owner (decides), the incident commander for the window, the engineer running the cutover, the on-call engineer for T-0 to T+24h, and the pilot-workshop contact if available.
- **Inputs:** §2 files, §4.1 table, the rehearsal log, open DEF list, provider status from `GET /api/v1/diagnostics/integrations` on the rehearsal stack.
- **Outcomes:** GO; GO with named waivers; NO-GO with the blocking criterion named and a new date. A NO-GO is not a failure of the runbook.

### 4.3 Decision record (copy into the release PR)

```text
Go/no-go — SALIS AUTO production cutover
Date/time (AST):            ____-__-__ __:__
Commit to deploy:           ________
Release gates run:          ________ (RELEASE_GATES.json ranAt / commit)
Drill record:               ranAt ________  source ________  passed ____
Load test record:           ________ (LOAD_TEST.json, verdict ____)
Open P0 / P1:               __ / __
Waivers (criterion, who, why): ________
ZATCA mode at T-0:          off | production
Cutover window (AST):       ________ → ________
Incident commander:         ________ (role)
Decision:                   GO | GO WITH WAIVERS | NO-GO
Decided by:                 ________ (repository owner)
```

---

## 5. T-minus timeline

All times are Arabia Standard Time (AST, UTC+3). The window itself is **[D]**. `docs/system/sla-document.md` §6 proposes Saturday 02:00–04:00 AST for scheduled maintenance; a first cutover with pilot workshops may be better placed at the close of business on a weekday when the engineers are fresh. The owner chooses.

| When | What | Who |
| --- | --- | --- |
| **T-14d** | P-01 (host) and P-02 (domain) decided. Database provisioned (PostgreSQL 16), with the roles from §3.3 created. API host prepared with Node 20+, `npm`, and the PostgreSQL 16 client at `PG_BIN` | Owner [D]; engineer |
| **T-7d** | Prerequisites review against §3: every row has an owner and a date. Provider credentials requested (P-18 to P-20). DNS inventory taken (§7.1). Comms notice 1 sent (§10). Alert routes loaded (G-8) | Owner [H]; engineer |
| **T-5d** | E-01 and E-02 merged to a release branch, **not** `main` (`main` deploys to production). Change freeze on `server/drizzle/` begins | Engineer |
| **T-3d** | **Lower the DNS TTLs** to 300 s on every record in §7.2, so that the old TTL has expired everywhere by T-0. Comms notice 2 sent to the pilot workshops | Engineer [H for registrar access] |
| **T-2d** | **Full rehearsal on the production stack**: run §6 steps 6–19 against the production database, then roll back with §9.3, then run the drill (`npm run ops:restore-drill`) against it and commit the record (P-05). Wipe the rehearsal data before T-0 by restoring the empty pre-migrate dump, or by dropping and recreating the database **[D]** | Engineer, observed by the incident commander |
| **T-1d** | Go/no-go meeting **[H]** (§4.2). Release gates re-run at the commit (E-04). Code freeze on `main`: only the release PR merges | Owner [H] |
| **T-2h** | Go/no-go confirmation **[H]**. Comms notice 3 ("starting") ready to send. Rollback artefacts located: the current Vercel production deployment id, the commit SHAs, the backup directory | Owner [H]; incident commander |
| **T-0** | Cutover, §6 | Engineer; incident commander |
| **T+1h** | Smoke checks passed (§8). "Live" announced (comms notice 4) | Incident commander |
| **T+24h** | First hyper-care review (§11). TTLs may be raised again to their normal values once the owner confirms no DNS rollback is foreseen **[D]** | On-call; owner |
| **T+1d … T+7d** | Hyper-care week (§11) | On-call rota |
| **T+7d** | Hyper-care exit review **[H]** (§11.4) | Owner |

---

## 6. Cutover steps

Run from a shell on the API host, with the production environment loaded from the secret store. Commands assume the repository is checked out at the go-live commit in `/srv/salis` (**[D]**, adjust to the chosen host). Record each step's start time, end time and output in the cutover log. **Stop at the first unexpected output** and go to §9.

### 6.1 Freeze and pre-flight

1. **[H]** Incident commander opens the cutover log and the incident channel; posts "cutover started" with the commit SHA.
2. Send comms notice 3 (§10.2).
3. Record the rollback anchors in the log:
   - the current Vercel production deployment URL and id (Vercel dashboard → Project `salisauto-unified` → Deployments). After cutover this is the **fixture-mode** build. See the warning in §9.1;
   - the commit SHA being deployed, and the SHA of the previous API deployment (none on first go-live);
   - the value of `DEPLOY_BACKUP_DIR`.
4. Confirm the environment is production **and** that the dev-only scripts refuse. Both refuse before opening any connection, so running them is safe and proves `NODE_ENV=production` is actually set in this shell:

   ```bash
   cd /srv/salis/server
   npm run db:seed;            echo "exit=$?"   # expect non-zero: "seed refuses to run with NODE_ENV=production…"
   npm run db:seed:passwords;  echo "exit=$?"   # expect non-zero: "set-demo-passwords refuses to run with NODE_ENV=production…"
   ```

   If either exits 0 or prints anything else, **stop**: the shell is not production, or the demo tenants and the all-access `test@salisauto.sa` account are about to be written. `npm run db:reset` and `migrate.ts --reset` must never be typed on this host. `runMigrations` refuses `--reset` under `NODE_ENV=production`, but it should not be relied on as the safeguard.
5. Confirm the PostgreSQL client matches the server major version:

   ```bash
   "$PG_BIN/pg_dump" --version          # expect 16.x
   psql "$DATABASE_ADMIN_URL" -Atc 'show server_version'   # expect 16.x
   ```

### 6.2 Install

6. Install the shared contract, then the server. This is the same order as CI (`ci.yml` job `server-typecheck`):

   ```bash
   cd /srv/salis/packages/contract && npm ci
   cd /srv/salis/server && npm ci
   npm run typecheck
   npm run check-migrations
   ```

### 6.3 Stop writers (only on a re-deploy; skip on the first go-live)

7. Stop the API process (SIGTERM). `server/src/index.ts` closes Fastify and the pool before exiting. The ZATCA queue worker stops with it.
8. Confirm `/ready` no longer answers from this instance, and that no API sessions remain (`select count(*) from pg_stat_activity where usename = '<app role>'`).

### 6.4 Migrate on deploy (Batch 3 O)

9. Run the production migration wrapper:

   ```bash
   cd /srv/salis/server && npm run db:migrate:deploy
   ```

   What it does (`server/scripts/deploy-migrate.ts`, `BACKUP_RESTORE_DRILL.md` §7):

   - **Before connecting**, it refuses when `DATABASE_ADMIN_URL` is missing, when the admin and application URLs name the same user, on any `--reset…` argument, and on any unknown argument. It accepts no flags at all.
   - It loads and validates the environment, so the production checks in §3.3 (`JWT_SECRET`, `PUBLIC_LEAD_ORG_ID`) must already pass.
   - It takes `pg_try_advisory_lock`. A concurrent run exits with `another deploy-migrate is running (advisory lock held)`.
   - It logs `pending` with the committed migrations newer than the database's newest. On a first deploy, that is all of them.
   - It **always** takes a backup, as `BACKUP_DATABASE_URL`, to `<DEPLOY_BACKUP_DIR>/<db>-pre-migrate-<UTC stamp>.dump` (custom format, file `0600`), and validates it with `pg_restore --list`. There is no skip flag.
   - It runs `runMigrations()` as the owner. That migration step also creates and grants the application role and revokes UPDATE and DELETE on `audit_log`.
   - It verifies that the journal row count equals the committed journal, that every tenant table is `FORCE ROW LEVEL SECURITY`, and that the application role is neither superuser nor `BYPASSRLS` and reads zero cross-tenant rows.

   **Expected tail of the output:** `backup … (N bytes, mode 0600)`, then `verified  <n> migrations recorded, <m> tenant tables forced, app role <role> saw 0 cross-tenant rows`, then `deploy-migrate: done`. On a first deploy the isolation probe has no tenants to observe. That shows up as a **warning** (`enforcement is unobserved (expected on a first deploy)`), not a failure.

   **On failure:** the script prints the backup path and the exact `pg_restore` command before the error. Do not retry blindly. Go to [`ON_CALL.md`](ON_CALL.md) playbook 7.2.
10. Copy the backup file named in the output **off the host** (E-05) before going further, and record its checksum (`sha256sum <file>`) in the log.

### 6.5 Start the API

11. Start the API under the chosen process manager (**[D]**: systemd, a container platform or similar). The command is:

    ```bash
    cd /srv/salis/server && NODE_ENV=production npm start
    ```

    Boot refuses, with a message naming the problem, on any of the following: a superuser or `BYPASSRLS` `DATABASE_URL`; a missing or short `JWT_SECRET`; a missing or demo `PUBLIC_LEAD_ORG_ID`; a short `METRICS_TOKEN`; a malformed `TRUST_PROXY`. A boot refusal is correct behaviour. Fix the value; do not work around it.
12. **First go-live only: the lead organization.** Boot needs `PUBLIC_LEAD_ORG_ID`, but a fresh database has no organizations yet. Follow P-21. Either:
    - (a) if the receiving organization's id is already known (pre-created during the rehearsal and kept), set it and boot; or
    - (b) boot once with a provisional 26-character id. Register the platform operator's own organization through `POST /api/v1/auth/register` (the same path as the app's sign-up screen). Read its id, set `PUBLIC_LEAD_ORG_ID` to it, and restart.

    - (c) run the operator script directly against the database — it does not need a running API:

        ```bash
        cd /srv/salis/server
        SALIS_ACCOUNT_PASSWORD='<strong password>' \
          DATABASE_ADMIN_URL="$DATABASE_ADMIN_URL" \
          npm run accounts:create -- owner \
            --name 'Platform Operator' \
            --email operator@example.com \
            --organization 'SALIS Workshop' \
            --kind garage
        ```

        The script prints the organization id. Set `PUBLIC_LEAD_ORG_ID` to it and start the API. Staff accounts can be added with the `staff` sub-command of the same script.

    Under (b) or (c), public lead submissions fail between the first boot and the restart (`env.ts`: a lead written to a missing org is a foreign-key failure). Keep the public lead form unannounced until the restart.
13. Readiness:

    ```bash
    curl -fsS http://127.0.0.1:${PORT:-3001}/health   # {"status":"ok","uptimeSeconds":…}
    curl -fsS http://127.0.0.1:${PORT:-3001}/ready    # {"status":"ready"}
    ```

### 6.6 Integrations: unconfigured → live

Every provider defaults to `unconfigured`, which answers 503 `external_dependency_unavailable` and names the missing keys. A provider whose credentials are not ready **stays unconfigured**. That is a supported launch state: the rest of the system works without it. Never set `mock` in production; it flags `mock: true` and talks to no provider.

14. Set the selectors whose credentials exist, then restart the API once:

    | Provider | Selector | Keys | Go-live steps |
    | --- | --- | --- | --- |
    | Card payments (Moyasar) | `PAYMENT_GATEWAY=moyasar` | `PAYMENT_CALLBACK_URL`, `AUTH_ENCRYPTION_KEY`; each workshop's keys are entered in the Integration Center | `PROVIDERS.md` §3.3 |
    | SMS and WhatsApp (Unifonic) | `MESSAGING_TRANSPORT=unifonic` | `MESSAGING_PROVIDER_URL`, `MESSAGING_PROVIDER_TOKEN`, `MESSAGING_SENDER_ID`, `MESSAGING_WEBHOOK_SECRET` (plus the `WHATSAPP_*` keys if used) | `PROVIDERS.md` §4.3 |
    | One-time codes | `OTP_TRANSPORT=live` | The messaging keys (phone) and/or the SMTP keys (email) | `PROVIDERS.md` §4 |
    | Email | `EMAIL_TRANSPORT=smtp` | `SMTP_HOST`, `EMAIL_FROM`, `APP_PUBLIC_URL` (plus `SMTP_USER`/`SMTP_PASSWORD`) | `PROVIDERS.md` §5.1 |
    | Object storage | `STORAGE_DRIVER=s3` | `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (plus `S3_ENDPOINT` for a non-AWS store) | `PROVIDERS.md` §5.2 |
    | Push | `PUSH_TRANSPORT=live` | `FCM_*` and/or `APNS_*` | `server/src/integrations/config.ts` |
    | TOTP, passkeys, SSO | `AUTH_ENCRYPTION_KEY`, `WEBAUTHN_*`, `SSO_*` | as named | `PROVIDERS.md` §6 |
    | Stays unconfigured by design | `OBD_TRANSPORT`, `VISION_QC_TRANSPORT`, `PAYMENT_TOKENISER_TRANSPORT` | No live adapter ships | Deferred. They answer 503 in production, and that is correct |

    Confirm the outcome with `GET /api/v1/diagnostics/integrations` and `GET /api/v1/auth/providers`, signed in as the owner. Every provider set live must report configured, and every provider not set must report its missing keys. Record both responses in the log.

15. **ZATCA**, per P-16:
    - `off`: nothing to do. Invoices issue with the Phase-1 QR, exactly as in the rehearsal.
    - `production`: set `ZATCA_MODE=production` and `ZATCA_KEY_ENCRYPTION_KEY`, restart, and confirm that `GET /api/v1/zatca/status` shows the mode and no missing configuration. **No organization signs anything until its admin completes onboarding** (P-17) through `POST /zatca/onboarding/csr` → `compliance-csid { otp }` → `compliance-checks` → `production-csid`. The Fatoora OTP is entered by each organization's admin **[H]**. Until then that organization keeps issuing Phase-1 invoices.
16. If `ZATCA_MODE` is not `off`, there is no cron entry to install: the API drains the submission queue itself, ten seconds after start and then every five minutes (`server/src/jobs/zatca-drain.ts`), against the 24-hour reporting window. Check that the log does not say `zatca drain not started`, and that the A-13 log alert exists ([`ON_CALL.md`](ON_CALL.md) §5).

    To run a pass by hand: `cd server && npm run zatca:drain`. It exits 0 with `ZATCA_MODE is off; nothing to drain.` when ZATCA is off, and 1 when ZATCA is misconfigured or any organization failed. Remove a `zatca:drain` cron entry left from an earlier version; running both is harmless, because each row is claimed before it is sent.

### 6.7 Web app

17. Merge the release PR (E-01 and E-02) to `main`. Vercel builds it with `VITE_API_URL` baked in. Wait for the production deployment to show **Ready**, record its deployment id, and check:
    - the response headers on `https://salisauto.app` carry the regenerated CSP, whose `connect-src` includes the API origin;
    - the built bundle references the API origin, which shows the build is not in fixture mode.

    If Vercel is configured to **not** auto-promote production deployments (**[D]**, a Vercel project setting), promote this deployment by hand now.

### 6.8 DNS

18. Create or point the API record (§7.2), and wait for it to resolve from two outside resolvers:

    ```bash
    dig +short api.salisauto.app @1.1.1.1
    dig +short api.salisauto.app @8.8.8.8
    curl -fsS https://api.salisauto.app/ready
    ```

### 6.9 Verify and declare

19. Run every smoke check in §8. All must pass, or the incident commander must record why a failing one is acceptable.
20. **[H]** The incident commander declares the service live in the cutover log, the owner confirms, and comms notice 4 goes out (§10.2).
21. Start hyper-care (§11).

---

## 7. DNS — `salisauto.app`

The repository names the domain (`deploy-hostinger.yml`: Vercel "serving salisauto.app") but not the registrar or DNS provider: **[D]/[H]**, whoever holds the registrar account. OA-26 must ratify `salisauto.app` over `salisauto.sa` first (P-02).

### 7.1 Inventory at T-7d

Export the current zone. Record every record's name, type, value and TTL in the cutover log. That export is the DNS rollback (§9.4).

### 7.2 Records

| Record | Type | Value | When | Note |
| --- | --- | --- | --- | --- |
| `salisauto.app` | As Vercel's project domain settings require (apex `A`, or `ALIAS`/`ANAME` where the provider supports it) | Vercel | Exists today | Do **not** change at cutover. The app's cutover is a new Vercel deployment, not a DNS move. Lower the TTL to 300 s at T-3d anyway, in case Vercel must be swapped out |
| `www.salisauto.app` | `CNAME` | Vercel | Exists, or add it **[D]** | If kept, redirect to the apex and include it in `CORS_ORIGINS` only if it serves the app |
| `api.salisauto.app` **[D] name** | `A`/`AAAA`, or `CNAME`, to the API's load balancer or host | The OA-14 host | Create at T-3d with TTL 300 s, pointed at the rehearsal stack. It becomes production at T-0 without a DNS change | TLS for this name is terminated on the API host or its load balancer. The repository configures no TLS termination: **[D]** |
| `CAA` | `CAA` | Allow only the certificate authorities that Vercel and the API host use | T-7d **[D] proposed** | Stops another CA issuing for the domain |
| SPF, DKIM, DMARC for the `EMAIL_FROM` domain | `TXT` | As given by the SMTP relay — its documented `include:` and its DKIM selector, never guessed | T-7d | P-20. `PROVIDERS.md` §5.1. Verify with `node --env-file=server/.env tools/email/sending-domain-check.mjs --dkim-selector=… --relay-spf-include=…` (`deploy/email/SENDING_DOMAIN.md` §5) |
| `salisauto.sa` (if kept as an alias, per OA-26) | Redirect to `https://salisauto.app` | — | **[D]** | Otherwise the sitemap and canonical URLs point at a domain that does not serve |

TTL rule: lower it at least one full old-TTL period before T-0. A record with a 24-hour TTL must be lowered by T-25h at the latest; T-3d leaves margin. Raise TTLs back only after T+24h, and only on the owner's say-so.

HSTS: `vercel.json` sends `Strict-Transport-Security`, so browsers that have visited `salisauto.app` refuse plain HTTP to it. A DNS rollback must therefore point at something that serves valid HTTPS for the name.

---

## 8. Smoke checks

Run in this order. "Owner" means the owner account of the platform operator's own organization from step 12, never a demo account: production has none, and the seed refused in step 4. `app/scripts/verify-live-api.mjs` needs the seeded demo accounts, so it is a **rehearsal** tool (T-2d, against a seeded non-production database), not a production one.

| # | Check | Command or action | Pass when |
| --- | --- | --- | --- |
| S-01 | Liveness | `curl -fsS https://api.salisauto.app/health` | 200 `{"status":"ok",…}` |
| S-02 | Readiness | `curl -fsS https://api.salisauto.app/ready` | 200 `{"status":"ready"}`. A 503 means the database is unreachable from the API |
| S-03 | Arabic renders by default | Open `https://salisauto.app` in a clean browser profile | `<html lang="ar" dir="rtl">` (`app/index.html`), and the login screen in Arabic. `PreferencesProvider` defaults to `ar` unless the stored choice is `en` |
| S-04 | Live mode, no CSP block | The browser devtools network tab and console on the login screen | Requests go to `https://api.salisauto.app/api/v1/...`. Zero CSP violations. A blocked `connect-src` means E-01 did not ship |
| S-05 | Login as owner | Sign in at `https://salisauto.app` as the owner | 200, the dashboard loads from the API, and the session survives a reload (refresh cookie) |
| S-06 | Golden-path subset | Create a customer (`POST /api/v1/customers`) → an estimate (`POST /api/v1/estimates`, approve) → an invoice from it (`POST /api/v1/estimates/:id/invoice`) | Each answers 2xx, and each record reads back after a reload. The invoice is `draft` |
| S-07 | Issue and payment | **[D]** Either (a) skip in production, because it was proven at the T-2d rehearsal; or (b) issue a SAR 1.00 invoice in the operator's own organization, record a counter payment (`POST /api/v1/invoices/:id/payments` with an `Idempotency-Key`), then reverse it with a credit note (`POST /api/v1/invoices/:id/credit-notes` → `/credit-notes/:id/issue` → `/credit-notes/:id/refund`) | (b): status goes `unpaid` → `paid`, and the credit note issues. An issued invoice is an **immutable tax document**, so (b) is a deliberate decision, not a default |
| S-08 | CORS | `curl -si -X OPTIONS https://api.salisauto.app/api/v1/auth/login -H 'Origin: https://salisauto.app' -H 'Access-Control-Request-Method: POST'` | The response carries `access-control-allow-origin: https://salisauto.app` |
| S-09 | ZATCA in its configured mode | `GET /api/v1/zatca/status` as the owner | `off`: the mode reads off, and an issued invoice carries the Phase-1 QR. `production`: the mode reads production, nothing is missing, and the queue counts are present. After an organization's onboarding (P-17), its first simplified invoice reaches `reported` |
| S-10 | Integrations | `GET /api/v1/diagnostics/integrations` and `GET /api/v1/auth/providers` | Each provider matches what step 14 intended. Nothing is unexpectedly unconfigured, and nothing reports `mock` |
| S-11 | Metrics scrape (from the monitoring host) | `curl -fsS -H "Authorization: Bearer $METRICS_TOKEN" http://<api-instance>:3001/metrics \| grep -c '^http_requests_total'` | A count above zero after S-05 and S-06. The Prometheus target shows `up == 1` |
| S-12 | Metrics are not public | `curl -s -o /dev/null -w '%{http_code}' https://api.salisauto.app/metrics` (no token) | `404`. The endpoint must answer the same for no token, a wrong token and a user token |
| S-13 | Cross-tenant 404 | Register a second throwaway organization; request the first organization's customer id from it | 404, never 403 and never 200. Then deactivate the throwaway organization **[D]** |
| S-14 | Demo data absent | Platform-scoped count on the admin connection, using the same pattern as `zatca-drain.ts`: `begin; select set_config('app.scope','platform',true); select count(*) from organizations where id = '01JAAAAAAAAAAAAAAAAAAAAAA1'; commit;` | 0 |

---

## 9. Rollback per component

Decide fast and decide once. The incident commander calls rollback. The repository owner must approve a database restore that loses accepted writes (§9.3) **[H]**.

| Symptom after cutover | Roll back |
| --- | --- |
| App broken, API healthy | §9.1 app only |
| API errors, migrations in this release = none (step 9 printed `pending none`) | §9.2 API only |
| API errors **and** this release applied migrations the previous code cannot run against | §9.3 database, then §9.2 |
| API host or name unreachable | §9.4 DNS, or repoint `api.` |
| Suspected cross-tenant exposure | Not a rollback. Take the API down (stop the process) and follow `docs/system/runbooks/security-breach-response.md`, ON_CALL P0 |

### 9.1 Web app — promote a previous Vercel deployment

Vercel keeps every deployment. In the dashboard, open Project `salisauto-unified` → Deployments, choose the last known-good **production** deployment, and use **Promote to Production** (or **Instant Rollback**). The CLI equivalent is `vercel promote <deployment-url>` or `vercel rollback <deployment-url>`. These are Vercel platform features, not repository tooling. No Vercel CLI is pinned in this repository.

**Warning: `VITE_API_URL` is compiled in at build time.** Every deployment from before the cutover is a fixture-mode build. Promoting one after go-live shows real users the demo dataset and saves nothing. After T-0, only promote deployments built **with** the production `VITE_API_URL`. The first such deployment is the one recorded in step 17. To take the app offline deliberately, prefer a maintenance deployment **[D]**. The repository has no maintenance page today.

Then revert the offending commit on `main` through a PR, so that the next push does not redeploy the bad build.

### 9.2 API — redeploy the previous commit

No API image or deployment history exists in the repository. The commit SHA recorded in the cutover log is the rollback unit, and no probe reports which build is running (`OBSERVABILITY.md` §1), so keep the log accurate.

```bash
cd /srv/salis && git fetch && git checkout <previous-sha>
cd packages/contract && npm ci && cd ../../server && npm ci
# restart the process manager unit (SIGTERM → graceful close, then start)
curl -fsS http://127.0.0.1:${PORT:-3001}/ready
```

This is safe only when the previous code works against the current schema. Migrations are forward-only and additive by policy (RB-11: zero destructive statements, zero `ON DELETE CASCADE`), so older code usually runs against a newer schema. Verify it in the rehearsal, not during the incident — `docs/29_OPERATIONS_DEVOPS/DEPLOY_ROLLBACK_REHEARSAL.md` mechanises both halves: `server/scripts/check-schema-compat.mjs` gives the static range verdict a release must record, and the deploy rehearsal boots the previous release's API against the migrated schema and makes it read and write money before any of this is needed at 2am. On the first go-live there is no previous API. "Roll back the API" then means stopping it and promoting the last fixture-mode app deployment (§9.1) **with an explicit [H] decision**, accepting that the service is down for real users.

### 9.3 Database — restore from backup

There are **no down migrations**. Every file in `server/drizzle/` is forward-only, so a bad migration is recovered by restoring the pre-migration backup that step 9 took (`BACKUP_RESTORE_DRILL.md` §8). It is the same mechanism the restore drill proves on every run.

1. **[H]** The owner approves. **Every write accepted between the backup and now is lost**: invoices, payments, ZATCA submissions. A forward fix is often cheaper. If any invoice was issued or cleared with ZATCA after the backup, a restore rewinds the ICV/PIH chain that ZATCA has already seen. Do not restore past a ZATCA-cleared document without the tax adviser **[H]**.
2. Stop the API, so that nothing writes. Its ZATCA queue worker stops with it.
3. Restore **into a recreated database**, as the owner, with the matching client (`PG_BIN` at major 16; the script family refuses skew, and a newer `pg_dump` output may not load into an older server). Connection parameters come from `PGHOST`, `PGUSER`, `PGPASSWORD` and so on, never from flags. Do **not** use `pg_restore --clean` over the live database: a `--clean` restore drops only what the dump knows, so objects the failed release *added* (0138's foreign keys, for example) survive it and then block the very drops the restore depends on — the 2026-10-27 deploy rehearsal failed exactly there. Drop and recreate the database first (terminating connections), then restore into the empty database:

   ```bash
   psql … -c 'select pg_terminate_backend(pid) from pg_stat_activity where datname = ''<db>'' and pid <> pg_backend_pid();'
   psql … -c 'drop database "<db>"' -c 'create database "<db>"'
   "$PG_BIN/pg_restore" --exit-on-error --single-transaction \
     --dbname=<database> "$DEPLOY_BACKUP_DIR/<db>-pre-migrate-<timestamp>.dump"
   ```

   Restoring into a new cluster instead: recreate the roles first (`pg_dumpall --roles-only` from the source, reviewed). Otherwise the restore fails at the first `OWNER TO` or `GRANT`.
4. Check out and start the previous API commit (§9.2), whose code matches the restored schema.
5. Confirm `/ready`, then prove the restore with the drill against it (`cd server && npm run ops:restore-drill`). It must report `passed: true`, with `rlsForced` and `rlsEnforced` both true. A restore that boots but has lost tenant isolation is worse than one that is still down (`DISASTER_RECOVERY.md` §3).
6. Walk S-05 and S-06 before reopening.

**RTO and RPO.** The plan's targets are RPO 1 hour and RTO 4 hours (`DISASTER_RECOVERY.md` §1, from `docs/system/business-continuity.md` §2). These are commitments, not measurements.

- **Measured RTO input:** `durationMs` in the latest `project-control/BACKUP_RESTORE_DRILL.json`, broken down in `evidence.timings` (`dumpMs`, `restoreMs`, `verifyMs`) next to the size that was drilled (`evidence.sourceDatabaseBytes`, `evidence.sourceRows`). A production-sized rehearsal is built with `server/scripts/scale-drill-dataset.ts` on a dedicated `*_drill_scale` database, then drilled with `npm run ops:restore-drill`. Real data compresses less than the scaler's copies, so expect a production dump to be larger than the rehearsal's at the same row count. Add the API restart and smoke time from the rehearsal log. **See the latest evidence file.** No figure is quoted here.
- **RPO at cutover:** the age of the pre-migrate dump from step 9.
- **RPO afterwards:** the interval of whatever scheduled backup or point-in-time recovery the database host provides (E-05). **Nothing in this repository schedules backups.** Until E-05 exists, the 1-hour RPO is unmet in practice.

### 9.4 DNS

Restore the T-7d zone export (§7.1) for the affected record. With TTLs at 300 s, the change propagates within minutes. Remember HSTS (§7.2): the rollback target must serve valid HTTPS.

---

## 10. Communications

### 10.1 Plan

| When | Audience | Channel **[D]** (P-12 confirms they are real and monitored) | Sender (role) | Template |
| --- | --- | --- | --- | --- |
| T-7d | Pilot workshops' owners | Email and phone call | Customer success lead | Notice 1 |
| T-3d | Pilot workshops' staff | Email and SMS (if Unifonic is live), plus an in-person brief | Customer success lead | Notice 2 |
| T-0 start | Pilot workshops | SMS or WhatsApp group | Incident commander | Notice 3 |
| T+1h | Pilot workshops | Same | Incident commander | Notice 4 |
| Any rollback | Pilot workshops | Same, within 30 minutes of the decision | Incident commander | Notice 5 |
| Daily, T+1d … T+7d | Owner and internal team | Incident channel | On-call | Hyper-care daily note (§11.2) |
| PDPL-relevant incident | SDAIA, and affected data subjects | As the security-breach runbook says | Data controller **[H]** | `docs/system/runbooks/security-breach-response.md`: 72-hour clock |

### 10.2 Templates (Arabic and English)

Fill the `{…}` fields. Times are in Riyadh time. Arabic is sent first, as the product defaults to Arabic.

**Notice 1 and 2: scheduled go-live**

> **AR:** عملاءنا الكرام، سينتقل نظام ساليس أوتو إلى التشغيل الفعلي يوم {اليوم والتاريخ} من الساعة {البداية} حتى {النهاية} بتوقيت الرياض. قد يتعذّر الوصول إلى النظام خلال هذه الفترة لمدة لا تتجاوز {المدة} دقيقة. بعد الانتقال ستُحفظ جميع بياناتكم على الخادم الفعلي. للاستفسار: {قناة الدعم}.
>
> **EN:** Dear customer, SALIS AUTO goes live on {day, date} between {start} and {end} (Riyadh time). The system may be unavailable for up to {n} minutes during this window. After the switch, all your data is saved on the live service. Questions: {support channel}.

**Notice 3: starting now**

> **AR:** بدأ الآن انتقال نظام ساليس أوتو إلى التشغيل الفعلي. نرجو عدم إدخال بيانات جديدة حتى نُبلغكم باكتمال الانتقال.
>
> **EN:** The SALIS AUTO go-live has started. Please do not enter new data until we confirm it is complete.

**Notice 4: live**

> **AR:** اكتمل انتقال نظام ساليس أوتو إلى التشغيل الفعلي. يمكنكم تسجيل الدخول عبر salisauto.app. فريقنا يتابع النظام على مدار الساعة خلال الأسبوع الأول؛ للإبلاغ عن أي ملاحظة: {قناة الدعم}.
>
> **EN:** SALIS AUTO is now live. Sign in at salisauto.app. Our team is monitoring the system around the clock during the first week; report anything unusual at {support channel}.

**Notice 5: rollback or incident**

> **AR:** نواجه حاليًا خللًا في {الخدمة المتأثرة} ونعمل على معالجته. {ما يجب على العميل فعله أو تجنّبه}. سنوافيكم بالتحديث التالي الساعة {الوقت}.
>
> **EN:** We are currently experiencing a problem with {affected service} and are working on it. {What the customer should do or avoid}. Next update at {time}.

---

## 11. Hyper-care week (T+1d … T+7d)

Hyper-care is a heightened watch with a named owner every hour, a lower threshold for calling an incident, and a daily triage. The response targets and alert routes are in [`ON_CALL.md`](ON_CALL.md).

### 11.1 Coverage

- **[D] proposed:** on-call 24×7 for T+0 to T+7d, with the incident commander reachable within 15 minutes ([`ON_CALL.md`](ON_CALL.md) §3).
- During hyper-care, any customer-reported problem with money, invoices, ZATCA or another tenant's data is treated as **P1 until proven otherwise**.

### 11.2 Daily checks (09:00 and 17:00 AST, [D] proposed)

| Check | How | Act when |
| --- | --- | --- |
| Availability | Uptime check history for `/ready`, and Prometheus `up{job="salis-api"}` | Any gap |
| Error rate | `sum(rate(http_requests_total{status_class="5xx"}[1h])) / sum(rate(http_requests_total[1h]))` | Above the ON_CALL threshold, or rising day on day |
| Latency | `histogram_quantile(0.95, sum by (le, route) (rate(http_request_duration_seconds_bucket[1h])))`, top 10 routes | Worse than the `LOAD_TEST.json` baseline for the same route |
| Restarts | `changes(process_start_time_seconds[24h])` | Any restart not explained by a deploy |
| Memory and event loop | `process_resident_memory_bytes`, `nodejs_heap_size_used_bytes`, `nodejs_eventloop_lag_seconds{quantile="0.99"}` | A steady climb, which suggests a leak (the lag gauge is a since-start percentile, so read its trend, not a spike) |
| ZATCA queue | `GET /api/v1/zatca/status` → `queue` per organization, and the API log's `zatca drain pass` lines (`settled`, `retried`, `failures`) | Any `pending` row near its `deadline_at`, or any `failures` above 0 |
| Gateway money | `gateway_payments` rows still `initiated` after 1 hour; `gateway_refunds` rows in `processing` (never auto-retried, per `PROVIDERS.md` §3.1); `unapplied` captures | Any. Reconcile against the Moyasar dashboard |
| Messaging | Delivery failures in the message ledger; OTP 503s | A provider failure. See ON_CALL playbook 7.4 |
| Auth | 4xx rate on `route="/api/v1/auth/login"`, plus lockout complaints | ON_CALL playbook 7.5 |
| Backups | The pre-migrate dump is off-host. The scheduled backup (E-05) succeeded. Free space on `DEPLOY_BACKUP_DIR` and the media volume | Any failure is P1 ([`ON_CALL.md`](ON_CALL.md) playbook 7.6) |
| Audit trail | Spot-check that `audit_log` rows exist for the day's mutations with `request_id` set | Missing rows |
| Defects | New reports logged in `project-control/DEFECTS.json` with P0–P3 per the policy | — |

### 11.3 Triage cadence

- **Daily 10:00 AST triage (30 minutes, [D] proposed):** on-call, incident commander and a product owner delegate. Every new report becomes a `DEF-NNN` entry with a severity on the P0–P3 scale, evidence and a `closeWhen`. P0 and P1 are worked immediately, not held for triage. P2 is scheduled within the week. P3 goes to the backlog.
- **Daily note (17:30 AST):** availability, 5xx ratio, p95, open P0/P1/P2 count, the ZATCA queue, actions for tomorrow.
- **Hotfixes** go through a PR to `main`, gated by CI and branch protection, and use the same §6 steps 6–13 when the API changes. A migration in a hotfix requires `db:migrate:deploy` and therefore a fresh backup. There is no shortcut.

### 11.4 Exit criteria — owner signs [H]

1. No open P0 or P1 in `DEFECTS.json`, and none opened in the last 72 hours.
2. Seven consecutive days with the 5xx ratio and p95 inside the [`ON_CALL.md`](ON_CALL.md) thresholds, apart from explained, closed incidents.
3. No ZATCA submission passed its `deadline_at` while `pending`, and the API has logged no failed drain for 72 hours (when `ZATCA_MODE` is not `off`).
4. Gateway reconciliation is clean: no unexplained `initiated`, `processing` or `unapplied` rows.
5. A restore drill against the **production** database, recorded in `project-control/BACKUP_RESTORE_DRILL.json` (`source` = production, `passed: true`), and the scheduled backup proven by one restore (E-05).
6. Every incident in the week has a post-incident review ([`ON_CALL.md`](ON_CALL.md) §8) with actions in DEFECTS or the backlog.
7. The on-call rota for steady state is named, and the response targets in [`ON_CALL.md`](ON_CALL.md) §3 are ratified (they are **[D] proposed** today).

On exit, TTLs return to their normal values, the change freeze lifts, and hyper-care findings feed Batch 13 V14 (production hardening from real usage).

---

## 12. Related documents

| Document | Relationship |
| --- | --- |
| [`ON_CALL.md`](ON_CALL.md) | Severities, response targets, escalation, alert routes and incident playbooks used during and after cutover |
| [`BACKUP_RESTORE_DRILL.md`](BACKUP_RESTORE_DRILL.md) | The drill, `db:migrate:deploy` and restore procedure this runbook calls |
| [`ENVIRONMENTS_AND_DEPLOYMENT.md`](ENVIRONMENTS_AND_DEPLOYMENT.md) | What the repository configures. Its §5.3 predates the Hostinger workflow's narrowing to `site/` only |
| [`OBSERVABILITY.md`](OBSERVABILITY.md) | Probes, logging and the audit trail. `/metrics` is documented in `BACKUP_RESTORE_DRILL.md` §9 |
| [`BRANCH_PROTECTION.md`](BRANCH_PROTECTION.md) | P-04 |
| [`MOBILE_BUILDS.md`](MOBILE_BUILDS.md) | Store releases, outside this cutover |
| [`RUNBOOK_INDEX.md`](RUNBOOK_INDEX.md) | Every other runbook, and the known drift in the older ones |
| [`PROVIDERS.md`](../17_API_INTEGRATION/PROVIDERS.md) | The go-live steps for each provider |
| [`ZATCA_PHASE2_DESIGN.md`](../26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md) | Onboarding, the queue, the tax-adviser decisions |
| [`RELEASE_GATES.md`](../30_RELEASE_CERTIFICATION/RELEASE_GATES.md) | The 14 gates behind G-1 and G-2 |
| [`OWNER_ACTIONS.md`](../03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md) | The OA ids in §3 |
| [`DISASTER_RECOVERY.md`](../DISASTER_RECOVERY.md) | RPO and RTO targets, and the recovery sequence |
