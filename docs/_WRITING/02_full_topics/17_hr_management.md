# HR Management — Staff Lifecycle, Saudi Labour Law, Payroll

## Executive Summary

The HR Management module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with first-class support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking with 60-day prior alerts, GOSI contributions, and end-of-service gratuity calculation). The seeded demonstration system ships with 70 staff users across the 24 professional roles, distributed across two demo garages (AutoFix Garage and QuickCare Motors). The HR dashboard surfaces five primary panels: headcount by department and branch; pending leave approvals and reviews due; this-month new hires, terminations, and payroll date; compliance alerts for expiring contracts, missing documentation, and Iqama expiry; and training-completion rates from the in-platform LMS at `/training-lms`. Daily HR operations cover onboarding (records → documents → access credentials → mandatory training), leave management (with workflow approval, balance check, and department coverage check), payroll generation (tied to time-clock entries with leave deductions and bonuses), Iqama renewal tracking, end-of-service gratuity calculation on offboarding, training enrollment via the LMS, and performance review cycles. This document is the authoritative reference for the HR Manager workflow and the Saudi-labour-law specifics underlying it.

## Table of Contents

1. The HR Module Map
2. HR Dashboard — Five Panels
3. Staff Directory & Per-Employee Records
4. The Seeded Demo Roster — 70 Staff
5. Onboarding Workflow
6. Leave Management & Saudi Labour Law Entitlements
7. Iqama Renewal Tracking
8. Payroll Generation
9. GOSI Contributions
10. End-of-Service Gratuity
11. Training Enrollment via LMS
12. Performance Review Cycle
13. Offboarding Workflow
14. Compliance Reporting & Cross-Module Integration
15. Practical Use Cases
16. Sources & Audiences

---

## 1. The HR Module Map

```
                  ┌──────────────────────────┐
                  │      /hr-management      │
                  │     (HR Dashboard)       │
                  └──────────────────────────┘
                              │
   ┌──────────────────────────┼─────────────────────────────┐
   │                          │                             │
   ▼                          ▼                             ▼
Staff Directory          Leave Requests                Payroll
/staff-directory         /leave-requests              /payroll
                              │
                              │
   ┌──────────────────────────┼─────────────────────────────┐
   │                          │                             │
   ▼                          ▼                             ▼
Performance Reviews     Training LMS                Iqama Tracking
/performance-reviews    /training-lms               (Dashboard alert)
                              │
                              ▼
                       Compliance Reports
              (GOSI, EoS Gratuity, Saudi labour-law)
                              │
                              ▼
                  Accounting Integration
                   (5300 Payroll, 5320 GOSI)
```

The HR Manager owns the entire module; the **Business Owner** and **General Manager** consume dashboards and approve major actions; the **Finance Manager** consumes payroll output that posts to the 5300 Payroll series in the chart of accounts; the **Compliance Officer** consumes the GOSI and end-of-service gratuity outputs for Saudi labour-law reporting; the **Department Manager** (Service Manager, Branch Manager, Garage Manager) approves leave requests for direct reports.

---

## 2. HR Dashboard — Five Panels

The HR dashboard at `/hr-management` is the HR Manager's daily homepage. Five panels surface the operational state of the workforce.

### 2.1 Headcount Summary

Total active staff broken down by:

- **Department** — Service Operations, Finance, HR, Marketing, Inventory, Customer-Facing, Quality, Specialist.
- **Branch** — for multi-branch garages, headcount per branch.
- **Role** — count per the 24-role catalogue.
- **Contract type** — full-time, part-time, contractor.
- **Nationality** — Saudi vs expatriate (relevant for Saudisation / Nitaqat compliance and Iqama tracking).

### 2.2 Pending Actions

Action queue requiring HR attention today:

- Leave requests awaiting approval.
- Performance reviews due in the next 14 days.
- New hire records pending document upload.
- Offboarding settlements pending finalisation.

### 2.3 This Month at a Glance

Calendar snapshot:

- New hires this month.
- Terminations / offboardings this month.
- Upcoming payroll date.
- Public holidays affecting the workforce.

### 2.4 Compliance Alerts

