# MVP-10 — Evidence: critical MVP endpoint and lifecycle verification

> **Status after the third session (2026-10-25, ~17:40 +0300): the measurement this task exists to produce is now complete — 89/89 journey endpoints reach their handler, 0 auth-only, 0 untouched.** Sessions one and two could not finish it (70/89 and 80/89) because nine suites were failing on this tree. Those nine are repaired and green. **The outcome below stays NEEDS_HUMAN**, and it is the same three reasons as before — none of them was closed by the third session, and none is an agent's to close. The new work, the corrections it makes to §5.2, and what remains open are in **§12**, which is additive: nothing in §1–§11 was deleted or rewritten.

**Outcome: NEEDS_HUMAN.** The verification work is complete and reviewable. Three things are not an agent's to decide: the orchestrator's child-task list (`API-001..API-097`, `LIFE-001..LIFE-040`) is not present in the brief or anywhere in the repository; the rejection path of the assignment lifecycle is refused by a row-level-security policy and its repair is a security change with no allocated migration range; and the MVP scope ledger has drifted 145 endpoints behind the current registry. No production behaviour was changed to guess at any of them.

**Update, 2026-11-03:** the second of those three is settled. The owner authorised the migration number, and the RLS repair landed as `server/drizzle/0146_job_cards_release_clause.sql` — see the FIXED note in §5.1, which also corrects the fix shape §10.2 had recommended. The child-task list and the ledger drift are still open.

**Release SHA: `6bc9b601ded951e609e62ba8aff4f144e753be7e`** (`main` + a merge commit). The working tree also carries other lanes' uncommitted work, named in §5.2 and §7.1.
**Environment:** Windows 10.0.26300, PowerShell 5.1, Node v24.20.0, npm 11.19.0, PostgreSQL 16 on `localhost:55432`. That instance was fresh (only `postgres`/`template0`/`template1`); this task created the empty `salis_auto` database the suite's global setup expects. The test harness drops and rebuilds its own database from the committed migrations for every file.
**Test mode:** fixture and real-Postgres integration only. No provider, government or payment endpoint was called. `ZATCA_MODE` defaults to `off`.
**Recorded:** 2026-10-25, +0300.

---

## 1. What the brief asked for, and what it was possible to execute

The brief says "Execute API-001 through API-097 child tasks below" and "LIFE-001 through LIFE-040 child tasks below". **No list follows, and neither identifier range exists in the tree.** A repository-wide search finds `API-001` only as `SEC-API-001` in an archived security-testing plan, and `LIFE-001` nowhere at all. The attachment is the brief itself, not the backlog.

Rather than invent 137 task descriptions, this task reconstructed the two inventories the ranges were evidently derived from — from the signed MVP manifest and the lifecycle registry — and executed the verification those tasks exist to produce:

| Lane | Source of the inventory | Size | Recorded in |
|---|---|---:|---|
| API | Every unique `method + path` named by a step of `MVP_JOURNEY_MANIFEST.json` | **89** endpoints (105 step references) | §2, §3 |
| LIFE | Every `STATE_SET_ONLY` machine in `STATE_MACHINE_REGISTRY.json` — a state enum with no declared transition table | **41** machines | §6 |

The numeric IDs remain **unmapped** until the orchestrator supplies its list. Every result below is recorded against the endpoint or machine it belongs to, so the mapping is mechanical when the list arrives. This is the first thing that needs a human (§10).

**Prerequisite evidence was checked, not assumed.** `MVP-02.md` exists and its reconciliation was green when written. `MVP-07.md`, `MVP-08.md` and `MVP-09.md` **do not exist**. MVP-08's adversarial isolation suite (`server/tests/loop-tables-isolation.test.ts`, 78 tests over six workshop tables) is **untracked and does not typecheck**; it reports 78 skips, not 78 passes. So the RLS half of MVP-08 has no runnable evidence on this tree, whatever the queue order says. MVP-02's own reconciliation test is now red for a separate reason: the registry grew from 1,278 to **1,423** endpoints after the freezes, leaving 145 unclassified (§5.3).

## 2. API lane — classification against the signed manifest

The manifest names 89 unique endpoints across the three journeys:

| Journey | Endpoints named |
|---|---:|
| GP-MVP-01 Individual → Garage | 30 |
| GP-MVP-02 Full garage cycle | 44 |
| GP-MVP-03 Garage → Supplier | 28 |

By method: 34 `GET`, 51 `POST`, 4 `PATCH`. **No `DELETE` is named by a journey**, so "destructive write" in the MVP sense means a status move that voids, cancels or settles — not a row deletion.

Each endpoint was classified by the risk class the brief prioritises — financial, stock, identity, destructive/terminal — from its path and the manifest step that names it:

| Class | Endpoints | Examples |
|---|---:|---|
| FINANCIAL | 15 | `POST /invoices/:id/issue`, `POST /invoices/:id/payments`, `POST /accounting/supplier-bills/:id/post`, `POST /gateway-payments/:id/confirm` |
| STOCK | 23 | `POST /inventory/:id/movement`, `POST /procurement/purchase-orders/:id/receive`, `POST /parts-network/quotations/:id/accept` |
| IDENTITY | 1 | `GET /staff-schedules` (the only journey-named identity read; auth/session endpoints are frozen under CAP-IDENTITY but are not named by a journey step) |
| **Critical subtotal** | **38** | |
| Lifecycle/approval, non-critical | 6 | e.g. `POST /procurement/requisitions/:id/submit` |
| Ordinary reads and writes | 45 | |

All 89 resolve to a registered API row with a permission module, a tenant scope and at least one declared test — except two.

### 2.1 The gap the static registry hid

| Endpoint | Registered tests before this task | Runtime hits before this task |
|---|---:|---|
| `GET /api/v1/jobs/:id/assignment` | **0** | **none** |
| `POST /api/v1/jobs/:id/assignment/respond` | **0** | **none** |
| `POST /api/v1/jobs/:id/assignment/answer` (same feature, not named by a journey) | **0** | **none** |

`POST /jobs/:id/assign` has a suite (`tests/jobs-assign.test.ts`, 12 tests) and it exercises only the offer's creation. The technician's answer — accept, reject, request a change — and the office's reply had no test at any layer: no server test, no app component test, no golden path. Searched `server/tests`, `app/tests`, `app/e2e` for the path strings; the only references are the screen's `api.ts` calls. A route no test calls is a route whose guards are asserted only by reading them.

## 3. API lane — runtime coverage, measured

The server suite was run with the repository's own endpoint instrumentation (`ENDPOINT_COVERAGE=1`, `tests/endpoint-coverage.setup.ts`). Coverage here means a request matched the route pattern; the verdict strengthens that to **what status it answered**, because a route only ever refused at 401 is not meaningfully covered.

