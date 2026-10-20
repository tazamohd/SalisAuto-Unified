# Recovery Priority Framework — SalisAuto / SLIS-GMS

## Executive Summary

When recovery resources are constrained — engineering attention, on-call capacity, cloud spend, vendor coordination — the decisions about what to recover first, second, and last are consequential. The Recovery Priority Framework establishes a tiered classification of systems and services, the decision criteria that drive prioritization, the trade-offs that recovery leadership is empowered to make in real time, and the escalation paths when those trade-offs cross authority thresholds. The framework integrates with the Business Impact Analysis (BIA), service catalogue (Doc Theme 11/25), and DR runbooks. The result: predictable, defensible recovery sequencing during constrained events and a shared organizational understanding of what matters most.

## Table of Contents

1. Tiered Classification
2. Decision Criteria
3. Sequencing Rules
4. Authority and Escalation
5. Integration with BIA and DR
6. Periodic Review
7. Use Cases

## 1. Tiered Classification

SalisAuto systems and services are classified into four tiers based on business criticality:

| Tier | Definition | Example Services | RTO Target | RPO Target |
|---|---|---|---|---|
| Tier 0 | Mission-critical; immediate revenue/regulatory impact | Payment flow, ZATCA submission, B2B Parts checkout | 1 hour | 15 min |
| Tier 1 | Critical; material business impact within 4 hours | SLIS-GMS platform, inspection report generation, identity | 4 hours | 1 hour |
| Tier 2 | Important; impact builds over 24-72 hours | OEM data feeds (most), B2B catalog browse, customer support tooling | 24 hours | 4 hours |
| Tier 3 | Standard; impact tolerable for several days | Analytics, internal admin tools, marketing tools | 5 business days | 24 hours |

```
   Recovery Tier Pyramid
   
                +---------+
                | Tier 0  |  ~6 services    1-hr RTO
                +---------+
              +-------------+
              |   Tier 1    |  ~12 services  4-hr RTO
              +-------------+
            +-----------------+
            |     Tier 2      |  ~28 services 24-hr RTO
            +-----------------+
        +---------------------+
        |       Tier 3        |  ~40 services 5-day RTO
        +---------------------+
```

Every system in the catalogue has an assigned tier. New services receive a provisional tier at design that is reviewed at production launch and re-confirmed annually.

## 2. Decision Criteria

Tier assignment uses a multi-factor decision matrix:

| Factor | Weight | Examples (high to low) |
|---|---|---|
| Revenue impact per hour | 25% | Direct transaction processing > engagement-supporting > internal |
| Regulatory exposure | 20% | ZATCA, PDPL real-time obligations > reporting > informational |
| Customer safety/trust | 20% | Identity & payment > primary service delivery > convenience |
| Recovery dependency | 15% | Foundational services > dependent services |
| Reputational sensitivity | 10% | High-visibility services > internal |
| Recoverability | 10% | Cost of partial vs full recovery; reversibility |

Recovery dependency deserves special note: a Tier 0 service that depends on a Tier 2 component recovery would be blocked. The dependency graph promotes the dependent components to effective Tier 0 for recovery purposes. The framework maintains a dependency-aware recovery sequence.

## 3. Sequencing Rules

During a major recovery event, sequencing follows defined rules:

**Rule 1 — Foundations first.** Foundational services (identity, network, data platform) recover before dependent services regardless of tier label.

**Rule 2 — Tier order within independent groups.** Within independent dependency groups, recovery proceeds Tier 0 -> Tier 1 -> Tier 2 -> Tier 3.

**Rule 3 — Customer-visible before internal.** Within a tier, customer-visible services are sequenced ahead of internal services unless safety or compliance requires otherwise.

**Rule 4 — Parallelism where possible.** Independent recovery streams run in parallel; sequential constraints applied only where shared resources or dependencies require it.

**Rule 5 — Validation before next step.** Each recovered service is validated (health checks, smoke tests) before declaring restoration. False positives that lead to dependent recovery on a broken foundation extend total recovery time.

**Rule 6 — Communicate at each milestone.** Status page and stakeholder updates at each recovered tier.

```
   Typical Recovery Sequence (multi-tier event)
   
   T+0      Declaration, IC + recovery commander engaged
   T+0:15   Foundations triage (identity, network, data)
   T+1:00   Tier 0 services recovery initiated
   T+1:30   Tier 0 services validated
   T+2:00   Tier 1 services recovery initiated (parallel)
   T+4:00   Tier 1 services validated
   T+4:30   Tier 2 recovery initiated
   T+24:00  Tier 2 services validated
   T+48:00  Tier 3 recovery completed
```

## 4. Authority and Escalation

Recovery decisions sit with the Recovery Commander, a role distinct from the Incident Commander. The Recovery Commander:

- Sequences recovery activities consistent with the framework
- Allocates engineering and operational resources
- Decides on acceptable RPO trade-offs (e.g., accept 30 minutes data loss to save 90 minutes recovery time, where business permits)
- Escalates trade-offs that cross authority thresholds

