# Administration and Configuration Mastery

| | |
|---|---|
| **Audience** | Platform administrators, multi-branch administrators, partner consultants |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_power_user_techniques.md`, `04_certification_assessment.md`, `../06_Operations/`, `../../c/Admin & Maintenance/` |

## Summary

Administration is where a good deployment is made or lost. This document covers the configuration surface an administrator owns, the order to work in, and the changes that are easy to make and expensive to undo.

## Order of configuration

A new tenant is configured in this order, because each step depends on the one before:

1. **Tenant identity.** Garage name, tax registration number, address, contact details, working hours including Ramadan and Eid variants, currency, and locale.
2. **Structure.** Branches and departments. Get this right early; moving records between branches later is harder than creating the structure correctly now.
3. **Users and roles.** Invite users with the role assigned at issue. Do not create everyone as an administrator and demote later.
4. **Service catalogue.** Service templates with labour lines, expected durations, and standard parts.
5. **Parts and stock.** Item master, reorder points, suppliers, opening stock count.
6. **Finance.** Chart of accounts, tax settings, invoice numbering, payment methods.
7. **Compliance.** Tax registration number, e-invoicing credentials by environment variable name, clearance environment.
8. **Integrations.** Payments, messaging, email, calendar, AI provider.
9. **Branding.** For white-label tenants, logo, colours, typography, favicon, custom domain, invoice presentation.
10. **Automation.** Notification rules, reminders, reorder triggers, escalations.

## Roles and permissions

The platform ships 24 professional roles. The administrator's job is not to invent new ones but to assign the right existing role and understand what each grants.

| Principle | Why |
|---|---|
| Least privilege by default | A user who cannot delete an invoice cannot delete one by accident |
| Role at invitation, not after | Prevents the window where someone holds more access than they need |
| Financial destruction restricted | Invoice deletion sits with administrator and manager; everyone else cancels |
| Review on change of duty | People change jobs inside a garage more often than the system notices |
| Audit before assuming | The audit log answers who changed what, which ends most disputes |

## Integration configuration

Every integration is configured by environment variable name, never by pasting a secret into the interface where it can be read back. The administrator's responsibilities are to confirm which environment a credential belongs to, to test in the sandbox path before switching to production, and to know the failure mode of each integration.

| Integration | Failure mode to plan for |
|---|---|
| E-invoicing clearance | Submission rejected; the invoice must be corrected and resubmitted, not deleted |
| Payments | Authorisation failure or a settled payment not reflected; reconcile rather than re-charge |
| Messaging | Delivery failure to a wrong or unreachable number; fall back to a call |
| AI provider | Provider unavailable; the abstraction should fall back rather than block the workflow |

## White-label and multi-tenancy

For franchise and white-label tenants the administrator controls brand assets, the custom domain through a CNAME record, invoice presentation, and which modules are exposed. The rule that keeps this manageable is that tenant branding dominates customer-facing surfaces while platform attribution stays minimal and consistent.

## Backup, restore, and maintenance

The administrator must be able to state, without looking it up, what is backed up, how often, where it is stored, and how long a restore takes. Maintenance mode exists for planned work; announced maintenance is excluded from uptime calculation, unannounced downtime is not. Practise a restore before needing one.

## Audit and evidence

The audit log is the tenant's evidence base for disputes, for internal control, and for external audit. Administrators should know how to filter it by user, by record, and by period, and should resist any request to alter or purge it. Invoices are retained for five years; service history is hash-chained so tampering is detectable.

## The expensive mistakes

| Mistake | Consequence |
|---|---|
| Creating branches after records exist | Reassignment is manual and error-prone |
| Granting administrator broadly | Accidental deletions and audit findings |
| Configuring production e-invoicing credentials before testing in sandbox | Rejected or, worse, wrongly cleared invoices |
| Deleting rather than cancelling financial records | Loss of line items and payments, and an audit gap |
| Changing a service template mid-job | Existing job cards diverge from the template silently |
| Turning on every notification | Users mute everything, including the ones that mattered |

## Open items

- Confirm the documented backup frequency and tested restore time for each hosting option. `[to confirm]`
- Confirm whether custom roles can be defined in the current build or whether the 24 shipped roles are fixed. `[to confirm]`
