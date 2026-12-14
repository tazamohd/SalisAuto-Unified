# SalisAuto — sprint plan to the end (2026-11-10)

**Goal:** take the project from *built but unproven* to **pilot-ready**, then **release-ready**, with work arranged so several tracks run in parallel.

**Starting point:** integration branch `fix/local-integration` (main + 18 local commits, merge uncommitted), status ladder 26 PR / 64 TESTED / 219 DATA_BACKED / 71 IMPLEMENTED / 31 BLOCKED / 28 REFERENCE, release gates 4 PASS / 3 FAIL / 7 UNCHECKABLE.

**End state (definition of "done"):**

1. CI is green on a committed SHA, and every release gate is PASS or an accepted, owned risk.
2. The three MVP journeys have been run end-to-end on staging in Arabic and English, desktop and mobile, with recorded evidence.
3. Every MVP-scope screen has a named owner and at least a TESTED rung; no screen fabricates data.
4. A restore drill has passed at the current schema, and the backup/alerting lane has run once on the real host.
5. The owner has signed `SA-MVP-SCOPE-001`; provider access is either granted or explicitly deferred in writing.

**Sizing:** **S** ≤ 2 h · **M** ≤ 4 h · **L** = 1 day (split if it grows) · **XL** is never allowed — it is broken up.
**Lanes:** **A** release/CI · **B** backend · **C** frontend · **D** database · **E** security/gov · **F** QA/proof · **G** business/external.
**Assumption:** 4–6 people or agents working in parallel; the lane column says who can start at the same time.

---

## Sprint map

| Sprint | Days | Goal | Exit criterion |
|---|---:|---|---|
| **S0** | 3 | Make it real | Committed SHA + CI green + server suite + drill + gates re-run |
| **S1** | 5 | Make it honest | No fake data, no unregistered screens, no English-only errors, no token in logs |
| **S2** | 5 | Close the last slices | Opening-balances screen, native decision, 4 security endpoints tested, inventory port |
| **S3** | 5 | Prove the 219 — wave 1 | ~110 screens moved to TESTED with owners |
| **S4** | 5 | Prove the 219 — wave 2 | Remaining ~109 screens TESTED; success states ≥ 80% |
| **S5** | 5 | Run the journeys | 3 journeys × AR/EN × desktop/mobile recorded; scope signed |
| **S6** | 5 | Pilot hardening | Pilot go/no-go with a dated evidence pack |

Total: **~33 working days** (≈7 weeks) with parallel lanes. Critical path is S0 → S1 → S5; S3/S4 run beside it.

---

## S0 — Make it real (3 days)

*Nothing else is worth doing until the merge has been through CI and the server suite has run.*

| ID | Task | Size | Lane | Depends | Done when |
|---|---|---|---|---|---|
| S0-01 | Commit the merge in `fix/local-integration` (`git add -A && git commit`) | S | A | — | `git log` shows the merge commit; `git status` clean |
| S0-02 | Push the branch and open a PR to `main` | S | A | S0-01 | PR exists, CI queued |
| S0-03 | Triage the first CI run; file each failure as a task | M | A | S0-02 | Every red job has an owner/task |
| S0-04 | Provision a disposable PostgreSQL 16 for the suite | S | A | — | `DATABASE_URL`/`ADMIN` reach it |
| S0-05 | Run the full server suite (298 files, ≈82 min) | M | B | S0-04 | Result recorded in `RELEASE_GATES.json` |
| S0-06 | Re-run `release-gates.mjs`; refresh the 14 gates | S | A | S0-05 | 7 UNCHECKABLE → PASS/FAIL |
| S0-07 | Re-run the restore drill at 150 migrations | M | B | S0-04 | Drill record dated today, schema 150 |
| S0-08 | Update `BACKUP_RESTORE_DRILL.md` with the new evidence | S | G | S0-07 | Doc says 150, not 79 |
| S0-09 | RB-10: remove the two key-shaped strings in `docs/_WRITING` | S | E | — | `rg` finds no token-shaped string |
| S0-10 | RB-09: upgrade the zod advisory **or** record an owned, dated acceptance in `npm-audit-allowlist.json` | M | E | — | Gate decides on today's lockfile |
| S0-11 | Coverage: fix or re-baseline (51.3% branches vs 75) and add `npm run coverage` to `ci.yml` | M | A | S0-03 | Coverage runs in CI and is green or owned |
| S0-12 | Stamp the golden record with `releaseSha`/date; run `golden --ratchet` | S | F | S0-01 | Record is attributable; RB-03 = RB-13 |
| S0-13 | Discard the stale checkout: `git checkout .`, keep a bundle of `project/visuals/` outside the repo | M | A | — | 209 typecheck errors and 12 migration problems gone |
| S0-14 | Decide the inventory port: port the 16 screens' logic, or defer in writing | S | C | — | Decision recorded in the plan |

