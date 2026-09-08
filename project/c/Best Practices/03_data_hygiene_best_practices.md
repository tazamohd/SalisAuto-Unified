# Data Hygiene Best Practices

| | |
|---|---|
| **Audience** | Garage administrators and managers; customer-success staff onboarding tenants; platform operators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_workshop_operations_best_practices.md](01_workshop_operations_best_practices.md) · [02_platform_usage_best_practices.md](02_platform_usage_best_practices.md) · [../Archive Setup/02_archive_setup_procedure.md](../Archive%20Setup/02_archive_setup_procedure.md) |

## Summary
Clean data is what makes reports trustworthy, ZATCA submissions succeed and customer communication land. This document sets the practices for master data, transactional data, imports, backups, access and privacy on SALIS AUTO, drawn from the how-to articles, the FAQ, the system-settings chapter and the compliance briefs. It is written as rules a garage can adopt and a customer-success manager can audit.

## Master data rules

| Entity | Rule | Why |
|---|---|---|
| Customers | Search by name, email or phone before adding; one record per person or company; phone in `+966` format | No automatic duplicate merge exists; SMS enforces `+966` |
| Vehicles | Enter the 17-character VIN and decode it to fill make, model and year; register vehicles from the service centre, not by customers | Consistent make/model data feeds history, reminders and parts fit |
| Parts | One inventory record per part per garage with on-hand quantity and thresholds; set minimum levels before enabling auto-reorder | Thresholds drive low-stock alerts and reorder suggestions |
| Suppliers | Record lead time and price per part; keep on-time and quality scores current | Supplier comparison and PO decisions depend on them |
| Employees and technicians | Create the login first, then complete the profile (level, speciality, rate, certifications); record contract type and Iqama expiry for expatriates | HR compliance alerts fire 60 days before Iqama expiry; payroll uses the rate |
| Garage settings | Timezone Asia/Riyadh, currency SAR, VAT/TRN recorded, print defaults set | ZATCA invoices need the TRN; reports need the timezone |

## Transactional discipline

- Job cards: use the job-number convention consistently (the manual's example is `JC-2025-001`); set service type and priority; status changes only while the job is open, since Completed and Cancelled are final.
- Estimates: convert rather than re-type; keep approved estimates linked to their job card or invoice.
- Invoices: edit only in Draft; never delete to fix a mistake (deletion removes line items and payments and cannot be undone; only ADMIN and MANAGER can delete). Use the status workflow and credit notes instead.
- Payments: record the method accurately (cash, card, bank transfer, cheque); refunds are reviewed against the original payment before approval.
- Purchase orders: cancel, do not delete; receive against the PO so stock moves are traceable.
- Gate passes: issue only on Paid invoices; verification records who released the vehicle.

## ZATCA and VAT data quality

1. Validate the invoice before submission; the compliance dashboard lists missing seller name, VAT registration number, timestamp, totals or VAT amount.
2. Generate the QR code and submit for clearance; CLEARED or REPORTED means success.
3. Until live credentials (`ZATCA_CSID`, `ZATCA_API_URL`) are configured, submissions return a development stub. Confirm live credentials before relying on clearance for real filings.
4. Retain invoices for five years; the platform archives them.
5. VAT returns are due by the end of the month following the tax period; reconcile the VAT summary report before filing.

## Imports and bulk changes

- Download the template from Data Import/Export; fill it; preview; import; spot-check.
- Keep the original file until verification is complete.
- Coordinate large imports with the administrator because import is available to all roles and changes many records at once.
- Do one entity at a time in dependency order: customers, then vehicles, then parts, then suppliers.
- Run a backup before any bulk operation.

## Backups

| Layer | Owner | Practice |
|---|---|---|
| Tenant backup (Backup & Export) | Garage ADMIN or MANAGER | Create before big changes and on a regular schedule; download and store away from the shop computer; never email to personal accounts |
| Platform backup | Platform operators | Daily `pg_dump` archives with retention and optional off-site copy respecting KSA data residency; quarterly restore drill |

## Sample and preview data

Several screens ship with representative sample figures until wired to live data: Profit Analysis, Customer LTV Analysis, Business Heat Maps, the BI Dashboard, Marketing Hub, email and social campaign lists, technician pay, leave and field figures, and some platform-console tables. Treat these as illustrations. Use Reports, Advanced Reports and Business Intelligence for real numbers, and tell new users which screens are live so they do not act on sample rows.

## Access and privacy

- Least privilege: assign the narrowest role that does the job; review roles quarterly (annual access review is a compliance SOP).
- 2FA for every ADMIN; backup codes stored offline.
- Log out on shared machines; never share accounts.
- Document Management holds ID copies, contracts and certificates; restrict to roles that need them.
- PDPL: customer data is processed for the service relationship; subject-access and erasure requests follow the compliance SOP; no PII in WhatsApp groups, screenshots or personal email.
- Integration keys are entered by administrators and never displayed by the app; never paste them into tickets or documents.
- Audit trail: review the log after bulk operations and finance actions; note that the API catalogue currently flags audit endpoints as lacking an auth guard, so platform operators should confirm remediation.

## Quarterly data-hygiene audit

- [ ] Duplicate customers and vehicles searched and merged manually
- [ ] Parts with no minimum threshold listed and fixed
- [ ] Employees with missing contract type or Iqama expiry listed and fixed
- [ ] Invoices stuck in Draft or Sent beyond 30 days reviewed
- [ ] ZATCA submissions with errors cleared
- [ ] Tenant backup created, downloaded and stored off-site
- [ ] Roles and 2FA reviewed; departed staff deactivated
- [ ] Sample-data screens re-checked against the current build

## Open items
- Confirm whether a duplicate-detection feature is planned; today merging is manual.
- Confirm the PDPL subject-access SOP location for tenant administrators.
