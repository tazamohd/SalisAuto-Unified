# Master Index — SalisAuto / SLIS-GMS Topic Expansion (All 17 Themes)

**Document type:** Master navigation index for the `_TOPIC_EXPANSION_FULL` corpus
**Audience:** Founder, executive team, investors, sales, customer success, technical DD teams, M&A diligence teams, marketing, communications, recruiters, anyone navigating the SalisAuto knowledge base for the first time
**Status:** Authoritative index — updated each time a new theme or sub-topic is added
**Related canonical surfaces:** `_TOPIC_BRIEFS/00_INDEX.md`, `_TOPIC_FULL/00_INDEX.md`

---

## Executive Summary

The `_TOPIC_EXPANSION_FULL` corpus is the second-generation deep-dive layer of SalisAuto's knowledge base, organised into 17 thematic folders that each contain a theme overview, 5-12 sub-topic deep dives, and a discoveries-log file capturing future-writing opportunities. The first-generation `_TOPIC_FULL` corpus (30 canonical product topics) and `_TOPIC_BRIEFS` (executive-summary briefs) remain the source-of-truth surface for any given module or function; the expansion corpus exists to provide buyer-grade, investor-grade, or operator-grade depth on cross-cutting themes that the canonical topics could not exhaustively cover. This master index provides: (1) a one-line description and folder path for each of the 17 themes; (2) an audience tag indicating who reads each theme first; (3) a priority rating (P0 production / P1 actively maintained / P2 reference / P3 backlog) reflecting how actively the team maintains it; (4) bundling guidance for five common use cases (investor deck preparation, KSA enterprise sales, technical due diligence, regulatory submission, M&A diligence); and (5) a summary of the 350+ additional sub-topics discovered across all themes' `99_discovered_additional_opportunities.md` files, representing the next planned expansion wave.

---

## Table of Contents

1. How to Use This Index
2. The 17 Themes — One-Line Catalogue
3. The 17 Themes — Detailed Catalogue with Sub-Topics
4. Audience Tags and Cross-Theme Mapping
5. Priority Tiers and Maintenance Cadence
6. How to Bundle for Use Cases
7. Discovered Additional Opportunities — Cross-Theme Summary
8. Related Surfaces (`_TOPIC_BRIEFS`, `_TOPIC_FULL`, `_ORGANIZED`)
9. Versioning and Change Log
10. Audiences

---

## 1. How to Use This Index

The expansion corpus is large. The index supports three navigation patterns:

- **By theme.** "I need everything about Saudi regulation": go to `theme_01_saudi_regulatory/`.
- **By audience.** "I am an enterprise prospect's CISO": see the audience-tag mapping in section 4 to pull the relevant themes.
- **By use case.** "I am preparing the investor deck for Series B": see the bundling guidance in section 6.

Each theme's folder contains:
- `00_theme_overview.md` — the navigation document for the theme.
- `01_*` through `NN_*` — the sub-topic deep-dives.
- `99_discovered_additional_opportunities.md` — the backlog of future sub-topics within the theme.

Every theme overview document points to its companion deep-dives and to the related themes. The cross-references form a navigable graph.

## 2. The 17 Themes — One-Line Catalogue

| # | Theme folder | One-line description |
|---|--------------|----------------------|
| 1 | `theme_01_saudi_regulatory` | KSA regulator deep-dives: PDPL, NCA-ECC, SDAIA, SAMA, MoCI, MoMRAH, FASAH, Nitaqat |
| 2 | `theme_02_vertical_plays` | Vertical sub-segments: OEM dealerships, fleets, insurance networks, government, franchise |
| 3 | `theme_03_devops_engineering` | CI/CD, observability, incident response, on-call, deployment engineering |
| 4 | `theme_04_aiml_ops_governance` | AI Governance v2.0.0, MLOps, model evaluation, multi-provider strategy, prompt management |
| 5 | `theme_05_customer_lifecycle` | Activation, expansion, retention, churn prevention, success operations |
| 6 | `theme_06_brand_marketing_assets` | Brand identity, content engine, demand generation, events, public-relations posture |
| 7 | `theme_07_partner_channel` | Regional integrators, parts-supplier partners, accounting-firm channel, OEM partnerships |
| 8 | `theme_08_multi_country` | KSA-to-UAE-to-Egypt-to-Jordan expansion playbook with regulatory and operational depth |
| 9 | `theme_09_hr_talent_strategy` | Talent acquisition, retention, Saudization, executive recruiting, ESOP design |
| 10 | `theme_10_risk_management` | Enterprise risk register, COSO/ISO 31000 alignment, board risk reporting |
| 11 | `theme_11_audit_compliance_playbooks` | Quarterly compliance audits, SOC 2, ISO 27001, ZATCA, PDPL audit playbooks |
| 12 | `theme_12_dr_bcp_tabletop` | Disaster recovery, business continuity, tabletop exercises, runbook drills |
| 13 | `theme_13_hardware_infrastructure` | OBD-II scanners, TPMS readers, diagnostic hardware integration, kiosk hardware |
| 14 | `theme_14_process_excellence` | Lean ops, OKRs, weekly business reviews, process documentation discipline |
| 15 | `theme_15_documentation_km` | Documentation standards, knowledge management, internal wiki discipline |
| 16 | `theme_16_specific_user_journeys` | Persona-specific journeys: technician, service advisor, owner, customer, accountant |
| 17 | `theme_17_founder_executive` | Founder canon: origin, strategic bets, operating principles, vision, moats, capital, exit |

