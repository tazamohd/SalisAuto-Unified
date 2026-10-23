# Data Corruption Recovery Tabletop

## Executive Summary

Data corruption — distinct from data loss or ransomware — is the silent failure mode of every database-backed business. A subtle schema bug, a bad migration, a faulty storage device, or a partial replication tear can leave production with data that *looks* fine but contains material errors propagating through reports, invoices, work orders, and customer-facing records. For SalisAuto and SLIS-GMS, this is high-impact: fleet records, parts inventory, service histories, and warranty claims must be exact. This playbook covers detection, point-in-time recovery (PITR), validation, and a customer-by-customer impact triage process tested annually.

## Table of Contents

1. Corruption Taxonomy: What We Are Defending Against
2. Detection: How We Notice
3. The PITR Architecture and Capabilities
4. Decision Tree: Rollback, Repair, or Replay
5. Validation and Reconciliation
6. Customer Impact Assessment Workflow
7. Tabletop Scenario and Walkthrough
8. Use Cases, Related Topics, Sources, Audiences

## 1. Corruption Taxonomy

We distinguish six failure modes — each has different detection and recovery paths:

| Type | Cause | Example | Detection Window |
|---|---|---|---|
| Logical (app bug) | Faulty code commits bad values | Migration sets all `status='active'` | Hours to weeks |
| Logical (operator) | Bad SQL, fat-finger update | `UPDATE` without `WHERE` | Minutes to hours |
| Physical (storage) | Disk/SSD silent error | Bit-flip in page header | Hours to days |
| Replication tear | Async replica lag + failover | Stale data promoted | Minutes |
| Schema/Migration | Botched DDL change | Column type change loses precision | Minutes to days |
| Encoding | Charset / collation mismatch | Arabic stored as `???` | Days |

```
+---- Detection Latency Spectrum ----+
| Fast (minutes)    Slow (weeks)     |
|   |--------------------------|     |
| Replication    Logical bug         |
| Operator       Encoding            |
| Schema         Physical            |
+------------------------------------+
```

The hardest cases are slow-detection: by the time you notice, weeks of legitimate transactions are entangled with corrupted ones.

## 2. Detection: How We Notice

Layered detection is the only honest defense:

1. **Application-level invariants**: every service publishes "this should always be true" assertions checked nightly (e.g., `sum(invoice_line.amount) == invoice.total`).
2. **Database checksums**: Postgres `data_checksums = on`, Oracle DB_BLOCK_CHECKSUM, SQL Server PAGE_VERIFY=CHECKSUM. Detect physical corruption on read.
3. **Backup verification**: every backup gets restored to a scratch instance and checksummed; if checksum drifts unexpectedly, alarm.
4. **Replica drift monitor**: hash-based row sampling across primary + replicas; non-zero diff fires alert.
5. **Customer-reported anomalies**: tickets tagged `data-anomaly` get auto-triaged.
6. **Audit-trail diff**: compare ledger of writes against actual state.

Detection SLO: 95% of corruption events flagged within 24 hours; 99% within 7 days.

## 3. The PITR Architecture and Capabilities

Point-in-Time Recovery (PITR) is the foundation. For SLIS-GMS multi-tenant Postgres:

```
+-------- Primary --------+
|  WAL stream ---->  Archive (S3 KSA)
|  Streaming repl ----> Hot Standby (KSA-Riyadh)
|  Async repl --------> Warm Standby (KSA-Jeddah)
|  Daily base backup --> Object store (lifecycle 90d)
+-------------------------+
```

PITR window: 90 days. Within the window we can roll the entire database to any second. WAL is encrypted, segment-checksummed, archived every 60s.

Capabilities:

- **Full rollback** to T: restore base + replay WAL to T. Loses all post-T transactions.
- **Single-tenant rollback**: restore to a parallel instance at T, extract tenant rows, re-insert into production.
- **Single-table rollback**: same pattern, table-scoped.
- **Forensic snapshot**: clone to read-only, never re-attach to production.

```
+----------- PITR Decision Tree -----------+
|                                          |
|  Is corruption tenant-scoped?            |
|       |                                  |
|     YES -> Single-tenant rollback        |
|     NO                                   |
|       v                                  |
|  Is it isolated to a table/range?        |
|       |                                  |
|     YES -> Single-table rollback         |
|     NO                                   |
|       v                                  |
|  Is loss of post-T data acceptable?      |
|       |                                  |
|     YES -> Full rollback to T            |
|     NO -> Forensic + manual repair       |
|                                          |
+------------------------------------------+
```

## 4. Decision Tree: Rollback, Repair, or Replay

Three patterns, each with a default:

**Rollback** (best for fresh, narrow corruption): restore to PITR T just before corruption.

**Repair** (best for slow-detected logical corruption): keep production, run a SQL repair script derived from audit log or backup diff.

