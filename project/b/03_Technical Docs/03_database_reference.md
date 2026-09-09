# Database Reference

| | |
|---|---|
| **Audience** | Backend engineers, data engineers, DBAs, auditors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_architecture.md`, `02_api_reference_orientation.md`, `04_deployment_and_operations.md`, `../05_Architecture & Design/03_multi_tenant_and_security_design.md` |

## Summary

SALIS AUTO stores everything in PostgreSQL accessed exclusively through Drizzle ORM, with the schema defined in TypeScript and shared with the client for type checking. This document explains how the database is configured, how the schema is organised, the core entities and their relationships, the tenancy and indexing strategy, the migration workflow, and the conventions every change must follow.

## Overview

| Aspect | Choice |
|---|---|
| Engine | PostgreSQL; 14+ supported, 16 in the production stack; Neon serverless compatible |
| ORM | Drizzle ORM with drizzle-zod for validation schemas |
| Schema location | `shared/schema.ts` (about 11,000 lines, 407 tables) with a `shared/schema/` barrel split; 320+ is the commonly quoted count |
| Migration tool | drizzle-kit plus versioned SQL in `migrations/` |
| Drivers | Neon serverless or node-postgres, selected automatically |
| Access layer | `server/storage.ts` (split into `server/storage/`) centralises query methods |
| Sessions | `sessions` table via connect-pg-simple |

## Driver selection

At startup the server inspects the connection string named by `DATABASE_URL`. If it contains the Neon host pattern, it uses the Neon serverless pool over WebSockets; otherwise it uses the node-postgres pool. Both export the same `db` object bound to the full schema, so application code is driver-agnostic. The process refuses to boot if `DATABASE_URL` is unset.

## Schema organisation

Tables cluster into 13 functional domains.

| Domain | Representative tables |
|---|---|
| Core system and tenancy | `users`, `garages`, `branches`, `sessions`, `tenant_branding` |
| RBAC | `roles` (with a scope column for System, Garage, Branch, Franchise), `permissions` (resource and action), `role_permissions`, `user_role_branch` |
| Operations | `job_cards`, `job_card_services`, `job_card_parts`, `tasks`, `appointments`, `service_bays`, `workshop_calendar_events` |
| Customer and vehicle | `customers`, `vehicles`, maintenance schedules, service reminders |
| Inventory | `spare_parts`, `suppliers`, `purchase_orders`, `inventory_reorder_rules`, `demand_forecasts`, tools |
| Financial | `invoices`, `payments`, `journal_entries`, tax configuration, ZATCA clearance, gate passes |
| HR | staff, shifts and `shift_assignments`, `technician_skills`, time clock, leave, payroll |
| Marketing and CRM | loyalty programs and tiers, SMS campaigns, Google My Business, referrals |
| Compliance | audit trail (`action_history`), policies, reports |
| AI and ML | `ai_chat_conversations`, predictions, fraud cases |
| IoT and emerging | telemetry, digital twin, device registrations |
| B2B network | parts network requests, quotations, members |
| Platform | `notifications`, `push_notification_tokens`, `custom_reports`, `report_schedules`, feature flags, backups |

Table definitions follow one shape: a `pgTable` call, an insert schema from `createInsertSchema`, and exported `Insert<X>` and `<X>` types. Drizzle returns camelCase fields in code while columns are snake_case in the database.

## Core entity graph

The canonical chain is Customer to Vehicle to Job Card to Invoice to Payment, with Technician, Parts, and Appointment relationships crossing it.

| Relationship | Cardinality |
|---|---|
| Customer to Vehicles | one to many |
| Vehicle to Job Cards | one to many |
| Job Card to Services (line items) and Parts | one to many each, through `job_card_services` and `job_card_parts` |
| Job Card to Invoice | one to one on completion; an approved estimate may instead become an invoice directly |
| Invoice to Payments | one to many (payment plans and instalments) |
| Technician to Job Cards | one to many through assignments; skills through `technician_skills` |
| User to Roles per Branch | many to many through `user_role_branch` with one primary role |

The `garages` table carries the VAT registration number and the 15-digit Saudi TRN used for ZATCA.

## Tenancy and keys

- Every operational table carries `garageId` (uuid) as the tenant discriminator; older tables use an integer `tenant_id`. `branchId` is the secondary scope.
- Primary keys: `uuid` with `gen_random_uuid()` on modern tables, `serial` on legacy tables, composite keys on junction tables; user ids use `varchar(255)` for auth-provider compatibility.
- Every table carries `createdAt` and `updatedAt`; critical tables support soft delete.
- Foreign-key delete rules: CASCADE for dependent cleanup, RESTRICT as the safe default, SET NULL for optional relations.

## Indexes

| Kind | Examples |
|---|---|
| Tenant indexes on every scoped table | `idx_users_tenant`, `idx_customers_tenant`, `idx_job_cards_tenant`, `idx_tasks_tenant`, `idx_technicians_tenant` |
| Relationship indexes | `idx_vehicles_customer`, `idx_job_cards_customer`, `idx_invoices_customer`, `idx_payments_invoice`, `idx_tasks_assigned`, `idx_tasks_customer` |
| Unique natural keys | `users(email)`, `users(username)`, `vehicles(registration_number)`, `vehicles(vin)`, `job_cards(job_number)`, `spare_parts(part_number)`, `invoices(invoice_number)` |

Migration 0005 added performance indexes; tenant filters should short-circuit every query.

## Migrations workflow

**Development.** Edit the schema, then run `npm run db:push` (drizzle-kit push) to sync the local database. The drizzle config points at `./migrations`, the shared schema, the postgresql dialect, and `DATABASE_URL`.

**Versioned migrations.** Ordered SQL files applied in production:

| File | Purpose |
|---|---|
| 0001 | Baseline schema |
| 0002, 0003 | Schema iterations |
| 0004 | Schema drift catch-up |
| 0005 | Performance indexes |
| 0006 | Payment gateway columns |
| 0007 | Tax configuration |
| 0008 | Gate passes |
| 0009 | ZATCA e-invoicing clearance |

A `meta/` folder tracks drizzle-kit snapshots.

**Production.** The Compose `migrate` service replays the SQL files through `npm run db:migrate` (backed by `server/scripts/migrate.ts`) before the app starts. Note the documented discrepancy: the image and Compose call `db:migrate` while `package.json` at the time of writing defined only `db:push`; a `db:migrate` script must exist or the container exits at startup.

Rule: never hand-edit a shipped migration. Change the schema and add a new migration.

## Sessions table

`sessions(sid varchar primary key, sess jsonb, expire timestamp)` backs Express sessions. TTL is one week. Automatic table creation is disabled, so the table must exist from the schema push or migration before login works. Only the user id is stored; the user is re-hydrated on each request and enriched with the garage's subscription plan.

## Conventions

- [ ] All access through Drizzle; no string-concatenated SQL.
- [ ] Validate at the boundary with the derived Zod schemas.
- [ ] camelCase in code, snake_case in the database; never hardcode snake_case field access.
- [ ] Scope every multi-tenant read and write by `garageId`.
- [ ] Keep reused queries in the storage layer rather than inline in handlers.
- [ ] Add `createdAt`, `updatedAt`, and a tenant index to every new operational table.
- [ ] Money in the rebuild track is stored as integer halalas; the production schema uses `numeric(10,2)`.

## Retention and archival

Financial records are retained 7 years, customer data 5 years after inactivity, login history 2 years, system events 1 year. Invoices are archived 5 years for ZATCA. The audit table is immutable (no deletes) with checksum and sequence checks.

## Open items

- Reconcile the quoted 320+ table count with the 407 tables in the schema file and publish one figure.
- Confirm the `db:migrate` script exists in `package.json` before the next production image build.
- Decide whether legacy integer `tenant_id` tables will be migrated to `garageId` uuid.
