# Supply Chain Risk Assessment — SalisAuto / SLIS-GMS

## Executive Summary

The SalisAuto/SLIS-GMS supply chain spans three layered ecosystems: the B2B Parts Network (physical aftermarket parts suppliers, distributors, and logistics partners), the OEM Partner network (automotive manufacturers providing telematics, parts catalogs, warranty data), and the Cloud Vendor stack (IaaS, SaaS, communications). Each ecosystem presents distinct risk profiles, controls, and exposure metrics. This document establishes the assessment methodology, identifies the top concentration risks, and prescribes risk treatment for each tier. Current top risks: single-region cloud dependency for primary workloads, concentration on three OEM data feeds representing 71% of inspection automation value, and parts supplier geographic concentration in Riyadh/Jeddah corridors.

## Table of Contents

1. Scope of Supply Chain
2. Assessment Methodology
3. B2B Parts Network Risk
4. OEM Partner Risk
5. Cloud Vendor Risk
6. Concentration and Substitutability
7. Use Cases

## 1. Scope of Supply Chain

Supply chain risk assessment at SalisAuto/SLIS-GMS extends beyond traditional procurement to encompass any third party whose performance materially affects service delivery, regulatory compliance, financial position, or customer trust. The scope includes 247 active suppliers as of Q1 2026, segmented as:

- B2B Parts Network: 138 suppliers (aftermarket parts distributors, OEM-authorized parts dealers, logistics carriers, customs brokers)
- OEM Partners: 14 manufacturer relationships (data and warranty integrations)
- Cloud Vendors: 28 technology suppliers (IaaS, SaaS, payment processors, communications)
- Professional Services: 41 suppliers (legal, audit, consulting, staffing)
- Facilities and Operations: 26 suppliers (real estate, utilities, security, cleaning)

Of these, 53 are classified Tier 1 (critical), where service failure within 4 hours produces material business impact.

## 2. Assessment Methodology

The assessment methodology applies a six-factor model to each supplier:

```
   Risk Score = (Impact x 0.35) 
              + (Likelihood x 0.20) 
              + (Substitutability x 0.15) 
              + (Geographic risk x 0.10) 
              + (Financial health x 0.10) 
              + (Cyber/data risk x 0.10)
```

Each factor scores 1-5; total normalized to a 1-100 scale. Suppliers scoring >70 are flagged for enhanced due diligence and quarterly review. Scores 50-70 receive annual review. Below 50 receive triennial review unless service category mandates otherwise.

| Factor | Weight | Data Source |
|---|---|---|
| Business impact | 35% | BIA + revenue attribution |
| Disruption likelihood | 20% | Incident history, threat intel |
| Substitutability | 15% | Market analysis, switching cost |
| Geographic risk | 10% | Country risk indices, climate |
| Financial health | 10% | Financial review, D&B equiv. |
| Cyber/data risk | 10% | Security questionnaire, audits |

## 3. B2B Parts Network Risk

The B2B Parts Network is the operational backbone for parts marketplace transactions. Risk concentrations include:

**Geographic concentration.** 67% of Tier 1 parts suppliers are within 50km of Riyadh or Jeddah. A regional disruption (weather, civil incident, port closure) affecting either corridor would impact a majority of fulfillment capacity. Mitigation: actively onboard suppliers in Dammam and the Eastern Province to achieve 50/30/20 distribution by Q4 2026.

**Customs and import dependency.** 41% of high-margin parts SKUs depend on imports through Jeddah Islamic Port or King Abdulaziz Port. Customs delays, regulatory inspections, or HS code reclassifications can extend lead times from 7 days to 30+ days. Mitigation: maintain dual-port supplier pairings for top 200 SKUs by revenue.

**Logistics carrier concentration.** Two carriers handle 78% of B2B parts movements. Carrier-specific labor action, route disruption, or fuel disruption produces immediate fulfillment risk. Mitigation: onboard a third carrier; quarterly contract review with primaries.

```
+----------------------+--------+------+--------+
| B2B Parts Risk Cat.  | Count  | Tier1| Score  |
+----------------------+--------+------+--------+
| Aftermarket distrib. | 87     | 21   | 58 avg |
| OEM-auth dealers     | 28     | 9    | 64 avg |
| Logistics carriers   | 12     | 4    | 72 avg |
| Customs brokers      | 6      | 3    | 69 avg |
| Warehouse partners   | 5      | 2    | 61 avg |
+----------------------+--------+------+--------+
```

Parts counterfeit risk is a regulatory and reputational concern; supplier due diligence includes mandatory authenticity attestation, batch traceability, and right-to-test sampling. Discovery of counterfeit triggers immediate marketplace delisting and root-cause supplier review.

## 4. OEM Partner Risk

OEM partner relationships are strategically high-value and structurally low-substitutability. Risk types include:

**Contract risk.** OEM relationships are typically governed by multi-year master agreements with discretionary renewal. Loss of any one of the top three OEM data feeds would degrade inspection automation by 15-25% for affected vehicle models. Risk treatment: maintain executive relationship cadence (quarterly with OEM partner managers), demonstrate value through usage metrics shared back to OEM, and develop fallback inspection workflows that operate without OEM data feed.

