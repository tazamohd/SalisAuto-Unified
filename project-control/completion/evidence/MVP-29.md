# MVP-29 — Evidence: current-release MVP go/no-go pack

**Outcome: NEEDS_HUMAN — the pack is assembled and every check in it really ran; the go/no-go decision itself, and four release gates that currently FAIL, are not an agent's to settle.** On the runbook's own vocabulary (§4.1) this release is **NO-GO as it stands**: 10 of 14 release gates PASS, 4 FAIL, and 8 of the 9 go/no-go criteria are NOT MET — most of them because only a human (owner, operator, counsel, tax adviser) can produce what they ask for. Nothing here was invented: no "verified" result, no provider success, no owner signature, and no claim that a test passed which did not run.

**Release SHA — the honest answer is two commits, because the tree was landed while this task ran:**

| What | SHA / fact |
|---|---|
| Branch | `mvp-06/staging-config` (single branch; no separate release branch exists) |
| Tip when this task started (2026-10-25) | `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4` with **363 modified + 66 untracked paths** carried by other lanes |
| Working tree **landed by the orchestrator** as commit `3bb443530` on **2026-10-27 02:06:13 +0300** ("chore(staging): land multi-session working-tree snapshot") — 402 files changed, +187,097/−37,899 vs `211a37cfe`; this is the commit that contains everything the 2026-10-25 measurements saw | `3bb4435306757beb693fe2b56691f30975f2968c` |
| Current release-candidate SHA | **`3bb443530675`** — the first commit on this branch that contains the multi-session work. Its post-landing re-verification is §4.2. The 2026-10-25 runs in §4.1 measured the same content as uncommitted changes on top of `211a37cfe`; they are attributed per run |
| Working tree now | 14 paths: registry artefacts this task's runners regenerated, three files an active lane is editing (`ar-supplement.ts`, `screens/admin/api.ts`, `screens/domains/admin.ts`), and untracked `app/src/screens/admin/Observability.tsx` |

**No SHA on this tree has been through CI:** DEF-091 (P2, open) — every GitHub Actions workflow dies with `startup_failure` (re-confirmed live 2026-10-25, manual dispatch run `40168706031`). Every check below is a local run.

**Environment:** Windows 10.0.26300, PowerShell 5.1, Node v24.20.0, npm 11.19.0, OneDrive-synced shared working tree. PostgreSQL 16 answered on `localhost:55432` on 2026-10-25 (RLS enforced: suite connected as `salis_app`, `rolsuper=false`, `rolbypassrls=false`); on 2026-10-27 it is **down** and Docker Desktop cannot start, so the suite could not be re-run after the landing (§4.3).
**Fixture/live mode:** **fixture only.** `server/.env` names no provider credential at all — no `PAYMENT_GATEWAY`, no `ZATCA_*`, no `MESSAGING_*`, no `EMAIL_*`, no storage keys (only `OBD_*`, whose transport enum refuses anything but `unconfigured`/`mock`). Every integration defaults to `unconfigured` and answers 503 `external_dependency_unavailable` naming the missing keys. No government, payment or messaging endpoint was called by this task or by any run it reports.
**Recorded:** 2026-10-25 (main measurements) and 2026-10-27 (post-landing re-verification), +0300.

---

## 1. What this task was, and what it did

The brief: assemble the current-release MVP go/no-go evidence — run all required current checks, refresh truthful certification artefacts, collate implementation / provider / operating / acceptance evidence, require critical included child gaps closed, resolve conditional providers by approved scope, and record the result in this file with the SHA, exact checks, unknowns and the owner decision. Master task reference **C054**; sibling full-project scope tasks **C002/C006/C007** and full-remainder parent completion are explicitly **not** automatic MVP blockers (§6 maps what is).

What this task did not do: it changed no production source file, no migration, no contract entity, no screen, no dependency, no `.env*` value, and no `BASELINE.json`. It ran the repository's own gates and runners (which regenerate their own artefacts — listed in §11) and wrote this file plus one register note.

**The "source review" the brief asks to recheck** is `project-control/SOURCE_RECONCILIATION.md` (2026-09-18) plus the per-task evidence files it now defers to. Its standing warnings were re-verified against the tree before anything was run: the registry system (not prose documents) is authoritative for current state; historical claims of "pass" without a dated run are treated as absent.

## 2. Prerequisite evidence was checked, not assumed

The brief's dependency set is MVP-04, 05, 08, 09, 10, 15, 17, 28. "Queue order" was never accepted as completion; each row records what is actually on the tree.

