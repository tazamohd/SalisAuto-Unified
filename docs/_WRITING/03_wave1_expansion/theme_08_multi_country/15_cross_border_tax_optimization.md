# Cross-Border Tax Optimization — SalisAuto / SLIS-GMS

## Executive Summary
A multi-country operating model exposes SalisAuto to corporate income tax, withholding tax, VAT, transfer-pricing, permanent-establishment, and BEPS-driven Pillar Two minimum-tax exposures. Without deliberate structuring, effective tax rate (ETR) can drift well above the headline rates in each jurisdiction due to double taxation, blocked credits, and inefficient cross-border charges. This document specifies SalisAuto's cross-border tax operating framework: legal entity topology, transfer pricing policy for shared services and IP, withholding tax management via treaty network, VAT reverse-charge handling, the BEPS Pillar Two (15% global minimum) impact assessment, and the governance over tax decisions. Goal: maintain ETR within 22-26% range while ensuring strict compliance and audit defensibility.

## Table of Contents
1. Legal Entity Topology and Functional Footprint
2. Transfer Pricing Framework
3. Withholding Tax and Treaty Network
4. VAT Cross-Border Mechanics
5. BEPS Pillar Two Exposure and Mitigations
6. Governance, Documentation, and Audit Readiness
7. Three-Year Tax Optimization Roadmap

## 1. Legal Entity Topology and Functional Footprint
Current/planned entity topology:

```
                    SalisAuto Holdings (KSA, primary HQ)
                                |
        +---------+-------+----+-----+----+---+----+----+
        |         |       |    |     |    |   |    |    |
       KSA      UAE     Egypt Kuwait Qatar Jor BHR  OMN MAR
       OpCo    OpCo    OpCo   OpCo  OpCo  OpCo OpCo OpCo SARLAU
                                                          |
                                                  (CFC HQ Morocco
                                                  for North Africa)
```

**Principle:** Each operating market has a local entity (LLC, WLL, SARL, or branch) holding the workshop, customer contracts, and employment. Shared functions (engineering, product, central marketing, finance) reside primarily in KSA holdco with sub-clusters where tax incentives justify (Morocco CFC for North Africa; potentially DIFC/ADGM for financial-services back-office).

**Functional analysis:** Each entity's role is classified for transfer-pricing purposes —
- KSA Holdco: entrepreneur (bears principal risk, owns IP, generates strategy)
- Country OpCos: limited-risk distributors/service providers (cost-plus remuneration)
- Free-zone entities (Morocco CFC, potentially DIFC): regional service hubs

This classification drives transfer-pricing margins and is the foundation of audit defense.

## 2. Transfer Pricing Framework
**OECD-aligned methods used:**
- **TNMM (Transactional Net Margin Method):** Default for shared-services and parts-trading flows.
- **CUP (Comparable Uncontrolled Price):** For parts transfers when external benchmarks exist.
- **Cost Plus:** For technology and back-office service charges.

**Standard intercompany charges:**

| Flow | Method | Mark-up |
|------|--------|---------|
| Engineering / product services KSA → OpCos | Cost Plus | 8-10% |
| Marketing services (regional) → country | Cost Plus | 5-7% |
| Brand / IP royalty (trademark, methodology) | CUP / external benchmark | 2-3% of revenue |
| Parts intercompany sale | TNMM / CUP | 12-18% gross margin to distributor |
| Management services (executive oversight) | Cost Plus | 5% |
| Treasury / cash pooling | Cost Plus or treasury margin | small |

**Documentation:** Master File (group-wide) + Local Files (per entity) + Country-by-Country Report (CbCR) when consolidated revenue threshold met (EUR 750M; not yet applicable but planned for). All transfer-pricing decisions are documented with benchmark studies refreshed every 2 years.

**Audit defensibility principles:**
- Substance over form: people, decisions, risks actually reside where we say
- Consistency over years
- Functional analysis updated when business model evolves
- Advance Pricing Agreements (APAs) considered for material flows with KSA ZATCA

## 3. Withholding Tax and Treaty Network
KSA has an extensive Double Tax Agreement (DTA) network covering all our target countries:

| Country | DTA in force | Standard WHT services | Reduced WHT under DTA |
|---------|--------------|----------------------|----------------------|
| KSA-UAE | Yes | 0% (UAE no WHT) | n/a |
| KSA-Egypt | Yes | 15-20% | 5-10% on royalties |
| KSA-Kuwait | Yes | 5% domestic | reduced |
| KSA-Qatar | Yes | 5% domestic | reduced |
| KSA-Jordan | Yes | 7-10% | reduced |
| KSA-Bahrain | Yes (GCC) | n/a (no WHT) | n/a |
| KSA-Oman | Yes (2021) | 10% | reduced to 5-7% |
| KSA-Morocco | Yes | 10% | reduced |

**Practical management:**
- WHT on cross-border services from KSA paid to OpCos is generally manageable; the more material flow is OpCo → KSA (royalties, management fees) which triggers WHT in source country.
- Treaty claim requires Tax Residency Certificates (TRC) — we maintain current TRCs for each entity.
- Withholding rate elections require documentation; mistakes are expensive.

**Egypt specific:** Egypt WHT regime is among the strictest; benefits of DTA require proactive filing. The Egyptian Tax Authority (ETA) has tightened residency tests post-2023.

## 4. VAT Cross-Border Mechanics
**Within GCC (KSA, UAE, Bahrain, Oman, Qatar, Kuwait):** GCC VAT Framework Agreement governs cross-border supplies; reverse-charge mechanism applies for B2B services. Practical complexity remains because intra-GCC supplies are not yet a true single VAT market.