Critical Saudi-labour-law and policy alerts:

- **Iqama expiring within 60 days** — the most important alert for expatriate staff; failure to renew on time can disrupt operations and incur fines.
- **Expiring contracts** within 90 / 60 / 30 days.
- **Missing documentation** — staff records without required ID, contract, or academic certificates.
- **Saudisation / Nitaqat threshold** — for tenants tracking it, percentage of Saudi nationals against required band.

### 2.5 Training Progress

Completion rates for mandatory and elective courses from the in-app LMS at `/training-lms`. Aggregate completion percentage, individuals overdue, courses with low engagement.

---

## 3. Staff Directory & Per-Employee Records

The Staff Directory at `/staff-directory` is the live roster.

### 3.1 Per-Employee Record Schema

Every employee record captures the following groups of data:

| Group | Fields |
|---|---|
| **Personal Info** | Full name (English and Arabic), national ID or Iqama number, nationality, date of birth, gender, marital status, religion (optional), contact phone, contact email, address |
| **Emergency Contact** | Name, relationship, phone |
| **Employment Details** | Role (from 24-role catalogue), department, branch, reporting manager, start date, probation end date, contract type (full-time / part-time / contractor), employment status (Active / On Leave / Probation / Leaving / Terminated) |
| **Compensation** | Basic salary, allowances (housing, transport, other), salary type (monthly / hourly), bank name + account / IBAN for payroll, GOSI registration number |
| **Documents** | ID / Iqama copy, employment contract, academic certificates, professional certifications, medical certificate, driver's license if applicable |
| **Leave** | Annual leave balance, sick leave taken YTD, other categories used |
| **Performance** | Current performance rating, last review date, next review due |
| **Training** | Enrolled courses, completion status, certifications earned |

### 3.2 Roster Operations

The Staff Directory supports filter, search, export, bulk update (e.g., bulk role change after restructuring), and direct edit. Every change is audit-logged. Bulk operations require HR Manager confirmation.

---

## 4. The Seeded Demo Roster — 70 Staff

The seeded demonstration system distributes 70 staff users across the 24 roles in two demo garages. Default password for all seeded staff is `password123`. Distribution:

| Role | Total | AutoFix | QuickCare |
|---|---|---|---|
| System Administrator | 1 | 1 (admin@salisauto.com) | 0 |
| Business Owner | 2 | 1 (Raphaelle Boyle) | 1 (Larissa Muller) |
| General Manager | 2 | 1 (Elmira Frami) | 1 (Jerrell Raynor) |
| Garage Manager | 10 | 5 (Donna Crooks, Dwight Becker, Louise Kreiger, Peter Harber DVM, Teri White-Reinger) | 5 (Cecil Kuhlman, Darryl Dicki, Kay Stracke, Luke Lind, Marlene Yundt) |
| Service Manager | 2 | 1 (Isaias Schumm, Main Branch) | 1 (Felicita Jerde, Abu Dhabi) |
| Service Advisor | 4 | 2 (Sasha Emard, Christian Breitenberg) | 2 (Nettie Schowalter, Shakira Predovic) |
| Technician | 30 | 15 (incl. Agnes Bins, Bernice Lesch, Bryant Tromp, Kristie Rohan, Kristina Haley, Leland Rowe Sr., Lillian Pouros, + 8 more) | 15 |
| Other (Finance Manager, Accountant, HR Manager, Marketing Manager, Warehouse Manager, Parts Manager, Purchase Agent, Call Center Agent, Customer Service Rep, Receptionist, QC Inspector, Analyst, etc.) | balance to 70 | distributed | distributed |

Plus 200 seeded customer accounts for demonstration of bookings, history, and loyalty flows, totalling 270 user accounts.

The Staff Directory at `/staff-directory` is the live, current roster after any HR changes are made; the static seed list above is the initial state after running `npm run db:seed`.

---

## 5. Onboarding Workflow

Onboarding is the canonical HR Manager workflow and the first major test of a new HR Manager's familiarity with the platform.

### 5.1 The Five-Step Flow

