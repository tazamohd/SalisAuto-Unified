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
| D-050 | How many days after a vehicle's last recorded service is the next one due? The customer portal's service reminders derive each vehicle's due date from `vehicles.last_service_at` plus this; unset, the reminders list upcoming appointments only and show no due date. (Mileage-based reminders are not offered: no odometer reading is recorded at each service.) | `portal.serviceIntervalDays` | settings | BLK-013 wave 2, pack AE (Client-Portal-Reminders) | OPEN |
| D-051 | Which time zone does the workshop keep time in? The technician time clock stamps instants; the work date and `HH:MM` a clock-in or clock-out falls on are that instant in this zone. Unset, the clock refuses to punch rather than guess. | `hr.timeZone` | hr | BLK-013 wave 2, pack AE (Technician time clock) | OPEN |
| D-052 | How many minutes is a standard working day? Overtime on the technician time clock is recorded minutes beyond it per work date; unset, no overtime figure is shown. | `hr.standardDailyMinutes` | hr | BLK-013 wave 2, pack AE (Technician time clock) | OPEN |
