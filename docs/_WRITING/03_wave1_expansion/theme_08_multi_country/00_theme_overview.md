# Theme 8 — Multi-Country / International Expansion — Overview

> **Theme home document.** This is the entry point for every international, cross-border, multi-currency, multi-locale, in-country-hosting, and country-channel artefact produced for the SalisAuto / SLIS-GMS platform. It establishes why an international playbook is a separate discipline from domestic KSA execution, defines the KSA → GCC → MENA → Africa sequencing logic, lays out the canonical country-prioritisation scoring framework, and introduces the eight sub-topic files that elaborate the playbook from regulatory differences (file 01) through to in-country channel structure (file 07) and the discovered-opportunity backlog (file 99).

---

## Executive Summary

The SalisAuto financial plan calls for Year-3 GCC revenue of $4.5M and an eventual MENA footprint that includes Egypt, Jordan, Morocco, and sub-Saharan Africa as a strategic frontier. That trajectory is impossible without a structured international playbook, because expansion is not just a sales motion — it is a stack of legal, tax, banking, hosting, currency, language, channel, and operational decisions that compound into a multi-quarter critical path per country. A poorly sequenced GCC entry will burn 18 months on regulatory false starts (UAE economic-substance filings missed; Kuwait VAT-readiness work for a tax that does not exist; Qatar local-sponsor disputes); a poorly sequenced MENA entry will burn capital on currency-mismatch losses and stranded software-as-a-service receivables denominated in Egyptian pounds against US-dollar AWS bills. This overview establishes the canonical KSA-first → GCC-second → MENA-third → Africa-fourth sequencing logic, defines the eight-axis country-prioritisation scoring framework (regulatory clarity, market size, payment infrastructure, language alignment, data-residency strictness, channel availability, FX risk, talent depth) used to choose entry order, sketches the four entry modes (passport, lite, full-stack, joint-venture), and explains how the rest of the theme files inter-lock to form an end-to-end country-launch playbook. Every international launch must clear the same six gates: regulatory diligence, banking setup, localisation engineering, channel selection, hosting decision, and revenue-recognition policy.

---

## Table of Contents

1. Why a Structured International Playbook
2. The Four-Tier Sequencing Logic — KSA → GCC → MENA → Africa
3. The Eight-Axis Country Prioritisation Scoring Framework
4. The Four Country-Entry Modes — Passport, Lite, Full-Stack, JV
5. The Six Gates of a Country Launch
6. Cost of Entry — Bottom-Up Model per Country Tier
7. The Country-Manager Operating Model
8. How the Theme Files Fit Together
9. Use Cases — Realistic Demand Scenarios
10. Related Topics and Adjacent Documents
11. Sources
12. Audiences

---

## 1. Why a Structured International Playbook

A first-time international expansion for a B2B SaaS company carries a failure mode that is well-documented in venture-backed software history and that SalisAuto must explicitly engineer against: the **opportunistic-customer trap**, in which a single inbound enquiry from a customer in a neighbouring country triggers a country launch that the company is operationally unprepared for, produces a single high-touch reference customer at unsustainable cost, and then sits dormant for eighteen months while the rest of the business reabsorbs the management attention that the launch consumed. The pattern is recognisable in dozens of GCC and MENA SaaS expansion stories — a Riyadh-based fintech opens a Cairo office for one enterprise customer, spends two years untangling Egyptian central-bank registration requirements, and ultimately divests; a Dubai-based logistics platform takes a Kuwaiti customer's PO without realising that Kuwait Public Authority for Manpower will not issue work permits without a registered local sponsor, and the customer churns when implementation slips by nine months.

A structured playbook breaks this failure mode by making three commitments explicit and non-negotiable. The first commitment is that **country entry is a decision, not a reaction**: an inbound enquiry from a customer in Dubai does not automatically trigger UAE entry; it triggers an evaluation against the country-prioritisation framework, and if UAE is not next in the queue, the prospect is served either via cross-border servicing (the "passport" mode) or politely deferred. The second commitment is that **country entry is sequenced**: each country is launched only after the prior country has cleared a defined operational stability gate (a minimum recurring revenue, a minimum NPS, a minimum churn rate, a minimum operational maturity in local-language support). The third commitment is that **country entry is staffed**: each country has a designated owner — a Country Manager or a Regional GM — whose KPIs are tied to that country's launch and ramp, and whose authority is sufficient to make the trade-offs that an international launch always demands (price localisation, feature de-scope, partner-vs-direct decisions).

