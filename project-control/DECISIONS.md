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
| D-070 | How many days before a tool's next calibration date does it count as "due soon"? The next date itself is derived from each tool's own recorded interval and needs no setting; unset, Equipment Calibration shows valid and overdue only. | `quality.calibrationDueSoonDays` | quality | BLK-013 wave 2 (pack AF) | OPEN |
| D-071 | What does the environmental permit allow per calendar month, per waste type and unit? Environmental Compliance compares each month's collected quantities against it; unset, it shows the quantities with no limit. | `environment.monthlyWasteLimits` | compliance | BLK-013 wave 2 (pack AF) | OPEN |
| D-072 | Who may see and record the compliance registers? Proposed and in force until confirmed — `compliance` (obligations, waste disposals): owner `vcedax`, manager `vce`; `quality` (nonconformities/CAPA, equipment calibration): owner `vcedax`, manager `vce`, qc `vce`; `safety` (incident log): owner `vcedax`, manager `vce`, hr `v`. All three: superadmin `v`, test `vcedax`, every other role none; manager and qc narrowed to their own branch by RLS. Open questions for the organization: should technicians be able to *report* a safety incident, and should hr record one? Contracts use the existing `accounting` grants unchanged (accountant writes; owner and manager read). | — (RBAC matrix, `packages/contract/src/rbac.ts`) | compliance · quality · safety | BLK-013 wave 2 (pack AF) | OPEN |