**Replay** (best for replication tears): re-apply missed transactions from upstream log to bring divergent replica back to truth.

Choice driven by:

| Factor | Favors Rollback | Favors Repair | Favors Replay |
|---|---|---|---|
| Detection latency | Low | High | Medium |
| Blast radius | Wide | Narrow | Narrow |
| Post-T txns valuable | No | Yes | Yes |
| Audit trail rich | NA | Yes | Yes |

## 5. Validation and Reconciliation

After recovery, *never* claim victory until validated:

1. Re-run all application invariants from §2.
2. Reconcile against external sources of truth: bank statements (cash), ZATCA e-invoicing logs (invoices), supplier confirmations (parts orders).
3. Hash-compare critical tables against backup.
4. Spot-check 30 random customer accounts end-to-end.
5. Sign-off by CTO + CFO before "all clear."

A validation checklist template:

```
[ ] Invariant suite green
[ ] ZATCA invoice ledger matches
[ ] Bank rec for affected period matches
[ ] Inventory count agrees with WMS
[ ] Sample customer audit (30 accounts)
[ ] Replica lag back to <5s
[ ] Customer notice approved (legal, comms)
[ ] CTO sign-off
[ ] CFO sign-off (if financials touched)
```

## 6. Customer Impact Assessment Workflow

Multi-tenant corruption demands a customer-by-customer view. The workflow:

```
Detect  -->  Quarantine writes  -->  Score impact per tenant
   |                                          |
   |                                          v
Comms triage <-- Tier customers by severity
   |
   v
Per-tenant notice + remediation offer
```

Tiering:

| Tier | Definition | Comms Path |
|---|---|---|
| T1 Critical | Financial / safety record altered | CSM phone within 4 hr |
| T2 High | Operational record altered | CSM email within 12 hr |
| T3 Medium | Cosmetic / non-financial | Bulk email 48 hr |
| T4 None | Verified unaffected | No proactive notice |

For T1/T2 we offer: corrected data export, free month of service, optional independent review. PDPL notification clock (72 hours) considered for any personal data scope.

## 7. Tabletop Scenario and Walkthrough

**Scenario**: At 02:00, a developer-run migration on `fleet_vehicles` table runs without `WHERE tenant_id=X` clause and overwrites the `odometer_reading` for 47,000 vehicles across 23 tenants. Detected at 08:14 by morning ops review.

Walkthrough (clock starts at 08:14):

```
T+0h00  Detection by ops dashboard alarm
T+0h05  Incident commander stood up (P1)
T+0h10  All write paths to fleet_vehicles paused (kill switch)
T+0h25  Forensic snapshot of current state taken
T+0h40  Decision: single-table rollback (clean PITR window)
T+1h00  Spin up parallel instance, restore to 01:55
T+1h45  Export pre-corruption table, validate row count
T+2h30  Re-apply 23 minutes of legitimate writes from WAL
T+3h15  Drop-and-swap atomic rename in production
T+3h30  Validation suite green
T+4h00  CSMs paged with tenant impact list
T+4h30  T1 customers (3) called
T+8h00  All T2/T3 customers notified
T+24h   Public post-mortem internally; legal review
```

Lessons logged: enforce mandatory `WHERE` linter on production DBs, require dual-control for mass updates, accelerate detection for odometer drift via anomaly detection.

## 8. Three Use Cases

**Use Case A: Bad Schema Migration.** A non-null default on a new column gets misapplied. The repair script (back-compute from audit log) saves us from a full rollback that would have lost 14 hours of legitimate data.

**Use Case B: Storage Bit-Flip.** A NAS device with failing memory produces silent corruption on `service_history` blocks. Postgres checksums fire. We rebuild from replica without customer impact.

**Use Case C: Cross-Tenant Encoding.** Arabic vehicle registration numbers begin saving as `?????` after a charset misconfiguration. Detected by customer. We use PITR on offending tenants, fix encoding, replay writes, communicate per the workflow.

## Related Topics

- `theme_12_dr_bcp_tabletop/06_ransomware_specific_playbook.md`
- `theme_12_dr_bcp_tabletop/07_data_breach_playbook.md`
- `theme_12_dr_bcp_tabletop/08_aws_region_outage_runbook.md`
- `theme_15_documentation_km/` (post-mortem templates)

## Sources

- Postgres documentation on WAL, PITR, checksums
- Google SRE Book chapter on data integrity
- Backblaze SSD/HDD reliability reports
- SalisAuto internal incident review 2025 H2
- Bryan Cantrill talks on systems failure modes

## Audiences

- SRE / DBA team (primary owners)
- Customer Success leadership
- CTO and CFO (sign-off authorities)
- Legal & compliance (PDPL clock)
- Engineering leads (prevention controls)