The playbook also forces the company to confront the **second-country tax**: the cost of the second country a company enters is always materially higher than the first, because every system that was implicitly single-country (the invoicing engine, the legal templates, the customer-support knowledge base, the marketing site, the pricing-page calculator, the analytics segmentation, the data-residency posture, the BCP plan) has to be retrofitted to be multi-country. The playbook explicitly identifies which systems need to be multi-country-ready before launch and which can be lazily retrofitted at the moment of the second customer in that country.

The third tax that the playbook accounts for is the **founder-attention tax**: the GCC market is sufficiently relationship-driven that a founder-level visit (the CEO meeting with the prospect's family-office owner, the CTO meeting with the prospect's IT director) is often the difference between a closed enterprise deal and a stalled one. This is a finite resource — the SalisAuto founders cannot personally travel to five GCC capitals every quarter — and the playbook is the mechanism that allocates founder-attention to the country and the deal that returns the most strategic value.

## 2. The Four-Tier Sequencing Logic — KSA → GCC → MENA → Africa

SalisAuto's international expansion is organised into four tiers. Each tier has a defining characteristic, an investment envelope, a target country count, and a defined transition criterion to the next tier.

**Tier 1 — KSA (Saudi Arabia).** The home market. Anchor country for product-market-fit, brand, regulatory posture, and reference accounts. KSA accounts for 100% of Year-1 and Year-2 revenue and ~70% of Year-3 revenue at plan. The defining characteristic is that everything in KSA is "tier-1": ZATCA e-invoicing, PDPL data-residency, Saudization (Nitaqat), Arabic-first UX, SAR-only pricing, in-country hosting via Saudi cloud regions. Transition to Tier 2 is gated on $1.5M ARR, sub-5% gross monthly churn, and an NPS above 35 — milestones the financial plan targets in mid-Year-2.

**Tier 2 — GCC (UAE, Kuwait, Qatar, Oman, Bahrain).** The five Gulf neighbours. Tier 2 is characterised by **partial leverage** from the KSA stack — Arabic is shared, the GCC VAT framework provides partial commonality (though rates and exceptions differ), Sharia-compliance frameworks are aligned, and several of the same OEM and insurance partnerships have GCC-wide footprints. UAE is the natural first entry because of the high English-speaker proportion, the relatively benign regulatory environment, and the density of free-zone options for a low-friction legal entity. Kuwait, Qatar, Oman and Bahrain are sequenced behind UAE based on the prioritisation scoring framework in section 3.

**Tier 3 — MENA (Egypt, Jordan, Morocco, Tunisia, Lebanon).** Larger addressable workshop populations (Egypt alone has 30,000+ formal workshops and a much larger informal sector), but with materially harder operating conditions: Egyptian Pound devaluation risk (the EGP lost ~50% of its USD value in 2022–2024 and remains volatile), Jordanian and Moroccan VAT regimes that diverge meaningfully from the GCC standard, Tunisian and Lebanese banking and FX-control regimes that make repatriation of revenue a multi-quarter exercise. Tier 3 is approached with a **distribution-partner-first** mindset: the playbook in `02_mena_expansion.md` and `07_channel_strategy_by_country.md` explicitly defaults to local distributors in MENA rather than direct-entity launches.

