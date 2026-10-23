# Hr Management Staff Lifecycle Saudi Labour Law Pay

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

The HR Manager module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with explicit support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking, GOSI contributions, end-of-service gratuity). The seeded demo system ships with 70 staff users across 24 professional roles distributed between two demo garages (AutoFix Garage and QuickCare Motors). The HR dashboard surfaces headcount by department/branch, pending leave approvals and reviews due, this-month new hires/terminations/payroll date, compliance alerts (expiring contracts, missing documentation, Iqama expiry), and training completion rates. Daily HR operations cover onboarding (records → documents → access → mandatory training), leave management (with workflow approval, balance check, department coverage check), payroll (tied to time-clock entries with leave deductions and bonuses), Iqama tracking with 60-day prior alerts, and offboarding (final settlement, asset return, accoun

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

**Pending Actions** lists leave requests awaiting approval and performance reviews due. **This Month at a Glance** highlights new hires, terminations, and the upcoming payroll date. **Compliance Alerts** flags expiring contracts and missing documentation, plus the Iqama-expiry 60-day prior alerts critical to Saudi labour compliance. **Training Progress** shows course completion rates from the in-app LMS at `/training-lms`.

## Connection to the parent theme

The HR Manager workflow starts at this dashboard and branches into Staff Directory, Leave Requests, and Payroll modules from there. The **Staff Directory** at `/staff-directory` is the live roster. Per-employee records capture personal info (name, ID, nationality, contact), employment details (role, department, branch, start date), contract type (full-time / part-time / contractor), salary and benefits, current leave balance, and performance rating. **Onboarding flow:** Staff Directory → Add Employee → enter personal info + emergency contact + bank details (for payroll) + start date + job title + department + salary (monthly or hourly) → Upload documents (ID copy or Iqama for expatriates, employment contract, academic certificates) → Assign access credentials (user account auto-created) → Enroll in mandatory training courses (queued in LMS).

## Differences from existing wave-1 expansions

**Offboarding flow:** Set employee status to "Leaving" → compute final settlement (remaining leave converted to pay + end-of-service gratuity per Saudi labour law + notice-period deductions) → collect company assets (access card, uniform, tools) → deactivate user account (security step) → issue experience certificate. Leave Requests at `/leave-requests` runs the canonical workflow: Employee submits → HR notified (email + in-app) → HR checks balance and department coverage → Approve or Reject (with reason) → Employee notified → Calendar + schedule auto-update. **Saudi Labour Law leave entitlements** supported with statutory defaults that can be overridden per company policy: annual leave, sick leave, Hajj leave, maternity, paternity, bereavement, marriage. Each has statutory days and system-enforced policy rules configured in HR Settings.

## Open questions raised

The leave module integrates with payroll for accurate deductions on unpaid leave and auto-conversion of unused balance on offboarding. **Monthly payroll** is generated from time-clock entries with leave deductions and bonuses layered in. Payslips reflect **GOSI contributions** automatically. **Iqama renewal tracking** runs continuously and surfaces 60-day prior alerts on the HR dashboard so the HR Manager can initiate renewal before the deadline.

## Recommended next steps

**End-of-service gratuity** is auto-calculated on offboarding per Saudi labour law as part of the final settlement computation alongside leave conversion and notice-period adjustments. Payroll month-end produces payslips, journal entries posted to the accounting module (5000-series payroll expense accounts), and reportable summaries for compliance officers and finance managers. The watcher routed 41 source file(s) into this topic on 2026-06-15 - composition: 31 .md, 10 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
