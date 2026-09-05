# Agent C — Garage operations & customer journey scan

Read-only scan of the SalisAuto-Unified monorepo, 5 Sep 2026.
Provenance per root `README.md`: `app/` + `server/` + `project-control/` are the **SlClNe main** line
(the line to build on); `legacy/salis-gms/` is the **Replit-era GMS**, kept beside it.

## The finding that governs every row below

`app/src/data/repository.ts:1599-1605`

```
export const API_URL: string = viteEnv?.VITE_API_URL ?? ''
export const httpRepository: Repository | null = API_URL ? createHttpRepository(API_URL) : null
export const repository: Repository = httpRepository ?? mockRepository
```

The comment above it says it plainly: unset "is every build until the API is deployed". No `.env`,
CI file or `app/playwright.config.ts:38-41` sets `VITE_API_URL` — the Playwright web server runs
`npm run build && npm run preview` with no API env. **Therefore the 23 PASSING golden paths in
`project-control/GOLDEN_PATHS.json` were measured against fixtures, and every write path in them was
asserted as *honestly disabled*, not as working.** The specs say so themselves, e.g.
`app/e2e/technician-job-completion.spec.ts:11-13`:

> "With no live API in this build (BLK-002), every stage action is disabled — the same honest state
> the workshop desk screens share."

This is a deliberate, well-documented seam (`isLive` gating, §36 refusals, `MOCK_ONLY` flags in
`project-control/MASTER_REGISTRY.json`) — it is not fake completion. But it means **no journey stage
can be scored VERIFIED end-to-end**, because the "real UI + test exercising real behaviour" leg is
missing everywhere. The server side *is* independently verified: `server/tests/harness.ts:1-8` builds
an ephemeral real PostgreSQL from committed migrations per run.

Registry totals for context (`project-control/MASTER_REGISTRY.json` header): 424 capabilities,
**174 MOCK_ONLY**, 158 dataBacked, `productionReady: 0`.

---

## 1. Journey stage table