## 3. The 17 Themes — Detailed Catalogue with Sub-Topics

### Theme 1 — Saudi Regulatory Deep Dives
**Folder:** `theme_01_saudi_regulatory/`
**Sub-topics:** 9 (1 overview + 8 regulator dives + 1 discovery)
**Status:** P0 production
**Audience:** Enterprise prospects, government accounts, compliance officers, CISOs, legal counsel
**Documents:**
- `00_theme_overview.md` — regulator map, product surface mapping, navigation
- `01_pdpl_personal_data_protection.md`
- `02_nitaqat_saudization_compliance.md`
- `03_nca_ecc_cybersecurity_controls.md`
- `04_sdaia_ai_governance.md`
- `05_sama_central_bank_requirements.md`
- `06_customs_fasah_integration.md`
- `07_moci_consumer_protection.md`
- `08_momrah_municipal_compliance.md`
- `99_discovered_additional_opportunities.md`

### Theme 2 — Vertical Plays
**Folder:** `theme_02_vertical_plays/`
**Sub-topics:** 9 (1 overview + 7 vertical dives + 1 discovery)
**Status:** P0 production
**Audience:** Sales engineering, vertical-segment account executives, marketing
**Documents:** OEM dealerships; multi-brand independents; commercial fleets; insurance networks; government fleets; franchise networks; specialty workshops; discoveries.

### Theme 3 — DevOps & Engineering
**Folder:** `theme_03_devops_engineering/`
**Sub-topics:** 11 (1 overview + 10 deep dives + 1 discovery; total 12 files)
**Status:** P0 production
**Audience:** Engineering, CTO, technical DD teams, prospective senior engineering hires
**Documents:** CI/CD; deployment engineering; observability stack; incident response; on-call rotation; database operations; secrets management; release management; capacity planning; technical-debt management; discoveries.

### Theme 4 — AI/ML Ops & Governance
**Folder:** `theme_04_aiml_ops_governance/`
**Sub-topics:** 10 (1 overview + 9 deep dives + 1 discovery; total 11 files)
**Status:** P0 production
**Audience:** AI lead, CTO, compliance, board (AI risk section), enterprise DD
**Documents:** AI Governance v2.0.0 deep-dive; multi-provider abstraction; model evaluation; prompt management; AI Human Rights Impact Assessment; fine-tuning strategy; AI fallback patterns; AI audit logging; AI cost management; discoveries.

### Theme 5 — Customer Lifecycle
**Folder:** `theme_05_customer_lifecycle/`
**Sub-topics:** 8 (1 overview + 6 deep dives + 1 discovery; total 9 files)
**Status:** P0 production
**Audience:** Customer success, sales, marketing, head of revenue
**Documents:** Activation playbook; expansion playbook; renewal mechanics; churn-prevention; CSAT/NPS operations; customer-success-managed accounts; voice-of-customer program; discoveries.

### Theme 6 — Brand & Marketing Assets
**Folder:** `theme_06_brand_marketing_assets/`
**Sub-topics:** 12 (1 overview + 11 deep dives + 1 discovery; total 13 files)
**Status:** P0 production
**Audience:** Marketing, communications, founder (for public-facing narrative)
**Documents:** Brand identity; content engine; SEO and bilingual content; events strategy; PR posture; case-study program; social-media discipline; demand-generation; partner co-marketing; founder voice; crisis communications; discoveries.