**What was measured.** The full suite is 282 files and takes roughly 90 minutes. Two full attempts were made and neither completed: the first was the coverage script failing to launch `npx` on Windows (§4.2); the second reached **116 of 282 files**, of which **49 were skipped** after another process reset the shared `salis_auto_test` database mid-run, and the host then terminated the process. A separate **51-file chunk of the manifest's own acceptance files** ran to completion (§8). The numbers below aggregate the endpoint hits from those runs (65 hit files); they are not a full-suite percentage and are not presented as one.

| Verdict | All 89 | Critical 38 |
|---|---:|---:|
| Exercised to a 2xx | **70** | **35** |
| Never hit in these runs | 17 | 3 |
| Only refused 401/403 | 1 | 0 |
| Only refused 4xx (no happy path) | 1 | 0 |

- **The 17 not hit all have registered tests elsewhere**; they were not reached because their file was outside the chunk or its `beforeAll` failed. The three critical ones are reads: `GET /invoices` (13 registered tests), `GET /payments` (3), `GET /staff-schedules` (1). Two of those suites were among the 0138 casualties (§5.2). None of the 17 is untested by the repository.
- **Auth-only:** `PATCH /vehicles/:id` was exercised only to a 403 in these runs; its own suite lists three tests, so this is a measurement limit, not a claim that the success path is unasserted.
- **Refusals-only:** `POST /inspection-media` answered 400/403 only in these runs; the DVHC suite that uploads a real multipart body was not in the chunk.
- **The two endpoints that had no test at all are now exercised to 2xx** by the new suite in §4.1.

### 3.1 Controls checked, endpoint by endpoint

| Control | Result |
|---|---|
| `requirePermission(...)` | Every journey endpoint resolves to a `permissionModule` in `API_REGISTRY.json`; the bespoke routes read at source carry the call before the body is parsed (`invoices.ts:875`, `inventory.ts:70`, `payables.ts:345`, `job-assignment.ts:201,216`). |
| Tenant scope / RLS | All 89 declare `org_id` RLS scope. The new assignment suite asserts a neighbour organization gets **404, never 403**, on both the read and the answer, and a manager of another branch gets 404. It also found one RLS path that refuses a legitimate write (§5.1). |
| Integer money | Payment, invoice, supplier-bill and receipt paths compute in halalas (`paidHalalas`, `totalHalalas`, `amountHalalas`); no float path was found among the journey endpoints. |
| Audit | 46 of 55 journey writes are marked `audited: true` by the registry. Of the 9 marked false, four audit inside the helper they call — `settleInvoice` (`invoices.ts:1901,1914`), `bookMovement` (`inventory.ts:337,383`), `applyGatewayView` (`payments.ts:198`) — so the registry's flag is conservative for bespoke routes, not an audit hole. The remainder are the three public OTP routes and two operational records (timer stop, reservation) that are themselves the record. |
| SOD | Procurement approvals run through `approveStep` (`workflow/runner.ts`), which refuses a caller who already signed an earlier step (`:577-613`); inventory issue/adjust is separated through `requireSodClear` (`inventory.ts:245-253`). |
| Lifecycle | Every journey write that moves a status resolves to a declared table or an explicit guard; see §6. |

## 4. What this task changed

### 4.1 New runtime coverage for the assignment answer

`server/tests/job-assignment-response.test.ts` — **19 tests** (16 cases, one expanded across four roles), all against a real Postgres through the seeded harness:

- the offer read: `null` before assignment; the live offer after; internal ids (`userId`, `offeredBy`, `supersededAt`) are not presented;
- accept: `offered → accepted`, both audit sides, the technician stays on the card;
- reject: a missing reason is the business sentence (422); the reject-with-reason path is marked **expected failure** because of the policy defect in §5.1;
- request a change: missing reason refused; the technician stays assigned; the assigner's answer records the text and re-offers; the technician then accepts; an answer with no open change request is 409;
- identity: a manager who is also a technician is refused **403** on another technician's offer; a manager with no technician record is refused **422**;
- RBAC: `qc`, `accountant`, `frontdesk`, `hr` are 403 on the answer; `hr` is 403 on the read;
- tenant/branch: a neighbour owner gets 404 on read and answer; a manager of another branch gets 404;
- history: a reassignment supersedes the old offer (still readable, `superseded_at` set) and only the live offer is presented; the new technician can accept.

This is CYC-07/CYC-08 of the manifest, including the failure states the manifest lists for CYC-08 that are reachable without the rejected-write path: a second open assignment is refused by the unique index, and branch scope narrows the read.

**Result:** `npx vitest run tests/job-assignment-response.test.ts` → **1 file passed, 18 tests passed + 1 expected fail (19), exit 0, 47.7 s.**

### 4.2 The coverage instrument itself was broken on Windows

`server/scripts/endpoint-coverage.ts` spawned `npx` without a shell. On Windows `npx` is `npx.cmd`, so `spawnSync` returned `status: null` and the script reported **0 of 1,419 routes covered** — a report that reads like a tested-and-uncovered codebase rather than a failed launch. One line now sets `shell: process.platform === 'win32'` with the reason written beside it. The measurement in §3 was taken by invoking vitest directly with the same instrumentation; the fixed script reproduces it.

### 4.3 No production code was changed

No route, schema, migration, contract entity, dependency, `.env` value or `BASELINE.json` edit. The only repository changes are the new test, the five-line coverage-script fix, the register note (§9) and this file.

## 5. Defects and risks found on the way

### 5.1 A technician cannot reject an assignment — `job_cards.r_own`, migration 0116 (CRITICAL, MVP)

Found by the new test, reproduced outside it, and traced to the policy:

- `POST /jobs/:id/assignment/respond` with `action: 'reject'` answers **403** with `error.code: forbidden`; the original Postgres cause is `42501 new row violates row-level security policy "r_own" for table "job_cards"`.
- The failing statement is the one that returns the job to the pool: `update job_cards set assigned_tech_id = null where id = … and version = …`.
- `0116` widened **only the WITH CHECK leg** of `job_cards.r_own` (`… OR assigned_tech_id IS NULL`). The **USING leg still requires the row to name the technician**. PostgreSQL re-checks the USING expression against the new row during the UPDATE, so the NEW row (`assigned_tech_id` NULL, `created_by` NULL) matches neither branch and the write is refused.
- Proof by isolation on a disposable test database: widening **only USING** with the same NULL clause makes the statement succeed; leaving USING alone fails even with `WITH CHECK (true)`. The migration's own comment argues the case for the WITH CHECK clause and does not notice the USING leg.

**Impact:** the CYC-08 failure state "a declined assignment returns the job to the advisor" does not work. The offer stays `offered`, the technician stays assigned, and the technician sees a 403 instead of a returned job. Accept and request-change are unaffected (they do not clear `assigned_tech_id`).

**Why it was not fixed here:** the repair is an RLS policy change. The smallest correct shape is per-command policies (a SELECT policy that keeps unassigned work invisible, and an UPDATE policy that admits the clearing write) or a `SECURITY DEFINER` unassign function; neither is a guess to make without a migration number range and a security review, and the tree already carries another lane's untracked `0137`/`0138`. Both options are written up in §10. Until then the test is marked `it.fails`, so the suite is green and the defect is visible rather than hidden.