| Dependency | Evidence file | What is actually on the tree (re-checked 2026-10-25/27) | Verdict for this release |
|---|---|---|---|
| **MVP-04** | **none** | No `MVP-04.md`, no register note, no artefact trace anywhere in `project-control/` or `docs/` | **NOT VERIFIED — no evidence exists.** Whatever MVP-04 delivered, this pack cannot count it. Needs the orchestrator to supply the brief or accept the gap |
| **MVP-05** (CI restore) | `MVP-05.md` — needs_human | Deliverables landed (contract CI job, branch-protection doc, DEF-091 support package). **CI itself is still dead** (DEF-091): no automated gate has run on any commit since the outage began | **Critical child gap NOT closed:** there is no CI re-verification of anything in this pack |
| **MVP-08** (adversarial RLS isolation) | **none** | Its suite `server/tests/loop-tables-isolation.test.ts` is **now tracked and typechecks** (the MVP-09/MVP-10 blocker "untracked and does not typecheck" is fixed as of `3bb443530`). It executed inside the 2026-10-25 full-suite run, but its per-file result is inside the unnamed 29 failed / 44 skipped (§4.1); no per-file JSON survives and the DB is down today | **UNPROVEN at this SHA** — the RLS isolation claim has no attributable result. First thing to re-run when a database exists |
| **MVP-09** (money/stock/ownership FK integrity) | `MVP-09.md` — done | 30 composite tenant-scoped FKs (0137/0138), adversarial tests, dump/restore pass; `check-migrations` exit 0 at 139 migrations on 2026-10-25 and at **140** on 2026-10-27 | **Met for its own scope** (referential integrity); it explicitly did not close MVP-08 |
| **MVP-10** (journey endpoints and lifecycles) | `MVP-10.md` — needs_human (+ gate appendix) | Open items re-checked: **`job_cards.r_own` policy defect still unrepaired** (no migration after 0139 touches `job_cards`); scope ledger still red (now 1,278 vs **1,425** endpoints — the registry grew again during this task); its instrumented API run measured 80/89 journey endpoints reaching handlers | **Critical child gap NOT closed:** a real RLS defect (assignment scenario) plus the red ledger reconciliation |
| **MVP-15** (bilingual / a11y / device verification) | **none** (only a dated note in `docs/gov-access/REGISTER.md`) | The register note (2026-10-25) describes completed work and its plumbing exists (`app/scripts/journey-evidence.mjs`, tablet sweep at 441/441, axe 0), but there is **no evidence file to review** | **PARTIAL — work claimed, no reviewable pack** |
| **MVP-17** (ZATCA mode + readiness) | `MVP-17.md` — needs_human | Boundary pinned by tests (9/9); adviser opinion (P-15), owner's mode (P-16) and portal onboarding (P-17) all still outstanding; `ZATCA_MODE` stays `off` | **Open by design — human inputs missing** |
| **MVP-28** | **none** | No evidence file, no register note, no trace | **NOT VERIFIED — no evidence exists** (same treatment as MVP-04) |

Discovered on the way and mapped because they carry journey evidence: **MVP-11** (done — GP-MVP-01 walked live end to end, records read back from the API), **MVP-13** (done — GP-MVP-03 walked live, 97/97 scripted + 2 browser specs, stock/payables reconcile), **MVP-20** (needs_human — email sending domain prepared, P-20), **MVP-30** (needs_human — cutover pack prepared, unexecuted), **MVP-16** (open — OBD bridge work in flight; its committed test `tests/obd-live-bridge.test.ts` still fails the typecheck, §4.2).

## 3. The checks that ran, with real output

### 3.1 2026-10-25, at `211a37cfe` + the working tree that later landed