### Theme 7 — Partner & Channel
**Folder:** `theme_07_partner_channel/`
**Sub-topics:** 9 (1 overview + 8 deep dives + 1 discovery; total 10 files)
**Status:** P0 production
**Audience:** Head of partnerships, business development, channel sales
**Documents:** Partner program tiers; regional integrator playbook; parts-supplier channel; accounting-firm channel; OEM partnerships; insurance carrier partnerships; BNPL partnerships; reseller agreements; discoveries.

### Theme 8 — Multi-Country
**Folder:** `theme_08_multi_country/`
**Sub-topics:** placeholder — discovery file authored; sub-topics queued for Phase 2 expansion
**Status:** P1 actively maintained
**Audience:** Founder, head of strategy, regional GMs (when hired)
**Documents queued:** UAE expansion playbook; Egypt expansion playbook; Jordan expansion playbook; Iraq optionality analysis; regulatory localisation framework; multi-country FP&A; cross-border data architecture; discoveries (5 sub-topics already identified).

### Theme 9 — HR & Talent Strategy
**Folder:** `theme_09_hr_talent_strategy/`
**Sub-topics:** discovery file authored; deep dives queued
**Status:** P1 actively maintained
**Audience:** Head of HR, founder, board (compensation committee when added)
**Documents queued:** Talent acquisition playbook; Saudization at scale; ESOP design; performance management; executive recruiting; learning & development; discoveries.

### Theme 10 — Risk Management
**Folder:** `theme_10_risk_management/`
**Sub-topics:** 9 (1 overview + 8 deep dives + 1 discovery; total 10 files)
**Status:** P0 production
**Audience:** Board, CFO, CISO, head of legal & compliance, audit firm
**Documents:** Enterprise risk register; risk taxonomy and scoring; named risk-event playbooks; risk reporting cadence; insurance program; vendor risk management; product-risk reviews; risk-appetite statement; discoveries.

### Theme 11 — Audit & Compliance Playbooks
**Folder:** `theme_11_audit_compliance_playbooks/`
**Sub-topics:** 8 (1 overview + 7 deep dives + 1 discovery; total 9 files)
**Status:** P0 production
**Audience:** CISO, head of compliance, audit firm, external auditors, ISO/SOC certification bodies
**Documents:** Quarterly compliance audit playbook; SOC 2 readiness; ISO 27001 readiness; ZATCA audit playbook; PDPL audit; NCA-ECC self-assessment; SDAIA AI compliance; discoveries.

### Theme 12 — DR/BCP & Tabletop
**Folder:** `theme_12_dr_bcp_tabletop/`
**Sub-topics:** 6 (1 overview + 4 deep dives + 1 discovery; total 7 files)
**Status:** P0 production
**Audience:** CTO, head of operations, head of customer success, board (BCP section)
**Documents:** DR strategy; BCP framework; tabletop exercise library; incident-response coordination; cross-region failover; discoveries.

### Theme 13 — Hardware Infrastructure
**Folder:** `theme_13_hardware_infrastructure/`
**Sub-topics:** placeholder — phase-2 expansion
**Status:** P2 reference
**Audience:** Product, hardware partnerships, technician-facing product team
**Documents queued:** OBD-II scanner integration; TPMS reader integration; diagnostic tablet hardware; workshop-floor kiosk; barcode/QR scanner integration; bay sensors; discoveries.

### Theme 14 — Process Excellence
**Folder:** `theme_14_process_excellence/`
**Sub-topics:** placeholder — phase-2 expansion
**Status:** P1 actively maintained
**Audience:** COO (when hired), head of operations, all function leads
**Documents queued:** OKR program; weekly business review template; process documentation standards; continuous improvement framework; Lean tools adoption; discoveries.

### Theme 15 — Documentation & Knowledge Management
**Folder:** `theme_15_documentation_km/`
**Sub-topics:** discovery file authored; deep dives queued
**Status:** P1 actively maintained
**Audience:** All employees, especially new hires; head of operations
**Documents queued:** Internal wiki discipline; runbook standards; SDR archive maintenance; postmortem discipline; meeting-notes standard; discoveries.

### Theme 16 — Specific User Journeys
**Folder:** `theme_16_specific_user_journeys/`
**Sub-topics:** placeholder — phase-2 expansion
**Status:** P1 actively maintained
**Audience:** Product, design, customer success, sales engineering
**Documents queued:** Technician journey; service advisor journey; workshop owner journey; customer (vehicle owner) journey; accountant journey; multi-branch manager journey; discoveries.

