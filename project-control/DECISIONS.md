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
| D-030 | How many days after an automatic reorder are the goods needed by? The auto-reorder evaluation stamps each drafted requisition's needed-by date as today + this many days; unset, drafts carry no needed-by date and Parts Auto Reorder / Automated Reordering say the lead time is not configured. | `procurement.reorderLeadTimeDays` | procurement | BLK-013 wave 2 (pack AB) | OPEN |