| # | Stage | UI screen path | API route path | DB table(s) | Test evidence (spec) | STATUS | Evidence note |
|---|---|---|---|---|---|---|---|
| 1 | Appointment booking | `app/src/screens/workshop/AppointmentForm.tsx:61`, `app/src/screens/portals/CustomerPortalBooking.tsx:63` | `POST/PATCH/DELETE /appointments` (generic router, `server/src/registry.ts:223-232` `writable: true`, `server/src/routes/collections.ts`); public intake `server/src/routes/public.ts:37` | `appointments` (`server/src/db/schema.ts:230`), `public_leads` (`:671`) | `app/e2e/mobile-customer-booking.spec.ts`, `app/e2e/customers.spec.ts`, `app/tests/portal-booking-live.test.tsx` | **IMPLEMENTED_UNVERIFIED** | Full CRUD via `useCreate('appointments')`; screen shows an honest "no API configured" notice at `CustomerPortalBooking.tsx:199-202` and disables submit at `:396`. Best-wired stage in the journey. |
| 2 | Check-in | `app/src/screens/workshop/WorkshopCheckIn.tsx` (`:45` `useJobStage`, `:73` `advance('inspection')`); kiosk `app/src/screens/portals/KioskCheckIn.tsx:69` | `POST /jobs/:id/transition` (`server/src/routes/workshop.ts:39`) | `job_cards.stage` (`server/src/db/schema.ts:216`), `audit_log` (`:1299`) | `app/e2e/kiosk.spec.ts`, `app/e2e/workshop-flow.spec.ts`, `app/tests/portal-kiosk.test.tsx` | **PARTIAL** | Stage move persists server-side. The check-in *content* (odometer, fuel, belongings, reported issues) is squashed into a 500-char `reason` string on the transition (`WorkshopCheckIn.tsx:65-73`) and otherwise lives only in localStorage (`app/src/screens/workshop/useStageDraft.ts:16-21`). Photo capture is absent by design: `WorkshopCheckIn.tsx:216` "Photo capture needs file storage, which this build has no endpoint for." |
| 3 | Job card | `app/src/screens/workshop/JobCards.tsx`, `JobCardForm.tsx:85` (`useCreate('jobs')`), `JobCardDetail.tsx:60` | `POST/PATCH /jobs` (generic, `server/src/registry.ts:198-208`), `POST /jobs/:id/assign` (`server/src/routes/workshop.ts:121`) | `job_cards` (`server/src/db/schema.ts:204`) | `app/e2e/workshop.spec.ts`, `app/e2e/crud-flow.spec.ts`, `server/tests/writes.test.ts` | **IMPLEMENTED_UNVERIFIED** | Schema, authorized route, real UI all present; `app/src/screens/workshop/api.ts:1-14` documents why stage never goes through `PATCH`. Only the fixtures gap blocks VERIFIED. |
| 4 | Digital inspection | `app/src/screens/workshop/WorkshopInspection.tsx`; list `VehicleInspections.tsx`; report `DiagnosticReport.tsx` | **none** — no inspection endpoint exists in `server/src/routes/` | **none per-job.** `diag_findings` / `diag_stages` (`server/src/db/schema.ts:1129-1183`) carry **no `job_card_id` or `vehicle_id`** — they are content tables for the diagnostic demo, not inspection records | `app/e2e/workshop-flow.spec.ts` (renders only) | **SCAFFOLDED** | Findings are stored in localStorage (`useStageDraft`) and concatenated into the transition `reason` (`WorkshopInspection.tsx:78`). Registry flags it `MOCK_ONLY`. `VehicleInspections.tsx:21-32` is a hardcoded 5-row table. Biggest structural hole in the journey. |
| 5 | Estimate | `app/src/screens/workshop/WorkshopEstimate.tsx`, `EstimateDetail.tsx`, `Estimates.tsx` | `POST /estimates` (`server/src/routes/estimates.ts:33`), `PATCH :107`, `GET :174` — **no UI caller** | `estimates` (`:256`), `estimate_lines` (`:284`) | `server/tests/estimate-money.test.ts`, `app/e2e/estimates.spec.ts` | **CONFLICTING** | Server route is complete and money-tested; the *stage* screen ignores it entirely. `WorkshopEstimate.tsx:19-30` prices the job from two hardcoded arrays (`PARTS`, `LABOUR`) and then calls `advance('repair')` at `:70` without ever creating an estimate row. `Estimates.tsx`/`EstimateDetail.tsx` read the real collection — two screens, two truths, for one stage. Registry: `WorkshopEstimate` = `MOCK_ONLY`. |
| 6 | Customer approval | `app/src/screens/workshop/CustomerApproval.tsx:56`, `ApprovalInbox.tsx` | `POST /estimates/:id/approve` (`server/src/routes/estimates.ts:189`), `/reject` (`:238`), OTP `server/src/routes/estimate-otp.ts:78,115`; queue `server/src/routes/approvals.ts:118` | `estimates`, `approval_lines` (`:1116`), `otp_challenges` (`:1279`) | `app/e2e/customer-estimate-approval.spec.ts`, `server/tests/otp-privileges.test.ts`, `server/tests/approvals-queue.test.ts` | **PARTIAL** | OTP request/verify wired at `CustomerApproval.tsx:70-92` via `estimateOtp` (null off-live, `repository.ts:1641`). SMS is an unconfigured external dependency — the route refuses 503 (`CustomerApproval.tsx:18`). Approve/reject exists server-side; the customer-facing screen only verifies the code. |
| 7 | Technician execution + parts consumption | `app/src/screens/portals/TechnicianPortalJobDetail.tsx:79`, `app/src/screens/workshop/JobDetail.tsx` | execution: `POST /jobs/:id/transition`. consumption: `POST /inventory/:id/movement` (`server/src/routes/inventory.ts:67`) | `job_cards`, `inventory_movements` (`server/src/db/schema.ts:435`) | `app/e2e/technician-job-completion.spec.ts`, `app/e2e/inventory-consumption.spec.ts`, `server/tests/inventory-enforcement.test.ts` | **PARTIAL** | Execution transitions are real. **Parts consumption is not joined to a job**: `inventory_movements` has only a free-text `ref` column (`schema.ts:445`), no `job_card_id`; and no workshop or technician screen imports `movementApi` — consumers are only `screens/inventory/*` and `screens/feature/Inventory*.tsx`. A technician cannot consume a part against the card they are working. |
| 8 | Progress / photos | `app/src/screens/portals/TechnicianPortalJobDetail.tsx`, `app/src/screens/workshop/JobDetail.tsx` | **none** — no upload/attachment route in `server/src/routes/` | **none** — no attachment/media/photo table in `server/src/db/schema.ts` | `app/e2e/technician-portal.spec.ts` (renders only) | **ABSENT** | Documented as absent: `TechnicianPortalJobDetail.tsx:26-29` "the ticking elapsed-time counter, the photo strip and the per-task time estimates have no backing collection, so they are absent rather than simulated." `JobDetail.tsx:70-74` still renders `demoAttachments` — three fake filenames. Progress % is derived from the stage rail, which is honest but coarse. |
| 9 | Quality + completion | `app/src/screens/workshop/WorkshopQC.tsx:46,105,129,167` | `POST /jobs/:id/transition` with QC gate + SOD (`server/src/routes/workshop.ts:53-94`) | `job_cards.qc_passed_by` (`schema.ts:222`), `audit_log` | `server/tests/workshop-qc.test.ts` (real Postgres, F-014/F-015), `app/e2e/workshop.spec.ts` | **IMPLEMENTED_UNVERIFIED** (server-verified, UI unverified) | Strongest server logic in the journey: `qc → delivery` requires `jobcards:a` not `e`, plus record-level `checkQcIndependence` and an audit-trail `requireSodClear` (`workshop.ts:64-94`). But the QC **checklist itself** (`WorkshopQC.tsx:21` `QC_CHECKS`) is a hardcoded constant with no persistence — a pass is recorded, the reasons for it are not. |
| 10 | Digital handover / sign-off | `app/src/screens/workshop/WorkshopSignature.tsx:40`, `WorkshopDelivery.tsx:48,76` | `POST /jobs/:id/transition` (`→ invoiced`) only | `job_cards` only | `app/e2e/workshop-flow.spec.ts` | **PARTIAL** | Signature is captured as real canvas strokes but **never leaves the browser** — `WorkshopSignature.tsx:24-25`: "Strokes are kept as paths so the result can be serialised and stored once file storage exists". No signature table, no endpoint, `confirmSignature` (`:127`) does not persist. Delivery odometer/checks go into the transition `reason` (`WorkshopDelivery.tsx:70-76`). |
| 11 | Invoice | `app/src/screens/finance/InvoiceCreate.tsx:278`, `InvoiceDetail.tsx`, `Invoices.tsx`, `InvoiceActions.tsx` | `POST /invoices` (`server/src/routes/invoices.ts:81`), `PATCH :159`, `POST /invoices/:id/issue` (`:228`), `GET /invoices/:id/lines` (`:274`) | `invoices` (`schema.ts:303`), `invoice_lines` (`:336`) | `app/e2e/invoices.spec.ts`, `app/e2e/new-customer-to-paid-invoice.spec.ts`, `server/tests/estimate-money.test.ts`, `app/tests/finance-money.test.ts` | **IMPLEMENTED_UNVERIFIED** | The most complete stage after booking: idempotency keys (`app/src/screens/finance/api.ts:142`), immutability of issued invoices (`api.ts:208`), ceiling re-check on issue (`:231`). Halalas money handling verified in `app/tests/money-f007.test.ts`. |
| 12 | Payment | `app/src/screens/finance/RecordPaymentModal.tsx`, `Payments.tsx`, `RaiseReceiptModal.tsx` | `POST /invoices/:id/payments` (`server/src/routes/invoices.ts:290`), `GET :393`, `POST /receipts` (`:410`) | `payments` (`schema.ts:356`), `receipts` (`:373`) | `app/e2e/new-customer-to-paid-invoice.spec.ts`, `server/tests/writes.test.ts`, `app/tests/finance-integrity.test.ts` | **IMPLEMENTED_UNVERIFIED** | Sub-collection transport documented at `app/src/screens/finance/api.ts:184-198`. No gateway integration — `Stripe-Payment-Processing` is a `featureRows` marketing stub in the registry, not a payment path. |
| 13 | Service history + reminders | history: `app/src/screens/workshop/VehicleHistory.tsx`, `app/src/screens/portals/client/ClientPortalServiceHistory.tsx`; reminders: `ClientPortalReminders.tsx` | history (audit only): `GET /:collection/:id/history` (`server/src/routes/history.ts:159`). **reminders: none** | `audit_log` (`schema.ts:1299`) for record history; **no `service_reminders` table** | `server/tests/history-read.test.ts`; reminders: none | **history PARTIAL / reminders ABSENT** | `GET /:id/history` returns the audit trail of a record, not a vehicle's service history. `VehicleHistory.tsx:20-32` is six hardcoded services with a hardcoded lifetime spend. `ClientPortalReminders.tsx:18-24` is five hardcoded reminders with hardcoded KPI counts ("2", "1", "2", "5") at `:41-46`. `grep -ril reminder server/src` matches only `seed-data.ts`. Nothing schedules, sends or records a reminder anywhere in the root line. |

