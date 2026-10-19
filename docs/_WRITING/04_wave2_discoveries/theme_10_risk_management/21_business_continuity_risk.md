# Business Continuity Risk — SalisAuto / SLIS-GMS

## Executive Summary

Business continuity risk at SalisAuto/SLIS-GMS encompasses the probability and impact of disruptions that prevent the organization from delivering its core services — vehicle inspections, parts marketplace transactions, garage management, and OEM data integrations. This document catalogs capability gaps across people, process, technology, and supplier dimensions; defines exercise frequency expectations aligned with Saudi NCA ECC and ISO 22301; and establishes vendor-side BC due diligence requirements. Current maturity is assessed at Level 2 (Defined) with a target of Level 4 (Quantitatively Managed) by Q4 2026. Key gaps: cross-trained staffing depth, supplier BC attestation coverage (currently 38%), and tabletop exercise cadence below quarterly minimum.

## Table of Contents

1. Scope and Definitions
2. Capability Gap Analysis
3. Exercise Frequency Framework
4. Vendor-Side Business Continuity
5. Governance and Reporting
6. Roadmap and Maturity Targets
7. Use Cases

## 1. Scope and Definitions

Business continuity risk (BCR) is distinct from disaster recovery risk: BCR addresses the organization's ability to continue delivering critical business services during disruption, while DR addresses technology recovery. For SalisAuto/SLIS-GMS, critical business services include: (a) garage operations workflow in SLIS-GMS, (b) B2B parts marketplace order processing, (c) inspection report generation, (d) OEM telematics ingest, (e) ZATCA e-invoicing submission, and (f) customer support response.

The Maximum Tolerable Period of Disruption (MTPD) is defined per service. For ZATCA submission, MTPD is 48 hours before regulatory penalty exposure becomes material. For B2B parts marketplace, MTPD is 4 hours before revenue impact exceeds SAR 50,000/hour during business windows. For garage SLIS-GMS, MTPD is 8 hours before booked appointments cascade into reschedule penalties.

Recovery Time Objective (RTO) and Recovery Point Objective (RPO) sit beneath MTPD and define technology targets. Business Continuity Plans (BCPs) define manual workarounds — paper-based job cards in garages, phone-based parts ordering, offline inspection forms — that bridge the gap between disruption onset and full service restoration.

## 2. Capability Gap Analysis

The capability gap analysis identifies areas where current BC capability falls short of required capability.

```
+---------------------------+---------+----------+---------+
| Capability                | Current | Required | Gap     |
+---------------------------+---------+----------+---------+
| Cross-trained ops staff   | 35%     | 80%      | -45 pts |
| Documented manual SOPs    | 60%     | 95%      | -35 pts |
| Tabletop exercise cadence | 1/yr    | 4/yr     | -3      |
| Supplier BC attestation   | 38%     | 90%      | -52 pts |
| Alternate site readiness  | Cold    | Warm     | -1 tier |
| Crisis comms templates    | 70%     | 100%     | -30 pts |
| BIA refresh frequency     | 18 mo   | 12 mo    | -6 mo   |
+---------------------------+---------+----------+---------+
```

**People gap.** Only 35% of operations roles have a cross-trained backup capable of performing the role with less than 4 hours of refresher. Critical single-points-of-failure include: ZATCA submission specialist (1 person), OEM data integration engineer (1 person), garage onboarding specialist (2 people, both Riyadh-based). Mitigation requires a deliberate cross-training program tracked in the people development plan with quarterly skill validation.

**Process gap.** Manual workaround SOPs exist for 60% of critical services but have not been validated through exercise for 70% of those documented. Validation requires the workaround to be performed end-to-end during a tabletop or live exercise within the last 12 months.

**Technology gap.** Alternate site is currently cold (infrastructure-as-code only, no warm standby). Warm tier requires pre-provisioned compute in jeddah-zone-1 with data replication lag <15 minutes. Estimated cost: SAR 180,000 annual run rate. Justified by avoidance of an estimated SAR 2.4M loss in a worst-case 72-hour primary site outage.

**Supplier gap.** Of 47 material suppliers, only 18 (38%) have provided BC attestation in the last 12 months. Target is 42 of 47 (90%), reached through contract amendment cycles and supplier scorecard pressure.

## 3. Exercise Frequency Framework

Exercise frequency must scale with criticality and risk volatility. The framework below mandates minimums by exercise type.

| Exercise Type | Frequency | Participants | Duration | Deliverable |
|---|---|---|---|---|
| Crisis tabletop | Quarterly | EXCO + IRT | 3 hours | After-Action Report |
| Functional drill | Semi-annual | Per-service team | 4-8 hours | Drill Report |
| Full simulation | Annual | All critical roles | 1-2 days | Simulation Report |
| Supplier coordination drill | Annual | Top 10 suppliers | 2 hours | Joint AAR |
| Crisis comms drill | Quarterly | Comms + EXCO | 1 hour | Comms timing report |
| BCP walkthrough | Per BCP, annual | BCP owner team | 2 hours | Walkthrough log |

