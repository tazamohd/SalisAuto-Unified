# Data Model Overview

| | |
|---|---|
| **Audience** | Backend engineers, data engineers, DBAs, integration partners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_core_entities_and_relationships.md](02_core_entities_and_relationships.md) · [03_database_operations_migrations_backups.md](03_database_operations_migrations_backups.md) · [04_data_governance_and_hardening.md](04_data_governance_and_hardening.md) · `../03_Architecture/` · `/c/DOCWRITR/DATABASE.md` |

## Summary

This document introduces the SALIS AUTO data layer: the PostgreSQL and Drizzle ORM foundation, the size and organisation of the schema, the multi-tenant isolation model, primary-key and column conventions, and the typing patterns that connect the database to the API and the UI. Read it before the entity and operations documents.

## Foundation

| Aspect | Choice |
|---|---|
| Engine | PostgreSQL 14+ (Neon serverless compatible); PostgreSQL 16 in the Docker production stack |
| ORM | Drizzle ORM; all access is parameterised, no string-built SQL |
| Schema location | `shared/schema.ts` (about 11,000 lines, 407 tables), split into a `shared/schema/` barrel |
| Validation | Zod schemas generated from tables with `drizzle-zod`, shared by client and server through the `@shared/*` alias |
| Migrations | drizzle-kit plus versioned SQL in `migrations/` |
| Drivers | Neon serverless pool over WebSockets when `DATABASE_URL` points at Neon; otherwise node-postgres; selected automatically at boot |
| Access layer | `server/storage.ts` (split into `server/storage/`), one named method per business operation |
| Sessions | `sessions` table used by `connect-pg-simple`; one-week TTL; only the user id is stored |

`DATABASE_URL` is required; the process fails at boot if it is missing.

## Size and growth

| Snapshot | Tables |
|---|---|
| v10 | 230+ |
| Production cut | 290+ |
| Latest brief | 320+ |
| Current schema file | 407 |

The PMO hardening sprint baseline describes a separate, tightly scoped schema of 68 tables with row-level security forced on 64 of them; that is the design-prototype schema, not the production schema counted above.

## Schema domains

| Domain | Representative tables |
|---|---|
| Core system and tenancy | `garages` (tenant root with `vatNumber` and `trnNumber`), `branches`, `users`, `sessions`, `tenant_branding` |
| RBAC | `roles` (scope System, Garage, Branch, Franchise), `permissions` (resource, action), `role_permissions`, `user_role_branch` |
| Operations | `job_cards`, `job_card_services`, `job_card_parts`, `appointments`, `tasks`, `service_bays`, `workshop_calendar_events` |
| Customer and vehicle | `customers`, `vehicles`, fleets, maintenance schedules, service reminders |
| Inventory and procurement | `spare_parts`, stock movements, `suppliers`, `purchase_orders`, `inventory_reorder_rules`, `demand_forecasts` |
| Financial | `invoices`, `payments`, `journal_entries`, chart of accounts, ledger, AR and AP, cost centres, budgets, tax config, ZATCA clearance |
| HR | employees, technicians, `technician_skills`, shifts, `shift_assignments`, timesheets, payroll |
| Marketing and CX | campaigns, loyalty programs and tiers, referrals, reviews, SMS campaigns |
| Compliance | audit logs, gate passes, ZATCA clearance records, compliance policies |
| AI and ML | `ai_chat_conversations`, estimations, predictions, fraud cases |
| IoT and emerging | telematics, OBD devices, digital twin, wearables |
| B2B network | parts network listings and orders |
| Platform | `notifications`, `push_notification_tokens`, `custom_reports`, `report_schedules`, feature flags, backups |

## Multi-tenant isolation

1. Every operational table carries `garageId` (uuid, modern) or `tenant_id` (integer, earlier schema) referencing the tenant root; many also carry `branchId`.
2. Every query is scoped by the caller's tenant in the storage layer: the canonical pattern is `WHERE garage_id = :callerGarage AND ...`.
3. Branch access is granted through `user_role_branch`, which binds a user to a role in a branch.
4. The design prototype adds PostgreSQL row-level security with a per-transaction tenant context; cross-tenant reads return 404. Where RLS is present, the application predicate is still written explicitly for planner efficiency, and RLS remains the security boundary.
5. Foreign keys to the tenant root use `ON DELETE RESTRICT` so a tenant cannot be removed by accident.

## Key and column conventions

| Convention | Rule |
|---|---|
| Primary keys | `uuid` with `gen_random_uuid()` on modern tables; `serial` on older operational tables; composite keys on junction tables; user ids `varchar(255)` for auth-provider compatibility; the prototype uses ULID `varchar(26)` |
| Money | Stored as integer halalas (`bigint`) so VAT and totals never suffer floating-point drift; legacy columns use `numeric(10,2)` |
| Time | `timestamptz` for all timestamps; `createdAt` and `updatedAt` on every table, with an `update_timestamp` trigger refreshing `updatedAt` |
| Soft delete | `deleted_at` on critical tables; no physical removal; restorable |
| Concurrency | Integer `version` column on tenant tables in the prototype; conflicting writes return 409 |
| Bilingual data | `_ar` suffixed columns (`name_ar`, `description_ar`) across 15+ tables |
| Naming | `snake_case` columns in PostgreSQL, `camelCase` fields in TypeScript |
| Types in use | serial, uuid, integer, bigint, numeric, varchar, text, boolean, date, timestamp, time, jsonb, arrays |

## Typing patterns

- Tables are declared with `pgTable`; references use helper functions; arrays with `.array()`; JSON columns are typed with `$type<...>()`; enumerations are typed string unions.
- Each table exports a select type (`typeof table.$inferSelect`) and an insert type from `createInsertSchema`, which omits auto-managed columns such as `id` and `createdAt`.
- The same Zod schema validates API request bodies and client forms, so a rule such as "quantity must be positive" is enforced once and applied everywhere.

## Open items

- Table counts differ by snapshot (320+ in briefs, 407 in the current schema file, 68 in the prototype). Publish one generated count with each release `[to confirm]`.
- Confirm which production tables still use `numeric(10,2)` money columns and schedule their migration to halalas `[to confirm]`.
