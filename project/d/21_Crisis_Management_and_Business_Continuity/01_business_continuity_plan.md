# Business Continuity Plan

| | |
|---|---|
| **Audience** | Founder, Tech Lead, Ops, Finance, CS leadership, incident commanders |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_disaster_recovery_strategy.md](02_disaster_recovery_strategy.md), [03_crisis_communications_playbook.md](03_crisis_communications_playbook.md), [04_tabletop_exercise_library.md](04_tabletop_exercise_library.md), [../22_Exit_Strategy_and_Succession_Planning/03_key_person_risk_and_continuity.md](../22_Exit_Strategy_and_Succession_Planning/03_key_person_risk_and_continuity.md) |

## Summary

The Business Continuity Plan (BCP) keeps SALIS AUTO available for customers and functional for staff under any reasonably foreseeable disruption: outage, ransomware, payment-rail failure, office incident, regulator action, or key-person loss. It defines recovery objectives per service, the backup strategy, high-level recovery procedures, key-person and vendor contingencies, drills, insurance, and the compliance obligations that bind the plan.

## Definitions and targets

| Term | Meaning | Core-service target |
|---|---|---|
| RPO (Recovery Point Objective) | Maximum data loss measured in time | 5 minutes (database WAL streaming) |
| RTO (Recovery Time Objective) | Maximum time to restore service | 4 hours |
| MTPD (Maximum Tolerable Period of Disruption) | Outer limit before existential damage | 24 hours |

## Scope

Production application availability; data integrity (customer data, ZATCA archive, financial records); critical operations (CS, support, finance close); key personnel; office and facilities; vendor and supplier failure; communications during disruption.

## Critical service inventory

| Service | RPO | RTO | MTPD | Owner |
|---|---|---|---|---|
| Application (web and API) | 5 min | 4 h | 24 h | Tech Lead |
| Database (PostgreSQL) | 5 min | 2 h | 12 h | Tech Lead |
| Object storage (PDFs, photos) | 1 h | 4 h | 24 h | Tech Lead |
| ZATCA signer | 0 | 1 h | 8 h | Tech Lead |
| Payment integration | n/a | 2 h | 12 h | Tech Lead |
| Customer portal | 5 min | 4 h | 24 h | Tech Lead |
| Email, SMS, WhatsApp | n/a | 2 h | 12 h | Tech Lead |
| Internal SSO | n/a | 4 h | 24 h | DevOps |
| CRM | n/a | 8 h | 48 h | Ops |
| Billing | n/a | 8 h | 48 h | Ops and Finance |

## Backup strategy

| Asset | Method |
|---|---|
| Database | WAL streaming to an in-region replica; nightly base backup; monthly cold archive |
| Object storage | Cross-zone replication; lifecycle to cold storage after 90 days |
| ZATCA signed XML | Cold archive, 10-year retention, separate KMS key |
| Configuration and infrastructure-as-code | Git-versioned plus mirrored bucket |
| Secrets | Vault with a sealed-key recovery procedure; never in documents |
| Endpoint data | Not authoritative; staff restore from cloud SaaS |

Restore drills: full database restore to staging with timing at least annually; quarterly restore success target 4 of 4.

## Recovery procedures (high level)

| Scenario | Response |
|---|---|
| Database primary failure | Promote replica; fail over DNS; verify; postmortem |
| Region outage | Activate warm standby in the alternate region; promote replica; switch DNS; communicate |
| Ransomware on infrastructure | Isolate; restore from immutable backups; rebuild from IaC; rotate all secrets |
| ZATCA signer compromise | Revoke certificates; rotate keys; queue invoices; communicate that no invoice is lost |
| Payment partner outage | Switch to secondary provider; reconcile; communicate |
| Messaging provider outage | Switch WhatsApp/SMS to secondary provider |
| Office incident | Activate remote-work default; comms tree; insurance contact |

Each scenario has a detailed runbook (see [02_disaster_recovery_strategy.md](02_disaster_recovery_strategy.md)).

## Communication during disruption

- **Internal.** War-room channel auto-created on declaration; incident commander appointed (default Tech Lead, escalating to Founder); 30-minute updates during active disruption; all-hands note at start, every 4 hours, and at resolution.
- **External.** Status page within 15 minutes of a detected Sev-1; customer email and WhatsApp templates in Arabic and English; regulator notification per PDPL and sector rules; press response only if scope warrants, per the crisis playbook.

## Key-person continuity

- Every lead has a documented deputy.
- At least two people hold each critical credential, Vault-protected.
- A legal directive names decision authority for a 30-day Founder absence.
- Recruiter pipeline kept warm for every lead role even when filled.

Detail in [../22_Exit_Strategy_and_Succession_Planning/03_key_person_risk_and_continuity.md](../22_Exit_Strategy_and_Succession_Planning/03_key_person_risk_and_continuity.md).

## Vendor failure plans

Two payment providers contracted with switchable routing; two messaging providers; two cloud-region options identified with staging readiness until a switch is tested; email relay with a Saudi fallback; export procedures documented for critical SaaS (CRM, billing) with alternatives evaluated.

## Office and facilities

Hybrid by default with full remote tested; MDM-managed laptops with a spare pool at 10% of headcount; insurance plus an alternate co-working space contracted from year one.

## Drills

| Drill | Cadence |
|---|---|
| One runbook executed end to end | Quarterly |
| Region-failover tabletop with leads | Annually |
| Full database restore to staging, timed | Annually |
| Ransomware tabletop | Annually |
| Tabletop program (four scenarios plus one rotating) | Quarterly, see [04_tabletop_exercise_library.md](04_tabletop_exercise_library.md) |

Every drill produces a debrief and an improvements queue tracked to closure.

## Insurance

Property and business interruption; cyber liability with extortion and regulator-penalty cover where insurable; errors and omissions / professional indemnity; directors and officers; travel and basic medical where mandated. Renewed annually and tracked against headcount and revenue.

## Compliance crossovers

| Obligation | Rule |
|---|---|
| PDPL breach notification | 72 hours to SDAIA |
| ZATCA invoice retention | 10 years (signed XML); 5-year in-product archive |
| Audit trail | Immutable, hash-chained (blockchain-style SHA-256 service history) |
| Cyber baseline | NCA-ECC alignment |

## Customer-side continuity

Customer-facing runbooks for Sev-1 include actions the garage can take; "Plan B" workarounds exist for common partial outages (record payments manually, queue invoices for clearance); the status page is bilingual.

## KPIs

| KPI | Target |
|---|---|
| Sev-1 incidents per year | 0 ideal; 2 tolerable |
| Sev-1 RTO hit rate | 100% |
| Backup restore drill success | 4 of 4 quarterly |
| Tabletop completion | ≥ 1 per quarter |
| Postmortem actions completed within SLA | 100% |
| Insurance coverage gaps surfaced at renewal | 0 |

## Open items

- Confirm the production hosting topology (Docker Compose stack vs managed cloud regions) so RTO figures match reality `[to confirm]`.
- Confirm the standby region: wave-1 runbooks name Frankfurt, wave-2 names UAE `[to confirm]`.
- Name the deputy for every lead role.