**Parallel wave:** S0-01 → S0-02; S0-04 → S0-05/S0-07; S0-09/10/11/13 can run from hour one.

---

## S1 — Make it honest (5 days)

*Four tracks in parallel: backend truth, UI truth, security, docs.*

### Track B — backend correctness

| ID | Task | Size | Lane | Depends | Done when |
|---|---|---|---|---|---|
| S1-B1 | `GET /organization`: gate on `admin:v` **or** delete the route (no caller) | S | B | — | Route gated or gone; test updated |
| S1-B2 | Delete the dead `publicPrincipal`; correct the false comment | S | B | — | One `publicPrincipal`; comment matches code |
| S1-B3 | Unify the four `requireStaff` copies into one shared export (`self \|\| external`) | M | B | — | One definition; imports updated |
| S1-B4 | Gate `GET /feature-flags` (`dashboard:v` or documented exemption) | S | B | — | Route refuses a portal customer |
| S1-B5 | Opening-balance 409: catch the unique constraint and rethrow the explanatory message | S | B | — | Concurrent double-post returns the friendly 409 |
| S1-B6 | AI estimate summary: use `computeInvoiceTotals` instead of per-line rounding | S | B | — | `rg` finds no local money sum in `ai/tools.ts` |
| S1-B7 | `optimize`: split `p_tenant` into `p_platform` + `p_tenant` after `EXPLAIN ANALYZE` | M | D | S0-04 | Plan uses the `(org_id, …)` index; test still green |
| S1-B8 | Add an index-presence check to `schema-parity` (catches 0149-class drift) | M | D | — | Removing the 0149 index from SQL makes the check fail |
| S1-B9 | Declare the 0149 partial index in `schema.ts` if drizzle models partial indexes; else document the exception | M | D | S1-B8 | Snapshot or exception recorded |

### Track C — UI truth

| ID | Task | Size | Lane | Depends | Done when |
|---|---|---|---|---|---|
| S1-C1 | ControlTracker: remove `BAY_DATA`/`APPROVAL_QUEUE`; bind to collections | M | C | — | No invented bay, approval or KPI; empty state honest |
| S1-C2 | ControlTracker: remove the `+1` fudges; recalc from real rows | S | C | S1-C1 | 3 live jobs read as 3 |
| S1-C3 | Register the 16 routed screens (registry row or alias) | L | C | — | `check-design-coverage` counts them; axe sweep includes them |
| S1-C4 | Add the missing type scale (`label`, `copy`, `title-xl`) to `tailwind.config.js` | S | C | — | 131 classes emit CSS (build check) |
| S1-C5 | Navigation effect: `scrollTop=0`, `document.title`, `h1.focus()` | M | C | — | Route change resets scroll and title |
| S1-C6 | `InspectionEvidence`: keyboard annotation (or move it behind a button) | M | C | — | Tab+Enter places a mark |
| S1-C7 | `rgba()` → tokens in the four auth screens | M | C | — | `rg 'rgba\('` finds no brand literal there |
| S1-C8 | CheckIn loading/error keep the page frame | S | C | — | Title + rail visible while loading |