**Tier 4 — Sub-Saharan Africa (Kenya, Nigeria, South Africa, Ghana, Ethiopia).** A strategic frontier — the African automotive aftermarket is growing 6–8% annually, mobile-money payment rails (M-PESA, MTN MoMo, Airtel Money) create payment-friction patterns unlike anything in the GCC, and country-specific regulatory regimes (CBN's Nigerian FX controls, the Kenya Communications Authority's data-protection rules) impose obligations the company has no prior experience with. Tier 4 is approached only via **strategic-partner JVs** with regional aftermarket players or with cross-border automotive distributors that already operate at scale (e.g., a JV with Toyota Tsusho Africa, with CFAO, or with Sumitomo's African automotive arms).

```
┌─────────────────────────────────────────────────────────────────────┐
│                    FOUR-TIER EXPANSION SEQUENCING                   │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  TIER 1: KSA          ──> Direct, in-house, Arabic-first            │
│   (Y0-Y2)                  Full stack: legal, tax, hosting          │
│                            Transition gate: $1.5M ARR, NPS 35       │
│                                                                     │
│  TIER 2: GCC          ──> UAE (lite entry) — first                  │
│   (Y2-Y3)                  Kuwait (partner-first)                   │
│                            Qatar (partner-first, local sponsor)     │
│                            Oman (lite + partner hybrid)             │
│                            Bahrain (lite, single-entity)            │
│                            Transition gate: $4.5M ARR, NPS 30+      │
│                                                                     │
│  TIER 3: MENA         ──> Egypt (distributor-led)                   │
│   (Y3-Y5)                  Jordan (distributor)                     │
│                            Morocco (distributor)                    │
│                            Transition gate: country pop > $300K ARR │
│                                                                     │
│  TIER 4: AFRICA       ──> JV-only, no direct entity initially       │
│   (Y5+)                    Kenya, Nigeria, SA, Ghana priority order │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

The transition criterion between tiers is deliberately strict. Tier-2 entry does not begin until KSA hits its stability gate; Tier-3 does not begin until at least three of the five GCC countries have crossed a country-level ARR threshold of approximately $300K; Tier-4 does not begin until a strategic partner is identified and a JV term sheet is signed. Skipping the gate is permitted only by board exception, which forces the founders to confront the second-country tax and the founder-attention tax explicitly rather than rationalising them away.

## 3. The Eight-Axis Country Prioritisation Scoring Framework

Within a tier, country sequencing is decided by a weighted scoring framework across eight axes. Each axis is scored 1–5 (1 = hostile, 5 = excellent), weighted, and summed. The country with the highest weighted score is the next entry candidate.

| Axis | Weight | Description | 1 = hostile | 5 = excellent |
|---|---|---|---|---|
| Regulatory clarity | 15% | Predictability of tax and corporate law | Frequent retroactive changes | Stable, well-documented |
| Market size (TAM) | 20% | Addressable formal workshop count × ARPA | <1,000 workshops | >20,000 workshops |
| Payment infrastructure | 10% | Availability of cards, e-wallets, settlement banks | Cash-only | Cards + e-wallet + open banking |
| Language alignment | 10% | Compatibility with existing locale stack | New script, no overlap | Arabic (free) |
| Data-residency strictness | 10% | Cost-to-comply with local data laws | Mandatory in-country, no foreign cloud | No residency requirement |
| Channel availability | 15% | Density of credible reseller/integrator partners | None | 5+ qualified partners |
| FX risk | 10% | Stability of local currency vs USD/SAR | Major devaluation risk | Pegged to USD |
| Talent depth | 10% | Local technical and commercial talent | Thin, expensive | Deep, affordable |

Applied to Tier 2 (GCC), the framework typically produces a ranking with **UAE first** (high market size, deep talent, English-friendly, multiple free-zone options, AED pegged to USD), **Bahrain second** (small market but excellent regulatory clarity and AWS Bahrain region availability), **Qatar third** (high ARPA, strong payment infrastructure, but local-sponsor requirements add friction), **Kuwait fourth** (high ARPA but slow regulatory processes and a "no-VAT-yet" status that complicates pricing parity), and **Oman fifth** (smaller market, but a fast-improving regulatory environment under Vision 2040).

Applied to Tier 3 (MENA), the framework produces **Jordan first** (small but clear, USD-peg via JOD, strong English/Arabic talent), **Morocco second** (large workshop base, French-Arabic bilingual market, stable MAD), **Egypt third despite its large TAM** because FX risk and bank-repatriation friction depress its weighted score, **Tunisia and Lebanon further out** because of banking instability.

The framework is reviewed quarterly by the executive team. Country scores shift when regulatory environments change (Kuwait introducing VAT would move it up; an Egyptian devaluation event would move it down), and the queue is re-ranked. The framework is also explicitly multi-input: the Head of Channel, the CFO, the CTO, and the Chief Compliance Officer each contribute axis scores from their domain perspective.

## 4. The Four Country-Entry Modes — Passport, Lite, Full-Stack, JV

Once a country reaches the top of the queue, the entry mode is chosen from four options.

**Passport mode** is the lightest entry: SalisAuto signs the customer through its KSA entity, invoices the customer cross-border (in USD or SAR), and serves them remotely. This is the mode used for one-off enterprise customers in a country that has not yet been formally launched. Passport mode has zero entry cost but caps at very low volume — a country with more than three passport-mode customers is a country that should be moving to lite or full-stack.

**Lite mode** establishes a thin in-country presence: a registered legal entity (typically a free-zone company or equivalent), a local bank account, a single full-time hire (a Country Manager), and a localised pricing page. Lite mode does not require local hosting unless the country mandates it. Lite mode is the default entry mode for UAE and Bahrain.

**Full-stack mode** establishes a complete in-country operation: legal entity, local hosting (where required), local-language support team, local hire team (CSM, AE, SE), local banking with multi-currency capability, local-language marketing site, local payment processing, and local regulatory filings. Full-stack mode is the long-run state for KSA, UAE, and the largest MENA countries. It is also the only mode that supports public-sector or enterprise government customers, who generally require an in-country supplier registration.

**JV mode** is reserved for countries where the regulatory or operational complexity is sufficient that going alone would be sub-economic. A JV partner brings in-country knowledge, regulatory navigation, customer relationships, and capital; SalisAuto brings the product, the brand, and the engineering. JV economics typically allocate 30–60% of country revenue to the partner. JV mode is the default for Tier-4 (sub-Saharan Africa) and may be used in Tier-3 (notably Egypt).

| Mode | Entity | Headcount | Hosting | Banking | Use case |
|---|---|---|---|---|---|
| Passport | KSA only | 0 in-country | KSA | KSA | One-off enterprise customer |
| Lite | Free-zone or local | 1–3 | KSA or regional | Local + KSA | UAE, Bahrain, Oman initial |
| Full-stack | Local LLC or onshore | 5–25 | In-country if mandated | Local + multi-currency | KSA, UAE long-run, Egypt |
| JV | Local JV vehicle | Partner-staffed | Per JV agreement | Per JV agreement | Africa, complex MENA |

## 5. The Six Gates of a Country Launch

Every country launch passes through six gates regardless of entry mode. The gates exist to make sure the company does not skip a structural decision under deal pressure.

**Gate 1 — Regulatory Diligence.** Engage a local law firm. Produce a written memo covering corporate-entity options, tax registrations required (VAT, corporate income tax, withholding tax), e-invoicing or fiscal-receipt obligations, data-residency law, labour law, employment-contract templates, and intellectual-property protection. Output: a country regulatory memo, archived in the country folder of the corporate document store.

**Gate 2 — Banking and Treasury Setup.** Open local bank accounts (and multi-currency accounts where relevant). Set up FX hedging facility if the country has FX volatility above a defined threshold. Register with payment processors. Establish a treasury rule for how often local currency is swept to the corporate treasury and at what FX rate. Output: a country treasury policy.

**Gate 3 — Localisation Engineering.** Add the country to the i18n stack. Translate UI strings, legal templates, support knowledge base, marketing site. Add the local currency to the multi-currency architecture. Add the local tax rules to the invoicing engine. Configure date/number formats. Validate RTL or LTR behaviour. Output: a country-locale feature flag in production.

**Gate 4 — Channel Selection.** Choose between direct, partner, and JV motions. If partner, sign one or more partner agreements. If direct, hire the Country Manager. Define the deal-registration boundary so partners and direct do not collide on the same accounts. Output: a country channel plan.

**Gate 5 — Hosting Decision.** Determine whether the country mandates in-country data residency, and if so, which cloud region. Either provision the new region (AWS Bahrain me-south-1, GCP Saudi me-central2, Azure UAE North) or document the legal basis for serving the country from KSA infrastructure. Output: a country hosting architecture document.

**Gate 6 — Revenue Recognition and Reporting.** Adapt the accounting policy for the new country: which entity bills the customer, in which currency, with what tax treatment, under what revenue-recognition rule, with what functional-currency treatment in the group financial statements. Output: a country revenue-recognition memo, signed by the CFO.

Each gate has an explicit owner (the General Counsel for Gate 1, the CFO for Gates 2 and 6, the CTO for Gates 3 and 5, the Head of Channel for Gate 4). No country can announce a public launch until all six gates are passed.

## 6. Cost of Entry — Bottom-Up Model per Country Tier

A bottom-up cost model produces a defensible budget envelope per tier. The model is iterated each time a country is opened, and actual costs are tracked against the model so that the planning becomes more accurate over time.

| Cost component | Tier 1 (KSA) | Tier 2 (GCC lite) | Tier 2 (GCC full) | Tier 3 (MENA) | Tier 4 (Africa) |
|---|---|---|---|---|---|
| Legal entity setup | $25K (one-time) | $5K–$15K | $15K–$40K | $10K–$25K | JV-dependent |
| Local counsel retainer (Y1) | $30K | $20K | $40K | $25K | $50K |
| Country Manager (loaded, Y1) | n/a (home) | $120K | $180K | $80K | n/a (JV) |
| Local support team (3 FTE, Y1) | included | n/a | $250K | $120K | n/a |
| Localisation (one-time) | n/a (home) | $20K–$40K | $40K–$80K | $30K–$60K | $40K–$100K |
| In-country hosting setup | included | n/a | $40K–$80K | optional | per JV |
| Local hosting recurring (Y1) | $180K | n/a | $60K–$150K | optional | per JV |
| Banking + treasury setup | included | $10K | $25K | $15K | per JV |
| Marketing localisation | included | $15K | $50K | $30K | per JV |
| Partner enablement | n/a | $25K | $50K | $40K | per JV |
| Year-1 total (USD) | included in HQ | $215K–$245K | $750K–$1.0M | $350K–$450K | JV-dependent |

The lite-entry envelope of $200K–$250K is the canonical first-year UAE or Bahrain budget. The full-stack envelope of $750K–$1.0M is the canonical full UAE operation, expected only in late Year 3 or Year 4. The MENA distributor-led envelope is materially lower at $350K–$450K because most of the headcount is on the distributor's payroll. The Africa JV cost depends entirely on the deal structure — a typical 50/50 JV with a $250K KSA-side cash contribution against a partner's in-kind contribution is the planning placeholder.

## 7. The Country-Manager Operating Model

The Country Manager (CM) is the linchpin of an in-country operation. The CM role profile, KPIs, decision rights, and reporting line are standardised so that each new country opens against the same template.

The **role profile** is a commercial-operations leader with five-plus years of in-country experience selling B2B software or services, ideally with prior automotive-aftermarket exposure. Native command of the local language is required; English fluency is required; Arabic fluency is preferred for the GCC and northern MENA countries. The CM owns the country P&L, the country regulatory posture, the country channel decisions, and the relationship with the in-country partners.

The **KPIs** are arranged as a balanced scorecard with four axes: (i) revenue — ARR added, expansion ARR, churn ARR; (ii) customer — count of new logos, count of named-account wins, NPS; (iii) operations — Six-Gate completion percentage, regulatory-filing on-time percentage, audit-finding count; (iv) people — local team headcount vs plan, attrition, local talent succession depth. Compensation is 60% base salary plus 40% variable, with the variable weighted 50% to revenue and 50% to the other three axes.

The **decision rights** are explicit. The CM is authorised to sign customer contracts up to a defined ACV ceiling, hire up to a defined headcount ceiling, approve marketing spend up to a defined monthly ceiling, and approve partner agreements within a standard template. Above any ceiling, the CM submits a decision memo to the COO. Compensation, equity, and termination decisions for direct reports are co-signed with the global Head of People.

The **reporting line** is dual: solid line to the COO, dotted line to the Head of Channel for partner-related decisions and to the CFO for treasury and tax decisions. A monthly country business review is run with the COO; a quarterly review is run with the full executive team; a board-level country update is included in the standard board pack for any country above a $500K ARR threshold.

## 8. How the Theme Files Fit Together

- `01_gcc_expansion_sequencing.md` — Per-country deep dives on UAE, Kuwait, Qatar, Oman, Bahrain: regulatory differences (VAT rates, e-invoicing variants), language requirements, partnership-vs-direct decisions, market sizing.
- `02_mena_expansion.md` — Egypt, Jordan, Morocco and the sub-Saharan frontier: currency challenges, payment-rail differences (Fawry, Vodafone Cash, mobile money), market sizing, regulatory posture.
- `03_localization_engineering.md` — The engineering playbook for adding a new locale: i18n extraction pipeline, translation workflow, legal-doc translation, customer-facing template translation, date/number/RTL nuances.
- `04_multi_currency_architecture.md` — Currency storage strategy, FX-rate sourcing (Bloomberg, OANDA, central bank), multi-currency reporting (functional vs reporting), hedging, point-of-sale conversion, accounting implications.
- `05_country_compliance_roadmap.md` — Per-country compliance matrix covering e-invoicing, data-residency, labour-law variations; comparative regulatory grid for 10 priority countries; compliance-cost estimation methodology.
- `06_in_country_hosting_strategy.md` — When data-residency forces local cloud regions; AWS Bahrain me-south-1, GCP Saudi me-central2, Azure UAE North; cost, latency, service availability; hybrid architectures.
- `07_channel_strategy_by_country.md` — Direct vs partner vs JV per market; first-customer playbook per country; UAE free-zone vs mainland; KSA LLC; rep office vs branch.
- `99_discovered_additional_opportunities.md` — Additional international topics surfaced during expansion drafting.

## 9. Use Cases — Realistic Demand Scenarios

**Use case 1 — A UAE prospect arrives ahead of plan.** A Dubai-based fleet operator with 600 vehicles enquires through a referral from a KSA customer. The Country Manager queue says UAE is the next entry but the lite-mode launch is not scheduled for another two quarters. The playbook's response: invoke Passport mode. Sign the customer through the KSA entity in AED, deliver via cross-border servicing. Use the customer as a reference for the formal UAE lite launch when it begins. The customer contract includes a transition clause that allows novation to the UAE entity once it is established.

**Use case 2 — Kuwait introduces VAT.** Kuwait introduces a 5% VAT regime modelled on the GCC unified framework. The country-prioritisation framework's regulatory-clarity axis for Kuwait moves from 3 to 4; market-size unchanged at 3; FX risk stable at 5. Kuwait's weighted score moves up two ranks. The Head of Channel and the COO re-prioritise the GCC sequence: Kuwait moves ahead of Oman in the queue.

**Use case 3 — Egyptian Pound devaluation.** EGP devalues 35% over a quarter. Egypt's FX-risk axis score drops from 2 to 1; the country falls below the entry threshold. The playbook response: defer Egypt entry by one fiscal year; reallocate the budget envelope to advance Morocco entry; document the deferral as a board-noted strategic adjustment.

**Use case 4 — A board member proposes Nigeria entry.** A board member with West African business interests proposes a Nigeria launch. The playbook produces an objective scoring: Nigeria is Tier 4; no JV partner has been identified; the regulatory clarity is 1, FX is 1, payment infrastructure is 3, market size is 4. The weighted score is below the threshold for entry without a partner. The executive response: not a no, but a structured search for a JV partner before re-evaluation. Search timeline is documented.

**Use case 5 — A KSA enterprise customer demands a unified GCC contract.** A large KSA-headquartered insurance group wants one master agreement covering their KSA, UAE, Bahrain and Qatar subsidiaries. The playbook response: the contract is signed by the KSA entity, with country-rider schedules for each non-KSA subsidiary. The country riders specify the local entity that will service that subsidiary once it is in place (UAE lite, Bahrain lite, Qatar passport for now). The pricing is structured as a single master commitment with country-specific delivery SLAs.

## 10. Related Topics and Adjacent Documents

- Theme 1 (Saudi regulatory) — the home-country baseline against which every other country is compared.
- Theme 7 (Partner & Channel) — channel categories overlap with country entry modes; partner agreements are country-scoped.
- Theme 9 (HR Talent) — country-manager hiring, in-country talent acquisition, work-permit logistics.
- Theme 10 (Risk Management) — FX risk and country risk explicitly addressed.
- Theme 13 (Hardware Infrastructure) — in-country hosting overlap with the broader infrastructure topic.
- `02_market_and_business_context.md` (master) — Vision 2030, KSA + GCC framing.
- `03_financials_pricing_and_gtm.md` (master) — three-phase rollout and revenue plan.
- `09_saudi_localization_and_compliance.md` (master) — localisation model template.

## 11. Sources

- GCC Standardization Organization (GSO) framework documents on the unified VAT agreement.
- ZATCA, Federal Tax Authority (UAE), General Tax Authority (Qatar), National Bureau for Revenue (Bahrain) public guidance.
- Saudi Central Bank (SAMA), Central Bank of UAE (CBUAE), Central Bank of Kuwait (CBK) public economic indicators.
- AWS, GCP, Azure regional service availability matrices (me-south-1, me-central2, UAE North).
- Internal SalisAuto master documents `02_market_and_business_context.md`, `03_financials_pricing_and_gtm.md`, `09_saudi_localization_and_compliance.md`.
- Public industry market sizing reports from Frost & Sullivan, IDC MEA, and the GCC Statistical Centre.

## 12. Audiences

- **Executive team and CEO** — the strategic owners of country sequencing and tier transitions.
- **Country Managers** — operational owners of in-country execution; this document is their charter.
- **Board of Directors** — visibility into country-prioritisation decisions and capital allocation.
- **CFO and Treasury** — multi-currency and FX implications.
- **General Counsel** — regulatory and entity-structure decisions.
- **Investors and prospective Series-B participants** — diligence on the international scale story.
