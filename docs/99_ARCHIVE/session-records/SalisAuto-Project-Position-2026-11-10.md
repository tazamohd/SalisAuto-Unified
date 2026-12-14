# SalisAuto — where we are, and what remains (2026-11-10)

This is a position statement, not another audit. It answers three questions from the code itself: **what the product is**, **how far it actually is**, and **what is left** — separating what is built from what is proven, and both from what is merely written down.

**Source of truth:** the integration branch `fix/local-integration` (`main` @ `1480111a` + the 18 local commits, merge left uncommitted in `C:\Users\Salisco\SalisAuto-Fix-Integration`). The dirty checkout is treated as a separate, disposable artifact.

---

## 1. What the product is

A multi-tenant SaaS for vehicle workshops, in Saudi Arabia, with three MVP journeys and a large surrounding product:

| Capability | Screens | Endpoints | What it does in the code |
|---|---:|---:|---|
| CAP-WORKSHOP | 44 | 281 | Check-in → inspection → estimate → repair → QC → delivery, job cards, bays, tools, timers |
| CAP-PLATFORM | 54 | 247 | Org settings, admin, platform console, feature flags, integration centre, departments |
| CAP-ACCOUNTING | 35 | 183 | Chart of accounts, journal, trial balance, statements, VAT, budgets, daily close |
| CAP-VEHICLES | 18 | 135 | Vehicle records, history, documents, odometer/fuel, insurance policies |
| CAP-HR | 22 | 130 | Staff, payroll runs, time clock, leave, performance reviews, technicians |
| CAP-CRM | 30 | 111 | Leads, campaigns, loyalty, referrals, call centre, segments, reports |
| CAP-GOVERNANCE | 8 | 71 | Approvals, audit log, compliance registers, quality control |
| CAP-INVENTORY | 11 | 66 | Parts, stock per branch, movements, reorder rules, pricing |
| CAP-BILLING | 10 | 60 | Invoices, payments, credit/debit notes, ZATCA e-invoicing boundary |
| CAP-AI | 22 | 42 | Assistant, agents, recommendations, AI reports, admin |
| CAP-PROCUREMENT | 15 | 38 | Requisitions, purchase orders, suppliers, goods receipts, bills |
| CAP-CUSTOMERS | 4 | 24 | Customer register and history |
| CAP-PORTALS | 40 | 17 | Technician, customer, supplier portals; kiosk; waiting room |
| CAP-IDENTITY | 30 | 23 | Auth, MFA/TOTP, passkeys, SSO, sessions, recovery, impersonation |
| CAP-WEBSITE | 40 | 2 | Public marketing site, pricing, security, legal pages |
| CAP-CUSTOMERAPP | 11 | 21 | Capacitor customer app (jobs, invoices, loans, profile) |
| CAP-REPORTING | 17 | 5 | BI reports, executive reports, exports |
| CAP-DESIGNSYSTEM | 28 | 0 | Reference surfaces (not product) |

**Totals:** 439 screens · 1,456 mapped endpoints · 150 migrations · 263 tables · 18 capabilities · 15 roles × 38 permission modules (570 cells, 260 granted) · 527 `requirePermission` sites · 681 `withTenant` sites.

**Three MVP journeys** are the spine: *Individual → garage* (GP-MVP-01), *Full garage cycle* (GP-MVP-02), *Garage → supplier* (GP-MVP-03) — 33 steps, 51 named screens, 105 named endpoint calls.

---

## 2. Where we are

### 2.1 Built — yes, substantially

The product is not a prototype. It renders 439 screens with zero placeholders, 311 of them read real collections, every tenant table is under `FORCE ROW LEVEL SECURITY` (239 static + 49 generated, **0 tenant tables without it**), and the ledger has a single writer with double idempotency and immutability triggers. The local work (backup subsystem, monitoring, observability posture, opening balances, Odoo-style chart types, OBD live bridge) is merged on top of `main` and typechecks clean in all three packages.

### 2.2 Proven — unevenly

The status ladder is the honest scoreboard:

| Rung | Count | Share | Meaning |
|---|---:|---:|---|
| PRODUCTION_READY | 26 | 5.9% | Arabic + RTL verified, all states, a11y, success state |
| TESTED | 64 | 14.6% | Browser content assertion + component test |
| DATA_BACKED | 219 | 49.9% | Reads a real collection; **no named accountable owner, no browser proof** |
| IMPLEMENTED | 71 | 16.2% | Renders (mostly auth content) |
| BLOCKED | 31 | 7.1% | External dependency |
| REFERENCE_ONLY | 28 | 6.4% | Design reference, not product |

**Half the product sits at DATA_BACKED.** Of those 219: 169 are MVP scope, 136 are "owned" by the collective range `08–17`, 15 by nobody, and only 21 are named by a journey step. This is the single biggest structural fact about the project: **the work is not missing, the accountability and the proof are.**

Tests, as measured on this tree:

