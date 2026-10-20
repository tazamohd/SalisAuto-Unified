# Geopolitical Risk — KSA Exposure Deep Dive

**Document type:** Risk category deep dive — Geopolitical Risk (Regional Tensions, Sanctions, Currency-Peg, Sovereign, Cross-Border)
**Audience:** Board, Audit Committee, Founder/CEO, CFO, General Counsel (when appointed), Treasury function, External counsel (sanctions/export-control specialist), SAMA-compliance lead, Series A/B investor counsel
**Status:** v1.0 — May 2026
**Owner:** Founder → CFO + General Counsel upon appointment, with external sanctions counsel
**Review cadence:** Quarterly geopolitical risk review, monthly Treasury+FX, ad-hoc upon material event (sanctions designation, regional escalation, FX-regime change)

---

## Executive Summary

SalisAuto operates from the Kingdom of Saudi Arabia (KSA), with 100% of present revenue, customers, employees, and operational assets concentrated in a single sovereign jurisdiction. This geographic concentration produces a geopolitical risk profile dominated by four interconnected exposures: (1) regional tensions in the Gulf, Levant, and Red Sea corridor — including Iran-axis posture, Yemen/Houthi maritime disruption, Israel-Gaza spillover, and intra-GCC dynamics — which influence operational continuity, cyber-threat actor activity, vendor logistics, customer cash flow, and investor sentiment; (2) sanctions risk — primary OFAC/UK/EU sanctions risk arising from inadvertent dealings with Specially Designated Nationals (SDN), Iranian-nexus counterparties, or sanctioned Russian entities through cross-border vendor chains; (3) currency-peg dependency — the SAR-to-USD peg at 3.75 has held since 1986 and is supported by ~SAR 1.6T in SAMA foreign reserves, but a de-peg or band-widening would simultaneously revalue all SaaS pricing, customer ARR, and USD-denominated vendor costs; (4) sovereign and policy risk including Vision 2030 program pivots, Saudization/Nitaqat thresholds, and unexpected regulation. This document inventories the geopolitical exposure, ranks risks against COSO ERM with FAIR loss quantification (top-3 geopolitical risks ALE SAR 612K/year), and codifies the Treasury hedging, sanctions screening, scenario planning, and crisis-response programs. Two geopolitical risks rated Critical: (1) sanctions-breach via undisclosed beneficial ownership of customer or vendor; (2) Red Sea / Strait of Hormuz disruption cascading into vendor stockouts, cloud-region capacity issues, and customer cash-flow shocks affecting collections.

---

## Table of Contents

1. KSA Geopolitical Context and Exposure Surface
2. Regional Tensions and Operational Impact
3. Sanctions Risk Program
4. Currency-Peg and FX Risk
5. Sovereign and Policy Risk
6. Scenario Planning and Stress Testing
7. Geopolitical Risk Register and Quantification
8. KPIs, Governance, and Crisis Response
9. Use Cases
10. Related Topics
11. Sources & References
12. Audiences

---

## 1. KSA Geopolitical Context and Exposure Surface

SalisAuto's geopolitical risk surface is determined less by macro headlines than by the operational paths through which those headlines translate into financial loss, control failure, or strategic constraint. The exposure surface is decomposed into seven categories with present quantification.

| Exposure category | Concentration metric | Present value | Risk significance |
|---|---|---|---|
| Customer revenue | % ARR from KSA-domiciled customers | 100% (SAR 9.4M ARR) | Single-sovereign concentration |
| Workforce | % FTE working in KSA | 92% (52 of 56 FTE) | Saudization, mobility, evacuation |
| Cloud infrastructure | % workload in KSA region (Riyadh) | 78% AWS me-central-1; 22% eu-central-1 fallback | Region availability under stress |
| Banking | # SAMA-licensed banks holding deposits | 3 (Al Rajhi, ANB, SNB) | Local banking risk |
| Cash | SAR-denominated cash | 96% of SAR 4.1M cash | Currency-peg dependency |
| Vendors with sanctions exposure | Vendor count with non-trivial sanctions screening burden | 14 of 87 | Screening operational burden |
| Customer beneficial owners | % customers with completed UBO screening | 71% | KYC operational gap |