**FIXED, 2026-11-03, by `server/drizzle/0146_job_cards_release_clause.sql`.** `tests/job-assignment-response.test.ts` → "returns the job to the unassigned pool in the same transaction" is a plain `it` again; with `0146` removed it fails 403, with it the route answers 200 and the job is unassigned. Two corrections to the analysis above, both measured rather than reasoned:

- **The mechanism is the `FOR ALL` declaration, not a re-check.** For a policy declared `FOR ALL`, PostgreSQL applies the USING expression to the new row of an UPDATE as well as to the existing one, and reports the refusal as *"new row violates row-level security policy"*. That is why the error named the very clause `0116` had just widened and the repair looked as though it had landed. §5.1's isolation result stands; the wording "re-checks the USING expression" understates it — USING is simply one of the two expressions an `ALL` policy applies to a new row.
- **Neither shape recorded in §10.2 was used.** The per-command split was written out in full and measured, and it fails one step further along: an UPDATE needs read access to the row it writes, so the SELECT policy is applied to the new row and refuses it with *"new row violates row-level security policy `r_own_select`"*. No arrangement of per-command policies lets a narrow-scope caller produce a row its own read policy hides. The `SECURITY DEFINER` alternative was not taken either: `0121`'s own note records this repository's preference against a definer function and scope elevation on the request path, and none is needed.

  What landed instead is one clause, in **both** halves of a single `FOR ALL` policy: `OR (assigned_tech_id IS NULL AND updated_by = (SELECT app_user()))`. A card that names no technician belongs, for reading and writing, to whoever last touched it; the release route already sets `updated_by` in the same UPDATE. It is narrower than §5.1's own "widening only USING with the same NULL clause", which would have made the entire unassigned pool readable by every own-scope technician. Measured: the pool stays invisible, a released card is not readable or writable by another technician, a card never held cannot be self-assigned, and a release that does not set `updated_by` is still refused `42501`. The clause replaces `0116`'s unconditional `OR assigned_tech_id IS NULL` on the WITH CHECK side, which only INSERT could reach and which `0116` itself recorded as adding nothing in practice. The migration's header has the full reasoning.

### 5.2 Other lanes' in-flight work makes unrelated suites red

| Finding | Evidence | Owner |
|---|---|---|
| **`inspection-findings.test.ts` 12 of 15 fail** | The untracked `server/drizzle/0138_ownership_reference_integrity.sql` adds `technicians_user_fk (org_id,user_id) → users`; the test seeds technicians with fabricated user ids that have no `users` row, so `freshJobForTech` raises a FK violation and every request fails fast. | the lane holding 0138 |
| **`inspection-findings.test.ts` 12 of 15 fail** | The `server/drizzle/0141_ownership_reference_integrity.sql` migration adds `technicians_user_fk (org_id,user_id) → users`; the test seeds technicians with fabricated user ids that have no `users` row, so `freshJobForTech` raises a FK violation and every request fails fast. | the lane holding 0138 |
| **`job-timer.test.ts` (10 tests) and `delivery-signoff.test.ts` (8 of 10) fail** | Same FK: both insert a technician with a fabricated `user_id`, so `beforeAll` (job-timer) or every write (delivery-signoff) is refused. | the lane holding 0138 |
| **`customer-registration.test.ts` 7 of 15 fail** | Same FK from the other side: teardown's `delete from users where email = …` is refused because the row is now referenced. | the lane holding 0138 |
| **`loop-tables-isolation.test.ts` reports 78 skips** | The file is **untracked** and does not typecheck (`Env` not exported, `org` missing from the scope map, `expectDeleteToMiss` undefined). A skipped RLS suite is not RLS evidence; the MVP-08 claim has no runnable proof on this tree. | MVP-08 lane |
| **`obd-live-bridge.test.ts` fails collection (0 tests)** | Untracked orphan; imports `liveObdBridge`, which `src/integrations/obd` does not export. Recorded by MVP-02 already; still present. | OBD lane |
| **`check-rls-coverage.ts` typecheck fails** | Modified by another lane; `staleExceptions` is not in `CoverageRecord`. | RLS-coverage lane |
| **`mvp-coverage-check.test.ts` typecheck fails** | Untracked harness written by the other MVP-10 worker in this shared tree; `covered` is not a key of its JSON type. | other MVP-10 lane |
| **`line-quantity.test.ts` 1 of 41 fails** | "returns the numeric text form to a raw read, which Number() maps exactly" — the raw read does not return the text form the test documents. Not reproduced in isolation here; recorded as a real failure of the suite on this tree. | unassigned |

These are not caused by this task: no app file, production route, schema or migration was edited. They are listed so the orchestrator can route them, and because a green gate cannot be claimed over them.

### 5.3 The signed MVP ledger is 145 endpoints behind the registry

`app/tests/mvp-scope-reconciliation.test.ts` fails twice on this tree:

- `reconciles screen and endpoint totals with the registries`: expected **1,423**, the ledger records **1,278**.
- `agrees with the generated capability registry, capability by capability`: `CAP-WORKSHOP` expected **275**, ledger records **225**.

`project-control/API_REGISTRY.json` now holds **1,423** endpoints while `MVP_SCREEN_CLASSIFICATION.json` still reconciles 1,278, so **145 endpoints added after the freeze are outside the signed MVP classification**. The journey manifest this task used was generated 2026-10-24 from the three journeys and remains internally valid, but the scope ledger it belongs to no longer matches the tree. Regenerating the matrix/ledger is the owning lane's decision (it changes the frozen scope); it was not done here.

### 5.4 The answer to a change request has no assigner check

`POST /jobs/:id/assignment/answer` requires `jobcards:e` and an open `change_requested` offer, but never compares the caller with `offer.offered_by`. The technician role holds `jobcards: 've'` (`packages/contract/src/rbac.ts:205`), so the technician who raised a change request can answer it themselves — re-offering the job to themselves and recording an `answer` they wrote. The route's own header says "Whoever made the offer is the one who must decide what happens next", so the code and its stated rule disagree. This is record integrity, not privilege escalation, and the right rule (only the assigner, or also a supervisor?) is an owner decision; it is not changed here (§10).

**Second route into the same question, 2026-11-03 (`drizzle/0146`).** Repairing §5.1 made a released job card visible to the technician who released it, which is what lets the clearing write happen at all. `POST /jobs/:id/assign` therefore now reaches that card: `technician` holds `jobcards: 've'`, which is what the assign route requires (`server/src/routes/workshop.ts:199`), and the per-garage role gate is inert unless `workshop.expectedDurationRoles` is configured (`roleMayAssign`, `server/src/routes/expected-duration.ts:70`). The reachable sequence, with no manager involved, is *reject with a reason → assign to self → accept own offer*, and the history then reads "offered by Khalid to Khalid, accepted" on top of a decline. Same class as the `/answer` case above, same owner decision, two routes. Verified by reading the grant table, the route and the gate; recorded rather than fixed, because forbidding a self-assignment is the owner's call and `0146` was authorised as an RLS repair.