### Status roll-up

| Stage | Status |
|---|---|
| 1 Appointment booking | IMPLEMENTED_UNVERIFIED |
| 2 Check-in | PARTIAL |
| 3 Job card | IMPLEMENTED_UNVERIFIED |
| 4 Digital inspection | SCAFFOLDED |
| 5 Estimate | CONFLICTING |
| 6 Customer approval | PARTIAL |
| 7 Technician execution + parts consumption | PARTIAL |
| 8 Progress / photos | ABSENT |
| 9 Quality + completion | IMPLEMENTED_UNVERIFIED |
| 10 Digital handover / sign-off | PARTIAL |
| 11 Invoice | IMPLEMENTED_UNVERIFIED |
| 12 Payment | IMPLEMENTED_UNVERIFIED |
| 13 Service history | PARTIAL |
| 13b Reminders | ABSENT |

Zero stages are VERIFIED. The blocking leg is uniform: no build sets `VITE_API_URL`, so no e2e test
exercises a real write.

---

## 2. MOCK-ONLY LIST

Screens on or adjacent to this journey that render hardcoded records instead of calling the API.
All are flagged `MOCK_ONLY` in `project-control/MASTER_REGISTRY.json` unless noted.

**Workshop / journey core**

- `app/src/screens/workshop/WorkshopEstimate.tsx:19` `const PARTS = [` — 4 fabricated parts with prices
- `app/src/screens/workshop/WorkshopEstimate.tsx:26` `const LABOUR = [` — 3 fabricated labour lines
- `app/src/screens/workshop/WorkshopInspection.tsx:18` `const CATEGORIES = [` — inspection checklist is a constant; results persist nowhere but localStorage
- `app/src/screens/workshop/WorkshopQC.tsx:21` `const QC_CHECKS: ChecklistItem[] = [` — QC checklist, no persistence
- `app/src/screens/workshop/WorkshopDelivery.tsx:17` `const DELIVERY_CHECKS: ChecklistItem[] = [` — same
- `app/src/screens/workshop/VehicleHistory.tsx:20-32` `useRecords()` — 6 hardcoded service records
- `app/src/screens/workshop/VehicleInspections.tsx:21-33` `useRows()` — 5 hardcoded inspections `INS-001..005`
- `app/src/screens/workshop/JobDetail.tsx:70` `const demoAttachments` and `:76` `demoComments` — fake attachments/comments on an otherwise data-backed screen (not flagged MOCK_ONLY; a real screen with fake sections)
- `app/src/screens/workshop/ControlTracker.tsx:43` `BAY_DATA`, `:52` `APPROVAL_QUEUE`
- `app/src/screens/workshop/WorkshopCalendar.tsx:25-27` `useSlots()`
- `app/src/screens/workshop/FleetTracking.tsx:20-22` `useVehicles()`
- `app/src/screens/workshop/TowingAssistance.tsx:20-22` `useRequests()`
- `app/src/screens/portals/KioskCheckIn.tsx:24` `FIXTURE_VEHICLES`, `:29` `FIXTURE_SERVICES` — creates a real appointment but picks from fixtures