The KSA market itself is the strategic asset — Vision 2030, fleet-operator density, fuel-price reform, and the ZATCA/CST/SAMA regulatory clarity are part of the thesis. Geopolitical risk management is not about exiting KSA; it is about understanding how external shocks translate through these seven exposure categories into measurable loss.

### 1.1 Geographic exposure heat by sub-region

```
                        Operational  Cyber-threat   Vendor      Customer
                        continuity   activity       supply      cashflow
Eastern Province        Med          Med-High       Med         Low
Riyadh (HQ)             Low          Med            Med         Low
Western (Jeddah)        Low-Med      Med            High (Red   Med
                                                    Sea)
Northern Border         High (Yemen) High           Med         Low
GCC neighbours (UAE)    Low          Med            Low         Low
GCC neighbours (BHR/KW) Low-Med      Med            Low         Low
Yemen border / Houthi   N/A direct   Cyber spill    Maritime    N/A
Iran-axis trajectories  N/A direct   High           N/A         Sentiment
```

---

## 2. Regional Tensions and Operational Impact

Regional tensions are managed as a continuous risk surface rather than a binary "war / no war" toggle. The signal-driven model has five tension drivers with operational-impact pathways.

### 2.1 Tension drivers

| Driver | Indicator sources | Frequency | SalisAuto operational pathway |
|---|---|---|---|
| Iran-axis posture (IRGC activity, nuclear program) | IISS, ISW, official statements | Continuous | Cyber-threat actor activity, energy market volatility |
| Houthi maritime / Bab al-Mandeb | UKMTO, EMASOH, AIS tracker | Daily-weekly | Vendor logistics through Red Sea, customer fuel costs |
| Israel-Gaza spillover | Major-power statements, peace talks | Weekly | Customer sentiment, regional stability premium |
| Intra-GCC dynamics | Official communiqués | Quarterly | Cross-border expansion timeline (UAE) |
| Strait of Hormuz / Eastern Province | Energy press, AIS | Continuous | Oil price → KSA budget cycle → customer spend |

### 2.2 Translation: tension driver → operational impact

```
Tension event
     |
     v
Cyber-threat actor activity +20% --> Phishing/DDoS volume +30%
     |                                   --> Security operations cost +
     v
Vendor logistics disruption  -----> Hardware delivery delay 4-8 wk
     |                                   --> Roadmap dependency on H/W
     v
Energy/oil price shock      ------> KSA budget cycle ripple
     |                                   --> Customer fleet utilization
     v
Cloud-region availability   ------> me-central-1 capacity / failover
     |                                   --> Customer-facing latency
     v
Workforce mobility          ------> Travel risk for non-KSA staff
                                         --> Hiring slowdown
```

### 2.3 Operational continuity controls

| Control | Status | Owner |
|---|---|---|
| Multi-region cloud failover (eu-central-1 warm standby) | Operational; RTO 2h | CTO |
| Vendor stock buffer for hardware-dependent components | 8-week buffer (laptops, security keys) | IT |
| Customer-communication template for regional events | Drafted; tested in tabletop | Customer Success |
| Employee evacuation / shelter-in-place protocol | Drafted; not yet tested | Head of People |
| Treasury cash diversification (USD holding for critical vendors) | 12% of cash in USD at OBU | Finance |
| Travel-risk advisory subscription | Active (International SOS-equivalent) | Head of People |
| Cyber-threat intelligence feed (regional context) | Active | CTO / Security |

### 2.4 Red Sea / Bab al-Mandeb specific

Houthi attacks on Red Sea shipping (active 2023-2026) created insurance-rate hikes and rerouting around Cape of Good Hope, adding 10-14 days to vendor logistics from Asia. SalisAuto operational implications:

- All hardware orders rerouted via Jebel Ali (UAE) overland to Riyadh — 6-week buffer maintained
- Cloud regional capacity unaffected (AWS me-central-1 is land-based in Bahrain/KSA)
- Customer fuel cost volatility translated into fleet-operator margin pressure; AR ageing watch on fleet customers

### 2.5 Strait of Hormuz specific

A material Strait of Hormuz closure scenario (low probability, very high impact) would cause oil-price spike, KSA budget acceleration (export revenue protected via West-coast pipeline + Bab al-Mandeb), but global recession risk affecting Series A capital availability. Scenario-planning trigger: monitor Strait closure probability in CFR/Eurasia briefings.

---

## 3. Sanctions Risk Program

Sanctions risk is the single highest-consequence geopolitical risk for SalisAuto because a single counterparty engagement with an SDN can cause secondary sanctions, payment-rail loss, and reputational damage disproportionate to the engagement value.

### 3.1 Applicable sanctions regimes

| Regime | Applicability | Why relevant |
|---|---|---|
| US OFAC (SDN, sectoral) | Extra-territorial via USD payment rails, US tech (AWS, OpenAI) | Highest exposure path |
| UK OFSI | UK-incorporated investors, advisors | Series A path |
| EU Restrictive Measures | EU cloud region usage, EU advisors | eu-central-1 cloud |
| UN Security Council | Universal | Baseline |
| KSA / GCC sanctions | National | Compliance with national law |

### 3.2 Sanctions screening program

| Control | Implementation | Owner |
|---|---|---|
| Customer onboarding screening (UBO + entity) | Sanctions-list screening at onboarding; 7 list aggregator | Finance / Compliance |
| Vendor onboarding screening | Same screening; CO sign-off | Finance / Procurement |
| Periodic re-screening | Monthly batch screening of customer + vendor master | Finance |
| Country-risk classification | Internal high/medium/low country list | Compliance |
| Beneficial ownership collection | 25%+ UBO disclosure required before contracting | Compliance |
| Payment-rail screening | Stripe + bank in-line screening | Finance |
| Employee dual-use / export-control training | Annual training | Head of People |
| Sanctions-screening log + audit trail | Documented decisions retained 7 years | Compliance |

### 3.3 Sanctions exposure heat by counterparty class

| Counterparty class | Screening intensity | Residual risk |
|---|---|---|
| KSA-domiciled fleet operators | Standard | Low |
| KSA-domiciled rental fleet operators | Enhanced (cash-intensive) | Low-Med |
| Cross-border vendors (US, EU, UK) | Standard | Low |
| Cross-border vendors (non-OECD) | Enhanced | Med |
| Customers with non-Saudi UBO | Enhanced UBO | Med |
| Customers with Iranian-nexus signal | Enhanced + counsel | High |
| Customers with Russian-nexus signal | Enhanced + counsel | High |
| Vendors with Russian-nexus signal | Enhanced + counsel | High |

### 3.4 Sanctions incident response

| Incident | First-72-hour response |
|---|---|
| Customer flagged as SDN post-engagement | Freeze account; route to counsel; notify Treasury (SAMA) if required; report under OFAC SAR rules if applicable |
| Vendor flagged post-engagement | Cease payments; segregate goods/services; counsel-led off-boarding |
| Wire bounced for compliance reason | Bank dialogue; UBO re-verification; counsel review |
| New sanctions designation affecting existing engagement | Same-day legal review; wind-down plan if required |

### 3.5 OFAC 50% Rule and beneficial ownership

OFAC's 50% Rule extends sanctions to entities 50%+ owned by SDN(s). UBO disclosure must capture this — 25% ownership disclosure standard for KSA AML/CFT is necessary but not sufficient for sanctions. Practice: 25% disclosure for KYC/AML, escalating to detailed UBO if any signal of sanctions-nexus.

---

## 4. Currency-Peg and FX Risk

### 4.1 SAR/USD peg context

