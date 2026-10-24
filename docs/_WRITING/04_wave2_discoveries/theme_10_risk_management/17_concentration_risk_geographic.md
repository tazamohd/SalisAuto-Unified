# Geographic Concentration Risk — SalisAuto / SLIS-GMS

## Executive Summary
SalisAuto's operations are concentrated in Saudi Arabia, with the heaviest cluster in the Riyadh region. That concentration drives operating efficiency and brand density, but it creates exposure: a single regional disaster — flood, extended power outage, regional internet failure, civil disruption, or pandemic localized to a metro — can disproportionately disable revenue, fulfillment, and headquarters functions at once. This document maps our geographic concentration, models the disaster scenarios that matter, quantifies single-region exposure, and lays out the diversification, redundancy, and continuity moves that reduce single-region dependency without sacrificing the density advantages. The goal is not to abandon concentration but to be deliberate about which risks we hold and which we mitigate, and to have the playbook ready for the day we need it.

## Table of Contents
1. Geographic Footprint and Concentration Mapping
2. Disaster Scenarios — What Could Disable a Region
3. Single-Region Exposure Quantification
4. Mitigation Strategy and Diversification Moves
5. Cross-Region Continuity Architecture
6. Governance and Risk Limits
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. Geographic Footprint and Concentration Mapping
SalisAuto's footprint reflects historic growth and customer density. Today:

```
GEOGRAPHIC CONCENTRATION (illustrative weighting)

Region              HQ   Workshops   Warehouse   Revenue%   Headcount%
Riyadh region        ●       7           1          52%         58%
Eastern Province     ─       4           1          22%         18%
Western (Jeddah)     ─       3           ─          14%         12%
Other KSA            ─       3           ─           8%          6%
GCC outside KSA      ─       1           ─           4%          6%
```

The Riyadh cluster holds: corporate headquarters, primary data center / cloud control plane, principal warehouse, the largest workshop estate, and most of the senior leadership. A disruption in Riyadh affects revenue and operating capability simultaneously, with limited fallback.

The picture is worse when we layer dependencies:
- The ERP, CRM, and finance systems run from a single AWS region.
- The largest customer accounts have service teams co-located in Riyadh.
- The primary spare-parts inventory sits in one Riyadh-area warehouse.
- Specialist technicians are concentrated.

## 2. Disaster Scenarios — What Could Disable a Region
We model scenarios drawn from regional history and plausible futures.

**Natural events.**
- Flash flooding in Riyadh or Jeddah (precedent: significant 2021 and 2024 events; urbanization and drainage stress)
- Dust storm of extended duration, grounding logistics
- Heatwave exceeding workshop operating thresholds for 5-10 days
- Earthquake (low frequency in central KSA but non-zero in west / Tabuk region)

**Infrastructure failures.**
- Regional power outage > 24 hours (rare but precedented)
- Major fiber cut affecting metropolitan internet
- Cloud region outage (single-region service disruption)
- Water supply disruption affecting workshop operations

**Civil and security.**
- Localized civil disruption or large-event security closures
- Regional health emergency (pandemic localized to a metro)
- Major fire or explosion at adjacent facility forcing evacuation

**Logistics.**
- Port closure affecting Eastern Province imports
- Border crossing closures affecting GCC operations
- Fuel supply disruption

**Each scenario has differentiated reach.** A flash flood may disable two workshops in flood zones but leave others functional; a regional power outage takes everything; a cloud region outage hits IT but not physical operations.

```
SCENARIO IMPACT MATRIX (Riyadh region)

Scenario              Probability  Revenue Impact  HQ Impact  Recovery
Flash flood (mod)        Medium      -10%/2wk       Some       Weeks
Power outage 72h         Low         -40%/3d        Total      Days
Cloud region outage      Low-Med     -30%/2d        Heavy      Hours-days
Pandemic (local)         Low         -25%/8wk       Heavy      Months
Civil disruption         Low         -50%/1wk       Total      Days-weeks
Dust storm extended      Medium      -15%/1wk       Light      Days
```

## 3. Single-Region Exposure Quantification
We translate concentration into expected-loss estimates.

**Methodology.** For each scenario:
- Probability per year (range)
- Revenue at risk
- Duration of disruption
- Cost to recover
- Expected annual loss = probability × (revenue impact + recovery cost)

**Indicative output.**
| Scenario | P(yr) | Revenue impact (SAR M) | Recovery cost (SAR M) | EAL (SAR M) |
|---|---|---|---|---|
| Flash flood (Riyadh, moderate) | 0.15 | 8 | 2 | 1.5 |
| Power outage 72h | 0.05 | 25 | 1 | 1.3 |
| Cloud region outage | 0.08 | 15 | 0.5 | 1.2 |
| Pandemic (local metro) | 0.05 | 40 | 3 | 2.2 |
| Civil disruption (week) | 0.03 | 30 | 1 | 0.9 |
| Dust storm extended | 0.20 | 5 | 0.5 | 1.1 |

The portfolio expected annual loss is the sum of independent scenarios plus a correlation premium for cascading effects. The number sets the budget envelope for mitigation — we should invest up to that level if marginal cost of mitigation < marginal expected-loss reduction.

**Tail risk** — single year with two compounding events (flood + extended dust storm). Probability low but impact compounds. Captured in stress testing rather than EAL.

## 4. Mitigation Strategy and Diversification Moves
Mitigations are sorted by cost-effectiveness, not by exhaustiveness.

**Tier 1: low-cost / high-impact.**
1. Cross-region cloud DR — replicate critical systems to a second region; tested quarterly
2. Distributed inventory of fastest-moving parts to non-Riyadh warehouses (small holdings, big-impact SKUs)
3. Remote work capability with mandatory monthly drill (already partly in place post-pandemic)
4. Mobile workshop capability (parts truck + diagnostic kit) deployable from any region to substitute for a downed location
5. Cross-trained technician roster with documented willingness to travel