**Customer-facing (history / reminders / comms)**

- `app/src/screens/portals/client/ClientPortalReminders.tsx:18` `const REMINDERS` + hardcoded KPI values at `:41-46`
- `app/src/screens/portals/client/ClientPortalReviewChat.tsx:28` `REVIEWS`, `:34` `MESSAGES`
- `app/src/screens/portals/misc/PortalCommunications.tsx:19` `MESSAGES`
- `app/src/screens/portals/misc/PortalDashboard.tsx:18` `ACTIVITIES`

**Technician surfaces**

- `app/src/screens/portals/technician/TechnicianPortalTimeClock.tsx:18` `TIME_ENTRIES`
- `app/src/screens/portals/technician/TechnicianPortalAttendance.tsx:17` `ATTENDANCE`
- `app/src/screens/portals/technician/TechnicianPortalDocumentation.tsx:17` `DOCUMENTS`
- `app/src/screens/portals/technician/TechnicianPortalGuides.tsx:17` `GUIDES`
- `app/src/screens/portals/technician/TechnicianPortalSoftware.tsx:17` `SOFTWARE_TOOLS`
- `app/src/screens/portals/technician/TechnicianPortalProfile.tsx:21,28,36` `PERSONAL_FIELDS`, `WORK_FIELDS`, `CERTIFICATIONS`
- `app/src/screens/portals/technician/TechnicianAppJobs.tsx:18` `JOBS`
- `app/src/screens/portals/technician/TechnicianAppClock.tsx:15` `RECENT_PUNCHES`
- `app/src/screens/portals/technician/TechnicianAppHome.tsx:17` `NOTIFICATIONS`
- `app/src/screens/portals/technician/TechnicianAppLookup.tsx:21` `PART_RESULTS`
- `app/src/screens/portals/technician/TechnicianAppProfile.tsx:9,18,25` `PROFILE_INFO`, `STATS`, `SKILLS`
- `app/src/screens/portals/technician/TechnicianMobile.tsx:23,30` `QUICK_ACTIONS`, `ACTIVE_JOBS`