| Attribute | Value |
|---|---|
| Peg established | 1986 |
| Peg rate | 3.7500 SAR per USD (±0.0005 band) |
| Reserve adequacy (months of imports) | ~36 months |
| SAMA foreign reserves | ~SAR 1.6T |
| Sovereign wealth | PIF AUM ~SAR 3T+ |
| Historical de-peg events | None |
| Forward market depth | Moderate; SAR forwards trade in offshore market |
| Peg stress indicator | 12M forward implied SAR depreciation typically <1% |

### 4.2 Peg-break scenarios and impact

| Scenario | Probability (subjective 5-year) | Impact on SalisAuto |
|---|---|---|
| Peg holds (base) | 92% | None |
| Band widening (±2%) | 5% | Vendor cost adjustment ~1-2% |
| Managed devaluation (5-10%) | 2% | Vendor cost adjustment; customer ARR re-pricing window |
| Free float (>10%) | <1% | Comprehensive re-pricing, vendor renegotiation, cash hedging |

### 4.3 FX exposure inventory

| Exposure | Currency | Direction | Approx. annual flow (SAR equiv.) |
|---|---|---|---|
| Customer ARR | SAR | Inflow | 9,400,000 |
| AWS spend | USD (via SAR billing converted) | Outflow | 480,000 |
| OpenAI API | USD | Outflow | 220,000 |
| SaaS vendor stack (Datadog, Figma, Snyk, etc.) | USD | Outflow | 320,000 |
| Stripe fees | USD | Outflow | 95,000 |
| Travel + investor relations | Mixed | Outflow | 180,000 |
| Net USD short position | USD | — | ~1,300,000 / yr |

### 4.4 FX hedging policy (light-touch)

| Tier | Policy |
|---|---|
| Operational USD outflows < SAR 2M/yr | No hedging (peg-based natural hedge) |
| Forward-look material USD vendor contracts | Negotiate SAR billing where possible (≥70% of stack) |
| One-off large USD commitments | Counsel + Treasury review |
| Series A USD raise | Convert at close; minimize standalone USD-cash exposure |
| Customer ARR in non-SAR | None at present; if extended, hedging tier triggered |

### 4.5 Treasury cash diversification

Cash policy maintains 12-15% USD balance at Offshore Banking Unit account, primarily to ensure continuity of critical USD vendor payments in any operational disruption affecting bank-FX availability. Not a peg-hedge — peg-hedge is implicit in keeping USD-denominated obligations small.

### 4.6 Implications of GCC currency union discussion

A long-discussed GCC monetary union (Gulf dinar) is not on near-term horizon. Risk planning treats SAR peg as the operating currency through 2030 horizon.

---

## 5. Sovereign and Policy Risk

### 5.1 Vision 2030 program risk

Vision 2030 reduces business risk in many ways (digital priority, fiscal transparency, regulatory clarity) but introduces program-pivot risk: sudden re-prioritization of mega-projects, subsidy changes, or sector-development pace. SalisAuto's positioning (B2B SaaS for fleet operators) is well-aligned but not directly subsidized, which limits both upside (no grants) and downside (no subsidy withdrawal).

### 5.2 Saudization / Nitaqat thresholds

Nitaqat workforce-nationalization quotas determine work-permit access, government-contract eligibility, and reputational standing.

| Tier | Saudi-national % target | SalisAuto present | Status |
|---|---|---|---|
| Platinum | ≥ tier-specific high % | — | — |
| High Green | Above category band | 47% | In band |
| Mid Green | Band centre | — | — |
| Low Green | Minimum |— | — |
| Yellow / Red | Below | — | — |

Risk: a hiring tilt towards expat senior engineers could drop the ratio below band. Mitigation: Saudi-national hiring pipeline, scholarship partnerships, intentional senior + junior balance.

### 5.3 Regulatory policy risk

