# MVP-30 — Evidence: perform authorized cutover and complete hyper-care

**Outcome: NEEDS_HUMAN.** The concrete cutover and hyper-care paperwork now exists, is grounded in the
artefacts read on the tree, and is ready for an operator. Everything the acceptance criteria name beyond
that is outside an agent's authority: the owner's release authorization, the authorised operator's
execution on a production environment, the production evidence itself, and the owner's hyper-care exit
signature. None of those was invented. No production environment exists on this tree, nothing was
deployed or migrated, no government or payment endpoint was called, and no "verified", "live" or "exit"
result was manufactured.

**Release SHA when prepared: `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4`**, branch `mvp-06/staging-config`. The working
tree carried other lanes' work — 439 paths when this file was written (367 tracked modifications, 72
untracked), and the count moved during the task (426 → 439). **Re-read on 2026-10-27:** the orchestrator
has since landed the tree (`5cee2b7b6`, then `19204a868`), MVP-29's evidence file now exists, and a
local release-gates run at that tree was produced (§5). **No SHA here is declared a release candidate**:
choosing and freezing one remains the first item in the pack's §8 and is not an agent's decision.
**Environment:** Windows 10.0.26300, PowerShell 5.1, Node v24.20.0, Arab Standard Time. PostgreSQL 16 was
reachable on 2026-10-25 evening (the server suite was executing when it was killed) and **not** reachable
on 2026-10-26 morning at the suite's configured `localhost:55432`. **On 2026-10-27 a throwaway PostgreSQL
16 cluster created for this verification answered on `127.0.0.1:55432`** — superuser `postgres` for the
migrations, non-superuser `salis_app` for the API — which is what allowed the suite and gate run in §5;
it is not the project's staging database and it was stopped after the run.
**Fixture/live mode:** **fixture only.** No production instance exists; the deployed app is a fixture
build (`GO_LIVE_RUNBOOK.md` §1). No external endpoint of any kind was contacted by this task.
**Recorded:** prepared 2026-10-25, checks concluded 2026-10-26, +0300.

---

## 1. Prerequisite evidence was checked, not assumed

| Dependency | What the queue claims | What is actually on the tree | Consequence for this task |
|---|---|---|---|
| **MVP-29** | prerequisite | **The file now exists**: `project-control/completion/evidence/MVP-29.md` was written on 2026-10-27 (it did not exist when this pack was prepared on 2026-10-25, and the search recorded in the original row was correct at that time). It now records the fourteen gates, the nine criteria and the unknowns against this tree. | The dependency is **available but still not signed**: its go/no-go record is blank on purpose, four release gates fail and the nine criteria are mostly NOT MET. MVP-30 therefore still assumes nothing from it and keeps the pack's own snapshot (§2), refreshed in §2.4. |
| **MVP-18** (payments) | earlier lane | Its evidence records NEEDS_HUMAN: no merchant credential, no authorised-operator run, the counter-only alternative tested but not owner-approved. Re-verified this task: nothing changed. | Cutover smoke check **S-07** (issue and reverse a SAR 1.00 invoice) and any card-payment step cannot be passed today; the pack forbids recording them as passed. |
| **MVP-17** (ZATCA) | earlier lane | Its evidence records NEEDS_HUMAN: no adviser opinion, no recorded mode, no organisation onboarded. | Smoke check **S-09** can only be executed in the `off` mode, and the pack records that as a launch state, not a pass. |

## 2. What the brief asked, and what the tree showed

| Work item | Found | Done here |
|---|---|---|
| 1. "Prepare the concrete production cutover and verification checklist" | The procedure already exists and is strong: `GO_LIVE_RUNBOOK.md` (prerequisites P-01…P-23, go/no-go G-1…G-9, T-minus timeline, steps, smoke checks S-01…S-14, rollback, comms, hyper-care §11). What did **not** exist: a readiness snapshot binding those criteria to today's artefacts, a record an operator fills while executing, the evidence definition for the brief's four acceptance proofs, and the blank authorization/incident/exit records. | **Written:** `docs/30_RELEASE_CERTIFICATION/CUTOVER_EXECUTION_PACK.md` — the go/no-go snapshot (§2), the drift found while preparing (§3), the execution record forms (§4), the four acceptance proofs (§5), the owner release authorization record, blank (§6), the hyper-care pack with daily note, incident record and exit record, all blank (§7), external actions (§8), open questions (§9). |
| 2. "Obtain actual owner release authorization, then authorized operators execute it" | No authorization exists anywhere on the tree (`REQUIREMENTS_BASELINE.json` countersignature `PENDING`, with its own note: "An agent must not fabricate the owner's countersignature"). An agent cannot obtain it. | The authorization record is prepared with every field the owner must fill (pack §6), and this file states plainly that it is unsigned. |
| 3. "Observe agreed hyper-care and record incidents and exit decision" | `ON_CALL.md` defines severities, targets and playbooks but names no people; `GO_LIVE_RUNBOOK.md` §11 defines the week but ships no forms. | Forms written: daily note (§7.2), incident record linked to the DEF ledger (§7.3), exit criteria table (§7.4), exit record (§7.5) — blank. |
| 4. "Update the government-access register where required" | Checked | Dated **MVP-30 checked, 2026-10-25** note added to `docs/gov-access/REGISTER.md`: none found, neighbours named. |

