# Climate and ESG Risk Deep Dive

**Document type:** Risk category deep dive — Climate-related and ESG risk
**Audience:** Board, Audit Committee, Founder/CEO, ESG Committee (when formed), Investors, Series A/B underwriters, Saudi General Authority for Statistics, Vision 2030 stakeholders, AWS Sustainability team
**Status:** v1.0 — May 2026
**Owner:** Founder → ESG Committee Chair (post-Series A), with operational support from Head of Ops
**Review cadence:** Quarterly climate physical-risk monitoring (peak summer), annual ESG disclosure cycle, ad-hoc upon Vision 2030 / SGI milestone changes

---

## Executive Summary

Climate and ESG risk has moved from peripheral disclosure requirement to material strategic and financial risk for Saudi technology companies. Three forces drive the elevation: (1) Saudi Vision 2030 and the Saudi Green Initiative (SGI) creating procurement gates that filter out non-compliant vendors; (2) physical climate risk — KSA summer temperature extremes exceeding 50°C with measurable failure rates for ICT infrastructure and disruption of supply chains; (3) Series A and B investor expectations of ESG reporting alignment with TCFD, ISSB IFRS S1/S2, and Saudi-specific Tadawul ESG Disclosure Guidelines. SalisAuto's exposure is concentrated in three layers: physical risk (data-center reliability through AWS Bahrain/UAE regions; supply-chain disruption to the dealer-network customer base; office and field-operations heat-related interruptions); transition risk (energy-cost inflation, carbon-pricing forecasts, EV-transition acceleration shifting service-mix); and reputational/disclosure risk (ESG ratings, customer ESG requirements). This document maps the SalisAuto value chain to TCFD scenario analysis, codifies a Saudi-specific physical-risk register, defines Scope 1/2/3 emissions baselines, aligns with Vision 2030 and SGI pillars, and establishes the ESG reporting roadmap toward Tadawul-aligned and ISSB-compliant disclosure by 2028. Annual ESG program budget SAR 95K covering carbon-accounting tooling, third-party verification, and disclosure preparation.

---

## Table of Contents

1. Why Climate and ESG are Material Risks Now
2. Physical Climate Risk in KSA Context
3. Transition Climate Risk
4. ESG Framework Alignment (TCFD, ISSB, Tadawul)
5. Carbon Accounting (Scope 1/2/3)
6. Vision 2030 and Saudi Green Initiative Alignment
7. Climate and ESG Risk Register
8. Disclosure Roadmap and KPIs
9. Use Cases
10. Related Topics
11. Sources & References
12. Audiences

---

## 1. Why Climate and ESG are Material Risks Now

For most of SaaS history, climate and ESG were treated as low-priority disclosure obligations relevant primarily to public, capital-intensive industries. Three changes in 2024-2026 promote climate and ESG to "must-address" material risk categories for a Saudi technology company at SalisAuto's stage.

**Change 1 — ISSB IFRS S1 and S2 standards adoption.** International Sustainability Standards Board's IFRS S1 (general sustainability) and S2 (climate-specific) standards have been issued (June 2023) and progressively adopted by jurisdictions worldwide. Saudi CMA has signalled alignment, with Tadawul-listed entities expected to adopt by 2027. Pre-IPO companies on the path to listing must adopt 12-24 months ahead.

**Change 2 — Investor diligence shift.** Series A and B GCC investors now routinely include ESG diligence sections. Pre-2024 these were superficial; 2025-26 they include scope 1/2/3 baseline expectations, climate scenario analysis, board governance evidence. Absence is no longer "nice to have"; it is a deduction.

**Change 3 — Customer procurement gates.** Aramco, SABIC, and large Saudi corporates have integrated ESG requirements into supplier onboarding. A SaaS targeting enterprise dealer customers will face ESG questionnaires on the same MSA cycle as cyber and privacy questionnaires. SalisAuto's enterprise customer prospects will require demonstrable ESG posture.

The strategic implication: climate and ESG is no longer a CSR sidebar but a sales and capital-raise enabler. The CFO and General Counsel inherit it jointly upon hire.

---

## 2. Physical Climate Risk in KSA Context

KSA's climate profile creates distinctive physical risks not adequately captured by global climate-risk frameworks calibrated to temperate regions.

### 2.1 Saudi temperature profile (current and projected)