| Regulator | Topic | Risk pathway |
|---|---|---|
| ZATCA | e-Invoicing Phase 3+ scope changes | Engineering rework |
| SAMA | Open Banking expansion, Embedded Finance license | License burden if classified as financial services |
| CST | Cross-border data transfer mechanisms | Cloud region requirements |
| SDAIA | PDPL implementing regulations | Data-protection control updates |
| MoMRAH / TGA | Fleet & transport regulation | Customer-side compliance touch |
| MoCI | Commercial registration, foreign ownership | License renewal |

### 5.4 Foreign ownership and Series A structuring

KSA permits 100% foreign ownership in IT services. Series A structure must respect MoCI rules, SAMA approval if any financial-services adjacency, and CST/SDAIA data-localization requirements. Risk: Series A structuring choices made primarily for offshore-investor convenience that complicate KSA operating license.

---

## 6. Scenario Planning and Stress Testing

### 6.1 Scenario catalog

| Scenario ID | Title | Probability (5y) | Impact band |
|---|---|---|---|
| GEO-S1 | Houthi attack on Eastern Province energy infrastructure | 25% | Med |
| GEO-S2 | Iran-Israel direct exchange | 15% | Med-High |
| GEO-S3 | Strait of Hormuz closure (>7d) | 5% | Very High |
| GEO-S4 | Sanctions designation of KSA counterparty unknown to SalisAuto | 12% | High |
| GEO-S5 | SAR peg band-widening | 5% | Med |
| GEO-S6 | Vision 2030 program pivot affecting fleet segment | 20% | Low-Med |
| GEO-S7 | Cyber spillover from regional conflict | 40% | Med |
| GEO-S8 | KSA cloud region multi-day outage | 8% | High |
| GEO-S9 | Saudization re-tiering (more aggressive quotas) | 30% | Low-Med |
| GEO-S10 | UAE expansion delayed by intra-GCC friction | 5% | Low |

### 6.2 Stress-test for top-3 scenarios

**GEO-S3 (Strait of Hormuz closure >7d):** model assumes 30% Saudi oil export disruption, oil to USD 140+, KSA budget unchanged short-term (reserves cushion), global recession risk, Series A capital availability constrained. SalisAuto direct impact: customer cash collection extends DSO by 12-15 days; new-logo growth pauses 1-2 quarters; cloud unaffected; runway impact 2-3 months.

**GEO-S4 (Sanctions designation of unknown counterparty):** model assumes 1 customer or vendor designated mid-year. Direct impact: revenue loss SAR 80-180K (customer scenario) or vendor switching cost SAR 60-200K (vendor scenario). Reputational impact disproportionate if mishandled; well-handled, contained.

**GEO-S7 (Cyber spillover from regional conflict):** model assumes +200% DDoS volume, +150% phishing volume, +50% security operations cost for one quarter. Service availability protected by Cloudflare + AWS Shield Advanced; cost impact SAR 60-120K.

### 6.3 Stress-test cascade

```
Scenario shock
     |
     v
Cash impact (DSO + capital availability)
     |
     v
Runway months <12? --Yes--> Cost-action trigger (hiring pause, vendor renegotiation)
     |No
     v
Continue operating model
     |
     v
Post-event review + control update
```

---

## 7. Geopolitical Risk Register and Quantification

### 7.1 Geopolitical risk register

| # | Risk ID | Title | L×I=R | Status |
|---|---|---|---|---|
| 1 | GEO-001 | Sanctions breach via undisclosed UBO | 3×5=15 | Mitigating |
| 2 | GEO-002 | Red Sea / Hormuz disruption cascade | 3×4=12 | Mitigating |
| 3 | GEO-003 | Cyber-threat surge from regional conflict | 4×3=12 | Mitigated (controls) |
| 4 | GEO-004 | SAR peg band-widening | 1×4=4 | Monitoring |
| 5 | GEO-005 | KSA cloud-region multi-day outage | 2×4=8 | Mitigated (failover) |
| 6 | GEO-006 | Saudization band drop | 2×3=6 | Mitigating |
| 7 | GEO-007 | Vision 2030 fleet-segment pivot | 2×3=6 | Monitoring |
| 8 | GEO-008 | UAE expansion delayed | 1×3=3 | Monitoring |
| 9 | GEO-009 | Regulatory change (PDPL, SAMA scope) | 3×3=9 | Mitigating |
| 10 | GEO-010 | Customer cash-collection shock | 3×4=12 | Mitigating |