```
1. Add Employee
   │
   ▼
2. Capture personal + employment + compensation
   │
   ▼
3. Upload required documents
   │
   ▼
4. Assign access credentials (user account auto-created)
   │
   ▼
5. Enroll in mandatory training (queued in LMS)
```

### 5.2 Step-by-Step

**Step 1 — Staff Directory → Add Employee.**

**Step 2 — Capture data.** Personal info (name in English + Arabic, national ID or Iqama number, nationality, DOB, contact phone, contact email), emergency contact (name, relationship, phone), bank details for payroll (bank name, account number, IBAN), start date, job title from the 24-role catalogue, department, branch, salary (monthly or hourly), allowances breakdown.

**Step 3 — Upload required documents.** Required: ID copy (for Saudi nationals) or Iqama copy (for expatriates); employment contract; academic certificates. Optional but recommended: professional certifications, medical certificate, driver's license, references. Documents stored against the employee record; PDF / image formats supported.

**Step 4 — Assign access credentials.** The user account is auto-created with email = the contact email captured in step 2 and a temporary password. The role from step 2 drives the `userRoleBranch` row. The user receives a welcome email with login instructions.

**Step 5 — Enrol in mandatory training.** The mandatory training course list is configured per role in HR Settings. On onboarding, the new employee is auto-enrolled in the role's mandatory courses (for example, all Technicians get the "Workshop Safety" course; all customer-facing staff get the "Customer Service Standards" course; all Saudi-deployment staff get the "ZATCA & VAT Basics" course). Courses appear in the employee's `/training-lms` dashboard.

### 5.3 Probation

If the role carries probation (typical for new hires under Saudi labour law), the probation end date is set in the employment details. HR receives an alert 14 days before probation end so a confirm-or-terminate review can be scheduled.

---

## 6. Leave Management & Saudi Labour Law Entitlements

Leave Management is the second daily HR workflow.

### 6.1 Standard Workflow

```
Employee submits leave request
   │
   ▼
HR Manager notified (email + in-app)
   │
   ▼
Check leave balance
   │
   ▼
Check department coverage (manager + scheduling)
   │
   ▼
Approve or Reject (with reason)
   │
   ▼
Employee notified
   │
   ▼
Calendar + schedule auto-update
   │
   ▼
Payroll adjusted (deduction for unpaid leave)
```

### 6.2 Saudi Labour Law Leave Entitlements

The system enforces Saudi-labour-law statutory defaults that can be overridden per company policy in HR Settings. The standard entitlements supported are:

| Leave Type | Statutory Entitlement | Notes |
|---|---|---|
| **Annual leave** | 21 days per year for first 5 years; 30 days per year thereafter (Article 109) | Earned monthly; accrued balance carries forward subject to policy |
| **Sick leave** | First 30 days at full pay; next 60 days at three-quarters pay; next 30 days unpaid (Article 117) | Medical certificate required for periods over 3 days |
| **Hajj leave** | 10–15 days once during service (Article 114) | One-time entitlement for employees who have completed 2 years of service |
| **Maternity leave** | 10 weeks (4 weeks pre-, 6 weeks post-natal) at full pay if 1+ year of service; otherwise half pay (Article 151) | Plus an additional 1 month of unpaid leave optional |
| **Paternity leave** | 3 days at full pay | On birth of child |
| **Bereavement leave** | 5 days for death of spouse, parent, child, sibling; 3 days for other close relatives | Cultural sensitivities respected |
| **Marriage leave** | 5 days at full pay | One-time for own marriage |
| **Iddah leave** | For Muslim female employees on death of husband — 4 months 10 days at full pay (Article 160) | Religious entitlement |

The exact statutory references are anchored to Royal Decree M/51 (Saudi Labour Law) and its implementing regulations. Defaults are pre-configured for new tenants in Saudi mode; HR Manager can override per company policy (more generous policies allowed; less generous not).

### 6.3 Balance Calculation & Display

Each employee's accrued balance is calculated continuously: annual leave accrues at `entitlement / 12` per month worked. Used days are subtracted on approval. Balance displayed in each employee record and in the employee's self-service portal.

### 6.4 Calendar & Coverage

