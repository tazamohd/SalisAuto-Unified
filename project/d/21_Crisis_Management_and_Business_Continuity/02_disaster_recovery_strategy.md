# Disaster Recovery Strategy

| | |
|---|---|
| **Audience** | Tech Lead, DevOps and SRE, on-call engineers, security, Ops |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_business_continuity_plan.md](01_business_continuity_plan.md), [04_tabletop_exercise_library.md](04_tabletop_exercise_library.md), [../08_Deployment_Maintenance_DevOps](../08_Deployment_Maintenance_DevOps), [../09_Security_Compliance_and_Governance](../09_Security_Compliance_and_Governance) |

## Summary

This document sets the technical disaster recovery (DR) strategy for the SALIS AUTO platform: the architecture that makes recovery possible, the runbook catalogue, declaration authority, the standard structure every runbook follows, and the verification and failback discipline. It complements the BCP (business objectives) with engineering mechanics. Commands and credentials live in the runbooks in the engineering repository, not here.

## Recovery architecture

| Layer | Design |
|---|---|
| Application | Stateless API and web containers behind a reverse proxy (Caddy in the Compose stack); scale-out on the standby side during failover |
| Database | PostgreSQL (Neon or self-hosted pg) with WAL streaming to a replica; point-in-time recovery to a branch preferred over full restore |
| Cache and sessions | Redis; treated as rebuildable, sessions re-established on login |
| Object storage | Cross-region replicated buckets for invoice PDFs and photos |
| ZATCA signer | Isolated service with its own KMS key per region; certificate revocation procedure |
| Infrastructure as code | Both regions defined in IaC and kept in sync by CI |
| DNS | Health-checked failover records |
| Monitoring | Uptime Kuma in the Compose stack; external synthetics and paging for managed-cloud deployments |

Source note: the wave-1 runbooks describe a primary in Bahrain (me-south-1) with a warm standby in Frankfurt (eu-central-1); the wave-2 runbook names a UAE standby (me-central-1) with an 8-hour RTO and 1-hour RPO for regional outage. Data-residency commitments to Saudi customers favour an in-Kingdom or GCC standby; the decision is recorded as an open item.

## Runbook catalogue

| ID | Scenario | RTO target | Owner |
|---|---|---|---|
| RB-001 | Region outage: failover to standby region | 4 h core (8 h under regional conditions) | Tech Lead |
| RB-002 | Database corruption or wrong delete: point-in-time recovery | 2 h | Tech Lead |
| RB-003 | Key-person unavailability: succession activation | Same day | Founder / Ops |
| RB-004 | Ransomware on infrastructure | Restore from immutable backups; rebuild from IaC | Security |
| RB-005 | ZATCA signer compromise | 1 h | Tech Lead |
| RB-006 | Payment processor outage | 2 h | Tech Lead |
| RB-007 | Messaging provider outage | 2 h | Tech Lead |
| RB-008 | DDoS attack response | Mitigation within 30 min | Security |
| RB-009 | Data breach | Contain, notify SDAIA within 72 h | Security, Legal |
| RB-010 | Full office loss | Remote default same day | Ops |
| RB-011 | Critical vendor failure (CRM, billing) | 8 h | Ops |

## Standard runbook structure

Every runbook contains the same sections so responders never hunt for the next step:

1. Pre-conditions (what must already be true for the runbook to work).
2. Detection signals and their sources.
3. Decision tree (when to invoke, when to wait).
4. Declaration (who declares, who is paged, first status-page update within 15 minutes).
5. Containment.
6. Recovery steps with verification after each.
7. Verification (synthetic checks, tenant spot-checks, ZATCA clearance test).
8. Communication checkpoints tied to the crisis playbook ladder.
9. Stand-down criteria.
10. Post-incident review within 72 hours.
11. Failback plan, planned in calm, never executed under pressure.

## RB-001 region outage (summary)

Decision tree: if the issue is isolated to one availability zone, automatic zone failover handles it. If regional and likely to exceed 30 minutes, wait 15 minutes and reassess; if the provider's estimate exceeds one hour, invoke immediately. Recovery sequence: promote the database replica in the standby region; point IaC at the standby stack; switch DNS; scale application services to production size; re-enable the signing service with the standby-region key; warm caches; run verification. Communication: status page at 15 minutes, then every 30 minutes.

## RB-002 point-in-time recovery (summary)

Preferred path is a PITR branch to the minute before the corruption, validated in isolation, then swapped in. Fallback is a full restore from the nightly base backup plus WAL replay. Containment first: freeze writes to the affected tables where possible to limit divergence. Verification compares row counts and recent invoice IDs per tenant, then runs a ZATCA clearance test on a demo tenant.

## RB-004 ransomware (summary)

Isolate affected hosts; preserve forensic images; restore from immutable backups; rebuild every host from IaC; rotate all secrets and certificates including ZATCA credentials; re-issue sessions; notify per PDPL if personal data was reachable. Tabletop-tested annually.

## Break-glass access

- A separate, audited break-glass profile exists for incident commanders.
- Use is logged, alerts security, and expires automatically.
- At least two people can activate it; keys are Vault-protected.
- Every use triggers a post-incident review of the access itself.

## Verification standard

A recovery is complete only when all of the following pass:

- [ ] Login and dashboard load under 3 seconds for a demo tenant
- [ ] Job card create, invoice issue, and ZATCA clearance succeed on a demo tenant
- [ ] Customer portal tracking link resolves
- [ ] Payment test transaction succeeds on the active provider
- [ ] WhatsApp and SMS test messages deliver
- [ ] Scheduled report job runs
- [ ] Error rate and latency within SLO for 30 minutes
- [ ] Audit trail continuous across the incident window

## Failback

Failback is a planned change, not part of the emergency. Criteria: primary region healthy for 24 hours, data reconciled, change window announced, runbook rehearsed. Failback uses the same steps in reverse with a replica re-seeded from the active region.

## Testing cadence

| Test | Cadence |
|---|---|
| Restore drill to staging, timed | Annually (quarterly target in BCP KPIs) |
| Region failover game day | Twice yearly |
| Runbook end-to-end execution | Quarterly, rotating |
| Chaos experiments on non-production | Per engineering roadmap |
| Break-glass access test | Semi-annual |

## Metrics

| Metric | Target |
|---|---|
| Core RTO achieved in drills | ≤ 4 h |
| RPO achieved in drills | ≤ 5 min (database) |
| Runbooks reviewed in the last 12 months | 100% |
| Post-incident reviews within 72 h | 100% |
| Secrets rotated after any compromise scenario | 100% |

## Open items

- Confirm production topology and standby region; reconcile the two runbook sources `[to confirm]`.
- Confirm whether Neon branching (PITR) or self-managed PostgreSQL is in production, which changes RB-002 mechanics `[to confirm]`.
- Publish runbook IDs RB-004 to RB-011 in the engineering repository to match this catalogue.