If the answer is to forbid it, the narrowest shape is to refuse a self-assignment in `POST /jobs/:id/assign` when the resolved technician's `user_id` is the caller and the caller's scope is `own` or `assigned` — which mirrors what this section proposes for `/answer` and leaves a manager who is also a technician alone. The `0146` header carries the same note so a reader of the policy finds it there too.

**Adjacent, pre-existing, found while reviewing `0146`:** `server/src/ai/automation.ts:270` assigns a job card without calling `offerAssignment`, so an AI-assigned card carries no live offer and `POST /jobs/:id/assignment/respond` answers 404 — the technician can never decline it. Not caused by `0146` and not in its diff; the same shape as §5.1 in consequence (a decline that cannot happen) and worth routing with the two decisions above.

## 6. LIFE lane — all 41 state-set-only lifecycles classified

The registry holds 100 machines: 59 declare a transition table and are enforced by `checkTransition`/`assertTransition`; **41 are `STATE_SET_ONLY`** — a state enum with no declared table. Those 41 are the LIFE inventory. Each was classified by what the states *are*, then by whether the MVP freeze includes its capability:

| Class | Meaning | Count |
|---|---|---:|
| WORKFLOW | A business object moves between states over time; a wrong move is a business error | 17 |
| CONFIG_LIFECYCLE | A setting or asset state an operator switches, with no workflow route | 7 |
| CONFIG_ENUM | A classification/attribute value, not a process | 8 |
| RESULT_ENUM | The recorded outcome of one operation (a check, a run, a delivery) | 9 |
| **Total** | | **41** |

By scope: **22 MVP**, **2 MVP but flagged for the owner** (`F-190` franchise, `F-040` OEM subscriptions — `MVP_FREEZE.md` §2 marks both "flagged for owner confirmation"), **7 FULL_ONLY**, **8 OUT**, **2 OUT_FUTURE**.

### 6.1 The 10 MVP workflows all have a guard

| Lifecycle | Where the guard is | What it refuses |
|---|---|---|
| `jobPauseStatus` | `server/src/routes/job-timer.ts:490-491`, `:671`, `:711` | pausing a paused timer; deciding a pause that is no longer pending |
| `timeClockApprovalStatus` | `server/src/routes/time-clock.ts:625-626` | approving a punch that needs no approval or was already decided |
| `partWarrantyStatus` | `server/src/routes/part-warranties.ts:296`, `:308` | closing a fitted line; the conditional UPDATE makes a race a 409 |
| `workflowRunStatus` | `server/src/workflow/runner.ts:435`, `:507` | deciding a chain that is already settled |
| `vehicleChecklistStatus` | `server/src/routes/workshop-ops/vehicle-checklists.ts:156`, `:40-48` | answering a completed checklist; completing one with unanswered points |
| `storedItemStatus` | `server/src/routes/workshop-ops/vehicle-storage.ts:161`, `:164` | releasing an item twice; the fee is computed in the same transaction |
| `loanerAgreementStatus` | `server/src/routes/workshop-ops/loaners.ts:136-137` | returning a loan that is not out; a return odometer below the out reading |
| `toolStatus` | `server/src/routes/workshop-tools.ts:317-319` | checking out a tool that is not available |
| `toolRequestStatus` | `server/src/routes/workshop-tools.ts:363`, `:584`, `:628` | deciding/cancelling/fulfilling a request that is not pending |
| `gatePassStatus` | `server/src/routes/gate-pass.ts:181-194` | re-using a pass; the conditional UPDATE is the single-use guarantee |

No transition table was added for any of them: the guard exists, the business rule is stated in the route, and turning a working status check into a declared table would be a schema change with no new protection. The brief's instruction was to strengthen **only where business semantics require it**; none of the ten required it.

### 6.2 The two flagged workflows have no guard, and were left open

- `SM-FRANCHISE-franchiseStatus` (prospect → active → suspended → terminated) — `F-190` is inside CAP-PLATFORM CORE but flagged for the owner; no route moves it outside the generic writer.
- `SM-OEM-SUBSCRIPTION-oemSubscriptionStatus` (active/trial/expired/cancelled) — `F-040`, same flag.

Both are commercial lifecycles whose legal moves are an owner decision, not something to infer from state names. They stay **MVP_FLAGGED / open** (§10).

### 6.3 The non-MVP workflows stay open in the full backlog

`commissionLineStatus`, `referralStatus`, `fleetVersionStatus`, `insuranceRepairAuthStatus`, `insuranceSupplementStatus` are real workflows outside the frozen MVP (HR administration, CRM, fleet, insurance). They retain their `STATE_SET_ONLY` status and are listed here rather than silently marked complete. `tyreSetStatus` is an MVP asset lifecycle with no route and no declared move; it is recorded as CONFIG_LIFECYCLE with the open question in §10, not given invented transitions.

### 6.4 Full disposition list