The scheduling module shows approved leave on the workshop calendar, so Service Managers can plan capacity. Approval is gated by a coverage check: if approving the leave would drop department capacity below threshold, HR sees a warning and routes to the Branch Manager for an exception.

---

## 7. Iqama Renewal Tracking

Iqama (residence permit) renewal is the single most critical Saudi-compliance HR workflow for expatriate staff. Failure to renew on time can cost the company fines, disrupt operations, and create immigration risk for the employee.

### 7.1 The Continuous Alert

For every employee record with nationality ≠ Saudi and Iqama expiry date set, the platform runs a continuous check. **Sixty days before expiry**, an alert appears on the HR dashboard Compliance Alerts panel and an email goes to the HR Manager.

### 7.2 Renewal Process

The HR Manager initiates the renewal:

1. Confirms eligibility (employment active, contract continues).
2. Calculates renewal fee (depends on employee level and dependents).
3. Coordinates with the company's mandoub (government-services representative) or Absher portal.
4. Tracks submission, processing, and return of renewed Iqama.
5. Updates employee record with new Iqama expiry.
6. Alert clears.

### 7.3 Multi-Level Alerts

The system surfaces 60-day, 30-day, and 14-day alerts so that escalation is clear if renewal hasn't been initiated by the early window.

---

## 8. Payroll Generation

Monthly payroll is the third daily / monthly HR workflow.

### 8.1 Flow

```
Payroll → New Run → Select Period
   │
   ▼
System pulls Time Clock entries per employee
   │
   ▼
Applies leave deductions for unpaid leave taken
   │
   ▼
Layers in bonuses and one-off items
   │
   ▼
Calculates GOSI contributions (employee + employer)
   │
   ▼
Calculates tax / other statutory deductions
   │
   ▼
Generates Payslips per employee
   │
   ▼
HR Manager reviews
   │
   ▼
Finalises run → Bank file generated → Journal entries posted
```

### 8.2 Payslip Contents

A standard payslip shows:

- Period.
- Basic salary.
- Allowances (housing, transport, other).
- Overtime (calculated from time clock).
- Bonuses.
- Gross pay.
- Deductions: GOSI employee share, unpaid leave, advances, other.
- Net pay.
- Cumulative YTD figures.
- Employer GOSI contribution (informational).

### 8.3 Posting to Accounting

On finalisation, journal entries auto-post to the accounting module's 5300 Payroll series:

- Dr 5310 Salaries (gross pay total).
- Dr 5320 GOSI (employer share).
- Dr 5330 End-of-Service Gratuity (monthly accrual).
- Cr 1110 Bank (net pay).
- Cr 2xxx GOSI Payable (employee share + employer share due to GOSI by 10th of following month).

### 8.4 Bank File

A bank file (format depends on bank — Al Rajhi, SNB, Riyad Bank, SAB all supported) is generated for upload to corporate banking, enabling batch salary transfer.

---

## 9. GOSI Contributions

GOSI (General Organization for Social Insurance) is the Saudi social insurance system. Contributions are mandatory for Saudi nationals and certain expatriate categories.

### 9.1 Contribution Rates (typical)

| Category | Employee Share | Employer Share | Total |
|---|---|---|---|
| **Saudi nationals** | 9% of salary (Annuities + Unemployment SANED) | 9% (Annuities) + 2% Unemployment + 2% Occupational Hazards | ~22% |
| **Expatriates** | 0% | 2% (Occupational Hazards only) | 2% |

