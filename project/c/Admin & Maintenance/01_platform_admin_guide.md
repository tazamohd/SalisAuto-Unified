# Platform Admin Guide

| | |
|---|---|
| **Audience** | PLATFORM_ADMIN operators running the multi-tenant platform; garage ADMIN users for the tenant-scoped sections |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_system_settings_reference.md](02_system_settings_reference.md) · [03_maintenance_and_backup_procedures.md](03_maintenance_and_backup_procedures.md) · [../Management_Functionalities/03_multi_branch_management.md](../Management_Functionalities/03_multi_branch_management.md) |

## Summary
This guide is the task-oriented reference for the Platform Administration console and the two garage-scoped admin screens (Roles & Permissions, Security). It condenses chapter 13 of the user manual and the admin training track. Every write action on the console is recorded in the audit trail; treat suspension as the reversible lever and deletion as the exception.

## Who does what

| Surface | Role | Path |
|---|---|---|
| Platform Administration console | PLATFORM_ADMIN only; spans every tenant | `/platform-admin` (optional tab segment, for example `/platform-admin/garages`) |
| Role Management | Garage ADMIN within their own garage | `/role-management` |
| Security and 2FA | Garage ADMIN within their own garage | `/security` |
| Subscription (garage self-service) | Garage ADMIN and MANAGER | `/subscriptions` |

## The console tabs

| Tab | Purpose |
|---|---|
| Overview | Platform KPIs (total and active garages, suppliers, e-commerce stores, platform users), monthly revenue with month-over-month growth, open and high-priority tickets, uptime, six-month revenue chart, plan-distribution pie, recent activity feed |
| Garages | Create, search, filter, suspend and reactivate tenants |
| Billing | Every garage's subscription; force a plan change |
| Suppliers | Register and manage platform suppliers |
| E-Commerce | Approve and manage online stores |
| Help & Support | Triage and respond to support tickets |
| Roles & RBAC | Read-only view of the platform-wide role catalogue |
| System Health | Live infrastructure and service-status metrics |

The Overview is aggregated from the platform statistics endpoint and the subscription list; use the header Refresh button to re-pull. Some console tables ship with representative sample data until wired to live endpoints; the Billing tab and the garage Subscription page use live data.

## Create a garage tenant

1. Open the Garages tab and click New Garage.
2. Complete the Register New Garage dialog: garage name, owner name, email and phone (all required); VAT/TRN number (optional but expected for ZATCA-compliant invoicing); address, city, country; subscription plan (STARTER, PRO or ENTERPRISE); maximum branches (1 to 500).
3. Click Create Garage. The account is active immediately and a confirmation toast appears.

Search matches name, owner or city; the plan dropdown filters by tier.

## Suspend or reactivate a garage

Each row carries View, Edit and a status toggle. An active garage shows a suspend icon; a suspended garage shows a reactivate icon. Suspended tenants lose access until reactivated. Suspension is the right lever for non-payment or policy breaches because it is reversible.

## Billing and subscriptions

- The Billing tab lists every garage's subscription with plan, status (active, trialing, past_due, canceled, unpaid), renewal date, any scheduled cancel date, the payment-provider reference (or `dev mode` when the provider is not wired) and an Override control.
- Force a plan change by clicking the target tier in the Override column. It applies immediately and bypasses checkout, so pair a mid-cycle downgrade with a refund or proration decision; the console does not handle refunds.
- A garage ADMIN manages their own plan from the Subscription page: change plan, cancel (schedules a downgrade to STARTER at period end), resume (clears a pending cancellation).

## Suppliers, e-commerce and support

- Suppliers tab: register platform suppliers that garages can buy through.
- E-Commerce tab: approve and manage online stores.
- Help & Support tab: triage tickets, respond, and change status; ticket changes are audited.

## System Health

The System Health tab shows an operational banner with last-checked time; metric cards for API latency, database connections, CPU, memory, disk, cache hit rate, active WebSockets and uptime; and a per-service status list covering the API server, PostgreSQL, WebSocket server, file storage, email, SMS, AI services and the ZATCA e-invoice API. Amber indicators flag a metric outside its healthy band (for example CPU at or above 80% or uptime under 99%). Investigate any non-green service before it affects tenants.

## Garage-scoped administration

**Roles & Permissions.** Review the default roles, adjust permissions to the garage's structure, and create custom roles where needed. The six in-app badges are PLATFORM_ADMIN, ADMIN, MANAGER, ADVISOR, TECHNICIAN and ACCOUNTANT; additional codes exist for wider staffing (PURCHASE_AGENT, HR_MANAGER, CUSTOMER). Menu visibility depends on both role and plan.

**Security and 2FA.** Run the 2FA set-up flow (set up, verify, enable), store the backup codes securely, and enforce 2FA for every ADMIN account. Removing 2FA is a separate, audited action.

## Onboarding a new garage: checklist

- [ ] Collect legal garage name, owner name, email, phone, address, city, country and VAT/TRN
- [ ] Choose the plan and set maximum branches to match the footprint
- [ ] Create the garage from the Garages tab and confirm the row shows active
- [ ] Verify the garage appears at the chosen tier in Billing; override only if the plan was wrong at creation
- [ ] Hand off admin credentials so the owner signs in as garage ADMIN
- [ ] Garage ADMIN reviews roles, creates custom roles if needed, invites staff and assigns roles
- [ ] Enforce 2FA for the ADMIN and store backup codes
- [ ] Link platform suppliers if the garage will buy through them
- [ ] Record the onboarding as a ticket or activity note so the audit trail is complete

## Quick reference of console operations

| Task | Where |
|---|---|
| Platform statistics | Overview |
| Create garage | Garages → New Garage |
| Suspend or reactivate | Garages → status icon |
| Add supplier | Suppliers → Add Supplier |
| Approve store | E-Commerce |
| Respond to tickets | Help & Support |
| Service health | System Health |
| All subscriptions and plan override | Billing |
| Garage self-service plan | `/subscriptions` |
| Roles and permissions | `/role-management` |
| 2FA | `/security` |

## Security notes for operators

- The API catalogue flags several modular endpoints, including audit-log reads and the technician mobile routes, as registered without an authentication guard. Treat this as an open security finding and confirm remediation before exposing a new environment.
- Never share platform-admin credentials; each operator has a named account with 2FA.
- Platform-admin actions on garages, stores, suppliers and tickets are audit-logged; review the log after any bulk operation.

## Open items
- Confirm which console tabs are live versus sample data in the current deployment.
- Confirm the remediation status of the unauthenticated endpoints flagged in the API catalogue.
