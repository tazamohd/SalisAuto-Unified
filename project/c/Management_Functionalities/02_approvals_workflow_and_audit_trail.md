# Approvals Workflow and Audit Trail

| | |
|---|---|
| **Audience** | Garage admins, managers, finance managers, HR managers, platform administrators, internal auditors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_management_dashboard_and_kpis.md`, `04_hr_and_payroll_management.md`, `../Admin & Maintenance/`, `../../b/09_Security & Compliance/` |

## Summary

SALIS AUTO does not have a single generic "approvals inbox". Instead, approval gates are built into the modules where money, people, or tenant status change hands: leave requests, supplier bills, budgets, e-commerce stores, subscription plan changes, and role permissions. This document lists every gate, who may approve, and how each decision is recorded in the audit trail, so that a manager knows where to look and an auditor knows what evidence exists.

## Approval gates at a glance

| Gate | Module and screen | Who can approve | Record created |
|---|---|---|---|
| Leave request | HR Management → Leave tab | Manager or above | Leave request status, calendar and schedule auto-update |
| Supplier bill for payment | Accounting → Accounts Payable | Manager sign-off after 3-way match | Bill status, journal entry on payment |
| Budget | Accounting → Budget Management | Finance Manager | Budget status (Create → Approve → Monitor) |
| Performance review | HR Management → Performance tab (Beta) | Manager creates and completes review | Review record |
| E-commerce store activation | Platform Administration → E-Commerce | `PLATFORM_ADMIN` | Store status pending → active, audited |
| Garage suspend or reactivate | Platform Administration → Garages | `PLATFORM_ADMIN` | Garage status, audited |
| Forced plan change | Platform Administration → Billing → Override | `PLATFORM_ADMIN` | Subscription plan, audited |
| Own plan change, cancel, resume | `/subscriptions` | Garage `ADMIN` | Subscription status and pending cancel date |
| Role permission change | `/role-management` | Garage `ADMIN` | Role permission set |
| Per-user permission override | Security permissions overrides | Garage `ADMIN` | Override record |
| Support ticket response and status | Platform Administration → Help & Support | `PLATFORM_ADMIN` | Ticket status and admin response, audited |
| GDPR / data request | Security → GDPR | Garage `ADMIN` | Request status |

## Finance approvals

### Accounts payable: 3-way matching

The accounting brief describes the AP pipeline as: receive vendor invoice → match to purchase order using 3-way matching (purchase order, goods receipt, vendor invoice) → manager approves payment → schedule in the due-date queue → execute payment as a recorded bank transfer. In screen terms:

1. Accounts Payable → New Bill → select supplier → link to the PO (auto-matching) → enter line items and amounts → set due date → Save.
2. A manager opens the bill and approves it for payment. A bill with a quantity or price mismatch against the PO or goods receipt should be sent back to the purchase agent rather than approved.
3. Accounts Payable → Due Payments → select approved bills → choose bank account → record transfer or issue cheque. The bill is marked paid and a journal entry is posted automatically.

### Budgets

Budget Management supports four budget types (Operating, Capital, Cash, Department). The flow is Create Budget (revenue and cost centres) → Approve (Finance Manager) → Monitor against actuals. Keep budget approval with one named role per tenant so variance reports have a single owner.

### Invoices and ZATCA

Customer invoices auto-generate when a job card reaches Completed. The accountant reviews labour and parts lines, verifies the 15% VAT, sends to the customer, and submits to ZATCA. Submission to ZATCA is the point of no return; any correction after that is a credit note, not an edit. Treat the "Submit to ZATCA" action as an approval that the accountant owns.

## HR approvals

- Adding an employee and approving or rejecting a leave request both require a manager or above.
- Leave workflow: employee submits → HR is notified (email and in-app) → HR checks leave balance and department coverage → approve or reject with a reason → employee is notified → calendar and technician schedule update automatically.
- Leave types offered in the request dialog: Annual, Sick, Emergency, Unpaid, Hajj. Saudi statutory entitlements also cover maternity, paternity, bereavement, and marriage leave; see `04_hr_and_payroll_management.md`.
- Payroll summaries and payslips are role-restricted. Running payroll should be a two-person step in practice: HR prepares, finance or the owner confirms.

Note that in the current build the Attendance, Leave, Payroll, Performance, Recruitment, Benefits, and Self-Service tabs show a Beta banner and illustrative data. The approval endpoints exist, but a tenant should confirm the tab is live before relying on it for statutory records.

## Platform-level approvals

The Platform Administration console (`/platform-admin`) is visible only to `PLATFORM_ADMIN`. Every write action there passes through an audit-log guard: creating a garage, changing garage status, adding a supplier, creating or approving a store, and responding to a support ticket.

- Suspend rather than delete. Suspension is reversible and is the correct lever for non-payment or policy breach.
- Plan override bypasses checkout. Downgrading mid-cycle needs a separate refund or proration decision; the console does not do refunds.
- Store approval: a pending store shows a green Approve button. Confirm commission rate (0 to 50%) and currency before approving.
- Support ticket priority: work HIGH first; billing and suspension appeals usually sit there.

## The audit trail

### What is recorded

| Layer | Evidence | Where to see it |
|---|---|---|
| Platform admin writes | Garage, store, supplier, ticket changes | Security → Audit Logs (platform scope) |
| Security events | 2FA setup and disable, blocked login attempts, permission overrides | Security → Audit Logs |
| Financial postings | Journal entries on payment receipt and bill payment | Accounting → Journal Entries |
| Service history | Blockchain-style SHA-256 chained service records per vehicle | Vehicle history |
| Invoices | 5-year archival for ZATCA | Invoices archive |
| Report generation | Who ran which report, when, with which parameters | `reportHistory` |
| Backups | Backup created and restore actions | Security → Backup & Restore |

The Security page (`/security`) is the garage admin's audit surface. It has tabs for 2FA, Audit Logs, Backup & Restore, GDPR, and Consents. Audit logs are filterable.

### Reviewing the audit trail (monthly checklist)

1. Open Security → Audit Logs and filter to the month.
2. Look for role or permission changes; each should match a ticket or a manager request.
3. Look for 2FA disable events on admin accounts and confirm they were intentional.
4. Cross-check plan overrides and garage suspensions against finance records (platform admins).
5. Confirm at least one successful backup exists for the month.
6. Export or note findings for the compliance file. NCA-ECC and PDPL reviews expect this evidence.

## Two-factor authentication policy for approvers

The onboarding checklist in the manual requires 2FA for the garage `ADMIN`. Extend the same rule to every account that can approve money or people:

1. Security → 2FA → Setup 2FA.
2. Scan the QR code with an authenticator app.
3. Save the backup codes in the company password manager, not in email.
4. Enter the 6-digit code and click Verify & Enable. The card shows "2FA is Active".

Disabling 2FA is itself an audited event. Re-enable within the same working day if it had to be turned off for a device change.

## Segregation-of-duties matrix

| Action | Prepares | Approves | Must not be the same person |
|---|---|---|---|
| Supplier bill | Purchase agent or accountant | Manager | Yes |
| Payroll run | HR manager | Owner or finance manager | Yes |
| Budget | Department manager | Finance manager | Yes |
| Role permission change | Any manager requests | Garage admin | Recommended |
| Plan override | Support | Platform admin | Yes |
| ZATCA submission | Service advisor closes job | Accountant submits | Recommended |

## Open items

- Confirm whether the Beta HR tabs (Leave, Payroll, Performance) are live for this tenant before using them as the statutory approval record.
- Confirm the retention period for Security → Audit Logs `[to confirm]`; invoice archival is fixed at 5 years.
- Confirm whether budget approval is enforced by role in the current build or is a process convention `[to confirm]`.
