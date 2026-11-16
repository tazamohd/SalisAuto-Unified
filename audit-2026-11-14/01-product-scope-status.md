# Lane 01 — Product scope and delivery status (2026-11-14)

**Snapshot reviewed:** `git rev-parse HEAD` → `805b98d38459cf546873ada65c0cbc16a81849b5`
(`feature/port-16-boards`, `git rev-list --count main..HEAD` → 242); `git status --short | wc -l`
→ `55`, taken 2026-11-14T07:07+03:00. HEAD moved during the review: the briefing names
`1f32e00705`; the demo-login removal has since been committed as `805b98d384`
("registration is the only way in, and the demo logins are gone"). `origin/feature/port-16-boards`
is `1f32e00705`, one commit behind HEAD. Other sessions are editing the tree concurrently.

The registries under `project-control/` were last regenerated 2026-11-12
(`MASTER_REGISTRY.json`/`STATUS.json`/`BLOCKERS.json` 23:53, `CAPABILITY_REGISTRY.json`/
`API_REGISTRY.json` 22:01). They describe a tree at least two commits older than HEAD.

Scripts (read-only; under `audit-2026-11-14/_work/lane01/`, each run from the repo root unless
noted; raw output saved beside each as `*.out`):

| Script | What it computes |
|---|---|
| `cap-stats.js` | per-capability screens, endpoints, rung distribution, states, blockers; unmapped entries |
| `flags.js` | every MOCK_ONLY / NO_BACKEND / NO_CONTENT_ASSERTION / other flag; orphan list; owner distribution |
| `orphans.js` (run from `app/`) | importers of each of the 57 orphan files |
| `journeys.js` | each MVP journey step: screens (in registry, rung, routed) and endpoints (in API registry, tests) |
| `wiring.js` | static check that each journey endpoint has a caller in `app/src` |
| `spotcheck.js`, `ind.js` | stratified screen sample; independent per-file indicators |
| `estimate.js` | weighted completion estimate per capability |

---

## 1. Verdict

The product is broadly **built**: all 18 capabilities have routed screens and real endpoints
(1,511 registered), all 33 steps of the three MVP journeys have their screens and endpoints present,
and 31 of 33 are wired end to end in the app; only the card-payment leg of REG-07 has no UI caller.
It is **not proven** and **not shipped**: only 101 of 403 product screens (25%) reach TESTED or
above, and those rungs rest on static detection (a test file exists, a CI job is *named* in
`ci.yml`) rather than on a run. CI's actual state is unverified (DEF-091 "every workflow fails to
start" is still open), the release-gate record is 18 days stale (4 PASS / 3 FAIL / 7 UNCHECKABLE),
the restore drill is 40 days old and covered 79 of 156 migrations, the golden-path record has no
commit SHA, and the MVP scope (SA-MVP-SCOPE-001) and requirements baseline are still unsigned.
The registry itself is less accurate than it looks: all seven "mock-only / no-backend" screens
(which generate the CRITICAL BLK-004 and HIGH BLK-013) actually read real APIs, the three
"asserts nothing" screens do have tests, and "PRODUCTION_READY" does not mean production-ready.
Of the 2026-11-10 position's 21 open items, 3 are closed, 6 changed or partly done, 12 still open.
On a weighted rung measure the product is about **69% delivered**; measured against the project's
own definition of done (a released, CI-green commit with browser evidence), it is **0%**.

## 2. Scoreboard

| Metric | Measured | Source / command |
|---|---|---|
| Registry entries (screens) | 464 (MASTER) vs 462 (CAPABILITY) | `cap-stats.js`: 2 MASTER entries map to no capability (`D-Supplier-Bill-Detail`, `D-Purchase-Order-Detail`) |
| Product / reference / external | 405 / 28 / 31 | `STATUS.json` totals; 403 product once the 2 unmapped are excluded (`estimate.js`) |
| Ladder (MASTER, recomputed) | IMPLEMENTED 79 · DATA_BACKED 225 · TESTED 68 · PRODUCTION_READY 33 · BLOCKED 31 · REFERENCE 28 | `cap-stats.js` "MASTER ladder totals" — matches `STATUS.json` |
| Endpoints | 1,511 (750 generated, 761 explicit; 35 unauthenticated; 1,416 with permission guard; 1,319 with ≥1 matched test) | `API_REGISTRY.json` totals; sum of capability `endpointCount` = 1,511 |
| MVP journeys | 3 journeys · 33 steps · 74 screen refs (51 unique) · 105 endpoint refs (89 unique) | `journeys.js` TOTALS |
| Journey screens by rung | PR 15 · TESTED 15 · DATA_BACKED 20 · IMPLEMENTED 1 (`D-OTPVerification`, content-only) | `journeys.js` |
| Journey endpoints in API registry | 105 / 105; all have ≥1 matched test file | `journeys.js` (`epMissing 0`, `epNoTests 0`) |
| Journey endpoints with an app caller | 87 / 89 unique (80 literal + 2 collection + 5 hand-confirmed); 2 none | `wiring.js` + manual grep (§3.3) |
| Orphan screen files | 57 (35 unreferenced, 21 imported only by other orphans, 1 test-only) | `orphans.js` |
| Open blockers (BLOCKERS.json) | 6 (1 CRITICAL, 3 HIGH, 2 MEDIUM) — the CRITICAL and two HIGHs are registry artefacts (§6) | `BLOCKERS.json` |
| Open defects | 5 of 18 (DEF-013, 091, 092, 093, 094) | `DEFECTS.json` (updated 2026-10-25) |
| Open risks | 7 open, 2 accepted, 4 mitigated of 13 | `RISK_REGISTER.json` (updated 2026-10-05) |
| Open decisions | 35 OPEN rows, 9 DECIDED, 30 WITHDRAWN; 8 ids duplicated with contradictory status | `DECISIONS.md` (awk count, §4) |
| Release gates | 4 PASS · 3 FAIL · 7 UNCHECKABLE, `certifiable:false`, generated 2026-10-27 | `RELEASE_GATES.json` |
| Restore drill | ran 2026-10-05, 79 migrations recorded; tree has 156 SQL files (tip `0155`) | `BACKUP_RESTORE_DRILL.json`; `ls server/drizzle/*.sql \| wc -l` → 156 |
| Golden paths | 23/23 PASSING, generatedAt 2026-11-07, base `http://localhost:4173`, no SHA field; none of the 23 is a GP-MVP id | `GOLDEN_PATHS.json` |
| DATA_BACKED screens with no named owner | 143 of 225 (131 owner `08–17`, 12 owner `—`) | `flags.js` "DATA_BACKED owners" |
| Weighted delivery (method §7) | 69% of 403 product screens; 25% at TESTED or above | `estimate.js` |

## 3. What is done and working

### 3.1 Capabilities — per module (VERIFIED from registry, rung counts recomputed by `cap-stats.js`)