### Track E — security and government

| ID | Task | Size | Lane | Depends | Done when |
|---|---|---|---|---|---|
| S1-E1 | Redact bearer tokens in URL paths from the request log | M | E | — | A token-shaped path logs as `***` |
| S1-E2 | Rate limiter: key on principal when authenticated, IP otherwise | M | E | — | Two users behind one IP get separate buckets |
| S1-E3 | PDPL: add data classes for driver licence/iqama and stored files (photos, signatures, uploads) | L | E | — | Erasure/retention covers them or exempts them explicitly |
| S1-E4 | Make per-user grant lookup fail closed on a read error | S | E | — | Read error → 403, not allow |
| S1-E5 | Write or de-cite the 3 missing gov docs (`zatca-discount-treatment`, `labour-systems`, `README`) | M | E | — | No register row cites a missing file |
| S1-E6 | Add the missing Arabic for server error surfaces (top 20 codes) — pairs with S1-C9 | M | E | — | AR session shows Arabic errors on the top 20 |

### Track C/E — error localisation (the biggest S1 item, split)

| ID | Task | Size | Lane | Depends | Done when |
|---|---|---|---|---|---|
| S1-C9 | Server: return `code` + optional `{en,ar}` on 4xx/5xx | L | B | — | Response shape documented; 20 routes converted |
| S1-C10 | App: `ErrorState` translates `code` via the dictionary | M | C | S1-C9 | Arabic session renders Arabic |
| S1-C11 | Fold the four `actionFailureMessage` helpers into one key-based module | M | C | S1-C10 | One helper; no English sentence in the app |

### Track G — docs that lie

| ID | Task | Size | Lane | Depends | Done when |
|---|---|---|---|---|---|
| S1-G1 | Fix the 5 false "does not exist" statements (MVP-07/08/09, MVP-21, MVP-17/18) | S | G | — | Each claim re-checked |
| S1-G2 | Record that main's #247 supersedes `BiLabel` and the 3 ported boards | S | G | — | `DESIGN-PORT-PLAN.md` says so |
| S1-G3 | Reconcile the "No Dockerfile/compose" claim | S | G | — | Doc matches the tree |
| S1-G4 | Decide retention 30 vs 90 days; write the decision in one place, link the other | S | G | — | Both docs point to one number |

**Parallel wave:** B1–B6, C1–C8, E1–E6, G1–G4 all start day 1. C9→C10→C11 is the only chain in this sprint.

---

## S2 — Close the last slices (5 days)

| ID | Task | Size | Lane | Depends | Done when |
|---|---|---|---|---|---|
| S2-01 | Opening balances — screen scaffold (route, domain entry, i18n keys) | M | C | — | `/accounting/opening-balances` renders |
| S2-02 | Opening balances — read view (chart, entry, trial balance) | M | C | S2-01 | Shows the GET state honestly |
| S2-03 | Opening balances — line editor with live difference | L | C | S2-02 | Balance must be zero to submit |
| S2-04 | Opening balances — POST + 409/400 handling + success state | M | C | S2-03 | Double submit shows the friendly 409 |
| S2-05 | Opening balances — component test (AR/EN, empty, error, success) | M | F | S2-04 | Test in CI |
| S2-06 | Native store screens: build or record the decision (`/native/*`) | S | G | — | Matrix row closed |
| S2-07 | Test the 4 security-relevant endpoints (2FA recovery, biometric delete, discount release, insurance OTP trio) | L | F | — | 4 test files, all green |
| S2-08 | Remaining 22 untested endpoints — batch 1 (11) | L | F | — | 11 tests |
| S2-09 | Remaining 22 untested endpoints — batch 2 (11) | L | F | — | 11 tests |
| S2-10 | Success states: add to the 30 highest-traffic screens | L | C | — | 30 screens have a success state |
| S2-11 | Design-port aliases so the 53-row ledger means "drawings owed", not "registry gap" | M | C | S1-C3 | Ledger re-reads correctly |
| S2-12 | Port the inventory screens' logic (if S0-14 said port) | L | C | S0-14 | Inventory tabs live on the real seam |