| Machine | Class | Scope | Guard / disposition |
|---|---|---|---|
| `SM-AI-pendingActionStatus` | RESULT_ENUM | FULL_ONLY | CAP-AI not named by a journey |
| `SM-COMMISSION-commissionLineStatus` | WORKFLOW | FULL_ONLY | reversal is a new negative line (`commissions.ts:313`); HR admin not frozen |
| `SM-CRM-LOYALTY-referralStatus` | WORKFLOW | FULL_ONLY | CAP-CRM not frozen |
| `SM-CRM-LOYALTY-automationRunStatus` | RESULT_ENUM | FULL_ONLY | outcome of one run |
| `SM-CRM-LOYALTY-reminderStatus` | RESULT_ENUM | FULL_ONLY | delivery outcome |
| `SM-CRM-LOYALTY-chatThreadStatus` | CONFIG_LIFECYCLE | FULL_ONLY | open/closed |
| `SM-DOCUMENT-TEMPLATE-templateStatus` | CONFIG_LIFECYCLE | MVP | generic writer; configuration states |
| `SM-DOCUMENT-VERIFICATION-documentVerificationStatus` | RESULT_ENUM | MVP | manual adapter records a verdict; official path raises `GovAccessNotConfigured` |
| `SM-EMERGING-emergingTechStatus` | CONFIG_ENUM | OUT_FUTURE | roadmap metadata |
| `SM-EMERGING-nextGenStatus` | CONFIG_ENUM | OUT_FUTURE | roadmap metadata |
| `SM-FLEET-fleetVersionStatus` | WORKFLOW | FULL_ONLY | decision route in `routes/fleets.ts`; not a journey |
| `SM-FRANCHISE-franchiseStatus` | WORKFLOW | MVP_FLAGGED | no guard; owner decision (F-190) |
| `SM-GATEPASS-gatePassStatus` | WORKFLOW | MVP | `gate-pass.ts:181-194` |
| `SM-INSURANCE-insuranceFaultStatus` | CONFIG_ENUM | OUT | insurance outside MVP |
| `SM-INSURANCE-insuranceLiabilityStatus` | CONFIG_ENUM | OUT | insurance outside MVP |
| `SM-INSURANCE-insuranceCoverageStatus` | RESULT_ENUM | OUT | insurer's answer |
| `SM-INSURANCE-insuranceRepairAuthStatus` | WORKFLOW | OUT | insurance outside MVP |
| `SM-INSURANCE-insuranceSupplementStatus` | WORKFLOW | OUT | insurance outside MVP |
| `SM-INTEGRATION-CENTER-integrationStatus` | CONFIG_LIFECYCLE | MVP | configuration truth, not a workflow |
| `SM-JOB-TIMER-jobPauseStatus` | WORKFLOW | MVP | `job-timer.ts:490-491,671,711` |
| `SM-OEM-SUBSCRIPTION-oemSubscriptionStatus` | WORKFLOW | MVP_FLAGGED | no guard; owner decision (F-040) |
| `SM-PARTWARRANTY-partWarrantyStatus` | WORKFLOW | MVP | `part-warranties.ts:296,308` |
| `SM-PAYMENT-TOKEN-paymentTokenStatus` | CONFIG_LIFECYCLE | OUT | wallet is NOT_FROZEN |
| `SM-PROMOTION-discountCodeStatus` | CONFIG_ENUM | MVP | active/paused switch |
| `SM-RETENTION-retentionRunStatus` | RESULT_ENUM | MVP | outcome of one sweep |
| `SM-TIME-CLOCK-timeClockLocationStatus` | RESULT_ENUM | MVP | geofence verdict computed at punch |
| `SM-TIME-CLOCK-timeClockApprovalStatus` | WORKFLOW | MVP | `time-clock.ts:625-626` |
| `SM-TOWING-towProviderStatus` | CONFIG_ENUM | OUT | towing not frozen |
| `SM-TOWING-towTruckStatus` | CONFIG_LIFECYCLE | OUT | towing not frozen |
| `SM-VIN-vinCheckDigitStatus` | RESULT_ENUM | MVP | computed check-digit answer |
| `SM-WORKFLOW-workflowRunStatus` | WORKFLOW | MVP | `workflow/runner.ts:435,507` |
| `SM-WORKSHOP-OPS-serviceBayStatus` | CONFIG_ENUM | MVP | bay availability setting |
| `SM-WORKSHOP-OPS-vehicleChecklistStatus` | WORKFLOW | MVP | `vehicle-checklists.ts:156` |
| `SM-WORKSHOP-OPS-tyreSetStatus` | CONFIG_LIFECYCLE | MVP | generic writer; open question (§10) |
| `SM-WORKSHOP-OPS-storageSlotStatus` | CONFIG_ENUM | MVP | slot setting |
| `SM-WORKSHOP-OPS-storedItemStatus` | WORKFLOW | MVP | `vehicle-storage.ts:161,164` |
| `SM-WORKSHOP-OPS-loanerStatus` | CONFIG_LIFECYCLE | MVP | asset setting |
| `SM-WORKSHOP-OPS-loanerAgreementStatus` | WORKFLOW | MVP | `loaners.ts:136-137` |
| `SM-WORKSHOP-TOOL-toolStatus` | WORKFLOW | MVP | `workshop-tools.ts:317-319` |
| `SM-WORKSHOP-TOOL-toolWritableStatus` | RESULT_ENUM | MVP | derived counts, never written |
| `SM-WORKSHOP-TOOL-toolRequestStatus` | WORKFLOW | MVP | `workshop-tools.ts:363,584,628` |

## 7. What was not verified, and why

### 7.1 A full `npm test` did not complete

Two attempts, both real:

1. `npx tsx scripts/endpoint-coverage.ts --json` — the script never launched vitest (the Windows spawn defect in §4.2), so it reported 0/1,419.
2. `npx vitest run` with the instrumentation, default `salis_auto_test` — **116 of 282 files reported**, **49 of them skipped** after another process reset the shared database mid-run; the process then ended with exit `-1` and no summary (the environment terminates background commands of this length). No full-suite pass is claimed.

The substantive server evidence is the 51-file acceptance chunk in §8, not a full-suite percentage. A full run needs a dedicated database and roughly 90 minutes on this machine; that is an environment/overtime action, not a code question.

### 7.2 Not verified anywhere

1. **No provider was exercised.** ZATCA, Moyasar and Unifonic remain unconfigured; `ZATCA_MODE=off`, and no gateway adapter called. The journey's ZATCA step stops at our own submission table.
2. **No end-to-end journey was run.** This task measured endpoint paths through the integration suites, not a browser journey; the golden-path record (23/23, 2026-10-07) was not re-run.
3. **No release or pilot readiness is claimed.** App gates and typecheck are green; the app test suite is red only on the stale MVP ledger; the server suite is red for the reasons above.
4. **RLS is asserted for the assignment table at the API boundary** (404 across tenants) and the reject defect is proven at the policy level, but the direct-Postgres adversarial suite for the six MVP-08 tables does not run (§5.2).

## 8. Commands run, with real output

| Package | Command | Result |
|---|---|---|
| server | `npx tsc --noEmit` | **exit 2** — 6 errors, all in other lanes' files: `scripts/check-rls-coverage.ts` (2, `staleExceptions`), `tests/loop-tables-isolation.test.ts` (2, missing `Env` / `org` scope), `tests/mvp-coverage-check.test.ts` (1, the other MVP-10 worker's untracked harness), `tests/obd-live-bridge.test.ts` (1, `liveObdBridge`). **The new test file contributes no error.** (`ledger-immutability.test.ts` was red during the run and its lane fixed it before this report; the tree moves.) |
| server | `npx vitest run tests/job-assignment-response.test.ts` (`TEST_DATABASE=salis_auto_test_m10`) | **1 file passed; 18 passed + 1 expected fail (19); exit 0; 47.7 s** |
| server | `npx vitest run <51 manifest acceptance files>` (`TEST_DATABASE=salis_auto_test_m10`, `ENDPOINT_COVERAGE=1`) | **exit 1; 51 files: 47 passed / 4 failed. 690 passed, 15 failed, 1 expected fail, 19 skipped; 3,425.75 s.** Green: `invoice-payment-flow`, `inventory-enforcement`, `procurement*`, `parts-network*`, `supplier-bills` (40), `zatca-*` (5 files), `authz-sod`, `authz-matrix`, `estimate-*`, `jobs-assign`, `portal-technician`, `coverage-*`, etc. Red: `customer-registration` (7 of 15 failed, 0138 FK on teardown), `delivery-signoff` (8 of 10 failed, 0138 FK), `job-timer` (10 skipped, 0138 FK in `beforeAll`), `payment-idempotency` (9 skipped, hook timed out at 120 s). |
| server | `npx vitest run` (full, instrumented) | **not completed** — 116/282 files reported, 49 skipped after a shared-database reset, process terminated; no summary, no pass claimed (§7.1) |
| server | `npx tsx scripts/endpoint-coverage.ts --json` | **failed to launch** — `vitest exited null`, 0/1,419 covered; defect fixed in §4.2 |
| repository | `node .work/mvp10/classify-endpoints.mjs` | 89 unique endpoints, 38 critical, 0 missing from the registry, 2 with no registered test |
| repository | `node .work/mvp10/classify-lifecycles.mjs` | 41 state-set-only machines, all 41 classified, 17 workflows |
| app | `npm run gates` | **exit 0** — registry, expand-assertions, no-fake, tokens, ux-ratchet, i18n, a11y, headers, permissions, icons, native, store all OK |
| app | `npx tsc --noEmit` | **exit 0** |
| app | `npx vitest run` | **exit 1 — 299 files: 298 passed / 1 failed; 5,922 passed, 2 failed, 1 expected fail; 187.74 s.** Both failures are `tests/mvp-scope-reconciliation.test.ts`: 1,278 vs **1,423** endpoints, and `CAP-WORKSHOP` 225 vs **275** (§5.3). No app file was changed by this task. |
| packages/contract | `npx tsc --noEmit` | **exit 0** |
| packages/contract | `npm test` | **exit 0 — 1 file, 11/11 passed** |