### 7.2 FAIR quantification (top 3)

| Risk ID | LEF (events/yr) | Primary Loss (SAR) | Secondary Loss (SAR) | ALE (SAR/yr) |
|---|---:|---:|---:|---:|
| GEO-001 | 0.05 | 1,200,000 | 3,400,000 | 230,000 |
| GEO-002 | 0.15 | 600,000 | 800,000 | 210,000 |
| GEO-003 | 0.30 | 120,000 | 380,000 | 150,000 |
| GEO-010 | 0.20 | 300,000 | 200,000 | 100,000 |
| **Top 4 total ALE** | | | | **690,000** |

Top-10 estimated ALE SAR 860K/year. Annual geopolitical-risk program spend ceiling SAR 480K including sanctions screening tooling, cyber-threat intelligence, multi-region cloud cost premium, travel risk, treasury USD-OBU maintenance.

### 7.3 Geopolitical-risk heat map

```
                  Low Impact     Medium Impact   High Impact     Very High Impact
Very High Like  |               |               |               |              |
                |               |               |               |              |
High Likely     |               | Cyber spill   | Cash collect  |              |
                |               | (003)         | shock (010)   |              |
Medium Likely   | UAE expand    | Saudization   | Sanctions(001)|              |
                | delay (008)   | (006)         | Red Sea (002) |              |
                |               | Vision pivot  | Reg change    |              |
                |               | (007)         | (009)         |              |
Low Likely      |               |               | Peg break     | Hormuz close |
                |               |               | (004) Cloud   |              |
                |               |               | outage (005)  |              |
```

---

## 8. KPIs, Governance, and Crisis Response

### 8.1 Geopolitical KPIs (10 metrics)

| KPI | Definition | Target | Current (May 2026) |
|---|---|---|---|
| UBO completion | % customers with UBO collected | 100% | 71% |
| Sanctions re-screening cadence | Days between batch screens | 30 | 30 |
| Country-risk tier coverage | % counterparties tiered | 100% | 88% |
| Cloud region failover RTO | Hours | < 4h | 2h |
| Hardware buffer | Weeks of inventory | 8 | 8 |
| USD-OBU cash | % of total cash | 12-15% | 12% |
| Cyber-threat brief published | Frequency | Monthly | Monthly |
| Sanctions training currency | % staff current | 100% | 94% |
| Travel-risk advisory active | Boolean | Yes | Yes |
| Tabletop exercise | Last 12 months | Yes (1+) | 2 conducted |

### 8.2 Geopolitical governance

Monthly geopolitical scan presented at leadership team: Treasury+FX, sanctions screening status, regional indicator summary, control posture changes. Quarterly Audit Committee escalation. Annual full review with external counsel + travel-risk vendor.

### 8.3 Crisis response — geopolitical event

Crisis-response protocol triggers on threshold events (Hormuz closure, direct conflict, sanctions designation, peg event, cyber spillover at scale). Roles: Crisis Manager (Founder), Communications (Marketing + CS), Operations (CTO), Treasury (CFO), Legal (counsel). 90-minute initial activation cadence; daily rhythm thereafter.

---

## 9. Use Cases

### 9.1 Use Case 1 — Customer onboarding sanctions screen
Sales-Ops introduces new logistics fleet customer. Onboarding flow runs sanctions screening against 7-list aggregator; UBO disclosure collected; counsel review triggered by Iranian-nexus signal in one director's prior employment. Counsel-confirmed no SDN match, no sanctions linkage, no secondary-sanctions risk. Documented decision retained. Onboarding proceeds.