| Capability | Screens | Endpoints | IMPL | DB | TESTED | PR | BLK | REF | Loading/Error/Empty DONE | Success DONE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|
| CAP-WORKSHOP | 51 | 281 | 0 | 29 | 7 | 13 | 2 | 0 | 49/49/49 | 17 |
| CAP-CUSTOMERS | 5 | 31 | 0 | 5 | 0 | 0 | 0 | 0 | 5/5/5 | 5 |
| CAP-VEHICLES | 19 | 135 | 0 | 13 | 1 | 0 | 5 | 0 | 14/14/14 | 8 |
| CAP-INVENTORY | 11 | 66 | 0 | 8 | 2 | 1 | 0 | 0 | 11/11/11 | 5 |
| CAP-PROCUREMENT | 15 | 38 | 0 | 11 | 3 | 1 | 0 | 0 | 15/15/15 | 3 |
| CAP-BILLING | 12 | 60 | 1 | 10 | 0 | 0 | 1 | 0 | 11/11/11 | 0 |
| CAP-ACCOUNTING | 41 | 231 | 3 | 32 | 5 | 0 | 1 | 0 | 38/38/38 | 8 |
| CAP-HR | 22 | 130 | 0 | 7 | 11 | 2 | 2 | 0 | 20/20/20 | 9 |
| CAP-CRM | 30 | 111 | 0 | 19 | 3 | 3 | 5 | 0 | 25/25/25 | 14 |
| CAP-REPORTING | 18 | 5 | 1 | 13 | 1 | 3 | 0 | 0 | 17/17/17 | 1 |
| CAP-GOVERNANCE | 8 | 71 | 0 | 6 | 0 | 2 | 0 | 0 | 8/8/8 | 5 |
| CAP-PORTALS | 40 | 17 | 2 | 20 | 18 | 0 | 0 | 0 | 38/38/38 | 3 |
| CAP-AI | 22 | 42 | 0 | 12 | 0 | 1 | 9 | 0 | 13/13/14 | 0 |
| CAP-PLATFORM | 56 | 247 | 4 | 27 | 13 | 6 | 6 | 0 | 47/47/46 | 15 |
| CAP-IDENTITY | 30 | 23 | 27 | 3 | 0 | 0 | 0 | 0 | 1/1/2 | 0 |
| CAP-WEBSITE | 43 | 2 | 40 | 3 | 0 | 0 | 0 | 0 | 4/4/4 | 0 |
| CAP-CUSTOMERAPP | 11 | 21 | 1 | 5 | 4 | 1 | 0 | 0 | 11/11/11 | 0 |
| CAP-DESIGNSYSTEM | 28 | 0 | 0 | 0 | 0 | 0 | 0 | 28 | 6/0/6 | 0 |
| **Total** | **462** (+2 unmapped) | **1,511** | 79 | 225 | 68 | 33 | 31 | 28 | | 93 |

Notes on reading this table:
- IDENTITY and WEBSITE sit at IMPLEMENTED by construction: `ladderRungOf` returns IMPLEMENTED
  for any entry that is not `dataBacked` (`app/scripts/build-registry.mjs:2277`), and the 72
  CONTENT_ONLY auth/public screens can never be data-backed. Their "0% tested" is a ladder
  artefact, not evidence that they are untested (most have component tests; `tests.component`
  is true for e.g. `D-AccountLocked`). VERIFIED.
- Blockers per capability are all `EXTERNAL_DEPENDENCY` strings from the `EXTERNAL` table
  (`build-registry.mjs:1775-1819`): Workshop (computer-vision QC, drone); Vehicles (GPS ×2,
  telematics, LPR camera, blockchain); Billing (**"Stripe API credentials"** — stale, see §6);
  Accounting (blockchain smart contracts); HR (wearable, AR); CRM (video calls, social ×2, Google
  Business, VR); AI (fraud model, model serving, speech, IoT, edge, digital twin, AR, quantum);
  Platform (energy sensors, signage, NVR, MDM, OCR, SMS gateway). 31 in all. VERIFIED.
- The BLOCKED kit screens render an honest zero-stat shell with "not yet connected" copy
  (e.g. `app/src/screens/feature/definitions/vehicle-service.ts:245-268`). VERIFIED.

### 3.2 Spot-check of the registry against the screen files

Sample: `spotcheck.js` takes, for every capability, the first screen (by id) of each rung present
— **55 screens across all 18 capabilities and all 6 rungs** — and resolves 29 automatically to a
component file; the other 26 were resolved by hand (`grep -rlE "export (default )?function <Name>"`
and the domain barrels), and the five BLOCKED kit screens resolve to the feature kit
(`app/src/routes/FeatureScreenRoute.tsx`, `screens/feature/definitions/*.ts`). Ten further screens
were read in full because they carry flags (5 MOCK_ONLY, 2 NO_BACKEND, 3 NO_CONTENT_ASSERTION),
plus ControlTracker and the orphan Marketplace: **67 screens examined in total.**

For each: (a) does the file read through the repository seam (`useCollection`/`usePagedCollection`/
`useRecord`/`useQuery` on a repository accessor), (b) are loading/error/empty states present,
(c) does the route exist (generated `screens.ts`/`spec-screens.ts`, which `routes/index.tsx:771,815`
maps, or a literal `path:`/`<Route path=>`).

Result (VERIFIED, `spotcheck.out` and `ind.js` output, then manual reads):
- **Route:** all 55 sampled routes exist (54 via the generated tables or a literal `path:`;
  `/estimate-approval` is `<Route path="/estimate-approval">` at `routes/index.tsx:863`).
- **Data-backed claim:** confirmed for every sampled entry the registry marks `dataBacked:true`.
  My own regex first reported NOSEAM for 6 files; each was a limitation of my regex, not of the
  registry: `FleetInvoice.tsx:12` and `LeadDetail.tsx:13` use `useRecord`; `EstimateApproval.tsx:33`
  and `CustomerAppMarketplace.tsx:2,11` use `useQuery` with `marketplaceApi`;
  `network/PartsNetwork.tsx` is a barrel re-exporting `./parts-network/*`.
- **States:** confirmed present for all sampled DONE claims, including `Dashboard.tsx`
  (`emptyLabel=` at lines 188, 263, 333, 398, 462). Caveat: the generator's state detector is a
  per-file substring test — `hasEmpty = src.includes('EmptyState') || src.includes('GapCard') ||
  src.includes('empty') && (… '.length')` (`build-registry.mjs:600-603`) — and it credits every
  exported function in the file. It did not mislead in this sample, but it is not evidence that a
  given state renders.
- **Mismatches found** — all are listed in §6 (R-01 … R-11). Summary: 7 screens under-reported
  (registry says mock-only / no backend; code reads a real API), 3 screens under-reported on tests,
  1 fabricating screen invisible to the orphan detector, 2 entries missing from the capability
  registry, stale provider name on a blocked screen.