**Parallel wave:** S2-01→04 is one chain; S2-06/07/08/09/10/11 run beside it.

---

## S3–S4 — Prove the 219 (10 days, 8 parallel batches)

*Same recipe for every screen:* give it an owner, add a component test that asserts real content, verify loading/empty/error/success, check Arabic + RTL, move the rung. Batches are sized so 4–6 workers finish a batch in 2–3 days.

**Setup (day 1 of S3):**

| ID | Task | Size | Lane | Done when |
|---|---|---|---|---|
| S3-00 | Fill the `accountabilityOwner` column for all 219 rows (one person per screen) | M | G | No row says `08–17` or `—` |
| S3-01 | Write the proof recipe (one page: test shape, states, AR/RTL, evidence link) | S | F | Recipe reviewed; used by every batch |
| S3-02 | Add a CI check that fails when a DATA_BACKED screen has no owner | S | A | Check runs on PRs |

**Batches (run in parallel; each = one worker for 2–3 days):**

| ID | Batch | Screens | Size | Lane |
|---|---|---|---:|---|
| S3-A | Workshop | 23 | L | F |
| S3-B | Accounting | 29 | L | F |
| S3-C | Platform | 29 | L | F |
| S3-D | CRM + Reporting | 34 | L | F |
| S3-E | Portals | 22 | L | F |
| S3-F | HR + Governance + AI | 27 | L | F |
| S3-G | Inventory + Procurement + Billing + Customers | 33 | L | F |
| S3-H | Vehicles + CustomerApp + Website + Identity | 22 | L | F |

*Batches sum to exactly 219 DATA_BACKED screens: 23+29+29+34+22+27+33+22.*

Each batch's internal tasks (identical, so they can be templated):

1. For each screen: add/extend a component test asserting real content (S, 20–30 min each).
2. Verify loading / empty / error / success states; add the missing ones (S each).
3. Verify Arabic + RTL in the browser; fix the label gaps (S each).
4. Update the registry rung; commit in a batch PR (S).

**S4 additionally:**

| ID | Task | Size | Lane |
|---|---|---|---|
| S4-01 | Success states to 80% of product screens | L | C |
| S4-02 | Close the remaining owner gaps; re-run the ladder | M | G |
| S4-03 | Re-run `npm run registry`; commit the generated files | S | A |

---

## S5 — Run the journeys (5 days)