### Theme 17 — Founder & Executive Surface
**Folder:** `theme_17_founder_executive/`
**Sub-topics:** 8 (1 overview + 7 deep dives + 1 discovery; total 9 files)
**Status:** P0 production
**Audience:** Founder, board, CFO, investors, senior recruits, M&A counterparties, Saudi government strategic partners
**Documents:**
- `00_theme_overview.md` — founder canon overview and narrative-arc framework
- `01_origin_story.md` — why SalisAuto exists; the first 100 customers; pivot moments
- `02_strategic_bets_and_decisions.md` — the seven major bets with situation-decision-outcome
- `03_founder_operating_principles.md` — meeting rhythm, async culture, board management
- `04_five_year_vision.md` — 2030 north-star, revenue trajectory, geographic footprint
- `05_defensibility_moats.md` — the seven moats and their compound effect
- `06_capital_strategy.md` — funding history, milestone-to-raise map, dilution discipline
- `07_exit_optionality.md` — strategic acquisition, IPO, continuation paths
- `99_discovered_additional_opportunities.md` — 25 future-expansion topics in 5 categories

## 4. Audience Tags and Cross-Theme Mapping

The mapping below identifies which themes a given audience should read first.

| Audience | Themes |
|----------|--------|
| Founder / CEO | 17 (canon), 5, 4, 1, 10, 6, 8 |
| CFO | 17 (capital, vision), 14, 10, 11 |
| CTO | 3, 4, 12, 13, 1 (NCA section), 17 |
| Head of Sales | 5, 2, 6, 7, 1 |
| Head of Customer Success | 5, 14, 12 |
| Head of Product | 16, 2, 4, 13 |
| Head of HR | 9, 1 (Nitaqat), 14, 17 (operating principles) |
| Head of Marketing | 6, 17 (origin), 4 (AI governance), 1 (Vision 2030) |
| Board | 17, 10, 11, 4, 12 |
| Lead Investor | 17, 5, 4, 1, 10 |
| Series B prospective investor | 17 (1, 4, 5, 6), 5, 4, 1 |
| Enterprise prospect (CISO) | 1, 11, 4, 10, 12 |
| Enterprise prospect (CFO/procurement) | 1 (ZATCA, MoMRAH), 7, 14 |
| Technical DD team (M&A) | 3, 4, 12, 13 |
| Acquirer (corporate development) | 17 (exit, moats, vision), 5, 8 |
| Saudi government strategic counterpart | 17 (vision, origin), 1, 8 |

## 5. Priority Tiers and Maintenance Cadence

| Tier | Definition | Cadence |
|------|------------|---------|
| P0 production | Customer-facing, board-facing, investor-facing themes that must be current | Reviewed quarterly |
| P1 actively maintained | Important themes that are growing toward P0 status | Reviewed semi-annually |
| P2 reference | Useful themes that are slower-moving | Reviewed annually |
| P3 backlog | Themes in the planning queue but not yet written | Reviewed at strategic offsite |

Current tier assignments:
- **P0:** Themes 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 17 (11 themes)
- **P1:** Themes 8, 9, 14, 15, 16 (5 themes)
- **P2:** Theme 13 (1 theme)
- **P3:** None currently; all 17 themes are at least at P2.

## 6. How to Bundle for Use Cases

Five named use-case bundles indicate which themes to assemble for a specific output.

### Bundle A — Series B Investor Deck Preparation

**Primary themes:** 17 (all), 5 (customer lifecycle), 4 (AI/ML), 1 (regulatory), 10 (risk management)
**Secondary themes:** 6 (brand), 8 (multi-country), 2 (vertical plays)
**Use:** the deck draws on Theme 17 for narrative arc; on Theme 5 for retention/expansion proof points; on Theme 4 for AI moat; on Theme 1 for regulatory moat; on Theme 10 for risk-aware governance. The data room layers in Themes 6, 8, and 2.
**Preparation time:** approximately 3-5 working days to assemble a custom deck from these sources.

### Bundle B — KSA Enterprise Sales Pursuit

**Primary themes:** 1 (regulatory, all sections), 11 (audit playbooks), 4 (AI governance), 2 (vertical plays — relevant segment), 10 (risk)
**Secondary themes:** 17 (origin story for credibility), 6 (case studies), 12 (DR/BCP)
**Use:** the enterprise compliance questionnaire is answered from Themes 1 and 11. The CISO conversation draws on Themes 4, 10, and 12. The closing meeting draws on Themes 17 (origin) and 6 (case studies).
**Preparation time:** approximately 2-3 working days per pursuit.