| Indicator | Riyadh | Eastern Province (Dammam) | Western (Jeddah) |
|---|---|---|---|
| Average summer high (current) | 43-45°C | 41-44°C | 38-42°C |
| Peak temperature (recent records) | 51°C | 53°C (Mitribah, Kuwait nearby) | 49°C |
| Days > 45°C / yr (current) | 35 | 42 | 28 |
| Days > 45°C / yr (2050 RCP4.5) | 65 | 85 | 55 |
| Days > 45°C / yr (2050 RCP8.5) | 95 | 120 | 80 |

Data: KAUST climate projections, WMO regional reports, IPCC AR6 Middle East chapter.

### 2.2 Physical-risk channels for SalisAuto

**Channel A — Data-center reliability.** SalisAuto runs on AWS Middle East (Bahrain) region with DR posture into Europe. AWS Bahrain operates with industrial cooling but has documented derating events when ambient exceeds design points. AWS SLA gives 99.99% but recurring summer heat-related incidents in regional ICT infrastructure are documented; 2023 saw multiple GCC ICT cooling-failure incidents.

**Channel B — Supply chain to dealer customers.** SalisAuto's customers (auto dealers, service centers) experience operational disruption in extreme heat: technicians limited to working hours, parts-warehouse temperatures degrade certain products, customer footfall drops 25-40% on >47°C days. While SalisAuto is software, customer disruption translates to lower usage and reduced revenue.

**Channel C — Office and field operations.** SalisAuto's Riyadh office operates with redundant cooling. Power-grid reliability in extreme heat is high but not perfect — 2-3 brief outages per summer typical. Field activities (dealer training, on-site implementations) must be scheduled around afternoon heat.

**Channel D — Workforce health.** Heat-related illness risk for staff with field activity. Saudi MoL regulations prohibit outdoor work 12:00-15:00 from June-September. Customer-facing activities scheduled accordingly.

### 2.3 Other physical risks

| Hazard | Frequency | SalisAuto exposure |
|---|---|---|
| Sandstorms (haboob) | Multiple per year, Riyadh and Eastern Province | Modest — office HVAC affected, no operational stoppage |
| Flash floods | Episodic — Jeddah 2009 reference event | Modest — no Jeddah operations |
| Power-grid stress | Seasonal | Modest — UPS + diesel backup at office |
| Water scarcity | Chronic | Low for SaaS, indirect through cooling water at AWS |

### 2.4 Physical-risk heat map

```
                  Low Impact      Medium Impact    High Impact
High Likelihood | Sandstorm      | Heat ops disrupt|              |
                |                | (channel C)     |              |
                |                | Power brief out |              |
                |                |                 |              |
Med Likelihood  |                | Customer disrupt|              |
                |                | (channel B)     |              |
                |                |                 |              |
Low Likelihood  |                | Flash flood     | AWS region   |
                |                |                 | major outage |
```

---

## 3. Transition Climate Risk

Transition risk arises from policy, technology, market, and reputation responses to climate change.

### 3.1 Policy and legal risk

| Risk | Description | Time horizon | Materiality |
|---|---|---|---|
| Carbon-price introduction | KSA may price carbon to align with Paris commitments | 2027-2030 | Medium for SaaS (pass-through from cloud providers) |
| ESG mandatory disclosure | Tadawul + CMA expanding rules | 2026-2028 | High — affects investor reporting |
| Sustainable-procurement rules | Government procurement filtering | 2025-2030 | Medium — affects gov tender access |
| EV-transition mandates | Saudi 30% EV target by 2030 (Riyadh) | 2026-2030 | Medium — affects customer service mix |

### 3.2 Technology and market risk

- **EV transition reshapes auto service market.** EVs require 30-40% fewer service interventions than ICE vehicles. SalisAuto's TAM evolves: dealer service revenue shrinks per car, but data-driven optimization gains importance. Net: neutral to mildly positive for SalisAuto IF product evolves to address EV-specific use cases (battery health, charging optimization).
- **Energy cost inflation.** Saudi energy subsidies have been progressively reformed; further reform plausible. Affects cost base for office and (indirectly) cloud.
- **Customer demand for ESG-aware vendors.** Enterprise dealer groups respond to OEM ESG pressure (Mercedes, BMW, Toyota all have supplier-ESG programs) by passing through to vendors.

### 3.3 Reputation risk

The GCC tech ecosystem is small. A poorly handled ESG controversy (greenwashing, social-media incident, environmental violation) propagates rapidly. SalisAuto's exposure is moderate — software has low direct environmental footprint — but reputation risk operates non-linearly.

---

## 4. ESG Framework Alignment (TCFD, ISSB, Tadawul)

