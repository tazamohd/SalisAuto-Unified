# Database Performance & Operations — PostgreSQL at Scale

**Document type:** Engineering practice deep dive
**Audience:** Database reliability engineers (DBRE), backend engineers, SRE, platform architects, security architects
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/29_data_model.md`, `_TOPIC_FULL/04_platform_architecture.md`

---

## Executive Summary

SalisAuto's PostgreSQL database is the most consequential single component of the platform. It holds the 290+ tables (the engineering audit reports 394 in schema) that model garages, customers, vehicles, job cards, parts inventory, financial transactions, HR records, and the audit trail. Every business operation touches it. Every customer-visible request either reads from it or writes to it. Database performance is product performance; database operability is product operability. This document is the deep reference for how SalisAuto runs PostgreSQL at the operational standard required by the 99.5%+ SLA: query optimisation patterns for the multi-tenant schema, index strategy across B-tree / GIN / BRIN / partial / covering indexes, tenant-scoped indexes that exploit the multi-tenant access pattern, vacuum and autovacuum tuning against write-heavy tables, replication setup for HA, read replicas for reporting workload isolation, connection pooling via PgBouncer, slow-query monitoring, and the on-call playbook for the database failure modes that page first. It is written for a DBRE who will own this stack.

---

## Table of Contents

1. The Database Operational Contract
2. Schema at a Glance — 290+ Tables, Multi-Tenant by `garageId`
3. Query Optimisation Patterns
4. Index Strategy — B-tree, GIN, BRIN, Partial, Covering
5. Tenant-Scoped Indexes
6. Vacuum and Autovacuum Tuning
7. Replication and High Availability
8. Read Replicas for Reporting Workload
9. Connection Pooling With PgBouncer
10. Slow-Query Monitoring and Tuning Workflow
11. Backup, PITR, and Restore Drills
12. Schema Migration Patterns at Scale
13. The Database On-Call Playbook
14. Use Cases
15. Related Topics
16. Sources
17. Audiences

---

## 1. The Database Operational Contract

The database underwrites the platform's operational SLAs:

| Dimension | Target |
|---|---|
| Query p95 latency (OLTP) | < 50 ms |
| Query p99 latency (OLTP) | < 200 ms |
| Transaction throughput sustained | 800 TPS |
| Transaction throughput peak | 2,500 TPS |
| Connection saturation | < 70% of `max_connections` under normal load |
| Replication lag (read replicas) | < 1 second |
| RPO (PITR) | < 60 seconds |
| RTO (failover to standby) | < 5 minutes |
| RTO (PITR restore) | < 2 hours |
| Vacuum bloat ceiling | < 20% wasted space |
| Index bloat ceiling | < 30% wasted space |
| Slow query (>1 s) count | < 50 per day |

These targets are operationalised through the practices in this document.

## 2. Schema at a Glance — 290+ Tables, Multi-Tenant by `garageId`

### 2.1 Domain Structure

The 290+ tables fall into approximately twenty-five domain groupings. The headline domains:

| Domain | Table count (approx) | Examples |
|---|---|---|
| Identity and authorisation | 18 | `users`, `roles`, `permissions`, `role_permissions`, `user_role_assignments`, `sessions`, `mfa_secrets`, `password_reset_tokens` |
| Garage and branch | 12 | `garages`, `branches`, `service_bays`, `equipment`, `service_offerings` |
| Customer and vehicle | 24 | `customers`, `customer_settings`, `customer_addresses`, `customer_documents`, `vehicles`, `vehicle_history`, `vin_decoded_data` |
| Job cards and operations | 38 | `job_cards`, `job_card_history`, `job_card_lines`, `job_card_status_transitions`, `qc_checks`, `parts_used`, `labour_logged`, `technician_assignments` |
| Parts inventory | 26 | `parts`, `part_categories`, `part_suppliers`, `parts_stock`, `parts_movements`, `parts_reorder`, `tecdoc_mappings` |
| Parts network (B2B) | 14 | `parts_network_listings`, `parts_network_rfqs`, `parts_network_quotes`, `parts_network_orders`, `parts_network_payouts` |
| Accounting and invoicing | 32 | `invoices`, `invoice_lines`, `payments`, `accounts`, `journal_entries`, `vat_returns`, `zatca_submissions`, `chart_of_accounts` |
| HR | 22 | `employees`, `attendance`, `leave_requests`, `payroll_runs`, `payroll_lines`, `iqama_tracking`, `gosi_contributions`, `nitaqat_snapshots` |
| Reporting and BI | 16 | `report_definitions`, `report_runs`, `dashboards`, `kpi_snapshots`, `materialised_view_refresh_log` |
| AI features | 11 | `ai_predictions`, `ai_feedback`, `ai_audit_log`, `failure_prediction_inputs`, `service_advisor_recommendations` |
| Notifications and audit | 14 | `notifications`, `notification_preferences`, `audit_logs`, `webhook_logs`, `sms_logs`, `email_logs` |
| Integrations | 18 | `integration_configs`, `integration_runs`, `nhtsa_cache`, `twilio_messages`, `stripe_events`, `tabby_events`, `tamara_events` |
| Customer portal | 12 | `portal_bookings`, `portal_sessions`, `portal_feedback`, `portal_ratings` |
| White-label | 8 | `tenant_branding`, `tenant_subscription`, `tenant_features` |
| Workflow engine | 9 | `workflow_definitions`, `workflow_runs`, `workflow_steps`, `workflow_step_runs` |
| Miscellaneous | balance | calendar events, file uploads, search indexes, feature flags, etc. |

### 2.2 Multi-Tenant Strategy

Every business table carries a `garage_id` column (UUID, foreign-keyed to `garages.id`, indexed). All queries that touch a business table filter on `garage_id`. This is enforced at four layers:

1. **Storage layer.** Every Drizzle ORM query builder helper requires a `tenantContext` parameter that injects `WHERE garage_id = ?`.
2. **API layer.** Every authenticated endpoint resolves `garage_id` from the user's session, attaches it to a request-local context, and rejects any request that lacks one.
3. **Session layer.** The session stores the current `garage_id`. Role assignments are per garage.
4. **Database layer.** Critical tables additionally enforce a `CHECK` constraint pattern and many queries use Row-Level Security policies for defence in depth.

The architecture decision against schema-per-tenant or database-per-tenant is documented in `_TOPIC_FULL/04_platform_architecture.md` — the trade-off favours operational simplicity (one schema to migrate, one backup to manage) at the cost of slightly more careful query construction.

### 2.3 Hot Tables — Where The Pressure Lands

A handful of tables receive the bulk of the database pressure:

| Table | Approx rows | Write rate | Read rate | Pressure type |
|---|---|---|---|---|
| `audit_logs` | 50 M | 200 ins/s | 5 q/s | Write-heavy; append-only |
| `notifications` | 12 M | 80 ins/s | 50 q/s | Mixed |
| `job_cards` | 4 M | 40 mut/s | 300 q/s | Hot read |
| `job_card_history` | 35 M | 100 ins/s | 30 q/s | Write-heavy; append-only |
| `parts_stock` | 2 M | 60 upd/s | 200 q/s | Hot update |
| `parts_movements` | 18 M | 60 ins/s | 20 q/s | Write-heavy |
| `webhook_logs` | 22 M | 100 ins/s | 10 q/s | Write-heavy |
| `sessions` | 80 k | 50 mut/s | 800 q/s | Hot read |

The hot tables dictate the indexing strategy, the vacuum schedule, and the partition strategy (where applicable).

## 3. Query Optimisation Patterns

### 3.1 The Tenant-Filter-First Principle

Every query must filter on `garage_id` early. The query planner is good but not magical; an index that begins with `garage_id` is the cheapest way to prune the search space. The codebase enforces this through Drizzle helpers.

A typical helper:

```typescript
// server/storage/job-cards.ts
import { db } from '../db';
import { jobCards } from '../../shared/schema/job-cards';
import { eq, and, desc } from 'drizzle-orm';