| ID | Task | Size | Lane | Depends | Done when |
|---|---|---|---|---|---|
| S5-01 | Staging tenant with realistic data (seed + a real workshop's shape) | M | A | S0-04 | Tenant reachable, data persisted |
| S5-02 | GP-MVP-01 script: 33-step checklist with expected results | M | F | S5-01 | Script reviewed |
| S5-03 | Run GP-MVP-01 — AR + EN, desktop + mobile | L | F | S5-02 | Evidence captured per step |
| S5-04 | Run GP-MVP-02 (full garage cycle) | L | F | S5-03 | Evidence captured |
| S5-05 | Run GP-MVP-03 (garage → supplier) | L | F | S5-04 | Evidence captured |
| S5-06 | Fix what the journeys found (buffer — expect 10–20 small defects) | L | B/C | S5-03..05 | Defects closed or deferred in writing |
| S5-07 | Record the golden-path report with `releaseSha`; re-run gates | M | A | S5-05 | 3/3 journeys attributed |
| S5-08 | Owner sign-off on `SA-MVP-SCOPE-001` | S | G | S5-07 | Signed or written amendments |

**Parallel wave:** S5-02 can be written while S5-01 is built; S5-06 runs alongside S5-04/05.

---

## S6 — Pilot hardening (5 days)

| ID | Task | Size | Lane | Done when |
|---|---|---|---|---|
| S6-01 | Mobile builds: Android + iOS from the merged tree; version + sign | L | C | Store-ready artifacts |
| S6-02 | Backup schedule on the real host (systemd timer) + first live run | M | B | A real object in the bucket; status file written |
| S6-03 | Alert drill with real SMTP to the named on-call | M | B | Drill record `delivered`, not `mock` |
| S6-04 | Security review of the merged build (second pair of eyes) | L | E | Findings triaged |
| S6-05 | Pilot onboarding runbook rehearsal on a clean tenant | M | G | A new org can be onboarded in one sitting |
| S6-06 | Go/no-go pack: gates, journeys, drill, risks, owners | M | A | Dated pack reviewed |

**Business track (runs across S0–S6, owned by the product owner, not engineering):**

| ID | Decision | Needed by |
|---|---|---|
| G-01 | ZATCA mode: certify or launch with `off` and the Phase-1 wording | S5 |
| G-02 | Moyasar merchant credentials + authorised-operator evidence | S6 |
| G-03 | Unifonic credentials, or SMS deferred | S6 |
| G-04 | Retention 30 vs 90 days; owner of the 7-year ZATCA archive | S1 |
| G-05 | Telematics / CV-QC / ML fraud: defer in writing or contract | S5 |

---

## Parallelism at a glance

```
S0:  A[commit·CI]  B[suite·drill]  E[RBs]  A[coverage]  A[discard]
S1:  B[backend×6]  D[index×2]  C[UI×8]  E[security×6]  C[errors: C9→C10→C11]  G[docs×4]
S2:  C[opening balances chain]  F[endpoints×3]  C[success states]  C[inventory]
S3:  F[batch A..H × 8 in parallel]   (setup: owner column + recipe)
S4:  F[batches finish]  C[success states 80%]  G[owners closed]
S5:  F[journeys 01→02→03]  A[staging]  B/C[fix buffer]  G[sign-off]
S6:  C[mobile]  B[backup+alerts]  E[review]  G[runbook]  A[go/no-go]
```

**Critical path:** S0-01 → S0-02 → S0-03 → S1-C9 → S1-C10 → S5-03 → S5-07 → S5-08 → S5-06.
**Float:** S3/S4 batches have the most float — start them as soon as S1-C3 (registry) lands, and let them run under S5.

---

## Work that can start today, in parallel (no dependencies)

| Can start now | Lane |
|---|---|
| Commit + push + CI (S0-01/02) | A |
| Provision PG16 + run server suite (S0-04/05) | B |
| Restore drill (S0-07) | B |
| RB-09/RB-10 (S0-09/10) | E |
| Coverage gate + CI wiring (S0-11) | A |
| Discard the stale checkout (S0-13) | A |
| ControlTracker (S1-C1/C2) | C |
| Register the 16 screens (S1-C3) | C |
| Type scale (S1-C4) | C |
| `GET /organization` + dead `publicPrincipal` (S1-B1/B2) | B |
| Token redaction + rate limiter (S1-E1/E2) | E |
| PDPL classes (S1-E3) | E |
| Docs fixes (S1-G1..G4) | G |

That is **13 tasks across 5 lanes** that do not block each other — the first day can use every lane at once.

---

## How to read progress

| Signal | Where |
|---|---|
| Committed, CI-green SHA | PR checks |
| Ladder movement (DATA_BACKED → TESTED) | `project-control/STATUS.json` after `npm run registry` |
| Gate status | `project-control/RELEASE_GATES.json` |
| Journey evidence | golden-path report, stamped with `releaseSha` |
| Backup/alert evidence | `var/backups/status.json`, drill record, alert drill record |

Every sprint ends with: regenerate the registries, re-run the gates, commit the generated files, and update this plan's status column. A sprint that cannot show a regenerated `STATUS.json` did not finish.

---

*Plan derived from the 7-lane audit and the position statement; task IDs are stable and can be pasted into an issue tracker as-is.*