### 3.3 The three MVP journeys (VERIFIED, `journeys.out`, `wiring.out`)

Every step's screens exist in MASTER_REGISTRY and are routed; every endpoint exists in
API_REGISTRY with at least one matched test file; acceptance-test paths exist except one glob.

**GP-MVP-01 Individual → garage (8 steps, 19 screens, 30 endpoint calls)**

| Step | Screens (rung) | Endpoints | Wired from app? |
|---|---|---|---|
| REG-01 Register + verify phone | CustomerRegister (DB), OTPVerification (IMPL, content) | POST public/customers/register, verify-otp, resend-otp | yes |
| REG-02 Add vehicle | CustomerPortal.Vehicles (DB), CustomerApp.Garage (T) | POST/GET /vehicles, PATCH /vehicles/:id | yes |
| REG-03 Find a garage | PublicPortal.FindGarage (DB), CustomerApp.Garage (T) | GET public/garages | yes |
| REG-04 Book | CustomerPortal.Booking (T), CustomerApp.Appointments (T), Appointments (DB), AppointmentCalendar (PR) | POST/GET/PATCH appointments, POST appointment-series | yes |
| REG-05 Approve estimate | CustomerApproval (T), EstimateDetail (PR), CustomerApp.ServiceTracking (DB) | 7 estimate/approval/public-sign endpoints | yes (`verify-approval-otp` via `apis-core.ts:763`) |
| REG-06 Track work | ServiceTracking (DB), CustomerApp.Notifications (DB) | GET /jobs/:id, customer-app notifications ×2 | yes |
| REG-07 Invoice + pay | CustomerApp.Orders, Invoices, Payments, Receipts (all DB) | estimate→invoice, issue, **checkout**, payments, **gateway-payments/:id/confirm**, GET payments | **partial** — `POST /invoices/:id/checkout` and `POST /gateway-payments/:id/confirm` exist (`server/src/routes/payments.ts:326,426`) but nothing in `app/src` calls them (`grep -rn "gateway-payment\|/checkout" app/src` finds only tool-checkout code). Card payment is server-only; recorded payments are wired. |
| REG-08 History | Orders (DB), CustomerApp.Home (T), VehicleDetail (DB) | GET invoices, jobs, vehicles/:id | yes |

**GP-MVP-02 Full garage cycle (14 steps)** — CYC-01 appointment; CYC-02 check-in (WorkshopCheckIn
PR, KioskCheckIn T, JobCards PR, Customers DB, Vehicles DB); CYC-03 inspection (WorkshopInspection
PR); CYC-04 diagnosis (DiagnosticReport T, OBDDiagnostics T — OBD bridge has no live adapter,
`MVP-16-OPEN-WORK.md` §3.2); CYC-05 estimate (WorkshopEstimate PR, Estimates DB, EstimateDetail
PR); CYC-06 approval (CustomerApproval T; OTP needs Unifonic); CYC-07 stage control (JobCards,
JobCardDetail, JobDetail all PR); CYC-08 assign (Technicians DB, TechnicianSchedule PR,
TechnicianPortal T); CYC-09 parts issue (Inventory PR, TechnicianPortal.JobDetail T); CYC-10 timer;
CYC-11 QC (WorkshopQC PR); CYC-12 invoice (Invoices/InvoiceCreate/InvoiceDetail DB; ZATCA mode
`off`; acceptance glob `server/tests/zatca-*` — six `zatca-*.test.ts` files exist, so the glob
resolves; my script flagged it only because it checks literal paths); CYC-13 payment (Payments,
Receipts DB); CYC-14 delivery (WorkshopDelivery, WorkshopSignature PR). All endpoints wired
(procurement and approval calls go through `apis-lifecycle.ts:490-540`, OBD readings through
`apis-core.ts:535`).

**GP-MVP-03 Garage → supplier (11 steps)** — SUP-01…SUP-11 all present and wired
(parts-network requests/quotations/orders, requisition → PO → approve, receive, stock movement,
supplier bill post/void/payments via `apis-blk013.ts:429-460`). Important scope fact (VERIFIED,
deliberate, documented): **this journey is single-tenant.** `server/drizzle/0024_parts_network.sql`
header: "nothing here crosses the tenant boundary"; the supplier is a directory row in the
garage's own tenant and the garage records quotations it received. The v5.0 plan WS6
("cross-tenant authorisation on every step; a supplier sees only the RFQs it's invited to") is
therefore not built, by decision.

Journey-level verdict: **structurally complete (33/33 steps have screens + endpoints + tests);
32/33 fully wired; REG-07 card payment partial; no journey has been run on staging with real data
(C2 open); the 23-path golden record does not contain these three journeys by id** — the
manifest maps each to existing golden specs (`goldenPaths` e.g. `mobile-customer-booking`,
`new-customer-to-paid-invoice`), which were last recorded 2026-11-07 against
`localhost:4173` (the preview build; whether mock or live lane is NOT VERIFIED).

### 3.4 Other things done since 2026-11-10 (VERIFIED in git and code)

- The 2026-11-10 merge was not committed as `fix/local-integration`; work continued on
  `feature/port-16-boards`: 47 commits since 2026-11-09 (`git log --oneline --since=2026-11-09 | wc -l`),
  pushed to origin up to `1f32e00705`.
- T00 preservation snapshot (`0e43e52e8d`) and T01 lockfile-check fix (`c8888d9c47`) — recorded in
  `plans/full-repository-remediation.md:87-242`.