**Parts / procurement adjacent to consumption**

- `app/src/screens/portals/purchase/PurchaseAgentDelivery.tsx:19` `DELIVERIES`
- `app/src/screens/portals/purchase/PurchaseAgentPayments.tsx:19` `PAYMENTS`
- `app/src/screens/portals/purchase/PurchaseAgentOrders.tsx:19` `ORDERS`
- `app/src/screens/portals/purchase/PurchaseAgentQuotations.tsx:19` `QUOTATIONS`
- `app/src/screens/portals/purchase/PurchaseAgentTracking.tsx:19` `SHIPMENTS`
- `app/src/screens/portals/purchase/PurchaseAgentInventory.tsx:19` `INVENTORY`
- `app/src/screens/portals/purchase/PurchaseAgentPriceCompare.tsx:19` `QUOTES`
- `app/src/screens/portals/purchase/PurchaseAgentTasks.tsx:19` `TASKS`
- `app/src/screens/portals/purchase/PurchaseAgentReports.tsx:18` `REPORTS`
- `app/src/screens/portals/vendor/VendorSupplierPortal.tsx:27,36` `ORDERS`, `METRICS`
- The whole `PartsNetwork.*` and `Parts-Network-*` family (7 + 3 routes) — `MOCK_ONLY` in the registry, no backing collection