export async function listJobCardsForGarage(
  garageId: string,
  filters: { status?: string; branchId?: string; limit?: number; offset?: number }
) {
  return db
    .select()
    .from(jobCards)
    .where(
      and(
        eq(jobCards.garageId, garageId),     // ← tenant filter first
        filters.status ? eq(jobCards.status, filters.status) : undefined,
        filters.branchId ? eq(jobCards.branchId, filters.branchId) : undefined,
      )
    )
    .orderBy(desc(jobCards.createdAt))
    .limit(filters.limit ?? 50)
    .offset(filters.offset ?? 0);
}
```

The corresponding index `CREATE INDEX idx_job_cards_garage_status_created ON job_cards (garage_id, status, created_at DESC)` covers the common query exactly.

### 3.2 The N+1 Trap

The N+1 query pattern (one query to load a list, then N queries to load each list item's dependencies) is the largest single source of slow user-facing latency. The codebase prevents N+1 in two ways:

**Eager loading via joins.** Drizzle's relational query API loads related tables in one query:

```typescript
const jobCardsWithCustomer = await db.query.jobCards.findMany({
  where: eq(jobCards.garageId, garageId),
  with: {
    customer: true,
    vehicle: true,
    assignedTechnician: true,
  },
  orderBy: desc(jobCards.createdAt),
  limit: 50,
});
```

This produces a single query with appropriate joins, not 51 queries.

**DataLoader pattern for batched lookups.** Where eager loading is not natural (e.g., resolving a list of IDs across multiple non-related tables), the codebase uses the `dataloader` pattern to batch lookups within a request:

```typescript
const userLoader = new DataLoader<string, User>(async (userIds) => {
  const users = await db.select().from(usersTable).where(inArray(usersTable.id, userIds));
  const userMap = new Map(users.map(u => [u.id, u]));
  return userIds.map(id => userMap.get(id) ?? null);
});
```

### 3.3 Pagination — Keyset Over Offset

`OFFSET / LIMIT` pagination becomes pathologically slow at high offset values — the database must materialise and discard all the prior rows. The codebase uses keyset pagination for any list endpoint that might be paged deeply:

```typescript
// Page 1: no cursor
SELECT * FROM job_cards
WHERE garage_id = $1
ORDER BY created_at DESC, id DESC
LIMIT 50;

// Page N: cursor on (created_at, id) of the last item from page N-1
SELECT * FROM job_cards
WHERE garage_id = $1
  AND (created_at, id) < ($2_cursor_created_at, $3_cursor_id)