### 9.2 Use Case 2 — Houthi attack escalation tabletop
Quarterly tabletop simulates 7-day Bab al-Mandeb maritime closure. Exercise validates hardware buffer adequacy, surface stress on customer fuel-cost exposure (AR collection extends), confirms cloud failover unaffected. Action items: enhance customer-communication template for regional event class, accelerate UAE expansion contingency planning.

### 9.3 Use Case 3 — SAR peg band-widening scenario response
Hypothetical announcement of 2% band-widening. SalisAuto Treasury convenes; vendor cost increase modelled at ~SAR 18K/yr; SAR-billed vendors confirmed unaffected; customer ARR pricing unchanged near term; communication to Audit Committee within 24 hours; review of FX policy initiated. Conclusion: no immediate operational change required.

### 9.4 Use Case 4 — Cyber spillover during regional flare-up
Regional escalation triggers spike in phishing and DDoS aimed at KSA SaaS. Cloudflare absorbs DDoS, Shield Advanced engages on volumetric spikes, phishing-aware training campaign re-run within 48h. Operations cost +SAR 24K for the quarter; no availability impact; one customer phishing attempt detected and contained at MFA.

### 9.5 Use Case 5 — Vendor sanctions designation
A non-OECD SaaS sub-processor is unexpectedly added to OFAC SDN list. Daily-batch screening flags within 24h; counsel reviews; service migrated to alternative within 14 days; payment-rail dialog confirms no outstanding settlement. No regulatory reporting triggered (sub-processor, not direct USD-rail payment).

---

## 10. Related Topics

- `theme_10_risk_management/00_enterprise_risk_framework.md`
- `theme_10_risk_management/01_insurance_program_design.md` — political-risk insurance optionality
- `theme_10_risk_management/02_fraud_risk_deep_dive.md` — sanctions/AML overlap
- `theme_10_risk_management/04_climate_esg_risk.md` — physical-asset & supply chain overlap
- `theme_10_risk_management/07_customer_side_risk.md` — concentration overlap
- `theme_07_data_ml_governance/*` — cloud region + data-localization
- `theme_05_finance/*` — FX, Treasury
- `theme_06_people_organization/*` — Saudization, evacuation

---

## 11. Sources & References

- COSO Enterprise Risk Management — Integrating with Strategy and Performance (2017)
- NIST Cybersecurity Framework 2.0 (CSF) — supply chain and continuity functions
- FAIR Institute — Risk quantification (LEF × LM = ALE)
- US OFAC — SDN List, 50% Rule, Sectoral Sanctions Identifications
- UK OFSI — Consolidated List, Financial Sanctions Notices
- EU Restrictive Measures (Sanctions Map)
- SAMA — Foreign Reserves & Monetary Policy Bulletins
- IMF Article IV Consultation — Saudi Arabia (latest)
- SAMA AML/CFT Rules; KSA AML Law and Implementing Regulations
- KSA Personal Data Protection Law (PDPL) and CST/SDAIA guidance
- ICAO / IMO / UKMTO advisories (regional maritime)
- IISS / CSIS / Eurasia Group regional briefings
- Vision 2030 program updates (Ministry of Economy and Planning)
- World Bank / IMF — KSA macroeconomic indicators
- AWS — Region resilience, Shield Advanced documentation
- ISO 22301:2019 — Business continuity management

---

## 12. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 1, 6, 7 | Approve risk appetite, oversight |
| Founder / CEO | All | Sponsor, crisis-manager role |
| CFO / Treasury | 4, 6 | FX + cash policy execution |
| General Counsel (post-hire) | 3, 5 | Sanctions, regulatory liaison |
| CTO / Engineering | 2 (continuity) | Multi-region, failover |
| Head of People | 2.3, 5.2 | Saudization, evacuation, travel |
| External counsel (sanctions) | 3 | Advisory + screening review |
| Investors | 7, 8 | Diligence response, risk appetite |
| Customers | 2 (continuity) | Continuity assurance |

---

*End of Geopolitical Risk — KSA Exposure Deep Dive.*