Registry-wide the count is **174 MOCK_ONLY of 424** (`project-control/MASTER_REGISTRY.json` totals);
the list above is the journey-relevant subset.

---

## 3. BROKEN LINKS

Method: extracted every `to="/…"` and `navigate('/…')` literal in `app/src/screens` and
`app/src/components` (132 targets) and resolved them against the 425 routes in
`project-control/MASTER_REGISTRY.json`.

**Unresolved route target (1):**

- `app/src/screens/auth/StatusScreens.tsx:260` — `<Link to="/support">` ("Contact Support" on the
  account-status screens). No `/support` route exists; the registry has only
  `/public-portal/support` and `/support-chat-dashboard`. This lands on the 404 screen.

**Buttons with no handler (3), all intentional and correctly labelled — listing them so the audit is closed:**

- `app/src/screens/workshop/ApprovalInbox.tsx:322` — `disabled title={refusal}`; the refusal reason is surfaced, correct §36 behaviour
- `app/src/screens/portals/SupplierPortalOrders.tsx:75` — `disabled={!isLive}`; honest off-live state
- `app/src/screens/finance/BankReconciliation.tsx:202` — multi-line `<Button>` whose handler is on a later line

No other dead navigation was found. Route hygiene in the root app is genuinely good — routes are
generated from `app/src/data/generated/screens.ts` via `app/src/routes/index.tsx`, with
`route-redirects.json` catching the 7 renamed paths.

---

## 4. DUPLICATES — `legacy/salis-gms` vs root `app/` + `server/`

Both lines implement this journey. The split is clean and consistent:

| Stage | Root `app/`+`server/` | `legacy/salis-gms` | More complete |
|---|---|---|---|
| Appointment booking | `server/src/registry.ts:223` + `AppointmentForm.tsx` | `client/src/pages/Appointments.tsx`, `server/routes/recurring-appointments.ts`, `appointment_reminders` + `appointment_reminder_settings`/`_logs` tables (`shared/schema.ts:846,7957,7997`) | **legacy** — it has the reminder scheduling the root line lacks entirely |
| Check-in / kiosk | `KioskCheckIn.tsx` (fixture vehicles/services) | `client/src/pages/KioskCheckIn.tsx:29-74` calling `/api/kiosk/sessions`, `/api/kiosk/lookup-customer`, `/api/kiosk/validate-checkin`, `/api/kiosk/checkin`; `server/routes/kiosk.ts` (305 lines) | **legacy** — a real kiosk session lifecycle vs a fixture picker |
| Job card | `job_cards` + transition state machine + SOD (`server/src/routes/workshop.ts:39-118`) | `shared/schema.ts:331` `jobCards` + `:438` `jobCardParts` | **split.** Root has the far better *control* (stage machine, RLS, segregation-of-duties, audit). Legacy has the better *model*: `job_card_parts` with `quantity`, `unitPrice`, `isDeducted`, `deductedAt` — exactly the parts-consumption link the root lacks |
| Digital inspection | none (see stage 4) | `shared/schema.ts:3834` `inspectionTemplates`, `:3854` `vehicleInspections` (with `jobCardId`, `inspectorId`, JSONB `findings` incl. `photoUrls`, `estimateGenerated`/`estimateId`, `customerSignatureId`); routes `server/routes.ts:7329-7460`; UI `client/src/pages/VehicleInspections.tsx:52-61` querying `/api/inspection-templates` and `/api/vehicle-inspections` | **legacy, decisively** — root has nothing |
| Estimate | `server/src/routes/estimates.ts` (money-tested) but no UI caller from the stage screen | `client/src/pages/Estimates.tsx`, `EstimatesQuotations.tsx`, `server/routes/quotations.ts` | **root** for correctness (halalas money, approval ceilings, `server/tests/estimate-money.test.ts`); legacy for the inspection→estimate link |
| Approval | `estimates/:id/approve` + OTP + unified approval queue | `server/routes/__tests__/customer-otp.test.ts`, `OTPVerification.tsx` | **root** — the approval-ceiling + SOD model is materially stronger |
| Parts consumption | `inventory_movements.ref` free text, no job link, no workshop caller | `job_card_parts.isDeducted/deductedAt` FK'd to the card | **legacy** |
| Photos / attachments | none | `shared/schema.ts:3127` `mediaAttachments`, `:3039` `chatAttachments`; `server/routes/uploads.ts` (344 lines, `POST` at `:209`, `GET /uploads/:id` at `:311`) | **legacy** — root has no upload path at all |
| Quality control | `job_cards.qc_passed_by` + SOD-enforced transition; checklist is a UI constant | `shared/schema.ts:11190` `qcInspections`, `:11207` `qcDefects`, `:5866` `qualityChecklists`; `server/routes/quality-control.ts` (325 lines, 7 endpoints); UI `client/src/pages/QualityControl.tsx:183-198` | **split.** Root has the control that matters (a technician cannot pass their own work); legacy has the *records* (checklists, defects, stats) |
| Handover / signature | canvas only, never persisted | `shared/schema.ts:744` `serviceSignatures`, `:3105` `digitalSignatures`, `:11536` `gatePasses` + `server/routes/gate-pass.routes.ts` | **legacy** |
| Invoice / payment | `server/src/routes/invoices.ts` (532 lines: issue, lines, payments, receipts, idempotency, immutability) | `client/src/pages/Invoices.tsx`, `Payments.tsx`, `server/routes/payments-gateway.routes.ts` | **root** for correctness; **legacy** for the payment-gateway integration root does not have |
| Service history + reminders | none (`VehicleHistory.tsx` hardcoded) | `shared/schema.ts:699` `serviceReminders`, `:10887` `serviceReminderTemplates`; `server/routes/service-reminders.ts`, `server/routes.ts:1752,1776,1797,12484,14235`; UI `client/src/pages/VehicleHistory.tsx:88` (`/api/vehicle-history`, with a `mockHistory` fallback) | **legacy, decisively** |

**Overall:** the root line is stronger on *correctness and control* (real-Postgres tests via
`server/tests/harness.ts`, RLS, ULID tenancy, halalas money, RBAC/SOD, audit log, idempotency, an
honest mock seam). The legacy line is stronger on *coverage of this journey's records* (213 pages,
~75 route modules, `server/__tests__` with 166 files). The unification should port legacy's **data
models** for inspection, attachments, signatures, service reminders and job-card parts onto the
root's control plane — not adopt legacy's routes.

Note: legacy `client/src/pages/VehicleHistory.tsx:88` uses `mockHistory` as the `useQuery` default,
so it also renders fabricated rows when the API is silent — the same trap, one layer deeper.

---

## 5. Top 10 gaps, ranked, with the smallest closing change

1. **No build sets `VITE_API_URL`, so all 23 golden paths assert disabled UI, not behaviour.**
   Smallest change: add a `live` Playwright project in `app/playwright.config.ts` whose `webServer`
   sets `VITE_API_URL` against the same ephemeral Postgres `server/tests/harness.ts` already builds,
   and re-point `app/scripts/golden-paths.mjs` at it. Nothing else on this list can reach VERIFIED
   until this exists.