| Suite | Result |
|---|---|
| App (345 files) | 6,224 / 6,225 — one flaky test (passes in isolation), 6.2k assertions |
| Contract (8 files) | 62 / 62 |
| Server, reviewed area (10 files) | 112 / 112 |
| Server, full suite (298 files) | **never run on this tree** — 7 of 14 release gates depend on it |
| Golden paths | 23 / 23 recorded, but the record is not stamped with a release SHA |

### 2.3 Shipped — not yet

- The merge exists only as an **uncommitted working tree** (1,373 entries, 186 files vs `main`, +21,003/−1,526). CI has never seen it.
- Release gates (recorded 2026-10-27): **4 PASS · 3 FAIL · 7 UNCHECKABLE**. RB-12 (restore drill) is now **overdue at 35 days** against a 30-day cadence and was drilled at 79 of 150 migrations.
- The coverage gate is **red and not in CI** (51.3% branches vs 75).
- The uncommitted checkout is a **stale 2026-10-08 snapshot**: 209 typecheck errors, all in untracked files; 12 migration problems; a forked snapshot chain. It must not be committed — `git checkout .` clears all of it.

### 2.4 The one-paragraph answer

> **The product is ~90% built, ~20% proven, and 0% shipped.** All 18 capabilities exist in code with real endpoints and tables; half the screens read real data but have no owner and no browser-level evidence; a quarter are fully verified; the release process has not started (no CI run on the merge, seven gates uncheckable, the restore drill overdue). The next milestone is not more features — it is **commit + CI + server suite + drill**, then climbing the 219 from DATA_BACKED to TESTED.

---

## 3. Documentation vs code — where the record is wrong

Eight claims checked line-by-line against the code:

| # | The record says | The code says | Verdict |
|---|---|---|---|
| 1 | 439 screens / 1,456 endpoints mapped | 439 screens; ~1,362 registered routes vs 1,456 registry entries | **Screens confirmed; endpoints differ ~6%** (registry likely counts variants) |
| 2 | 150 migrations, tip 0149 | 150 files, 150 journal entries, tip 0149 | **Confirmed** |
| 3 | "No API Dockerfile, no compose file anywhere" (`ENVIRONMENTS_AND_DEPLOYMENT.md:35,37`) | Both exist | **Wrong** |
| 4 | Five MVP gaps (`D-CustomerApp.Profile`, `RolesPermissions`, `user-settings`, native Android/iOS) | `RolesPermissions` and `CustomerAppProfile` components exist under other paths; `/user-settings` is a live route; only the two native store screens are genuinely absent | **Stale / misclassified** |
| 5 | Stripe is an external dependency | The payment provider is **Moyasar** (19 references); Stripe survives only in design data | **Stale** |
| 6 | Backup retention: 90 days (`backup-recovery.md`) vs 30 (`business-continuity.md`) | Both cited by `policy.ts` as an unresolved business decision | **Contradiction, self-documented** |
| 7 | Release readiness "13 of 15" (one doc) vs "4 of 14" (gates file) | 4 PASS / 3 FAIL / 7 UNCHECKABLE | **Contradiction; gates are stale** |
| 8 | "No TODO / fake data / stub returns" | True everywhere except **ControlTracker**, which fabricates bays, approvals and KPI fudges | **Partially false** |

Also: five "does not exist" statements are false (MVP-07/08/09 exist), and the gov register cites three documents that do not exist (`zatca-discount-treatment.md`, `labour-systems.md`, `README.md`).

---

## 4. What remains

### A. To have a releasable pilot (≈2–3 working days, release hygiene)

| # | Work | Why it blocks |
|---|---|---|
| A1 | Commit the merge, push `fix/local-integration`, let CI run | Nothing is proven until CI has seen it |
| A2 | Run the full server suite against a disposable PG16 (≈82 min) | Clears 7 of 14 uncheckable gates |
| A3 | Re-run the restore drill at 150 migrations; record it | RB-12 overdue and drilled 71 migrations behind |
| A4 | Clear RB-10 (two key-shaped strings in `docs/_WRITING`) and decide RB-09 (zod advisory) | Two recorded FAILs |
| A5 | Fix or re-baseline the coverage gate; add `npm run coverage` to CI | Red gate outside CI is a script |
| A6 | Stamp the golden record with release SHA and re-run the ratchet | 23/23 currently unattributed |
| A7 | Discard the stale checkout (`git checkout .`); port only the inventory screens + 11 tests | 209 typecheck errors, 12 migration problems |

### B. To make the pilot trustworthy (≈1–2 weeks, product)