ORDER BY created_at DESC, id DESC
LIMIT 50;
```

The keyset pagination's cost is constant regardless of page depth.

### 3.4 EXPLAIN ANALYZE in Code Review

Drizzle's query builder produces a deterministic SQL string. For any new query that hits a hot table, the PR author runs `EXPLAIN (ANALYZE, BUFFERS) ...` against a production-sized dataset and pastes the plan into the PR description. The reviewer checks for:

- Sequential scans on large tables (suggests missing index).
- Hash joins where merge joins would be cheaper.
- Wrong row estimates (suggests statistics out of date).
- High buffer reads vs hits (suggests poor cache utilisation).

This is not a tool, it is a discipline — but it has dramatically reduced post-deploy performance surprises.

### 3.5 The "Top Twenty" Slow-Query Review

Every Monday, the DBRE pulls the top twenty slowest queries from `pg_stat_statements`:

```sql
SELECT
  substring(query, 1, 100) AS query_preview,
  calls,
  round(total_exec_time::numeric, 2) AS total_ms,
  round(mean_exec_time::numeric, 2) AS mean_ms,
  round((100 * total_exec_time / sum(total_exec_time) OVER ())::numeric, 2) AS pct_total
FROM pg_stat_statements
WHERE query NOT LIKE '%pg_stat%'
ORDER BY total_exec_time DESC
LIMIT 20;
```

Each query is triaged: tune the query, add an index, refactor the caller, or accept (with documentation). The Monday review is a forty-minute meeting that has compounded into the database's current performance profile.

## 4. Index Strategy — B-tree, GIN, BRIN, Partial, Covering

### 4.1 The Index Types in Use

PostgreSQL offers six index access methods. SalisAuto uses five:

| Type | Use | Notes |
|---|---|---|
| B-tree | Default; equality and range queries on scalar columns | 80% of all indexes |
| GIN | Full-text search; jsonb queries; array containment | Used for FTS and tag fields |
| BRIN | Append-only tables with strong correlation between physical order and indexed column | Used on `audit_logs.created_at` etc. |
| Hash | Equality-only on integer keys | Used rarely; tested case-by-case |
| GiST | Range types, geometric types | Not currently used |
| SP-GiST | Specialised partitioned trees | Not currently used |

### 4.2 B-tree Indexes — The Workhorse

The vast majority of indexes are composite B-tree indexes designed to support specific query patterns. The naming convention:

```
idx_<table>_<col1>_<col2>_<col3>
```

For example, `idx_job_cards_garage_status_created` supports queries that filter on `garage_id` and `status` and order by `created_at`.

The column ordering principle:

1. Equality columns first (most selective).
2. Range or sort columns last.
3. The `garage_id` column is always first on multi-tenant tables.

A query like `WHERE garage_id = ? AND status IN (?, ?) ORDER BY created_at DESC` benefits from `(garage_id, status, created_at DESC)` because:

- `garage_id` and `status` are used for equality / IN, pruning the search space.
- `created_at DESC` is the sort order, so the index already provides the order — no separate sort step.

### 4.3 GIN Indexes — Full-Text Search

The customer search, the parts search, and the job-card free-text search use GIN indexes over `to_tsvector` expressions:

```sql
CREATE INDEX idx_customers_fts
ON customers
USING GIN (
  to_tsvector('simple',
    coalesce(name, '') || ' ' ||
    coalesce(phone, '') || ' ' ||
    coalesce(email, '') || ' ' ||
    coalesce(plate_number, '')
  )
);
```

The choice of `'simple'` config (rather than `'english'` or `'arabic'`) is deliberate — see `05_search_architecture.md` for the Arabic-specific search story, which uses a Meilisearch sidecar for Arabic-language and fuzzy search and reserves the Postgres FTS for exact-match and prefix-match fallback.

GIN indexes also serve the jsonb-typed `metadata` and `settings` fields:

```sql
CREATE INDEX idx_garages_settings_gin
ON garages
USING GIN (settings jsonb_path_ops);
```

The `jsonb_path_ops` operator class is smaller and faster than the default operator class for queries that only need containment.

### 4.4 BRIN Indexes — Append-Only Tables

BRIN (Block Range Index) is ideal for tables that are append-only (or near-append-only) where the physical row order correlates strongly with the indexed column. The `audit_logs` and `job_card_history` tables fit perfectly:

```sql
CREATE INDEX idx_audit_logs_created_at_brin
ON audit_logs
USING BRIN (created_at)
WITH (pages_per_range = 32);
```

A BRIN index on a 50-million-row table is roughly 200 KB (versus ~1.2 GB for a B-tree on the same column). Lookups are slower per row, but the index is so small it stays in RAM permanently, making range scans on recent data very fast.

### 4.5 Partial Indexes

Partial indexes index only a subset of rows, dramatically reducing index size and write cost for queries that target a narrow slice:

```sql
-- Index only open job cards (the hot read pattern)
CREATE INDEX idx_job_cards_garage_open
ON job_cards (garage_id, created_at DESC)
WHERE status IN ('Estimate', 'Approved', 'In Progress', 'QC', 'Ready');

-- Index only unread notifications
CREATE INDEX idx_notifications_user_unread
ON notifications (user_id, created_at DESC)
WHERE read_at IS NULL;