**KSA → Egypt / Morocco / Jordan:** Export of services from KSA typically zero-rated; import VAT in destination country handled by recipient via reverse-charge. Critical compliance points:
- Maintain customer VAT registration evidence
- Apply correct place-of-supply rules for the service type
- ZATCA e-invoicing (KSA) must reference customer's local VAT ID

**Parts physical movement:**
- Import VAT/customs on physical parts shipment between hubs (e.g., KSA → Bahrain via Causeway, KSA → Oman via Jebel Ali)
- Reclaim mechanisms: ensure intercompany parts movement is structured so VAT is reclaimable; otherwise becomes a cost.

**VAT cashflow management:** VAT can be a material working-capital drag in countries with slow reclaim cycles (Morocco, Egypt). Monthly reconciliation discipline avoids stranded balances.

## 5. BEPS Pillar Two Exposure and Mitigations
**Pillar Two: 15% Global Minimum Tax (GloBE rules)** applies to MNE groups with consolidated revenue ≥ EUR 750M. SalisAuto is below this threshold today but planning for trajectory.

**Pre-threshold posture:**
- Avoid structures that *currently* benefit from tax-incentive jurisdictions but would generate top-up tax obligations later (CFC Morocco, DIFC, free zones — assess case-by-case).
- Maintain Pillar Two readiness in data architecture so we can compute ETR by jurisdiction.

**Post-threshold posture (forward-looking):**
- KSA implementation timeline: ZATCA has signaled adoption of QDMTT (Qualified Domestic Minimum Top-up Tax) in line with OECD framework.
- Re-evaluate group structure; eliminate structures with no commercial substance.
- Plan IIR (Income Inclusion Rule) and UTPR (Undertaxed Payments Rule) implications.

**Current actions:**
- Tax data architecture built to GloBE-ready standard
- Annual Pillar Two simulation by external advisor
- Board briefing annual

## 6. Governance, Documentation, and Audit Readiness
**Tax committee:** CFO chairs; CCO, COO, Head of Tax, external Big-4 advisor. Quarterly meetings; ad-hoc for material transactions.

**Standing documents (kept current):**
- Master File and Local Files (transfer pricing)
- DTA benefit support files per cross-border flow
- VAT compliance manuals per country
- BEPS Pillar Two readiness assessment
- Tax risk register

**Audit readiness:**
- ZATCA, ETA (Egypt), FTA (UAE), DGI (Morocco) audits all anticipated within rolling 5-year window
- Mock audit annually by external advisor (Big-4)
- Documentation gaps closed within 60 days

**Tax risk register:** Top 20 tax risks tracked; severity × likelihood scoring; mitigation owners assigned. Reviewed quarterly. Examples:
- Egypt permanent-establishment risk if KSA technical lead spends >180 days/year supporting Egypt OpCo
- Transfer-pricing audit on parts margin if independent benchmarks shift
- VAT recoverability dispute on Morocco initial setup costs

## 7. Three-Year Tax Optimization Roadmap
**Year 1:** Master File + Local Files completed for all current entities. APA scoping with ZATCA. CFC application Morocco. Tax committee operational.

**Year 2:** Pillar Two readiness fully built. Treasury optimization (cash pooling structure). Refresh transfer-pricing benchmark studies. WHT reclaim discipline maturity.

**Year 3:** Group structure review against Pillar Two implementation deadlines. Possible consolidation of free-zone entities if substance/benefit balance shifts. Pre-IPO tax housekeeping if relevant.

**ETR targets:**
- Year 1: 24-28% (current state)
- Year 2: 23-26% (post-optimization)
- Year 3: 22-24% (BEPS-aware steady state)

Aggressive structures rejected: pure-paper free-zone IP holdcos; structures requiring contrived sub-contracting; arrangements without commercial substance.

## Three Use Cases
1. **Engineering services KSA → Egypt OpCo.** Annual charge SAR 4.2M at cost+8%. Documentation: time-tracking of KSA engineers attributable to Egypt; benchmarking study. WHT 5% under KSA-Egypt DTA on services (vs domestic 20%). Net tax saving SAR ~630K annually with proper structuring and TRC management.
2. **Parts intercompany flow KSA → Bahrain via Causeway.** Distributor margin 14% (TNMM benchmark range 12-18%). Customs duty 5% GCC common; intra-GCC zero rated. Quarterly reconciliation prevents stranded VAT in Bahrain entity.
3. **Morocco CFC structure for North Africa expansion.** SARLAU under CFC status: 0% CIT on export services for initial years (transitioning per CFC reform), simplified forex. Used as North Africa management services hub. Pillar Two assessment annually to verify no top-up tax exposure.

## Related Topics
- `01_treasury_multi_currency_ops.md` — cash management overlay
- `02_per_country_legal_entities.md` — entity setup details
- `theme_17/02_kpi_okr_design.md` — ETR as a board-level KPI
- `theme_10/01_insurance_program_design.md` — tax risk insurance coverage

## Sources
- OECD Transfer Pricing Guidelines 2022
- OECD BEPS Pillar Two Model Rules
- KSA ZATCA transfer pricing bylaws
- DTA texts: KSA-Egypt, KSA-Oman, KSA-Morocco
- Big-4 advisory memos (anonymized internal references)

## Audiences
Primary: CFO, Head of Tax, CEO, Board Audit Committee.
Secondary: Country Managers, Legal, Treasury, External advisors.
