# 04_Data — Index

Canonical data-layer references for SALIS AUTO: the PostgreSQL and Drizzle foundation, the entity model along the customer-to-payment spine, how the database is migrated, backed up and monitored, and the governance and hardening rules that protect tenant isolation and compliance. Used by backend engineers, DBAs, data stewards and reviewers.

| File | What it covers |
|---|---|
| `01_data_model_overview.md` | Engine, ORM, schema size, domains, multi-tenant isolation, key and column conventions, typing patterns |
| `02_core_entities_and_relationships.md` | Operational spine, people and access, parts and procurement, accounting, CRM, AI and platform tables, unique keys and indexes |
| `03_database_operations_migrations_backups.md` | Migration workflow and rules, drivers and connections, backup and restore checklist, monitoring queries |
| `04_data_governance_and_hardening.md` | Master data ownership, retention and PDPL controls, audit hardening objectives, safety rules, schema PR checklist |

See also: `../03_Architecture/`, `../06_Operations/04_backup_recovery_and_dr.md`, `/c/DOCWRITR/DATABASE.md`, `../../2/SALIS AUTO — Database Yellow Findings Hardening Sprint.md`