-- Index only invoices that haven't been ZATCA-submitted yet
CREATE INDEX idx_invoices_pending_zatca
ON invoices (garage_id, created_at)
WHERE zatca_submitted_at IS NULL;
```

Each partial index is roughly 10–20% the size of the equivalent full index, and the writes that touch rows outside the partial predicate don't pay the index-maintenance cost at all.

### 4.6 Covering Indexes (INCLUDE)

Covering indexes (PostgreSQL 11+ INCLUDE clause) add non-key columns to an index so that queries can be satisfied entirely from the index without touching the heap:

```sql
CREATE INDEX idx_invoices_garage_status_covering
ON invoices (garage_id, status, created_at DESC)
INCLUDE (total_amount, customer_id, vehicle_id, invoice_number);
```

A query that selects exactly these columns and filters on the index key is a pure index-only scan. The trade-off is index size; covering indexes are larger and slower to update. Reserved for queries that are very hot and very simple.

### 4.7 Index Maintenance — Bloat and Rebuilds

Indexes bloat over time as PostgreSQL leaves dead tuple references in the index. The DBRE monitors index bloat via `pg_stat_user_indexes` and the `pgstattuple` extension:

```sql
SELECT
  schemaname || '.' || tablename AS table_name,
  indexname,
  pg_size_pretty(pg_relation_size(indexrelid)) AS index_size,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch
FROM pg_stat_user_indexes
ORDER BY pg_relation_size(indexrelid) DESC
LIMIT 20;
```

Indexes with bloat above 30% are rebuilt with `REINDEX INDEX CONCURRENTLY` (avoiding the table-level lock that `REINDEX` without `CONCURRENTLY` takes). The DBRE schedules rebuilds during low-traffic windows.

### 4.8 Unused Indexes

Indexes that are never used are negative-value: they consume disk and memory, slow writes, and produce no benefit. The DBRE's monthly review pulls indexes with `idx_scan = 0` over the last thirty days and considers them for removal.

```sql
SELECT
  schemaname || '.' || relname AS table_name,
  indexrelname,
  pg_size_pretty(pg_relation_size(indexrelid)) AS index_size,
  idx_scan
FROM pg_stat_user_indexes
WHERE idx_scan = 0
  AND indexrelname NOT LIKE '%_pkey'
ORDER BY pg_relation_size(indexrelid) DESC;
```

## 5. Tenant-Scoped Indexes

### 5.1 The Pattern

Because every business query begins with `WHERE garage_id = ?`, every index on a business table begins with `garage_id`. This makes each index effectively a per-tenant index — for a given garage, the relevant portion of the index is small (a few thousand to a few hundred thousand entries) regardless of the total table size.

A 4-million-row `job_cards` table behaves, for query purposes, like a thousand-or-so small per-tenant tables — provided the queries always include the tenant filter. The cost of the multi-tenant strategy is the discipline; the benefit is that operations scale linearly with the busy tenants, not with the total tenant count.

### 5.2 Specialised Per-Tenant Optimisations

For very large tenants (Enterprise tier with dozens of branches), the team has selectively introduced partial indexes scoped to specific tenants:

```sql
-- For the largest enterprise tenant
CREATE INDEX idx_job_cards_enterprise_a_open
ON job_cards (status, branch_id, created_at DESC)
WHERE garage_id = 'enterprise-a-uuid'
  AND status IN ('Estimate', 'Approved', 'In Progress', 'QC', 'Ready');
```

This pattern is reserved for cases where (a) the tenant's workload is materially different from the median tenant and (b) the index size is justified by query frequency. It is documented per tenant.

### 5.3 Table Partitioning by Tenant — Not Yet

PostgreSQL's declarative partitioning could partition the largest tables by `garage_id`. The team has assessed this and decided against, for now, because:

- The number of tenants (currently 800+, projected 5,000 by 2027) is too high for partition-per-tenant (Postgres degrades past ~1,000 partitions).
- Hash partitioning by `garage_id` is feasible but adds operational complexity (DDL is harder, certain index types are not allowed on partitioned tables).
- The current tenant-scoped index strategy meets the latency targets without partitioning.

The team revisits this decision quarterly. The trigger for adopting partitioning would be `job_cards` or `audit_logs` crossing ~500 million rows.

### 5.4 Row-Level Security (RLS)

For defence in depth, the most security-critical tables have RLS policies that enforce the tenant filter at the database level:

```sql
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_invoices
ON invoices
USING (garage_id = current_setting('app.current_garage_id')::uuid);
```

The application sets `app.current_garage_id` at the start of every request via `SET LOCAL`. A bug in the application that forgot the tenant filter would still be blocked by the RLS policy — the query would return zero rows rather than leak across tenants.

RLS is not enabled on every table — the overhead is non-trivial and the application-layer enforcement is the primary control. It is enabled on the highest-risk tables: `invoices`, `payments`, `customers`, `vehicles`, `audit_logs`, `payroll_runs`, `employees`.

## 6. Vacuum and Autovacuum Tuning

### 6.1 Why Vacuum Matters

PostgreSQL's MVCC produces dead tuples on every UPDATE and DELETE. Without periodic vacuuming, dead tuples accumulate, tables and indexes bloat, the planner's statistics drift, and transaction ID wraparound becomes a real risk. Autovacuum exists to manage this automatically — but the default settings are tuned for small, low-write tables, not for SalisAuto's write-heavy workload.

### 6.2 The Autovacuum Equation

Autovacuum triggers on a table when:

```
n_dead_tuples > autovacuum_vacuum_threshold + autovacuum_vacuum_scale_factor * n_live_tuples
```

The default `scale_factor` of 0.2 means a 50-million-row table only triggers autovacuum after 10 million dead tuples accumulate — which is far too many. The team tunes per table:

```sql
ALTER TABLE audit_logs SET (
  autovacuum_vacuum_scale_factor = 0.01,
  autovacuum_vacuum_threshold = 10000,
  autovacuum_analyze_scale_factor = 0.005,
  autovacuum_analyze_threshold = 5000
);
```

For a write-heavy table, a 1% scale factor means autovacuum triggers when dead tuples reach 1% of live tuples — keeping bloat in check.

### 6.3 Autovacuum Worker Configuration

The cluster-level autovacuum settings:

```
autovacuum_max_workers = 6
autovacuum_naptime = 30s
autovacuum_vacuum_cost_limit = 2000
autovacuum_vacuum_cost_delay = 10ms
```

Six workers (up from the default three) allow concurrent vacuuming of multiple hot tables. The higher cost limit and lower cost delay make each worker more aggressive — appropriate for a server with provisioned IOPS.

### 6.4 Manual VACUUM for Targeted Tables

Some tables benefit from scheduled manual vacuum during low-traffic windows. The team's nightly cron at 03:00 KSA runs:

```sql
VACUUM (ANALYZE, VERBOSE) audit_logs;
VACUUM (ANALYZE, VERBOSE) job_card_history;
VACUUM (ANALYZE, VERBOSE) webhook_logs;
VACUUM (ANALYZE, VERBOSE) parts_movements;
```

`VACUUM` (not `VACUUM FULL`) returns space to the table; `VACUUM FULL` rewrites the table and requires an exclusive lock — only run during planned maintenance windows.

### 6.5 ANALYZE for Query Planner Statistics

`ANALYZE` updates the statistics that the query planner uses to choose query plans. Autovacuum runs ANALYZE alongside vacuum, but on tables with skewed data (e.g., `notifications.read_at` is mostly NULL with a long tail), the team increases the statistics target:

```sql
ALTER TABLE notifications ALTER COLUMN read_at SET STATISTICS 1000;
```

The default statistics target is 100; raising it to 1000 produces more accurate histograms at the cost of larger statistics tables.

### 6.6 Transaction ID Wraparound Monitoring

The DBRE monitors `pg_database.datfrozenxid` and per-table `relfrozenxid` to ensure autovacuum is keeping pace with transaction ID consumption:

```sql
SELECT
  datname,
  age(datfrozenxid) AS xid_age,
  current_setting('autovacuum_freeze_max_age')::int AS freeze_max_age,
  round(100 * age(datfrozenxid)::numeric / current_setting('autovacuum_freeze_max_age')::numeric, 2) AS pct
