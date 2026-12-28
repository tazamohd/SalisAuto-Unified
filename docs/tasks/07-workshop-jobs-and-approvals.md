# 07 — Workshop, jobs & approvals

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Appointments, arrivals, technicians, inspection, estimate decisions, repair/QC and delivery workflows.

**39 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [FIX-004](07-workshop-jobs-and-approvals.md#fix-004) | P1 | Add technician and bay assignment at check-in |
| [FIX-006](07-workshop-jobs-and-approvals.md#fix-006) | P1 | Integrate canonical job-card stage filtering |
| [FIX-007](07-workshop-jobs-and-approvals.md#fix-007) | P1 | Deliver job-card bulk actions or record approved exclusion |
| [FIX-008](07-workshop-jobs-and-approvals.md#fix-008) | P1 | Resolve inspection measured-readings deferral |
| [FIX-009](07-workshop-jobs-and-approvals.md#fix-009) | P1 | Resolve job-card total deferral |
| [FIX-010](07-workshop-jobs-and-approvals.md#fix-010) | P1 | Resolve estimate validity deferral |
| [FIX-011](07-workshop-jobs-and-approvals.md#fix-011) | P1 | Deliver estimate channel sending or record approved exclusion |
| [FIX-012](07-workshop-jobs-and-approvals.md#fix-012) | P1 | Verify customer per-line acceptance flow |
| [BOARD-004](07-workshop-jobs-and-approvals.md#board-004) | P1 | Port and verify AppointmentsCalendar |
| [BOARD-005](07-workshop-jobs-and-approvals.md#board-005) | P1 | Port and verify CheckIn |
| [BOARD-006](07-workshop-jobs-and-approvals.md#board-006) | P1 | Port and verify JobCards |
| [BOARD-007](07-workshop-jobs-and-approvals.md#board-007) | P1 | Port and verify JobCardDetail |
| [BOARD-008](07-workshop-jobs-and-approvals.md#board-008) | P1 | Port and verify Inspection |
| [BOARD-009](07-workshop-jobs-and-approvals.md#board-009) | P1 | Port and verify Delivery |
| [BOARD-010](07-workshop-jobs-and-approvals.md#board-010) | P1 | Port and verify Estimate |
| [BOARD-015](07-workshop-jobs-and-approvals.md#board-015) | P1 | Port and verify TechMyJobs |
| [BOARD-042](07-workshop-jobs-and-approvals.md#board-042) | P1 | Port and verify BookAppointment |
| [BOARD-045](07-workshop-jobs-and-approvals.md#board-045) | P1 | Port and verify QualityCheck |
| [BOARD-049](07-workshop-jobs-and-approvals.md#board-049) | P1 | Port and verify TechBoard |
| [BOARD-066](07-workshop-jobs-and-approvals.md#board-066) | P1 | Port and verify Arrivals |
| [BOARD-028](07-workshop-jobs-and-approvals.md#board-028) | P2 | Port and verify Approvals |
| [BOARD-038](07-workshop-jobs-and-approvals.md#board-038) | P2 | Port and verify CustomerEstimate |
| [BOARD-043](07-workshop-jobs-and-approvals.md#board-043) | P2 | Port and verify InspectionTemplates |
| [BOARD-044](07-workshop-jobs-and-approvals.md#board-044) | P2 | Port and verify RepairGuide |
| [BOARD-050](07-workshop-jobs-and-approvals.md#board-050) | P2 | Port and verify TechnicianProfile |
| [BOARD-063](07-workshop-jobs-and-approvals.md#board-063) | P2 | Port and verify CustomerBooking |
| [BOARD-067](07-workshop-jobs-and-approvals.md#board-067) | P2 | Port and verify CustomerJob |
| [LIVE-D07](07-workshop-jobs-and-approvals.md#live-d07) | P2 | Inconsistent demo technician workload |
| [API-002](07-workshop-jobs-and-approvals.md#api-002) | P1 | Reception arrival queue |
| [API-003](07-workshop-jobs-and-approvals.md#api-003) | P1 | Job hold tracking |
| [API-004](07-workshop-jobs-and-approvals.md#api-004) | P1 | Staff-side customer approval context |
| [API-043](07-workshop-jobs-and-approvals.md#api-043) | P2 | Selected-job workshop navigation |
| [API-044](07-workshop-jobs-and-approvals.md#api-044) | P2 | Replaced-part registration and job histories |
| [SAL-D2](07-workshop-jobs-and-approvals.md#sal-d2) | P1 | Decide estimate approval eligibility across layers |
| [SAL-08](07-workshop-jobs-and-approvals.md#sal-08) | P2 | Dashboard and Job Cards status data disagree (Medium) |
| [SAL-11](07-workshop-jobs-and-approvals.md#sal-11) | P1 | Draft estimates expose approval actions (Medium) |
| [SAL-12](07-workshop-jobs-and-approvals.md#sal-12) | P2 | Customer approval shows work without an estimate (Medium) |
| [SAL-22](07-workshop-jobs-and-approvals.md#sal-22) | P3 | Empty job-card sections use filter copy (Low) |
| [SAL-23](07-workshop-jobs-and-approvals.md#sal-23) | P3 | Arabic mobile Job Cards placeholder remains English (Low) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](03-database-migrations-and-contracts.md#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T03](02-engineering-ci-and-test-foundations.md#rem-t03) | 02 — Engineering, CI & test foundations |
| [REM-T04](02-engineering-ci-and-test-foundations.md#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T07](02-engineering-ci-and-test-foundations.md#rem-t07) | 02 — Engineering, CI & test foundations |
| [REM-T13](05-design-system-navigation-and-localization.md#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](05-design-system-navigation-and-localization.md#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T18](06-data-provenance-and-demo-policy.md#rem-t18) | 06 — Data provenance & demo-write policy |
| [SET-001](05-design-system-navigation-and-localization.md#set-001) | 05 — Design system, navigation & localization |
| [SET-002](05-design-system-navigation-and-localization.md#set-002) | 05 — Design system, navigation & localization |
| [SET-004](05-design-system-navigation-and-localization.md#set-004) | 05 — Design system, navigation & localization |
| [SET-006](05-design-system-navigation-and-localization.md#set-006) | 05 — Design system, navigation & localization |
| [SET-007](05-design-system-navigation-and-localization.md#set-007) | 05 — Design system, navigation & localization |
| [SET-010](05-design-system-navigation-and-localization.md#set-010) | 05 — Design system, navigation & localization |
| [FIX-005](05-design-system-navigation-and-localization.md#fix-005) | 05 — Design system, navigation & localization |
| [FIX-014](05-design-system-navigation-and-localization.md#fix-014) | 05 — Design system, navigation & localization |
| [BOARD-076](05-design-system-navigation-and-localization.md#board-076) | 05 — Design system, navigation & localization |
| [BOARD-077](05-design-system-navigation-and-localization.md#board-077) | 05 — Design system, navigation & localization |
| [SAL-PARITY](14-qa-operations-documentation-and-release.md#sal-parity) | 14 — QA, operations, documentation & release |

## Full original task cards

### FIX-004

**Add technician and bay assignment at check-in**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T02; REM-T03; REM-T07; REM-T00
- Source: DESIGN; OLD-TASKS FIX-004

Acceptance: Inspect existing job-assignment contract and permission; valid selection persists and survives reload; invalid and unauthorized assignment fails safely.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-18, A015, closed 2026-12-27):
- Contract and permission inspected: no new endpoint. The technician uses `POST /jobs/:id/assign` (`server/src/routes/workshop.ts`), and the bay uses `PUT /jobs/:id/bay` (`server/src/routes/workshop-ops/service-bays.ts`, body `jobBayAssignBody`). Both are gated on `jobcards:e`, and the server owns the stage, blocked-bay, occupied-bay and version rules.
- `app/src/screens/workshop/WorkshopCheckIn.tsx` gains a "Technician and bay" panel. It holds `AssignTechnicianControl`, reused from the job card, and the new `CheckInBay.tsx`. Each write happens when its button is pressed, not in the check-in draft, and the current bay is read back from `GET /workshop/bays/board`, so it survives a reload.
- Only free, in-service bays are offered. A server refusal is shown in the server's own words, and a role without `jobcards:e` sees no controls.
- Tests: `app/tests/component/workshop-check-in-assignment.test.tsx`.
- Decided by the product owner (2026-12-18): technician and bay assignment at check-in stays with roles that hold `jobcards:e` (advisor, manager, owner). `frontdesk` keeps `jobcards: 'vc'` and does not see the panel. No RBAC change.
- **Disposition:** closed. The product owner decided this on 2026-12-27, based on the evidence above.

### FIX-006

**Integrate canonical job-card stage filtering**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-006

Acceptance: Resolve competing strips; one stage filter supplies correct counts and reads/writes the URL; associated tests pass.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-18, A015, closed 2026-12-27):
- The competing strips were the stage pipeline (`?stage=`) and a row of board-status tabs (`?status=`). Both reached `app/src/screens/workshop/JobCards.tsx` through merge `442f251f`. The pipeline counted every card regardless of search, technician, period or status, so a stage could promise rows it would not show. The design (`project/workshop-flow/JobCards.dc.html`) draws one stage strip with counts.
- The pipeline strip is now the one stage filter and still reads and writes `?stage=`. Its counts are taken over the list with every other filter applied. Board status moved from tabs to a field filter (a Status select beside Technician), still in the URL as `?status=` and listing the shared `BOARD_STATUSES` instead of a local copy.
- Tests: `app/tests/component/job-cards-stage-filter.test.tsx` (7). Run against the previous screen, 4 fail (the second strip, and counts through status, search, and stage plus status); the 3 URL tests pass on both, since URL handling already worked.
- **Disposition:** closed. The product owner decided this on 2026-12-27, based on the evidence above.

### FIX-007

**Deliver job-card bulk actions or record approved exclusion**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T02; REM-T03; REM-T07; REM-T00
- Source: DESIGN; OLD-TASKS FIX-007

Acceptance: Define action set; deliver row selection, permission checks and partial-failure feedback with persistence, or record approved exclusion.

- [x] Evidence and closure disposition recorded.

Disposition (2026-12-18, A015): **closed as an approved exclusion.** The product owner confirmed on 2026-12-18 that the existing exclusion stands.
- The exclusion: the owner descoped the Job Cards bulk-actions bar on 2026-11-01. It covers row selection, select-all, the navy bulk bar and its one action, "إسناد فني · Assign technician". The decision is recorded in `project-control/design-port/WAVE-0.md` under *Decisions taken*. The 2026-11-02 correction there changed the reason given for the decision, not the decision itself.
- How it is enforced: `app/e2e/quadrants/JobCards.spec.ts` asserts that the table has no checkbox. `app/src/screens/workshop/JobCards.tsx` passes no `selection` to `DataTable`.
- If the bar is ever revived: it would loop over `POST /jobs/:id/assign` (`server/src/routes/workshop.ts`, `jobcards:e` plus the garage's assign roles) one card at a time and report each card's success or failure. Two things are open before that:
  1. Each call supersedes that card's live assignment offer. Someone has to decide what superseding several offers at once should mean.
  2. The generic `POST /jobs/bulk-update` cannot be used for this. It runs in one transaction, so one refused card fails them all, and it skips the assign route's offer and role checks.
- No code change.

### FIX-008

**Resolve inspection measured-readings deferral**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-008

Acceptance: Inspect the implementation commit and board, define required readings and source; deliver real data with units and missing-state behavior, or record approved exclusion.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-18, A015, closed 2026-12-27):
- **What was missing.** The deferral is recorded in `project-control/design-port/WAVE-0.md`: the inspection board shows pad thickness, tread depth and battery voltage and charge, but `inspection_findings` had no number or unit column. This was re-checked against the schema before building, and `diag_findings` has none either.
- **Readings defined.** The product owner chose to build only the board's own readings:
  - `pad_thickness` (mm) on Brake Pads
  - `tread_depth` (mm) on Tire Tread
  - `battery_voltage` (V) and `battery_charge` (%) on Battery

  The contract's `INSPECTION_MEASUREMENTS` fixes each key's unit and upper bound. The app's `INSPECTION_READINGS` in `inspection-points.ts` mirrors it.
- **Source and storage.** The source is what the technician measures and types at the point. Migration **0183** was allocated by the product owner on 2026-12-18, since L3 had allocated no range to this lane; it was renumbered **0184** on 2026-12-22 because main merged `0183_no_cascading_deletes` (RB-11) first, and renumbered again to **0187** the same day, after main merged 0184–0186, and to **0188** on 2026-12-23, after main merged `0187_customer_signing_alternatives`, to 0189 the same day, after main merged `0188_tier1_composite_reference_integrity`, to 0190 on 2026-12-24, after main merged `0189_tier2_ownership_reference_integrity`, to 0191 the same day, after main merged `0190_tier3_remaining_reference_integrity`, to 0192 after `0191_undeclared_reference_integrity`, to 0195 after `0194_expense_permission_overrides`, to 0196 after `0195_rbac_matrix_org_level`, and to **0197** on 2026-12-25 after `0196_appointment_bay_link`. It adds `inspection_findings.measurements`:
  - a jsonb list of `{ key, hundredths }`, defaulting to `[]`, with a CHECK that it is an array;
  - values are integer hundredths of the unit, so no float is ever stored.

  No RLS change. Both write paths accept the list: `POST /job-cards/:id/inspection-findings` and the generic PATCH, where the list is replaced whole. The contract refuses an unknown key, a value over the bound, a fraction of a hundredth, a negative value, a repeated key, and a unit sent in the body. Readings freeze with the severity once a finding is released to the customer (409).
- **Missing state.** A point that takes readings and has a verdict but no figure shows "Not measured", never a zero. A point that takes none shows nothing. Findings recorded before 0197, or read from a server that does not send the field, also read as not measured.
- **On screen** (`WorkshopInspection.tsx`, `InspectionReadings.tsx`):
  - The figure and unit appear under the point's name. Digits are Latin and LTR; labels and units are translated.
  - Fields in the point's details save on blur. Arabic digits and the Arabic decimal separator are accepted.
  - A figure the server would refuse is held back with the reason shown.
  - The fields are disabled once the finding is released.
- **Not built.** The board's single result-panel measurement list is not drawn (the figures sit on their points), and neither is the customer health-check report.
- **Tests.**
  - `server/tests/inspection-finding-measurements.test.ts` (23, against PostgreSQL 16; a second CHECK refuses a negative, fractional or missing value written straight to the table)
  - `app/tests/component/workshop-inspection-readings.test.tsx` (10)
- **Disposition:** closed. The product owner decided this on 2026-12-27, based on the evidence above and with the limits it records.

### FIX-009

**Resolve job-card total deferral**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-009

Acceptance: Define authoritative total calculation/currency and source; render correct real totals with missing-state handling, or record approved exclusion.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-19, A015, closed 2026-12-27):
- **What was missing.** `project-control/design-port/WAVE-0.md` records the job-card board's Total column as owed: a job card holds no money, and the list row had nothing to show. This was re-checked before building. `job_cards` has no money column; invoices and estimates each carry a `job_card_id` and a server-computed `total_halalas`.
- **Total defined.** The product owner chose this rule on 2026-12-19. The contract's `entities/job-total.ts` holds it:
  1. the job's live invoices (every status but `cancelled` and `rejected`), summed, each net of credit notes (`total − credited`); a draft counts. A fully credited invoice counts as zero and still hides the estimate behind it. Debit notes are not added;
  2. otherwise the job's most recently approved estimate. Earlier approved estimates are not added, because a changed quote is a new estimate and summing would count the work twice;
  3. otherwise no total. That is shown as missing, never as zero.
- **Duplicates flagged by migration 0184.** Since 0184 a job card holds one live invoice. An issued duplicate from before that rule is flagged (`job_card_duplicate_of`) and left unchanged. On 2026-12-22 the product owner chose to keep such a duplicate in the job's total. It is a real tax invoice until finance reverses it with a credit note, and once credited it counts net of that credit as any other invoice does. Until then the job's total shows both bills. Test: `server/tests/job-totals.test.ts`, "sums the live invoices net of credit, and leaves out cancelled and deleted ones".
- **Currency and source.** The currency is SAR, the only one the books keep, in integer halalas. Only the server computes the figure, in `modules/job-totals/` (service and repository). The browser does no arithmetic on it.
- **Who sees it.** A total comes only from money the caller may already see. Invoice totals need `invoices:v`. Estimate totals need `estimates:v` and the "Estimate prices" field not hidden from the role (`FIELD_RULES`):
  - QC holds neither grant, so it gets no totals and no column.
  - Technician holds `estimates:v`, but estimate prices are hidden from it (the same rule that strips them from `GET /estimates`), so it also gets none. salis-db-guard caught this in review.
  - Parts sees an approved estimate's figure and never an invoice's.
  - Portal logins and the platform login are refused (403).
- **Route.** `GET /job-totals?ids=…` takes at most 100 job-card row ids and is gated on `jobcards:v`. It runs under the caller's RLS. It also counts only documents of job cards the caller can read, because `invoices` and `estimates` carry no assigned-technician policy. So another tenant's job card, a deleted one, and (for an own-scoped user) an unassigned one all read exactly like an unquoted job. No migration was needed.
- **Follow-up (not done).** `invoices` and `estimates` have no index on `job_card_id`, so each lookup filters the org's live documents. That is fine at a page of 100 ids today. salis-db-guard recommends partial indexes `(org_id, job_card_id) WHERE deleted_at IS NULL` on both tables in a later migration.
- **On screen** (`JobCards.tsx`, `apis-job-totals.ts`):
  - A Total column on the desktop list and a total row on the mobile card, read for the page on screen.
  - Each total shows its source under the figure: "Invoiced", "Several invoices" or "Approved estimate".
  - A job with no total reads "Not quoted", or "Not invoiced" to a caller who sees invoices only. A failed read shows "Total unavailable".
  - The column is drawn only against the live API, because there is no fixture fallback.
- **Not built.**
  - The CSV export still has no totals: it covers every filtered card, and totals are read one page at a time.
  - The column cannot be sorted by total, for the same reason.
  - The board's plate and phone sub-lines remain owed.
- **Tests.**
  - `server/tests/job-totals.test.ts` (22, against PostgreSQL 16; removing the job-card filter makes the own-scope and deleted-card tests fail)
  - `packages/contract/test/job-total.test.ts` (5)
  - `app/tests/component/job-cards-totals.test.tsx` (8)
- **Disposition:** closed. The product owner decided this on 2026-12-27, based on the evidence above and with the limits it records.

### FIX-010

**Resolve estimate validity deferral**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-010

Acceptance: Define expiry source and date/time interpretation; render correct validity and missing-state behavior, or record approved exclusion.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-19, A015, closed 2026-12-27):
- **What was deferred, re-checked.** `project-control/design-port/WAVE-0.md` held the estimate board's "Valid until 31 Oct 2026" line back because `validUntil` "is not a field on `estimateRow`". That was half true. The column `estimates.valid_until` (`timestamptz`) exists and has been accepted on create since the router was written. The registry has also served it on every estimate row since the approval screens needed it (`registry/domains/workshop.ts`, covered by `server/tests/estimate-money.test.ts`). Only the contract row did not declare it. No migration or route change was needed.
- **Expiry source.** `estimates.valid_until` and nothing else. `estimateRow.validUntil` now declares it as a nullable instant. When it is empty, no period is assumed: a validity date is a term of a priced document, and a screen inventing one would be quoting for the shop.
- **Date and time interpretation** (`app/src/lib/estimate-validity.ts`):
  - The stored value is the last instant the price holds.
  - It is shown as a calendar day in the workshop's time, Riyadh, with its Umm al-Qura Hijri reading (`formatDualDate`). So 21:30 UTC on 31 October reads as 1 November, as it is in Riyadh.
  - A form that asks for a day stores the end of that day in Riyadh, `T23:59:59+03:00` (Saudi Arabia keeps no daylight saving). `QuoteNew` used to store the end of the day in the browser's own zone.
  - An estimate has lapsed strictly after the instant, which is the contract's `checkEstimateFresh`, the rule the approve route already runs. It has also lapsed when it is marked `expired`, whatever its date says. A unit test holds the app's reading to the contract rule at the boundary.
- **On screen.**
  - **Estimate board** (`WorkshopEstimate.tsx`), under the summary:
    - a valid quote reads "Valid until" with the Gregorian and Hijri day;
    - a lapsed quote reads "This estimate has expired" with the date it was valid until, in orange ink with an icon;
    - an estimate with no date says so;
    - a row that does not carry the field (the fixture build) says nothing, because it is not known to have none.
    - A lapsed quote is no longer offered for approval (the server refused it anyway). The hint under the button now explains the lapse instead of the draft message it used to show for an expired estimate.
  - **Printed estimate** (`EstimatePrint.tsx`). This sheet goes to the customer. It used to print the raw stored instant (`…T20:59:59.000Z`) when a date was set, and "30 days from date of issue" when none was. Its terms list also promised "valid for 30 days" whatever the date said. It now prints the Riyadh day with its Hijri reading, or "Not set", and the 30-day term is gone.
- **Not built.**
  - ~~No screen edits an estimate's date after it is created.~~ Built with BOARD-010: the estimate screen sets, changes and clears it, and the server now stores it on an edit (it was dropped before).
  - Nothing moves an estimate to `expired` when its date passes. The status changes only by hand, and the date alone already stops an approval.
  - The branded document renderer (`server/src/branding/assemble.ts`, `dateOnly`) reads `estimate.validUntil` as a UTC day. That matches the Riyadh day for every date a form stores (23:59:59 Riyadh is 20:59:59 UTC), but not for an arbitrary instant set through the API.
  - The print view's "All parts carry manufacturer warranty" term is also not backed by any record (see WAVE-0's warranty row). It is left for its own item.
- **Tests.**
  - `packages/contract/test/estimate-validity.test.ts` (4)
  - `app/tests/unit/estimate-validity.test.ts` (12, including parity with `checkEstimateFresh`)
  - `app/tests/component/workshop-estimate-validity.test.tsx` (7; removing the lapsed guard on the Approve button makes the lapsed test fail)
  - `app/tests/component/estimate-print-validity.test.tsx` (2; this test found the 30-day term)
- **Disposition:** closed. The product owner decided this on 2026-12-27, based on the evidence above and with the limits it records.

### FIX-011

**Deliver estimate channel sending or record approved exclusion**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T02; REM-T03; REM-T07; REM-T00
- Source: DESIGN; OLD-TASKS FIX-011

Acceptance: Verify real WhatsApp/SMS delivery and failure/retry feedback for agreed channels, or record approved exclusion.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-19, A015, closed 2026-12-27). The product owner chose "feedback and retry only" on 2026-12-19: no migration, and real delivery is verified by a person in staging.
- **What already existed, re-checked.**
  - Sending works today from two places: the estimate board's customer panel (`EstimateCustomerPanel.tsx`) and the customer-approval screen's card (`SendApprovalLinkCard.tsx`).
  - Both call `POST /estimates/:id/issue-approval-link` with a channel (WhatsApp or SMS). The server mints a single-use link, sends it through the messaging transport (Unifonic live, an honest test transport, or a refusing default), audits the outcome, and returns one of six results: `accepted`, `sent_mock`, `failed`, `unavailable`, `opted_out`, `no_phone`.
  - Issuing a new link marks every earlier active link for that estimate as superseded (`services/approval-link-service.ts`).
- **What was wrong.**
  - The estimate board's panel showed every outcome, failures included, in the blue success style with an Info icon. The customer-approval card showed the same failure in orange. The two kept separate copies of the outcome text.
  - Neither offered a retry after a failed send. The only way to resend was the main Send button, which uses whatever channel the picker shows.
- **Built.**
  - One table, `screens/workshop/approval-link-delivery.ts`, holds the outcome text and sorts each outcome into one of three kinds:
    - **sent** (`accepted`, `sent_mock`): blue, check icon.
    - **retry** (`failed`): the provider refused or could not be reached. Orange, warning icon, the reason, and a Try again button.
    - **manual** (`unavailable`, `opted_out`, `no_phone`): sending again cannot help. Orange, warning icon, the reason, and no retry. The link is there to copy, and for an opt-out the other channel is still on the picker.
  - Try again resends on the channel that failed, not on whatever the picker has moved to since. A note beside it says that a new link is issued and the current one stops working, which is what the server does.
  - Both screens use the table, so they no longer disagree.
- **Still says "accepted", never "delivered".** The provider's later delivery report lands in `message_deliveries` through the signed Unifonic webhook. But that row carries no link to the approval link (only a `purpose` and a masked number), so no screen can say the customer received the message. Linking them needs a migration, and the product owner left it out of scope.
- **Not verified: real delivery (excluded from this release, see Disposition).** This needs a person with a staging deployment and the provider's live credentials. The variable names are in `MESSAGING_KEYS` and `WHATSAPP_KEYS` in `server/src/integrations/config.ts`, and `MESSAGING_WEBHOOK_SECRET` is needed for reports. The check:
  1. send an approval link by SMS and by WhatsApp to a phone you hold;
  2. confirm the panel reads "Sent. The provider accepted the message.";
  3. confirm the message arrives and its link opens the estimate;
  4. confirm a `message_deliveries` row moves to `delivered`;
  5. send to a customer with no number and to one opted out of estimate messages, and confirm the warnings.
- **Tests.**
  - `app/tests/component/approval-link-retry.test.tsx` (12). It covers the six-outcome sort; the warning, retry and link replacement on both screens; and no retry where it cannot help. If Try again sends on the picker's channel instead, both retry tests fail.
  - The existing `customer-approval-send-link.test.tsx` still passes unchanged.
- **Disposition:** closed with an approved exclusion. On 2026-12-27 the product owner left real WhatsApp and SMS delivery of the estimate approval link out of this release. No message has been confirmed as arriving on a phone. Nothing is switched off: with provider credentials set, the Send button still sends, so run the check above before a workshop relies on it. Without them, staff copy the link and send it themselves.

### FIX-012

**Verify customer per-line acceptance flow**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-006; REM-T02; REM-T03; REM-T07; REM-T00
- Source: DESIGN; OLD-TASKS FIX-012

Acceptance: Verify acceptedLineIds persists, staff/customer links reach the correct flow, and approval permissions and failure behavior are correct.

- [x] Evidence and closure disposition recorded.

**FIX-012 evidence (2026-12-19): verified, with four fixes.**

- **The selection persists.**
  - `POST /public/estimates/:token/sign` checks `acceptedLineIds` before the link is consumed. An empty list, or a line from another estimate or tenant, is a 400 and the link stays live.
  - The selection is written to `approval_evidence.accepted_line_ids` in the same transaction as the estimate change. Omitting it means every line, stored as `null`; the signed-in portal path (`estimate-otp`) always records `null`, because it signs every line.
  - Lines left unticked become `declined_jobs` rows and are retired. The totals are recomputed by `computeInvoiceTotals`, so the shop's later approval and the invoice are judged on the accepted total.
  - New assertions in `server/tests/approval-link-review.test.ts` read the evidence row (`[keep]` for a partial selection, `null` for approve-all). They also run the staff approval after a partial sign and check that it approves the re-totalled estimate.
- **Each link reaches its flow.**
  - The customer link is `APPROVAL_LINK_BASE_URL?token=…`. It defaults to `/estimate-approval`, the route `app/src/routes/index.tsx` registers for `EstimateApproval`, and the reminder worker builds the same URL.
  - Signing records the customer's acceptance only. The estimate stays `sent`, and the shop's approval remains the separate `POST /estimates/:id/approve`.
- **Permissions.** `issue-approval-link` and `approve` keep their `requirePermission` checks. An advisor approving gets 403 (`estimate-lifecycle.test.ts`). Public routes are reachable only with the token; the token and estimate-binding tests are in `approval-links.test.ts` and `approval-link-review.test.ts`.
- **Failure behaviour.**
  - A used link answers 410 `link_used`. An expired link, or one bound to an older estimate version, answers 410 `link_expired`. An unknown token answers 404.
  - The page names each of these. A refused sign keeps the page open with the server's reason.
- **Fixed on the way.**
  1. `estimateApproveBody` accepted `acceptedLineIds`, but staff approval ignored it and approved every line. The field is removed and the body is strict, so the route answers 400 on `acceptedLineIds`. Customers choose lines on the link, and staff decline one line with `POST /estimates/:id/lines/:lineId/decline`.
  2. The customer page promised "A signed PDF will be emailed to you" (twice). Nothing sends one, so the sentence is removed.
  3. A decline told the customer "Your vehicle is scheduled for collection". Nothing books a collection, so it now says the decision was sent to the workshop.
  4. The partial-approve button joined the two totals with an English "of" outside `t()`. It is now one translated template, with Arabic.
- **Tests.**
  - `app/tests/component/public-estimate-line-acceptance.test.tsx` (8): only the ticked lines are sent, approve-all sends every line, an approval with no lines is refused, a refused sign keeps the page, the honest copy after a decision, and the used and expired link titles. Mutation check: sending every line regardless of the ticks fails the first test.
  - The server, the contract (401) and the existing app approval tests pass.

### BOARD-004

**Port and verify AppointmentsCalendar**

- Priority / suggested owner: P1 / Unassigned
- Status: Built and checked; the owner accepted the differences (2026-12-27)
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-004

Candidate: `AppointmentCalendar` `/appointment-calendar`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-22, A015, closed 2026-12-27):
- **Identity.** The board `AppointmentsCalendar` is the routed screen `AppointmentCalendar` at `/appointment-calendar` (`app/src/screens/workshop/AppointmentCalendar.tsx`). Both alias maps carry it, and it is ported per `project-control/design-port/WAVE-0.md` ("Screens — appointments", 2026-11-12), with its four recorded gaps.
- **Defect found and fixed: whole days fell off the calendar.** The screen read one list page of appointments, at most 200 rows, sorted by start minute across every date. Once a garage had more than 200 bookings on its books, whole days dropped off the grid with no message. Saving a booking did not bring them back.
  - It now reads only the days on screen: the selected day in the day view and on the phone, and the Sunday-to-Saturday week the grid draws in the week view (`weekDays`, now shared with `CalendarGrid.tsx`).
  - Each day is read with `filter[scheduledDate]` and paged to its end, bounded at 50 pages as `useWholeCollection` is. The server already filters on that column (`server/tests/appointment-series.test.ts`).
  - Fixture rows carry no date, so fixture mode reads the whole collection.
  - "No appointments booked yet" now comes from a one-row read of the collection, so an empty day is never shown as an empty book.
  - The read sits under the `appointments` cache key, so a confirm or an edit refreshes it. It is cached in the list envelope (`{ rows, page }`), which is where `useUpdate` finds a row's `_version`. salis-gate-keeper caught that the first version cached a plain array: edits from the calendar then went out with no version and could silently overwrite a newer change instead of meeting a 409.
- **Tests.** `app/tests/component/appointment-calendar-days.test.tsx` (4):
  - a booking of today is shown with 210 bookings of another day ahead of it, against the API and on fixtures; against the API only the day on screen is read;
  - the week view reads all seven days of the week it draws;
  - confirming a booking from the calendar sends its version.
  - Mutation checks: with the old read, both variants of the first test fail; with the schedule cached as a plain array, the version test fails.
  - The other appointment suites (50 tests), `npm run gates` and the app typecheck pass.
- **Live lane.** CI's "Live API end-to-end" job ran FD3 (book on `/appointments`, reschedule from the calendar's panel, the moved block drawn on its day) and WF2 (open the job card from a calendar booking) against the real API and PostgreSQL on the merge of `d442f2f0` (`dde899b8`): both passed, 48 passed and 1 skipped in the lane. Their comments on how the calendar reads were corrected in `303d81b3`.
- **Sweeps (salis-sweeps, before the design fixes).** Quadrants 28/28 (`e2e/quadrants/AppointmentsCalendar.spec.ts`, light/dark × en/ar); axe inventory, tablet (8 sizes) and RTL geometry 12/12 for `/appointment-calendar`; `audit-arabic --only /appointment-calendar` clean at 1280 (owner, frontdesk) and 390.
- **Design review (salis-design-review) against `AppointmentsCalendar{,.Dark,.Mobile}.dc.html` and `States.dc.html`.** Fixed with existing data:
  - hour lines on `--chip` (they were near-invisible), the dark day-view column head on the page colour, and the week's weekday names from `Intl` instead of hand-kept arrays;
  - bay heads from `nameAr` in an Arabic session, the other name and code under it;
  - the blocked bay: WAVE-0 recorded it as having no data, but `service_bays.status`/`blocked_reason` exist (migration 0042). A blocked bay used to vanish from the grid; it now stays, dashed across the window with its reason, with a legend entry;
  - the subtitle counts the week in the week view;
  - load error: "Couldn't load appointments" with the board's reassurance line, not the server's raw text; the empty book carries the Book link on the desktop; a bay filter with no bookings says "No bookings on this bay";
  - the controls on the title row and "Today's arrivals" at the end of the trail; the chrome labels as Arabic · English pairs in both languages through `tPair` (the calendar's pairs added to `chrome-pairs.ts`, copied from the dictionaries; "Bay blocked" Arabic copied from the board);
  - the phone card's Confirm solid blue, so the Book bar is the view's one orange.
  - Tests: `app/tests/component/appointment-calendar-board.test.tsx` (6), each failing against the code before the fixes; `workshop-schedule.test.tsx` now asserts the paired tab and link names.
- **Gate-keeper (salis-gate-keeper) and the sweeps re-run after the fixes.** Gates, logical CSS, aria copy and typecheck clean; every new `chrome-pairs.ts` value equals the dictionaries'. The sweeps re-ran on a fresh build: quadrants 28/28, axe/tablet/RTL 12/12, the Arabic audit clean in all three runs. Two defects it found are fixed: the empty book showed two Book links (the header's now steps aside while the empty state carries one; `tests/read-empty-states.test.tsx` caught it), and the phone Confirm's busy ring was blue on blue, so `Button` gained a `blue` variant whose ring takes the white label colour (`tests/component/Button.test.tsx`). Its advisories stay open: the Arabic "منصة محجوزة" (the board's wording) can read as "booked" on a booking calendar and uses منصة where the screen says مسار الخدمة; the desktop panel's Confirm is orange beside the orange Book link; a blocked bay has no blocked state on the phone; 11px text in the column heads; and the local `Pair` repeats `Bilingual`'s inline mode with `tPair`.
- **Still open (accepted 2026-12-27, see Disposition).** WAVE-0's three data gaps (open-slot count, customer phone, "Suggestion only" card). The segmented group-by control (no such component; the `Tabs` pill stays), the block's third line, the legend's clock time and small phone sizes. Product owner's decision (2026-12-22): solid blue reads "Completed" — appointments' only solid-blue status is `completed`, and the legend, blocks and phone cards already say so, so no change. Product owner's decision (2026-12-22): the panel's main action follows the booking's stage, on the desktop panel and the phone card alike — unconfirmed: Confirm booking; confirmed and due today: Check in, to the arrivals board where the arrival is recorded and the job card opened; completed: Open job card, the card the booking became, read with `GET /jobs?filter[appointmentId]=` (the server's `jobs` collection now filters on `job_cards.appointment_id`, indexed since DF-007; `server/tests/jobs-by-appointment.test.ts` proves the read and that another organization reads nothing); anything else, or a completed booking whose card cannot be read: Open booking. Tests: the stage block in `app/tests/component/appointment-calendar-board.test.tsx` (the Check in, Open job card and phone tests fail against the previous screen). The database review (salis-db-guard) approved the filter: RLS stays the boundary, the value is a bound parameter, an unknown or malformed id reads an empty list, and another organization reads an empty list. Its follow-up, not blocking at today's scale: the tenant policy's `OR` keeps `org_id` out of the index condition, so `job_cards_appointment_idx (org_id, appointment_id)` is walked across all tenants for this lookup (about 3 ms on a 300k-row synthetic copy, against 0.03 ms with `org_id` in the condition). Either an `org_id` predicate added by the generic reader or an index led by `appointment_id` would fix it; measure with `EXPLAIN` on the drill dataset first. Product owner's decision (2026-12-22): the calendar opens with the next booking selected, in the desktop panel and as the open card on the phone. Next means the first booking of the day that is not completed, cancelled or a no-show and, today, has not yet ended, judged when the day is opened so that time passing does not change the panel; a past day, the week view, or a day with nothing left opens on none, and a booking picked by hand stays picked while its day is shown. Tests: the next-booking block in `app/tests/component/appointment-calendar-board.test.tsx`, with the clock pinned. No product question remains open on this board. The axe inventory for this route (`app/e2e/a11y-inventory.spec.ts`, which CI runs only on `main`) found the paired labels' faded second reading below AA contrast on the phone's Arrivals link; both readings now keep the full colour, and axe, tablet and RTL pass for the route (13/13), as do its four quadrants (28/28).
- **Disposition:** closed. The product owner accepted the differences from the design on 2026-12-27: no open-slot count, customer phone or "Suggestion only" card, and the small visual differences listed under "Still open" above. Anything still wanted gets its own card. The gate-keeper's advisories above are recorded, not fixed.

### BOARD-005

**Port and verify CheckIn**

- Priority / suggested owner: P1 / Unassigned
- Status: Built and checked; the owner accepted the differences (2026-12-27)
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-004; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-005

Candidate: `WorkshopCheckIn` `/workshop-check-in`. Identity: counterpart reported. Historical report: Implementation reported; required follow-up open.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-23, A015, closed 2026-12-27):
- **Identity.** The board `CheckIn` is the routed screen `WorkshopCheckIn` at `/workshop-check-in`. Variants: desktop, desktop dark, phone, phone dark.
- **Defects found and fixed.** Each has a test in `app/tests/component/workshop-check-in-behaviour.test.tsx` unless named otherwise.
  - The waiting list read the first 100 job cards ever opened and kept those at check-in, so an older workshop was told nobody was waiting. It now asks the server for `filter[stage]=checkin`, and a failed read says so.
  - An untouched fuel gauge was stored as half a tank. Nothing is selected until somebody reads it, and the field is then left out of the intake.
  - A reading below the vehicle's highest one was refused with no field to explain it. The refusal now opens "Supervisor override reason", sent as `odometerOverride` with that reading only.
  - A card already past check-in opened an empty form whose button the server always refuses. It now reads back what was recorded and leads to the card's current stage.
  - The front desk was offered photos the server refused (`jobcards:e`), so with the photo or condition policy on, a receptionist could not complete a check-in. See the product decision below.
  - "Walk-in" and "not in the register" showed while the registers were still loading. A linked record that was deleted, or one the role may not read, replaced the whole screen with a retry that could not succeed.
  - A photo taken before the card's walkaround was known, or retried after a failed upload, could create a second walkaround.
  - A refusal or a bay picked for one card stayed on screen when another card was opened from the list.
  - "Total Visits" printed the customer's number of vehicles. Removed; the board has no such field.
  - The second language on the orange button was close to unreadable (about 2:1 light, 1.1:1 dark, computed from the tokens). Fixed here and on the same buttons in `WorkshopQC` and `WorkshopDelivery`. In Arabic, "km" was printed over the odometer digits here and on Delivery.
- **Board composition.** One Vehicle & Customer panel, Condition on Arrival and Photos in the main column; Visible Damage and the assignment beside them; the phone's tinted summary; paired labels through `BiLabel`; the booking's complaint; the card's opening date; a Save Draft button that says the draft is on this device.
- **Visible damage** is stored in the existing `vehicle_walkarounds.damage` (zone, kind, note) through `POST /vehicle-walkarounds`, before the card moves. It does not count towards the `conditionLog` policy, which reads `inspection_findings`.
- **Gate-keeper (salis-gate-keeper).** Static rules clean; three behaviour bugs in the new damage panel, all fixed with tests:
  - unsaved marks on this device were listed on a card already checked in;
  - marks already stored could be stored again after a reload or a lost answer. The draft is now emptied on disk at once, and after a lost answer the card is read before anything is sent again (`useDamageRecord.ts`);
  - a mark left half-entered was dropped when the check-in was completed. It now stops the check-in and says so.
  - Also fixed from its advisories: the override reason is offered only to a role that may approve; "Draft saved" is not claimed when the device refused it; keyboard focus stays in the damage panel; a mis-tapped fuel level can be cleared; a move that finishes late no longer pulls the user off another card.
- **Product owner's decision (2026-12-23): the front desk may add check-in photos.** No grant changed. `POST /job-cards/:id/inspection-findings` and `POST /inspection-findings/:id/media` now also take `jobcards:c`, and the service holds that to one act: the arrival walkaround (`ARRIVAL_WALKAROUND` in the contract) with no verdict, note, price link or reading, and "before" photos on it, while the card is at `checkin`. Anything else is 403, nothing is written, and another tenant's card is 404. A video is refused before its body is read, and such an upload is capped at the photo size. Marking a photo stays with `jobcards:e`; without it the photo opens read-only. Any role a tenant's own matrix gives `c` without `e` gets the same. Tests: `server/tests/inspection-findings.test.ts` ("the front desk at check-in"), `workshop-check-in-behaviour.test.tsx`.
- **Product owner's decision (2026-12-23): build the promised time and the signature on arrival.** Both are optional, and both are sent with the check-in (`intake.promisedAt`, `intake.signature`), so a refused check-in leaves neither.
  - **Promised time** is `job_cards.promised_at` (0198), kept apart from the computed `etaAt`. It must be later than now and within a year, judged when it is given or changed. The job card shows it, and `jobcards:e` can change or remove it there. Saving sends the customer no message.
  - **Signature on arrival** is one `arrival_signoffs` row per card (0199): the drawing, the name, and the condition as the server held it at that moment (odometer, fuel, belongings, complaint, damage marks, number of photos and marks on them), so a later correction does not rewrite what was signed. There is no route to edit it. The screen clears the signature when the condition changes after signing, and never keeps it in the device's draft. Erasing a customer removes the name and the drawing (its own retention class, `arrival_signature`), and an export leaves the drawing out.
  - Tests: `server/tests/workshop-check-in-signature.test.ts`, `app/tests/component/workshop-check-in-promise-signature.test.tsx`, `app/e2e/live/workshop-check-in.spec.ts`.
- **Still open (accepted 2026-12-27, see Disposition).** Named photo angles; editing or scanning the plate; a draft that follows the user between devices; vehicle colour; a warning triangle in the belongings.
- **Disposition:** closed. The product owner accepted the differences from the design on 2026-12-27: no named photo angles, plate editing or scanning, draft shared between devices, vehicle colour, or warning triangle in the belongings. Anything still wanted gets its own card.

### BOARD-006

**Port and verify JobCards**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-006; FIX-007; FIX-009; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-006

Candidate: `JobCards` `/job-cards`. Identity: counterpart reported. Historical report: Implementation reported; verification pending.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-23, A015; ready to close, live-data browser run not done):
- **Identity.** The board `JobCards` is the routed screen `JobCards` at `/job-cards`. Variants: desktop, desktop dark, phone, phone dark. The board has no tablet composition; the screen uses the phone composition there.
- **Defects found and fixed.** Tests in `app/tests/component/job-cards-board.test.tsx` unless named otherwise.
  - A row and its number opened `/job-detail` again. A merge had undone the owner's decision (WAVE-0); both now open `/job-card-detail`.
  - The list opened with the oldest card first, so today's cards were on the last page. It opens newest first, as the board does.
  - A column header sorted only the 25 rows on screen. It sorts every card the filters leave. Priority sorts by urgency, not by the alphabet.
  - The export wrote a customer name that opens with `=` as a spreadsheet formula. `app/src/lib/csv.ts` now writes it as text for every export that uses it. The export carries the plate and leaves the phone out, and says so when it fails.
  - A change in the Priority or Service filter left the reader on a page that might no longer exist.
  - The stage tiles spilled past the page edge at 1280.
  - Body paint, AC service and oil change had no Arabic on this screen, and the filter showed stored codes such as `tire_service`.
  - On a phone four filter controls filled the first screen. They open under one Filters button that counts what is chosen.
- **Plate and phone, owed since WAVE-0, are built.** The plate is on the job row (`plate`), read from the linked live vehicle inside the caller's transaction, and can be searched with or without its space, in Latin or Arabic digits. The phone is not on the job row, because it is contact data: the list reads it from `/customers` with `filter[id]` for the page on screen, only for a role that holds `customers:v` and is not under "Customer contact details". Tests: `server/tests/job-card-plate.test.ts`, which covers a missing and a deleted vehicle, a technician, a role without the register, and another organization's customer.
- **Deviations kept.** Service as a badge and the Priority column (owner, WAVE-0); no selection or bulk bar (FIX-007); one stage strip instead of the pill tabs (FIX-006); the canonical status on the chip, with the stage under it when work is in progress (SAL-08); New Job Card opens the form. Total cannot be sorted: it is read for the page on screen, so a sort would be a sort of one page.
- **Design sweep.** `app/e2e/quadrants/JobCards.spec.ts` still expected the tabs and columns from before FIX-006 and failed three of its nine tests. It now checks the recorded decisions, with a new test for the row's destination, and passes 40 of 40 across light and dark, English and Arabic.

### BOARD-007

**Port and verify JobCardDetail**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-007

Candidate: `JobCardDetail` `/job-card-detail`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-23, A015; ready to close, live-data browser run not done):
- **Identity.** The board `JobCardDetail` is the routed screen `JobCardDetail` at `/job-card-detail`. Variants: desktop, desktop dark, phone, phone dark. There is no tablet board; the screen uses the desktop composition from 861px and the phone one below it.
- **Owed since WAVE-0, now built.** Tests in `app/tests/component/job-card-detail-live.test.tsx` unless named otherwise.
  - The bay, read from the bay board, under the technician.
  - The parts and labour split, discount, VAT, credit and total, from the new `GET /job-totals/:id`. The server decides whether an invoice or the approved estimate speaks for the card, with the same rule as the list (FIX-009), and the screen says when a figure is an estimate. Tests: `server/tests/job-totals.test.ts`, including another organization's card (404) and a role that may read only estimates.
  - The "Suggestion only" callout, for findings on no estimate that a supervisor has not ruled out.
  - "Update customer", which opens the customer's conversation, and "Request parts" for the technician.
  - The approval's time and channel, from the recorded signature. The activity names the stage a move went to.
- **Defects found and fixed.**
  - A read that failed looked like an empty panel. Work items, notes, parts, totals and activity now say it failed and offer a retry, or say the role has no access.
  - A cancelled or rejected invoice was taken for the bill.
  - The plate came from the vehicle register alone, so it was missing for a role without the register. It is read from the card first.
  - Opened with no `?id=`, the screen offered writes on whichever card came first. It now says that no card was chosen and offers none.
  - Print printed the screen. It opens the job card's A4 sheet. The menu now works from the keyboard and closes on a click outside.
  - A refused stage move left no message on the page.
  - On a phone, work items and technician notes were missing, two bars were fixed to the bottom, and a customer with no phone number broke the page.
  - In Arabic, codes sat at the wrong edge of their cell and "VIN" was not translated. The live finish time was too dark to read in dark mode, and the promised time had lost its colour.
- **Deviations.** Hours per work item and a third item state: a work line holds no duration and only done or not done. Dismiss on a suggestion: ruling a finding out is the supervisor's decision with a written reason (GL-06). Request parts is the technician's alone, as the server requires. Print is in the menu. The hero keeps the assignment controls, which the board does not draw, so it is taller than the board's; on a phone the card's facts stay in separate cards under the shared navy bar.
- **The note box (2026-12-24, owner's word, migration 0201).** Whoever may edit the card writes a note at any stage; every member of staff who may read the card reads it, newest first, with its author and time. The note a technician leaves on a work line is in the same list and names its line. Notes are add-only: there is no edit and no delete. Evidence: `server/tests/job-notes.test.ts`, the notes tests in `app/tests/component/job-card-detail-live.test.tsx`, and the last step of `app/e2e/live/workshop-stage.spec.ts`.
  - Deviation: the board's placeholder says "for the team or customer". These are for staff alone. A customer may read their own card, so the route refuses them and row-level security shows them no row. "Update customer" writes to the customer.
  - Fixed on the way: a note left on a work line showed the technician's account id where the name belongs.
- **Open.** `JobDetail` and `JobCardDetail` still both show one job card.
- **Design sweep.** `app/e2e/quadrants/JobCardDetail.spec.ts` passes across light and dark, English and Arabic.

### BOARD-008

**Port and verify Inspection**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-008; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-008

Candidate: `WorkshopInspection` `/workshop-inspection`. Identity: counterpart reported. Historical report: Implementation reported; verification pending.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-24, A015; ready to close):
- **Identity.** The board `Inspection` is the routed screen `WorkshopInspection` at `/workshop-inspection`. Variants: desktop, tablet and phone, each light and dark.
- **The first port was lost.** WAVE-0 records this board as done. A bulk snapshot (#260) later put the older screen back over it, with no recorded reason. The board's layout is rebuilt here on today's code, so the readings (FIX-008), the ordered saves and the shared phone bar are kept.
- **Now as the board draws it.** Three results per check (OK, Monitor, Needs repair), saved as they are chosen; the result panel with its counts and measured figures; the evidence panel; the vehicle, plate and technician; "Build estimate" as the one action, fixed to the bottom of a phone. Targets are 44px, and 64px on a tablet. Tests: `app/tests/component/workshop-inspection-board.test.tsx`, `app/e2e/quadrants/Inspection.spec.ts`.
- **Defects found and fixed.**
  - Evidence photos were drawn as broken images wherever the app shows them: the page's security policy refuses the kind of address they were loaded from. They now load as one it accepts, with the policy unchanged. `app/e2e/live/w7-inspection-photos.spec.ts` checks that the picture is drawn.
  - The check-in's photo record counted as an inspected point that is OK. It no longer counts.
  - Findings recorded away from the checklist counted in the result but were shown nowhere. They are listed under "Other findings".
  - A finding already released to the customer offered changes that the server refuses. Its result and customer note are now locked, and the row says why.
  - Someone who may not record findings saw the checks without any result. They now see each result in words.
  - Pressing the failing result again on an urgent or unsafe finding lowered it to attention.
  - The screen read only the first 25 findings and photos of a card.
  - In Arabic, "OK" was the word for "all right, agreed" and not for "sound".
- **Deviations.** Six categories and 21 checks, not the board's four and 12: they are the shop's own list, and saved findings name them. "Needs repair" opens Attention, Urgent and Unsafe, which the record holds and the board does not draw. "N/A" is kept from the older screen. No "OBD codes" line: a scan belongs to a scanner, not to a job card. No "add photo" on the panel or phone bar: a photo is stored against one finding, so it is added from that check. The board says photos are shared with the customer in the estimate; the customer sees one only after its finding is released, so the panel says that.
- **"N/A" is saved (migration 0202, 2026-12-24).** On the owner's word it is stored like any other result, as `severity = 'na'` on the check's finding, and choosing a result replaces it. It carries no reading, estimate line or review (a CHECK holds that) and counts in no result, tile, health score or customer report. The Vehicle Inspections log lists it as "N/A". Pressing it again no longer clears the check: a saved result is replaced, not removed.
- **Open.** A video attached as evidence still does not play, because the security policy has no rule that allows it.

### BOARD-009

**Port and verify Delivery**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-009

Candidate: `WorkshopDelivery` `/workshop-delivery`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-24, A015; ready to close):
- **Identity.** The board `Delivery` is the routed screen `WorkshopDelivery` at `/workshop-delivery`. Variants: desktop, tablet and phone, each light and dark.
- **Where it stood.** WAVE-0 records a first port. The finance build (#243) then rebuilt the screen on purpose around invoicing and payment at the desk. That money path is kept as it is, and the board's remaining parts are built on it.
- **Now as the board draws it.** The amount due leads the invoice; Collect payment follows it; the six handover checks are the board's, with their count; next service shows the vehicle's own reminder by km and date; the customer signs on this screen; Complete Delivery is fixed to the bottom of a phone. Tests: `app/tests/component/workshop-delivery-board.test.tsx`, `workshop-delivery.test.tsx`, `workshop-signature.test.tsx`, `app/e2e/quadrants/Delivery.spec.ts`, and `app/e2e/live/workshop-full-flow.spec.ts`, which signs in place against the real server.
- **Owner decisions (2026-12-24).**
  - The board's six checks replace the older set: customer notified, work explained, old parts handed over, belongings returned, final walk-around, keys handed over. No migration. Records already saved keep the ticks they had.
  - The customer signs under "I confirm I received the vehicle in good condition" (أقر باستلام المركبة بحالة سليمة). `/workshop-signature` stays for existing links, with the same words. The passed quality check now leads to the delivery screen.
- **Defects found and fixed.**
  - Leaving for the signature screen lost the ticks and the odometer reading already entered.
  - A signature drawn on `/workshop-signature` stayed on the pad when another job card was opened.
  - When the card already had a signature, the refusal read as if the new one had been saved.
  - Only the first of several invoices on a card was shown.
  - "Nothing yet" was shown while the invoice, estimate and gate pass were still being read.
  - Server refusals were shown in English to an Arabic reader.
  - A change to one check overwrote the whole stored checklist; the server now changes only the checks it is sent.
  - The screen let a signature be confirmed before the car reached delivery. This is checked on the screen only; the server has no such rule.
- **Deviations.** No Apple Pay, which is not a payment method here. No "WhatsApp reminder 2 weeks before" switch: nothing sends a message at a set time. No "E-invoice with QR" line. Payment is separate from Complete Delivery, which saves the handover. The odometer reading and the gate pass are kept from the older screen.
- **Billed once (2026-12-24).** A card billed through `/invoice-create` was still shown as not invoiced, with a "Raise invoice" button. The server always refused it: one live invoice bills a job card (migration 0184). The desk now follows the same rule, and names any approved estimate the invoice may not cover.
- **Invoices name their estimate (2026-12-24, owner's word, migration 0203).** An invoice typed from a job card records the approved estimate whose lines it copied. The server checks that the estimate is approved, on the same card and not billed already. The total may be lower than was approved, never higher, when the invoice is created, edited or issued. Cancelling or fully crediting the invoice releases the estimate. Evidence: `server/tests/invoice-estimate-link.test.ts`, `app/e2e/live/journey.full.spec.ts`. Invoices raised earlier stay unlinked; the desk names the estimates to compare. The migration was agreed as 0200 and became 0203 when main merged 0192 to 0194.

### BOARD-010

**Port and verify Estimate**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-010; FIX-011; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-010

Candidate: `WorkshopEstimate` + `EstimateDetail`. Identity: counterpart reported. Historical report: Implementation reported; verification pending.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-24, A015; ready to close):
- **Identity.** The board `Estimate` is the routed screen `WorkshopEstimate` at `/workshop-estimate`. `EstimateDetail` is the register's own detail page, not this board. Variants: desktop and phone, each light and dark.
- **Where it stood.** Ported in WAVE-0, with parts of the board left out because the data did not carry them. Several of those reasons no longer held.
- **Now as the board draws it.** Parts and Labour with subtotals; the Recommended group and mark; validity beside the title, and editable; summary, channel choice and Send in a side column; Send fixed to the bottom of a phone with the PDF button. Line names follow the reader's language with the other under them.
- **Defects found and fixed.**
  - A signed or rejected estimate could still be repriced, and a discount code could be added to or taken off a signed one. The server refuses both.
  - Every save gave all lines new ids. That cut the inspection finding from its line, so the customer's answer never reached it and the work could be charged twice.
  - `validUntil` was dropped on an edit, and a lapsed or already signed quote could still be sent.
  - A finding raised as a line from the editor stayed listed as open work.
  - A finding on a rejected estimate, not yet answered by the customer, could not go on the next one.
  - Declining a line did not lock the estimate, so it could record a line an edit had just removed.
  - The oldest estimate on the card was shown, even a rejected one.
  - When the estimates could not be read, the form to create another was offered, and totals read zero.
  - For a job card that was loading, missing or unreadable, the summary read zero and the screen said there was no estimate and there were no findings.
  - A canned job could be applied before the stored lines had been read, which would have replaced them.
  - Refusals were shown in English to an Arabic reader. The Arabic half of the Send label was unreadable on orange.
- **Tests.** `server/tests/estimate-edit-rules.test.ts`, `app/tests/component/workshop-estimate-board.test.tsx`, `app/tests/unit/estimate-eligibility.test.ts`, `app/e2e/quadrants/Estimate.spec.ts`, and `app/e2e/live/{ra6-estimate-create-send,workshop-full-flow,journey.full}.spec.ts` against the real server.
- **Deviations.** Listed in WAVE-0, *Screens — Estimate*: no "Incl." box, "Required" tag or labour-warranty note, and Print is a button. No migration.
- **Owner decision (2026-12-24).** Accepted: no "Incl." box, no "Required" tag, no labour-warranty note, "Grand Total" for "Total" at 20px on a desk, and Print as a button.

### BOARD-015

**Port and verify TechMyJobs**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-015

Candidate: `Technician-Portal-My-Jobs`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-24, A015; ready to close).
- **Identity confirmed.** `TechMyJobs{,.Dark,.Mobile,.Mobile.Dark}.dc.html` is `Technician-Portal-My-Jobs` at `/technician-portal-my-jobs`.
- **What was missing.** The screen listed jobs and linked away. The work itself was on other screens: the timer could not be paused here, the tasks and the hand-over were on the job page, and nothing said what the customer had declined.
- **Built.**
  - The vehicle in hand, with plate, card number, bay, promised time and an orange "do not fit" line for declined work.
  - The timer: time on the job against the estimate, pause with the garage's own reasons (with a note where one is required), resume, and start.
  - The approved work as a checklist with progress, a photo of the work, and a part request that carries the job.
  - "Done · Send to quality check", which waits for every task, stops the technician's own timer first, and leaves a card with the time against the estimate.
- **Server.** `GET /jobs/:id/work-lines` also returns `declined` and `loggedMinutes`; a job row carries `bayName`; resuming a timer now takes the break off the running time at once, not only at the stop. No migration.
- **Defects found and fixed on the way.** The job timer's Stop button read "station" in Arabic, and "Paused for" read "paused since". `PUT /jobs/:id/bay` now names the bay it answers with.
- **Follow-up, done 2026-12-25.** A line that staff decline (`POST /estimates/:id/lines/:lineId/decline`) used to stay on the estimate and in its total, so it could become approved work. It now comes off, the totals are recomputed, and an approval link already sent stops working. A signed estimate refuses it, and so does the last line left (409). The estimate page lists what was taken off. Tests: `server/tests/{declined-jobs,estimate-edit-rules,stage-gates}.test.ts`, `app/tests/component/estimate-detail-decline-line.test.tsx`, `app/e2e/live/wf10-declined-work-follow-up.spec.ts`.
- **Tests.** `server/tests/{stage-gates,job-timer,workshop-ops}.test.ts`, `app/tests/component/technician-my-jobs{,-phone,-work}.test.tsx`, `app/e2e/quadrants/TechMyJobs.spec.ts`, and `app/e2e/live/technician-my-jobs.spec.ts`, which works a job from the timer to quality control on the real server and scans it for accessibility in both themes and both directions.
- **Deviations.** Listed in WAVE-0, *Screens — TechMyJobs*.
- **Owner decision (2026-12-25).** Accepted: all the differences listed there. The declined line that could also be a task was fixed the same day, in the follow-up above.

### BOARD-042

**Port and verify BookAppointment**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-042

Candidate: `Appointments` `/appointments`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-25, A015; ready to close).
- **Identity confirmed.** `BookAppointment{,.Dark,.Mobile,.Mobile.Dark}.dc.html` is `BookAppointment` at `/book-appointment`. The candidate above, `/appointments`, is the bookings list, which has no board of its own here.
- **What was missing.** The page was ported in November with a list of gaps. Several of them had data by now: opening hours, a customer's vehicles, the reminder list, and which bays and technicians are free.
- **Built.**
  - Days and times follow the workshop's opening hours, its own time zone and the bookings on every bay.
  - A customer on record brings their saved vehicles, and the booking is linked to the one picked. Search takes a mobile number in any spelling.
  - A free bay and technician are suggested for the chosen time.
  - The WhatsApp and SMS reminders are put on the reminder list once the booking is made.
  - Service tiles, the board's confirmation, both calendars on every date, and a confirm bar that stays on screen on a phone.
- **Defects found and fixed on the way.**
  - A repeating booking whose every date clashed was shown as made. It is now refused, and a partial one lists the dates that were not booked.
  - The phone's confirm button sat at the end of the page, out of view.
  - A chosen time stayed chosen when a longer visit, another bay or the clock made it impossible.
  - In Arabic, a number field's unit was drawn over its value (`components/ui/Input.tsx`, so every such field).
  - Two Arabic strings called a bay by the wrong word.
- **No server change and no migration in that round.**
- **Tests.** `app/tests/component/{booking-availability,book-appointment-page,workshop-schedule,appointment-series}.test.ts*`, `app/e2e/quadrants/BookAppointment.spec.ts`, and `app/e2e/live/book-appointment.spec.ts`, which books a customer's own car on the real server, reads the booking and its reminders back, and scans the filled page for accessibility.
- **Deviations.** Listed in WAVE-0, *Screens — BookAppointment*.
- **Owner decision (2026-12-25).** Accepted: all the differences listed there. Notes, several services with durations and prices, and a booking number were left out then, as they needed a migration.
- **Added later the same day (migration 0204).** All four. A booking takes up to ten services; its time and estimated price add up from the services list, which the workshop edits at `/booking-services`. The confirmation shows the booking's number. Tests: `server/tests/appointment-services.test.ts`, `app/tests/component/{booking-services,book-appointment-page}.test.tsx`, and the live specs `book-appointment.spec.ts` and `booking-services.spec.ts`.

### BOARD-045

**Port and verify QualityCheck**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-045

Candidate: `WorkshopQC` `/workshop-qc`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-25, A015; ready to close).
- **Identity confirmed.** `QualityCheck{,.Dark,.Mobile,.Mobile.Dark}.dc.html` is `WorkshopQC` at `/workshop-qc`.
- **What was missing.** The November port was replaced by a later restyle: three choices per point instead of a tick box, no progress bar, no notes on a pass, no road test, and a garage's own list replaced by the standard one when it could not be read.
- **Owner decisions (2026-12-25).** Record the road test's distance and the odometer after it, both optional (migration 0205); one tick box per point; the board's seven points for a workshop with no list of its own.
- **Built.** The checklist with its count and bar, the road test and notes card, the verdict card, the reviewer under the title, and the phone's fixed bar with both decisions.
- **Defects found and fixed on the way.**
  - Ticks made for one card stayed on screen when another card was opened.
  - Returning a car whose pass was already on file recorded every point as not passed.
  - The recorded result named the inspector by an internal id.
- **Tests.** `server/tests/stage-gates.test.ts`, `app/tests/workshop-qc-recorded.test.tsx`, `app/tests/component/workshop-qc-saved-result.test.tsx`, `app/e2e/quadrants/QualityCheck.spec.ts`, and the live specs `workshop-full-flow.spec.ts` and `journey.full.spec.ts`.
- **Deviations.** Listed in WAVE-0, *Screens — QualityCheck*.
- **Owner decision (2026-12-25).** Accepted: all the differences listed there.

### BOARD-049

**Port and verify TechBoard**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-049

Candidate: `Service-Bay-Dashboard`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-25, A015; ready to close).
- **Identity confirmed.** `TechBoard{,.Dark,.Mobile,.Mobile.Dark}.dc.html` is `Service-Bay-Dashboard` at `/service-bay-dashboard`, as the design-port plan and the route alias already say. A November note in the government register names `TechnicianManagement`; that is the page a technician's row opens.
- **What was missing.** Who is on shift, utilisation and billing were a "not available" card although the time clock, job timers, leave and invoices hold them. The technicians had no state or time, the bays no worked time, hold or next booking, and the unassigned list read one page of job cards.
- **Built.** `GET /workshop/technicians/board` and `GET /workshop/unassigned-jobs`; worked time, holds and the next booking on `GET /workshop/bays/board`; the four figures, bay cards, technician rows and unassigned list with assignment on the screen. No migration.
- **What each figure counts.** Listed in WAVE-0, *Screens — TechBoard*.
- **Who sees attendance.** State, time and the shift figures need `timeclock:v` over everyone; efficiency and leave need `hr:v`. A reader without them gets the bay counts instead.
- **Tests.** `server/tests/technician-board.test.ts`, `packages/contract/test/technician-board.test.ts`, `app/tests/component/service-bay-dashboard.test.tsx`, `app/e2e/quadrants/TechBoard.spec.ts` and `app/e2e/live/technician-board.spec.ts`.
- **Owner decision (2026-12-25).** Accepted: all the differences listed in WAVE-0, *Screens — TechBoard*.

### BOARD-066

**Port and verify Arrivals**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-066

Candidate: appointments. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-25, A015; ready to close).
- **Identity confirmed.** `Arrivals{,.Dark,.Mobile,.Mobile.Dark}.dc.html` is `Reception-Queue` at `/reception-queue`, not the appointments list.
- **What was missing.** Online requests, the late and no-show states, and the board's figures. No screen could mark a no-show.
- **Built.** `GET /reception/queue` returns the day's bookings by state, the figures and the requests; the screen has the five figures, both tabs, and the actions each state allows. No migration.
- **Defects found and fixed on the way.**
  - The note a customer wrote when booking was never sent, so it was lost. It is now saved and shown on the request.
  - Walk-in times and their order followed the device's time zone, not the workshop's.
  - Times sat at the wrong edge of their column in Arabic.
- **Tests.** `server/tests/workshop-floor.test.ts`, `packages/contract/test/arrival-state.test.ts`, `app/tests/component/arrivals-board.test.tsx`, `app/tests/component/appointments-port.test.tsx`, `app/e2e/quadrants/Arrivals.spec.ts` and `app/e2e/live/arrivals.spec.ts`.
- **Deviations.** Listed in WAVE-0, *Screens — Arrivals*.
- **Owner decision (2026-12-25).** Accepted: all the differences listed there.

### BOARD-028

**Port and verify Approvals**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-028

Candidate: `ApprovalInbox` `/approval-inbox`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-25, A015; ready to close).
- **Identity confirmed.** `Approvals{,.Dark,.Mobile,.Mobile.Dark}.dc.html` is `ApprovalInbox` at `/approval-inbox`.
- **What was missing.** Leave requests and contract changes, the note its raiser wrote, why each row needs approval, the board's three filters, and the decision left on the row. Figures and a warning banner the board does not have stood above the queue.
- **Built.** `GET /approvals` also returns submitted leave requests and undecided fleet contract revisions, to people who may decide them, and each row's note. The screen follows the board. No migration, and no change to who may approve what.
- **Tests.** `server/tests/approvals-queue.test.ts`, `app/tests/component/approval-inbox-live.test.tsx`, `app/tests/component/workshop-approval-inbox.test.tsx`, `app/e2e/quadrants/Approvals.spec.ts`, `app/e2e/live/approvals.spec.ts` and `app/e2e/live/wf9-approval-escalation.spec.ts`.
- **Deviations.** Listed in WAVE-0, *Screens — Approvals*.
- **Owner decision (2026-12-26).** Accepted: all the differences listed there.

### BOARD-038

**Port and verify CustomerEstimate**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-012; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-038

Candidate: `EstimateApproval` `/estimate-approval`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-26, A015; ready to close).
- **Identity confirmed.** `CustomerEstimate{,.Dark}.dc.html` (phone only) is `EstimateApproval` at `/estimate-approval`, the page a customer opens from the approval link.
- **What was missing.** Everything the inspection found: urgency, photos, the reading, the advisor's words, and the job number.
- **Owner decision (2026-12-26).** Show the inspection photos, limited to findings the advisor released, and stop once the link has expired or been used.
- **Built.** The link returns the released findings behind each line. `GET /public/estimates/:token/photos/:photoId` serves one photo, uncached, and answers 410 once the link is used or expired and 404 for any other photo. The database still refuses the link itself these tables. No migration.
- **Defects found and fixed on the way.**
  - Every line read "Advisory", because no urgency was ever sent, and "Critical only" unticked all the work.
  - The title was dark navy on the navy bar in the light theme, so it could not be read.
  - In Arabic: the hours left and a refused link's explanation were in English, the estimate number sat on the wrong side, and the "Type" signature tab read "kind".
  - Dates followed the phone's own language and time zone rather than the workshop's.
- **Differences from the board** are listed in `project-control/design-port/WAVE-0.md`, *Screens — CustomerEstimate*. The owner accepted them on 2026-12-26.

### BOARD-043

**Port and verify InspectionTemplates**

- Priority / suggested owner: P2 / Workshop
- Status: Built and checked; the owner accepted the differences (2026-12-26)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-043

Identity resolved: the board is `Vehicle-Checklist` at `/vehicle-checklist`. The earlier candidate, `Service-Templates`, holds priced service packages and is a different screen.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

**Closure (2026-12-26).** Charter A015.

- **Owner decision (2026-12-26).** Store checklist photos with a migration, so "photo required" is enforced and not only drawn.
- **Built.** A template's points carry a section, an answer type (pass, attention or fail; a reading in mm; a short text) and a "photo required" switch. The walk asks for each, and `POST /vehicle-checklists/:id/photos` stores a photo against its point. The server answers 422 to completing a checklist while a reading, a text or a required photo is missing. The templates list shows how often each was used, and the suggestion card names the point most often set aside.
- **Migration 0213** adds `vehicle_checklists.attention_count` and the checklist and point a `workshop_photos` row belongs to. Existing rows keep their meaning; nothing is rewritten.
- **Evidence.** `server/tests/checklist-points.test.ts`, `app/tests/component/vehicle-checklist.test.tsx`, `app/e2e/quadrants/InspectionTemplates.spec.ts` and `app/e2e/live/inspection-templates.spec.ts` (a real photo on a real server).
- **Differences from the board** are listed in `project-control/design-port/WAVE-0.md`, *Screens — InspectionTemplates*. The owner accepted them on 2026-12-26.

### BOARD-044

**Port and verify RepairGuide**

- Priority / suggested owner: P2 / Workshop
- Status: Built and checked; the owner accepted the differences (2026-12-26)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-044

Identity resolved: the board is `TechnicianKB` at `/technician-kb`.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

**Closure (2026-12-26).** Charter A015.

- **Owner decisions (2026-12-26).** Build the steps with a migration; save each tick on the job card; managers and service advisors write the guides.
- **Built.** A guide holds its steps in English and Arabic, a safety warning, named figures, tools and a part number. A technician picks the job card and ticks each step on it. The tick keeps the wording that was read, who ticked it and when. A step reworded since then asks to be done again. The job card lists the guides followed on it.
- **Rules on the server.** A technician reaches only their own job cards and another workshop's card is not found. Ticks close once the car is ready for delivery (422). A guide or step that changed since it was opened is refused (409), never overwritten.
- **Migration 0214** adds the guide's own columns to `kb_procedures` and the table `job_guide_steps`. Existing guides keep their step count and get no steps.
- **Evidence.** `server/tests/repair-guides.test.ts`, `packages/contract/test/repair-guide.test.ts`, `app/tests/component/repair-guide-steps.test.tsx`, `app/e2e/quadrants/RepairGuide.spec.ts` and `app/e2e/live/repair-guide.spec.ts`.
- **Differences from the board** are listed in `project-control/design-port/WAVE-0.md`, *Screens — RepairGuide, 2026-12-26 (BOARD-044)*. The owner accepted them on 2026-12-26.

### BOARD-050

**Port and verify TechnicianProfile**

- Priority / suggested owner: P2 / Unassigned
- Status: Built and checked; the owner accepted the differences (2026-12-26).
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-050

Identity resolved: the board is one technician's page in `Technician-Management`, at `/technician-management?tech=<id>`. The earlier candidate, `Technician-Portal-Profile`, is the technician's own page for their phone number and emergency contact, and is a different screen.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

**Closure (2026-12-26).** Charter A015.

- **Already there.** The page, its job cards, the specialty, the certificates recorded by HR, and hours by week.
- **Built.** `GET /reports/technician-kpis/:technicianId/board` (`hr:v`) reads what the technician is doing now, their bay and today's shift, this week and last week by day, comebacks, today's time log, and the service they finish fastest. The page draws these where it said "not available yet". No migration: every figure comes from the punch ledger, the job timer, the published rota, job cards and issued invoices.
- **Who sees it.** The hours, log and suggestion need HR view access, as the hours did before. The log shows a job's number and car only to a reader who may open job cards. A technician in another organization is a 404.
- **Defects found and fixed on the way.**
  - HR may not open job cards, yet the page asked for them and showed HR an error. It no longer asks.
  - The browser test for this page still looked for two headings the page had stopped using.
  - The certificates panel said "API" to the reader. It now says a live server is needed.
  - The planning list named the wrong screen for this board.
- **Fixed after review.** A job or pause that began before today and reaches into it stays in the log with its real start. A shift open longer than the time clock allows reads "Clock-out needs correction", with no hours. The open-shift note shows only in the week the shift began. "No suggestion yet" waits for the certificates to be read. A paused job's own line says so. Efficiency leaves the days of an open shift out of both sides.
- **Evidence.** `server/tests/technician-overview.test.ts`, `packages/contract/test/faster-service.test.ts`, `app/tests/component/technician-profile-board.test.tsx`, `app/e2e/quadrants/TechnicianProfile.spec.ts` and `app/e2e/live/technician-profile.spec.ts` (real punches on a real server).
- **Differences from the board** are listed in `project-control/design-port/WAVE-0.md`, *Screens — TechnicianProfile*. The owner accepted them on 2026-12-26.
- **Owner decisions (2026-12-26), built.** A technician holds up to 20 skills, each with an Arabic name and a level from 1 to 3, both optional (`PUT /technicians/:id/skills`, for roles that may edit technicians). The workshop sets one efficiency target in Settings, a whole percent; it is blank until set, and then no target is shown (migration 0215).

### BOARD-063

**Port and verify CustomerBooking**

- Priority / suggested owner: P2 / Workshop
- Status: Built and checked; the owner accepted the differences (2026-12-26)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-063

Identity resolved: the board is `CustomerPortal.Booking` at `/customer-portal/booking`. The earlier candidate, `CustomerApp.Appointments`, lists the bookings a customer already has.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

**Closure (2026-12-26).** Charter A015.

- **Already there.** An earlier port had the form, for one service, over a fixed list of eight times.
- **Built.** A customer picks one of their cars, up to 10 services with their times and prices, a day and a time, and gets a booking number. Three routes serve it: `GET /customer-app/booking`, `GET /customer-app/booking/slots` and `POST /customer-app/bookings`. The server sets the bay, the length, the customer and the status; a request that names any of them is refused. No migration.
- **Defects found and fixed on the way.**
  - A full time looked free, because a customer cannot read other people's bookings. The booking then failed with a message naming the bay.
  - Days the workshop is closed, and times already past, were offered.
  - Every visit was held for one hour, whatever the services take.
  - The booking was not linked to the car's record.
  - "Choose a service" and "Choose a time" had no Arabic.
  - On a phone the action bar covered the portal's tabs, here and on the other portal screens that have one. It now stands on them (`BottomActionBar`, `PortalShell`).
  - A booking whose answer was lost was refused when sent again, as if someone else had the time. The customer now gets the booking they already have.
- **Evidence.** `packages/contract/test/customer-booking.test.ts`, `server/tests/customer-booking.test.ts` (another customer, another workshop, staff, and two customers asking for one time), `app/tests/component/portal-customer-booking.test.tsx`, `app/e2e/quadrants/CustomerBooking.spec.ts` and `app/e2e/live/customer-booking.spec.ts`.
- **Differences from the board** are listed in `project-control/design-port/WAVE-0.md`, *Screens — CustomerBooking*. The owner accepted them on 2026-12-26.
- **Owner decisions (2026-12-26).** One customer holds 3 visits to come at most: built here, checked under a lock so two sent at once cannot pass it. Customer bookings stay in "Bay 1" until a branch can set its own. Customers may no longer book through `POST /appointments`, which took a bay and a past date from them and did not apply the limit: it now answers them 403 in both languages, naming the booking page. Staff book there as before (`server/tests/customer-self-scope.test.ts`).

### BOARD-067

**Port and verify CustomerJob**

- Priority / suggested owner: P2 / Unassigned
- Status: Built and checked; the owner accepted the differences (2026-12-26)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-067

Identity resolved: the board is `CustomerApp.ServiceTracking` at `/customer-app/service-tracking`, not a new screen. `Client-Portal-Live-Tracking` lists every job in the portal and `Live-Service-Tracking` is the staff floor view; neither follows one job.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

**Closure (2026-12-26).** Charter A015.

- **What was missing.** The screen showed six stage names. It had no stage times, photos, plate, branch, bay, advisor, agreed amount or added item, and it lost the car the moment it was ready for pickup.
- **Built.** `GET /customer-app/work/:id` returns one of the customer's own jobs, stage by stage. It carries when each stage ended, the odometer and fuel at check-in, the photos of findings an advisor released, the agreed work and its total, the estimate waiting for an answer, the bay, the branch's phone and the advisor's name. The screen draws the board from it, with the pinned "Review the added item". A customer with several cars in the workshop can move between them. "Message the workshop" opens the existing conversation, already about this job.
- **What a customer cannot reach.** Another customer's job is 404, as is a job in another workshop; staff are refused with 403. Staff notes, the reason a stage was moved, unreleased findings and their photos, and draft estimates are not in the answer. The bay and staff tables stay closed to customers; the server looks up those two names, and the branch the car is at, itself.
- **Cars at every branch (2026-12-26, migration 0217).** `r_branch` held a customer's jobs to the branch in their login, so a car at another branch was a 404 here and missing from their other screens. A customer now reaches their own cars, jobs, estimates, invoices, visits, messages, points, loans and insurance at every branch, and can approve, sign, pay, review and write about a job there. The policy names the customer itself, so another customer's records stay 404 at every branch, staff see no more than before, and a fleet manager's view of the fleet's cars is still held to the branch in their login; a manager whose own record sits at another branch used to see no fleet at all and now sees it there. The approval page texts its code to the customer wherever their record is kept. Evidence: `server/tests/customer-every-branch.test.ts`, `estimate-otp.test.ts`, `customer-card-payments.test.ts`.
- **Defects found and fixed on the way.**
  - Work found during the repair could be answered from the text-message link but not from the app, which offered an approval only at the estimate stage.
  - When a customer opened the approval page from the app, it named the customer as the service advisor, and a line they declined was assigned to them for follow-up.
  - The app still offered an estimate the advisor had changed and not sent again.
- **No migration for the screen.** The stage times come from the audit log, which already records every move.
- **Evidence.** `server/tests/customer-work.test.ts`, `app/tests/component/customer-app-service-tracking.test.tsx`, `app/e2e/quadrants/CustomerJob.spec.ts` and `app/e2e/live/customer-tracks-job.spec.ts` (a real photo and a real message on a real server).
- **Differences from the board** are listed in `project-control/design-port/WAVE-0.md`, *Screens — CustomerJob*. The owner accepted them on 2026-12-26.
- **Owner decisions (2026-12-26).** The technician is named on the repair once it begins: built here. Whoever received the car is not named. Customers see their cars at every branch: built the same day, above.

### LIVE-D07

**Inconsistent demo technician workload**

- Priority / suggested owner: P2 / Unassigned
- Status: Built — evidence below
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D07

- /technicians lists active jobs of 5, 3, 4, and 2 (14 total).
- /operational-reports repeats those values, but has only 5 total job cards and an average of 1.3 jobs per technician.
- /technician-schedule adds three technicians absent from the four-person directory to carry the listed appointments.
- Expected: one coherent demonstration data set, or clearly explained differences in scope.
- Priority: P2. Confirmed inconsistent presentation; assignment rules were not tested.

Acceptance: Reconcile technician directory, schedule and report fixtures with actual assignments and identical scopes; workload sums and averages agree or explain differing scope.

- [x] Evidence and closure disposition recorded.

**Built 2026-12-26.** The mismatch was not only demo data. `technicians.active_jobs` was a stored number that no server code ever updated, so a real workshop's directory showed whatever the row was created with.

- **One rule.** A technician's active jobs are the job cards assigned to them that are not completed, delivered or cancelled: the rule of the technician's own job summary (4.3.1). The directory (`GET /technicians`), the technician's own profile (`GET /technician-profile/me`) and every screen that reads them now count the cards. The stored column is no longer read or written; no migration.
- **What a reader may not see is not a zero.** A technician sees only their own job cards, so colleagues' counts come back as null and show as a dash.
- **Technicians and bays board.** `GET /workshop/technicians/board` (BOARD-049) also read the stored number. It now counts the cards by the same rule, and shows no job status for a colleague the reader may not see (`server/tests/technician-board.test.ts`).
- **Same average.** `/operational-reports` divided every job card, finished ones included, by the technicians. It now shows the same average active jobs as `/technician-management`, reads every record rather than the first page, and says why the bars add up to less than the job card total.
- **Demo data.** Each of the five demo job cards has a technician, and the workload is counted from them: three open cards, one each for Saeed Al-Zahrani, Yousef Al-Otaibi and Faisal Al-Harbi. The three people named only by the appointment board are now in the directory (seven people).
- **Changed on the API.** `GET /technicians` no longer accepts `activeJobs` as a sort key, since it sorted by the stale number. No screen used it.
- **Evidence.** `server/tests/technician-assigned-count.test.ts`, `server/tests/repository-swap.test.ts`, `app/tests/component/technician-load-coherence.test.tsx`, `app/e2e/quadrants/TechnicianProfile.spec.ts`.

### API-002

**Reception arrival queue**

- Priority / suggested owner: P1 / Unassigned
- Status: Closed — connected for this release (product owner, 2026-12-22)
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /reception-queue. Related board tasks (coordinate; identity must be confirmed): BOARD-066.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

**API-002 evidence (2026-12-22): built and connected; verified on the live server.** No code was missing. The demo's "unavailable" is the no-API build telling the truth.

- **Data mode.** `/reception-queue` (`app/src/screens/workshop-ops/ReceptionQueue.tsx`) reads `workshopFloorApi`. With no API configured (the deployed demo), it shows only its not-configured notice: "The reception queue needs the live server", naming `reception/queue`. Ticket numbers come from the database, so it never numbers tickets from fixtures. With an API configured, it is the live queue.
- **Contract and API.** `packages/contract/src/entities/workshop-floor.ts` (walk-in, ticket transition and the `RECEPTION_QUEUE_TRANSITIONS` table). The routes are in `server/src/routes/workshop-floor.ts`: `GET` and `POST /reception/queue`, `POST /appointments/:id/arrive` and `POST /reception/queue/:id/transition`. Each requires `appointments` v, c or e, and staff only.
- **Permissions and tenant boundaries** (`server/tests/workshop-floor.test.ts`):
  - tickets are numbered in arrival order, and concurrent counters never get the same number;
  - a booking arrives once, and a cancelled booking is refused;
  - waiting → called → served links the job card and cannot be reopened;
  - a technician sees an empty queue, enforced by RLS and not only at the route;
  - new: another tenant's queue does not list the ticket, and their move on it answers 404 (never 403) and changes nothing.
- **Persistence through the screen.** New live spec `app/e2e/live/api-002-reception-queue.spec.ts` runs a real browser, API and PostgreSQL. The front desk adds a walk-in, calls them to the counter and serves them using the screen's own buttons. Each status is read back from `GET /reception/queue`, and a served ticket offers no further move. It passed locally against a freshly migrated and seeded database.
- **Loading and error states.** "Reading the queue…" while loading, and "Could not read the queue" with Retry on failure (screen code). The existing component tests are in `app/tests/workshop-reception-check-in.test.tsx`.
- **Disposition (product owner, 2026-12-22): connected for this release.** The live queue is the release behaviour. A build with no API, such as the deployed demo, keeps its truthful not-configured notice, which is not a defect.

- [x] Evidence and closure disposition recorded.

### API-003

**Job hold tracking**

- Priority / suggested owner: P1 / Unassigned
- Status: Closed — connected for this release (product owner, 2026-12-22)
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /blocked-work. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

**API-003 evidence (2026-12-22): built and connected; verified on the live server, with one fix.** The demo's "unavailable" is the no-API build telling the truth. One real gap turned up and is fixed.

- **Data mode.** `/blocked-work` (`app/src/screens/workshop-ops/BlockedWork.tsx`) reads `workshopFloorApi`. With no API configured (the deployed demo), it shows only "Blocked work needs the live API", naming `workshop/blocked-work`, because a hold and its age live in the database. With an API configured, it is the live list.
- **Contract and API.** `jobHoldCreate` and `jobHoldRelease` are in `packages/contract/src/entities/workshop-floor.ts`. The routes are in `server/src/routes/workshop-floor.ts`: `GET /workshop/blocked-work` (`jobcards` v) and `POST /jobs/:id/holds` and `POST /job-holds/:id/release` (`jobcards` e), all staff only. Rows marked "waiting on approval" come from the job's `sent` estimate, so the list cannot disagree with the estimate, and such a row offers no release.
- **Fixed: the hold form could not reach older jobs on the floor.** Its job picker (`JobSelect` with `onFloorOnly`, in `OpsKit.tsx`) read only the first page of the job list. The server pages at 25 when given no page size, so in a workshop with more than 25 recent cards, a job still on the floor could not be put on hold. The picker now reads every page of each floor stage (check-in, inspection, estimate, repair and QC) from the server, so it never reads delivered history. In the demo build, whose fixture rows carry no stage, it filters the whole list as before. The Service Bay picker uses the same component and gets the same fix. `app/tests/component/workshop-floor.test.tsx` covers both modes with a floor job beyond the first page; both tests fail against the old picker.
- **Permissions and tenant boundaries** (`server/tests/workshop-floor.test.ts`):
  - a hold lists with its owner and age, a second hold on the same job is 409, release removes it, and a second release is 409;
  - a job off the floor is refused;
  - customers are refused, and a technician sees only their own jobs;
  - another tenant's hold attempt is 404;
  - new: another tenant does not see a placed hold, and their release is 404 and changes nothing.
- **Persistence through the screen.** New live spec `app/e2e/live/api-003-blocked-work.spec.ts`: an advisor puts a fresh job card on hold through the form, sees the reason and note, and releases it. Each step is read back from `GET /workshop/blocked-work`. It passed locally on the live lane, before and after the fix.
- **Loading and error states.** "Reading the blocked work…" while loading, and "Could not read the blocked work" with Retry on failure.
- **Not changed.** The pickers on Digital Walkaround and Computer-Vision QC offer any job card, not only floor ones, so they still read the first page. Their lane and scope are separate; recorded here as a follow-up.
- **Disposition:** connected for this release. The product owner decided this on 2026-12-22, based on the evidence above.

- [x] Evidence and closure disposition recorded.

### API-004

**Staff-side customer approval context**

- Priority / suggested owner: P1 / Unassigned
- Status: Closed — connected for this release (product owner, 2026-12-22)
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /customer-approval. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Keep /customer-approval staff-side and /estimate-approval customer-side identities distinct; check linked-estimate access, OTP and signature requirements.

**API-004 evidence (2026-12-22): built and connected, and verified on the live server. No code change was needed; one test gap is now closed.** The demo's "unavailable" is the no-API build telling the truth.

- **Two pages, two identities.**
  - `/customer-approval` (`app/src/screens/workshop/CustomerApproval.tsx`) is the staff-side page. It sits inside the app shell behind `RequireAccess` on the `estimates` module (`SCREEN_MODULE` in `app/src/data/generated/rbac.ts`). It opens on `?estimate=<id or code>`, from the advisor's "Preview Customer Approval" or the customer portal's approvals list.
  - `/estimate-approval` (`app/src/screens/public/EstimateApproval.tsx`) is the customer's own link. It needs no login: the token is the only credential.
  - The two share no route or credential.
- **Data mode.** With no API configured (the deployed demo), the page shows the estimate summary from fixtures. "Send one-time code" is disabled with the no-API note, and no approval-link control is shown. Lines read "Line items load from the API". `customer-approval-demo.test.tsx` pins this. With an API, it reads `GET /estimates/:id` and `GET /estimates/:id/lines`, and the code and signature run through `POST /estimates/:id/request-approval-otp`, `/verify-approval-otp` and `/customer-sign`.
- **Code and signature requirements** (`server/tests/estimate-otp.test.ts`, existing):
  - a code is bound to its estimate and purpose (DEF-004);
  - a wrong code keeps the challenge, and an expired or used-up one asks for a new code;
  - a verified code signs nothing until the signature is sent;
  - the signature names the version and total the customer was shown, and is refused if the estimate has changed since, or has been rejected or has lapsed;
  - an approval code never logs in, and a login code never signs;
  - the customer's signature is not the shop's approval: `status` stays put, and `/approve` stays closed to the customer;
  - roles without `estimates:e` get 403.
- **Tenant and customer boundaries.**
  - Existing: another workshop's manager or customer gets 404 on request, verify and sign. A customer gets 404 on any estimate but their own.
  - New, in `server/tests/customer-self-scope.test.ts`: a customer gets 404 on a neighbour's `GET /estimates/:id` and `GET /estimates/:id/lines`, the two reads this page makes. Staff read the same estimate, so the 404 comes from the customer's scope, not a missing row. Row-level security enforces this (`r_self` on `estimates` and `estimate_lines`).
- **Persistence through the screen.** `app/e2e/live/journey.full.spec.ts`, run by CI's live job, has the advisor open `/customer-approval` with the estimate attached. It sends the code, reads it from the API log (`OTP_TRANSPORT=log`, no SMS provider), verifies it, signs with a typed name and sees "Signed and authorised". The manager's estimate screen then shows the signature. Rerun locally on 2026-12-22 with `estimate-approval.spec.ts`: both passed.
- **Not covered.** No live browser test signs in as a customer and signs from the portal's approvals list. That hand-off is covered by `tests/client-portal-approvals.test.tsx`, and the endpoints by the server tests above. Recorded as a follow-up.
- **External dependency.** Real SMS delivery needs a configured provider (row G-26 in `docs/gov-access/REGISTER.md`). Without one, `request-approval-otp` refuses with 503 and the page says so rather than claiming a code was sent.
- **Disposition:** connected for this release. The product owner decided this on 2026-12-22, based on the evidence above.

- [x] Evidence and closure disposition recorded.

### API-043

**Selected-job workshop navigation**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — connected for this release (product owner, 2026-12-26)
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /dashboard; /workshop-check-in; /workshop-inspection; /workshop-estimate; /workshop-qc; /workshop-delivery. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Pass an explicit permitted job ID; preserve read-only/wrong-stage protections; never silently choose the first job for writes.

**API-043 evidence (2026-12-26): built and connected; one real defect found and fixed.** The demo's "partial" is the no-API build telling the truth: it cannot save a stage move. The defect was in the live build.

- **Defect.** Opened with no `?id=` (from the sidebar, the dashboard's pipeline or "New Estimate"), a job screen loaded the first job card on file. Stage moves were blocked there, but other actions were not: on `/workshop-delivery` raising an invoice, taking a payment and issuing a gate pass; on `/job-detail` editing and deleting the card; on `/workshop-estimate` changing the estimate's lines.
- **Fix.** With a server behind it, a job screen now reads only the card its link names (`useRecord(…, { orFirst: false })`). With no card named it lists the cards at its stage (`app/src/screens/workshop/ChosenJob.tsx`), and picking one puts its code in the link. This covers inspection, estimate, quality check (cards in quality check or repair), delivery and signature (delivery or invoiced), `/job-card-detail` and `/job-detail` (repair). Check-in keeps its own picker, which can also raise a card. The technician's `/technician-portal/job-detail` points back to the technician's own list.
- **Data mode.** The demo build still shows its first card for reference. It has no server, so nothing can be saved, and the page says no job card was chosen.
- **Permitted job only.** The list and the card are `GET /jobs` and `GET /jobs/:id`, under row-level security: another workshop's card, or one a technician is not assigned to, is 404 and reads "Job card not found". No server change was needed.
- **Wrong stage and read-only.** Unchanged: each screen's action still asks `useJobStage` for the grant of its own move, and the server decides (`workshop-stage-grants.test.tsx`, `workshop-stage-gate-targets.test.tsx`).
- **Tests.** `app/tests/component/workshop-chosen-job.test.tsx` opens all eight screens with no card and checks the list, that no action is offered and that the server is never asked for the first card; it also covers paging, empty, failed and Arabic states, a link to a missing card, and the technician's page. `app/e2e/live/api-043-chosen-job.spec.ts` does it in a browser against the real API and database.
- **Estimate page, fixed afterwards (2026-12-27, PR 630).** `/estimate-detail` opened with no `?id=` used to show the first estimate, with its approve, reject and decline-line actions. With a server behind it, it now says "No estimate chosen", offers no action and links to the list of estimates; `/estimate-print` and `/job-card-print` no longer print the first record either. The demo build keeps its first row for reference. Tests: `app/tests/component/estimate-chosen.test.tsx`.
- **The other pages, fixed afterwards (2026-12-27).** With a server behind them, no page listed here reads the first record on file any more when the link names none.
  - `/fleet-contract` lists the fleet accounts, searched and paged on the server; the Fleet menu's "Contracts" tab and the contract register open it that way. `/customer-feedback` lists the finished job cards, newest first, with a search, and a rating is filed only against the card in the link.
  - `/customer-detail`, `/vehicle-detail`, `/driver-detail`, `/lead-detail`, `/supplier-bill-detail`, `/purchase-order-detail`, `/fleet-plan` and `/fleet-invoice` say that none was chosen, offer no action and link to their list. `/fleet-plan` was recorded here as read-only, but it books the fleet's vehicles in.
  - `?name=`, `?plate=` and `?licence=` links still open their record, and the demo build keeps its first row. Tests: `app/tests/component/record-chosen.test.tsx`, and the feedback case in `app/e2e/live/sal-write-integrity.spec.ts` against the real API and database.
- **Disposition:** connected for this release. The product owner decided this on 2026-12-26, based on the evidence above.

- [x] Evidence and closure disposition recorded.

### API-044

**Replaced-part registration and job histories**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /job-card-detail. Related board tasks (coordinate; identity must be confirmed): BOARD-007.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

**API-044 evidence (2026-12-27): built and connected; defects found and fixed.** The demo's "unavailable" is the no-API build telling the truth: "Record a part" is disabled there because nothing could be saved.

- **What was already there.** A replaced part is recorded on the job card with its warranty dates, a photo of the new part and one of the old, a closing step and warranty claims (`server/src/routes/part-warranties.ts`, table `customer_part_warranties`). The vehicle page and the vehicle history show it, and the job card shows its own activity from the audit log.
- **Defect: another car's history.** The vehicle page found its job cards, estimates and deferred work by the car's name, so two customers with a "Toyota Camry 2022" saw each other's. The customer page did the same with the customer's name, including their invoices and balance. Both now follow the link on the record; a name counts only for a record saved without one, and then the car's name and its customer must both match (`app/src/screens/registry/same-record.ts`). `GET /jobs` accepts `filter[vehicleId]` for this.
- **Defect: no claim against a supplier.** The form offered it only for a part already tied to a supplier, and nothing in the app ties one. The supplier is now chosen on the claim.
- **Smaller fixes.** A card with more than 25 replaced parts lists them all. A closed card no longer offers "Record a part", which the server refuses. The form says what is missing before Save. A history that could not be read says so instead of "No job cards yet".
- **Permissions and tenants.** Recording needs job-card edit, claims need procurement; another workshop's card, part or vehicle is 404 or absent under row-level security (`server/tests/part-warranties.test.ts`).
- **Tests.** `app/tests/component/part-warranty-panel.test.tsx`, `app/tests/component/crm-detail-screens.test.tsx`, and `app/e2e/live/api-044-replaced-parts.spec.ts`, which records, photographs, closes and claims on a part in a browser against the real API and database, then checks a same-named customer's same-named car has none of it.
- **Not built.** No screen switches on the "photos required" rule (`PUT /part-warranty-settings` exists), and a part recorded by mistake cannot be corrected or removed.
- **Disposition:** connected for this release. The product owner decided this on 2026-12-27, based on the evidence above.

- [x] Evidence and closure disposition recorded.

### SAL-D2

**Decide estimate approval eligibility across layers**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Decision / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-D2

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions.

Acceptance: Resolve the current draft→approved contract against the proposed sent-only rule. Record Product decision and update contract/API/inbox/detail/fixtures/tests consistently; no claim that hiding controls enforces the server lifecycle.

- [x] Evidence and closure disposition recorded.

**SAL-D2 decision (product owner, 2026-12-19): staff may approve or decline a draft.**

- **The decision.** The sent-only proposal was rejected. A draft or a sent estimate may be approved or declined. An expired estimate may be declined but never approved. Approved and rejected stay final.
  - The shop's approval authorises the spend. The customer's agreement is a separate record (the signature on the approval link or in the portal), and repair still waits for both (D-215).
- **Applied once, centrally.**
  - `ESTIMATE_STATUS_TRANSITIONS.draft` in `packages/contract/src/entities/estimate.ts` now includes `approved` and `rejected`. The server's approve and reject routes read the table through `assertTransition`, so they accept a draft with every other control intact: permission, ceiling, segregation of duties, freshness, and declined-job capture.
  - A plain `PATCH` still cannot write `approved` or `rejected`.
  - The app's copy of the rule (`screens/workshop/estimate-eligibility.ts`) is held to the contract by its parity test.
  - The approvals queue (`approvals.repository.ts`) lists `draft` and `sent`.
  - The inbox, the estimate detail and the estimate board follow the rule. The detail and the board no longer show a draft as "has to be sent first", and the copy that said so is removed from the Arabic catalogue.
- **Tests.**
  - Contract: `estimate-eligibility.test.ts`.
  - Server:
    - `estimate-lifecycle.test.ts`, block "staff may decide a draft": approve with audit, permission still enforced, decline with declined jobs, edit still refused, and the queue lists both states.
    - `transitions.test.ts`.
  - App: `unit/estimate-eligibility.test.ts` (parity and fixtures), plus the inbox and detail component tests.
  - End to end: `e2e/sal-batch-2.spec.ts`, the `SAL-D2-*` tests, 4 of 4 on desktop and mobile.
- **Dashboard follow-up, decided 2026-12-20.** The product call: the dashboard counts drafts too, so its figure matches the approvals inbox. `Dashboard.tsx` sums the server's `draft` and `sent` counts (the list filter matches one status at a time) for the manager's "Estimates Awaiting Approval" and the advisor's "Pending Estimates", and the advisor's pending list shows both statuses. Evidence: `app/tests/component/dashboard-server-counts.test.tsx` seeds drafts and checks both boards; both assertions fail with the sent-only count restored.

**Review follow-ups on FIX-004, FIX-008 and FIX-009 (2026-12-19).** An automated review of pull request 527 raised three defects. Each was confirmed against the code before it was fixed, and each new test was confirmed to fail with its fix reverted.

- **FIX-004: the panel was shown on a card nobody chose.** Opening `WorkshopCheckIn` with no `?id=` shows a reference card (`useJobStage().chosen` is false), and the technician and bay panel let staff assign that card. The panel now also requires `stage.chosen`, like the screen's other writes. Test: `workshop-check-in-assignment.test.tsx`, "is hidden on the reference card a bare check-in shows".
- **FIX-008: two quick saves on one finding clashed.** Each save on a finding sends the cached `_version`, and only a settled save updates it. A reading blurred straight into the next field sent two PATCHes with the same version, and the second came back 409. `WorkshopInspection` now runs each finding's writes one after another (verdict, readings and notes alike), and a failed save does not hold up the next. Test: `workshop-inspection-readings.test.tsx`, "sends a second reading only after the first save has settled".
- **FIX-009: job-card totals were served stale.** Totals change when an estimate is approved or an invoice is issued, and that happens on other screens through their own APIs, so nothing cleared the cache. The list served the old figure for up to the 60-second default. The totals query is now never served from cache: reopening the list or returning to the window asks the server again. Test: `job-cards-totals.test.tsx`, "asks the server again when the list is opened again".

### SAL-08

**Dashboard and Job Cards status data disagree (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; REM-T05
- Source: FOCUSED SAL-08

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 2. Source severity: Medium.

Acceptance: The same job shows the same canonical status on Dashboard, Job Cards, and detail before and after a transition; aggregate counts reconcile to the same scope.

- [x] Evidence and closure disposition recorded.
  - **Partly closed, 2026-12-24.** The dashboard's active list read a card with no recorded stage as "Check-In" while Job Cards and the job card said "In Progress"; it now shows the shared board status (`jobStatusFor`). `SAL-08-same-job-status-matches-dashboard-list-and-detail` had gone stale because no CI job ran it; it now reads the card's own row on each screen and runs in CI (`workshop-journeys`), on desktop and phone. Still open: `SAL-08-live-stage-transition-updates-all-views`.
  - **Remaining part done, 2026-12-27.** `SAL-08-live-stage-transition-updates-all-views` (`app/e2e/live/sal-08-status-everywhere.spec.ts`) loads the dashboard, Job Cards and a card, completes check-in, and returns to each by links inside the app: status, stage and the dashboard's counts all move, with no reload.
  - **Pagination defect found and fixed.** The dashboards picked their open cards out of the API's first page, its 25 oldest. A workshop whose oldest 25 cards were finished saw "No active job cards" under a figure that counted its open ones; the branch manager's "Active Job Cards" listed finished cards. The main, manager, technician and quality-control boards now ask the server for the cards by status, longest-waiting first (`useJobsInStatus` in `app/src/screens/dashboard/role-counts.ts`), and `/welcome-page` shows the server's counts. `app/tests/component/dashboard-open-jobs.test.tsx` covers a workshop past its first page.
  - **Disposition:** closed. The product owner decided this on 2026-12-27, based on the evidence above.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** Dashboard showed active jobs at Check-In while Job Cards showed other stages. Current `app/src/screens/dashboard/OperationalDashboard.tsx` and `app/src/screens/workshop/JobCards.tsx` both read `jobs`, but dashboard aggregation uses `app/src/screens/dashboard/kpis.tsx` and workshop display uses `app/src/screens/workshop/stages.ts`. Aggregation/vocabulary drift or a stale deployed artifact is a hypothesis, not yet a proven entity mismatch.
- **Fix:** Capture the same job’s ID/code, raw `st`, raw `stage`, and displayed label on both routes. Reuse one query/selectors and one stage vocabulary; do not fix aggregate labels alone. If pagination causes disagreement, use a server-backed aggregate rather than treating page 1 as the organization total.
- **Files:** The four files above, `app/src/data/useCollection.ts`, and `app/e2e/live/workshop-stage.spec.ts`.
- **Owner/dependencies:** Workshop/dashboard engineer; Backend if aggregate endpoint/pagination is implicated.
- **Acceptance:** The same job shows the same canonical status on Dashboard, Job Cards, and detail before and after a transition; aggregate counts reconcile to the same scope.
- **Regression:** `SAL-08-same-job-status-matches-dashboard-list-and-detail` and `SAL-08-live-stage-transition-updates-all-views`.

Regression lane mapping from source §9:

| SAL-08 | `SAL-08-same-job-status-matches-dashboard-list-and-detail`; `SAL-08-live-stage-transition-updates-all-views` | Yes | Yes | Shared selector/stage unit tests |

</details>

### SAL-11

**Draft estimates expose approval actions (Medium)**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; REM-T05; SAL-D2
- Source: FOCUSED SAL-11

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 2. Source severity: Medium.

Acceptance: Draft has no Approve/Decline in inbox/detail under the recommended policy; submitted eligible work does; direct API draft approval is refused; final states stay read-only; no fixture write is represented as success.

- [x] Evidence and closure disposition recorded.

**SAL-11 disposition (2026-12-19): closed, superseded by SAL-D2.** The product owner chose the opposite of the recommended policy, so the sent-only behaviour this task built is reversed (see SAL-D2 above). What still holds from its acceptance:
- final states stay read-only;
- no fixture write is shown as a success (the inbox test "surfaces the refused fixture write" passes);
- the buttons only mirror the server rule, which the server enforces itself.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/workshop/ApprovalInbox.tsx` includes every non-approved/non-rejected estimate; `app/src/screens/workshop/EstimateDetail.tsx` permits anything not decided. The shared contract and existing server test currently allow draft approval, so this requires D2 rather than a button-only change.
- **Fix:** Encode the approved eligibility rule in the contract/shared helper and mirror it in inbox, detail, server approve/reject routes, and tests. Under the recommended policy, only `sent` is actionable; drafts require submit/send; approved/rejected remain read-only; expired estimates follow the contract.
- **Files:** Both screens, `packages/contract/src/entities/estimate.ts`, `packages/contract/src/rules/transitions.ts` if helper exposure changes, `server/src/routes/estimates.ts`, `server/tests/estimate-lifecycle.test.ts`, `app/e2e/estimates.spec.ts`, `app/e2e/customer-estimate-approval.spec.ts`.
- **Owner/dependencies:** Full-stack workflow engineer; Product approval of D2; Backend/QA.
- **Acceptance:** Draft has no Approve/Decline in inbox/detail under the recommended policy; submitted eligible work does; direct API draft approval is refused; final states stay read-only; no fixture write is represented as success.
- **Regression:** `SAL-11-draft-estimate-is-not-actionable-in-inbox-or-detail`, `SAL-11-sent-estimate-is-actionable`, and `SAL-11-direct-draft-approval-is-refused-without-state-change`.

Regression lane mapping from source §9:

| SAL-11 | `SAL-11-draft-estimate-is-not-actionable-in-inbox-or-detail`; `SAL-11-sent-estimate-is-actionable`; `SAL-11-direct-draft-approval-is-refused-without-state-change` | Yes | Eligible transition only | Contract + direct API lifecycle tests |

</details>

### SAL-12

**Customer approval shows work without an estimate (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — already built (product owner, 2026-12-27)
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; REM-T05
- Source: FOCUSED SAL-12

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 2. Source severity: Medium.

Acceptance: Missing ID produces only a clear recovery message; no fixture business detail leaks; valid ID still renders exact server lines/totals; invalid ID is not treated as valid.

- [x] Evidence and closure disposition recorded.
  - **Already built; checked 2026-12-27.** `/customer-approval` with no id, or with an id the server does not have, shows one state ("No estimate attached") with no customer, vehicle, work, total or approval control. The three `SAL-12-*` tests in `app/e2e/sal-batch-2.spec.ts` run in CI on the fixture build.
  - **Checked against the real API.** `app/e2e/live/sal-12-missing-estimate.spec.ts` opens the page with no id, an unknown code, an unknown record id, a blank, a quote, a slash and dots, and gets that state each time. A real estimate, opened by code and by record id, shows the server's two lines, subtotal, VAT and total.
  - **Related, not changed.** `/control-tracker` lists sample approvals that open this page without an estimate, so each leads to the missing-link state.
  - **Disposition:** closed. The product owner decided this on 2026-12-27, based on the evidence above.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `/customer-approval` without `?estimate=` presents generic recommended work while saying no estimate is attached. `app/src/screens/workshop/CustomerApproval.tsx` deliberately retains this legacy branch using `approvalLines` fixtures.
- **Fix:** Replace the no-ID branch with one missing/invalid-link state: no customer, vehicle, generic work lines, totals, or approval controls. Keep valid estimate preview and OTP boundary behavior unchanged. Rewrite existing tests that currently pin generic lines; do not weaken valid-link coverage.
- **Files:** `app/src/screens/workshop/CustomerApproval.tsx`, `app/e2e/customer-estimate-approval.spec.ts`, `app/e2e/live/estimate-approval.spec.ts`, and the workshop approval-gap unit test referenced by the screen comment, located during implementation.
- **Owner/dependencies:** Workshop frontend engineer; QA; Backend only if valid-link errors are ambiguous.
- **Acceptance:** Missing ID produces only a clear recovery message; no fixture business detail leaks; valid ID still renders exact server lines/totals; invalid ID is not treated as valid.
- **Regression:** `SAL-12-missing-estimate-renders-only-missing-link-state` and `SAL-12-valid-estimate-preview-remains-intact`.

Regression lane mapping from source §9:

| SAL-12 | `SAL-12-missing-estimate-renders-only-missing-link-state`; `SAL-12-valid-estimate-preview-remains-intact` | Yes | Valid link only | Estimate lookup/error unit cases |

</details>

### SAL-22

**Empty job-card sections use filter copy (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Closed — fixed (product owner, 2026-12-27)
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-22

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 4. Source severity: Low.

Acceptance: Empty detail sections explain the actual empty resource; filtered lists still use filter copy; no invented notes/work items are introduced to make the state disappear.

- [x] Evidence and closure disposition recorded.
  - **Job card pages checked, 2026-12-27.** Every empty section on `/job-detail` and `/job-card-detail` already says what is missing; the deployed "Work items" and "Technician notes" sections no longer exist.
  - **Fixed.** The same filter sentence still showed on pages about a job card that have no filter: findings, labour and parts on the Diagnostic Report, the quality audit trail, Vehicle Inspections, and the findings on the Workshop Estimate when the card cannot be read. Each now has its own text in English and Arabic. The shared default in `States.tsx` is unchanged.
  - **Tests.** `SAL-22-unfiltered-job-detail-empty-copy-names-the-resource`, `SAL-22-filtered-empty-copy-remains-filter-specific`, `SAL-22-unfiltered-diagnostic-report-empty-copy-names-the-resource`, and `app/e2e/live/sal-22-empty-job-sections.spec.ts`, which opens a new job card's three pages against the real API.
  - **Not changed.** Screens outside job cards still pass a title without a sentence and so inherit the filter wording, for example in accounting, purchasing and the portals.
  - **Disposition:** closed. The product owner decided this on 2026-12-27, based on the evidence above.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** Deployed Work items and Technician notes say “Nothing matches the current filters” with no filter active. `app/src/components/ui/States.tsx` uses that as EmptyState’s default. Current `app/src/screens/workshop/JobDetail.tsx` instead has Parts Used copy and passes demo comments to `app/src/components/ui/Comments.tsx`; therefore the exact deployed component must be located before editing.
- **Fix:** Pass explicit no-filter copy for each empty section, e.g. no work items and no technician notes. Add an optional localized empty state to Comments only if the current component needs it. Retain filter-specific copy only when filters are active; do not change the shared default blindly for every screen.
- **Files:** `app/src/screens/workshop/JobDetail.tsx`, `app/src/components/ui/Comments.tsx`, `app/src/components/ui/States.tsx`, and the exact release-SHA component found during reproduction.
- **Owner/dependencies:** Workshop frontend engineer; Arabic reviewer.
- **Acceptance:** Empty detail sections explain the actual empty resource; filtered lists still use filter copy; no invented notes/work items are introduced to make the state disappear.
- **Regression:** `SAL-22-unfiltered-job-detail-empty-copy-names-the-resource` and `SAL-22-filtered-empty-copy-remains-filter-specific`.

Regression lane mapping from source §9:

| SAL-22 | `SAL-22-unfiltered-job-detail-empty-copy-names-the-resource`; `SAL-22-filtered-empty-copy-remains-filter-specific` | Yes | Optional detail smoke | Comments/EmptyState unit tests |

</details>

### SAL-23

**Arabic mobile Job Cards placeholder remains English (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Closed — fixed (product owner, 2026-12-27)
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-23

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 4. Source severity: Low.

Acceptance: Arabic placeholder and accessible name are Arabic; `lang=ar`, `dir=rtl`, document width remains 390 px with no horizontal overflow; drawer opens; search still filters.

- [x] Evidence and closure disposition recorded.
  - **Checked 2026-12-27.** The English placeholder in the finding is not in the app. The phone search shows "رقم البطاقة أو اللوحة أو العميل".
  - **Fixed.** The field's name for screen readers was Arabic but said "work orders" (أوامر العمل), while the page and menu say "job cards" (بطاقات العمل). It now says "ابحث في بطاقات العمل".
  - **Test.** `SAL-23-arabic-mobile-job-search-placeholder-label-and-layout` in `app/e2e/sal-batch-2.spec.ts`, which CI runs, opens Job Cards at 390 × 844 in Arabic: placeholder, name, `lang`, `dir`, a page exactly 390 px wide with the menu closed and open, and a search that filters and clears.
  - **Needs a person.** An Arabic reader should confirm the wording.
  - **Disposition:** closed. The product owner decided this on 2026-12-27, based on the evidence above.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** At 390 × 844 Arabic/RTL, deployed placeholder is “Card number, plate or customer”. Current `app/src/screens/workshop/JobCards.tsx` uses `t('Search job cards...')`, and `app/src/data/ar-overrides-2.ts` contains its Arabic translation. The deployed literal was not found in current `app`; this may be deployed-only or come from another release component.
- **Fix:** Reproduce against release/current and update the actual owner of the literal. Reuse the translated current key if behavior is equivalent; otherwise add both English and Arabic strings through the normal catalog. Do not translate only placeholder text while leaving its accessible label English.
- **Files:** `app/src/screens/workshop/JobCards.tsx`, `app/src/data/ar-overrides-2.ts`, generated Arabic catalogs only through their source process, `app/e2e/rtl.spec.ts`, `app/e2e/rtl-layout.spec.ts`.
- **Owner/dependencies:** Frontend localization engineer; Arabic reviewer; release parity check.
- **Acceptance:** Arabic placeholder and accessible name are Arabic; `lang=ar`, `dir=rtl`, document width remains 390 px with no horizontal overflow; drawer opens; search still filters.
- **Regression:** `SAL-23-arabic-mobile-job-search-placeholder-label-and-layout`.

---

Regression lane mapping from source §9:

| SAL-23 | `SAL-23-arabic-mobile-job-search-placeholder-label-and-layout` | Desktop + mobile projects | Arabic deploy smoke | Translation catalog gates |

</details>

