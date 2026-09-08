# Data Governance and Hardening

| | |
|---|---|
| **Audience** | Engineering leads, DBAs, security and compliance reviewers, data stewards |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_data_model_overview.md](01_data_model_overview.md) · [03_database_operations_migrations_backups.md](03_database_operations_migrations_backups.md) · `../../2/SALIS AUTO — Database Yellow Findings Hardening Sprint.md` · `../06_Operations/` |

## Summary

This document sets the governance rules for SALIS AUTO data (ownership, retention, privacy, master data quality) and records the database hardening programme derived from the audit "yellow findings": data-integrity constraints, least-privilege grants, migration hygiene, tenant predicates and justified indexes. It is the reference for reviewers checking that a schema change does not weaken isolation or compliance.

## Governance principles

1. One master per domain with a single owner and steward; quality is measured, not assumed.
2. Shared catalogues (vehicles, parts, suppliers, service taxonomy, Saudi geography) are read-only to tenants; tenant overrides never propagate to other tenants.
3. Tenant data (customers, vehicle ownership, users) is tenant-isolated; PII never crosses tenants.
4. Every master record carries provenance: source, last modified by, last modified at; critical fields are versioned; bulk imports keep their provenance.
5. Quality decays, so audits, automated checks (for example invalid plate format) and anomaly detection run on a schedule.

### Master data domains

| Domain | Owner | Shared or tenant | Quality target |
|---|---|---|---|
| Vehicle catalogue (makes, models, variants, VIN decode) | Product | Shared | 99% accuracy on the top 100 Saudi nameplates, refreshed quarterly |
| Parts catalogue (OE, OEM-equivalent, aftermarket, fitment, Arabic and English descriptions) | Product | Shared with tenant pricing and stock | Top 500 SKUs reviewed quarterly |
| Supplier master | Product | Curated central list plus tenant suppliers | Periodic cleanup; Saudi tax registration captured |
| Service taxonomy and labour codes | Product | Shared, bilingual | 500+ codes at GA, re-priced annually |
| Customer master | Tenant | Isolated | Unique per tenant; E.164 mobile; national ID or Iqama only with consent |
| Vehicle ownership | Tenant | Isolated | Saudi plate formats, VIN, owner link, service history |
| Geographic data | Operations | Shared | Saudi address structure |

Identity resolution matches on name, mobile and plate, with a conflict-resolution UI and an audit entry per merge.

## Retention and privacy

| Data | Retention | Basis |
|---|---|---|
| Financial records and invoices | 7 years (5-year archival minimum in older docs) | Saudi commercial and tax law, ZATCA |
| PII | 3 years after the relationship ends | PDPL |
| Audit log | Indefinite, append-only | SOD and regulatory evidence |
| Application logs | 1 year | Troubleshooting |
| Backups | 90 days | RPO and DR |
| Sessions | Expire on TTL and are purged | Security |

PDPL controls: PII is inventoried (7 tables in the prototype), redacted by 7 server-side rules, scrubbed from audit entries, minimised through derived fields, and kept resident in Saudi Arabia. The production compose stack keeps PostgreSQL off the public network for the same reason. Encryption is TLS 1.3 in transit and AES-256 at rest for PII and financial data.

## Hardening programme (audit yellow findings)

The verified baseline before the sprint: PostgreSQL 16, Drizzle, 68 tables in the prototype schema, 13 migrations, RLS enabled and forced on 64 of 68 tables, tenant isolation verified, money as bigint halalas, timestamps as timestamptz, server suite green at 2,473 tests.

| # | Objective | Required approach |
|---|---|---|
| 1 | Financial and quantity integrity | `parts.cost_halalas` is the only nullable money column; decide whether NULL means unknown or was accidental before defaulting to 0 with NOT NULL and a non-negative check. Never hide unknown cost as zero |
| 2 | Missing invariants | Classify every money, quantity, percentage and count column (must be >= 0, must be > 0, signed is valid, NULL is meaningful, application validation suffices) before adding CHECK constraints; ledger fields may legitimately be signed; add tests that invalid rows are rejected |
| 3 | OTP privileges | Trace creation, hashing, lookup, verification, expiry, attempts, consumption and cleanup; grant the runtime role only what the lifecycle needs on `otp_challenges` instead of blanket CRUD; test replay prevention and expiry |
| 4 | Orphan migration | Remove `0000_lonely_black_widow.sql`, which has no journal entry, after confirming nothing references it |
| 5 | Snapshot integrity | Keep the drizzle journal and `meta/` snapshots aligned; add a check that fails on divergence |
| 6 | Tenant predicates before indexes | RLS policies with `app_scope() = 'platform' OR ...` logic can stop the planner using tenant filters; add explicit `org_id = principal.orgId` predicates in list and find helpers for normal tenant requests, keep RLS enabled as the boundary, and test that tenant users see only their organisation, platform users keep intended access, and missing context fails closed |
| 7 | High-value indexes | Only after predicates are fixed, add indexes justified by real queries on the spine (customer, vehicle, job card, estimate, invoice, appointment foreign keys, audit actor and entity, session family); choose single, composite, tenant-prefixed, unique or partial per query; confirm with `EXPLAIN (ANALYZE, BUFFERS)`; do not mass-index the ~30 unindexed foreign keys |

Execution order: baseline, data integrity, OTP security, migration hygiene, query predicates, performance indexes, full verification.

### Safety rules for any schema change

Do not disable RLS or weaken FORCE ROW LEVEL SECURITY; do not grant BYPASSRLS or superuser to runtime roles; do not broaden privileges; do not weaken tests to get green; do not delete or regenerate migration history; do not move money away from bigint halalas or timestamps away from timestamptz; do not change API behaviour or business semantics silently. If an audit recommendation conflicts with required behaviour, keep the correct behaviour and document why.

## Review checklist for schema pull requests

- [ ] Tenant column present, NOT NULL, indexed, and included in application predicates.
- [ ] Money in halalas, timestamps in timestamptz, soft delete where the entity is user-facing.
- [ ] Constraints classified and tested; NULL semantics stated in the migration comment.
- [ ] Migration is additive or has a documented backfill; journal and snapshot updated.
- [ ] Grants reviewed for sensitive tables (auth, OTP, sessions, audit).
- [ ] PII fields tagged for redaction and retention.
- [ ] Bilingual `_ar` columns added where the field is user-visible.
- [ ] `EXPLAIN` output attached for any new index.

## Open items

- Business meaning of NULL in `parts.cost_halalas` must be confirmed with finance before the constraint lands `[to confirm]`.
- Decide whether production adopts the prototype's RLS model or continues to rely on application scoping alone `[to confirm]`.