| Trade-off Type | Recovery Commander Authority |
|---|---|
| Sequence within a tier | Full |
| Defer Tier 3 indefinitely | Full |
| Accept RPO drift beyond target (within tier defaults) | Full |
| Cross-tier sequencing override (Tier 1 before Tier 0) | EXCO sponsor |
| Accept regulatory deadline breach | EXCO + CEO |
| Customer-visible degradation beyond stated SLA | EXCO sponsor |
| Spend authorization beyond delegated limit | CFO |

Escalation paths are pre-rehearsed in tabletop exercises (Doc 24). Decisions and rationale are logged in real time for the eventual PIR.

## 5. Integration with BIA and DR

The Recovery Priority Framework is the operational expression of the BIA. The BIA establishes Maximum Tolerable Period of Disruption per service; the framework converts those into actionable recovery sequencing.

```
   Inputs to Framework            From which artifact
   ----------------------------------------------------
   Service list                   Service Catalogue (ISO 20000)
   RTO/RPO targets                BIA
   MTPD                           BIA
   Dependency graph               CMDB + architecture docs
   DR procedures                  DR Runbooks (per service)
   Communication requirements     Comms Playbooks (Theme 12 Docs 21, 22)
```

DR runbooks per service align to tier expectations. A Tier 0 service runbook must demonstrate a 1-hour RTO capability under realistic exercise conditions. Where a runbook cannot meet the tier target, either the runbook is improved or the tier is reconsidered (the latter requires explicit risk acceptance documented under Doc Theme 10/24).

## 6. Periodic Review

The framework is reviewed:

- **Quarterly.** Tier list reviewed for new services and material changes; dependency graph updated.
- **Annually.** Full review of tier criteria, weights, and authority matrix in line with strategic priorities and risk appetite.
- **Event-triggered.** After any major recovery event, framework is reviewed against actual experience; lessons feed updates per Doc 23.

Reviews are co-led by the Head of Service Management and the Head of Risk, with sign-off by the COO. Material changes are presented to the Risk Committee.

```
   Review Inputs              Review Outputs
   ----------------          ---------------
   New services launched     Updated tier list
   Retired services          Updated dependency graph
   PIR lessons               Updated authority matrix
   BIA refresh               Updated RTO/RPO targets
   Risk appetite changes     Updated criteria weights
   Strategic priorities      Communication updates
```

## 7. Use Cases

**Use Case A — Constrained-Resource Recovery Decision.** A major cloud region outage limits engineering bandwidth. Recovery Commander applies framework: foundations (identity, data platform) first; Tier 0 services (payment, ZATCA submission, B2B checkout) next, in parallel. Tier 2 deferred. Customer comms updated as each tier validates. Total recovery time 4.5 hours; Tier 0 services restored at 1:45. Post-event review confirms framework guided sequencing well; one minor refinement: identity component should be explicitly listed as Tier 0 (currently Tier 1 but a hard dependency for all Tier 0 services). Update applied.

**Use Case B — RPO Trade-off During Database Corruption Event.** Customer data store affected. Two options: restore to last 15-min checkpoint (RPO 15 min) but 6-hour rebuild, or restore to last 4-hour snapshot (RPO 4 hours) with 90-minute rebuild. For the affected service (Tier 1), RPO target is 1 hour. Recovery Commander escalates trade-off to EXCO sponsor (per matrix). Decision: accept RPO drift to 4 hours to reduce recovery time, given B2B customers' visibility preferences and ability to re-input recent data. Decision logged. Customer comms transparently explain partial data restoration to affected accounts. PIR confirms decision was correct given facts known at the time.

**Use Case C — Tier Promotion After Strategic Shift.** B2B Parts checkout has been Tier 0 historically. Strategy shift in 2026 prioritizes B2C driver app for revenue diversification. Annual framework review promotes one of the driver app services from Tier 1 to Tier 0 based on revenue impact growth. DR runbook updated to meet 1-hour RTO. Functional drill confirms capability within 90 days of tier change. Updated dependency map identifies one shared component that now must support combined Tier 0 load — infrastructure investment approved.

## Related Topics

- Theme 12 / Doc 21: Third-Party Outage Communication
- Theme 12 / Doc 22: Corporate Communications During Crisis
- Theme 12 / Doc 23: Aftermath Lessons Documentation
- Theme 12 / Doc 24: Resilience Testing Plan
- Theme 11 / Doc 25: ISO 20000 ITSM Audit Prep
- Theme 10 / Doc 21: Business Continuity Risk
- Theme 10 / Doc 22: Supply Chain Risk Assessment

## Sources

- SalisAuto Business Impact Analysis 2025
- SalisAuto Service Catalogue
- DR Runbook Repository
- ISO 22301:2019 (RTO/RPO/MTPD framework)
- ISO 20000-1:2018 (service continuity)

## Audiences

- Recovery Commanders
- Incident Commanders
- Service Owners
- Engineering and Operations Leadership
- EXCO
- Risk Committee
- BIA Owners
- Internal Audit
- Board Audit & Risk Committee (annual review)
