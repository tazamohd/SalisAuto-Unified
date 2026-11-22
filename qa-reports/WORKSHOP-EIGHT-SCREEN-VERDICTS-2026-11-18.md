# SALIS — Workshop: eight checklist entries re-verified

**Repo:** `tazamohd/SalisAuto-Unified` (private) · **Branch:** `main` · **HEAD verified:** `ffcf7e09dbda8db26214a5bbee9af864883ecb6a` (PR #283, 2026-11-17 — "fix: make main's smoke, axe, golden-path and live e2e checks pass again"), re-confirmed as the tip on 2026-11-18.
**Method:** read-only verification through the GitHub API (file contents at HEAD, code search, commit history). Per AGENTS.md, no commits/pushes were made and none of the verification commands were claimed without running them — see "External blocks" for what could not be executed in this environment.
**Recheck honoured:** PR #260 (workshop board ports) and PR #283 (e2e/test repairs) already landed before this review; nothing they fixed was re-done. The three focused suites the user named (Job Cards, Delivery, Book Appointment) were confirmed present and current at HEAD, not re-fixed.

Verdict scale: **PASS** (meets the bar at HEAD, evidence cited) · **PASS WITH NOTES** (meets the honesty bar; named residuals remain) · **GAP** (an explicit requirement is unmet; root cause identified and change specified — application blocked, see External block B).

---

## 1. Job Cards — PASS WITH NOTES

**Evidence at HEAD:**
- Whole-register reads: `useWholeCollection('jobs')` pages until a short page, so the pager total, the open-cards count and the CSV export are the workshop's real numbers, not page one (`app/src/screens/workshop/JobCards.tsx`, SHA 3ad865ee).
- Technician column resolves `assignedTechId` against the `technicians` collection **by ID** — survives a rename; "Unassigned" shown honestly when null.
- "New Job Card" gated on `jobcards:c`, hidden (not shown-and-rejected) for view-only roles; the server re-checks the same grant on `POST /jobs`.
- `JobCardForm.tsx` (SHA c312544a): posts to `POST /jobs` mirroring `jobCardCreate`; vehicle picked from the register **by stable `vehicleId`** via server search ("Pick the vehicle on file so its odometer history is kept"); structured `odometerKm` (required, whole km) with the CC-04 rollback flow — a refused lower reading flips to a supervisor-override reason field and resubmits as `odometerOverride: { reason }`, which the writer records on `odometer_readings` (migration 0097, `server/src/odometer.ts`); edit sends the row's `version` so a second editor gets a 409; stage/status deliberately absent from the form (server-owned lifecycle); fixture builds show a `ReadOnlyNotice` and a disabled save.
- Focused suites current at HEAD: `app/tests/component/workshop-job-cards.test.tsx` + `workshop-job-cards-technician.test.tsx`, using the `acceptFixtureWrites` helper introduced by PR #283 — proof the tests track HEAD.

**Notes (not blocking):**
1. **"Customer Authorization" signature field is silently dropped.** The form collects a signature (`authorization: z.string().optional()`, spread into the submit body), but `jobCardCreate` (`packages/contract/src/entities/jobCard.ts`) declares no such field, the schema is non-strict (unknown keys stripped), and `server/src/writers.ts` maps `jobs: { create: jobCardCreate, update: jobCardUpdate }` with no authorization handling. A signature the customer draws never reaches any table. Either persist it (column + contract field) or remove the field — as-is it is a collect-and-drop control, the same class of dishonesty as a dead button.
2. **Manual create takes the customer as free text** (`customerName` only, no picker), so counter-created cards get `customer_id = null` while booking-derived cards carry the ID (see §3). A customer combobox like `AppointmentForm`'s would close this.
3. `/job-card-detail` vs `/job-detail` is **not a bug**: `app/src/data/generated/screens.ts` registers `JobCardDetail` → route `/job-card-detail`, "Alias for JobDetail".

---

## 2. Job Detail — PASS (deep review, as requested)

**Evidence at HEAD (`app/src/screens/workshop/JobDetail.tsx`, SHA 8a83a4fe, and `JobCardDetail.tsx`/`job-card-detail-parts.tsx`):**
- The previously known fabrications are gone: no `demoAttachments`, no demo comments. Evidence/photos come from `useCollection('inspectionMedia', { filter: { jobCardId } })`; the activity tab reads the real audit trail (`history.job(jobRef)`).
- The record is fetched by the `?id=` code through `useRecord('jobs', id)` (`useJobStage.ts`, SHA b639e51f) — the DEF-002 page-1-of-25 failure mode is fixed. Opened bare, the first card is shown read-only (`chosen: false`, `mayAdvance: false`).
- Money is server-computed only: part cost/margin behind `fieldHidden('Part cost / margin')` (FIELD_RULES redaction), totals from the estimate/invoice rows, with a literal "Not invoiced yet" empty state — no zero-total fabrication.
- The check-in odometer is displayed as real data (`odometerKm`, formatted), falling back to the vehicle record's reading, and the phone layout keeps it on the vehicle line rather than dropping it.
- Delete is gated `can('jobcards','d')` with a destructive-confirm modal and an error toast on refusal; the timeline omits timestamps it cannot prove rather than inventing them.
- Route identity confirmed: master registry entry `D-JobCardDetail`, module `jobcards`, alias of `/job-detail`.

**Residual:** none found against the stated requirements.

---

## 3. Workshop Check-In — GAP (two explicit requirements unmet; everything else landed)

**What landed and verifies clean (SHA 3759039e):**
- Fuel is the five-level scale including **Empty**; the odometer field carries the last-reading hint from `vehicle.mileageKm` (hidden when no record — "absent … not a zero"); whole-km validation appears on submit, not before.
- CC-09 policy gates are real and dual-sided: the screen reads `GET /workshop/check-in-policy` and blocks with the policy's own sentence; the server's `checkin → inspection` transition re-runs the contract's pure `checkCheckInPolicy` with the walkaround state counted from `inspection_findings`/`inspection_media` and the late-arrival rule measured from `job_cards.booked_start_at` (`server/src/routes/workshop.ts`, SHA 7e6509de). A direct API call cannot skip the gate.
- Walkaround photos are real uploads under the job; add-on suggestions are the garage's own active `cannedJobs`, offered only when the garage switched the policy on; the draft persists across reload (`useStageDraft`).
- Completing check-in is a real `POST /jobs/:id/transition` — the toast-and-`setTimeout` shape §60 forbids is gone.

**GAP 3a — name-based intake lookup (requirement: "replace with stable IDs"):**
- The screen still resolves the customer with `customers.find(row => row.name === job?.cust)` and the vehicle with `vehicles.find(row => row.make === job?.veh && row.owner === job?.cust)` — a vehicle whose `make` never equals the job's full label (`"Toyota Camry 2.5 2022"`) falls into the "not in the register" empty state even when it is registered.
- Root cause identified: **the IDs exist but are not served.** `job_cards.customer_id`/`vehicle_id` have existed since `0000_init.sql`; `jobCardCreate` accepts them; `POST /appointments/:id/job-card` copies them from the booking; but `jobCardRow` (the presentation shape in `packages/contract/src/entities/jobCard.ts`) exposes `cust`/`veh` strings and **omits both IDs**, so the client cannot link.

**GAP 3b — structured odometer / fuel / belongings (requirement: "persist structured"):**
- On this screen, odometer, fuel, belongings and accepted add-ons are packed into one `reason` string: `["odometer …","fuel …","belongings: …","add-ons accepted: …", issues].join(' · ').slice(0, 500)` sent with the transition. `jobTransitionBody` is `{ to, reason }` only; **no `fuel_level` or `belongings` column exists in any migration** (searched all 162 SQL files). The reading typed here also never reaches `job_cards.odometer_km` — that structured path exists only on create/edit (`JobCardForm`, CC-04 writer). Truncation at 500 chars can silently amputate the issues text.

**Change specified (for the owning lane; application blocked — External block B):**
1. Expose `customerId`/`vehicleId` on the jobs row (registry `jobs` definition → presentation), then in `WorkshopCheckIn` resolve via `useEntity('customers', job.customerId)` / `useEntity('vehicles', job.vehicleId)`, keeping the exact-name match only as the legacy fallback for cards opened before the IDs were written; keep the honest "not in the register" state for genuinely unlinked cards.
2. Extend the contract: `jobTransitionBody` gains an optional `checkIn: { odometerKm, odometerOverride?, fuelLevel: enum(E,quarter,half,threeQuarter,full), belongings: string[] }`; new migration (next number after 0161) adding `job_cards.fuel_level varchar(16)` and `job_cards.belongings jsonb`; the `checkin → inspection` branch of `POST /jobs/:id/transition` writes the odometer through the existing CC-04 writer (so the rollback/override rule applies here too), stores fuel/belongings on the card, and keeps `reason` for the customer's reported issues only. UI sends the structured payload and drops the packing.

---

## 4. OBD Diagnostics — PASS (explicit unconfigured state retained, as required)

**Evidence at HEAD:**
- Server integration (`server/src/integrations/obd.ts`, SHA 7f24d3ea): the default `unconfiguredObdBridge` **refuses** every command with `ObdBridgeUnavailable` naming `OBD_BRIDGE_URL`/`OBD_BRIDGE_TOKEN`; `mockObdBridge` is deterministic and flags every result `mock: true`; `liveObdBridge` POSTs the on-prem bridge and **refuses any reply it cannot trust** (non-JSON, missing status, missing `dtcs` array — "an absent list is not an empty one" — bad code, bad timestamp) instead of fabricating a clear-car scan; `OBD_TRANSPORT=live` without credentials stays unconfigured ("no silent fallback").
- Routes (`server/src/routes/obd.ts`, SHA 1273c528): rescan/clear gated `jobcards:e`; the 503 envelope is `external_dependency_unavailable` with the dependency named; rescan readings persist tenant-scoped to `obd_dtc_readings` with the `mock` flag on the row and in the audit; clear marks history `cleared` rather than deleting it; `GET /diagnostics/integrations` is the EXTERNAL_DEPENDENCY status surface.
- UI (`OBDDiagnostics.tsx`, SHA 239ff618): explicit `unavailable` (503) and `error` command states; mock results badged **"Mock bridge — not a live scan"**; the unconfigured note says commands refuse until the bridge is connected and "nothing is faked"; the DTC catalog is framed as a reference, never asserted per-vehicle; per-device history from `diagnostics.readings(deviceRef)`; absent capabilities (add-to-job) are named as gaps and pinned in `workshop-approval-gaps.test.tsx`.
- The live bridge and an authorized provider remain an EXTERNAL_DEPENDENCY by design (MVP-16) — recorded as External block D, not a defect.

---

## 5. Workshop Delivery — PASS

**Evidence at HEAD (`WorkshopDelivery.tsx`, SHA 33c00ff3; `server/src/routes/stage-gates.ts`, SHA e71a8c2b; migration 0019):**
- Signature is required and real: the sign-off row is created by `WorkshopSignature.tsx` into `delivery_signoffs`; completing delivery without one is refused with a link to go capture it (pinned in `workshop-delivery.test.tsx` — "No signature captured yet").
- Structured persistence: the six-item checklist, `odometerOut` and an optional `odometerOverride.reason` are PATCHed as fields onto the sign-off row **before** `stage.advance('invoiced')` — no reason-string packing on this side. The odometer strip shows the check-in reading from the card beside the advisor-typed delivery reading; the test pins that the board's old 42,180/42,195 pair is gone.
- Gates: `delivery → invoiced` requires an issued invoice and `invoiced → closed` requires full settlement (including payments matched in Accounting, F1-07) **and** the recorded sign-off (`stageGateFacts`); the QC→delivery move is an approval (`jobcards:a`) with technician-independence (`checkQcIndependence`, resolved through `technicians.user_id` — the F-015 dead-check fix) plus the audit-trail SOD check (`requireSodClear`, F-004).
- Gate pass is real (MM-09): issued against the job's settlement state, expired/used passes re-issued, not reused.
- Completing without edit permission or an API says so and disables the button ("will not claim a delivery it cannot persist" test).

---

## 6. Workshop Estimate (board + Estimate Detail) — PASS WITH NOTES

**Evidence at HEAD (`WorkshopEstimate.tsx`, SHA 9cbc996c; `EstimateDetail.tsx`, SHA 79529c23; `server/src/routes/estimates.ts`, SHA 84e35ce2):**
- **Approve is the real permitted action:** `EstimateDetail` calls `POST /estimates/:id/approve`, which enforces in order — `estimates:a` permission, lifecycle (SAL-11: a draft must be **sent** before it can be decided; `draft → approved/rejected` is 422), freshness (`checkEstimateFresh`), the role's SAR ceiling (`requireApproval`), and SOD against the submitter (`requireDifferentApprover`). Double-approve is a 409 under a row lock; the update is version-guarded; failures surface through `transitionFailureMessage` — nothing implies an approval the server refused.
- **No implied signature:** the stage auto-advances `estimate → repair` only when `estimates.customer_signed_at` exists (the customer approval OTP flow, DF-007); the manual gate counts approved-**and-signed** estimates. The screen's above-ceiling path routes to the Approval Inbox with an upfront notice ("Discovering your ceiling only after pressing Approve is the kind of thing that gets worked around").
- **Money:** all totals are the server's (`computeInvoiceTotals`, integer halalas); the browser's only arithmetic is display-only `qty × unit` per row plus parts/labour subtotals that render **only after lines load** ("never shows a 0.00 that means 'not loaded'"); line edits are a full-replace PATCH that recomputes server-side and preserves the discount; `_optimistic` create rows are filtered out.
- Canned-job application merges via the same PATCH; declined lines are tracked (`declined_jobs`, unique active index) and their findings settled (GL-06).

**Notes (not blocking):**
1. **Residual zero-display:** the summary card prints Subtotal / VAT (15%) / Grand Total **SAR 0.00 when no estimate is linked to the job** (fixture builds and un-created estimates — `estimate?.totalHalalas != null ? … : 0`). With the button disabled and the tables empty-stated this is a small surface, but a "Grand Total SAR 0.00" on a job with no estimate is exactly the misleading-zero shape the requirement names. Hide the card (or render the no-estimate state) when `!estimate`.
2. **Label overpromise:** this screen's "Approve Estimate" never calls the approve endpoint — it attempts the stage move to `repair`, which the server gate refuses until an approved+signed estimate exists. The refusal is surfaced honestly and nothing advances, so the outcome is safe; but the button cannot do what it says. Either chain `POST /estimates/:id/approve` (then advance on success) or rename toward "Release to repair". The authoritative approval surface (Estimate Detail) is compliant.

---

## 7. Diagnostic Report — GAP (job/vehicle linkage unmet); honesty model PASS

**What verifies clean (SHA 55d5d18d):**
- Every section reads real collections — `diagStages`, `diagFindings`, `diagParts`, `diagLabour`, `diagCopies` — which are server tables under tenant RLS (`0000_init.sql`, `0001_rls.sql`), registered read-only under the `jobcards` module (`server/src/registry.ts`), reached through the repository layer (`app/src/data/repository/collections.ts` maps `diagnostics/*`; the legacy `ENDPOINTS` null for `diagStages` is the old wrapper, not the live path).
- Part 5b is honoured: no client-side totals anywhere; the cost build-up card states the priced total, handling fee and VAT live on the server-generated estimate — "Totals live on the estimate, not this report" — pinned in `workshop-approval-gaps.test.tsx`. Error/loading/empty states are real; RTL/Arabic fields throughout.

**GAP 7a — diagnostic records are not tied to a job or vehicle:**
- Verified against the schema: `diag_stages`, `diag_findings`, `diag_parts`, `diag_labour`, `diag_copies` carry **no `job_card_id` and no `vehicle_id`** (`server/drizzle/0000_init.sql`, full table definitions read) — the report is one tenant-wide document. The screen reads all five unfiltered and takes no `?id=`.
- The OBD side is adjacent but no better linked: `obd_dtc_readings` references `device_id` only (0006), and `obd_devices` names its vehicle as `vehicle_label`/`plate`/`vin` strings — no `vehicle_id`.

**Change specified (application blocked — External block B):** migration adding nullable `job_card_id` (FK, indexed, RLS-covered by the existing `p_tenant` loop) to `diag_findings`/`diag_parts`/`diag_labour` (stages/copies are report-routing metadata — either link them to a report header row or leave tenant-wide deliberately); mark the keys filterable in the registry; `DiagnosticReport` accepts `?id=<jobCardId>`, filters the three line collections, and shows the job/vehicle identity in the header (linked from Job Detail); add nullable `vehicle_id` to `obd_devices` so a reading chains device → vehicle → job. Until then the report stays honest but unscoped — the verdict cannot be PASS against the "tied to the correct job and vehicle" requirement.

---

## 8. Book Appointment — PASS

**Evidence at HEAD (`BookAppointment.tsx`, SHA 12875017; `AppointmentForm.tsx`, SHA 82805f55; `server/src/routes/workshop.ts` hand-off):**
- **Stable IDs throughout:** the customer is a server-searched combobox; the picked `{id, name}` is submitted as `customerId`, and is **dropped if the name is edited after picking** ("a name with no id would not survive a rename" — refused rather than guessed). The technician is `technicianId` + `technicianName`, both-or-neither, with deliberate clearing sent as `null` ("a key that is not there keeps what the row has"). The vehicle is structured brand/series/model/year plus a check-digit-validated VIN.
- **Server rules own the conflicts:** the bay double-booking rule runs in `rules/appointment.ts` and its `rule_violated` surfaces on the field; `startMinute` arithmetic matches the server's, so client and server overlap checks cannot disagree.
- **Recurring bookings are one server write** (`appointmentsApi.createSeries`), live-only (refused explicitly on fixture), with per-date clashes reported back — the bay rule never moves into the client.
- **Arrival → job card is the real join (DF-007):** "Open Job Card" calls `POST /appointments/:id/job-card`, which copies `customerId`, `vehicleId`, vehicle parts, plate, technician and `bookedStartAt` from the booking, lands the card at `checkin`/`pending`, marks the booking `completed`, refuses `cancelled`/`no-show`, and is race-safe (partial unique index on `job_cards.appointment_id` + an explicit 409 naming the existing card). It waits for pending edits to save first ("the hand-off copies the booking as saved, not as shown"), and both sides are audited.
- Permission gate `appointments:c` with a view-only notice; the confirmation `SuccessState` renders only after the server's answer; prefill from `?customerId=…` is looked up, not trusted; focused coverage lives in `workshop-schedule.test.tsx` (current at HEAD — uses the PR #283 `acceptFixtureWrites` helper).

---

## The persisted flow, walked end to end (booking → invoice)

1. **Booking** — `POST /appointments` (or `…/series`) with stable customer/vehicle/technician IDs; server bay rule; audit.
2. **Arrival** — `POST /appointments/:id/job-card` copies the booking's IDs onto the card, `checkin`/`pending`, once-only by unique index. Walk-ins: `POST /jobs` (vehicle by ID; customer free-text — Note 1.2).
3. **Check-in** — `POST /jobs/:id/transition` to `inspection`; CC-09 policy gate (photo/condition-log counted from real walkaround rows; late-arrival measured from `booked_start_at`, approver = `jobcards:a`). **Structured fuel/belongings/odometer: GAP 3b.**
4. **Inspection** — findings + media recorded per job; `inspection → estimate` gate refuses while findings await review (`findingsAwaitingCheck`).
5. **Estimate** — server-computed halalas totals; SAL-11 draft→sent→decided; approve = permission + ceiling + SOD + freshness, 409-locked; declines tracked per line.
6. **Customer approval** — public link + OTP persists `customer_signed_at`; staff approve auto-advances to repair only when signed.
7. **Work** — `estimate → repair` gate requires approved+signed; work lines ticked per approved line; timers/holds must be stopped/released before QC.
8. **QC** — recorded result required (0144); pass is an approval with independence + SOD; fail returns to repair with a mandatory reason.
9. **Signature & delivery** — checklist/odometer/override structured on `delivery_signoffs`; `delivery → invoiced` needs an issued invoice; gate pass issued against real settlement.
10. **Invoice & close** — `invoiced → closed` needs paid-in-full (Accounting matches included) and the sign-off; closing stamps `vehicles.last_service_at` (never backwards, `greatest()`), accrues commissions, and a manual close is advisor/manager-only (`mayCloseJobByHand`, D-222). Invoice arithmetic remains pinned at SAR 1,840.00 + 276.00 VAT = 2,116.00 (server `computeInvoiceTotals`).

Every manual transition is permission-checked before body parse, state-machine-checked (`checkStageTransition`), gate-checked (`checkJobStageGates`), version-guarded (409 on a stale write), row-locked (`forUpdate`) where a double-decision would matter, and audited with actor/reason/request meta. Automatic moves run the same gates under a system principal ("automatic: …" in the reason) so SOD is never poisoned by the triggering actor.

---

## Test-matrix coverage statement

| Axis | Status |
|---|---|
| Lifecycle transitions | Covered by contract `JOB_STAGE_TRANSITIONS`/`JOB_STATUS_TRANSITIONS` + server transition route + `workshop-stage-chain.test.tsx`, `stage-gates` facts; **not executed here** (External block C). |
| Race conditions | Version-guarded 409s on job/estimate/appointment writes; `forUpdate` on approve/reject/transition; unique partial index on `appointment_id`; `idempotency_keys` table exists. Server race tests exist in-repo (0074 migration era); not executed here. |
| Permissions / SOD | `requirePermission` on every route reviewed; ceiling + `requireDifferentApprover` on approve; QC independence dual-check (record + audit trail); client mirrors with `can`/`canApprove` and hides rather than fake-enables. |
| Tenant / RLS | `p_tenant` FORCE policy loop over tenant tables incl. all diag/job/estimate tables (0001); RESTRICTIVE `r_external` deny-by-default (0069); cross-tenant assignment/backfill impossible (lookups under caller RLS). |
| Totals in halalas | Server-only arithmetic; pinned SAR 1,840.00 + 276.00 = 2,116.00; one residual zero-display (Note 6.1). |
| Failed saves | `RepositoryError.field` → field-level errors; form-level fallback message; fixture writes refused honestly (D1, `acceptFixtureWrites` in tests). |
| Mobile / RTL / a11y | Mobile card layouts + safe-area insets on all eight screens; bilingual labels with Arabic co-present (delivery checklist test pins both languages); audit-arabic gate in CI (PR #283 era); focus-visible rings; `role=alert`/`role=status` on policy/refusal surfaces. |
| End-to-end journeys | `app/e2e/workshop-full-flow.spec.ts`, `workshop-stage.spec.ts`, live variants + `workshop-live-wiring.test.tsx` (27.9KB) exist at HEAD; PR #283 was merged to make smoke/axe/golden-path/live-e2e pass again. **Not re-executed here** (External block C); the user's report that the three previously failing focused files pass on the latest checkout is consistent with their content at HEAD. |

## External blocks (recorded separately, per instructions)

**A. The "105-screen checklist" artifact was not found.** Exhaustively searched: the repo (quoted "105 screens"/"105-screen", checklist and verdict-flavoured markdown, `docs/`, `project-control/`, `qa-reports/`), `docs/MASTER_SCOPE_REGISTRY.md` (467 capabilities — a registry, not the checklist), `docs/AI_PROJECT_HANDOFF.md` (only "DATA_BACKED | 105", a count), the orchestration docs, the sandbox filesystem and project memory. It is presumably a local, untracked file on the user's checkout or an unpersisted earlier-session artifact. **The eight verdicts are delivered in this report instead of edited into the checklist**; if the file is uploaded or its path shared, the verdicts can be transcribed into it verbatim.

**B. No working tree exists in this environment, and agent commits are forbidden.** The sandbox cannot clone the repo (egress to github.com is blocked), and AGENTS.md forbids `git add`/`git commit`/`git push` — "leave changes in the working tree for the orchestrator". The three remaining changes (GAP 3a/3b, GAP 7a, plus Notes 1.1/6.1/6.2) are therefore **specified above but not applied**; applying them blind (no gates/typecheck/tests could be run on the result) via direct-to-main API commits would violate AGENTS.md twice over.

**C. The required verification commands were not runnable here — and are not claimed.** `npm run gates && npm run typecheck && npm test` (app) and `npm run typecheck && npm test` (server, packages/contract) require a checkout and, for the server suite, Postgres 16; neither exists in this environment. All verdicts above are **code-and-schema evidence at HEAD**, not executed-test claims. Test files are cited as existing and current (they reference APIs and helpers introduced in the latest PRs), which confirms relevance, not green runs.

**D. OBD live bridge and provider authorization remain an external dependency by design (MVP-16).** The explicit unconfigured state is retained end-to-end (503 naming the missing keys; mock badged; live adapter refusing untrustworthy replies). This is the required posture, not a defect — but it does mean no live-vehicle scan can be demonstrated until `OBD_BRIDGE_URL`/`OBD_BRIDGE_TOKEN` and a deployed bridge exist.