| # | Work | Evidence |
|---|---|---|
| B1 | Control Tracker: real data or honest empty state | `ControlTracker.tsx:60-92` — 3 jobs read as 4 |
| B2 | Register the 16 routed screens (Inbox, Quotes, Observability…) | outside axe sweep + route smoke; unblocks 37 of 53 design-port rows |
| B3 | Localise server errors at the edge (347 sites) | Arabic session shows English error text |
| B4 | Redact tokens from logs; key the rate limiter by principal | bearer tokens sit in URL paths; one bucket per office IP |
| B5 | Gate or delete `GET /organization`; dedupe `publicPrincipal` | portal customers read VAT/CR |
| B6 | Declare the 0149 partial index in the model, or add an index check | both migration gates compare the same absence |
| B7 | Write the 3 missing gov docs; add PDPL classes for driver IDs and stored files | register cites missing files; taxonomy gaps |
| B8 | Opening-balances screen (API is complete and tested; no screen calls it) | one vertical slice left |

### C. To finish the MVP as defined (≈3–4 weeks, proof)

| # | Work | Scale |
|---|---|---|
| C1 | Give the 219 DATA_BACKED screens a named owner and climb them: browser content assertion → TESTED, states + Arabic/RTL + a11y → PRODUCTION_READY | 219 screens; 169 in MVP scope |
| C2 | Run the 3 journeys on staging with real data, AR + EN, desktop + mobile; record in the golden-path report | 33 steps, 51 screens, 105 endpoint calls |
| C3 | Success states: only 85 of 439 screens have one | 354 screens |
| C4 | Owner sign-off on `SA-MVP-SCOPE-001` (still PROPOSED) | 1 decision |
| C5 | Test the 26 untested bespoke endpoints (2FA recovery, biometric delete, discount release, insurance OTP…) | 26 writes, 4 security-relevant |

### D. Not ours to finish alone (external)

| Dependency | Blocks | State |
|---|---|---|
| ZATCA Fatoora (G-06) | e-invoicing clearance | mode `off`; no CSID; boundary pinned by tests |
| Moyasar (G-16) | card payments | adapter built, no merchant credentials |
| Unifonic (SMS/WhatsApp) | messaging | unconfigured, refuses cleanly |
| Telematics ×3 | vehicle/fleet tracking | external device/provider |
| Computer-vision QC | AI inspection scoring | external model service |
| ML fraud detection | AI risk scoring | external model service |
| Nafath/Yakeen, Najm, Taqdeer, Moroor, Mojaz, SASO… | identity, insurance, inspection | ports built, no access; register row per authority |

**Post-MVP / future:** 31 blocked + 28 reference + 24 future screens; design-port ledger 19 of 72 swept (53 owed).

---

## 5. The critical path, in order

**Week 1 — make it real.** Commit + CI (A1). Server suite (A2). Restore drill (A3). Gates RB-09/10 (A4). Coverage (A5). Discard the stale tree (A7). → *Outcome: a green, attributable build for the first time.*

**Week 2 — make it honest.** ControlTracker (B1). 16 screens registered (B2). Localised errors (B3). Token/rate-limit fixes (B4/B5). → *Outcome: no screen lies, no error is English-only, no token in a log.*

**Weeks 3–6 — make it proven.** 219 screens get owners and climb the ladder (C1); three journeys on staging (C2); success states (C3); owner sign-off (C4). → *Outcome: an MVP that can be demonstrated, not just built.*

**Parallel, business-owned:** provider decisions for ZATCA / Moyasar / Unifonic (D); the retention contradiction (30 vs 90 days) and the 7-year ZATCA archive question.

---

## 6. The numbers behind this

| Metric | Value |
|---|---|
| Screens | 439 (380 product, 28 reference, 31 external) · 555 screen files |
| Endpoints | 1,456 mapped · ~1,362 registered (756 GET, 500 POST, 94 PATCH, 83 DELETE, 23 PUT) |
| Migrations / tables | 150 / 263 · 41 snapshots · 295 tables (284 tenant) |
| Status ladder | 26 PR · 64 TESTED · 219 DATA_BACKED · 71 IMPLEMENTED · 31 BLOCKED · 28 REFERENCE |
| Tests | app 6,225 · contract 62 · server 4,291 cases (subset 112 run here) · 23 golden paths |
| Code size | app 212k lines · server 101k · contract 22.5k · tests 136k |
| Docs | 2,064 markdown files |
| Release gates | 4 PASS · 3 FAIL · 7 UNCHECKABLE (2026-10-27) |
| Integration diff | 186 files, +21,003 / −1,526 vs `main` |

**Evidence trail:** [SalisAuto-Project-Audit-2026-11-10.md](SalisAuto-Project-Audit-2026-11-10.md) (7-lane audit) · [SalisAuto-Integration-Report-2026-11-10.md](SalisAuto-Integration-Report-2026-11-10.md) (merge + fixes) · lane reports in [audit-2026-11-10/](../../../audit-2026-11-10/) · machine-readable state in `project-control/{STATUS,RELEASE_GATES,CAPABILITY_REGISTRY,API_REGISTRY}.json` and `project-control/mvp/MVP_CAPABILITY_MATRIX.csv`.

*Prepared 2026-11-10 from the code and the registries it generates. Where the two disagree, the code wins and the disagreement is listed in §3.*