**Data quality and freshness risk.** OEM feeds vary in update frequency from real-time (telematics) to monthly (parts catalogs). A feed degradation (e.g., parts catalog goes stale by 90 days) produces silent quality loss in user-visible recommendations. Monitoring: per-feed freshness SLI with automated alerting at 1.5x expected interval.

**API change risk.** OEMs periodically restructure APIs, deprecate endpoints, or change authentication schemes. Notification windows vary from 90 days down to retroactive changes. Risk treatment: maintain abstraction layer between OEM APIs and SLIS-GMS internal services; track OEM developer portal change announcements weekly.

**Geographic / sanction risk.** Several OEM partners maintain regional data centers outside Saudi Arabia. PDPL cross-border transfer requirements apply. Each OEM integration requires data flow mapping and lawful basis documentation reviewed annually.

## 5. Cloud Vendor Risk

The cloud vendor stack supports all SLIS-GMS workloads. Risk dimensions:

**Concentration risk.** Primary IaaS workloads currently sit in a single region. While the IaaS provider operates multiple Availability Zones, regional disruption (rare but historically observed in cloud markets) would produce a multi-day outage. Mitigation in progress: warm DR region with replication lag <15 minutes target by Q3 2026.

**Vendor lock-in.** Heavy use of provider-specific managed services (managed Kubernetes, serverless functions, proprietary data services) creates switching cost. The vendor strategy explicitly accepts moderate lock-in for engineering velocity but mandates abstraction at the data layer to permit medium-term migration.

**Cyber risk.** Cloud vendor breaches, while rare at the platform level, have produced significant customer-side incidents through compromised credentials, misconfigurations, or shared-tenancy vulnerabilities. SalisAuto applies the shared responsibility model strictly: vendor controls IaaS layer security; SalisAuto controls workload, identity, and data security.

```
                 Cloud Vendor Risk Map
                 
   Impact  +-----------+-----------+-----------+
    High   | SaaS-HR   | IaaS-Pri  | Payments  |
           | Email     | Identity  | ZATCA-GW  |
   Med     | CRM       | Analytics | SaaS-Comm |
           | DevTools  | CDN       | Mobile    |
   Low     | Mon. tools| Backup    | Catering  |
           +-----------+-----------+-----------+
           Low         Medium      High
                 Likelihood of disruption
```

**Vendor financial risk.** Several SaaS providers in the stack are private companies with limited financial transparency. Sudden vendor failure or acquisition with strategy change can produce service discontinuity. Risk treatment: maintain documented exit plan with data portability requirements for all Tier 1 SaaS contracts.

## 6. Concentration and Substitutability

Concentration risk is monitored at two levels:

**Single-supplier dependency.** No Tier 1 service should have a single supplier without executive approval. Current exceptions: ZATCA gateway (regulated; only one viable provider currently certified), payment processor (single primary, secondary onboarded but not at production volume).

**Geographic concentration.** No region should account for >60% of any tier of supply chain. Current breach: cloud workloads at 100% primary region (planned remediation Q3 2026).

**Substitutability matrix:**

| Service Category | Substitutability | Switching Time | Notes |
|---|---|---|---|
| Primary IaaS | Low | 18 months | Heavy managed service use |
| Payment processor | Medium | 4 months | Secondary onboarded |
| Parts distributors | High | 30-60 days | Marketplace model |
| OEM data feeds | Very Low | N/A | Unique data per OEM |
| Logistics carriers | Medium | 60-90 days | Capacity dependent |
| Customs brokers | Medium | 30 days | Regional pool exists |
| Email/communications | High | 90 days | Multiple viable vendors |

## 7. Use Cases

**Use Case A — Logistics Carrier Labor Action.** Primary carrier announces strike with 5-day notice. Procurement activates secondary carrier capacity, communicates extended SLAs to B2B customers, and prioritizes high-value orders. Post-event review concludes capacity at secondary needs to expand from 30% to 40% of primary volume; renegotiates secondary contract.

**Use Case B — OEM API Breaking Change.** OEM partner deprecates parts catalog endpoint with 60-day notice. Engineering abstraction layer absorbs change with single adapter rewrite. No customer-visible disruption. Post-event review confirms abstraction strategy value and updates OEM change-management runbook to formalize the 90-day target window for OEM-driven changes.

**Use Case C — Primary IaaS Region Outage.** Multi-hour regional disruption affects primary workloads. Manual failover invoked (warm DR not yet live). 4-hour service degradation, 14% of in-flight transactions retried successfully. Acceleration of warm DR timeline to Q2 2026 (from Q3) approved by EXCO. Customer comms via status page; goodwill credits issued to affected B2B accounts.

## Related Topics

- Theme 10 / Doc 21: Business Continuity Risk
- Theme 10 / Doc 24: Residual Risk Acceptance
- Theme 12 / Doc 25: Recovery Priority Framework
- Theme 11 / Doc 21: Tax Audit & Transfer Pricing

## Sources

- SalisAuto Supplier Master Register (Q1 2026)
- ISO 28000:2022 Supply Chain Security Management
- NIST SP 800-161r1 C-SCRM
- Saudi PDPL Cross-Border Transfer Regulations
- Internal Vendor Management Office quarterly reports

## Audiences

- Chief Procurement Officer
- Vendor Management Office
- Risk Committee
- CIO / CISO
- Operations Leadership
- Internal Audit
- Board Audit & Risk Committee