### Bundle C — Technical Due Diligence (Investor or Acquirer)

**Primary themes:** 3 (DevOps/engineering), 4 (AI/ML), 12 (DR/BCP), 13 (hardware), 11 (audit)
**Secondary themes:** 17 (strategic bets — architecture and AI), 14 (process excellence)
**Use:** the technical DD team examines code quality, deployment hygiene, observability, AI governance, DR/BCP, and compliance. Themes 3, 4, 12 provide the engineering proof; Theme 11 provides the compliance evidence; Theme 17 provides the decision-making context.
**Preparation time:** approximately 4-6 working days to assemble the technical data room.

### Bundle D — Regulatory or Government Submission (Saudi Authorities)

**Primary themes:** 1 (relevant regulator deep-dive), 11 (audit playbook), 17 (Vision 2030 alignment from five-year vision)
**Secondary themes:** 4 (AI governance), 8 (multi-country if cross-border claim), 9 (Saudization)
**Use:** for an SDAIA AI registration, draw on Theme 4 and the SDAIA section of Theme 1; for an NCA-ECC self-assessment, draw on Theme 1 section and Theme 11. For Monsha'at SME-formalisation collaboration, draw on Theme 17 (vision) and Theme 8 (KSA scale).
**Preparation time:** variable by submission complexity, typically 1-3 weeks.

### Bundle E — M&A Diligence (Strategic Acquirer or PE)

**Primary themes:** 17 (all — especially exit, moats, vision, capital), 5 (customer cohorts), 4 (AI), 1 (regulatory), 11 (audit), 10 (risk)
**Secondary themes:** 3 (technical), 6 (brand), 9 (HR/people), 8 (multi-country)
**Use:** acquirer reviews Theme 17 for strategic context; Themes 5, 4, 1, 11, 10 for the value-creation case and risk profile; Themes 3, 6, 9, 8 for the operational depth.
**Preparation time:** approximately 5-8 working days to set up the M&A data room.

## 7. Discovered Additional Opportunities — Cross-Theme Summary

Across the 14 `99_discovered_additional_opportunities.md` files that have been authored so far, a cumulative count of approximately 350+ additional sub-topics has been identified for future expansion. The distribution by theme:

| Theme | Discovery file status | Approximate sub-topic count |
|-------|------------------------|------------------------------|
| 1 — Saudi Regulatory | authored | ~30 |
| 2 — Vertical Plays | authored | ~30 |
| 3 — DevOps/Engineering | authored | ~30 (26 H3) |
| 4 — AI/ML Ops | authored | ~30 (23 H3) |
| 5 — Customer Lifecycle | authored | ~40 (37 H3) |
| 6 — Brand/Marketing | authored | ~30 |
| 7 — Partner/Channel | authored | ~25 |
| 8 — Multi-country | authored | ~5 |
| 9 — HR/Talent | authored | ~6 |
| 10 — Risk Management | authored | ~30 (29 H3) |
| 11 — Audit/Compliance | authored | ~20 |
| 12 — DR/BCP | authored | ~30 (30 H3) |
| 13 — Hardware | not yet authored | TBD |
| 14 — Process Excellence | not yet authored | TBD |
| 15 — Documentation/KM | authored | ~22 |
| 16 — User Journeys | not yet authored | TBD |
| 17 — Founder/Executive | authored | 25 (in 5 categories) |
| **Total (authored discovery files)** | | **~350+** |

The 350+ discovered sub-topics represent the next wave of expansion. The discovery files are themselves a useful artefact: they show, at a glance, which themes are most ripe for further depth (e.g., themes 5, 10, 12 each have 30+ discovered topics, indicating the depth still to come) and which themes have a more bounded scope (e.g., themes 8 and 9 in their current discovery form are more selective).

**Sub-categorisation summary across all 17 themes' discovery files:**

- **Customer-and-success topics (Theme 5 discovery, with cross-overs from Themes 2, 6, 7, 16):** approximately 80-100 sub-topics. Largest category.
- **Engineering, AI, DR/BCP and infrastructure (Themes 3, 4, 12, 13 discovery):** approximately 90 sub-topics.
- **Compliance, audit, risk, regulatory (Themes 1, 10, 11 discovery):** approximately 80 sub-topics.
- **Brand, marketing, partner, channel (Themes 6, 7 discovery):** approximately 55 sub-topics.
- **Strategic, vision, governance, executive (Themes 8, 9, 14, 15, 17 discovery):** approximately 50-60 sub-topics.
- **Vertical-segment specific (Theme 2 discovery):** approximately 30 sub-topics.