(Rates as of the documentation period; the platform's GOSI rate table is configurable in HR Settings to track regulatory changes.)

### 9.2 Calculation & Remittance

Contributions are calculated on each payroll run and reflected on payslips. Remittance to GOSI is due by the 10th of the following month — the platform's annual compliance calendar reminds the HR Manager and Compliance Officer. On remittance: Dr GOSI Payable; Cr Bank.

### 9.3 Reporting

GOSI requires periodic returns. The platform generates the GOSI Return Report from the period's payroll data, supplying contribution amounts by employee for submission via the GOSI portal.

---

## 10. End-of-Service Gratuity

End-of-service gratuity (مكافأة نهاية الخدمة) is a statutory severance benefit under Saudi labour law (Articles 84–88).

### 10.1 Statutory Calculation Method

The standard calculation:

- **For first 5 years of service:** half a month's wage per year of service.
- **For service beyond 5 years:** one month's wage per year of service.
- The "month's wage" is computed on the basic + housing + transport allowances (the regular wage), not pure basic.

For partial years, the gratuity is pro-rated.

**Reduction rules apply on certain modes of termination:**

| Mode | Gratuity Entitlement |
|---|---|
| **End of fixed-term contract** | Full gratuity |
| **Indefinite contract — employer initiated** | Full gratuity (subject to Saudi law) |
| **Employee resignation < 2 years** | None |
| **Employee resignation 2–5 years** | One-third |
| **Employee resignation 5–10 years** | Two-thirds |
| **Employee resignation > 10 years** | Full |
| **Force majeure** | Full |

### 10.2 Provisioning

Each month payroll posts a gratuity accrual to the 2220 End-of-Service Gratuity Provision liability on the balance sheet. This ensures the obligation is recognised as it is earned, not as a surprise at offboarding.

### 10.3 Calculation on Offboarding

On offboarding the system auto-calculates the final gratuity using the rules above, against the current basic + housing + transport, and includes it in the final settlement alongside leave conversion and notice-period adjustments.

---

## 11. Training Enrollment via LMS

The in-platform Learning Management System sits at `/training-lms`.

### 11.1 Course Catalogue

Courses can be self-authored or imported. Categories typically include:

- **Workshop Safety** (mandatory for all Technicians, QC Inspectors, Apprentices).
- **Customer Service Standards** (mandatory for Service Advisors, Receptionists, Call Center Agents, CSRs).
- **ZATCA & VAT Basics** (mandatory for Saudi-deployment staff at intake; refresher annually).
- **Saudi Labour Law Overview** (mandatory for managers and HR-adjacent roles).
- **Role-specific technical** (brake systems, EV high-voltage handling, A/C refrigerants, OBD diagnostics).
- **Soft skills** (communication, conflict resolution, leadership).
- **Compliance** (anti-bribery, data protection, harassment policy).

### 11.2 Enrolment

Mandatory-on-hire courses are queued during onboarding. Additional courses can be assigned by HR or by the employee's manager, or self-enrolled by the employee.

### 11.3 Tracking

The LMS tracks enrolment date, start date, progress percentage, completion date, score (for assessments), certification (if applicable). Aggregate completion appears on the HR dashboard's Training Progress panel.

### 11.4 Certifications & Skill Match

Certifications earned in the LMS feed into the technician skill profile used by Smart Assignment (see Topic 15). An EV-Certification course completed in the LMS adds "ev_certified" to the technician's skills and unlocks EV-job assignments.

---

## 12. Performance Review Cycle

The Performance Review module at `/performance-reviews` supports the annual (or semi-annual / quarterly) review cycle.

### 12.1 Cycle Setup

HR Manager schedules a review cycle: name, period covered, due date, reviewer assignments (typically direct manager), review form template (configurable per role).

### 12.2 Review Form Template

A typical form includes:

- Role objectives for the period.
- Self-assessment by employee.
- Manager assessment per objective.
- 5-star rating per competency (skill, attendance, quality, teamwork, customer focus, technical knowledge).
- Strengths.
- Areas for development.
- Training recommendations.
- Compensation recommendation (raise, bonus, no change).
- Overall rating.
- Both signatures (digital).

### 12.3 Cycle Flow

```
HR schedules cycle
   │
   ▼
Employees notified to complete self-assessment
   │
   ▼
Managers notified to complete manager assessment
   │
   ▼
Review meetings held (in person or video)
   │
   ▼
Outcomes signed digitally
   │
   ▼
HR consolidates
   │
   ▼
Compensation actions executed
   │
   ▼
Cycle closed; results stored in employee record
```

---

## 13. Offboarding Workflow

Offboarding is the inverse of onboarding and requires care to handle settlement, asset recovery, access deactivation, and certification.

### 13.1 The Five-Step Flow

1. **Set employee status = Leaving.** Captures last day, reason (resignation, end of contract, termination, retirement, redundancy), notice period.
2. **Compute final settlement.** Remaining annual leave converted to pay; end-of-service gratuity auto-calculated per Saudi law; notice-period deductions if employee did not serve notice; salary up to last day; bonuses pro-rated.
3. **Collect company assets.** Access card, uniform, tools, company phone, laptop, vehicle if applicable. Asset return checklist signed by employee and HR.
4. **Deactivate user account.** Security-critical step. Login disabled; existing sessions invalidated; data preserved for audit. Any handover documents transferred to manager.
5. **Issue experience certificate.** Statutory document under Saudi labour law summarising role, dates, and reason for separation.

### 13.2 Final Settlement Output

The final settlement statement shows:

- Salary up to last day.
- Outstanding allowances.
- Bonus accruals.
- Plus: leave balance × daily rate (conversion to pay).
- Plus: end-of-service gratuity calculation showing years × rate.
- Less: notice-period adjustments.
- Less: any advances.
- Less: any losses charged.
- **Net Final Payment**.

The statement is signed by the employee on receipt and posted in accounting.

---

## 14. Compliance Reporting & Cross-Module Integration

HR data feeds several downstream modules.

### 14.1 Accounting Integration

Each payroll run posts to the 5300 series in the chart of accounts (5310 Salaries, 5320 GOSI, 5330 EoS Gratuity). The Finance Manager sees payroll as a line in the P&L; the Balance Sheet 2220 EoS Gratuity Provision grows monthly until offboardings release it.

### 14.2 Compliance Integration

The Compliance Officer consumes:

- **GOSI Return** — monthly contribution submission to GOSI.
- **End-of-Service Gratuity register** — for audit and provisioning verification.
- **Saudisation / Nitaqat report** — Saudi-national headcount percentage.
- **Iqama register** — active Iqamas, expiry dates, renewal status.

### 14.3 Operations Integration

The scheduling and Smart Assignment modules consume:

- **Time clock** — to ensure no double-booking.
- **Leave calendar** — to avoid assigning jobs to staff on leave.
- **Skill profile** — to match jobs to certifications earned via LMS.

---

## 15. Practical Use Cases

### Use case 1 — Onboarding an expatriate Technician

The HR Manager onboards an Egyptian Technician arriving on a 2-year contract. Personal info captured including Iqama number and expiry. Documents uploaded: Iqama copy, employment contract, academic certificate, previous experience certificates, professional certifications. Bank account opened locally; IBAN captured. Salary set as monthly basic SAR 4,500 + housing SAR 1,000 + transport SAR 500. Mandatory training queued: Workshop Safety, Customer Service Standards, ZATCA & VAT Basics, Saudi Labour Law Overview. User account auto-created with email; welcome email sent. The Iqama expiry alert is automatically configured for 60 days prior.

### Use case 2 — Leave approval during peak season

In Ramadan, a Service Advisor requests 5 days of annual leave. HR checks balance (12 days available — sufficient). Coverage check shows the branch will be down to 1 advisor from 2; HR routes to the Branch Manager for an exception. Branch Manager approves on condition the Receptionist covers some advisor functions. Leave approved; calendar updated; payroll unaffected (paid leave).

### Use case 3 — Iqama renewal at 60 days

System alerts HR that Ahmed (Lead Technician)'s Iqama expires in 60 days. HR initiates renewal: confirms employment, calculates fee, submits via Absher with company mandoub. 14 days later renewed Iqama returned; HR updates record with new expiry; alert clears.

### Use case 4 — End-of-service gratuity at offboarding

A Technician resigns after 7 years 3 months. Basic + housing + transport = SAR 6,000 / month. Gratuity calc: first 5 years × 0.5 × 6,000 = SAR 15,000; remaining 2.25 years × 1 × 6,000 = SAR 13,500. Total statutory gratuity = SAR 28,500. Since resignation between 5–10 years, employee entitled to two-thirds = SAR 19,000. Final settlement: salary to last day + remaining 8 days of accrued leave × daily rate + SAR 19,000 gratuity − notice-period adjustment. Statement signed; net paid; gratuity provision released against the 2220 account.

### Use case 5 — Performance review cycle

HR runs the annual cycle in January for the previous year. 70 employees enrolled. Self-assessments completed in 2 weeks. Managers complete assessments over the next 3 weeks. Review meetings held in February. HR consolidates ratings; 8 employees receive raises, 3 promotions, 12 bonus payments. Compensation actions execute in the February payroll run.

---

## 16. Sources & Audiences

### Additional content - 2026-06-15

The watcher routed 41 source file(s) into this topic on 2026-06-15 - composition: 31 .md, 10 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/title_hr_major_182.txt` - **title_hr_major_182**. Title: HR_major_182 Date: 1997-03-22 Author: Deanna Davidson Category: HR Nothing site business race company identify writer. Mrs set person sign plant charge. Year student sister ask. Property control wrong another kitchen. Two surface sport source factor. Check hold protect hop
- `_ORGANIZED/overview/erp_pack_1_engineering_readiness.md` - **ERP Pack 1 — Engineering Readiness**. **Version:** 14.0.0 | **Last Updated:** April 2026 **Timeline:** Weeks 1–4 | **Audience:** DevOps, Infrastructure, Architects
- `_ORGANIZED/overview/database_entity_relationship_diagram_salis_auto_v14.md` - **Database Entity Relationship Diagram — SALIS AUTO v14**. **Version:** 14.0.0 | **Last Updated:** April 2026
- `_ORGANIZED/technical/system_architecture_diagram_salis_auto_v14.md` - **System Architecture Diagram — SALIS AUTO v14**. **Version:** 14.0.0 | **Last Updated:** April 2026
- `_ORGANIZED/overview/sop_manuals_document_index.md` - **SOP Manuals — Document Index**. **Version:** 14.0.0 | **Last Updated:** April 2026

Additional 36 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 2 source file(s) into this topic on 2026-06-15 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v2.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Manager module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with explicit support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking, GOSI contributions, end-of-service gratuity). The seeded demo system ships with 70 staff users acr...
- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v3.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Management module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with first-class support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking with 60-day prior alerts, GOSI contributions, and end-of-service gratuity calculation). The s...

## Additional content - 2026-06-18

The watcher routed 3 source file(s) into this topic on 2026-06-18 - composition: 3 .md. The substantive NEW material relative to the existing document, drawn from 3 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v4.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Manager module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with explicit support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking, GOSI contributions, end-of-service gratuity). The seeded demo system ships with 70 staff users acr...
- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v5.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Management module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with first-class support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking with 60-day prior alerts, GOSI contributions, and end-of-service gratuity calculation). The s...
- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_pay.md` - **Hr Management Staff Lifecycle Saudi Labour Law Pay**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v2.md`.

## Additional content - 2026-06-18

The watcher routed 2 source file(s) into this topic on 2026-06-18 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v6.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Manager module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with explicit support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking, GOSI contributions, end-of-service gratuity). The seeded demo system ships with 70 staff users acr...
- `_ORGANIZED/overview/hr_management_staff_lifecycle_saudi_labour_law_payroll_v7.md` - **HR Management — Staff Lifecycle, Saudi Labour Law, Payroll**. The HR Management module at `/hr-management` owns the full staff lifecycle for SalisAuto-deployed garages, with first-class support for Saudi labour law (statutory leave entitlements, Iqama renewal tracking with 60-day prior alerts, GOSI contributions, and end-of-service gratuity calculation). The s...

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/module_05_human_resources_workshop_engine_scr_100_107_tech_129_144.md` - **MODULE 05: HUMAN RESOURCES & WORKSHOP ENGINE (SCR 100-107 Tech, 129-144)**. [Roles: Workshop Technician] | [Layout: #LAYOUT_MOBILE] - Screens: 100-Technician-Leaderboards, 101-Technician-Performance, 102-Technician-Mobile, 103-Technician-App-Home, 104-Technician-App-Jobs, 105-Technician-App-Clock, 106-Technician-App-Lookup, 107-Technician-App-Profile. - Flows: Punch-in hour...

## Additional content - 2026-06-23

The watcher routed 7 source file(s) into this topic on 2026-06-23 - composition: 3 .txt, 2 .md, 2 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/auto_garage_design_genius.md` - **Auto Garage Design Genius**. I want you to act as a professional designer for a garage repair shop and help me generate compelling poster content that will effectively drive awareness to potential clients. The posters should showcase the shop's services and create a sense of trust and reliability.
- `_ORGANIZED/technical/salisauto_general_document_ar_68f2cec7514bf8563c723a4d675fcfe6_v001_20251012.json` - **salisauto_general_document_ar_68f2cec7514bf8563c723a4d675fcfe6_v001_20251012**. {"translation-revision-date":"2024-02-13 12:47:46+0000","generator":"GlotPress\/4.0.0-beta.2","domain":"messages","locale_data":{"messages":{"":{"domain":"messages","plural-forms":"nplurals=6; plural=(n == 0) ? 2 : ((n % 100 >= 3 && n % 100 <= 10) ?
- `_ORGANIZED/technical/salisauto_general_document_email_accounts_v001_20251012.json` - **salisauto_general_document_email_accounts_v001_20251012**. {"xcp.wyz.mybluehost.me":{"account_count":0,"accounts":{}},"__version":3,"qiwaops.com":{"disk_mtime":1723637937,"account_count":17,"accounts":{"mohammed.alqahtani":{"diskmtime":1723637937,"diskused":"599034665","suspended_login":0},"ashraf.abdullah":{"suspended_login":0,"diskmtime":1723637937,"disku...
- `_ORGANIZED/overview/feature_pack_19_operational_backbone_layer_mini_erp_hr_time_tracking_v2.md` - **# ✅ Module 1: Mini ERP (Inventory, PO, Supplier Ledger)**. **Feature Pack 19 – Operational Backbone Layer: Mini ERP, HR & Time Tracking** --- Lightweight ERP system for managing internal operations including parts inventory, purchasing, supplier tracking, and cost control. - Inventory Overview + Batch Tracker - Purchase Order Panel + Status - Supplier Ledge...
- `_ORGANIZED/overview/title_pk_q_f.txt` - **PK    Q[f **. --- title: "PK    Q[f " source: 0_Raw_Inbox/New folder/salisauto_blue_orange_20251017_231306.zip project: salisauto created: 2025-10-25 01:10:21 size: 5511130 keywords: ['gp', 'xs', 'gx', 'os', 'fv', 'fr', 'mc', 'dl', 'dd', 'ml', 'ad', 'df'] --- PK    Q[f #  #   SalisAuto_Blue_Orange_...

Additional 2 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/user_guides/staff_and_hr_guide.md` — Part A Staff Users Roster (seeded users by role, garage, branch); Part B HR Manager Manual (Dashboard, Employee Records, Onboarding, Offboarding, Leave Management, Saudi Labour Law leave entitlements, Payroll & Compliance, Iqama, GOSI, end-of-service gratuity).
- `_ORGANIZED/user_guides/administrator_guide.md` — Section 3 User Management, role creation aligned with HR onboarding.
- `_ORGANIZED/security_compliance/saudi_compliance_zatca_vat.md` — Annual Compliance Calendar showing the monthly GOSI deadline.

### Related topics

- **Topic 13 — The 24 Roles** — for the role catalogue used when creating user accounts during onboarding.
- **Topic 16 — Accounting & Finance** — for payroll posting to the 5300 series and EoS Gratuity Provision on the balance sheet.
- **Topic 14 — User Workflows & Scenarios** — for the HR-* scenario series.
- **Topic 9 — Saudi Localization & Compliance** — for Iqama, GOSI, ZATCA, and Saudi labour-law context.

### Audiences

- HR Managers running daily operations and the seeded demo.
- Implementation consultants configuring Saudi labour-law defaults.
- Compliance Officers verifying Iqama and GOSI workflows.
- Finance Managers reviewing payroll posting, end-of-service calculations, and gratuity provisioning.
- Department Managers approving leave requests for direct reports.