### 4.1 TCFD four-pillar mapping

| Pillar | SalisAuto current state | Target state (2027) |
|---|---|---|
| Governance | Founder owns; ESG Committee not yet formed | ESG Committee, quarterly board review |
| Strategy | Climate not in 3-year plan | Climate-scenario-tested 3-year plan |
| Risk Management | This document — first iteration | Integrated with ERM, quarterly review |
| Metrics and Targets | Scope 2 partial baseline | Full Scope 1/2/3 + SBTi-aligned targets |

### 4.2 ISSB IFRS S1 / S2 readiness self-assessment

| IFRS S2 disclosure area | Readiness (1-5) |
|---|:---:|
| Governance of climate-related risks | 2 |
| Strategy — climate risks and opportunities | 2 |
| Strategy — business model and value chain impact | 2 |
| Strategy — climate resilience and scenarios | 1 |
| Risk management — processes | 3 |
| Metrics and targets — cross-industry | 2 |
| Metrics and targets — industry-specific | 1 |
| Scope 1 GHG | 4 |
| Scope 2 GHG | 3 |
| Scope 3 GHG | 1 |

### 4.3 Tadawul ESG Disclosure Guidelines (2021, updated 2024)

Tadawul ESG Guidelines define 27 indicators across E, S, G dimensions. SalisAuto's pre-IPO posture should be ready to disclose 18+ indicators by Series B for prospective listing pathway. Current preparedness: 8 indicators.

### 4.4 Saudi-specific frameworks layered with international

```
Global frameworks (TCFD, ISSB, GRI)
        |
        + Saudi-specific (Tadawul, SAMA, CMA)
        |
        + Sector-specific (no automotive-SaaS specific yet)
        |
        + Initiative alignments (Vision 2030, SGI, MGI)
        |
        = SalisAuto reporting envelope
```

---

## 5. Carbon Accounting (Scope 1/2/3)

### 5.1 Scope definitions

| Scope | Definition | SalisAuto sources |
|---|---|---|
| Scope 1 | Direct emissions from owned/controlled sources | Company vehicle (1), backup generator |
| Scope 2 | Indirect emissions from purchased electricity | Office electricity, data-center allocation |
| Scope 3 | Other indirect (upstream and downstream value chain) | Cloud (AWS), travel, commuting, purchased goods, vendor emissions |

### 5.2 Estimated emissions baseline (2025 calendar year)

| Source | Scope | tCO2e | Methodology | Confidence |
|---|---|---:|---|---|
| Company vehicle fuel | 1 | 3.2 | Receipt-based, DEFRA emission factor | High |
| Backup generator diesel | 1 | 0.4 | Hours-of-run estimate | Medium |
| Office electricity | 2 | 18.5 | Bill kWh × Saudi grid factor (0.668 tCO2/MWh) | High |
| AWS cloud (estimate) | 3 | 11.2 | AWS Customer Carbon Footprint Tool | Medium |
| Business travel | 3 | 22.0 | Trip-by-trip estimate | Medium |
| Employee commuting | 3 | 35.8 | Survey-based estimate | Low |
| Purchased goods/services | 3 | 28.4 | EEIO factor on spend | Low |
| **Total** | | **119.5** | | |

### 5.3 Intensity metrics

| Metric | Value | Sector benchmark | Position |
|---|---|---|---|
| tCO2e per FTE | 6.6 (18 FTE) | GCC SaaS median ~8.5 | Better |
| tCO2e per SAR M revenue | 9.9 | GCC SaaS median ~12 | Better |

### 5.4 Reduction-target roadmap

| Year | Milestone |
|---|---|
| 2026 | Baseline confirmed, third-party verified |
| 2027 | SBTi-aligned target set (Near-term 1.5°C aligned) |
| 2028 | First Tadawul-aligned ESG report |
| 2030 | 50% reduction vs baseline (intensity) |
| 2050 | Net-zero alignment (Saudi Vision 2060 aspirational) |

---

## 6. Vision 2030 and Saudi Green Initiative Alignment

### 6.1 Vision 2030 pillars and SalisAuto contribution

| Pillar | Sub-objective | SalisAuto contribution |
|---|---|---|
| Vibrant Society | Quality of life | Indirect — better customer experience |
| Thriving Economy | Diversification beyond oil | Direct — tech-sector growth, non-oil GDP |
| Thriving Economy | SME growth | Direct — empowers dealer SMEs with technology |
| Thriving Economy | Foreign investment | Direct — investor-attracting tech model |
| Ambitious Nation | Government efficiency | Indirect — could expand to gov fleet management |
| Ambitious Nation | Digital transformation | Direct — sectoral digital adoption |

