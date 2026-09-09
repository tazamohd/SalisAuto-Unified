# Platform and Tenant Maintenance Checklist

| | |
|---|---|
| **Audience** | Garage administrators (ADMIN), platform operators (PLATFORM_ADMIN), DevOps on-call |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_kb_administration_guide.md](01_kb_administration_guide.md) · [../User Documentation/02_user_guide_back_office.md](../User%20Documentation/02_user_guide_back_office.md) · `PROJECT/2/SALIS_AUTO_EXECUTION_PLAN.md` |

## Summary

A recurring checklist for keeping a SALIS AUTO deployment healthy: the daily, weekly, monthly, quarterly, and annual tasks an administrator performs from the Platform Administration console and the garage-level System & Settings pages. Each task names the screen, the role that does it, and what "done" looks like. Use it as the standing agenda for the operations review.

## 1. Where maintenance happens

| Surface | Route | Role | Scope |
|---|---|---|---|
| Platform Administration console | `/platform-admin` (tabs: Overview, Garages, Billing, Suppliers, E-Commerce, Help & Support, Roles & RBAC, System Health) | PLATFORM_ADMIN | Every tenant |
| Roles & Permissions | `/role-management` | ADMIN | One garage |
| Security & 2FA | `/security` | ADMIN | One garage |
| Subscriptions | `/subscriptions` | ADMIN | One garage |
| Data Backup | `/data-backup` | ADMIN | One garage |
| Data Import/Export | `/data-import-export` | ADMIN | One garage |
| Integrations | `/integrations` | ADMIN | One garage |
| Notification Center | System & Settings group | All roles | Personal |

Every write action on the platform console is recorded in the audit trail (the server applies an audit-log guard to garage, store, supplier, and ticket changes).

## 2. Daily

| # | Task | Screen | Done when |
|---|---|---|---|
| D1 | Read the platform Overview: total garages, suppliers, stores, users, monthly revenue, open tickets, uptime | Platform Admin → Overview | No unexplained drop in any KPI card |
| D2 | Check System Health subsystems: API server, database, WebSocket, file storage, Email, SMS, AI Services, ZATCA E-Invoice API | Platform Admin → System Health | All subsystems green; any amber has a ticket |
| D3 | Triage new support tickets; tag product area and severity | Platform Admin → Help & Support | No untagged ticket older than the first-response SLA |
| D4 | Review the ZATCA reconciliation report (cleared vs queued vs failed invoices) | Saudi Compliance Dashboard | Failed submissions have an owner |
| D5 | Scan blocked login attempts in the Recent Activity feed | Platform Admin → Overview | Repeated failures on one account are followed up |

## 3. Weekly

| # | Task | Screen | Done when |
|---|---|---|---|
| W1 | Review Low Stock and Out of Stock counts per garage (for managed tenants) | Inventory & Supply Chain → Overview | Reorders raised or acknowledged |
| W2 | Triage ZATCA certificate expiry alerts | System Health / compliance alerts | Any cert inside 30 days has a renewal task |
| W3 | Review SLA at-risk tickets (alarm at 75% of the SLA window) | Help & Support | None breached without an apology and credit |
| W4 | Confirm backups ran and the latest backup is restorable | Data Backup | Backup listed with a timestamp inside 7 days |
| W5 | Read the weekly SLA report before the all-hands | Reporting | Report circulated |

## 4. Monthly

| # | Task | Screen | Done when |
|---|---|---|---|
| M1 | Review each tenant's plan and billing status; force a plan change only with a ticket reference | Platform Admin → Billing | Billing matches contracts |
| M2 | Suspend tenants in non-payment or policy breach (reversible; prefer suspend over delete) | Platform Admin → Garages | Status toggled and reason logged |
| M3 | Run the VAT summary for the closed month and confirm invoices were ZATCA-validated before filing | Saudi compliance area → VAT summary | VAT returns are due by the end of the month following the tax period |
| M4 | Clearance success-rate review | Compliance dashboard | Rate reviewed with Tech Lead |
| M5 | Per-agent support quality review (5 random tickets each) | Help & Support | Notes filed |
| M6 | Review the top-20 knowledge-base articles against the live screens | Knowledge Base | Stale steps fixed |
| M7 | Saudization (Nitaqat) tier tracking for the company | HR | Tier recorded |
| M8 | GOSI contributions submitted by the 10th | Payroll | Confirmation on file |

## 5. Quarterly

| # | Task | Done when |
|---|---|---|
| Q1 | Access review: every user, every role, every API key; remove leavers | Signed-off list |
| Q2 | Backup restore drill on a non-production copy | Restore time recorded |
| Q3 | Phishing simulation and security awareness refresh | Results shared |
| Q4 | Sub-processor list and vendor PDPL audit | Register updated |
| Q5 | VAT return filed (January, April, July, October cycles) | Filing receipt on file |
| Q6 | Knowledge-base freshness audit and escalation-pattern review | Audit notes filed |
| Q7 | Rotate integration credentials where the provider supports it; update the environment variable by name only (`TWILIO_AUTH_TOKEN`, `STRIPE_SECRET_KEY`, `OPENAI_API_KEY`) | Rotation logged |

## 6. Annual

| Month | Task |
|---|---|
| January | Schedule the annual penetration test; review D&O insurance |
| February | Annual Zakat filing with the external advisor; regulator compliance statement |
| May | Annual policy review pass; trademark renewal check |
| June | Security training refresh |
| September | Full Nitaqat status review |
| November | Contract review pass for top customers and vendors |
| Any time | Full ticket taxonomy refresh; ZATCA compliance attestation by external advisor |

## 7. Onboarding a new garage (platform operator)

1. Platform Admin → Garages → **New Garage**. Enter garage name, owner name, email, phone, VAT/TRN number (expected for ZATCA invoicing), address, city, country, plan, and max branches (1 to 500).
2. Create the first ADMIN user for the tenant and hand over credentials through a secure channel, never by chat.
3. Have the tenant ADMIN set garage settings, tax settings (VAT 15%, TRN), and enable 2FA on `/security`.
4. Add users and roles on `/role-management`; scope technicians to the right garage so assignment lists populate.
5. Configure integrations on `/integrations` (SMS, WhatsApp, email, payment gateway). Nothing sends until each integration is configured and tested.
6. Confirm live ZATCA credentials are set by an administrator before the tenant relies on clearance results; until then, submission returns a development stub.
7. Book the first backup and confirm the tenant sees the Dashboard with real data.

## 8. Incident quick reference

| Symptom | First action |
|---|---|
| Login broken for a tenant | Sev-1: page on-call, check API server and database subsystems, notify tenant within 15 minutes if Pro tier or above |
| ZATCA submissions failing | Sev-1: check certificate validity and the ZATCA E-Invoice API subsystem; queue-and-retry keeps invoices safe; run the ZATCA failure runbook |
| Notifications not arriving | Confirm the channel toggle is on and the provider integration is configured and verified |
| Newly upgraded plan not showing menus | Ask the user to refresh the page |
| Menu item missing for a user | Check role, then plan gating |

## Open items

- Plan names differ between sources: the user manual shows STARTER / PRO / ENTERPRISE while commercial documents use Basic / Standard / Premium plus Enterprise. Confirm the canonical labels for the console.
- Backup retention period and storage location `[to confirm]`.
- Whether credential rotation is automated or manual per integration `[to confirm]`.
