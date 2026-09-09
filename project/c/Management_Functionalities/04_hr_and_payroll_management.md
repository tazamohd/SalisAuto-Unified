# HR and Payroll Management

| | |
|---|---|
| **Audience** | HR managers, garage admins, branch managers, accountants posting payroll, implementation consultants setting Saudi labour-law defaults |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_approvals_workflow_and_audit_trail.md`, `03_multi_branch_management.md`, `../Training & Development/`, `../../b/11_Training & Development/` |

## Summary

This document covers the people side of SALIS AUTO: technician accounts and profiles, the HR Management module, Saudi labour-law leave and compliance tracking, the payroll run, performance and gamification, and the Training LMS. It distinguishes the screens that are live today from the tabs that ship with a Beta banner, so that HR managers keep statutory records in the right place. Roles: `ADMIN` has full access; `MANAGER` adds employees, approves leave, and creates reviews; `HR_MANAGER` owns the module day to day.

## Two kinds of people records

| Record | Screen | Purpose |
|---|---|---|
| Technician account | `/technician-management` | Login account plus professional profile: level, speciality, hourly rate, max concurrent jobs, qualifications, certifications, skills |
| Employee record | `/hr-management` → Employees, and `/staff-directory` | HR record: name, employee number, department, position, status, hire date, base salary (SAR), emergency contact, bank details, contract type, leave balance, performance rating |

A technician usually has both: the account so they can be assigned jobs, and the employee record so they can be paid and given leave.

### Add a technician

1. Technicians → Add Technician.
2. Fill Full Name, Email (required), Phone (optional), Garage (required).
3. Create Technician. The login is created; professional details are added by editing the profile.

### Edit a technician profile

Set Level (Junior, Intermediate, Senior, Master), Years of Experience, Speciality, Hourly Rate, Max Concurrent Jobs (default 3, caps how many jobs are assigned at once), and free-text Qualifications, Certifications, and Skills. Save Changes. Deleting a technician is permanent and confirmed by a warning dialog.

### Add an employee

1. HR Management → Employees → Add Employee (manager or above).
2. Fill First Name, Last Name, Email, Phone, Department, Position, Hire Date, Base Salary (SAR).
3. Add Employee. The row shows a status badge: active, on leave, or suspended.

The Employees tab shows summary cards (Total, Active, On Leave, New This Month) and supports search by name or email and a department filter.

## HR Management tabs: live versus Beta

| Tab | Status | What it holds |
|---|---|---|
| Employees | Live | Directory, add and edit employees |
| Organization | Live | Departments (name, code, manager, headcount, budget) and positions |
| Attendance | Beta | Today's Present, Absent, Late, On Leave; Clock In, Clock Out, Start Break, End Break; attendance records |
| Leave | Beta | Balances, requests table, Request Leave dialog, approve and reject icons |
| Payroll | Beta | Monthly payroll (SAR), active on payroll, pending payments, next payday |
| Performance | Beta | Average performance, goals, top performers, pending reviews, Create Review |
| Training | Beta | Links to the Training LMS |
| Recruitment | Beta | Job postings, candidate pipeline (applied, screening, interview, offer) |
| Benefits | Beta | Medical, housing, transport plans and enrolment |
| Self-Service | Beta | Salary certificates, experience letters, info updates |

Beta tabs show a banner stating the data is illustrative and not yet saved to the account. Until a tenant confirms a tab is live, keep statutory records (leave balances, GOSI, Iqama dates) in the agreed external register as well.

## Onboarding and offboarding

### Onboarding flow

1. Staff Directory → Add Employee: personal info, emergency contact, bank details for payroll, start date, job title, department, salary (monthly or hourly).
2. Upload documents: ID copy or Iqama for expatriates, employment contract, academic certificates.
3. Assign access: the user account is created and a role assigned in Role Management.
4. Enrol in mandatory training: courses are queued in the Training LMS.
5. If the person is a technician, create the technician account and profile as above.

### Offboarding flow

1. Set employee status to Leaving.
2. Compute the final settlement: remaining leave converted to pay, end-of-service gratuity per Saudi labour law, notice-period deductions.
3. Collect company assets: access card, uniform, tools.
4. Deactivate the user account (security step, audited).
5. Issue the experience certificate.

## Saudi labour-law compliance

| Item | How SALIS AUTO supports it |
|---|---|
| Statutory leave types | Annual, sick, Hajj, maternity, paternity, bereavement, marriage; the request dialog offers Annual, Sick, Emergency, Unpaid, Hajj |
| Iqama renewal | Tracked per expatriate employee with automatic alerts 60 days before expiry |
| GOSI contributions | Reflected in monthly payslips |
| End-of-service gratuity | Auto-calculated on offboarding |
| Contract types | Full-time, part-time, contractor |
| Nitaqat / Saudization | Headcount by nationality supports Nitaqat band monitoring; see the Saudization plan in `../../b/09_Security & Compliance/` `[to confirm]` |
| Compliance alerts | HR dashboard flags expiring contracts, missing documentation, and Iqama expiry |

### Leave workflow

1. Employee submits (Leave tab → Request Leave: type, start date, end date, reason).
2. HR is notified by email and in-app.
3. HR checks the leave balance and department coverage.
4. Manager or above approves (green check) or rejects (red X) with a reason.
5. Employee is notified; calendar and technician schedule update automatically.

## Payroll

Payroll appears at `/payroll-management`, `/timeclock-payroll`, and as the Payroll tab in HR Management.

1. Review the summary: Monthly Payroll (SAR), Active on Payroll, Pending Payments, Next Payday.
2. Click Run Payroll for the pay period. Payroll is monthly and is tied to time-clock entries, leave deductions, and bonuses.
3. View individual payslips per employee. Technicians see their own pay summary (base, commission, overtime, deductions) in the mobile portal.
4. Post payroll to accounting under the 5000-series Payroll expense account, and reconcile GOSI.

In the current build the Payroll Summary panel reads "Connect to your payroll system for live data" until the payroll integration is configured. Confirm the integration status before the first live run.

### Payroll month-end checklist

- Time-clock entries reviewed and exceptions resolved.
- Approved leave deducted; unpaid leave reflected.
- Overtime and commission approved by the branch manager.
- GOSI contributions computed and included on payslips.
- Payroll approved by a second person (see the segregation-of-duties matrix in `02_approvals_workflow_and_audit_trail.md`).
- Payslips issued; journal entry posted.

## Performance and gamification

- Productivity: management users can view hourly productivity buckets and per-technician stats.
- Leaderboard: a ranked list of technicians by points.
- Profile: a technician's points, badges, and recent point-earning events.
- Badges: the full catalogue of badge definitions, with tiers Bronze, Silver, Gold, Platinum visible to technicians in their portal alongside skill progress.
- Performance reviews: created from the Performance tab (Beta). Pair them with the career ladder described in `../Training & Development/03_employee_development_paths.md`.

Use the leaderboard for recognition, not for pay decisions on its own; utilisation and revenue per technician from Business Intelligence give the fuller picture.

## Training LMS

The LMS at `/training-lms` holds training modules, certifications, and certification attempts. HR or a training lead creates modules and certifications, records attempts, and updates results. Technicians enrol and track progress in their portal. Mandatory onboarding courses are queued here. The HR dashboard shows training completion rates. The Knowledge Base (`/knowledge-base`) holds reference articles by category, and Chat (`/chat`) is the internal messaging area.

## Where things live

| Task | Screen |
|---|---|
| Create technician login | Technicians → Add Technician |
| Set level, rate, skills, job cap | Technicians → Edit |
| Add employee record | HR Management → Employees → Add Employee |
| Approve or reject leave | HR Management → Leave (manager or above) |
| Run payroll, view payslips | Payroll Management or HR → Payroll |
| Leaderboards and badges | Performance & Gamification |
| Courses and certifications | Training LMS |

## Open items

- Confirm which Beta HR tabs are live for this tenant and the date each was switched on.
- Confirm the payroll integration in use and whether GOSI figures are computed in-app or imported `[to confirm]`.
- Confirm whether the Nitaqat band is calculated in-app or tracked externally `[to confirm]`.
- The demo seed ships 70 staff users across 24 roles in two demo garages; do not confuse seeded records with a live tenant's staff.