### 6.2 Saudi Green Initiative pillars

| Pillar | Target | SalisAuto alignment |
|---|---|---|
| Emissions reduction | 278 Mt CO2 by 2030 | Office and supply-chain emissions reduction |
| Tree planting | 10 billion trees | Indirect — voluntary offset programme |
| Renewable energy | 50% by 2030 | Indirect — Saudi grid factor improves with renewables |

### 6.3 Mobility & Logistics Initiative (MGI) alignment

MGI envisions Saudi as global logistics hub. SalisAuto's contribution to optimizing maintenance reduces fleet downtime, supporting MGI productivity goals. Strategic narrative point in Series B fundraising.

### 6.4 Saudization (Nitaqat) as social pillar

ESG "S" dimension intersects with Saudization. SalisAuto's current Saudi-national employee percentage is X% (engineering harder than support). Nitaqat color status and trajectory included in ESG reporting.

---

## 7. Climate and ESG Risk Register

| # | Risk ID | Title | L×I=R | Status |
|---|---|---|---|---|
| 1 | ESG-001 | AWS Bahrain summer heat-induced outage | 3×4=12 | Mitigating (multi-AZ + DR) |
| 2 | ESG-002 | Customer-base ops disruption in extreme heat | 4×3=12 | Accepted (passthrough) |
| 3 | ESG-003 | ESG diligence finding reduces Series A valuation | 3×4=12 | Mitigating (this programme) |
| 4 | ESG-004 | Carbon-pricing introduction increases cost base | 2×3=6 | Monitoring |
| 5 | ESG-005 | Enterprise customer ESG questionnaire failure | 3×3=9 | Mitigating (programme buildout) |
| 6 | ESG-006 | EV transition shrinks dealer TAM | 3×3=9 | Mitigating (product roadmap) |
| 7 | ESG-007 | Mandatory ISSB disclosure deadline missed | 2×3=6 | Mitigating (roadmap) |
| 8 | ESG-008 | Greenwashing reputational incident | 1×4=4 | Mitigating (review protocol) |
| 9 | ESG-009 | Saudization quota miss | 2×3=6 | Mitigating (hiring plan) |
| 10 | ESG-010 | Office heat-related workforce incident | 1×4=4 | Mitigated (HVAC, MoL compliance) |

### 7.1 Drill-down — ESG-001 (Significant)

**Title:** AWS Bahrain region summer heat-induced outage affecting customer service.

**Description:** Although AWS engineering is robust, sustained 50°C+ ambient conditions stress cooling infrastructure. Regional ICT history includes 2023 GCC cooling-failure incidents that propagated to customer-facing services.

**Inherent risk:** L=3, I=4, R=12
**Current controls:** Multi-AZ deployment in Bahrain, Aurora cross-region replication target (planned Q3 2026), warm-standby in eu-central-1
**Residual risk:** L=2, I=4, R=8 (after Q3 2026 DR posture)
**Target residual:** L=2, I=3, R=6

**Mitigation plan:**
- Q3 2026 — Complete DR posture to eu-central-1 (Frankfurt) — also addresses sovereign-data concerns
- Q3 2026 — Quarterly summer-readiness review pre-June
- Q4 2026 — Tabletop exercise on regional outage scenario
- Ongoing — Monitor AWS health dashboard, GCC ICT advisory channels

---

## 8. Disclosure Roadmap and KPIs

### 8.1 Multi-year disclosure roadmap

| Year | Milestone | Audience |
|---|---|---|
| 2026 | Baseline ESG snapshot for investors | Series A diligence |
| 2026 | Vision 2030 / SGI alignment narrative | Customers, investors, government |
| 2027 | TCFD-aligned voluntary report | Investors, Series B diligence |
| 2027 | First SBTi commitment (Near-Term) | Public commitment |
| 2028 | First full ISSB-aligned annual ESG report | Public, investors, Tadawul (if listed) |
| 2029 | Third-party assurance of report | Auditor (limited assurance) |
| 2030 | Tadawul ESG indicator set comprehensive | Pre-IPO posture |

### 8.2 ESG KPIs (10 metrics)