**Tier 2: medium-cost / structural.**
1. Second operational hub in Eastern Province with full workshop tooling (already in plan; accelerate)
2. Secondary warehouse with redundant fast-mover stock
3. Backup HQ space (shared / serviced office contract) with cold-standby workstations
4. Diversification of specialist talent across two regions
5. Multi-cloud (or multi-region cloud) architecture for tier-1 systems

**Tier 3: strategic.**
1. Expansion outside KSA — concentration is reduced as foreign revenue grows
2. Partnerships in non-Riyadh regions allowing temporary capacity transfer
3. Diversification of customer mix away from Riyadh-centric fleets

We are not seeking to eliminate concentration — Riyadh density is a competitive advantage — but to ensure that a regional disruption does not cause permanent damage or trigger SLA breaches across our largest accounts.

```
DIVERSIFICATION TIMELINE

Q3 2026  Cross-region cloud DR live; first multi-region test
Q4 2026  Distributed fast-mover parts inventory complete
Q1 2027  Eastern Province operational hub expanded; secondary warehouse
Q2 2027  Backup HQ space contracted; remote-work drill quarterly
Q4 2027  Multi-cloud tier-1; standby HQ ops handbook tested
2028     KSA non-Riyadh revenue > 35%; GCC outside KSA > 12%
```

## 5. Cross-Region Continuity Architecture
Continuity is more than DR — it is the operating model under stress.

**Command and control under regional disruption.**
- CEO / CRO can run a virtual command center from any location; tools and runbooks are not Riyadh-bound.
- Decision rights pre-authorized: regional GMs can spend up to defined thresholds without HQ approval for 72 hours.
- Communications: pre-published cascade lists; backup channel (separate SMS gateway, WhatsApp Business as fallback).

**Operations continuity.**
- Customer service desk fails over to Eastern Province team within 30 minutes.
- Workshop work redistribution: stranded customer vehicles transported (at our cost) to nearest functional workshop.
- Spare-parts redistribution from non-affected warehouses with pre-arranged logistics partners.

**IT continuity.**
- ERP and CRM RTO 4h, RPO 15min — supported by cross-region replication.
- Identity, email, collaboration on SaaS already multi-region by vendor design.
- File shares mirrored to cloud with versioning.
- Workstation rebuild from golden image within 2 hours.

**People continuity.**
- Family welfare check protocol activated by HR within first 6 hours.
- Cash advances available for displaced staff.
- Pre-arranged accommodation for relocated technicians.

## 6. Governance and Risk Limits
Concentration risk is monitored against explicit limits.

**Risk appetite limits.**
- No single region > 60% of revenue (currently Riyadh 52%; comfortable)
- No single workshop > 12% of revenue (largest currently 10%)
- No single building hosting > 40% of HQ headcount (currently 65% — over limit; remediation plan in place)
- Cloud region single-point of failure: closed by Q4 2026 (in flight)
- Inventory in single warehouse > 70% of fast-mover SKUs: closed by Q1 2027

**Reporting.** Concentration metrics in quarterly Risk Committee. Annual deep dive on geographic risk. Inclusion in board enterprise-risk report.

**Triggers for escalation.** Material change in regional risk profile (e.g., new flood-zone evidence, regulatory restructuring, security advisory) triggers re-evaluation outside the regular cycle.

```
RISK-LIMIT DASHBOARD (illustrative)

Metric                                  Limit    Current    Status
Revenue % single region                  60%      52%        Green
Revenue % single workshop                12%      10%        Green
HQ headcount % single building           40%      65%        Red - plan
Fast-mover SKUs single warehouse         70%      88%        Amber
Cloud tier-1 single-region SPOF          0        2 systems  Amber
```

## 7. Three Use Cases

**Use Case 1: Riyadh Flash Flood (Moderate).**
36 hours of intense rainfall floods two workshops in low-lying districts. Both close for 5 days for clean-up and electrical re-cert. Customers diverted to other Riyadh workshops within 90 minutes per pre-built call-tree; pickup-and-deliver for fleet vehicles activated. Revenue impact contained to 4% of monthly Riyadh take. Lessons fed into facility-siting checklist (no new workshop in flood zone without elevation engineering).

**Use Case 2: Cloud Region Outage 6 Hours.**
A multi-AZ regional service disruption in our primary region takes the ERP / CRM offline. Manual workshop check-in forms (pre-printed) bridge first 2 hours; after that DR failover to secondary region restores systems. Post-incident: order processing backlog cleared in 18 hours; no SLA penalties. Demonstrated the cross-region DR investment.

**Use Case 3: Pandemic Localized to Riyadh.**
Health authority imposes movement restrictions in Riyadh for 14 days. Eastern Province and Jeddah continue near-normal. Riyadh shifts to skeleton on-site staffing for safety-critical work; corporate functions remote (already practiced). Customer SLAs adjusted with proactive client comms; lost revenue partly recovered through deferred work post-restrictions. Surfaced opportunity: structural support of remote-capable roles.

## Related Topics
- Theme 12 — Climate disaster, pandemic, full office loss playbooks
- Theme 10 — Business resilience capability
- Operations — Site selection and BCP siting standards
- Strategy — Geographic expansion plan

## Sources
- ISO 22301 BCM
- KSA Civil Defense and climate-resilience guidance
- Internal: regional risk register, BIA outputs, site BCP plans

## Audiences
- Primary: CRO, COO, Real-Estate, IT/CIO
- Secondary: Regional GMs, Workshop directors
- Tertiary: Audit Committee, Board