- Odoo-style accounting Phase 1 F1-01…F1-09 merged (`15e90da36a`, #243), PO document and ledger
  (`55d180b069`), stock movements → GL (`5f80769873`, `1f32e00705`), opening-balance single entry
  (`0155`), Odoo external ids (`0154`).
- Design port: check-in, inspection, estimate, job-card board/detail, QC, delivery, customer
  app, insurance, fleet, customers & vehicles, finance-flow boards (#258, #263, #265 and
  `dcdcde8300`…`718860a3bb`).
- Type-scale utilities `label`/`copy`/`title-xl` restored (`app/tailwind.config.js:112-116`, #264).
- The 0149 partial index is now declared in the model (`server/src/db/schema.ts:3177`).
- Demo accounts and demo-password login removed (`805b98d384`).

## 4. What is incomplete, missing or unproven

### 4.1 Open items in the control ledgers (every one listed)

**BLOCKERS.json (generated 2026-11-12, 6 open)**
| ID | Sev | Title | Lane-01 finding |
|---|---|---|---|
| BLK-004 | CRITICAL | 5 rendered capabilities are mock-only | **False.** All 5 read real APIs (§6 R-01). |
| BLK-013 | HIGH | 2 rendered capabilities have no backend collection | **False.** GL and TB read `GET /accounting/reports/*` (§6 R-02). |
| BLK-012 | HIGH | 3 rendering capabilities assert nothing | **Overstated.** All 3 have tests (§6 R-03). |
| BLK-006 | HIGH | 1 built screen owes its designed mobile layout | `D-Appointments` (`MOBILE_MISSING`, `DESKTOP_ONLY`). Real. |
| BLK-009 | MEDIUM | 1 design not in the registry | `PublicPortal.Marketplace` — `project/PublicPortal.Marketplace.dc.html` exists; `app/src/screens/public/Marketplace.tsx` is unrouted and holds a hard-coded priced catalogue (lines 18-24). Real. |
| BLK-010 | MEDIUM | 57 screen files unreachable | Confirmed (§4.3). |

**DEFECTS.json (updated 2026-10-25; 5 open of 18)**
| ID | Sev | Title (abridged) | Status today |
|---|---|---|---|
| DEF-013 | P3 | Wrong Arabic translations ("Welcome" → «ماذا حدث», "Decline" → «انخفاض», …) | open (not re-checked here; lane05/i18n) |
| DEF-091 | P2 | Every GitHub Actions workflow fails to start (`startup_failure`) | open in ledger; **NOT VERIFIED** today — `gh run list` → "To get started with GitHub CLI, please run: gh auth login" |
| DEF-092 | P2 | Staging DB secrets hold a truncated connection string | open; cannot check (secrets) |
| DEF-093 | P2 | zod ^3.25 advisory GHSA-mrhx-c7xc-m3w5 (RB-09) | open in ledger; T11 not started |
| DEF-094 | P2 | drizzle journal timestamps non-monotonic | **ledger stale**: `2fe59e4092` "a monotonic drizzle journal", and T00 records `check-migrations` PASS (`plans/full-repository-remediation.md:146`). Should be closed with evidence. |

**FINDINGS.json (updated 2026-09-22):** 49 findings; 44 `fixed`, 3 `resolved`, 1 "resolved by
evidence", 1 resolved-lucide note. **0 open.** (node count in §2 command.) The file has not been
touched in 53 days; new findings live elsewhere (DEFECTS, plan files, audits).

**RISK_REGISTER.json (updated 2026-10-05; 13 risks)** — open: R-02 (environment cannot push —
**changed**: the branch is on origin, so pushing has worked since), R-05 (shared-file contention
across concurrent agents — live today), R-06 (design bundle violates brand rules), R-07 (estimates
assume no rework), R-10 (mock-to-API swap could change behaviour), R-11 (agents claiming completion
without evidence — this review found instances, §6), R-13 (release certification blocked on human
sign-offs). Accepted: R-08, R-09. Mitigated: R-01, R-03, R-04, R-12.

**DECISIONS.md — 35 OPEN rows** (from `awk -F'|' '/^\| D-/…' DECISIONS.md | sort | uniq -c` →
35 OPEN, 9 DECIDED, 30 WITHDRAWN): D-001 fiscal-year start; D-010…D-015 KPI targets; D-016 BI time
zone; D-017 lapsing days; D-018 first-visit window; D-030 reorder lead time; D-050 service
interval; D-051 workshop time zone; D-070 calibration due-soon; D-071 waste limits; D-072
compliance-register grants; D-160 **backup retention 30 vs 90 days**; D-182 automation
visibility; D-212/D-213 margin targets; D-090…D-093 check-in policy; D-094/D-095 expected
duration; D-096 part-request approvers; and **D-214…D-221 listed twice** — DECIDED 2026-10-30 at
lines 68-75 and OPEN again at lines 76-83 (`grep -n "^| D-21[4-9]\|^| D-22[0-1]" DECISIONS.md`).
The file contradicts itself on eight stage-gate decisions; the DECIDED rows carry the owner's
decision text, so they are almost certainly the truth (INFERRED).

**REQUIREMENTS_BASELINE.json (v1.0, 2026-10-03):** 13/13 requirement units `implemented`, 4/5 NFRs
implemented + 1 `accepted_gap`; 6 known gaps: BL-GAP-PR12 endpoint-test matching, BL-GAP-PR14
lifecycle declarations, BL-GAP-PROVIDERS (names **Stripe** and **Twilio**, which the code replaced
with Moyasar and Unifonic), BL-GAP-LEGAL, BL-GAP-MARKET, BL-GAP-FR-DRAFT. **Owner countersignature
`PENDING`, decision `PENDING`.**

**MVP ledgers:** `MVP_GAPS.json` 10/10 CLOSED. `MVP_CAPABILITY_MATRIX_COUNTS.json`: DONE 158,
NEEDS OWNERSHIP FIX 235, **MVP GAP 12**, POST-MVP 28, EXTERNAL 7, FUTURE 24. The 12 "MVP GAP" rows
are `D-CustomerApp.Profile`, `D-Native.Android`, `D-Native.iOS`, `D-RolesPermissions`,
`D-Accounting-Config`, `D-Daily-Close`, `D-Notification-Settings`, `D-Report-Export`,
`D-System-Status`, `F-146`, `F-148`, `F-226` (`grep "MVP GAP" MVP_CAPABILITY_MATRIX.csv`). Seven are
the registry false negatives (R-01/R-02); Profile, RolesPermissions and User-Settings are
content-only by the generator's own named exemptions (`build-registry.mjs:2074-2087`); only the two
native screens are arguably real (they render build facts, not store builds). **SA-MVP-SCOPE-001:**
`docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md:9` — "PROPOSED — PENDING OWNER APPROVAL".

### 4.2 Unproven

- **TESTED / PRODUCTION_READY are static.** `testsOf` sets `e2e: SMOKE_READS_REGISTRY || …`
  (`build-registry.mjs:1509-1517`), so every entry is "e2e covered" because `smoke.mjs` imports the
  registry; `e2eContent` is "the route appears as a key in `smoke.mjs`" (`:342-344`); Arabic, RTL
  and tablet are VERIFIED when `ci.yml` *contains the text* `npm run audit-arabic`,
  `e2e/rtl-layout.spec.ts`, `e2e/tablet.spec.ts` (`:1320-1404`); accessibility DONE when
  `a11y-inventory.spec.ts` loops the registry (`:1478-1500`). None of these reads a result.
  `STATUS.json` "arabicVerified 464 / tabletVerified 464 / axeSwept 464 / e2eCovered 464" is
  therefore a statement about configuration, not about runs. VERIFIED.
- **PRODUCTION_READY ≠ production-ready.** Given the above, the effective difference between
  TESTED and PRODUCTION_READY (`ladderRungOf`, `:2271-2286`) is that `mobile === 'DONE'` and the
  state heuristics pass. VERIFIED.
- Server suite: never completed on this tree (T07 not started); gates RB-03…RB-08, RB-14
  UNCHECKABLE. Typecheck state of app/server at HEAD: **NOT VERIFIED** here (T00 recorded 56 app /
  12 server errors at `0e43e52e8d`; T03/T04 "not started"); left to the build lanes.
- Browser evidence on the current commit: none attributable (golden record has no SHA).

### 4.3 The 57 orphan files, named and classified (VERIFIED, `orphans.out` + manual)

| Group | Files | Why orphaned |
|---|---|---|
| Stale inventory screen tree (the "inventory port" of A7/S0-14) — 16 files | `inventory/InventoryScreen.tsx`, `AddPartModal`, `InventoryBits`, `InventoryReportPanels`, `InventoryReportTable`, `ledger.ts`, `movementApi.ts`, `MovementDrawer`, `MovementHistory`, `movementKinds.ts`, `MovementModal`, `partFields.ts`, `PartsTable`, `PricingTab`, `RecordMovementModal`, `ReservationModal` | `InventoryScreen.tsx` is imported by nothing; the other 15 are imported only from inside this cluster. Committed in the T00 snapshot `0e43e52e8d` (`git log -- app/src/screens/inventory/InventoryScreen.tsx`). The routed inventory is `screens/feature/Inventory.tsx`. |
| Duplicate vehicle catalogue — 8 files | `workshop/vehicle-catalog/{american,german,index,japanese,korean,other,types}.ts`, `workshop/VehiclePicker.tsx` | Live code imports `@/data/vehicle-catalog` (`VehicleFields.tsx:13`, `VinAutofill.tsx:6`, `WorkshopCheckIn.tsx:15`, `BrandMark.tsx:2`); this copy is dead. Also from T00. |
| Public site sections — 9 + 1 | `public/sections/{CtaBanner,Hero,HowItWorks,LeadField,LeadOutcome,PartnerLogos,Testimonials,TrustBand,ValueProposition}.tsx`, `public/Marketplace.tsx` | Landing uses `./landing/homepage/Hero` instead (`Landing.tsx:6`). Marketplace is the unregistered design (BLK-009) and contains a fabricated priced catalogue. |
| Retired AI screens — 5 | `ai/AIAutomation`, `AIChatbot`, `AIChatbotAssistant`, `AIServiceAdvisor`, `SmartPartsRecommendations` | `RETIRED_AI_ROUTES` redirect to the assistant (`routes/index.tsx:756`). |
| Parts-network spec leftovers — 3 | `parts/PartsNetworkDashboardSpec`, `PartsNetworkIncomingRequests`, `PartsNetworkMyRequests` | superseded by `network/parts-network/*` |
| Auth helpers — 3 | `auth/AuthFormField`, `firstRun.ts`, `OneTimeCodeInput` | unreferenced (possibly left by the demo-login removal; INFERRED) |
| HR — 3 | `hr/payroll-modals`, `staff-modals`, `StaffGap` | unreferenced |
| Admin — 2 | `admin/SettingsShell`, `useSystemIntegrations.ts` | unreferenced |
| Feature kit — 2 | `feature/FeatureLayouts.tsx` (unreferenced), `feature/layouts.ts` (test-only) | |
| Other — 4 | `dashboard/OperationalDashboard`, `registry/registryShared`, `workshop/delivery-parts`, `workshop/ScheduleTimeline`, `workshop/workshop-qc-parts` | unreferenced |

Total 16+8+10+5+3+3+3+2+2+5 = 57. (Counts: `{"IMPORTED":21,"TEST-ONLY":1,"UNREFERENCED":35}`; the
21 "IMPORTED" are imported only by other orphans — my script's "imported by" hits on `Hero`,
`ledger`, `types` and `vehicle-catalog/index` were name collisions with different files, checked
by hand.) Not in the list but also dead: `workshop/ControlTracker.tsx` (R-04).

## 5. Defects and risks

| ID | Sev | Finding | Evidence | Tag | Suggested fix |
|---|---|---|---|---|---|
| L01-01 | HIGH | Release record is stale and uncertifiable: gates 2026-10-27, drill 2026-10-05 at 79/156 migrations, golden record without SHA, CI unverified | `RELEASE_GATES.json` generatedAt; `BACKUP_RESTORE_DRILL.json` ranAt; `GOLDEN_PATHS.json` keys | VERIFIED | Run A2/A3/A6 on one commit; regenerate gates |
| L01-02 | HIGH | Registry ladder overstates proof: Arabic/RTL/tablet/axe/e2e "verified" are inferred from CI-file text and test-file presence | `build-registry.mjs:1320-1404, 1478-1517` | VERIFIED | Feed rung evidence from run artefacts (Playwright JSON, audit-arabic output) tied to a SHA |
| L01-03 | MEDIUM | BLK-004 CRITICAL and BLK-013 HIGH are false positives (7 screens read real APIs) — a CRITICAL blocker that misdirects work | §6 R-01, R-02 | VERIFIED | Teach `BESPOKE_APIS`/detector the accessors (`dailyCloseApi`, `notificationPreferencesApi`, `financeReports`, `useGeneralLedger`, `useQuery` in SystemStatus, AccountingConfig children, ReportExport fetch) |
| L01-04 | MEDIUM | Fabricated data in a still-shipped component: ControlTracker hard-codes 6 bays, 2 approvals, `+1` fudges | `app/src/screens/workshop/ControlTracker.tsx:60-92` | VERIFIED | Delete it (unrouted) or bind to real collections |
| L01-05 | MEDIUM | REG-07 card payment has no UI: checkout/confirm endpoints are server-only | `server/src/routes/payments.ts:326,426`; no caller in `app/src` | VERIFIED | Wire `CustomerApp.Orders`/Payments to checkout once Moyasar is configured, or remove the step from the journey |
| L01-06 | MEDIUM | DECISIONS.md lists D-214…D-221 as both DECIDED and OPEN | `DECISIONS.md:68-83` | VERIFIED | Remove the stale OPEN rows |
| L01-07 | MEDIUM | 143 of 225 DATA_BACKED screens have no named owner (C1) | `flags.out` owners | VERIFIED | S3-00 |
| L01-08 | MEDIUM | CAPABILITY_REGISTRY omits 2 routed screens (462 vs 464) | `cap-stats.out` | VERIFIED | Regenerate; add `Supplier-Bill-Detail`/`Purchase-Order-Detail` to a capability |
| L01-09 | LOW | Stale provider names to users and in ledgers: blocked screen "Stripe Payment Processing"; baseline gap cites Stripe/Twilio | `feature/definitions/vehicle-service.ts:247`; `REQUIREMENTS_BASELINE.json` BL-GAP-PROVIDERS | VERIFIED | Rename to the configured gateway (Moyasar) |
| L01-10 | LOW | 57 dead files incl. two duplicate trees (inventory, vehicle catalogue) committed in the T00 snapshot | §4.3 | VERIFIED | Delete after owner review (T25) |
| L01-11 | LOW | `SCREEN_REGISTRY.json` is a 2026-09-16 artefact (373 files; `find app/src/screens -name "*.tsx" \| wc -l` → 627) | file header | VERIFIED | Regenerate or retire |
| L01-12 | LOW | Stale ledgers: DEF-094 open though fixed; FINDINGS untouched since 2026-09-22; RISK R-02 outdated | as cited | VERIFIED | Close with evidence |

## 6. Record versus code

| # | Record says | Code says | Tag |
|---|---|---|---|
| R-01 | `MOCK_ONLY` for `D-Accounting-Config`, `D-Daily-Close`, `D-Report-Export`, `D-Notification-Settings`, `D-System-Status` (STATUS `mockOnly: 5`, BLK-004) | DailyClose `useQuery` on `dailyCloseApi` (`finance/DailyClose.tsx:2,102`); NotificationSettings `useQuery/useMutation` on `notificationPreferencesApi` (`settings/NotificationSettings.tsx:77-88`); SystemStatus two `useQuery` (`admin/SystemStatus.tsx:76,81`); AccountingConfig mounts six config tabs each "read from and written to its own endpoint" (`accounting/AccountingConfig.tsx:1-20`); ReportExport `fetch(…/export)` (`finance/ReportExport.tsx:111`) — its docblock says rows come "from the fixtures, without one" (mock mode) | VERIFIED |
| R-02 | `NO_BACKEND` for `F-146 /general-ledger`, `F-148 /trial-balance` (BLK-013) | Barrel maps them to real components (`screens/domains/accounting.ts:28-29,81-82`; routed at `routes/index.tsx:371-372`); `GeneralLedger.tsx:17,82` reads `useGeneralLedger` → `GET /accounting/reports/general-ledger`; `ReportGap` only when `financeReports === null` | VERIFIED |
| R-03 | `renderedWithoutAssertion: 3` (`D-EstimateApproval`, `D-WaitingRoomBoard`, `D-SharedVehicleHistory`) | custom smoke block `scripts/smoke.mjs:2330-2361`; tests `tests/component/public-estimate-approval.test.tsx`, `tests/component/shared-vehicle-history.test.tsx`, `e2e/live/estimate-approval.spec.ts`, `tests/component/workshop-floor.test.tsx` | VERIFIED (presence, not pass) |
| R-04 | ControlTracker is not an orphan, not registered | Mapped in `APP_SCREENS` (`routes/index.tsx:146`) but absent from generated `screens.ts`, so `SCREENS.map` (`:771`) never routes it: unreachable, and still fabricating | VERIFIED |
| R-05 | `e2eCovered/axeSwept/tabletVerified/arabicVerified = 464` | derived from file text, not runs (L01-02) | VERIFIED |
| R-06 | Position §1: CAP-WORKSHOP 44 screens, CAP-PLATFORM 54, totals 439 | Now 51 / 56, 462–464 (registry grew; e.g. routed-only entries 25) | VERIFIED |
| R-07 | Position §4 #4: native screens are the only real MVP gaps; Profile/RolesPermissions/user-settings exist | still true, yet the 2026-11-12 matrix still lists all of them as "MVP GAP" | VERIFIED |
| R-08 | `GOLDEN_PATHS.json` "23/23" is the MVP proof | contains none of GP-MVP-01/02/03 by id; dated 2026-11-07; no SHA | VERIFIED |
| R-09 | `MVP-16-OPEN-WORK.md` "DONE"; §3.3 "PostgreSQL is down — the server suite cannot run" | DONE for honesty work (catalog, `0108` constraint, badge — not re-tested here); the suite claim is environment and still true (Docker not running, per briefing) | INFERRED |
| R-10 | v5 handoff: "Wave 0 effectively closed" | DEF-091 (CI never starts) opened after that, still open; no green CI run is recorded in `project-control` | VERIFIED (ledger), NOT VERIFIED (CI) |
| R-11 | `DOCS_INDEX.md` says MASTER_REGISTRY has 462 screens | MASTER has 464 entries | VERIFIED |
| R-12 | Requirements baseline: providers Stripe/Twilio | code: Moyasar (`server/src/integrations/center/adapters.ts`), Unifonic (`server/src/integrations/messaging.ts`) | VERIFIED |

## 7. Plans versus reality, and the 2026-11-10 open items

### 7.1 Position items A1–A7, B1–B8, C1–C5, D

| Item | Status today | Evidence |
|---|---|---|
| A1 commit + push + CI | **Changed / partial.** Committed and pushed on `feature/port-16-boards` (origin at `1f32e00705`; HEAD 1 ahead). CI result NOT VERIFIED; DEF-091 open. | `git rev-parse origin/feature/port-16-boards` |
| A2 full server suite | **Open.** T07 "not started"; RB gates still UNCHECKABLE. | plan `:361-382`; `RELEASE_GATES.json` |
| A3 restore drill at current schema | **Open, worse.** Last drill 2026-10-05, 79 migrations; tree now 156 files; 40 days old vs 30-day cadence. | `BACKUP_RESTORE_DRILL.json` |
| A4 RB-10 / RB-09 | **Open.** RB-09/RB-10 FAIL in the 10-27 record; DEF-093 open; T10/T11 not started. | ledgers |
| A5 coverage gate in CI | **Open.** `app/package.json:29` has `coverage`; `ci.yml` mentions coverage only in a comment (line 97). | `grep -n coverage .github/workflows/ci.yml` |
| A6 golden record SHA | **Open.** No SHA field. | `GOLDEN_PATHS.json` |
| A7 discard stale checkout, port inventory | **Changed — resolved the opposite way.** The stale files were committed in the T00 snapshot; the inventory cluster is now 16 dead tracked files; typecheck errors moved into tracked files (T00 record). | `0e43e52e8d`; §4.3 |
| B1 ControlTracker | **Changed.** Fabrication remains in code but the screen is unrouted (R-04). | `ControlTracker.tsx:60-92` |
| B2 register the 16 routed screens | **Mostly closed.** 25 routed-only entries now registered (`/quotes`, `/floor-board`, `/gate-pass`, …); `/inbox` and `/inbox/:conversation` (bare-string table, `routes/index.tsx:739`) and `Observability` (`:484`, by name) are not registry entries. | `flags.js`-style query; `build-registry.mjs:2018-2031` |
| B3 localise server errors | **Open.** `HttpError` supports `messages: {en, ar}` (`server/src/http/errors.ts:18`) but only 6 call sites pass it (`git grep -nE "messages: \{" -- server/src \| wc -l` → 6) against ~1,158 error-constructor calls. | |
| B4 token redaction + rate-limit key | **Partial.** Logger strips the query string and redacts PII paths (`server/src/logger.ts:35,50`); path-segment tokens not checked here. Rate limiter keyed `orgId:ip` (`server/src/app.ts:528`), not by principal — two users of one org behind one IP still share a bucket. | lane06 owns depth |
| B5 `GET /organization`, dedupe `publicPrincipal` | **Open, documented.** Route deliberately ungated (`organization.ts:67-73`, "S0-T13"), returns VAT/CR to any authenticated principal including portal scopes; two `publicPrincipal` exports remain (`db/tenant.ts:138`, `services/approval-link-service.ts:387`); ten `requireStaff` copies (S1-B3). | |
| B6 declare 0149 index | **Closed.** `schema.ts:3177`. Index-presence parity check (S1-B8) not verified. | |
| B7 gov docs + PDPL classes | **Partial.** `docs/gov-access/driver-licence-and-iqama.md` and `vehicle-driver-documents.md` exist; `zatca-discount-treatment.md`, `labour-systems.md`, `README.md` still missing while `REGISTER.md:12,56,74` cite them. | `ls docs/gov-access` |
| B8 opening-balances screen | **Open.** No app file references `opening-balances` (`git grep -l "opening-balances" -- app/src` → none); API `server/src/routes/opening-balances.ts` exists. | |
| C1 owners + climb 219 | **Open.** 225 DATA_BACKED, 143 without a named owner; ladder moved 26→33 PR, 64→68 TESTED since 11-10. | |
| C2 journeys on staging | **Open.** No staging run recorded; DEF-092 (staging secrets truncated) open. | |
| C3 success states | **Open, small progress.** 85 → 93 `hasSuccessState`. | STATUS.json |
| C4 SA-MVP-SCOPE-001 | **Open.** PROPOSED — PENDING OWNER APPROVAL. | `MVP_SCOPE_AND_ACCEPTANCE.md:9` |
| C5 26 untested bespoke endpoints | **Changed.** API registry now reports 1,319/1,511 endpoints with a matched test; every journey endpoint has one. The specific 26 were not re-enumerated here (NOT VERIFIED). | `API_REGISTRY.json` totals |
| D externals | **Open (by nature).** ZATCA `off`, Moyasar/Unifonic unconfigured, telematics/CV/ML external; 31 BLOCKED screens. | `MVP_JOURNEY_MANIFEST.json` providers (`status: NOT_ASSESSED`) |

### 7.2 v5.0 build plan (`docs/SALIS_V5_BUILD_PLAN.md`)

| Item | Status | Evidence |
|---|---|---|
| G0-1 RLS initplan | done (per handoff; migration `0086`) | `SALIS_V5_HANDOFF.md:37` (not re-run) |
| G0-2 client account/profile tests | done per handoff (not re-run) | `:38` |
| G0-3 control artefacts agree with CI | **not met** — gates 10-27, CI unverified | |
| G0-4 full CI runs | **not met** — DEF-091 | |
| WS1 labour economics | **partial**: pure rules `packages/contract/src/rules/labour.ts` (exported, `rules/index.ts:34-35`) used by `routes/fleets.ts` and `routes/technician-leaderboard.ts`; `canned_jobs.standard_minutes` (`0118`); job time entries. **No** `time_guide`, `labour_ledger`, per-technician cost table, or margin report (`grep CREATE TABLE … labour\|time_guide` → only legacy `diag_labour`). | |
| WS2 job guides & tools | **partial**: tool register/checkout/requests (`workshop_tool_requests`, `routes/workshop-tools.ts`); no job-type ↔ tool requirement / job-guide content table found. INFERRED. | |
| WS3 registration state machine | **done (structure)**: `0114_business_registration.sql` (applications, licences, verification states), `routes/registration.ts`; org kinds `garage, fleet, insurer, parts_store, supplier` (`contract/entities/organization.ts:31`). Browser e2e per kind NOT VERIFIED. | |
| WS4 insurer tenant & claims | **partial**: insurance claims, supplements, repair authorizations, case events, providers tables; insurer is an org kind. Insurer-tenant case inbox across tenants not verified. | |
| WS5 fleet contracts & benefits | **partial**: `0100_fleet_contract_versions` (versions, tiers, decisions); eligibility-at-transaction and benefit redemption not found. INFERRED. | |
| WS6 B2B parts lifecycle | **not built as specified (by decision)** — single-tenant network (`0024` header). | |
| WS7 Mini ERP decision/ADR | **decided (module) but no ADR**; `docs/ADR/` has 0001–0022, none on Mini ERP. | `SALIS_V5_HANDOFF.md:13` |
| WS8 integrations | **not started (external)**. | |
| WS9 documents & branding | **partial**: `document_templates` table, `docs/gov-access/branded-documents.md`. Visual regression per template not found. | |
| Phase 6 customer app on live data | **largely done**: 10/11 data-backed. | |
| Phase 7 readiness | **not started**. | |

### 7.3 Remediation plan (`plans/full-repository-remediation.md`, 27 tasks)

T00 **done** (`:87`); T01 **partial** (`[x] in progress`, two bullets open; `:179-242`); T02–T26
**not started** per their own status boxes. Code evidence beyond the boxes: T02's problem is
reported resolved by T00 (check-migrations PASS) though T02 is still unchecked; T08's subject is
unchanged — `loadAccessPolicy` still returns `DEFAULT_ACCESS_POLICY` on any read error
(`server/src/security/user-access.ts:122-124`), `loadUserGrants` returns no grants (`:149`).
T14: `SpecScreenResolver.tsx` and `PendingScreen` still exist (`FeatureScreenRoute.tsx:24`), but
STATUS reports `placeholder: 0`. T25: the 28 root shell fragments are still present (untracked
`!reg.has(i)))`, `'`, `({id`, `22`, `workflow`, … in `git status`).

### 7.4 2026-11-10 sprint and blitz plans

The blitz report (`SalisAuto-Blitz-Report-2026-11-10.md`) does not exist
(`ls SalisAuto-Blitz-Report*` → none); `audit-2026-11-10/proof-plan.json`/`unregistered.json`
were not checked for (NOT VERIFIED). Sprint items: **S0** — S0-01/02 changed (other branch, pushed),
S0-03…S0-08, S0-10…S0-12 not done, S0-09 not verified, S0-13 reversed (committed), S0-14 no recorded
decision. **S1-B** — B1/B2/B3 open (§7.1), B4 open (`feature-flags.ts:112` ungated), B5
partially (the unique index exists; route-level 23505 mapping not verified), B6 open
(`server/src/ai/tools.ts:219` still sums `Math.round(qty × unit)` per line), B7 not verified,
B8 not verified, B9 done. **S1-C** — C1/C2 changed (unrouted), C3 mostly done, C4 done (#264),
C5 not found (no `document.title` in `AppShell.tsx`), C6 partial (`InspectionEvidence.tsx:280`
has an `onKeyDown`), C7/C8 not checked. **S1-E** — E1 partial, E2 changed (org+ip), E3 partial,
E4 open, E5 open, E6/C9–C11 open (6 bilingual sites). **S1-G** — G4 open (D-160 OPEN); G1–G3
not checked. **S2** — S2-01…05 open (no opening-balances screen), S2-06 native decision not
recorded, S2-07…09 not verified, S2-10 small progress (+8 success states), S2-11/12 not done.
**S3–S6** — not started (owner column unfilled; no staging; no mobile builds).

### 7.5 MVP-16 open work

§1–§2, §4, §6: **done** as recorded (not re-tested). §3.1 vendors: open (external). §3.2 live OBD
adapter: open (designed only, §5.1). §3.3 server suite: open. §3.4 RB-10: open. §4 "still open"
bundle divergence: open by design. §5.1/§5.2 optional: not started.

### 7.6 Completion estimate (method stated)

Method (`estimate.js`): product screens only (403; REFERENCE and BLOCKED excluded), each weighted
by rung — DATA_BACKED 0.6, TESTED 0.8, PRODUCTION_READY 0.9 (capped below 1.0 because its Arabic/
RTL/tablet/axe evidence is config text, not a run), content-only IMPLEMENTED 0.8 (the ladder cannot
raise it), the 7 registry false negatives 0.6, any other IMPLEMENTED 0.4. A second column gives the
share at TESTED or above. Neither measures endpoint quality, the server suite or release — those
are separate gates scored at 0 below.

| Capability | Product screens | Weighted | TESTED+ |
|---|---:|---:|---:|
| WORKSHOP | 49 | 71% | 41% |
| CUSTOMERS | 5 | 60% | 0% |
| VEHICLES | 14 | 61% | 7% |
| INVENTORY | 11 | 66% | 27% |
| PROCUREMENT | 15 | 66% | 27% |
| BILLING | 11 | 60% | 0% |
| ACCOUNTING | 40 | 63% | 13% |
| HR | 20 | 74% | 65% |
| CRM | 25 | 66% | 24% |
| REPORTING | 18 | 66% | 22% |
| GOVERNANCE | 8 | 68% | 25% |
| PORTALS | 40 | 70% | 45% |
| AI | 13 | 62% | 8% |
| PLATFORM | 50 | 70% | 38% |
| IDENTITY | 30 | 78% | 0%* |
| WEBSITE | 43 | 79% | 0%* |
| CUSTOMERAPP | 11 | 72% | 45% |
| DESIGNSYSTEM | 0 (reference) | — | — |
| **Product** | **403** | **69%** | **25%** |

\* ladder artefact (content-only screens cannot climb).

Product-level, three honest numbers: **built ≈ 97%** (every product screen except the 2 native
build-fact screens and the one owed mobile layout renders real reads or legitimate content);
**proven ≈ 25%** at the static TESTED rung, **0% browser-proven on an attributable commit**;
**shipped 0%** (no certifiable gate set, CI unverified, scope unsigned). The 69% weighted figure is
the defensible single number for "how much of the delivery work is done"; the remaining 31% is
almost entirely proof, ownership and release, not features — except the named feature gaps:
opening-balances UI, card-payment UI, v5 labour ledger/job guides/Mini ERP, cross-tenant B2B (by
decision), and the 31 external-dependency screens.

## 8. What remains (ordered)

1. **Make one commit attributable** — confirm CI actually runs (DEF-091), full server suite on
   PG16 (A2/T07), regenerate gates (T26 prep). L. Blocks every release claim.
2. **Restore drill at 156 migrations** (A3). M. Blocks RB-12.
3. **Fix the registry detectors** (L01-02/03): bespoke accessors, run-based evidence for
   Arabic/RTL/tablet/axe, golden record with SHA, add the 2 missing capability mappings. M. Blocks
   honest ladder numbers and closes BLK-004/012/013.
4. **Sign SA-MVP-SCOPE-001 and the requirements baseline** (C4); provider substitutions
   Stripe→Moyasar, Twilio→Unifonic. S (human). Blocks pilot scope.
5. **Name owners for the 143 un-owned DATA_BACKED screens and climb them** (C1/S3–S4). L.
6. **Run GP-MVP-01/02/03 on staging, AR+EN, desktop+mobile** (C2) — needs DEF-092 fixed. L.
7. **Close the journey gap**: card checkout UI (REG-07) or drop it from MVP. M.
8. **Opening-balances screen** (B8/S2-01…05). M.
9. **Security items in this lane's view** (B3 localisation 6/~1,158, B4 rate-limit by principal,
   B5 `/organization`, T08 fail-open) — owned by lane06. M each.
10. **Ledger hygiene**: DECISIONS duplicates, DEF-094, FINDINGS/RISK refresh, stale
    SCREEN_REGISTRY, three missing gov docs. S.
11. **Delete dead code** (57 orphans + ControlTracker) after owner review. S.
12. **v5 Wave 1 remainder**: labour ledger tables + margin report, job guides/tool requirements,
    Mini ERP ADR. L. Blocks v5 Phase 1.

## 9. Coverage statement

**Examined:** the briefing and all seven named source documents in full, plus the sprint and blitz
plans; `STATUS`, `MASTER_REGISTRY` (all 464 entries via scripts), `CAPABILITY_REGISTRY` (all 18),
`API_REGISTRY` (totals + every journey endpoint), `SCREEN_REGISTRY`, `GOLDEN_PATHS`, `BLOCKERS`,
`DEFECTS`, `FINDINGS`, `RISK_REGISTER`, `DECISIONS.md`, `REQUIREMENTS_BASELINE`, `RELEASE_GATES`,
`BACKUP_RESTORE_DRILL`, `mvp/MVP_JOURNEY_MANIFEST.json`, `MVP_GAPS.json`,
`MVP_CAPABILITY_MATRIX(.csv, _COUNTS.json)`; the relevant parts of `app/scripts/build-registry.mjs`
(classification, ladder, state/data/test/i18n detectors); `routes/index.tsx` routing; 67 screen
files (55 stratified + 12 flagged/targeted); all 57 orphan files' importers; all 33 journey steps
and 89 unique endpoints; targeted code for each plan item cited.

**Not examined, and why:** test suites were not run (assigned to lanes 08/09); typecheck not run
(other lanes; would exceed the static-check budget); CI status could not be read (`gh` not
authenticated); staging/production not contacted (forbidden); endpoint behaviour beyond existence
and test-file presence (lane02); the 26 specific untested endpoints of C5 were not re-enumerated;
`audit-2026-11-10/` lane reports and its proof/unregistered JSON were not read; sprint items
S0-09, S1-B7/B8, S1-C7/C8, S1-G1–G3, S2-07…S2-09 not checked; DEF-013 Arabic strings not
re-checked; 397 of the 464 screens were not opened individually (their claims rest on the
generator, whose detectors I read and sampled). The registries are dated 2026-11-12 and HEAD has
moved two commits since; claims about registry numbers are about that generation.
