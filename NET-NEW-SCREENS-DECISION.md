# Net-new vs. existing — identity check for the 16-board port

Branch: `feature/port-16-boards`. This covers STEP 1 of the port brief: the 9 boards whose
identity needed confirming against the live registry (`app/src/data/generated/master-registry.ts`,
cross-checked against the actual screen files under `app/src/screens/`).

## Note on the brief itself

The port brief names two files that **do not exist in this repo**:
`app/scripts/check-design-coverage.mjs` and the constants `REGISTRY_ALIAS` / `CANVAS_NAME`.
Searched every script under `app/scripts/*.mjs` — neither name appears anywhere. The brief
is stale relative to the current codebase.

What the registry actually uses today is `BARREL_ALIASES` inside `app/scripts/build-registry.mjs`
— a table auto-derived from each domain's barrel file (`export { Foo } from './Foo'` style),
mapping *registry screen name → imported component name*, rebuilt by `npm run registry`. There
is no manually-maintained alias list to hand-edit. **The correct action for each ported board is
to make sure it's exported from its domain barrel under the same name the design canvas uses** —
`build-registry.mjs` then resolves it automatically. I have not edited `build-registry.mjs` itself;
there's nothing in it that takes a one-off pair the way the brief assumed.

## The 9 boards

| Board | Brief's guess | Confirmed in registry | Status | Verdict |
|---|---|---|---|---|
| **Arrivals** | `/appointments`, `/appointment-calendar` | Both exist as separate registered screens (`D-Appointments` → `/appointments`, DATA_BACKED; `D-AppointmentCalendar` → `/appointment-calendar`, PRODUCTION_READY) | existing, two screens | **Arrivals is not one of these.** Confirm with design inventory which this board actually is before porting — "Arrivals" (a reception/check-in queue) is neither a list view nor a calendar. Likely a third, unregistered screen. **Needs human confirmation, not auto-matched.** |
| **CustomerEstimate** | `app/src/screens/public/EstimateApproval.tsx` | File exists at that exact path | existing | **Confirmed.** Port updates this file in place. |
| **CustomerJob** | "customer portal" | No screen named anything with "Job" exists under the `customer-app` surface (checked all 11 customer-app screens: appointments, garage, home, insurance, loans, marketplace, notifications, orders, profile, service-tracking, wallet). Closest semantic match: `D-CustomerApp.ServiceTracking` → `/customer-app/service-tracking` (DATA_BACKED) | no name match | **Net-new or a rename of ServiceTracking — needs a human call.** Recommend treating the CustomerJob board as the next iteration of `CustomerApp.ServiceTracking` rather than a second screen, unless the design inventory shows it's a distinct job-detail view reached *from* service-tracking. |
| **PartsQuotes** | `/parts-network/quotations` | Exists: `D-PartsNetwork.Quotations` → `/parts-network/quotations`, status TESTED. A second, separate screen also exists: `F-081 Purchase-Agent-Quotations` → `/purchase-agent-quotations`, status TESTED | existing, but **two** candidates | **Confirm which one the board is before porting** — these are different surfaces (parts-network module vs. procurement/purchase-agent module). Don't assume; check the design inventory's screen title against both. |
| **RevenueReport** | "finance reports" | No screen named "Revenue" exists anywhere in the registry. Closest: `D-FinancialReports` → `/financial-reports`, DATA_BACKED, already in nav | no name match | **Net-new**, most likely a sub-view or filtered mode of `/financial-reports` rather than its own route. Recommend porting as an addition to `FinancialReports.tsx`, not a new top-level route — confirm with design inventory first. |
| **ShiftRoster** | `/staff-scheduling`, `/technician-schedule` | Both exist, and are **different screens**: `F-137 Staff-Scheduling` → `/staff-scheduling` (TESTED, featuremap-only, no design source attached) vs. `D-TechnicianSchedule` → `/technician-schedule` (PRODUCTION_READY, full design source, in nav) | existing, two distinct screens | **ShiftRoster is `/staff-scheduling`**, not `/technician-schedule` — the latter is already production-ready and clearly a different screen (technician's own schedule view vs. a roster/shift-assignment admin view). Port into `Staff-Scheduling`'s screen file. |
| **SupplierBills** | `/accounts-payable` | Confirmed: `F-153 Accounts-Payable` → `/accounts-payable`, DATA_BACKED | existing | **Confirmed.** Note: brief said "GoodsReceipt before SupplierBills" — GoodsReceipt wasn't part of this identity-check batch; confirm it separately before sequencing. |
| **VerifyCode** | `/otpverification` | Confirmed: `D-OTPVerification` → `/otpverification`, status IMPLEMENTED, `CONTENT_ONLY` flag | existing | **Confirmed.** The `CONTENT_ONLY` flag means it's currently static/content-only — the port needs to wire it to our own OTP verification (per AGENTS.md: verifies our own sent code, never Nafath/Yakeen). |
| **WorkshopSetup** | `/onboarding` | Confirmed: `D-Onboarding` → `/onboarding`, status IMPLEMENTED, `CONTENT_ONLY` flag | existing | **Confirmed.** Same `CONTENT_ONLY` caveat — currently static. Per AGENTS.md G-05/G-06/G-08: CR/VAT validation here must be format-only, never claim "verified" beyond format. |

## Summary

- **Clean matches (4):** CustomerEstimate, SupplierBills, VerifyCode, WorkshopSetup.
- **Resolved but needs a specific-screen decision (2):** PartsQuotes (which of two quotation screens), ShiftRoster (resolved to `/staff-scheduling`, confirmed distinct from `/technician-schedule`).
- **Needs human confirmation before any code is touched (3):** Arrivals (neither candidate route matches what "Arrivals" should be), CustomerJob (no existing screen by that name), RevenueReport (no existing screen by that name).

I have not started STEP 2 (data model) or STEP 3 (screen build) for any of the 16 boards yet —
per AGENTS.md, scope stays limited until identity is settled, and three of the nine have open
questions above that change *which file* gets touched.


## WorkshopSetup → `/onboarding` — blocked, needs a human call

`Onboarding.tsx` (the 5-step post-signup wizard: Organization / Branch / Profile /
Preferences / Complete) is confirmed as the right screen for the WorkshopSetup board. Its own
docstring says plainly that nothing typed into it is saved — "there is no organization/branch/
profile-creation endpoint in the API contract, live or not." That's now out of date:
`server/src/routes/registration.ts` (`GET /registration/form`, `GET /registration`,
`POST /registration`) is a real, complete backend for exactly this.

**But the schemas don't match.** `registrationSubmit` (`packages/contract/src/entities/
registration.ts`) is `.strict()` and requires a `representative` object with `identityType`,
`identityNumber`, `authorization`, `phone`, and `email` — none of which the wizard's Profile
step (Full Name / Phone / Job Title only) collects. The wizard also has no field for
`legalEntityType`, `vatRequired` (yes/no), national address, activities or licences — all
required or conditionally required by the schema.

Two ways to close this gap, and I'm not picking one without you:

1. **Expand the wizard** to actually collect what `registrationSubmit` needs (identity
   document type + number, authorization type, email, legal entity type, at minimum). This is
   real new UI, not a wire-up — and risks inventing fields the design canvas never specified
   for this board. Needs the design inventory checked for whether a later board already
   covers this (the "representative"/"authorized signatory" step might belong to a
   platform-side or a separate screen I haven't seen).
2. **Submit only `submitted_info`-level data today**, if the registration backend has — or
   could reasonably get — a lighter partial-submission path, and collect the rest later. I
   haven't found such a path; `POST /registration` takes the whole shape or a 400.

I have not changed `Onboarding.tsx` or any registration file. Confirmed-safe boards
(CustomerEstimate, SupplierBills, VerifyCode already-live, PartsQuotes, ShiftRoster) are
unaffected by this and can proceed independently.


## Arrivals, CustomerJob, RevenueReport — resolved against the real design source

Decision from the user: **keep them all** — these are confirmed net-new, distinct from
every existing screen they were checked against. Read the actual board source
(`project/Arrivals.dc.html`, `project/CustomerJob.dc.html`, `project/RevenueReport.dc.html`
from the design canvas) rather than guess, per AGENTS.md.

### Arrivals
A today's-arrivals board, not the appointment calendar or list (`/appointments`,
`/appointment-calendar` stay untouched). Two tabs:
- **Arrivals**: KPI strip (booked / arrived / expected / late+no-show counts) + a table —
  time, customer name+phone, vehicle+service, a status chip (arrived/expected/late/no-show),
  an action button (open job card / check in / remind / reschedule) + a call icon.
- **Online requests**: cards — customer, source (app/WhatsApp/fleet portal), vehicle+service,
  customer's note, requested time, whether the slot is open, Accept / Suggest-another-time.
Needs: today's appointments filtered by status (likely already available from the
`appointments` tables/routes), plus a booking-request concept I have not yet confirmed
exists in the schema — check before building.

### CustomerJob
Customer-facing mobile page (390×844, `customer-app` surface), not `ServiceTracking` as a
rename — a distinct detail page `ServiceTracking` would link into. Vehicle/branch/bay header
with an ETA; a step timeline (checked in → inspection → estimate approved → needs your
approval → repair in progress → quality check → ready for pickup), each step showing a note
and, where relevant, inspection photos; a service-advisor contact card (call/chat); a CTA into
`CustomerEstimate` when an item needs approval. Needs: a job-card-status read model the
customer can see (likely extending `repair-cases.ts`/`job-timer` data and `inspection.ts`'s
photos) exposed through `customer-app.ts`.

### RevenueReport
Service-level revenue analytics, not `FinancialReports` (`/financial-reports` stays
untouched). A by-service table — revenue, job count, average, margin, growth vs. last
month — sortable by revenue/margin/growth, each row expandable to its top items; a branch
comparison panel; an Excel export link; one advisory callout (clearly labelled "suggestion
only"). Needs: an aggregation query over invoiced services, grouped by service category and
branch — likely a new endpoint, since `finance-reports.ts`/`bi-reports.ts` would need
checking for whether this grouping already exists before writing a new one.

None of the three has been built yet. Next step for each is STEP 2 (data model: confirm
what's already queryable, write what's missing, zod contract, route with
`requirePermission`/`withTenant`) before any screen code.
