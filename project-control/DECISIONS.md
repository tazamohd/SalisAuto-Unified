# Open business decisions — `[D]`

A `[D]` is a business value a screen needs that the codebase may not invent:
a threshold, an interval, a period boundary, a price rule. Each one is an
organization-configuration key (`org_settings`, catalog in
`packages/contract/src/entities/org-settings.ts`) with **no default**. Until
the organization sets it, the API reports the key as unconfigured and every
screen that depends on it says so and names the decision below.

Adding one: add the key to `ORG_SETTINGS` with its schema, module and the next
`D-` id, then add the row here. Closing one is the organization's act, not a
code change: someone holding `<module>:e` sets the value (`PUT
/org-settings/:key`), and the row here records who decided and when if the
answer should also become product policy.

| ID | Decision needed | Setting key | Governs (module) | Raised by | Status |
|---|---|---|---|---|---|
| D-001 | Which month does the financial year start in? Fiscal-period filters ("this fiscal year", YTD) on the finance and BI screens are computed from it; unset, those screens offer calendar periods only. | `finance.fiscalYearStartMonth` | accounting | BLK-013 wave 2 (foundation) | OPEN |
| D-010 | What revenue should the ledger recognise in a month? The KPI Dashboard compares the month's posted revenue against it; unset, the actual is shown with no target. | `kpi.monthlyRevenueTargetHalalas` | settings | BLK-013 wave 2 (pack AA, KPI-Dashboard) | OPEN |
| D-011 | How many job cards should the workshop open in a month? | `kpi.monthlyJobsOpenedTarget` | settings | BLK-013 wave 2 (pack AA, KPI-Dashboard) | OPEN |
| D-012 | What is the target average value of an invoice raised in a month? | `kpi.averageInvoiceTargetHalalas` | settings | BLK-013 wave 2 (pack AA, KPI-Dashboard) | OPEN |
| D-013 | What share of a month's invoiced value should be collected (basis points)? | `kpi.collectionRateTargetBps` | settings | BLK-013 wave 2 (pack AA, KPI-Dashboard) | OPEN |
| D-014 | What average customer rating should a month reach (tenths of a star)? | `kpi.customerRatingTargetTenths` | settings | BLK-013 wave 2 (pack AA, KPI-Dashboard) | OPEN |
| D-015 | What net margin (net income over revenue, basis points) should a month reach? | `kpi.netMarginTargetBps` | settings | BLK-013 wave 2 (pack AA, KPI-Dashboard) | OPEN |
| D-016 | Which time zone are weekday and hour reports read in? Timestamps are stored in UTC; unset, Business Heatmaps draws the weekday × hour grid in UTC and says so. | `bi.reportingTimeZone` | settings | BLK-013 wave 2 (pack AA, Business-Heatmaps) | OPEN |
| D-017 | After how many days without an invoice does a customer count as lapsing? Unset, Customer LTV Analysis labels nobody at risk. | `crm.lapsedCustomerDays` | settings | BLK-013 wave 2 (pack AA, Customer-LTV-Analysis) | OPEN |
| D-030 | How many days after an automatic reorder are the goods needed by? The auto-reorder evaluation stamps each drafted requisition's needed-by date as today + this many days; unset, drafts carry no needed-by date and Parts Auto Reorder / Automated Reordering say the lead time is not configured. | `procurement.reorderLeadTimeDays` | procurement | BLK-013 wave 2 (pack AB) | OPEN |
| D-050 | How many days after a vehicle's last recorded service is the next one due? The customer portal's service reminders derive each vehicle's due date from `vehicles.last_service_at` plus this; unset, the reminders list upcoming appointments only and show no due date. (Mileage-based reminders are not offered: no odometer reading is recorded at each service.) | `portal.serviceIntervalDays` | settings | BLK-013 wave 2, pack AE (Client-Portal-Reminders) | OPEN |
| D-051 | Which time zone does the workshop keep time in? The technician time clock stamps instants; the work date and `HH:MM` a clock-in or clock-out falls on are that instant in this zone. Unset, the clock refuses to punch rather than guess. | `hr.timeZone` | hr | BLK-013 wave 2, pack AE (Technician time clock) | OPEN |
| D-052 | How many minutes is a standard working day? Overtime on the technician time clock is recorded minutes beyond it per work date; unset, no overtime figure is shown. | `hr.standardDailyMinutes` | hr | BLK-013 wave 2, pack AE (Technician time clock) | OPEN |
| D-070 | How many days before a tool's next calibration date does it count as "due soon"? The next date itself is derived from each tool's own recorded interval and needs no setting; unset, Equipment Calibration shows valid and overdue only. | `quality.calibrationDueSoonDays` | quality | BLK-013 wave 2 (pack AF) | OPEN |
| D-071 | What does the environmental permit allow per calendar month, per waste type and unit? Environmental Compliance compares each month's collected quantities against it; unset, it shows the quantities with no limit. | `environment.monthlyWasteLimits` | compliance | BLK-013 wave 2 (pack AF) | OPEN |
| D-072 | Who may see and record the compliance registers? Proposed and in force until confirmed — `compliance` (obligations, waste disposals): owner `vcedax`, manager `vce`; `quality` (nonconformities/CAPA, equipment calibration): owner `vcedax`, manager `vce`, qc `vce`; `safety` (incident log): owner `vcedax`, manager `vce`, hr `v`. All three: superadmin `v`, test `vcedax`, every other role none; manager and qc narrowed to their own branch by RLS. Open questions for the organization: should technicians be able to *report* a safety incident, and should hr record one? Contracts use the existing `accounting` grants unchanged (accountant writes; owner and manager read). | — (RBAC matrix, `packages/contract/src/rbac.ts`) | compliance · quality · safety | BLK-013 wave 2 (pack AF) | OPEN |
| D-100 | How many days before an appointment does its reminder fall due? Appointment Reminders marks an upcoming booking "due" once today is within this many days of its date; unset, bookings are listed with no due state. Sending stays a person's act and goes through the messaging provider — nothing is recorded as sent unless the provider accepted it. | `appointments.reminderLeadDays` | settings | BLK-013 wave 2 (pack AC, Appointment-Reminders) | OPEN |
| D-101 | How many days before an OEM diagnostic subscription's recorded expiry does it count as expiring soon? Unset, OEM Software Subscriptions shows expired and active only. | `oem.renewalNoticeDays` | settings | BLK-013 wave 2 (pack AC, OEM-Software-Subscriptions) | OPEN |
| D-102 | What is the performance-review rating scale (ratings run 1 to this)? Unset, a review is written without a rating; each rating stores the scale it was given on. | `hr.performanceRatingMax` | hr | BLK-013 wave 2 (pack AC, Staff-Performance-Review) | OPEN |
| D-103 | Who may maintain the service-bay register and record a rota and reviews? In force until confirmed, with no grant changed: bays ride on `appointments` (create/edit: owner, manager, advisor, frontdesk, callcenter — the roles that already book bays), shifts and reviews on `hr` (write: owner, hr; manager and accountant view). Open questions for the organization: should a manager be able to *write* the rota (today manager holds `hr:vx`), and should an employee acknowledge their own review in the product rather than HR recording it? | — (RBAC matrix, `packages/contract/src/rbac.ts`) | appointments · hr | BLK-013 wave 2 (pack AC) | OPEN |
