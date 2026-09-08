# Runbook Template

| | |
|---|---|
| **Audience** | DevOps, on-call engineers, tech lead, support tier 3 |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_sop_template.md`, `../Stage_H_Templates/02_release_checklist_template.md`, `/c/docs/_WRITING/01_briefs/23_operations_runbooks.md`, `/c/docs/_WRITING/_PROJECT_PLANS/29_business_continuity_disaster_recovery.md` |

## Summary
A runbook is the on-call action for one specific alert or scenario: what triggered it, how bad it is, how to confirm the cause, what to do, who to escalate to, and how to prove it is fixed. This template follows the knowledge management plan's definition of a runbook and the operational contract in the operations runbooks brief. The worked example is the "database unavailable" runbook.

## Purpose and when to use
Write a runbook for every alert that pages someone and for every recovery scenario in the business continuity plan. Review each runbook after it is used and at least quarterly (the quarterly backup restore drill on the first Monday of each quarter exercises the recovery runbooks).

## Fill-in structure

| Field | Entry |
|---|---|
| Runbook ID and title | |
| Trigger (alert name, threshold, or symptom) | |
| Severity (P1 to P4) and SLA clock | |
| Owner and on-call rotation | |
| Systems involved | |
| Last tested | |

### Sections
1. Symptoms: what the user and the monitor see.
2. Diagnosis: ordered checks with expected output.
3. Remediation: numbered steps with commands or console paths; each step states what to verify before continuing.
4. Escalation: who, when, and how.
5. Communication: internal channel, status page, customer notice rules.
6. Verification and closure: checks that prove recovery; incident record fields.
7. Prevention: follow-ups to reduce recurrence.

Never include credentials or connection strings; reference environment variables by name (for example `DATABASE_URL`, `SESSION_SECRET`).

## Severity reference (SALIS AUTO)
| Severity | Definition | Response target |
|---|---|---|
| P1 critical | Complete outage or critical functionality unavailable for all users (platform down, authentication failure, database unavailable) | Premium 2 h, Standard 8 h, Basic 24 h under the production SLA; internal target is immediate page |
| P2 | Major function degraded for many users | Premium 8 h, Standard 24 h, Basic 48 h |
| P3 to P4 | Minor or cosmetic | 1 to 5 business days by tier |

Alert thresholds on the reference deployment: CPU above 80%, memory above 800 MB, response time above 1,000 ms, error rate above 1%, active connections above 100.

## SALIS AUTO worked example: RB-002 database unavailable

| Field | Entry |
|---|---|
| Trigger | Readiness health endpoint fails database connectivity; error rate above 1%; uptime monitor returns non-200 |
| Severity | P1 |
| Owner | DevOps on-call; escalation to Tech Lead |
| Systems | PostgreSQL (Neon or the Compose Postgres service), Node/Express API, Redis sessions |
| Recovery objectives | Recent data loss: RTO 15 to 30 minutes, RPO under 1 minute (PITR). Complete database failure: RTO 1 to 2 hours. Partial corruption: RTO 30 minutes to 1 hour |

### 1. Symptoms
Users see login failures or blank dashboards; the basic health endpoint may still return 200 while the readiness endpoint fails; logs show connection refused or pool exhaustion.

### 2. Diagnosis (in order)
1. Check the readiness endpoint and the liveness endpoint. Readiness failing with liveness passing points at the database, not the process.
2. Check the database provider status page and the Compose container state.
3. Check active connections against the pool limit; a spike above 100 suggests a leak or a runaway query rather than an outage.
4. Check for a deployment in the last 30 minutes; a migration may have locked tables.
5. Check disk and memory on the database host if self-hosted.

### 3. Remediation
| Case | Steps |
|---|---|
| Provider outage | Confirm on status page; post internal notice; if outage exceeds 30 minutes, prepare failover per the disaster recovery plan (region failure RTO 2 to 4 hours) |
| Connection exhaustion | Restart the API process to reset the pool; identify the offending query from database statistics; block the endpoint temporarily if needed |
| Bad migration | Roll back the release per the release checklist; restore from the pre-migration backup if the migration is not backward compatible |
| Corruption or data loss | Restore using PITR to the last good timestamp (7-day free or 30-day paid retention), or the most recent daily manual export (90-day retention), weekly archive (1 year), or monthly archive (3 years) |

Verify after each step: readiness endpoint returns 200; a test login succeeds; a job card opens; an invoice renders with its QR.

### 4. Escalation
DevOps on-call at 0 minutes; Tech Lead at 15 minutes if unresolved; Founder and Head of CS at 30 minutes for customer communication; provider support ticket at first confirmation of provider fault.

### 5. Communication
Internal incident channel opened immediately; status page updated within 15 minutes; customer notice for Premium and Enterprise tenants if the outage exceeds 30 minutes, following the crisis tone rule (honest, time-bound, no minimising).

### 6. Verification and closure
All health endpoints green for 30 minutes; error rate under 1%; ZATCA queue drained with clearance success at or above 99.5%; incident record filed with timeline, root cause, and customer impact minutes for SLA credit calculation (5% / 10% / 15% by tier).

### 7. Prevention
Connection pool alerting; migration dry-run on staging with production-sized data; quarterly restore drill logged; multi-region failover on the roadmap per the vendor risk plan.

## Open items
- Confirm the current production database target (Neon serverless versus Compose Postgres) and the PITR retention purchased `[to confirm]`.
- Add the runbook IDs for the other alerts (memory, error rate, ZATCA queue backlog).