2. **Digital inspection has no persistence at all** — findings live in localStorage
   (`useStageDraft.ts`) and a 500-char transition `reason`. Smallest change: add a
   `job_inspections` table (`jobCardId`, `inspectorId`, JSONB `findings`) modelled on
   `legacy/salis-gms/shared/schema.ts:3854`, register it in `server/src/registry.ts` as a writable
   collection, and have `WorkshopInspection.tsx:78` `useCreate` it before `advance('estimate')`.

3. **The estimate stage screen fabricates its own prices and never creates an estimate**
   (`WorkshopEstimate.tsx:19-30`, `:70`) while `POST /estimates` sits unused. Smallest change: replace
   `PARTS`/`LABOUR` with `useCollection('parts')` + `useCollection('services')` and call
   `repository.estimates.create` before the transition. This is the single highest-value edit in the
   journey — it turns a CONFLICTING stage into a wired one.

4. **Parts consumption is not attachable to a job card.** Smallest change: add `job_card_id` to
   `inventory_movements` (`server/src/db/schema.ts:435`), accept it in
   `server/src/routes/inventory.ts:67`, and expose a "consume part" action on
   `TechnicianPortalJobDetail.tsx` calling the existing `movementApi.record`. The transport already
   exists and is tested (`app/tests/inventory-transport.test.ts`); only the link is missing.

5. **No file storage: photos, attachments and signatures cannot be stored.** Blocks stages 2, 8 and 10
   simultaneously. Smallest change: one `POST /attachments` route + an `attachments` table
   (`entity`, `entityId`, `mime`, `bytes`/`url`), then wire the three existing capture points —
   `WorkshopCheckIn.tsx:209-216`, `WorkshopSignature.tsx:127`, `TechnicianPortalJobDetail.tsx`.

6. **Service reminders do not exist anywhere in the root line** — `ClientPortalReminders.tsx:18` is
   five hardcoded rows with hardcoded KPI counts. Smallest change: port
   `legacy/salis-gms/shared/schema.ts:699` `serviceReminders` as a writable collection, derive due
   reminders from `job_cards` completion + `vehicles.odometer`, and point the portal screen at it.

7. **QC and delivery checklists are UI constants** (`WorkshopQC.tsx:21`, `WorkshopDelivery.tsx:17`) —
   the pass is recorded, the evidence for it is not. Smallest change: persist the checklist result as
   JSONB on the transition (extend `jobTransitionBody` with an optional `checks` field written into
   the existing `audit_log.after`); no new table needed.

8. **Vehicle service history is fabricated** (`VehicleHistory.tsx:20-32`) while the data exists.
   Smallest change: replace `useRecords()` with `useCollection('jobs', { filter: { vehicleId } })`
   joined to `useCollection('invoices')` for cost. Pure client edit, zero server work.

9. **`JobDetail.tsx:70-80` renders `demoAttachments` and `demoComments` on a screen that is otherwise
   data-backed** — the one place in the workshop domain where fake data is mixed into a real screen.
   Smallest change: delete both constants and render the existing `EmptyState` until gap 5 lands.

10. **`app/src/screens/auth/StatusScreens.tsx:260` links to a non-existent `/support`.**
    Smallest change: one line — repoint to `/support-chat-dashboard`, or add `"/support":
    "/support-chat-dashboard"` to `app/route-redirects.json` so the registry generator picks it up.

---

### Method / limits

- `grep` line windows only; no file was read whole; `node_modules` untouched; nothing installed, built or run.
- Statuses use `project-control/MASTER_REGISTRY.json` (generated 2026-09-04) and
  `project-control/GOLDEN_PATHS.json` as classification evidence, cross-checked against source.
- `dataBacked: true` in the registry means "reads a repository collection", **not** "reads a live API" —
  the distinction is the subject of the note at the top of this document.