| # | Command (package) | Result |
|---|---|---|
| 1 | `node project-control/release-gates.mjs` (repo root) with `server/.env` loaded into the environment, `TEST_DATABASE=salis_auto_test_gates`, suite timeout 120 min | **exit 1 — 10 PASS / 4 FAIL / 0 UNCHECKABLE.** Wrote `project-control/RELEASE_GATES.json` (generatedAt 2026-10-25T15:24:44Z). Full suite inside it: **4,822 tests — 4,749 passed, 29 failed, 44 skipped, 7,079.5 s** under the non-superuser role (`rolsuper=false`, `rolbypassrls=false`). Detail per gate in §4.1 |
| 2 | `npm run golden` (app/) — first run, 17:38 | **exit 0 — 23/23 paths passing, 0 failing, 0 unwritten**, 306 tests over projects desktop+mobile, record attributable (`releaseSha 211a37cf…`, `releaseDirty: true`, lane/mode fixture) |
| 3 | `npm run gates` (app/) | **exit 0** — registry 441 capabilities / 441 rendering / 0 placeholder / 0 blockers; golden 23 passing; no-fake 0; tokens 0 forbidden; ux-ratchet all 0; i18n 6,552/6,552; a11y 0; headers/permissions/icons/native/store OK |
| 4 | `npm run typecheck` (app/) | **exit 0** |
| 5 | `npm run check-claims` (app/) | **exit 0 — 0 violations across 67 public files** |
| 6 | `npm test` (app/) — first attempt while two server suites and a Playwright build were contending | **exit 1 with no vitest summary** — the run was starved (failing files at 38–86 s each). Re-run standalone on 2026-10-27 (§4.2); the contended run is **not** evidence and is not counted |
| 7 | `npm run typecheck` (server/) | **exit 2** — 4 errors, all in then-untracked files of other lanes (`deploy-rehearsal.ts:463`, `monitoring-alerting.test.ts:31` and `:140`, `obd-live-bridge.test.ts:17`) |
| 8 | `npm run typecheck` (packages/contract/) | **exit 0** (then) |
| 9 | `npm test` (packages/contract/) | **exit 0 — 1 file, 11/11 passed** (then) |
| 10 | `npm run check-migrations` (server/) | **exit 0 — 139 migrations, journal and files in step, tip 0138_snapshot.json, generate reports no schema changes** (superseded same day, see §4.2 row 5) |
| 11 | `npm test` (server/, full standalone suite) | **exit 1, no vitest summary after ~17 min** — the run collapsed under contention with the gates run (files reporting mass skips, which this repo's own harness documentation calls the worst possible signal). **Not counted as pass.** The gates run in row 1 is the full-suite evidence |
| 12 | `node tools/docs/check.mjs` | **exit 1 — 1,338 pre-existing problems** (legacy `docs/_WRITING` classification/fence/link issues); 2,051 docs scanned, 5,281 links, **37/37 required documents present**; warnings: 172 of 1,425 endpoints without a matched test, 6 rule guards without a named test. None of the 1,338 name a file this task wrote |

### 3.2 2026-10-27, after the landing — re-verification at `3bb443530`

| # | Command | Result |
|---|---|---|
| 1 | `npm run golden` (app/) — re-run, 02:16 | **exit 0 — 23/23 passing, 0 failing, 0 unwritten**, record attributable to **`3bb443530675…`**. This run also repairs an incident: at 20:37 on 2026-10-25 another lane's aborted run (Playwright `webServer` timeout 180,000 ms — build/port contention) overwrote the passing record with `23 unwritten, errors:1`, and the next `npm run registry` computed from it a **HIGH blocker BLK-014 "23 golden paths have no journey"**. The re-run restores the measurement; `npm run registry` after it reports **0 blockers** |
| 2 | `npm run registry` (app/) | **exit 0 — 441 capabilities · 441 rendering · 0 placeholder · 0 blockers**; `project-control/BLOCKERS.json` open again 0 |
| 3 | `npm run gates` (app/) | **exit 0** (same totals as §3.1 row 3) |
| 4 | `npm run typecheck` (app/) | **exit 0** |
| 5 | `npm run check-migrations` (server/) | **exit 0 — 140 migrations, journal and files in step, tip 0139_snapshot.json** (`0139_opening_balance_single_entry.sql` landed overnight with its journal entry and snapshot; no unjournaled SQL present) |
| 6 | `npm run typecheck` (server/) | **exit 2 — 4 errors, now in committed files**: `scripts/deploy-rehearsal.ts(463,24)` TS2345; `tests/monitoring-alerting.test.ts(31,40)` TS6133; `tests/monitoring-alerting.test.ts(140,31)` TS2339; `tests/obd-live-bridge.test.ts(17,10)` TS2724 (`liveObdBridge` not exported — the MVP-16 orphan). **The landed snapshot does not typecheck** |
| 7 | `npm run typecheck` (packages/contract/) | **exit 2 — 4 errors**, all `TS2304: Cannot find name 'structuredClone'` in the newly committed `test/opening-balance.test.ts` (tsconfig lib predates `structuredClone`) |
| 8 | `npm test` (packages/contract/) | **exit 0 — 2 files, 22/22 passed** (the new opening-balance suite runs green; only its types are red) |
| 9 | `npm run check-claims` (app/) | **exit 0 — 0 violations across 67 public files** |
| 10 | `npm test` (server/) — standalone re-run after the landing | **REFUSED — exit 1 at global setup**: "The server suite needs PostgreSQL and could not reach it… tried: `postgres://postgres:***@localhost:55432/salis_auto`". Port 55432 has no listener and the Docker daemon cannot start, so the runner's self-provisioning path is also dead. **No server-suite result after the landing exists, and none is claimed** (§4.3) |

## 4. The certification artefacts, refreshed

### 4.1 The fourteen release blockers (`project-control/RELEASE_GATES.json`, run of 2026-10-25T15:24:44Z)

Prior committed record: 2026-10-13, "14 PASS, certifiable true" — **historical green, superseded**. Current, at this content:

| Gate | Status | Evidence (exact) |
|---|---|---|
| RB-01 No P0 defect open | **PASS** | No open item graded P0 (BLOCKERS 0 open; FINDINGS 0 unresolved; DEFECTS 5 open on its own P0–P3 scale) |
| RB-02 No P1 defect open | **PASS** | No open item graded P1 (same ledgers) |
| RB-03 No critical golden-path failure | **PASS** | Fresh attributable record: 23/23 paths passing over desktop+mobile at this SHA (§3.1 row 2; restored again post-landing §3.2 row 1) |
| RB-04 No cross-tenant access in the RBAC lab | **FAIL** | The suite ran (RLS enforced, non-superuser) but the RBAC persona lab reported its 4 mapped assertions **skipped** — the lab's harness did not complete inside that run. The file itself has no skip guard; the cause could not be attributed because the gates runner's per-test JSON is written to a temp directory it does not preserve. **This gate is the tenant-isolation claim, and it is currently unanswered** |
| RB-05 No unauthorized financial operation | **PASS** | Mapped assertions passed; whole run 4,749/4,822 |
| RB-06 No financial calculation corruption | **PASS** | Mapped assertions passed (integer-halala money paths, one-rounding, no double-billing) |
| RB-07 No inventory corruption | **PASS** | Mapped assertions passed |
| RB-08 No authentication bypass | **PASS** | Mapped assertions passed |
| RB-09 No critical security vulnerability | **FAIL** | `npm audit` in all three workspaces: **zod high, production, in app and server** (GHSA-mrhx-c7xc-m3w5, memory exhaustion on oversized constrained collections) — 2 blocking advisories under the gate's rule. Recorded as DEF-093 (P2) with an allowlist expiring 2027-01-25 in `tools/ci/`, but the release gate has its own rule and it fails. No SAST and no penetration test has run against this tree (P-07) |
| RB-10 No exposed secret | **FAIL** | Built-in prefix scan (gitleaks not installed), working tree only, 8,192 files: **2 findings in the docs lane's material** — `docs/_WRITING/02_full_topics/10_integrations.md:265 [stripe-live-key]`, `docs/_WRITING/03_wave1_expansion/New folder/01_cicd_pipeline.md:442 [private-key-block]` (locations only; prose false positives by prior triage pattern, but new files are not in the scanner's allowlist, and the gate does not assume it). Also: rotation of the three chat-exposed PATs is still not recorded as done (R-03 `mitigated`, not `closed`) |
| RB-11 No major data loss path | **FAIL** | The gate's own 7 mapped assertions passed (audit-log immutability, delete-grant gating, no destructive SQL), but the schema scan is not clean: **374 foreign keys, 6 with effective ON DELETE CASCADE** (`0111_auth_hardening.sql` user_login_devices; four `0114_business_registration.sql` application links; one more), where the recorded state at the 2026-10-13 run was 0 cascades and the project's convention (ADR / FIX-005) is restrict-with-explicit-cleanup |
| RB-12 Backup restore drill passed | **PASS** | Record 2026-10-05 (20 days old, inside the 30-day window): 221 tables, row counts equal, FORCE RLS, journal intact, 35.7 s — but the drilled source is **local** (`salis@localhost:5445/salis_drill_scale`), so the runbook's G-2 still does not hold (§5) |
| RB-13 No broken critical mobile workflow | **PASS** | All 6 phone-/kiosk-facing golden paths pass in the mobile project (390×844) |
| RB-14 Invoice and payment workflows intact | **PASS** | Mapped assertions passed over the invoice/payment suites |