## 3. What this task changed

### 3.1 `docs/30_RELEASE_CERTIFICATION/CUTOVER_EXECUTION_PACK.md` (new)

The MVP-30 artefact. Non-duplicative by design: the runbook keeps the commands; the pack adds the state,
the records and the evidence definitions. Its §2 read every go/no-go input on 2026-10-25 and found:

- **G-1 NOT MET** — `RELEASE_GATES.json` is the 2026-10-13 run (79 migration files; RB-12 evidence "8
  days ago") while `npm run check-migrations` reports **139 migrations, tip 0138** (exit 0). The
  generated `RELEASE_GATES.md` prints "Sources as of 2026-10-25" without a fresh run behind it. CI
  cannot produce one: **DEF-091**.
- **G-2 NOT MET** — the drill (`passed: true`, 2026-10-05, 221 tables, RLS forced and enforced, journal
  79/79/79, 35.7 s on 1.72 GB / 2.99 M rows) ran against `salis@localhost:5445/salis_drill_scale`, not
  production; 20 days old.
- **G-3 NOT MET** — countersignature and decision `PENDING`.
- **G-4 MET** — no open P0/P1 (P3: DEF-012, DEF-013; P2: DEF-091, DEF-092, DEF-093).
- **G-5 NOT MET** — `LOAD_TEST.json` `verdict: FAIL` at `5d0534857` (2026-10-05), thresholds still
  `PROPOSED [D]`; DEF-012 records login p95 502.5/519.1 ms against the proposed 500 ms twice; no waiver.
- **G-6 NOT MET** — 0 of the runbook §3.1 rows closed; OA-10, OA-11, OA-14, OA-21, OA-22, OA-30 `OPEN`,
  OA-15 `BLOCKED` on OA-14.
- **G-7, G-8, G-9 NOT MET** — no rehearsal log; no alerting stack and no test alert (`OBSERVABILITY.md`
  §4: "Most of the trigger conditions in the existing runbooks cannot currently fire"); no rota
  (`ON_CALL.md` header: "No rotation exists, and none is named here").
- **E-01 NOT DONE** — `app/security-headers.mjs:77` and `vercel.json` still emit `connect-src 'self'`.
- **E-02 NOT DONE** — no build sets `VITE_API_URL`; `app/.env.example` keeps it commented.
- **E-03 NOT DONE** — server typecheck exit 2 (three errors, all in other lanes' files, §5 below).
- **E-04 NOT DONE** — no release SHA to run gates against.
- **E-05 NOT DONE** — nothing schedules backups; the untracked `server/src/ops/backup/` subsystem is
  unwired, untested, and its `policy.ts` cites `docs/29_OPERATIONS_DEVOPS/BACKUP_SCHEDULE.md`, **which
  does not exist**.

§3 of the pack records five drift findings (stale gates record; the generated L-02/PR-04 prose
contradiction; the runbook's "64 forward-only migrations" sentence; CI dead with branch protection
unavailable on the plan (DEF-091); staging unreachable for a rehearsal (DEF-092)).

### 3.2 `docs/gov-access/REGISTER.md`

Dated note **MVP-30 checked, 2026-10-25 — none found, checked**: no government or regulated dependency
added or touched, no port, adapter, credential, migration or `gov_integrations` row, nothing called. The
two rows the cutover *reads* (G-06 ZATCA, G-16 Moyasar) are recorded as unconfigured launch states, with
S-07 explicitly requiring owner authorization before it may run in production. Neighbours checked: G-02,
G-07, G-05/G-08, G-01, G-03.

### 3.3 `project-control/completion/evidence/MVP-30.md` (this file)

### 3.4 Not changed

No production source file, no route, no schema, no migration (no number allocated — the tip is 0138 and
`check-migrations` confirms the tree is in step), no contract entity, no app screen, no dependency, no
`.env*` value, no `BASELINE.json`. The pack was indexed automatically by the docs generator
(`docs/30_RELEASE_CERTIFICATION/README.md` lists it); no index file was hand-edited.

## 4. Acceptance criteria, point by point

| Criterion | Verdict | Evidence |
|---|---|---|
| A concrete production cutover and verification checklist is prepared | **MET** | `CUTOVER_EXECUTION_PACK.md` §2 (snapshot), §4 (execution record + smoke table), §5 (the four proofs), §7 (hyper-care forms). |
| Actual owner release authorization obtained | **NOT MET — needs_human** | Pack §6 is blank; nothing on the tree authorizes a release; an agent must not sign. |
| Authorized operators execute the cutover | **NOT MET** | No production environment exists (host is OA-14, `OPEN`); nothing was executed, migrated or smoke-tested. |
| Hyper-care observed; incidents and exit decision recorded | **NOT MET** | Forms are blank by design (§7); no hyper-care period has started. |
| Production evidence proves real API/data mode, supported journeys, alerts and backup ownership | **NOT MET, per proof** | Real mode: deployed bundle is fixture-mode; `connect-src 'self'`; no live run of `app/e2e/live/*` in production. Journeys: 23/23 fixture-mode golden paths (2026-10-07) and the manifest explicitly disclaims end-to-end runs; the three MVP journeys (GP-MVP-01 8 steps, GP-MVP-02 14, GP-MVP-03 11) have no production run. Alerts: metrics exist behind `METRICS_TOKEN`; no stack, no rules, no test alert, no rota. Backup ownership: drill is local, 20 days old, 79-entry journal; no schedule, no off-host copy in service, no named owner. Pack §5 records each with "would count / what exists / verdict". |
| "Creating this plan does not authorize deployment" | **MET** | Stated in the pack header; nothing was deployed, and no repository artefact was changed in a way that could deploy (no workflow, no env, no host file touched). |
| Outcome recorded in `project-control/completion/evidence/MVP-30.md` | **MET** | This file. |

## 5. Commands run, with real output

| Package | Command | Result |
|---|---|---|
| server | `npm run check-migrations` | **exit 0 — "check-migrations OK — 139 migrations, journal and files in step, tip snapshot 0138_snapshot.json present, generate reports no schema changes"** (2026-10-25) |
| server | `npm run typecheck` | **exit 2 — three errors, none from this task:** `src/ops/backup/offhost.ts(303,11)` TS2322 and `(322,14)` TS2352 (another lane's untracked in-flight file), `tests/obd-live-bridge.test.ts(17,10)` TS2724 (orphaned untracked test; already recorded by MVP-02, MVP-10, MVP-17) |
| server | `npm test` (full suite), 2026-10-25 16:14 | **Did not complete.** The suite started (PostgreSQL reachable; the log shows suites executing, e.g. the rules suite) and was terminated by the environment after ~10 minutes with no vitest summary (8 KB log ending mid-list). The same pattern is recorded by `MVP-10.md` §7.1 and `MVP-17.md` §5 on this host. **No result is claimed.** |
| server | `npm test` (full suite), 2026-10-26 13:14 re-run | **Refused to start — exit 1 in under a minute.** The suite's own guard: "**The server suite needs PostgreSQL and could not reach it**: tried `postgresql://postgres:***@localhost:55432/salis_auto` — start it with `pg_ctlcluster 16 main start`. Refusing to run without a database these suites report skips, not failures, and a mostly-skipped run looks far too much like a passing one" (`server/tests/global-setup.ts`). Verified independently: port 55432 closed today (5432 open, but the suite's configured URL is 55432 and `.env*` must not be touched). **Nothing ran.** |
| packages/contract | `npm run typecheck` | **exit 0** |
| packages/contract | `npm test` | **exit 0 — 1 file, 11/11 passed** |
| app | `npm run gates` → `npm run typecheck` → `npm test` (one chain, 2026-10-25 16:09→16:24) | gates **exit 0** (it also regenerated registry artefacts — a gates side-effect, not a hand edit); typecheck **exit 0**; test **exit 1** — the runner's summary line was not recoverable from the log (mixed-encoding redirect; tail truncated), so totals are not quoted; the failing files are: `tests/mvp-scope-reconciliation.test.ts` (2 of 13 failed — the pre-existing scope-ledger mismatch, already recorded by `MVP-10.md` §5.3, `MVP-17.md` §5, `MVP-18.md` §5) and `tests/port-design-guards.test.ts` (1 of 5 failed after 36.7 s). Re-run of `port-design-guards.test.ts` alone on 2026-10-26: **5/5 passed in 6.19 s** — a load flake; the machine was running at least three other lanes' suites concurrently. **No app file from this task is implicated.** |
| repo | `rg "MVP-29|MVP-30"`, `rg "C055"`, `rg "cutover|hypercare|hyper-care|go-live"` | MVP-29/C055: **no matches** anywhere in the tree; the cutover search returns the runbook, the certification reports and the other lanes' evidence files — the basis for §1 above |
| repo | `Test-NetConnection localhost -Port 55432` | **False** on 2026-10-26 (True for the suite yesterday) |

## 6. Other lanes' work in this tree

The tree is actively shared: 439 dirty paths at writing, and `git status` counts moved while this task
ran. Notable and **not touched by this task**: the untracked backup subsystem `server/src/ops/backup/`
(six modules, no npm script, no tests, citing a `BACKUP_SCHEDULE.md` that does not exist — flagged in
pack §2.2 E-05 and Q8, and in the register note), the docs lane's date bumps on the generated release
pages, the orphaned `server/tests/obd-live-bridge.test.ts`, and `deploy/email/` (MVP-20's lane). Every
number quoted in the pack was read from the artefact named next to it, on the date stated.

## 7. What was not verified, and why

1. **No production environment exists, so nothing in the runbook was executed** — not one migration, not
   one smoke check. The pack's §4 tables are forms, and every row in them is blank by intent.
2. **No owner release authorization exists** and none was requested or drafted on the owner's behalf;
   the record is blank (pack §6).
3. **No real government or payment endpoint was called** in any environment; nothing is configured that
   could call one (G-06 `off`, G-16 unconfigured), and the fixture/live honesty of those states was
   pinned by earlier lanes' tests (MVP-17, MVP-18), not re-tested here.
4. **The server full suite has no result** on this host: terminated once mid-run (2026-10-25), refused
   once for an unreachable database (2026-10-26). The local gates that DEF-091 leaves as the only
   automated check therefore remain partially unverifiable here; the release-gates run at the release
   SHA (E-04) is the moment that matters, and it does not exist yet.
5. **The app suite totals are not quoted** because the runner's summary line was lost; the two failing
   files are quoted instead, and the one non-legacy failure is proven green standalone.
6. **The gates record quoted in the pack (G-1) is stale** — deliberately reported as found, not
   regenerated: `node project-control/release-gates.mjs` runs the server suite and could not complete on
   this host (§5), and running it against a dirty, non-release tree would produce a number nobody should
   trust.

## 8. Government-access register

Updated: the dated **MVP-30 checked, 2026-10-25** note in `docs/gov-access/REGISTER.md` — none found,
checked, with the neighbours named (G-02, G-06, G-07, G-16, G-05/G-08, G-01, G-03). No port, adapter,
credential, migration or `server/src/gov/` file was added or changed; nothing external was contacted.

## 9. External action still needed

1. **Choose and freeze the release SHA** (pack §8 item 1) — merge or set aside the ~439 uncommitted
   paths; only then can G-1 (fresh local gates run) and G-2 (real-environment drill) be produced.
2. **OA-14: choose the production host and region** and provision PostgreSQL 16 — nothing else in the
   runbook can run without it (OA-15 stays `BLOCKED`).
3. **Decide what protects `main` while CI is down** (DEF-091 / P-04) and **file the GitHub Support
   ticket** (package ready: `docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md`).
4. **Re-set the staging database secrets** (DEF-092) if staging is to host the T-2d rehearsal.
5. **Decide the load-test question**: ratify or change the PROPOSED thresholds and accept or reject the
   DEF-012 login remainder in writing (G-5).
6. **Choose the alerting stack, notification target and uptime check** (P-23), name the **rota, incident
   commander and backup owner** (P-22), and prove one test alert (G-8/G-9).
7. **Countersign the requirements baseline** (P-06 / PR-15), run the **pentest and UAT** (P-07, P-08),
   and complete the provider and counsel items (P-16…P-20, P-14, P-15) that the go/no-go meeting reads.
8. **Finish the backup lane** (script, test, `BACKUP_SCHEDULE.md`) so E-05 and exit criterion 5 have
   something to verify.

**Next eligible task:** once a release SHA exists, the only engineering between this pack and a
deployable live build is **E-01/E-02** (API origin into `connect-src` via `app/security-headers.mjs` +
`npm run gen:headers`, and `VITE_API_URL` as a production build variable on a release branch — never a
direct push to `main`, which deploys). After a host exists under OA-14, the T-2d rehearsal (runbook §5)
becomes executable and produces G-7; the drill against it produces G-2.

## 10. Master task reference

C055. This file was written by an agent; the owner decisions it awaits are listed in pack §6 and §8 and
were deliberately left unsigned.