| KPI | Definition | Target 2026 | Target 2030 |
|---|---|---|---|
| Scope 1 emissions (tCO2e) | Direct emissions | 3.6 | 2.0 |
| Scope 2 emissions (tCO2e) | Purchased energy | 18.5 | 10 |
| Scope 3 emissions (tCO2e) | Value chain | 97.4 | 50 |
| Emission intensity (tCO2e / SAR M) | Total / revenue | 9.9 | 4.0 |
| Renewable energy share | % of total energy | 5% | 50% |
| Female workforce share | % female FTE | tracked | improving |
| Saudization (Nitaqat color) | Quota performance | Green | Platinum aspiration |
| Board independence | % independent | 0% (pre-A) | 40% (post-B) |
| Employee turnover | Annual | tracked | tracked |
| ESG investor questions answered | % within SLA | n/a | 95% |

### 8.3 Disclosure-quality discipline

Three principles govern disclosure:

- **Specificity over narrative.** Disclose numbers, methods, and assumptions, not glossy claims.
- **Comparability year-over-year.** Restate prior years when methods change.
- **Materiality first.** Disclose what affects decisions, not what is easy to report.

---

## 9. Use Cases

### Use Case 1 — Series A ESG diligence section
Investor counsel issues ESG question set as part of week-3 diligence. SalisAuto provides Scope 1/2 baseline, Scope 3 partial estimate, this risk register, governance commitment to form ESG Committee post-close, Vision 2030 alignment narrative. Diligence finding closed without valuation deduction.

### Use Case 2 — Enterprise dealer ESG questionnaire
Large dealer prospect issues 80-question ESG questionnaire as part of vendor onboarding. SalisAuto answers within 10 business days using maintained ESG response library. Differentiates against non-prepared competitors; questionnaire becomes contract annex.

### Use Case 3 — Summer-readiness review (May annually)
Pre-summer readiness check covers: AWS Bahrain region status confirmation, DR posture validation, office HVAC service confirmation, MoL outdoor-work compliance confirmation for any field activity, supply-chain customer pre-summer briefing. Findings logged.

### Use Case 4 — Carbon-footprint baseline annual update
Q1 of each year produces prior-year emissions baseline using AWS Customer Carbon Footprint, expense-based commuting and travel, supplier-spend-based purchased goods. Externally verified Q2. Disclosed Q3 in voluntary report.

### Use Case 5 — Vision 2030 narrative for government tender
Government tender includes Vision 2030 contribution narrative requirement. SalisAuto submits aligned narrative drawing on this risk document's Section 6 plus product narrative on dealer SME productivity. Differentiates from non-aligned competitors.

---

## 10. Related Topics

- `theme_10_risk_management/00_enterprise_risk_framework.md`
- `theme_10_risk_management/01_cybersecurity_risk.md` — climate-physical overlap on data-center outages
- `theme_10_risk_management/08_third_party_vendor_risk.md` — AWS and supply-chain
- `theme_12_dr_bcp_tabletop/*` — physical-risk DR scenarios
- `theme_06_people_organization/*` — Saudization and workforce
- `theme_09_product_strategy/*` — EV product evolution

---

## 11. Sources & References

- IFRS Sustainability Disclosure Standards S1 (general) and S2 (climate) — ISSB 2023
- Task Force on Climate-related Financial Disclosures (TCFD) Final Recommendations
- GHG Protocol Corporate Accounting and Reporting Standard
- GHG Protocol Scope 3 Standard
- Science Based Targets initiative (SBTi) Corporate Manual v5.1
- IPCC AR6 — Middle East and North Africa chapter
- KAUST Climate Change in Saudi Arabia (multiple papers)
- Saudi Vision 2030 official documentation
- Saudi Green Initiative — Public commitments
- Tadawul ESG Disclosure Guidelines (2021, updated 2024)
- AWS Customer Carbon Footprint Tool methodology
- Saudi Ministry of Labor — Outdoor work prohibition decree
- CMA Corporate Governance Regulations (2017, updated)

---

## 12. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 1, 7, 8 | Approve programme, charter ESG Committee |
| Founder / CEO | All | Sponsor, public narrative |
| Investors (Series A, B) | 4, 5, 8 | Diligence response |
| Enterprise customers | 6, 8 | Questionnaire response |
| Saudi government / Vision 2030 office | 6 | Narrative alignment |
| AWS Sustainability team | 5 | Scope 3 cloud collaboration |
| Auditors (when assurance engaged) | 5, 8 | Verification |
| Employees | 6 (Saudization), 7 | Engagement and morale |

---

*End of Climate and ESG Risk Deep Dive.*