**Verdict: not certifiable — 10/14, with RB-04 the one that matters most and RB-09/RB-10/RB-11 all owned by specific lanes** (security-dependency lane, docs lane, schema lane).

### 4.2 What the landing changed

Commit `3bb443530` (the orchestrator's working-tree landing) fixed several things this pack had been carrying as open: MVP-08's isolation suite is now tracked and typechecks; migration 0139 is journaled and snapshotted; the contract suite grew to 22 passing tests; the golden record and registry are consistent at 0 blockers. It also **committed the red typechecks** (§3.2 rows 6–7) — the first time these errors are in a commit rather than in someone's uncommitted lane. The MVP scope-ledger reconciliation is still red (§3.1/§4.2 app test) and now against 1,425 endpoints.

### 4.3 What could not be re-run after the landing, and why

**The server suite.** PostgreSQL 16 on `localhost:55432` is down (no listener) and Docker Desktop cannot start on this host, so `npm test` in `server/` refuses at global setup (by design — a mostly-skipped run would look like a pass) and the gates runner cannot self-provision. Until a database exists, the suite evidence for the landed commit is: **unknown**. The 2026-10-25 run (4,749/4,822) measured the same content before the landing and is the only full-suite measurement; the 29 failed / 44 skipped inside it were never attributed per file (the runner does not preserve its per-test JSON), so **they cannot be counted as pass, and they cannot be named from this tree today**. First action when a database exists: `npm test` in `server/` alone, then `node project-control/release-gates.mjs` at `3bb443530`.

## 5. The nine go/no-go criteria (runbook §4.1), with current evidence

MVP-30's pack read these on 2026-10-25 from then-stale artefacts. This is the refreshed read; the vocabulary is the runbook's — MET only when the artefact proves it for this release.

| # | Criterion | Current evidence | Verdict |
|---|---|---|---|
| **G-1** | Release gates 14/14 PASS at the release commit | **A fresh run now exists** (the thing MVP-30 recorded as missing): 2026-10-25T15:24Z at the pre-landing content, 10/4/0. The four FAILs (§4.1) are open. Post-landing suite evidence does not exist yet (§4.3) | **NOT MET** |
| **G-2** | RB-12 PASS with a production or production-restored source, ≤30 days | Drill 2026-10-05 (20 days), source **local**; OA-15 BLOCKED on OA-14 (no production host) | **NOT MET** |
| **G-3** | Certification report says certifiable; §7 owner decisions signed | `REQUIREMENTS_BASELINE.json` → `countersignature: "PENDING"`, `decision: "PENDING"`; no RC4 successor report with signed decisions | **NOT MET** |
| **G-4** | No open P0/P1 in DEFECTS.json | 5 open defects, worst P2 (DEF-091 CI dead, DEF-092 staging secrets, DEF-093 zod, DEF-012 performance, DEF-013 Arabic) | **MET** — the only one |
| **G-5** | Load test met target, or owner accepted shortfall in writing | `LOAD_TEST.json`: verdict **FAIL** (`/api/v1/invoices/summary`), commit `5d0534857`, 2026-10-05, thresholds **PROPOSED [D]** — the owner has not even set the SLOs; no waiver exists | **NOT MET** |
| **G-6** | Every §3.1 row closed or explicitly waived | Spot-checked in the owner-action ledger: OA-10 (CI runners) `OPEN`, OA-14 (production host) `OPEN`, OA-15 `BLOCKED on OA-14`; 0 of 23 P-items closed (MVP-30's count re-confirmed by sample) | **NOT MET** |
| **G-7** | T-2d rehearsal completed on the production stack | No rehearsal log exists; no production stack exists (OA-14) | **NOT MET** |
| **G-8** | Alert routes loaded; a test alert reached the on-call phone | No alerting stack; P-23 undecided | **NOT MET** |
| **G-9** | On-call rota and incident commander named | `ON_CALL.md`: "No rotation exists, and none is named here"; P-22 undecided | **NOT MET** |

## 6. The milestone map — what is and is not an MVP blocker here

The included MVP requirement set is the three frozen journeys and their 277 MVP-class screens (`MVP_JOURNEY_MANIFEST.json`, generated 2026-10-24, totals: 3 journeys, 33 steps, 51 journey screens, 226 supporting MVP screens; capability matrix: DONE 157 · NEEDS OWNERSHIP FIX 220 · MVP GAP 5 · POST-MVP 28 · EXTERNAL DEPENDENCY 7 · FUTURE 24; scope classes MVP 277 / FULL 136 / REFERENCE 28 of 441).

| Included MVP requirement | Evidence that exists | Verdict |
|---|---|---|
| **GP-MVP-01** Individual → garage (8 steps) | MVP-11: walked **live** end to end (real API, real PostgreSQL, real browser, records read back); fixture golden path passing | **Evidence met** (SMS non-delivery recorded honestly inside it; CI cannot re-prove it) |
| **GP-MVP-02** Full garage cycle (14 steps) | MVP-10 + appendix: API-level instrumented run, **80/89** journey endpoints reached handlers, 0 matched only by 401; fixture golden path passing. **No live end-to-end walk exists** | **PARTIAL — the only journey without a live walk** |
| **GP-MVP-03** Garage → supplier (11 steps) | MVP-13: walked **live**, 97/97 scripted + 2/2 browser, stock = movement ledger, payables net zero, supplier/approval boundaries held | **Evidence met** |
| Journey regression at this content | Golden paths 23/23 at both `211a37cfe`+tree and `3bb443530` (306 tests each, desktop+mobile, fixture lane, attributable) | **Met, fixture mode** |
| Tenant isolation (cross-cutting) | RB-04 FAIL this run (lab skipped); `loop-tables-isolation` result unattributed; `job_cards.r_own` defect open (MVP-10) | **NOT MET — the critical child gap** |
| Money integrity (cross-cutting) | MVP-09 done (FKs, adversarial tests); RB-05/06/07/14 PASS on 4,749-test run | **Met, at 2026-10-25 content; unproven at `3bb443530` until the suite re-runs** |
| Provider boundaries (cross-cutting) | §7 — every unconfigured provider refuses explicitly; boundary tests green | **Met for the unconfigured state** |
| Bilingual / a11y / devices | i18n 6,552/6,552; a11y 0; tablet 441/441; axe 0; golden mobile project green; DEF-013 (Arabic label quality) open P3 | **Met structurally; quality defect open** |
| Public claims honesty | `check-claims` 0 violations / 67 files (re-run at `3bb443530`) | **Met** |

**Explicitly not automatic MVP blockers** (per the brief): full-project scope tasks C002/C006/C007 and full-remainder parent completion. They are not tracked in this repository (searched `project-control/tracker/` and `docs/` — the IDs do not exist here; the masters live on the external task board). **Mixed master parent:** C054 (this task's master) is **OPEN** — its MVP children are the rows above, and the OPEN items are exactly: the two unverifiable dependency rows (MVP-04, MVP-28), the three children recorded needs_human (MVP-05 via DEF-091, MVP-17, MVP-18), MVP-08's unproven RLS evidence, MVP-10's open defect, and MVP-15's missing evidence pack. MVP-30 (master C055) is likewise OPEN: its pack is prepared and unexecuted, correctly.

## 7. Conditional providers, resolved against approved scope

The brief requires conditional providers to be resolved **by approved scope**. The owner has approved nothing (`MVP_SCOPE_AND_ACCEPTANCE.md` SA-MVP-SCOPE-001 is PROPOSED — PENDING OWNER APPROVAL; every provider row's "Owner decision" cell is PENDING). The resolution this pack can truthfully record:

| Provider | Approved scope? | State on this tree (verified) | What approval would require |
|---|---|---|---|
| **ZATCA Fatoora** (G-06, EXT-003) | **None** | `ZATCA_MODE` unset → default `off`; no ZATCA key in `server/.env`; an issued invoice is a Phase-1 document (QR, no clearance claim); every onboarding route and the drain answer 503; pinned by `tests/zatca-tax-mode-boundary.test.ts` | P-15 adviser sign-off, P-16 owner's mode, P-17 real portal OTP per organisation (MVP-17's pack) |
| **Card acquiring — Moyasar** (G-16, EXT-004) | **None** | `PAYMENT_GATEWAY` unset → refusing gateway; checkout/webhook/refund answer 503 naming the keys; no merchant credential; no app screen drives a payment; counter payments unaffected | P-18 onboarding + MVP-18's D1–D7; or owner approval of the counter-only alternative and its wording |
| **SMS/OTP — Unifonic** (EXT-005) | **None** | `MESSAGING_TRANSPORT` default `unconfigured` → `MessagingUnavailable`, message recorded unavailable, nothing sent; PRD's Twilio not implemented | P-19 sender-ID registration; scope doc §4 amendment decision |
| **Transactional email** | **None** | `EMAIL_TRANSPORT` default `unconfigured`; MVP-20's checklist/pre-flight built but unexecuted (needs_human) | P-20 SPF/DKIM/DMARC + delivery evidence |
| **Storage, VIN decode, WhatsApp, insurance authorities (Najm/Taqdeer/Moroor/Mojaz)** | **None** | No credentials, no adapters; G-09..G-12 blocked on GV-01 by design | Out of any Phase-1-only pilot until the owner says otherwise |
| **OBD bridge** (deployment-owned, not an authority) | **None** | Transport enum refuses anything but `unconfigured`/`mock`; MVP-16's live-bridge work is in flight and its committed test still fails the typecheck (§3.2 row 6) | MVP-16 §5.1 re-implementation |

**Conclusion:** the only release state that exists — and the only one that can be approved without new human inputs — is the **all-unconfigured pilot**: Phase-1 QR invoices with no clearance claim, counter payments only, no SMS/email delivery, explicit 503s everywhere else. That state is real, tested and honest, but it is a **product decision with customer-facing consequences** (what the product may say to a pilot workshop), and it is the owner's to approve — the decision record in §9 is blank on purpose.

## 8. Unknowns — things that cannot count as pass

1. **The server suite at `3bb443530` is unknown** (§4.3). The 29 failed / 44 skipped inside the 2026-10-25 run are unattributed — neither counted as pass nor named. Not re-runnable today: database down, Docker broken.
2. **RB-04's RBAC lab skip is unexplained.** The tenant-isolation gate currently has no answer. Re-run `npx vitest run tests/rbac-lab.test.ts` when a database exists.
3. **MVP-04 and MVP-28 have no evidence anywhere on this tree.** Either the orchestrator supplies what they were and what they produced, or they are recorded as not done.
4. **MVP-15 has no reviewable evidence file**, only a register note.
5. **GP-MVP-02 has no live end-to-end walk** (API-instrumented only).
6. **No load-test pass, no UAT, no pentest, no rehearsal, no alerting, no rota** (G-5..G-9) — none executable from this repository; all are P-items in §9.
7. **CI verifies nothing** (DEF-091) — every result in this pack is a local run that nothing will re-prove on the next commit.
8. **The golden-path record is fragile:** a passing record was overwritten within three hours by an aborted lane run (§3.2 row 1), briefly computing a false HIGH blocker into the shared ledger. The re-run restored it; the runner should probably refuse to overwrite a passing attributable record with an environmental failure — that is a suggestion for the registry lane, not a change made here.
9. **The zod high advisories are open** (DEF-093, allowlisted to 2027-01-25) and RB-09 fails on them; the migration off zod ^3.25 is scheduled but not done.
10. **Two committed typecheck errors sets** (server 4, contract 4, §3.2 rows 6–7) — each in a lane's fresh file (`deploy-rehearsal`, `monitoring-alerting`, `obd-live-bridge`, `opening-balance` test); the tree does not typecheck as committed.

## 9. Owner decision record (blank on purpose — no agent may sign)

Copy of the runbook's §4.3 record, to be filled at the go/no-go meeting:

```text
Go/no-go — SALIS AUTO current-release MVP
Date/time (AST):            ____-__-__ __:__
Commit to deploy:           3bb4435306757beb693fe2b56691f30975f2968c (mvp-06/staging-config)
Release gates run:          2026-10-25T15:24:44Z at pre-landing content — 10 PASS / 4 FAIL / 0 UNCHECKABLE
                            (server suite at this exact commit: NOT RUN — §4.3)
Open P0 / P1:               0 / 0      (DEFECTS.json; five P2/P3 open)
Waivers (criterion, who, why): ________   ← required for G-1 (RB-04/09/10/11), G-2, G-5, G-6
Pilot provider scope:       all-unconfigured (approve) | fund provider onboarding (name: __________)
ZATCA mode at T-0:          off | production        (P-16; P-15 adviser opinion required for ≠ off)
Payment scope at T-0:       counter-only (approve Route B + wording) | online (P-18) — D1–D7 in payment-acceptance.md
Load-test shortfall:        accept in writing | block     (G-5)
Decision:                   GO | GO WITH WAIVERS | NO-GO
Decided by:                 ________ (repository owner)
```

Separately required, all human: P-01–P-23 of the runbook §3.1 (host/region, domain, CI runners, branch protection, real-environment drill, baseline countersignature, pentest, UAT, sub-processors, DPA, legal entity/DPO, contact channels, privacy wording, counsel, ZATCA adviser + mode + portal OTP, merchant onboarding, SMS registration, email authentication, public-lead org, cutover rota, alerting).

## 10. Government and third-party access

**This task called nothing external and touched no file under `server/src/gov/`, no port, no adapter, no credential and no `gov_integrations` row.** The register (`docs/gov-access/REGISTER.md`) was read in full before work began and re-read before this note was appended (it grew from 473 to 511+ lines during the task as other lanes recorded MVP-19/20/30 and a follow-up); a dated **MVP-29 checked** note is appended recording: no new dependency found; G-02 (integration status surface), G-06 (ZATCA) and G-16 (Moyasar) re-verified in their unconfigured states as launch states, not passes; neighbours checked and left alone (G-01, G-03, G-07, G-15). One line is recorded for the negative result too, per the rules: searched `server/src/gov/`, `server/src/integrations/`, `server/.env` key names, `docs/gov-access/` and the three journeys — none found beyond the registered rows.

## 11. Files changed by this task

- `project-control/completion/evidence/MVP-29.md` — **new**, this pack
- `docs/gov-access/REGISTER.md` — one appended dated note (§10)
- Regenerated **by their own runners**, not hand-edited: `project-control/RELEASE_GATES.json` (release-gates.mjs), `project-control/GOLDEN_PATHS.json` (golden runner, twice), and the registry artefacts `npm run gates`/`npm run registry` rewrite (`BLOCKERS.json`, `MASTER_REGISTRY.json`, `API_REGISTRY.json`, `STATUS.json`, `TEST_STATUS.json`, `app/src/data/generated/*`, etc.)
- Scratch, untracked: `.work/mvp29-*.log`, `.work/mvp29-gates-run.ps1`, `server/.dbprobe*.mjs` (removed after use)

No production source file, migration, contract entity, screen, dependency, `.env*` value or `BASELINE.json` was touched. No commit was made by this task.

## 12. External action still needed, and next eligible task

1. **The owner answers the decision record in §9.** Until then no statement that the MVP is go is true.
2. **Bring up a PostgreSQL** for the suite (`localhost:55432` or any DSN in `server/.env`), then run, in order: `npm test` (server/, alone), `node project-control/release-gates.mjs` at `3bb443530`, and attribute RB-04's lab skip. This is the single highest-value verification open.
3. **Restore CI** (DEF-091, OA-10 — the GitHub Support ticket is prepared) so any of this is re-provable per commit.
4. **Route the four committed typecheck errors** to their lanes: `deploy-rehearsal.ts`, `monitoring-alerting.test.ts`, `obd-live-bridge.test.ts` (MVP-16), `opening-balance.test.ts` (tsconfig lib).
5. **Fix or schedule:** `job_cards.r_own` (MVP-10), the scope-ledger reconciliation (regenerate the 1,278-entry ledger against today's 1,425-endpoint registry), the schema cascade policy (RB-11), the two doc secret-scan findings (RB-10), the zod migration (DEF-093/RB-09).
6. **Produce the missing dependency evidence:** MVP-04, MVP-08 (suite result at a real DB), MVP-15 (evidence file), MVP-28 — or accept their absence explicitly in the master's row.
7. **Walk GP-MVP-02 live** the way MVP-11 and MVP-13 did, to complete the journey evidence set.

**Next eligible task:** the server-suite + release-gates re-run at `3bb443530` once a database exists (item 2) — it either converts four current FAILs into named, owned defects or green-lights the gate table; and it is the prerequisite for every G-1 statement in MVP-30's cutover pack.

## 13. Acceptance criteria, point by point

| Criterion | Verdict |
|---|---|
| Reviewable go/no-go pack names SHA, exact checks, unknowns and owner decision | **Met** — §header, §3, §8, §9; every number is a real run with date and command |
| Historical green, deferred work and unexecuted tests cannot count as pass | **Enforced** — the 2026-10-13 "14/14 certifiable" record is superseded by a fresh 10/4/0; the 2026-10-23 EXECUTION_STATUS reconciliation is superseded; the contended app-test and server-test runs are explicitly not counted; MVP-04/08/15/28 are recorded as unproven, not assumed; unexecuted items (live runs, UAT, pentest, drill-on-production, load test) are listed as not run |
| All required current checks run and truthful artefacts refreshed | **Met within what the environment allowed** — release gates, golden paths, app gates/typecheck/tests/claims, server typecheck/check-migrations, contract checks, docs check; the server suite re-run at the landed commit is blocked by the dead database and is reported as exactly that (§4.3), not skipped silently |
| Critical included child gaps closed before pass | **They are not closed** — recorded open with owners (§2, §6); therefore the pack's own verdict is NO-GO/needs_human rather than a pass |
| Conditional providers resolved by approved scope | **Resolved honestly** — no approved scope exists; the all-unconfigured state is verified and is the only approvable one until the owner decides (§7) |
| Outcome, SHA, environment, mode, files, commands, evidence, external actions, gaps, next task recorded here | **Met** — this file |
| Government-access register updated | **Met** — dated note appended; nothing else in the register changed |
| No real government/payment endpoint called; no invented evidence; no owner signature | **Met** — fixture-only; every provider state on this tree refuses explicitly; §9 blank |