The next planned expansion wave will prioritise:

1. Completing the missing pillar documents for Themes 8, 9, 13, 14, 15, 16 (where the discovery file exists but the pillars do not).
2. Selecting the highest-priority discovered sub-topics from Themes 5, 10, 12, 17 for promotion to pillar documents.
3. Adding additional themes if new strategic surfaces emerge (e.g., a future "Theme 18 — Public Listing Preparation" if the IPO path is selected).

## 8. Related Surfaces (`_TOPIC_BRIEFS`, `_TOPIC_FULL`, `_ORGANIZED`)

The expansion corpus does not replace the existing knowledge base; it complements it.

- **`_TOPIC_BRIEFS/`** — 30 executive-summary briefs (the "30-second answer" for each canonical product topic). Useful as a quick orientation before diving into the expansion themes.
- **`_TOPIC_FULL/`** — 30 canonical product topics (5,000-10,000 words each) covering the source-of-truth for product, modules, finance, HR, etc. These are the reference layer that the expansion themes cross-link to.
- **`_ORGANIZED/`** — the original source documentation organised into 18 functional folders (business, technical, security_compliance, etc.). The raw substrate.

The mental model: `_ORGANIZED` is the substrate; `_TOPIC_FULL` is the canonical product reference; `_TOPIC_BRIEFS` is the quick-orientation layer; `_TOPIC_EXPANSION_FULL` is the buyer/investor/operator depth layer organised thematically rather than by canonical product topic.

A reader new to SalisAuto should typically start with `_TOPIC_BRIEFS/00_INDEX.md`, then proceed to relevant `_TOPIC_FULL/` documents for product depth, then to relevant `_TOPIC_EXPANSION_FULL/theme_*/` for cross-cutting buyer-grade depth.

## 9. Versioning and Change Log

The expansion corpus version history:

- **v1.0 (Q1 2026):** Themes 1, 2, 3, 4, 5, 6, 7, 10, 11, 12 production with full pillar coverage. Themes 8, 9, 15 have discovery files only.
- **v1.1 (Q2 2026):** Theme 17 (founder & executive) production with 8 pillar documents and discovery file. Themes 13, 14, 16 placeholder folders created.
- **v1.2 (planned Q3 2026):** Theme 9 pillar documents to complete. First pass of Theme 16 (user journeys) pillar documents.
- **v1.3 (planned Q4 2026):** Theme 8 (multi-country) pillar documents to complete in preparation for Series B narrative.
- **v2.0 (planned 2027):** Promotion of top-priority discovered sub-topics into new pillar documents across multiple themes.

## 10. Audiences

| Audience | First-read recommendation |
|----------|----------------------------|
| Founder | This index, then Theme 17, then Themes 4 and 5 |
| New senior hire | This index, then Theme 17 (operating principles), then their function's primary theme |
| Lead investor (Series A) | This index, then Theme 17 (all), then Themes 5, 4, 1 |
| Series B prospective investor | This index, then Bundle A as listed |
| Enterprise prospect (CISO/Compliance) | This index, then Bundle B as listed |
| Technical DD team | This index, then Bundle C as listed |
| Saudi government strategic counterpart | This index, then Bundle D as listed |
| Acquirer (corporate development) | This index, then Bundle E as listed |
| Press / journalist | This index, then Theme 17 (origin), then Theme 6 (brand) |
| Academic researcher | This index, then Theme 17 and the cross-references |

---

**Maintainer notes.** This master index is the canonical navigation surface for the expansion corpus. When a new theme is added, a new pillar document is written, or a discovery sub-topic is promoted to pillar status, this index is updated as part of the same change set. The index lives at `C:\docs\_TOPIC_EXPANSION_FULL\00_MASTER_INDEX.md` and is referenced from the top of every theme overview document.

Cross-references to verify whenever this index is updated:
- All 17 theme overview documents link back to this index in the "Related Topics" section.
- The `_TOPIC_BRIEFS/00_INDEX.md` cross-references this index in its "Companion knowledge bases" section.
- The `_TOPIC_FULL/00_INDEX.md` cross-references this index similarly.
- The repo-level README (if maintained) links to this index as the entry point for the expansion corpus.
