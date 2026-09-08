# Endpoint Catalogue by Domain

| | |
|---|---|
| **Audience** | Engineers, integration partners, technical evaluators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_openapi_conventions_and_authentication.md`, `03_errors_pagination_and_versioning.md` |

## Summary

The API surface exceeds 1,000 endpoints. It exists in two forms: a legacy monolithic route file carrying roughly 1,100 routes, and a modular catalogue of about 483 endpoints across roughly 110 route files organised into nine domains. The modular catalogue is the target state and the one to build against.

## Two surfaces, one system

| Surface | Size | Status |
|---|---|---|
| Legacy monolith | About 1,100 routes in a single large route file | Being decomposed; documented for reference |
| Modular domain routes | About 483 endpoints across about 110 files in nine domains | Target state; build against this |

Both are documented. A partner building today should work from the modular catalogue and treat the legacy list as a map of what still needs to move. Endpoints that have moved keep their paths where possible, so the decomposition is largely an internal reorganisation rather than a client-visible break.

## The nine domains

### 1. Authentication and platform

Sign-in and session lifecycle, users, invitations, roles and permissions, tenant settings, branches, departments, audit log, global search, and platform health. Health endpoints are unauthenticated by design so that monitoring can reach them.

### 2. Customers and vehicles

Customer records and segments, contact details and preferences, vehicles and ownership, vehicle history, inspections and checklists, VIN decoding, digital walkaround captures, licence plate lookups, and fleet vehicle records.

### 3. Operations

Appointments and the calendar, job cards and their line items, service templates, bay allocation, technician assignment, live service tracking, quality control checkpoints, and the status transitions that govern all of them.

### 4. Inventory and purchasing

Parts and the item master, stock levels and movements, warehouse locations, reorder points and automated replenishment, suppliers, purchase orders and receipts, the parts network request and quotation flow, and the purchase agent workflows.

### 5. Sales and finance

Estimates and approvals, invoices and line items, invoice status transitions, payments and refunds, chart of accounts, journal entries, ledger and trial balance, bank reconciliation, expenses, and financial statements.

### 6. Technicians and HR

Technician records and skills, time clock entries, attendance, timesheets, payroll runs, leave requests, performance records, training and learning records, and staff scheduling.

### 7. AI and IoT

Assistant and chat interactions, prediction endpoints for maintenance and diagnostics, scheduling and assignment suggestions, pricing proposals, parts recommendations, vision quality-control results, telematics ingestion, and sensor feeds.

### 8. Marketing and notifications

Campaigns, customer segments, email and messaging dispatch, message templates, notification preferences, delivery status, loyalty programme operations, referrals, and feedback capture.

### 9. Compliance, fleet, and miscellaneous

E-invoicing operations including validation, QR generation, and clearance submission; regulatory reporting; fleet contracts; document and data exports; and utility endpoints that do not belong to a business domain.

## Choosing the right domain

| If the integration is about | Use |
|---|---|
| Signing in or provisioning users | Authentication and platform |
| Reading or writing customer and vehicle data | Customers and vehicles |
| Creating or tracking work | Operations |
| Stock, ordering, or supply | Inventory and purchasing |
| Money in or out | Sales and finance |
| People and time | Technicians and HR |
| Model-assisted features or device data | AI and IoT |
| Reaching the end customer | Marketing and notifications |
| Tax, regulatory, or bulk export | Compliance, fleet, and miscellaneous |

## Health and monitoring

Health endpoints report application liveness and the reachability of the database and cache. They are consumed by the container orchestrator and by the external availability monitor in the production stack. They return quickly and do not touch business data.

## Rate-limit classes

Authentication, messaging dispatch, and clearance submission carry stricter limits than ordinary reads. Bulk export endpoints are limited separately again. See the errors and pagination document for behaviour on limit.

## Open items

- The count of endpoints remaining in the legacy file changes as decomposition proceeds. Treat the figures here as a snapshot. `[to confirm]`
- Confirm which domains expose webhook or event subscriptions for partners, as opposed to polling. `[to confirm]`
