# Hr Management Staff Lifecycle Saudi Labour Law Pay

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

The HR Management module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with first-class support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking with 60-day prior alerts, GOSI contributions, and end-of-service gratuity calculation). The seeded demonstration system ships with 70 staff users across the 24 professional roles, distributed across two demo garages (AutoFix Garage and QuickCare Motors). The HR dashboard surfaces five primary panels: headcount by department and branch; pending leave approvals and reviews due; this-month new hires, terminations, and payroll date; compliance alerts for expiring contracts, missing documentation, and Iqama expiry; and training-completion rates from the in-platform LMS at `/training-lms`. Daily HR operations cover onboarding (records → documents → access credentials → mandatory training), leave management (with workflow approval, balance check, and department coverage check), payroll generation (tied to time-clock entries with leave deductions and bonuses), Iqama renewal tracking, end-of-service gratuity calculation on offboarding, training enrollment via the LMS, and performance rev

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

The Seeded Demo Roster — 70 Staff 5. Onboarding Workflow 6. Leave Management & Saudi Labour Law Entitlements 7. Iqama Renewal Tracking 8.

## 2. Source-document key facts

Payroll Generation 9. GOSI Contributions 10. End-of-Service Gratuity 11. Training Enrollment via LMS 12.

## 3. Technical surface area

Performance Review Cycle 13. Offboarding Workflow 14. Compliance Reporting & Cross-Module Integration 15. Practical Use Cases 16.

## 4. Operational workflows

Sources & Audiences --- ``` ┌──────────────────────────┐ │ /hr-management │ │ (HR Dashboard) │ └──────────────────────────┘ │ ┌──────────────────────────┼─────────────────────────────┐ │ │ │ ▼ ▼ ▼ Staff Directory Leave Requests Payroll /staff-directory /leave-requests /payroll │ │ ┌──────────────────────────┼─────────────────────────────┐ │ │ │ ▼ ▼ ▼ Performance Reviews Training LMS Iqama Tracking /performance-reviews /training-lms (Dashboard alert) │ ▼ Compliance Reports (GOSI, EoS Gratuity, Saudi labour-law) │ ▼ Accounting Integration (5300 Payroll, 5320 GOSI) ``` The HR Manager owns the entire module; the **Business Owner** and **General Manager** consume dashboards and approve major actions; the **Finance Manager** consumes payroll output that posts to the 5300 Payroll series in the chart of accounts; the **Compliance Officer** consumes the GOSI and end-of-service gratuity outputs for Saudi labour-law reporting; the **Department Manager** (Service Manager, Branch Manager, Garage Manager) approves leave requests for direct reports. --- The HR dashboard at `/hr-management` is the HR Manager's daily homepage. Five panels surface the operational state of the workforce. Total active staff broken down by: - **Department** — Service Operations, Finance, HR, Marketing, Inventory, Customer-Facing, Quality, Specialist.

## 5. Compliance and audit posture

- **Branch** — for multi-branch garages, headcount per branch. - **Role** — count per the 24-role catalogue. - **Contract type** — full-time, part-time, contractor. - **Nationality** — Saudi vs expatriate (relevant for Saudisation / Nitaqat compliance and Iqama tracking).

## 6. Risk and exposure analysis

Action queue requiring HR attention today: - Leave requests awaiting approval. - Performance reviews due in the next 14 days. - New hire records pending document upload. - Offboarding settlements pending finalisation.

## 7. Stakeholder map

Calendar snapshot: - New hires this month. - Terminations / offboardings this month. - Upcoming payroll date. - Public holidays affecting the workforce.

## 8. Implementation checklist

Critical Saudi-labour-law and policy alerts: - **Iqama expiring within 60 days** — the most important alert for expatriate staff; failure to renew on time can disrupt operations and incur fines. - **Expiring contracts** within 90 / 60 / 30 days. - **Missing documentation** — staff records without required ID, contract, or academic certificates. - **Saudisation / Nitaqat threshold** — for tenants tracking it, percentage of Saudi nationals against required band.

## 9. KPIs and observability

Completion rates for mandatory and elective courses from the in-app LMS at `/training-lms`. Aggregate completion percentage, individuals overdue, courses with low engagement. --- The Staff Directory at `/staff-directory` is the live roster. Every employee record captures the following groups of data: | Group | Fields | |---|---| | **Personal Info** | Full name (English and Arabic), national ID or Iqama number, nationality, date of birth, gender, marital status, religion (optional), contact phone, contact email, address | | **Emergency Contact** | Name, relationship, phone | | **Employment Details** | Role (from 24-role catalogue), department, branch, reporting manager, start date, probation end date, contract type (full-time / part-time / contractor), employment status (Active / On Leave / Probation / Leaving / Terminated) | | **Compensation** | Basic salary, allowances (housing, transport, other), salary type (monthly / hourly), bank name + account / IBAN for payroll, GOSI registration number | | **Documents** | ID / Iqama copy, employment contract, academic certificates, professional certifications, medical certificate, driver's license if applicable | | **Leave** | Annual leave balance, sick leave taken YTD, other categories used | | **Performance** | Current performance rating, last review date, next review due | | **Training** | Enrolled courses, completion status, certifications earned | The Staff Directory supports filter, search, export, bulk update (e.g., bulk role change after restructuring), and direct edit.

## 10. Roadmap and open questions

Every change is audit-logged. Bulk operations require HR Manager confirmation. --- The seeded demonstration system distributes 70 staff users across the 24 roles in two demo garages. Default password for all seeded staff is `password123`.

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Hr Management Staff Lifecycle Saudi Labour Law Pay surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Hr Management Staff Lifecycle Saudi Labour Law Pay module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Hr Management Staff Lifecycle Saudi Labour Law Pay architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Hr Management Staff Lifecycle Saudi Labour Law Pay` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
