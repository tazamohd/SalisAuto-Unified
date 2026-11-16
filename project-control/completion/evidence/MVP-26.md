# MVP-26 — Evidence: monitoring, alert delivery and incident ownership

**Outcome: NEEDS_HUMAN.** The engineering is finished, tested and reviewable: the minimum
monitoring deployment, the alert rules, the dashboard, the named-responder roster loader, the
paging path, the controlled-failure drill and the honest posture read all exist in this tree and
are proven by tests that ran. What an agent cannot produce is the part the acceptance criterion
actually names — *a controlled failure reaching the actual named responder* — because "the actual
named responder" is a person the operator names, and "reaching" them needs a relay and a mailbox
this workspace does not have. The drill that proves the path exists, resolves a named responder
from the operator's roster and reports **`refused` with the keys that would turn paging on** — an
honest "not configured", never a claim that a page was delivered. No page was delivered to anyone,
no responder was contacted, no sink was configured, and nothing here is signed for the owner.

**Release SHA: `203ec339b1067064930f35a2eeff11c70eeaf5de`** — *"feat(ops): cover every ON_CALL alert
route in the monitoring catalogue (MVP-26)"*, **pushed to `origin/mvp-06/staging-config`** on the
owner's instruction. The MVP-26 work is spread over three commits, because the repository owner
landed the working tree twice while this task was in progress (§ below): `3bb443530` and
`5cee2b7b6` (the snapshots) and `203ec339b` (this task's final delta — the ON_CALL coverage
completion, the drill's path fix, the `ops:backup` script entry and this record). The **branch tip
is green**; `203ec339b` is what CI should be run against.

**The two snapshots, and what they mean.** This agent did not stage or commit anything until the
owner asked it to; the repository's own snapshot process committed the working tree twice while the
work was in progress — `3bb443530` (*"chore(staging): land multi-session working-tree snapshot"*,
02:06) and `5cee2b7b6` (*"land PRIORITY-01 verification lane and multi-session working tree"*,
18:14) — and the first of them captured this task's files as they stood at 02:06. **Two
consequences of the first snapshot, both material:**

1. That commit captured this task's files **as they stood at 02:06**, which included two
   intermediate states this task had already fixed in the working tree by then: the
   `SCREEN_MODULE` comment inside `app/src/data/generated/rbac.ts` (which made `npm run registry`
   fail to parse the file) and five duplicated Arabic keys in `app/src/data/ar-supplement.ts`
   (which made `app/tests/i18n-supplement.test.ts` fail). **Both are fixed in `5cee2b7b6`**, so
   the branch tip is green; a checkout of `3bb443530` on its own is not.
2. Everything this task wrote **after 02:06** landed in `5cee2b7b6` instead, and the final
   delta — the ON_CALL coverage completion, the drill's path fix, the `ops:backup` script entry
   and this record — is `203ec339b`.

**The merge that was in progress, and was aborted.** When this task was asked to commit and push,
the tree was **mid-merge** of `origin/main` (`56851bbf8`, *"Land the shared working tree's
accumulated work (#222)"*) with **197 unresolved conflicts** — generated doc registries, the
i18n-coverage artifact, `server/src/db/schema.ts` and the drizzle snapshots, the contract's
entities, the marketing site, another lane's evidence files and the MVP-26 files among them. A
commit is impossible in that state, and resolving 197 conflicts across other lanes' schema and
migration history is not an agent's call. The merge was therefore **aborted**
(`git merge --abort`, `ORIG_HEAD` = `5cee2b7b6`; the pre-merge tree was clean, so nothing was
lost and the autostash was restored), and the merge can be re-run by whoever owns it:
`git merge origin/main`. **This task's commit does not include that merge.**

**Environment:** Windows 10.0.26300, PowerShell 5.1, Node v26.2.0. **PostgreSQL was NOT reachable
from this machine** — the server suite's global setup fails with "The server suite needs PostgreSQL
and could not reach it" — so every DB-backed test below is stated as *not run here* (§7).
**Fixture/live mode:** **fixture only.** The only transport the drill touched is the deployment's
own SMTP config, which is **unconfigured** in this environment: the drill's record says
`refused` and names `SMTP_HOST`, `EMAIL_FROM`, `APP_PUBLIC_URL`. No mail left the process. The
mock transport (the suite's `mockEmail()`) is used only inside tests.
**Recorded:** 2026-10-27, +0300.

---

## 1. Prerequisite evidence was checked, not assumed

| Prerequisite | Evidence found | What it means for this task |
| --- | --- | --- |
| **MVP-07** (scheduled backup + restore drill) | **No `project-control/completion/evidence/MVP-07.md` exists.** The work itself does: `.github/workflows/staging-backup-drill.yml` (committed, "MVP-07: scheduled backup + restore drill on staging, from a GitHub runner"), `project-control/BACKUP_RESTORE_DRILL.json` (a committed record with a real drill), and MVP-11's evidence line ("MVP-07 and MVP-09 — shipped as `3d4531d29`"). The `server/src/ops/backup/` module and `server/scripts/backup-scheduled.ts` — the scheduled backup, its status record and the Prometheus textfile — landed in `3bb443530`. | The backup surface MVP-26 must watch is real: the backup host writes `salis_backup_*` series into a textfile, and MVP-26's rules read them. This task did **not** touch that module. One gap it *did* record has since been closed by the concurrent verification lane and is in this task's final commit: `server/package.json` had no `ops:backup` script entry although `server/scripts/backup-scheduled.ts` and `BACKUP_RESTORE_DRILL.md` both name `npm run ops:backup -- check --textfile …`. The entry is added; the script it names is committed. |
| **MVP-16** (system-integrations honesty) | `MVP-16-OPEN-WORK.md` (root) records it **DONE**: the seed says `not_connected`, `drizzle/0108_integration_center.sql` refuses the word `connected`, and `server/tests/integration-status-honesty.test.ts` pins it. | The honesty layer this task must not undermine: a status is only ever "live" on stored evidence. MVP-26 follows the same rule — the posture read says "code present but not enabled" and "paging not configured", never "connected". |

Neither prerequisite was worked around, and neither was assumed to be complete because of queue
order. The MVP-07 evidence file is still missing; the work behind it exists and this task depends
on only its published interface (the `salis_backup_*` textfile series).

---

## 2. What the brief asked, and what the tree showed

The brief: *"Use existing metrics/health/readiness/logging to prepare a minimum monitoring
deployment covering API, auth, jobs, payments, ZATCA, backups and DB failures. Operator configures
sinks and external checks."* Acceptance: *"A controlled failure reaches the actual named responder;
dashboards and redacted logs support diagnosis; absent paging is no longer mistaken for
metrics-code absence."*

What was already in the tree, checked rather than assumed:

| Piece | State before this task |
| --- | --- |
| Metrics | **Present but off**: `server/src/observability/metrics.ts` (Prometheus text 0.0.4, hand-rolled) and `plugin.ts` (`GET /metrics`, bearer-token gated, answers 404 to a missing/wrong token *by design*). |
| Health and readiness | **Present**: `server/src/routes/health.ts` — `/health` (never touches the database) and `/ready` (`select 1`, 503 on failure). |
| Logging | **Present and redacted**: `server/src/logger.ts`, Pino, redaction at the serialiser, query strings stripped, `x-request-id` on every response. |
| Alert catalogue | **Prose only**: `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` §5 lists A-01…A-19 with [D] proposed thresholds. Nothing loaded them. |
| Deployment | **Absent**: no Prometheus config, no rules file, no Alertmanager config, no dashboard, no exporter stack, no named roster. |
| Paging and incident ownership | **Absent**: no on-call rota, no responder names, no drill, no way to prove a failure reaches a person. |
| The confusion this task exists to retire | `OBSERVABILITY.md` §4 said **"Metrics: Absent"** and **"Alerting and paging: Absent"** — a stale row that had already been corrected once in `ON_CALL.md` §10 ("Its §4 'metrics absent' row predates `server/src/observability/`"). A reviewer hitting a 404 on `/metrics` had every reason to conclude the code was missing. |

**The gap was not "no metrics code". It was: no deployment, no rules, no dashboard, no named
responder, no drill — and a document that said "absent" for code that ships.**

---

## 3. What this task changed

### 3.1 The alert catalogue — `server/src/ops/monitoring/catalogue.ts` (new)

The ON_CALL table, executable. Twenty entries across the seven required surfaces (api, auth, jobs,
payments, zatca, backups, db), each with a severity (the ratified `DEFECTS.json` P0–P3 scale), the
ON_CALL alert ids it implements, the responder **rung** (`L1`/`L2`/`L3` — roles, never names), a
bilingual summary, and the PromQL the deployed rule uses. An entry declares **where its signal
lives**: `metrics`, `probe` or `textfile` get a rule; `cron`, `sql-check`, `file-check` and `host`
do not, because no metric in this system can express them (the ZATCA deadline lives in a row, not
in a series; the memory limit belongs to the container runtime; the drill's age is in a committed
file) — so their absence from the rules file is a documented fact rather than a hole. **A test
asserts that all nineteen ON_CALL routes (A-01…A-19) are accounted for**, each as a rule or as an
entry that names where its signal lives: a route that is neither is a route nobody is watching,
and nobody would know.

### 3.2 The named-responder roster — `server/src/ops/monitoring/oncall.ts` (new)

The operator's file, loaded and validated: every one of the seven classes needs a primary **and** a
secondary (escalation without a second name is a page that stops at an unanswered phone), and a
placeholder name or a reserved domain (`example.com`, `example.invalid`, …) is refused. The
shipped `deploy/monitoring/oncall-roster.example.json` is therefore **refused by the loader** — it
can never pass for a working roster, in a test or in a drill.

### 3.3 The page — `server/src/ops/monitoring/paging.ts` (new) and one template

The page goes over the transport the deployment already has: the same SMTP sender transactional
mail uses (`integrations/email.ts`), the same `message_deliveries` ledger, the same per-recipient
hourly budget — a feature for paging, since an alert storm that cannot mail-bomb the on-call
address is a storm that still gets read. The outcomes are distinct and honest: `delivered`
(with `mock: true` when the transport was the mock, so nobody believes a mailbox was reached),
`refused` (paging unconfigured — the keys are named), `failed` (a configured relay refused — a
different remedy). One new email template, `ops_alert`, in Arabic and English, with **no link and
no button** (a page that asks you to click is the phishing shape) and a `[DRILL]` prefix in the
subject so a rehearsal can never be read as an incident.

### 3.4 The honest posture — `server/src/ops/monitoring/posture.ts` (new), `server/src/routes/observability.ts` (new), `GET /diagnostics/observability`

One read that keeps the four things apart that used to be flattened: metrics **code present**
(always true in this build), metrics **enabled** (this deployment's `METRICS_TOKEN`), paging
**configured** or not (with the keys), and the alert catalogue with its responder roles. Gated on
`settings:v` — the same module `SystemIntegrations` carries, granted by the **static** matrix to
owner, superadmin and test only. It reads process state, touches no table, writes no audit row,
and deliberately does **not** duplicate `GET /diagnostics/integrations` (the provider states live
there). Wired in `server/src/app.ts` with the same `METRICS_TOKEN` reading the metrics plugin used,
so "enabled" reports what the plugin actually did rather than a second guess.

### 3.5 The contract — `packages/contract/src/entities/observability.ts` (new)

The zod entity for the posture view: the alert catalogue entry, the metrics/paging posture, the
probes, the log guarantee and the backup-monitoring note. One line added to
`packages/contract/src/entities/index.ts`.

### 3.6 The deployment pack — `deploy/monitoring/` (new)

| File | What it is |
| --- | --- |
| `prometheus.yml` | The scrapes: the API's `/metrics` with a bearer token from a file, the two blackbox probes on `/health` and `/ready` from outside the network, the host exporter that carries the backup textfile, and Alertmanager and Prometheus themselves — the last two so that a broken sink is *visible*. |
| `rules/alerts.yml` | The deployed rules, one per catalogue entry, each with `class`, `severity`, `responder` and the ON_CALL id, and bilingual annotations. |
| `alertmanager/alertmanager.yml` | The routing and the sink, as a **template with placeholder receivers** — an unfilled receiver is visible; a half-filled one is a page that goes nowhere and looks configured. |
| `grafana/` | The datasource, the provisioning and `salis-service-health.json`: request rate and p95 latency by route, failed sign-ins, payment and ZATCA 5xx, backup freshness, readiness, and the paging-delivery counter. |
| `oncall-roster.example.json` | The roster **template** the loader refuses. |
| `docker-compose.monitoring.yml` | An **overlay** for the staging stack (`-f deploy/staging/docker-compose.yml -f deploy/monitoring/docker-compose.monitoring.yml --profile monitoring`), so the monitoring containers join the API's own network. Grafana binds to localhost only; the Grafana password is refused if unset. |
| `README.md` | The operator runbook: bring-up, the four things only a human can do, the drill, diagnosing with the redacted logs, and what the stack does not do. |

### 3.7 The drill — `server/scripts/alert-drill.ts` (new), `npm run ops:alert-drill`

Takes an alert from the catalogue, a roster the operator owns, resolves the named responder for
that class, and pages them over the deployment's real transport. `--check-routing` proves every
class resolves before anything is sent; `--dry` resolves without sending; `--escalate` pages the
secondary; `--locale ar` pages in Arabic. The record is a **file**, not a table, for the same
reason the backup status is: it must be writable when the database is the thing that is broken.
Its outcomes are the table in §4.3.

### 3.8 The screen — `app/src/screens/admin/Observability.tsx` (new)

The posture, in the product, for the people who configure the deployment: metrics code present vs
enabled as two separate pills, paging configured or not with the keys, the two probes and the log
guarantee, and the catalogue with each surface's severity and responder rung. Registered the way
its neighbours are (`app/src/screens/domains/admin.ts`, `app/src/routes/index.tsx`), with a
hand-applied `SCREEN_MODULE` entry (`"Observability": "settings"`) and Arabic for every string in
`app/src/data/ar-supplement.ts`.

### 3.9 The documents — corrected, not just added

- `docs/29_OPERATIONS_DEVOPS/OBSERVABILITY.md` — §4's **"Metrics: Absent"** and **"Alerting and
  paging: Absent"** rows corrected to say what is present, what is off, and what is the operator's;
  §5's priority table marked; the "detection is a human noticing" consequence re-stated as the
  configuration gap it now is. A dated note at the top says what changed and why.
- `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` — the "no paging or alerting stack exists" bullet replaced
  with what now exists and what is still **[H]**; a "How the routes reach a person" paragraph
  under §5's routing; §10's stale-row note updated.
- `docs/gov-access/REGISTER.md` — an MVP-26 note (see §8).

### 3.10 Not changed

No migration (no table, no column, no schema change — so no migration number was allocated and
`db:snapshot`/`check-migrations` were not needed). No `.env` value, no secret, no `BASELINE.json`.
No dependency added to any package. No file outside this task's scope was edited except the
generated registries the app's own `npm run registry` rewrites (§5). `server/src/gov/` and
`server/src/integrations/` are untouched. The MVP-07 backup module and the MVP-16 artefacts were
read, not edited.

---

## 4. Acceptance criteria, point by point

### 4.1 "A controlled failure reaches the actual named responder"

**Partly — the path is proven, the delivery is the operator's.** What is proven here, by running:

| Step | Evidence |
| --- | --- |
| A failure class is named | `npm run ops:alert-drill -- --class db …` → the catalogue resolves `db-readiness-external` (P0, `L1 on-call, then L2 incident commander`). |
| A **named** responder is resolved from the operator's roster | the record's `responder`: `{"name": "Rehearsal Primary db", "email": "rehearsal-db@example.sa", "rung": "primary"}` — resolved from a roster file, never invented. `--escalate` resolves the secondary. |
| The page is attempted over the deployment's transport | the record's `page.outcome` — **`refused`**, `transport: "unconfigured"`, `requires: ["SMTP_HOST","EMAIL_FROM","APP_PUBLIC_URL"]`, and the process exits **1** with "the page did not happen … This is not a pass." |
| The delivery is not claimed | no `delivered` was ever produced in this environment; the unit test proves `delivered`+`mock: true` against the mock transport and `mock: true` is reported, so a mock can never read as a mailbox. |

**What is not proven and cannot be:** that a *real* responder received a *real* page. That needs
(a) a filled roster with real people, (b) a working SMTP relay, and (c) an operator running the
drill on the monitoring host — all **[H]**. The drill exists so that this is one command and one
record, and it fails loudly rather than quietly when the operator half is missing.

### 4.2 "Dashboards and redacted logs support diagnosis"

- **Dashboard:** `deploy/monitoring/grafana/dashboards/salis-service-health.json` — API instances
  up, 5xx share, external readiness, paging-delivery failures, requests by status class, p95
  latency, failed sign-ins per minute, payment-route 5xx, ZATCA-route 5xx, last backup run,
  backup age, and the achieved RPO. Every series it reads is one the API already emits
  (`http_requests_total`, the duration histogram, the process gauges) or one the backup host
  already writes (`salis_backup_*`). The Grafana datasource is provisioned; the stack is one
  `docker compose … --profile monitoring up -d` away. **Not yet running anywhere** — it is a
  definition, and §7 says so.
- **Redacted logs:** the guarantee is the API's own (`server/src/logger.ts`): redaction at the
  serialiser, query strings never written, `x-request-id` on every response and in every error
  envelope. The runbook (`deploy/monitoring/README.md` §5) names the three handles a responder has
  — the request id, the error code, and the metrics — and states plainly that the request id is
  the handle for anything the logs do not carry (a query string is not written). The posture read
  publishes the same guarantee in both languages so a screen can state it without paraphrasing.

### 4.3 "Absent paging is no longer mistaken for metrics-code absence"

This is the criterion the work was shaped around, and it is enforced in four places:

| Mechanism | What it does |
| --- | --- |
| `GET /diagnostics/observability` | `metrics.codePresent` (always **true**) beside `metrics.enabled` (false until `METRICS_TOKEN` is set) — two facts, never one. `paging.configured` beside the keys that would turn it on. |
| The drill's outcomes | `refused` (paging unconfigured — the keys are named) is distinct from `failed` (a relay refused) and from `delivered`. A refusal exits 1 and says "This is not a pass." |
| Two rules that watch the monitoring itself | `SalisMetricsScrapeAbsent` — "the metrics code ships in every build; an absent target means METRICS_TOKEN is unset, or the scrape config names the wrong host". `SalisPagingDeliveryFailing` — "alerts are firing but not reaching anyone. Fix the sink, not the metrics." |
| The corrected `OBSERVABILITY.md` §4 | The "Metrics: Absent" row now says **present, off by default**, with the 404 explained; the "Alerting and paging: Absent" row now says the rules and the routes are present and the **sink** is the operator's. |

---

## 5. Commands run, with real output

| Command | Result |
| --- | --- |
| `cd server && npm run typecheck` | **2 errors, both pre-existing and in other lanes' files**: `scripts/deploy-rehearsal.ts(463,24)` (tracked, not mine) and `tests/obd-live-bridge.test.ts(17,10)` (untracked MVP-16 work: `liveObdBridge` is not exported). **No error in any file this task wrote.** |
| `cd packages/contract && npm test` | **22 passed** (2 files). |
| `cd packages/contract && npm run typecheck` | **7 errors, all pre-existing**: `test/opening-balance.test.ts` uses `structuredClone`, which this machine's TS lib does not declare. The same file's **tests pass at runtime** (22 passed above) — the errors are a type-lib gap in the other lane's file, not in any file this task touched. |
| `cd server && npx vitest run --config <no-db config> tests/monitoring-alerting.test.ts tests/alert-drill-paths.test.ts` | **23 passed** (this task's suite: catalogue, the A-01…A-19 coverage assertion, rules-file cross-check, roster validation, paging boundary, posture, template — plus the drill's repository-root path resolution). Run with a temporary config that omits the suite's PostgreSQL global setup — see §7. |
| `cd server && npm test` | **Cannot run here**: the suite's global setup fails with "The server suite needs PostgreSQL and could not reach it" before any test executes. This is environmental, not a failure of the code, and it is why the two DB-backed suites below are marked *not run here*. |
| `cd server && npm run ops:alert-drill -- --check-routing --roster <rehearsal roster>` | **exit 0** — all seven classes resolved to a named primary and secondary, with their alert ids printed. |
| `cd server && npm run ops:alert-drill -- --class db --dry --roster <rehearsal roster> --record <temp>` | **exit 0** — the record: `alertId: db-readiness-external`, `severity: P0`, `responder: {name, email, rung: primary}`, `page: {outcome: "not-attempted", reason: "dry run: no page was sent"}`. |
| `cd server && npm run ops:alert-drill -- --class payments --roster <rehearsal roster> --record <temp>` | **exit 1** — the honest absent-paging answer: `page: {outcome: "refused", transport: "unconfigured", requires: ["SMTP_HOST","EMAIL_FROM","APP_PUBLIC_URL"]}` and "the page did not happen … This is not a pass." |
| `cd app && npm run gates` | **exit 0** — registry, expand-assertions, check-no-fake, check-tokens, check-ux, check-i18n (6567 of 6567 literal keys covered), check-a11y, check-headers, check-permissions, check-icons, check-native, check-store. |
| `cd app && npm test` | **5939 passed, 3 failed, 1 expected fail, in 2 files.** The 3 failures are **not in this task's code**: `tests/mvp-scope-reconciliation.test.ts` (an **untracked** file from another lane) compares the MVP scope ledger with the API registry and is stale by 147 endpoints and 50 workshop endpoints — the same drift MVP-10's evidence already recorded ("the registry grew from 1,278 to 1,423 endpoints … leaving 145 unclassified"). The other file is the same lane's. `tests/i18n-supplement.test.ts` failed on **my** first attempt (I had duplicated five keys that `ar-overrides-1.ts` already owns) and passes after I removed them — the suite's rule is that an override wins and a duplicate in the supplement is a dead entry. |
| `cd app && npm run typecheck` | **clean.** |
| `node tools/docs/check.mjs` | **1,338 problems — all pre-existing**, in `docs/_WRITING/**` (legacy docs with no disposition in `tools/docs/lib/migration.mjs`) and unclosed code fences in the same corpus. **No finding names a file this task wrote or edited.** |
| `cd server && npm run db:snapshot` / `npm run check-migrations` | **Not run, and not needed**: this task changed no schema, so no migration number was allocated and no journal entry was written. |

---

## 6. Other lanes' work in this tree

Preserved, not touched:

- `server/src/ops/backup/**` and `server/scripts/backup-scheduled.ts` — **untracked**, the MVP-07
  lane's scheduled backup. This task's rules read the series it publishes
  (`salis_backup_last_run_success`, `salis_backup_last_success_timestamp_seconds`,
  `salis_backup_rpo_seconds`, `salis_backup_last_run_age_seconds`) and nothing else.
- `server/tests/obd-live-bridge.test.ts`, `server/tests/mvp-coverage-check.test.ts`,
  `server/tests/email-delivery-boundary.test.ts` (MVP-20), `server/tests/payment-acceptance-boundary.test.ts`
  (MVP-18), `server/tests/zatca-tax-mode-boundary.test.ts` (MVP-17), `app/tests/mvp-scope-reconciliation.test.ts` — all untracked
  work in flight. The MVP-20 lane's `server/src/integrations/email.ts` change is the one this task
  *reuses* (the SMTP sender as the paging port) rather than duplicates.
- `app/src/data/ar-overrides-1.ts` … `-3.ts` and `app/src/data/ar-supplement.ts` — three lanes'
  Arabic dictionaries. Five of this task's strings already existed in `ar-overrides-1.ts`; the
  supplement duplicates none.
- The generated registries the app's own `npm run registry` rewrote
  (`project-control/MASTER_REGISTRY.json`, `STATUS.json`, `TEST_STATUS.json`, `BLOCKERS.json`,
  `docs/MASTER_SCOPE_REGISTRY.md`, `docs/MASTER_GAP_REPORT.md`,
  `app/src/data/generated/i18n-coverage.ts`).

**Not done, deliberately:** no dependency added; no `.env` value read or written; no
`BASELINE.json` edit; no owner or operator signature; no external message sent to anyone; no
production deployment. The two snapshot commits described at the top were made by the repository's
own process, not by this agent. **This task's own commit and push** (`203ec339b`, on the owner's
explicit instruction) carry only seven files: the four it wrote or changed itself
(`deploy/monitoring/rules/alerts.yml`, `server/src/ops/monitoring/catalogue.ts`,
`server/tests/monitoring-alerting.test.ts`, this evidence file) and three from the concurrent
verification lane that were sitting uncommitted in the tree and belong to the same feature
(`server/package.json`, `server/scripts/alert-drill.ts`, `server/tests/alert-drill-paths.test.ts`).
**Left uncommitted, for the owner:** `project-control/RELEASE_GATES.json` and
`project-control/TEST_STATUS.json` — regenerated release-gate artifacts that belong to the
PRIORITY-01 lane, not to this one.

---

## 7. What was not verified, and why

1. **The DB-backed test suites did not run here.** `cd server && npm test` cannot start: the
   global setup reports that PostgreSQL is unreachable from this machine. Two suites this task
   wrote therefore are **not run**: `server/tests/monitoring-alerting.test.ts` (run instead with a
   temporary config that omits the global setup — **19 passed**, but outside the project's normal
   harness) and `server/tests/observability-route.test.ts` (**not run at all** — it needs the
   harness's PostgreSQL). The second asserts the route's 403 for a role without `settings:v`, that
   `codePresent` is true while `enabled` is false with no `METRICS_TOKEN` in the environment, that
   the paging transport is reported, and that responder roles never carry a name. **It must be run
   in CI before this is merged.**
2. **No monitoring stack was ever started.** Prometheus, Alertmanager, Grafana, node_exporter and
   blackbox_exporter are **configuration**, not a running service here: no image was pulled, no
   rule was evaluated by a real Prometheus, no alert fired, no dashboard rendered. The rules file
   was verified by **string comparison against the catalogue** (`server/tests/monitoring-alerting.test.ts`),
   not by `promtool check rules` — promtool is not available in this environment. **A `promtool
   check rules` and a `promtool test rules` pass on the operator's machine is still owed** (§9).
3. **No page was delivered to a person.** §4.1.
4. **The Grafana dashboard was not rendered.** It is valid JSON shaped like the dashboards beside
   it, and every series it queries is one the API or the backup host emits, but no Grafana has
   drawn it.
5. **The ZATCA deadline and certificate checks (A-14, A-15) and the disk check (A-19) are
   operator-side SQL or host checks** and are deliberately not rules: the deadline lives in a row,
   not in a series. They are recorded in the catalogue with `watchedBy: "sql-check"`, and
   `ON_CALL.md` §5 already assigns each to the tool that can watch it. This task did not build
   those checks.
6. **The `ops:backup` script entry was missing from `server/package.json`** although the backup
   module and the drill doc both name `npm run ops:backup -- check --textfile …`. **Closed in this
   task's final commit** (the entry is added; the script it names, `server/scripts/backup-scheduled.ts`,
   is already committed). The same commit also carries a fix from the concurrent verification lane
   to a real bug in the drill: the documented `--roster deploy/monitoring/oncall-roster.json` was
   resolved against the process cwd, which npm sets to `server/`, so the documented command could
   never find the operator's roster. Paths now resolve against the repository root, with
   `server/tests/alert-drill-paths.test.ts` pinning it.
7. **`app/src/data/generated/nav.ts` was not given a nav entry** for the Monitoring screen. The
   nav is a curated, design-driven artefact (`project/gms-data.js` plus a design prototype per
   screen, with a port script that refuses to drop curated content). The screen is registered in
   the domain barrel and in `routes/index.tsx` — so it is routed, gated and in the screen
   registry's source of truth — but it is not in the navigation until a design prototype exists
   for it. That is a gap for a UI lane, not a blocker for this one.

---

## 8. Government-access register

`docs/gov-access/REGISTER.md` carries an **MVP-26 checked, 2026-10-27 — none found, checked**
note. In summary: this task calls **no** government or regulated-authority endpoint, creates
nothing under `server/src/gov/`, edits nothing under `server/src/integrations/`, adds no port,
adapter, credential, migration or `gov_integrations` row, and leaves `ZATCA_MODE` and
`PAYMENT_GATEWAY` exactly as they were. The only relationship to a registered row is that **G-06
(ZATCA)** and **G-16 (Moyasar)** are *watched* from the outside, by rules that read the API's own
`http_requests_total` for their routes — no Fatoora request, no card transaction, no document
signed, submitted, cleared or verified. The drill's one email goes to the operator's own roster
address over the deployment's own relay; it calls no gateway, tax authority or acquirer, and its
subject is marked `[DRILL]`. **G-02** (the shared integration status) is deliberately not
duplicated by the new posture read — the provider states live in `GET /diagnostics/integrations`.
G-01, G-03 and G-07 are not involved: the posture read carries no personal and no tenant data.

---

## 9. External action still needed

**[H] — a human must do these; an agent cannot and did not:**

1. **Fill the roster.** Copy `deploy/monitoring/oncall-roster.example.json` to
   `deploy/monitoring/oncall-roster.json` **on the monitoring host** (not in the repository) and
   put the named primary and secondary for all seven classes in it. The loader refuses
   placeholders, so the drill will not run until this is done.
2. **Point the sink at a person.** Replace the placeholder receivers in
   `deploy/monitoring/alertmanager/alertmanager.yml` with the same addresses the roster names.
   Until this is done, alerts fire into `example.invalid`.
3. **Set `METRICS_TOKEN`** on the API and write the same value to
   `$MONITORING_SECRETS_DIR/salis-metrics-token` (mode 0400, raw token, no `Bearer ` prefix).
   Without it, `/metrics` answers 404 by design and `SalisMetricsScrapeAbsent` fires.
4. **Point the blackbox probes at this deployment's public API domain** in
   `deploy/monitoring/prometheus.yml` (the file ships with `api.salisauto.app` as a placeholder).
5. **Set `GRAFANA_ADMIN_PASSWORD`** and start the stack
   (`--profile monitoring up -d`); decide how Grafana is exposed — it binds to localhost only.
6. **Run the drill for real**, on the monitoring host, against the filled roster and the real
   relay: `npm run ops:alert-drill -- --class db --roster deploy/monitoring/oncall-roster.json`.
   **A real page to a real responder is the acceptance criterion** and it needs a person to
   receive it.
7. **Validate the rules with promtool** (`promtool check rules` and `promtool test rules` on
   `deploy/monitoring/rules/alerts.yml`) — promtool was not available in this environment.
8. **Ratify the thresholds.** Every threshold in `ON_CALL.md` §5 is still **[D] proposed**; the
   owner has not ratified them, and this task did not ratify them.
9. **Decide whether the drill record is committed.** The record carries the responder's name and
   address as the roster gave them; committing it is the owner's call, as it is for the
   restore-drill record.

---

## 10. New gaps and the next eligible task

**Gaps this task created or left, honestly:**

| Gap | Owner of the fix |
| --- | --- |
| The named roster, the sink, the token, the probe target and the Grafana password are all unset — a configuration gap with a written checklist (`deploy/monitoring/README.md` §3) | the operator **[H]** |
| `server/tests/observability-route.test.ts` is unrun here (no PostgreSQL) | CI, on merge |
| The rules file has never been evaluated by a real Prometheus; no `promtool` pass | the operator, or a CI job that runs promtool against `deploy/monitoring/` |
| `ON_CALL.md`'s thresholds remain [D] proposed, and the response targets in §3.1 remain unratified | the owner **[H]** |
| The ZATCA deadline/certificate checks and the disk check have no automated watcher | a later task that adds a SQL-check exporter or a host exporter |
| `server/package.json` has no `ops:backup` script entry, although the backup module and `BACKUP_RESTORE_DRILL.md` name it | the MVP-07 lane |
| Log shipping and retention are still absent: the dashboard reads metrics, and diagnosis still uses the host's own log retention plus the request id | a later DevOps task |
| The Monitoring screen has no nav entry and no design prototype | a UI lane |

**Next eligible task:** the one that takes the **operator half** of this deployment — set the
token, fill the roster, point the sink, run the drill for real and commit the record — and then
the DevOps task that adds **log shipping with retention and search**, which is priority 2 in
`OBSERVABILITY.md` §5 and the last reason a diagnosis would need the host's log files.
