# HR, Payroll, and Technician Management

| | |
|---|---|
| **Audience** | HR managers, general managers, finance managers, service managers, lead technicians |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_multi_branch_fleet_and_franchise.md`, `../2. Core Functionalities/04_invoicing_payments_and_accounting.md`, `../6. Sustainability/01_esg_and_vision_2030_alignment.md`, `../7. Security and Data Privacy/01_security_architecture_and_rbac.md` |

## Summary

People are the largest cost and the scarcest resource in a garage. This document explains how SALIS AUTO manages the staff lifecycle from onboarding to offboarding, how Saudi labour law is built into leave, Iqama tracking, GOSI, and end-of-service gratuity, how payroll runs, and how technicians specifically are profiled, measured, rewarded, and trained.

## The HR surface

HR Management at `/hr-management` is a tabbed screen: Employees, Attendance, Leave, Payroll, Performance, Training, Recruitment, Benefits, Organization, and Self-Service. The user manual notes that in the current build the Employees and Organization tabs are live, while the others carry a Beta banner and show illustrative data until connected. The HR dashboard described in the briefs surfaces five panels: Headcount Summary, Pending Actions, This Month at a Glance, Compliance Alerts, and Training Progress.

| Screen | Route | Purpose |
|---|---|---|
| HR Management | `/hr-management` | Tabbed HR home |
| Staff Directory | `/staff-directory` | Live roster with per-employee records |
| Leave Requests | `/leave-requests` | Submission and approval workflow |
| Payroll | `/payroll-management`, `/timeclock-payroll` | Monthly payroll and payslips |
| Technician Management | `/technician-management` | Technician profiles and skills |
| Technician Performance and Leaderboards | `/technician-performance`, `/technician-leaderboards` | Productivity, points, badges |
| Training LMS | `/training-lms` | Modules, certifications, attempts |
| Knowledge Base | `/knowledge-base` | Reference articles by category |

## Employee records and onboarding

A per-employee record holds personal information, emergency contact, bank details for payroll, employment details (role, department, branch, start date), contract type (full-time, part-time, contractor), salary and benefits, leave balance, and performance rating. Adding an employee requires first name, last name, email, phone, department, position, hire date, and base salary in SAR, and is limited to manager roles and above.

Onboarding follows a fixed sequence.

1. Create the record in Staff Directory with personal, contact, bank, and employment details.
2. Upload documents: ID copy (Iqama for expatriates), employment contract, academic certificates.
3. Assign access credentials; a user account is created and a role attached at the right branch.
4. Enrol in mandatory training; courses queue in the LMS.

## Saudi labour law in the product

| Requirement | How the platform handles it |
|---|---|
| Statutory leave | Annual, sick, Hajj, maternity, paternity, bereavement, and marriage leave with statutory defaults that can be overridden by company policy in HR Settings |
| Iqama renewal | Expiry tracked per expatriate employee with an automatic alert 60 days before the deadline on the HR dashboard |
| GOSI | Contributions reflected automatically on monthly payslips |
| End-of-service gratuity | Calculated on offboarding per Saudi labour law as part of the final settlement |
| Contract expiry and missing documents | Flagged in the Compliance Alerts panel |
| Nitaqat and Saudization | Headcount by nationality supports the Saudization reporting described in Chapter 6 |

The leave workflow is: employee submits, HR is notified by email and in-app, HR checks balance and department coverage, HR approves or rejects with a reason, the employee is notified, and the calendar and shift schedule update automatically. Unpaid leave feeds payroll deductions.

## Payroll

Monthly payroll is generated from time-clock entries with leave deductions and bonuses layered on. The Payroll view shows Monthly Payroll in SAR, Active on Payroll, Pending Payments, and Next Payday above a summary panel. Running payroll produces payslips, posts journal entries to the 5000-series payroll expense accounts in the accounting module, and creates summaries for finance and compliance. Technicians see their own pay summary (base, commission, overtime, deductions) in the mobile portal. Where a garage keeps an external payroll system, the summary panel reads live data once that system is connected; until then it displays a placeholder.

## Offboarding

1. Set the employee status to Leaving.
2. Compute the final settlement: remaining leave converted to pay, end-of-service gratuity, and notice-period deductions.
3. Collect company assets such as access card, uniform, and tools.
4. Deactivate the user account. This is a security step and should not be skipped.
5. Issue the experience certificate.

## Technician management

Technicians are employees with extra structure because their output is the garage's revenue. Technician Management at `/technician-management` holds skills, certifications, hourly rate, and garage assignment; the technician list is scoped by garage, so choose the garage first. These profiles feed Smart Assignment (Chapter 2), which scores skill match, workload, historical performance, and availability.

| Measure | Where it appears |
|---|---|
| Jobs completed, average completion time, revenue generated, efficiency rating | Reports, Technicians tab |
| Hourly productivity buckets | Productivity view, management only |
| Utilisation and capacity by hour | Business Heat Maps |
| Points, badges, leaderboard rank | Technician Leaderboards and the technician portal |

Gamification awards points for completed jobs and quality outcomes, with badge tiers of bronze, silver, gold, and platinum and skill-progress tracking. It is a motivation tool, and managers should pair it with the QC pass rate so speed is not rewarded over quality.

## Training and knowledge

The Training LMS holds training modules, certifications, and certification attempts. HR or lead technicians create modules, define certifications, and record attempts and results. Technicians enrol and see progress and certificates in their portal. The Knowledge Base at `/knowledge-base` holds reference articles by category for procedures, torque specifications, and shop rules. In the EV vertical playbook, certification records gate high-voltage work so uncertified technicians cannot be assigned to it (Chapter 6).

## Data protection for staff records

Employee records contain sensitive personal data, including bank details and identity documents. Access is restricted by role, with HR Manager at garage scope and payroll endpoints role-restricted. The security brief flags the HR module for explicit tenant-isolation enforcement in production, so administrators should confirm that garage scoping is active before onboarding real staff. Retention follows the policy in Chapter 7.

## Open items

- Release date for the Beta HR tabs (Attendance, Leave, Payroll, Performance, Training, Recruitment, Benefits, Self-Service) to become live `[to confirm]`.
- Whether Mudad or Qiwa integration for wage protection filing is planned `[to confirm]`.