The exercise calendar is published 90 days in advance, with scenarios drawn from the strategic risk register. No scenario is reused within 24 months. Scenarios should include both technology-driven (cloud region outage, ransomware) and non-technology (pandemic absence wave, supply chain failure, regulatory shock, key person loss) drivers.

Exercise outcomes feed three artifacts: (1) the AAR with rated findings (Critical/High/Medium/Low), (2) the BCP update log capturing changes made as a result, (3) the capability gap reassessment.

## 4. Vendor-Side Business Continuity

Vendor-side BC is a major exposure for SalisAuto/SLIS-GMS given dependencies on cloud providers, the OEM telematics integration partners, payment processors, and ZATCA gateway integrators.

```
                +-------------------+
                |   SalisAuto BC    |
                +---------+---------+
                          |
        +-----------------+-----------------+
        |                 |                 |
+-------v------+  +-------v-------+  +------v-------+
| Critical     |  | Important     |  | Routine      |
| Tier 1       |  | Tier 2        |  | Tier 3       |
+--------------+  +---------------+  +--------------+
| Cloud IaaS   |  | Analytics     |  | Travel       |
| ZATCA gateway|  | Email/comms   |  | Office supp. |
| Payment proc.|  | CRM platform  |  | Stationery   |
| OEM telemtry |  | HR systems    |  | Catering     |
+--------------+  +---------------+  +--------------+
| BC attest    |  | BC attest     |  | Self-attest  |
| annual + DR  |  | biennial      |  | optional     |
| evidence     |  | walkthrough   |  |              |
+--------------+  +---------------+  +--------------+
```

For Tier 1 suppliers, the contract must specify: (a) MTPD aligned with SalisAuto MTPD or better, (b) annual provision of BC attestation including DR test summary, (c) right to audit, (d) notification within 1 hour of declared incident affecting SalisAuto, (e) named BC contact 24/7.

For Tier 2 suppliers, the contract must specify BC attestation biennially and notification within 4 hours. Tier 3 suppliers self-attest at onboarding and at material contract renewal.

Supplier BC failures are the second-most-likely cause of MTPD breach according to the 2025 BIA. Concentration risk is monitored: no Tier 1 service may have single-supplier dependency without an executive-approved concentration risk acceptance, time-bounded, with a documented exit plan.

## 5. Governance and Reporting

The Business Continuity Steering Committee meets monthly, chaired by the COO. Standing membership: CIO, CISO, Head of Operations, Head of Risk, Head of Vendor Management. Standing agenda: exercise schedule status, BCP update log, capability gap trends, supplier attestation coverage, incident learnings.

Quarterly reporting to the Risk Committee includes:
- BCM Maturity Index (1-5 scale, target 4 by Q4 2026)
- MTPD breach incidents and near-misses
- Exercise coverage vs plan
- Critical supplier BC posture distribution
- Top 5 emerging continuity risks

Annual reporting to the Board Audit & Risk Committee covers material changes to the BC program, exercise outcomes, and resource adequacy.

## 6. Roadmap and Maturity Targets

```
2026 Q2:  Cross-training program launch, target 50% coverage
2026 Q3:  Warm alternate site for ZATCA + B2B Marketplace
2026 Q4:  Quarterly tabletop cadence established
2027 Q1:  Supplier attestation coverage >75%
2027 Q2:  ISO 22301 readiness assessment
2027 Q3:  Independent BC maturity audit
2027 Q4:  ISO 22301 certification (target)
```

## 7. Use Cases

**Use Case A — Ransomware on Garage SLIS-GMS.** A ransomware event encrypts garage management database. BCP invokes manual job-card workflow at 47 active garages. Cross-trained backup operations leads coordinate. Customers notified via SMS within 1 hour. RTO target 8 hours; MTPD 24 hours. Tabletop in Q1 2026 surfaced gaps in printed manual forms availability — now addressed by quarterly forms drop to each garage.

**Use Case B — OEM Telematics Vendor Outage.** Tier 1 supplier suffers regional outage. BC plan invokes cached last-known telematics state for 24-hour service window. Customers see "data freshness" indicator. Supplier joint AAR identifies that their DR test had not exercised the SalisAuto integration endpoint specifically — added to next year's joint drill.

**Use Case C — Key Person Loss (ZATCA Submission Specialist).** Sole specialist unavailable due to extended illness during month-end. Cross-trained backup steps in. Backup had performed the role during Q2 2026 cross-training rotation. Submission completes on time. Post-event review confirms cross-training program ROI.

## Related Topics

- Theme 10 / Doc 22: Supply Chain Risk Assessment
- Theme 10 / Doc 25: Risk Metrics Governance
- Theme 12 / Doc 24: Resilience Testing Plan
- Theme 12 / Doc 25: Recovery Priority Framework

## Sources

- SalisAuto Business Impact Analysis 2025 (internal)
- ISO 22301:2019 Business Continuity Management Systems
- Saudi NCA Essential Cybersecurity Controls (ECC-1:2018), Domain 2-13
- SAMA Business Continuity Framework guidance
- Internal BC Exercise AAR repository

## Audiences

- COO and Operations Leadership
- CIO / CISO
- Risk Committee
- Board Audit & Risk Committee
- Internal Audit
- BCP owners across all critical services
