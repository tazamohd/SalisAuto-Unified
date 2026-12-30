# Disaster Recovery

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-DR-001 |
| Type | Normative — entry point |
| Owner | 03 Integration & Release (facts) / 24 Documentation (structure) |
| Plan source of truth | [`system/business-continuity.md`](system/business-continuity.md) |
| Procedure source of truth | [`system/operations/backup-recovery.md`](system/operations/backup-recovery.md) §4 |
| Generated | No |
| Last verified | 2026-09-05 against `7d83317a` |

Related: [Backup and Restore](BACKUP_RESTORE.md) · [Operations](OPERATIONS.md) · [Incident response](system/incident-response.md)

> This is the entry point required by the release documentation set. The full
> Business Continuity Plan — risk scenarios, minimum viable service tiers,
> geographic redundancy and Saudi data-residency constraints — is in
> `system/business-continuity.md` and is not restated here.

---

## 1. Objectives

Committed in `system/business-continuity.md` §2:

| Objective | Target |
|-----------|--------|
| Recovery Point Objective (RPO) | 1 hour |
| Recovery Time Objective (RTO) | 4 hours |
| Maximum Tolerable Downtime (MTD) | 8 hours |

**These are commitments, not measurements.** Nothing in this repository
currently measures achieved RPO or RTO, and no drill has demonstrated the
4-hour RTO. Until a drill does, the targets are aspirations — see §4.

---

## 2. Scenarios covered by the plan

`system/business-continuity.md` §3 covers database failure, hosting provider
outage, payment gateway outage, ZATCA service unavailability and key personnel
loss.

### What this system adds to those scenarios

| Scenario | System-specific behaviour |
|----------|---------------------------|
| Database unavailable | `/ready` returns 503 and `/health` still returns ok. Liveness must not be pointed at `/ready`, or every healthy container restarts during the outage |
| Integration unavailable | Returns `external_dependency_unavailable` (503), not 500. The service is fine; the integration is not. Clients should say the feature is unavailable |
| OTP transport unavailable | Refuses visibly rather than returning a cheerful 200 for a message that was never sent — see [Notifications](NOTIFICATIONS.md) |
| Partial write during failure | Every request runs in one transaction, and a mutation shares that transaction with its audit row. A crash rolls back; it does not half-apply |
| Suspected isolation failure | Treat as P0. Preserve the audit log. Do not attempt a cleanup that writes to it — it is append-only and the write will be refused |

---

## 3. Recovery sequence

1. Declare the incident and start the clock against RTO.
2. Establish what is actually down: process, database, integration, or
   platform. `/health` and `/ready` separate the first two.
3. If data loss is possible, stop writes before attempting repair.
4. Restore per [Backup and Restore](BACKUP_RESTORE.md) §4.
5. Verify isolation on restored data (`rbac-lab`), not only that the service
   boots.
6. Walk one golden path before declaring service restored.
7. Record actual RPO and RTO achieved.
8. Post-incident review; every fixed defect becomes a regression test.

Step 5 is not optional. A service that boots but has lost tenant isolation is a
worse outcome than one that is still down.

---

## 4. Readiness assessment

| Requirement | State |
|-------------|-------|
| Recovery objectives defined | Yes |
| Risk scenarios documented | Yes |
| Backup schedule defined | Yes — daily dump kept 30 days (owner decision, 26 December 2026) |
| Restore procedure documented | Yes |
| **Restore drill executed and recorded** | **No** |
| **RTO demonstrated** | **No** |
| Alerting on failure | **No** — see [Observability](OBSERVABILITY.md) |
| API deployment manifest | **No** — see [Deployment](DEPLOYMENT.md) |
| Rollback procedure | **No** |

The last five rows are release blockers. Disaster recovery cannot be certified
from a plan alone; it is certified by a drill whose result is recorded.
