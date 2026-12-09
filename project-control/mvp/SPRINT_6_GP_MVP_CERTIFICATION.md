# Sprint 6 — GP-MVP-01 and GP-MVP-02 against real persisted data

**Last reviewed:** 2026-12-09
**Branch:** `claude/affectionate-clarke-2xajhj`
**Scope:** Sprint 6 of `SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md`. Walk the customer journey (GP-MVP-01) and the garage cycle (GP-MVP-02) through the real API and database, without fixture state. Fix the gaps the walk exposes. Record the gaps that remain.

## What "certified" means here

Each journey runs in the Playwright **live lane** (`app/e2e/live/`, project `live`). That lane starts the Fastify API against Postgres 16 as the non-owner `salis_app` role, so FORCE RLS applies. The app is built against that API, every step goes through the screen of the role that owns it, and the server is read back after each write. Nothing comes from the in-browser fixture store.

The runs recorded below took place on a **local live stack**: a database migrated to 0178 and seeded, with the API on `127.0.0.1:3101`. In CI the same specs run in the live job of `.github/workflows/ci.yml`. **No staging or production environment was used, and none is claimed.**

## GP-MVP-01 — the car owner, sign-up to paid visit

Spec: `app/e2e/live/gp-mvp-01-customer.spec.ts` (one test, ~1.2 min).

| Step | What the browser does as the customer | What is read back from the server |
| --- | --- | --- |
| REG-01 registration + OTP | `/find-a-garage` → "Register here" → form → one-time code → "Verify and finish" | customer row exists for the phone |
| sign-in | `/login` → lands on `/customer-portal` | refresh token issued |
| REG-02 vehicle | `/customer-portal/vehicles` → Add Vehicle | vehicle `customerId` = the new customer |
| REG-04 booking | `/customer-portal/book` with a note for the workshop | booking `awaiting`, `customerNote` stored |
| job card / inspection / estimate (garage, via API) | — | job card belongs to the customer; `customerNote` carries the note |
| REG-05 estimate approval + OTP | work card → "Review and approve" → `/estimate-approval` → code → typed signature → Approve | `customerSignedAt` set |
| REG-06 tracking | `/customer-app/service-tracking` shows the job | — |
| repair → QC → delivery (garage, via API) | — | work lines done, QC pass, stage `delivery` |
| REG-06 notifications | `/customer-app/notifications` shows "work finished" and "ready for delivery", each naming the job | — |
| REG-07 invoice + payment | invoice card with balance; "Pay online" → refused in words (G-16 unconfigured); garage records cash; reload shows `0.00 SAR` | invoice `paid`, balance 0 |
| REG-08 history | `/customer-app/appointments` → Past → Completed, the car | — |
| mobile + Arabic | a 390×844 touch context in Arabic: tax-invoice region, balance, "مدفوع" chip, "مُفوتَر" stage, no payment form | — |

The one-time codes are read from the API log (`OTP_TRANSPORT=log`). No messaging provider was called.

## GP-MVP-02 — the shop floor

Spec: `app/e2e/live/gp-mvp-02-floor.spec.ts`. It covers the steps the existing long walks (`workshop-full-flow`, `journey.full`) start after.

| Step | Screen and role | Server read-back |
| --- | --- | --- |
| CYC-01 booking | Appointments list, front desk; found again by search | booking row |
| CYC-02 job card from booking | front desk | card carries the customer, car, technician and "Reason for visit"; booking kept |
| CYC-10 job timer | technician clocks on, starts and stops the timer | time entry against the card |
| CYC-09 parts | technician requests; storekeeper approves and issues | stock on hand drops by the quantity |
| mobile + Arabic | phone context, front desk in Arabic: card is RTL and shows "سبب الزيارة" | — |

Inspection, estimate, approval, repair, QC, invoice and payment from the garage side are walked in the browser by `workshop-full-flow.spec.ts`. That spec was unchanged in this sprint and passes in the same lane.

## Gaps the walk found, and fixed

| Gap | Fix |
| --- | --- |
| The customer's booking note was dropped | `appointments.customer_note` (migration 0178), contract `customerNote`, sent by `CustomerPortalBooking`, carried into the job card's own `customer_note` column (migration 0179; first built as a copy inside `complaint`, moved out after the security review, findings #13 and #14) |
| The job card never served its `complaint` | presented by `server/src/registry.ts`; shown as "Reason for visit" on `JobCardDetail` (desktop and phone layouts), with the booking note under "Customer note from the booking" |
| The Appointments list read page 1 only (25 rows), and its chip counts were counts of that page | server paging, search and status filter through `useRegistryPage`; each chip counts from the server total |
| An Appointments row could not be opened | a row click opens the booking editor |
| The work-card stage chip showed raw keys in Arabic ("invoiced") | stage labels translated |

Tests added: `app/tests/appointments-list-open.test.tsx`, and the server test "keeps the customer's booking note and copies it onto the card beside the complaint (0178, 0179)". Two existing Appointments component tests were adjusted to the server-paged list. Neither assertion was weakened: the filter test now waits for the filtered page, and the partial-row test mocks the paged hook the screen reads.

## Gaps that remain (not fixed this sprint)

- The customer cannot see slots that other customers have taken (RLS). The server refuses a clash honestly, so the customer just retries.
- Registration does not start a session; the customer signs in after verifying (by design).
- The language chosen at registration is not saved as the preference. Notifications default to Arabic until the customer picks English in their profile.
- Plate format is not checked on the customer's Add Vehicle.
- A customer booking does not send `vehicleId`, so the job card's `vehicleId` is empty for those bookings.
- Online payment is unconfigured (G-16, by design until a provider is contracted).
- `VehicleDetail` cannot be reached from the customer app.
- D-096 (who may approve part requests) is unset in the seed; the GP-MVP-02 spec records it the way a shop would.
- CYC-04 diagnosis has no live-lane coverage.

## Commands and results

Recorded on 2026-12-09.

| Command | Result |
| --- | --- |
| `npm run typecheck` (app) | clean |
| `npm run gates` (app) | exit 0 |
| `npm test` (app) | 8316 passed, 2 failed on the first run (the two Appointments tests above); after adjusting them, the three Appointments test files pass, 8 tests |
| `npm run typecheck && npm test` (packages/contract) | clean; 277 passed |
| `npm test` (server, against local Postgres `salis_test`) | 5874 passed, 1 skipped, 1 failed: the job-row shape pin in `tests/collections.test.ts`, which did not yet list the new `complaint` key. The pin was updated, so it stays an exact set and still fails on a leak, and that file now passes (16 tests). `npm run typecheck` is clean |
| `npm run check-migrations` (server) | OK, 179 migrations |
| live lane: `gp-mvp-01-customer.spec.ts` | 1 passed |
| live lane: `gp-mvp-02-floor.spec.ts` | 1 passed |
| live lane: whole `e2e/live/` | 28 passed; `workshop-stage.spec.ts` was then fixed (search by plate) and passes |
| `npm run golden` (app) | 23 passing · 0 failing of 23; 308 tests (desktop + mobile), 11.6 min. Run with `PLAYWRIGHT_CHROMIUM_PATH` set to this container's Chromium; without it, every test failed to launch the browser |
| `node tools/docs/generate.mjs` / `check.mjs` | PASSED |