FROM pg_database
WHERE datname = 'salisauto_prod';
```

Above 80%, the DBRE is paged. Hitting the wraparound limit forces a single-user-mode emergency vacuum — an outage the team will not allow.

## 7. Replication and High Availability

### 7.1 The Topology

```
                ┌──────────────────┐
                │   Primary        │
                │   me-south-1a    │
                │   (writes here)  │
                └────────┬─────────┘
                         │ Streaming replication
                         │ (synchronous to one)
              ┌──────────┼──────────┐
              │          │          │
              ▼          ▼          ▼
        ┌─────────┐ ┌─────────┐ ┌─────────┐
        │ Standby │ │ Read    │ │ Read    │
        │ me-south│ │ Replica │ │ Replica │
        │  -1b    │ │   1     │ │   2     │
        │ (sync)  │ │ (async) │ │ (async) │
        └─────────┘ └─────────┘ └─────────┘
```

- **Primary** in `me-south-1a` accepts writes.
- **Synchronous standby** in `me-south-1b` is one synchronous replica — every commit waits for the standby's confirmation, ensuring RPO of zero for the standby.
- **Two read replicas** in `me-south-1c` are asynchronous — they may lag a few hundred milliseconds.

### 7.2 Synchronous vs Asynchronous Trade-offs

Synchronous replication has cost: every commit waits for the standby's WAL ack. On the local cross-AZ network, this is typically 1–3 ms — acceptable. Asynchronous replication is essentially free but can lose committed transactions if the primary fails before the WAL ships.

The compromise (`synchronous_commit = on`, `synchronous_standby_names = 'standby_b'`) gives the standby in `me-south-1b` RPO zero while the read replicas in `me-south-1c` remain async. A failover to the standby loses no data; the read replicas catch up after promotion.

### 7.3 Automatic Failover

The team uses Patroni for automatic failover orchestration:

- Each PostgreSQL instance runs alongside a Patroni agent.
- Patroni agents coordinate through etcd.
- Health checks run every two seconds.
- If the primary fails for thirty seconds, Patroni promotes the synchronous standby.
- The application's PgBouncer rediscovers the new primary through the Patroni REST API.

Failover time, measured in drills, is consistently under 90 seconds — comfortably under the 5-minute RTO.

### 7.4 Failover Drills

A failover drill runs monthly against the staging environment and quarterly against production (during a planned maintenance window):

1. The DBRE announces the drill.
2. Patroni's `patronictl switchover` initiates a controlled failover.
3. The application's PgBouncer is observed for reconnection.
4. End-to-end test traffic is verified.
5. The original primary is restored as the standby.
6. The post-drill review captures lessons.

## 8. Read Replicas for Reporting Workload

### 8.1 Why Separate Reporting

Reporting workloads — large aggregations, multi-table joins, exports — are different from OLTP workloads. A single reporting query can hold locks, consume CPU, and evict the buffer cache, degrading interactive performance for all tenants.

The team segregates reporting onto dedicated read replicas. The replicas are accessed via a separate connection string (`DATABASE_URL_REPORTING`) wired into specific code paths:

- Power BI exports.
- Scheduled report runs.
- The `/api/reports/*` endpoint family.
- The data warehouse ETL extraction.
- The materialised-view refresh process.

### 8.2 The Reporting Replica Configuration

The reporting replicas are configured with parameters that prioritise long-running query stability over OLTP-style fast-fast-fast:

```
max_standby_streaming_delay = 30s
hot_standby_feedback = on
work_mem = 256MB
maintenance_work_mem = 1GB
```

The increased `max_standby_streaming_delay` allows long-running queries to run without being killed by replication conflicts; `hot_standby_feedback = on` makes the primary's autovacuum aware of the replica's long-running snapshots, preventing the vacuum from removing rows still being read.

### 8.3 Read-Your-Writes Caveat

A request that writes to the primary cannot then read from a replica and expect to see the write. The team handles this by:

- The default is to read from the primary within a single request.
- Code that uses the reporting replica is explicit (`db.reporting.select(...)`).
- Read-after-write inconsistency in reports is acceptable — reports are bounded-staleness anyway.

### 8.4 Materialised Views on the Replica

Heavy reporting queries are pre-aggregated into materialised views, refreshed on a schedule. The materialised views live on the replica (refreshed via a query against the replica's view of the data):

```sql
CREATE MATERIALIZED VIEW reporting.daily_garage_revenue AS
SELECT
  garage_id,
  date_trunc('day', invoice_date) AS day,
  count(*) AS invoice_count,
  sum(total_amount) AS total_revenue,
  sum(vat_amount) AS total_vat
FROM invoices
WHERE invoice_status = 'PAID'
GROUP BY garage_id, date_trunc('day', invoice_date);

CREATE UNIQUE INDEX ON reporting.daily_garage_revenue (garage_id, day);

-- Refresh nightly
REFRESH MATERIALIZED VIEW CONCURRENTLY reporting.daily_garage_revenue;
```

`CONCURRENTLY` is required for production refresh (it does not lock the view against reads).

## 9. Connection Pooling With PgBouncer

### 9.1 Why PgBouncer

Each PostgreSQL connection costs roughly 10 MB of RAM plus process overhead. The default `max_connections = 200` is reasonable for a single application instance but becomes a ceiling when the application scales horizontally. PgBouncer multiplexes many application connections onto a small pool of database connections.

### 9.2 The Pooling Topology

```
   ┌─────────────────┐
   │  Application    │
   │  instances      │
   │  (1,000+ conns) │
   └────────┬────────┘
            │
            ▼
   ┌─────────────────┐
   │   PgBouncer     │
   │   (transaction  │
   │    pooling)     │
   │   pool_size=50  │
   └────────┬────────┘
            │
            ▼
   ┌─────────────────┐
   │  PostgreSQL     │
   │  primary        │
   │  (50 active     │
   │   conns)        │
   └─────────────────┘
```

### 9.3 Pool Modes

PgBouncer offers three pool modes:

| Mode | Connection released after | Use case | Trade-offs |
|---|---|---|---|
| Session | Client disconnect | Compatibility with all features | Highest connection use |
| Transaction | Transaction end | Most common production use | No prepared statements, session settings, etc. |
| Statement | Statement end | Maximum throughput | Many compatibility issues |

SalisAuto uses **transaction pooling**. The code avoids prepared statements at the connection level (Drizzle uses parameterised queries via the wire protocol, which is compatible) and avoids session-state-based features (no `SET LOCAL` outside a transaction; no `LISTEN/NOTIFY`).

### 9.4 PgBouncer Configuration

```ini
[databases]
salisauto_prod = host=primary-db.internal port=5432 dbname=salisauto

[pgbouncer]
listen_port = 6432
listen_addr = *
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
max_client_conn = 2000
default_pool_size = 50
reserve_pool_size = 5
reserve_pool_timeout = 3
server_lifetime = 3600
server_idle_timeout = 600
query_timeout = 30
query_wait_timeout = 10
client_idle_timeout = 0
```

### 9.5 Monitoring PgBouncer

PgBouncer exposes statistics via its admin database:

```sql
SHOW POOLS;
SHOW STATS;
SHOW SERVERS;
```

The `pgbouncer_exporter` scrapes these into Prometheus. The team alerts on:

- `pgbouncer_pools_cl_waiting` — clients waiting for a connection (saturation signal).
- `pgbouncer_stats_total_query_time_seconds` — to detect query slowdowns.
- `pgbouncer_servers_used` near `default_pool_size` — pool exhaustion signal.

### 9.6 The LISTEN/NOTIFY Edge Case

PostgreSQL's LISTEN/NOTIFY mechanism is incompatible with transaction-pool mode (notifications are session-bound). The team uses Redis pub/sub for cross-process notification (see `06_realtime_event_driven_architecture.md`); PostgreSQL is purely the durable store.

## 10. Slow-Query Monitoring and Tuning Workflow

### 10.1 The pg_stat_statements Extension

`pg_stat_statements` is enabled cluster-wide. It tracks every distinct query (normalised by parameter literal) with cumulative execution time, call count, and other metrics.

```sql
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
```

Configuration:

```
shared_preload_libraries = 'pg_stat_statements'
pg_stat_statements.max = 10000
pg_stat_statements.track = all
pg_stat_statements.track_utility = off
```

### 10.2 The Slow-Query Threshold

Queries over 100 ms are logged by the application's database wrapper:

```typescript
const start = process.hrtime.bigint();
const result = await db.execute(query);
const elapsedMs = Number((process.hrtime.bigint() - start) / 1_000_000n);

if (elapsedMs > 100) {
  logger.warn({
    query_name: queryName,
    duration_ms: elapsedMs,
    tenant_id: ctx.tenantId,
    rows: result.rowCount,
  }, 'Slow query');
}
```

The structured log feeds Loki; the warn-level slow-query log is alerted-on if rate spikes.

### 10.3 The auto_explain Extension

`auto_explain` automatically logs the query plan for slow queries:

```
auto_explain.log_min_duration = 1000ms
auto_explain.log_analyze = on
auto_explain.log_buffers = on
auto_explain.log_format = json
```

Queries over 1 second produce a complete EXPLAIN ANALYZE plan in the PostgreSQL log, which is ingested into Loki. The DBRE can pivot from a slow-query alert directly to the plan that the query produced in production.

### 10.4 The Tuning Workflow

```
Slow query identified (alert or weekly review)
       │
       ▼
Reproduce against staging with production-like data
       │
       ▼
EXPLAIN ANALYZE with BUFFERS — understand the plan
       │
       ▼
       ┌─────────────────────────────┐
       │ Possible fixes:             │
       │ 1. Add or modify an index   │
       │ 2. Rewrite the query        │
       │ 3. Denormalise              │
       │ 4. Cache the result         │
       │ 5. Accept (documented)      │
       └─────────────────────────────┘
       │
       ▼
Implement fix; verify against staging
       │
       ▼
Deploy; monitor production for regression
       │
       ▼
Close the ticket; record in the slow-query tuning log
```

The slow-query tuning log is a Markdown file in the repository (`docs/db-tuning-log.md`) that records every tuning intervention, the diagnosis, the fix, and the before/after metrics. It is the institutional memory of the database's performance evolution.

## 11. Backup, PITR, and Restore Drills

### 11.1 The Backup Topology

- **Continuous WAL archiving** to S3 (`me-south-1`), with cross-region replication to S3 (`eu-west-1`). Provides point-in-time recovery to any second in the retention window.
- **Daily base backups** via `pg_basebackup`, stored in S3 with 30-day retention.
- **Weekly logical dumps** via `pg_dump`, stored in S3 with 1-year retention; selectively restorable per table.
- **ZATCA-flagged tables** (invoices, invoice_lines, zatca_submissions) are backed up with 10-year retention to meet ZATCA's records rule.

### 11.2 PITR Procedure

A restore-to-point-in-time procedure:

1. Provision a fresh PostgreSQL instance with the same major version.
2. Restore the most recent base backup that pre-dates the target time.
3. Configure WAL streaming to replay archived WAL from S3.
4. Set `recovery_target_time` to the desired point.
5. Start PostgreSQL in recovery mode; wait for recovery to complete.
6. Promote.

Time to restore (measured in drills): 90 minutes for a full database to a point one hour ago.

### 11.3 Restore Drills

Restore drills run monthly against the staging environment:

- The DBRE picks a random target time in the last 24 hours.
- A fresh restore is performed end-to-end.
- The restored database is validated by checksums of key tables.
- The drill is timed; deviations from the 2-hour RTO are investigated.

Restore drills are non-negotiable. A backup that has never been restored is a backup that may not work.

## 12. Schema Migration Patterns at Scale

Backwards-compatible migration patterns are covered in `01_cicd_pipeline.md` § 8.5. This section covers the database-side execution detail.

### 12.1 Concurrent Operations

PostgreSQL allows several operations CONCURRENTLY (without blocking writes):

- `CREATE INDEX CONCURRENTLY` — used for all production index additions.
- `DROP INDEX CONCURRENTLY` — used for all production index removals.
- `REINDEX INDEX CONCURRENTLY` (Postgres 12+) — used for bloat-rebuild.

### 12.2 Adding a NOT NULL Constraint Safely

Adding `NOT NULL` to an existing column with a default requires a table scan and an exclusive lock — bad for production. The safe pattern:

```sql
-- Step 1: Add a CHECK constraint NOT VALID (instant)
ALTER TABLE invoices ADD CONSTRAINT invoices_customer_id_not_null CHECK (customer_id IS NOT NULL) NOT VALID;

-- Step 2: Validate the constraint in background (no lock)
ALTER TABLE invoices VALIDATE CONSTRAINT invoices_customer_id_not_null;

-- Step 3: Set the column NOT NULL (instant, because CHECK already validates)
ALTER TABLE invoices ALTER COLUMN customer_id SET NOT NULL;

-- Step 4: Drop the redundant CHECK
ALTER TABLE invoices DROP CONSTRAINT invoices_customer_id_not_null;
```

### 12.3 Foreign Key Constraints

`ALTER TABLE ... ADD FOREIGN KEY` requires a full table scan. The same `NOT VALID` / `VALIDATE` pattern applies:

```sql
ALTER TABLE invoices ADD CONSTRAINT fk_invoices_customer FOREIGN KEY (customer_id) REFERENCES customers(id) NOT VALID;
ALTER TABLE invoices VALIDATE CONSTRAINT fk_invoices_customer;
```

### 12.4 Backfilling Large Tables

Backfills (e.g., populating a new column based on data in another column) are run in batches to avoid long-running transactions:

```typescript
async function backfillJobCardPreferredLanguage() {
  let lastId = '00000000-0000-0000-0000-000000000000';
  while (true) {
    const result = await db.execute(sql`
      UPDATE job_cards
      SET preferred_language = (
        SELECT preferred_language FROM customer_settings WHERE customer_id = job_cards.customer_id
      )
      WHERE id IN (
        SELECT id FROM job_cards
        WHERE id > ${lastId} AND preferred_language IS NULL
        ORDER BY id
        LIMIT 1000
      )
      RETURNING id;
    `);

    if (result.rowCount === 0) break;
    lastId = result.rows[result.rowCount - 1].id;

    await sleepIfReplicationLagging();
  }
}
```

The `sleepIfReplicationLagging` step throttles the backfill if replication lag exceeds one second — keeping the read replicas in sync.

## 13. The Database On-Call Playbook

### 13.1 Common Sev-1 Scenarios

| Scenario | First action | Escalation |
|---|---|---|
| Primary unreachable | Verify Patroni failover initiated; PgBouncer reconnecting | DBRE manager if failover does not complete in 2 min |
| Replication lag spiking | Check primary for long-running transaction; check replica for replication conflict | DBRE manager if lag > 60 s sustained |
| Connection saturation | Verify PgBouncer pool stats; identify the source of the connection storm | DBRE manager + product engineer |
| Wraparound risk | Force VACUUM FREEZE on the lagging tables | DBRE manager + founder if outage required |
| Disk filling | Identify the table or WAL accumulation source; emergency vacuum | Cloud platform engineer if disk expansion needed |
| Corruption suspected | Take checksums; preserve evidence; consider restore | DBRE manager + Postgres support engagement |

### 13.2 Runbook Pointers

The full database runbooks live in `_TOPIC_FULL/23_operations_runbooks.md`. The on-call engineer's first action is always to open the runbook for the scenario; deviation is documented in the post-mortem.

## 14. Use Cases

### Use Case 1 — Index Tuning for Customer Search

The customer-search endpoint shows p95 latency of 850 ms — failing the SLO. EXPLAIN ANALYZE reveals a sequential scan on `customers` because the query filters on `LOWER(name) LIKE ?`. The DBRE adds an index `CREATE INDEX idx_customers_name_lower ON customers (garage_id, LOWER(name) text_pattern_ops)`. After deployment, p95 drops to 65 ms. The endpoint is back inside SLO.

### Use Case 2 — Vacuum Catch-Up on audit_logs

The audit_logs table grows by 200 inserts per second. Autovacuum's default schedule produces 40% bloat. The DBRE tunes the table's autovacuum settings (1% scale factor) and the table's bloat falls to 8% over the next two weeks. The associated indexes shrink by 30%, reducing the working-set memory.

### Use Case 3 — Failover Drill

The quarterly production failover drill is scheduled for Friday 03:00 KSA. The DBRE initiates `patronictl switchover`. The synchronous standby promotes within 12 seconds. PgBouncer reconnects within 30 seconds. End-to-end test traffic shows no transaction failures. Total drill time: 4 minutes. The post-drill review identifies one improvement: the PgBouncer reconnection logic could be slightly faster with a tuned `server_check_delay`.

### Use Case 4 — Power BI Export Isolating

A customer's Power BI extraction was running 40 minutes against the primary, consuming significant CPU and evicting the buffer cache. The team routes the extraction to the reporting replica via a separate connection string. The primary's CPU drops by 25% during the extraction window. The customer's interactive performance during the extraction returns to baseline.

### Use Case 5 — PITR for an Accidental Data Loss

A new product engineer runs a Drizzle migration against staging that mistakenly is configured against production. The migration drops a constraint and triggers a cascade delete that removes 2,000 rows from `job_card_history`. The on-call DBRE: (a) immediately disables the application from writing to the affected tables, (b) provisions a fresh PostgreSQL instance, (c) restores from the base backup plus WAL to the point 60 seconds before the migration, (d) copies the affected rows from the restored instance back to production, (e) re-enables writes. Total data-loss window: 12 minutes. Post-mortem produces three controls: production DATABASE_URL is no longer accessible from local dev environments, the Drizzle CLI requires an explicit `--prod-confirm` flag, and migration test cases against staging are required before any production schema change.

## 15. Related Topics

- `00_theme_overview.md` — Operational SLA context.
- `01_cicd_pipeline.md` — Migration patterns and deploy coordination.
- `02_observability_architecture.md` — Database metrics and alerting.
- `04_caching_strategy.md` — Reducing database pressure via Redis.
- `05_search_architecture.md` — Search architecture decisions (FTS vs Meilisearch).
- `08_infrastructure_as_code.md` — PostgreSQL infrastructure as code.
- `_TOPIC_FULL/29_data_model.md` — Canonical data model reference.
- `_TOPIC_FULL/23_operations_runbooks.md` — Database backup and DR procedures.

## 16. Sources

- *PostgreSQL 16 Documentation* (2024–2025).
- Drepper, Ulrich. *PostgreSQL Performance Tuning.* Multiple PGCon talks 2018–2024.
- Markus Winand. *Use the Index, Luke.* https://use-the-index-luke.com (continuous reference).
- Petr Jelínek. *Postgres replication internals.* PostgresOpen 2022.
- Patroni documentation (2025).
- PgBouncer documentation (2025).
- pg_stat_statements documentation (2025).
- Internal: `_TOPIC_FULL/29_data_model.md`.

## 17. Audiences

- **DBRE / Database engineers** — primary owners.
- **Backend engineers** — query-construction discipline.
- **SRE engineers** — operational interfaces.
- **Platform architects** — capacity planning and topology evolution.
- **Security architects** — data-residency and isolation review.
- **Enterprise prospects** — technical-trust evidence.
