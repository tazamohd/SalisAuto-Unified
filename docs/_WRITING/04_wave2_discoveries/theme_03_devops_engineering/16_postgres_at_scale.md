# Postgres at Scale — Partitioning, Replication, Vacuum Tuning, and Multi-Tenant Operations at SalisAuto

**Document type:** Engineering practice deep dive
**Audience:** Database engineers, platform engineers, SRE, senior backend engineers, tech leads, engineering managers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/18_database_strategy.md`

---

## Executive Summary

Postgres is the persistence backbone of the SLIS-GMS platform. It holds the multi-tenant operational data — job cards, parts movements, customer records, billing artefacts — across hundreds of tenants with strict isolation requirements, predictable latency expectations, and compliance-driven retention obligations. Running Postgres at scale is not a matter of database-on-cloud and forgetting; it requires deliberate engineering across partitioning, replication topology, autovacuum tuning, query planning discipline, schema-evolution practice, and the multi-tenant access pattern. Without this discipline, the database degrades silently — query latencies creep, vacuum falls behind, replication lag grows, hot tables develop bloat, and the team learns of the problem when customers feel it. With it, the database is a quiet, predictable foundation that supports the platform's growth without the operational firefighting that characterises poorly-run database tiers. This document specifies SalisAuto's Postgres practice for senior database and platform engineers.

---

## Table of Contents

1. The SalisAuto Postgres Topology
2. Multi-Tenant Schema Strategy
3. Partitioning at Scale
4. Replication, Failover, and the Read-Replica Discipline
5. Autovacuum, Bloat, and the Maintenance Window
6. Query Planning, Indexing, and Hot-Path Discipline
7. Schema Evolution Without Downtime
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The SalisAuto Postgres Topology

The platform runs Postgres on AWS RDS in the Bahrain region (me-south-1) as the primary, with a hot standby in UAE region (me-central-1) for cross-region disaster recovery. The primary is a Multi-AZ RDS instance providing synchronous replication to a standby within the region — this addresses single-AZ failure transparent to the application. The cross-region replica is asynchronous with a target lag of 15 minutes or less, supporting the documented Recovery Point Objective.

Read traffic is routed through read-replicas — a pair of in-region replicas serve reporting and analytics queries that would otherwise compete with transactional traffic for primary resources. The split is explicit: write traffic and latency-sensitive read traffic go to the primary; reporting, analytics, and search go to replicas. The discipline prevents an analytics query from saturating primary CPU and degrading transactional latency.

Connection management uses PgBouncer in transaction-pooling mode in front of the primary and the replicas. PgBouncer terminates application connections and multiplexes them onto a much smaller pool of backend connections. The discipline prevents the connection-storm pattern where an autoscaling application tier opens hundreds of new connections and exhausts the primary's `max_connections`.

The team's instance sizing is reviewed quarterly against actual workload. Sizing decisions consider: CPU utilisation under peak load (target <70% sustained), memory utilisation including shared buffers and OS file cache (target <85%), storage IOPS and throughput against provisioned (target <80% for headroom), and replication lag under peak write load. The team scales up before a capacity issue surfaces, not after.

## 2. Multi-Tenant Schema Strategy

The platform uses the shared-schema-with-tenant-id model for the operational tables. Every table in the operational schema has a `tenant_id` column; every query in application code includes the `tenant_id` predicate; every index begins with `tenant_id` for index-friendly access. The choice is deliberate — schema-per-tenant or database-per-tenant approaches have stronger isolation but pay heavy operational costs at scale (hundreds of schemas to migrate, hundreds of connection pools to manage).

Tenant isolation is enforced by application-tier discipline backed by row-level security on sensitive tables. The application middleware sets `app.tenant_id` per request; row-level security policies on the most sensitive tables (customer PII, billing detail, audit records) check `current_setting('app.tenant_id')` against the row's `tenant_id`. The double-layer approach catches application bugs that would otherwise leak data across tenants.

The shared schema has known limitations. A noisy-tenant pattern (one tenant generating disproportionate query load) can degrade neighbour-tenant latency. The team addresses this with: per-tenant query timeouts, per-tenant resource accounting, and, for the largest tenants, the option to migrate to a dedicated database instance. Pre-migration runbooks exist for the dedicated-instance migration, with documented downtime windows and validation checklists.

```
+--------------------------------------------------------------+
|              SalisAuto Postgres Multi-Tenant Pattern         |
+--------------------------------------------------------------+
|                                                              |
|  Shared Schema (operational tables)                          |
|    +-- tenant_id column on every table                       |
|    +-- Composite indexes lead with tenant_id                 |
|    +-- Row-level security on sensitive tables                |
|    +-- Application middleware enforces app.tenant_id         |
|                                                              |
|  Per-Tenant Quotas                                           |
|    +-- Query timeout (statement_timeout)                     |
|    +-- Result-set size cap                                   |
|    +-- Concurrent-connection cap (via PgBouncer pool)        |
|                                                              |
|  Large-Tenant Override                                       |
|    +-- Dedicated RDS instance                                |
|    +-- Per-tenant config tuning                              |
|    +-- Documented migration runbook                          |
|                                                              |
+--------------------------------------------------------------+
```

## 3. Partitioning at Scale

Large append-only tables — job cards, parts movements, audit logs, billing transactions — use Postgres declarative partitioning by tenant_id and time. The partition strategy combines: list partitioning by tenant_id for the largest tenants (each gets its own partition tree), range partitioning by month for the time dimension within each tenant's partition tree.

The partition strategy has three operational benefits. Query performance — queries naturally include both tenant_id and date-range predicates, so the planner prunes to a small number of partitions. Maintenance — vacuum, analyse, and reindex operations run per-partition, parallelisable across partitions. Lifecycle management — old partitions can be detached and archived to cold storage when their retention window allows it, without the bulk-delete pain on a single monolithic table.

Partition management is automated. A scheduled job creates the next month's partition for each large tenant 7 days before the month boundary. A separate job detaches and archives partitions past their retention window (typically 7 years for billing data, 24 months for operational data). The automation prevents the missed-partition crisis where a write fails because no partition exists for the current date.

Partitioning has costs the team manages deliberately. Cross-partition queries are slower than single-partition queries; the application is designed to keep queries within a single partition where possible. Foreign-key constraints across partitioned tables require care — the team uses application-tier validation rather than database-tier foreign keys for the cross-partition relationships.

| Table | Partition Strategy | Reasoning |
|---|---|---|
| job_cards | tenant + month | High volume, time-bounded queries |
| parts_movements | tenant + month | High volume, audit trail |
| audit_log | tenant + month | High volume, long retention |
| billing_invoices | tenant + month | Time-bound reporting |
| customers | tenant (only) | Bounded per-tenant volume |
| products / parts catalogue | tenant (only) | Bounded per-tenant volume |

## 4. Replication, Failover, and the Read-Replica Discipline

Replication is the platform's primary availability mechanism. The Multi-AZ standby provides synchronous in-region replication; failover to the standby is automatic on primary failure with typical recovery time under 60 seconds. The application is resilient to this — connections fail over via the RDS endpoint, and the application's reconnection logic catches the transient error.

The cross-region replica is asynchronous via RDS cross-region replica functionality, with monitoring on replica lag. The team's policy: alert if lag exceeds 5 minutes for more than 10 minutes; escalate if lag exceeds 15 minutes; investigate root cause if lag exceeds 30 minutes. Persistent lag growth often signals replication-side resource pressure or write-side spike — both warrant investigation regardless of immediate impact.

Read-replica routing is deliberate in application code. The team does not use "auto-routing" middleware that picks a replica based on query inspection — the pattern is fragile and creates surprising consistency bugs. Instead, the application explicitly chooses primary or replica per operation, based on the application's consistency requirements. Reports and analytics use replicas; user-facing transactions use the primary even for reads (to avoid read-after-write inconsistency).

Failover testing is part of the BCM programme. Quarterly tabletop exercises walk through the failover decision process; semi-annual technical exercises actually fail over to the cross-region replica in a maintenance window; annual full-DR exercises validate the cross-region path end-to-end.

## 5. Autovacuum, Bloat, and the Maintenance Window

Postgres's MVCC architecture requires vacuum to reclaim dead-tuple space and prevent transaction-ID wraparound. Default autovacuum settings are conservative — appropriate for small workloads, inadequate for the SalisAuto write volume. The team tunes autovacuum aggressively on high-write tables.

The tuning approach:

- `autovacuum_vacuum_scale_factor` reduced from default 0.2 to 0.05 on high-write tables (more frequent vacuums).
- `autovacuum_vacuum_cost_limit` raised from default 200 to 2000 on dedicated maintenance windows (faster vacuums).
- `autovacuum_naptime` reduced from default 60s to 15s (more responsive workers).
- Per-table overrides where the global tuning is insufficient.

Bloat monitoring is continuous. A scheduled job runs the standard bloat-detection query nightly, surfaces tables exceeding 20% bloat for review, and triggers a maintenance task for tables exceeding 40% bloat. Maintenance tasks include either targeted `VACUUM FULL` (downtime) or `pg_repack` (online but with overhead) depending on the bloat severity and the table's importance to live traffic.

Wraparound protection is monitored with the `pg_stat_database` and `pg_class` system views. The team's alarm fires at 100 million transactions of headroom — well before the 200 million emergency threshold. The deliberate margin allows for planned remediation rather than emergency response.

| Table Type | Autovacuum Scale Factor | Vacuum Cost Limit | Bloat Tolerance |
|---|---|---|---|
| High-write (job_cards) | 0.05 | 2000 | 25% |
| Medium-write (customers) | 0.10 | 1000 | 30% |
| Low-write (catalogue) | 0.20 (default) | 200 (default) | 40% |
| Append-only (audit) | 0.10 | 1000 | 20% |

## 6. Query Planning, Indexing, and Hot-Path Discipline

The team treats query plans as production artefacts. Hot-path queries are reviewed with `EXPLAIN ANALYZE`; the resulting plans are saved in the engineering documentation; significant plan changes (from a schema migration, a major data shift, a Postgres major-version upgrade) trigger a plan-review cycle.

Indexing discipline:

- Every query on a hot path has a supporting index (no sequential scans on hot tables).
- Composite indexes lead with `tenant_id` for the multi-tenant access pattern.
- Partial indexes are used where a query selects a narrow subset (e.g., `WHERE status = 'open'` indexed where status='open' represents <5% of rows).
- Index bloat is monitored alongside table bloat.
- Unused indexes are removed — `pg_stat_user_indexes` reveals indexes with zero scans over 30 days.

The team uses `pg_stat_statements` for query-level performance tracking. Top-N queries by total time, by mean time, by IO load are surfaced in the engineering dashboard. Significant changes (a query moving up the top-10 unexpectedly) trigger investigation.

The slow-query discipline: queries exceeding the per-tenant statement timeout (default 30 seconds) are logged with full context. Recurring slow queries are reviewed and either optimised, redirected to replicas, or refactored at the application tier. The discipline keeps the database's hot path predictable.

## 7. Schema Evolution Without Downtime

The platform deploys schema changes weekly with zero application downtime. The practice combines pgroll-style migration patterns, backward-compatible schema evolution, and the application's tolerance for transitional schema states.

Backward-compatible patterns:

- Adding columns: always nullable or with a default that doesn't require a table rewrite.
- Dropping columns: a two-phase process — stop writing in one deployment, drop the column in a later deployment.
- Renaming columns: a multi-phase process — add the new column, dual-write, switch reads, stop writing the old, drop the old.
- Index creation: always `CREATE INDEX CONCURRENTLY` (no exclusive lock).
- Constraint addition: validate as `NOT VALID` first, then `VALIDATE` separately (no full-table lock).

The application code is designed to handle transitional states. A column being added is tolerated at the application's data-access layer until the column is required. A column being dropped is tolerated by ensuring all references are removed before the drop. The discipline requires care but enables the weekly deployment cadence without coordinated downtime windows.

The migration tooling enforces the practice. Migrations are reviewed against the backward-compatible-schema checklist; migrations that would cause a long table lock are flagged for review and either rewritten in the safe pattern or scheduled for a coordinated maintenance window with a documented blast-radius assessment.

## 8. Use Cases

**Use Case 1 — Hot Tenant Migration to Dedicated Instance.** A tenant grew to represent 18% of the shared schema's write volume and started noticeably affecting neighbour-tenant latency. The team triggered the documented migration to a dedicated instance: provisioned the target instance, set up logical replication from the source, validated parity, switched the application's tenant routing during a planned 30-minute window, and decommissioned the source's data after a 7-day retention period. Post-migration, both the noisy tenant and the remaining shared-schema tenants saw latency improvements.

**Use Case 2 — Bloat-Driven Performance Regression.** A high-write table accumulated 38% bloat after a backend job started doing high-rate UPDATEs the autovacuum couldn't keep up with. Query latency degraded silently over a week. The bloat monitor surfaced the issue at 25%; the engineer reviewing investigated the root cause (the backend job's UPDATE pattern), corrected the job's logic to reduce update frequency, ran pg_repack to reclaim space, and tuned autovacuum further for that table. The fix landed within 48 hours of detection.

**Use Case 3 — Cross-Region Failover During Regional Incident.** A regional incident in Bahrain degraded primary database responsiveness for 40 minutes. The on-call engineer made the documented decision to fail over to the UAE region, executed the runbook, and recovered customer-visible service within 47 minutes against the 4-hour commitment. Post-incident analysis identified two runbook improvements and confirmed the architectural choice of asynchronous cross-region replication remained appropriate.

## 9. Related Topics

- Database migration safety (12_database_migration_safety.md)
- Multi-region disaster recovery architecture
- AWS RDS operational best practices
- Connection pooling with PgBouncer
- Row-level security patterns
- pg_repack online table reorganisation

## 10. Sources

- PostgreSQL documentation (current major version)
- AWS RDS for PostgreSQL operational guides
- "PostgreSQL High Performance" practitioner literature
- pg_repack and pgroll project documentation
- PostgreSQL wiki performance tuning recommendations
- SalisAuto internal database engineering practice documents

## 11. Audiences

- Database engineers responsible for Postgres operation
- Platform engineers operating the data tier
- Senior backend engineers writing data-access code
- SRE on-call for database incidents
- Tech leads making schema-evolution decisions
- Engineering managers planning database-engineering investment