## 9. Government-access register

No new dependency was found; nothing external was called. `docs/gov-access/REGISTER.md` gained an **MVP-10 checked, 2026-10-25** note recording that: **G-06 (ZATCA)** was re-read in the journey endpoints (`POST /invoices/:id/issue`, `GET /zatca/submissions`) and our code still stops at `server/src/zatca/service.ts` with `ZATCA_MODE=off`; **G-15 (part warranty)** was re-read and its lifecycle is internal; **G-01** and **G-03** were checked as neighbours and untouched. No port, adapter, credential, `gov_integrations` row or `server/src/gov/` file changed.

## 10. External action still needed, and the next eligible task

1. **Supply the child-task list** (or accept the reconstruction). Without it the numeric IDs cannot be recorded; with it, every row in §2 and §6 maps to one.
<!-- merge: items 2-3 below are the branch record; the next two items 2-3 are the origin/main update of 2026-11-03; both kept -->
2. **Repair `job_cards.r_own`** (§5.1). Smallest correct shape: replace the `FOR ALL` policy with per-command policies — a SELECT policy keeping unassigned work invisible, and an UPDATE policy whose USING admits the assigned row and whose WITH CHECK admits `assigned_tech_id IS NULL` — plus a regression test that rejects an assignment. Alternative: a `SECURITY DEFINER` unassign function. Needs a migration number and a security review; the `it.fails` marker comes off when it lands.
3. **Decide the answer authority** (§5.4): only `offered_by`, or a supervisor too, or current behaviour is intended and the route comment changes.
2. ~~**Repair `job_cards.r_own`** (§5.1). Smallest correct shape: replace the `FOR ALL` policy with per-command policies — a SELECT policy keeping unassigned work invisible, and an UPDATE policy whose USING admits the assigned row and whose WITH CHECK admits `assigned_tech_id IS NULL` — plus a regression test that rejects an assignment. Alternative: a `SECURITY DEFINER` unassign function. Needs a migration number and a security review; the `it.fails` marker comes off when it lands.~~ **DONE, 2026-11-03 — `drizzle/0146`.** Neither shape proposed here was usable; the per-command split was measured and fails because the SELECT policy is applied to the new row of the UPDATE. See the FIXED note in §5.1 for the clause that landed and what it does not grant.
3. **Decide the answer authority** (§5.4): only `offered_by`, or a supervisor too, or current behaviour is intended and the route comment changes. **One decision now covers two routes** — `/assignment/answer`, and, since `drizzle/0146`, `POST /jobs/:id/assign` on a card the caller has just declined. Both are recorded in §5.4 with the narrowest fix for each; neither is changed, because this is the owner's call and not an agent's.
4. **Owner decisions already queued by the freeze:** franchise and OEM-subscription lifecycles (§6.2); `tyreSetStatus` legal moves; the owner's scope sign-off (still PENDING).
5. **Regenerate or re-sign the MVP ledger** (§5.3) so the 145 new endpoints are classified; the reconciliation test is the alarm, not the cause.
6. **Route the red suites** in §5.2 to their owning lanes: migration `0138` versus three acceptance suites, the untracked isolation suite, the OBD orphan, `check-rls-coverage.ts`, `ledger-immutability.test.ts`, and the numeric-text assertion.
7. **Run the full server suite on a dedicated database** with ~90 minutes of uninterrupted time; the environment terminated both attempts here.

**Next eligible task:** the `job_cards.r_own` repair (2) is a bounded migration plus one test and is the highest-value follow-up; the answer-authority decision (3) is a one-line rule whichever way it goes. Nothing in this task is blocked on Postgres any more — the database now exists and the harness rebuilds it per file.

**Next eligible task:** ~~the `job_cards.r_own` repair (2) is a bounded migration plus one test and is the highest-value follow-up;~~ the repair landed on 2026-11-03 as `drizzle/0146` (§5.1); the answer-authority decision (3) is a one-line rule whichever way it goes. Nothing in this task is blocked on Postgres any more — the database now exists and the harness rebuilds it per file.

**Addendum, second MVP-10 worker (2026-10-25 13:40 +0300):** two artefacts are recorded in `project-control/completion/evidence/MVP-10-gate-appendix.md` — a failing endpoint gate (`npm run check:mvp-coverage`, with its own unit test) and three integration cases proving the single-booking bay clash is refused, which nothing exercised at the HTTP boundary before. Its independent instrumented run (own database, own hits directory) measured **80/89** journey endpoints reaching their handler, **0** matched only with 401, and the same red suites in §5.2. That appendix repeats none of the analysis above and changes no production code.

---

## 12. Third session — the measurement completed (2026-10-25, ~17:40 +0300)

**Release SHA: `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4`, branch `mvp-06/staging-config`.** No commit, stage or push.
**Environment:** Windows 10.0.26300, **Git Bash**, **Node v26.2.0, npm 12.0.2**. PostgreSQL 16 reachable and verified before any test ran — `DATABASE_URL` connects as `salis_app`, `DATABASE_ADMIN_URL` as `postgres`. All runs used an isolated `TEST_DATABASE=salis_auto_test_m10`.
**Mode:** fixture only. No government, payment or messaging endpoint contacted; `ZATCA_MODE` off, `PAYMENT_GATEWAY` unset. No secret read or written.

### 12.1 Result

```
MVP endpoint verification: 89/89 reached their handler (0 auth-only, 0 untouched)
```

`npx tsx scripts/mvp-coverage-check.ts --dir "$PWD/.endpoint-coverage-m10j"` → **exit 0**, using the gate session two built (§300). Sessions one and two measured 70/89 and 80/89 and could not go further; the difference is not a better measurement but **nine repaired suites** (§12.3) plus one new test (§12.4).

How the 89 were reached, which is the part worth auditing:

| stage | suites | MVP endpoints reached |
|---|---:|---:|
| the 44 manifest-cited acceptance suites | 44 | 75 / 89 |
| + 10 suites that own the remaining endpoints (`job-assignment-response`, `technician-profile`, `gate-pass`, `promotions`, `zatca-e2e`, `qc-summary`, `collections-reads-workshop`, `staff-scheduling`, `coverage-technicians`, `collections`) | 54 | 86 / 89 |
| + 6 generic-collection suites (`proof-collections-09`, `collections-frontoffice-bulk`, `appointment-bay-clash`, `customer-self-scope`, `api`, `collections-reads-office`) | 60 | 88 / 89 |
| + the one new suite (§12.4) | 61 | **89 / 89** |

**Thirteen of the fourteen endpoints the manifest's own acceptance suites missed were already covered elsewhere.** The brief says to trace indirect coverage before adding tests; tracing it is what kept twelve unnecessary test files from being written. Exactly one endpoint was covered by nothing.

**What this is not.** The whole-surface figure from these 61 suites is **486/1421 route patterns = 34.2%**, and that is *not* a full-suite number — 61 of 292 suites ran. It is recorded only so the 89/89 is read in context. §7.1 stands: no full `npm test` has completed on this tree (§12.6).

### 12.2 The gate's ten unenforced notes

The gate also reports write endpoints whose only observed statuses in this run were 2xx — the handler ran, but **this run** recorded no refusal proving its state machine or permission check refuses: `PATCH /appointments/:id`, `POST /estimates`, `POST /estimates/:id/issue-approval-link`, `POST /gateway-payments/:id/confirm`, `POST /job-cards/:id/inspection-findings`, `PATCH /parts-network/orders/:id`, `POST /procurement/requisitions`, `POST /procurement/requisitions/:id/submit`, `POST /quality/nonconformities`, `POST /vehicles`.

These are **not claimed as gaps and were not "fixed"**. Several have refusal tests in suites outside this 61-file run — `lifecycle-transitions.test.ts` and `money-transitions.test.ts` both assert 422s on appointment, estimate, requisition and parts-network moves. The honest statement is only that this run did not observe their refusal. Closing it means running the gate over the full suite (§12.6).

### 12.3 Nine suites repaired — and a correction to §5.2

§5.2 lists several suites as red and routes them to "the lane holding 0138". That routing was right about the cause and, on reflection, wrong about the remedy: **migrations `0137`/`0138` are correct** — a technician whose `user_id` names nobody breaks the `own`/`assigned` data scope, and a ledger line against no entry unbalances the books. What is wrong is **fixtures that predate them**, writing child rows against fabricated parent ids. Repairing those fixtures is MVP-10's own remit, because a red verification suite verifies nothing. Each was reproduced in isolation first, then repaired, then re-run:

| suite | failure | repair | now |
|---|---|---|---:|
| `service-tracking.test.ts` | 11 failed — `technicians_user_fk` | insert the `users` row before the technician | 14/14 |
| `ledger-invariants.test.ts` | 11 failed — `journal_lines_entry_fk`, `journal_lines_account_fk` | create the draft entry header; resolve the org's real `chart_of_accounts` row instead of fabricating ids | 19/19 |
| `time-clock.test.ts` | whole file — `technicians_user_fk` | `users` row first in `newTech` | 37/37 |
| `time-clock-attendance.test.ts` | 5 failed — same | same | 5/5 |
| `job-timer.test.ts` | whole file — same (§5.2 and §8 both record it) | same | 10/10 |
| `lifecycle-transitions.test.ts` | 1 failed — `leave_requests_approver_fk`; the leave approval records `principal.userId` and the harness's synthetic owner subject has no `users` row | give the block's bearer a real `users` row | 27/27 |
| `hr.test.ts` | 2 failed — the same leave-approver cause | a dedicated HR decider with a `users` row | 12/12 |
| `line-quantity.test.ts` | 1 failed — **§5.2 records this as "not reproduced in isolation; unassigned"** | it reproduces reliably: `invoice_lines_invoice_fk` on the file's one insert that is *meant* to succeed (the others are refused by their CHECK first). Create the invoice that line belongs to. | 41/41 |
| `security-hardening.test.ts` | the `/security/summary` block never ran | **see below** | 19/19 |

The `security-hardening` failure was not a fixture typo and is the one worth reading. One block creates a duplicate `owner@salisauto.sa` in the neighbouring tenant **on purpose**, to prove login refuses to guess between two organisations. Its `afterAll` deleted that user — best-effort, inside a `.catch()`. Under 0138, `user_sessions_user_fk` (`ON DELETE RESTRICT`) refuses to delete a user whose logins left sessions, so the cleanup **silently failed every time**, the duplicate survived, and the next block's sign-in returned a 401 that read as an unrelated bug. The repair deletes the sessions first and no longer swallows the error. A swallowed failure that a new constraint turned from harmless into load-bearing is exactly the "actual defect discovered" the brief means.

Two more files in this class were repaired by **another lane while this session ran** (`technician-profile.test.ts`, `storage-s3.test.ts`), with the same approach; they were left alone rather than duplicated. A sweep for the rest found six files that insert technicians with **no** `user_id` at all — NULL satisfies the foreign key, so they are correct as written and were not touched.

### 12.4 One new test, for the one endpoint nothing covered

`server/tests/coverage-payments-list.test.ts` (4 tests) — `GET /payments`, the organisation-wide payment list the manifest names in GP-MVP-02 **CYC-13**. §3 lists it among the 17 "not hit" with "3 registered tests"; the instrumented sweep shows why that registration was misleading: every money-in suite reads payments back through `GET /invoices/:id/payments`, one invoice at a time, so the cross-invoice list an accountant actually opens had **never answered a request in the suite**. It is financial-class, the brief's first priority.

What it pins: the amounts return as the exact halalas the money path wrote (120 00 and 35 50, so a rounding regression fails here); a neighbouring tenant's payment is absent **with no filter applied**, so `withTenant` is what excludes it, not a query term; `filter[invoiceId]` narrows and excludes the sibling payment; and the `payments:v` matrix answers **403** for technician/qc/parts/hr/callcenter rather than 200 with an empty list — "you may not look" and "no money was taken" must not look alike.

The two payments go through `POST /invoices/:id/payments` with a real idempotency key. The neighbour's row is inserted directly against the seeded `INV-NEIGHBOUR-0001`, and the file says why: the seeded neighbour deliberately has no VAT registration and no chart of accounts, so the money route correctly refuses to issue or post there. That row exists only to be *absent* from our list; nothing about the money path is claimed from it.

### 12.5 The LIFE lane re-checked from the other side

§6 classified the 41 `STATE_SET_ONLY` machines. This session checked the complement — the **59 that declare a transition table** — and traced every one to an enforcement site. They do not share one mechanism, which is why a single grep understates the coverage:

| mechanism | machines | where |
|---|---:|---|
| `LIFECYCLES` + `assertTransition` / `guardLifecycles` | 47 keys | `packages/contract/src/rules/transitions.ts`; the generic writer wraps every writer declaring a lifecycle, and bespoke routes call `assertTransition` before the status write |
| a local `checkTransition` over its own tables | 6 | `src/compliance-writers.ts:129,164,203,240,264` |
| `canMoveQueueEntry` | 1 | `src/routes/workshop-floor.ts:632` (reception queue) |
| `canWorkflowTransition` | 1 | `src/writers.ts:662` (workflow definitions) |

plus `canBudgetTransition` (`src/routes/budgets.ts:395`) and the reorder-rule check in `src/writers.ts`. **No declared transition table was found without an enforcement site**, and of the 47 `LIFECYCLES` keys **0 are unnamed by any suite**. So no transition was strengthened — the brief says to strengthen only where business semantics require it, and none did. Two of the three dedicated lifecycle suites (`lifecycle-transitions`, `money-transitions`) were red before this session; both are green now (§12.3).

### 12.6 Still not verified — unchanged from §7

**A full `npm test` still has not completed.** A third attempt was made and **died with `EXIT=127`** after reporting ~96 of 292 files. The cause is now understood precisely and is environmental: `vitest.config.ts` sets `fileParallelism: false` and the harness **drops and recreates one shared test database per file**, so a second lane running the suite concurrently on this OneDrive-synced tree destroys both runs. The symptoms were unmistakable — files reported as "41 skipped" (a `beforeAll` that lost its database reads as *skipped*, not failed), one file taking 2,380 s, then the abort. This is the same failure §7.1 recorded twice; it is not a new one, and no full-suite pass is claimed.

Under isolation the suites are deterministic. Two files that looked broken in the contended run (`ledger-immutability`, `bi-reports`) **pass cleanly in isolation and needed no change** — contention noise, correctly not "fixed".

### 12.7 Commands, with real output

```
Postgres, before anything else:
  app:   CONNECTED as salis_app pg16=true
  admin: CONNECTED as postgres  pg16=true

cd server
TEST_DATABASE=salis_auto_test_m10 ENDPOINT_COVERAGE_DIR="$PWD/.endpoint-coverage-m10j" \
  npx tsx scripts/endpoint-coverage.ts <44 manifest suites>      # then the 10 + 6 + 1 above
  -> endpoint path coverage: 486/1421 = 34.2%

npx tsx scripts/mvp-coverage-check.ts --dir "$PWD/.endpoint-coverage-m10j"
  -> MVP endpoint verification: 89/89 reached their handler (0 auth-only, 0 untouched); exit 0

TEST_DATABASE=salis_auto_test_m10 npx vitest run \
  tests/service-tracking tests/ledger-invariants tests/lifecycle-transitions \
  tests/time-clock tests/time-clock-attendance tests/line-quantity \
  tests/security-hardening tests/hr tests/job-timer tests/coverage-payments-list
  -> Test Files 10 passed (10); Tests 188 passed (188); exit 0

TEST_DATABASE=salis_auto_test_m10 npx vitest run tests/mvp-coverage-check.test.ts
  -> 7 passed    (session two's gate test; §5.2 recorded it as not typechecking — it does now)

npm run typecheck
  -> exit 2, ONE error: tests/obd-live-bridge.test.ts(17,10) — another lane's untracked orphan.
     Every file this session touched compiles. (§5.2's other five typecheck errors are gone:
     check-rls-coverage.ts, loop-tables-isolation.test.ts and mvp-coverage-check.test.ts were
     fixed by their lanes during the day.)

cd ../packages/contract && npm test        -> Test Files 2 passed; Tests 22 passed; exit 0
cd ../packages/contract && npm run typecheck
  -> exit 2, 7 errors, all `TS2304: Cannot find name 'structuredClone'` in the untracked
     test/opening-balance.test.ts — another lane's in-flight file, not this task's.

npx vitest run    (full server suite)      -> EXIT=127 mid-run, not completed (§12.6)
```

`npm run gates` was **not** run by this session: it changed no file under `app/`.

### 12.8 Files changed by this session

**Repaired fixtures** (`server/tests/`): `service-tracking.test.ts`, `ledger-invariants.test.ts`, `lifecycle-transitions.test.ts`, `time-clock.test.ts`, `time-clock-attendance.test.ts`, `job-timer.test.ts`, `line-quantity.test.ts`, `security-hardening.test.ts`, `hr.test.ts`.
**Added:** `server/tests/coverage-payments-list.test.ts`.
**Documentation:** `docs/gov-access/REGISTER.md` (MVP-10 entry — see §12.10), this section.

No route, schema, migration, contract, dependency, `.env` or `BASELINE.json` change. Nothing staged, committed or pushed.

### 12.9 What this session did **not** close

Every open item in §5 and §10 survives this session unchanged, and three deserve restating because the completed measurement does not touch them:

1. **§5.1 — a technician still cannot reject an assignment.** The `job_cards.r_own` USING-leg defect is untouched: it needs a migration number and a security review, neither of which this session had. The `it.fails` marker is still the right place for it.
2. **§5.3 — the MVP ledger is still 145 endpoints behind the registry.** Note the interaction: this session's 89/89 is measured against the *journey manifest*, which remains internally valid, **not** against the drifted ledger. A re-signed ledger could add journey steps, and the gate would then have new endpoints to reach.
3. **§5.4 — the answer-authority rule is still undecided.**

New with this session: **the nine repairs assume `0137`/`0138` ship.** MVP-09 has an evidence file now (`MVP-09.md`, written 15:48 today) but its migrations were still uncommitted on this tree at 17:40. If they are withdrawn, these fixture changes become unnecessary — they stay correct, just redundant. That coupling is the single most important thing for a reviewer to know.

### 12.10 Government access

**None found — checked.** This session adds no port, adapter, credential, migration, route or `gov_integrations` row and opens no socket to any authority or provider. The register's MVP-10 entry records the two rows the measured endpoints *cross without contacting*: **G-06 (ZATCA)** — `GET /zatca/submissions` is reached with `ZATCA_MODE` off, so the list is an empty Phase-1 state and no clearance is claimed; **G-16 (Moyasar)** — checkout/confirm are reached through the local mock or the refusing unconfigured gateway, and the new payments suite settles through the counter path (`method: 'Cash'`) deliberately. **G-07 (PDPL)** is noted for the `users` fixture rows the repairs add, which exist only in the per-file test database.

### 12.11 Next eligible task

Unchanged from §10: **the `job_cards.r_own` repair** is still the highest-value bounded follow-up — a migration plus one test, and it is the only MVP-scope *product* defect this task has found across three sessions.

Two measurement follow-ups are now cheap and worth queueing behind it: **run the gate over the full suite** on a machine with no competing lane, which closes §12.2's ten notes and §7.1 together; and **route MVP-09's migrations to a decision** (§12.9), because until they land or are withdrawn every suite on this tree is being verified against schema constraints that are not yet committed.

**Nothing in this section is an owner signature, a release approval, or a claim that any journey was run end to end against a real provider.** It records a measurement, nine repairs and one new test, each reproducible by the commands in §12.7.
