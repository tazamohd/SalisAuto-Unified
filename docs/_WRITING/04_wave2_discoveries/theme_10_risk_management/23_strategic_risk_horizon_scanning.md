# Strategic Risk Horizon Scanning — SalisAuto / SLIS-GMS

## Executive Summary

Strategic risk horizon scanning at SalisAuto/SLIS-GMS is a quarterly forward-looking process that identifies emerging risks and opportunities outside the existing risk register. Where the standard risk register captures known and quantified risks, horizon scanning captures weak signals, structural trends, and discontinuities that could materially affect the strategic plan within 6-36 months. This document defines the scanning methodology, the trend categories monitored, the quarterly process cadence, and how horizon outputs feed strategic planning and risk treatment. Current top horizon themes: Saudi automotive market structural shifts (EV adoption, Vision 2030 mobility), AI-enabled inspection and diagnostics, evolving PDPL enforcement, and regional cloud market consolidation.

## Table of Contents

1. Purpose and Distinction from Risk Register
2. Scanning Methodology
3. Trend Categories
4. Quarterly Forward Look Process
5. Integration with Strategy and Risk
6. Tooling and Sources
7. Use Cases

## 1. Purpose and Distinction from Risk Register

Risk registers are inherently backward-looking: they capture risks that have been observed, named, scored, and treated. Horizon scanning, by contrast, looks forward into the strategic planning window and asks: what could disrupt our assumptions before we have the chance to add it to the register?

```
        Past <----------- NOW ----------> Future
        |                 |               |
   Lessons         Current Risk      Horizon
   Learned         Register          Scan
   (Theme 12       (this theme       (this doc)
   Doc 23)        treatments)        
        |                 |               |
   Look back        Look around       Look ahead
   6-24 mo          0-12 mo          6-36 mo
```

Horizon scanning explicitly accepts that many identified trends will not materialize as risks. The value is in (a) earlier preparation when they do, (b) better strategic option generation, and (c) reduced cognitive surprise at the executive level.

## 2. Scanning Methodology

The methodology adopts a structured PESTLE+T framework (Political, Economic, Social, Technological, Legal, Environmental, plus Threat actors), screened through three filters:

1. **Relevance filter.** Does the trend plausibly affect SalisAuto's market, operations, regulatory environment, supplier base, talent pool, or customer base?
2. **Velocity filter.** What is the expected time horizon for material impact? Categorized as Near (0-6 months), Mid (6-18 months), Far (18-36 months).
3. **Materiality filter.** What is the magnitude of impact under base, upside, and downside scenarios?

Trends that pass all three filters become tracked horizon items. Each tracked item is assigned a steward (executive sponsor), a refresh cadence, and a set of leading indicators.

| Step | Activity | Owner | Output |
|---|---|---|---|
| Scan | Information gathering | Strategy + Risk + functional leads | Raw signal log |
| Sift | Apply 3-filter screening | Risk team | Candidate horizon items |
| Score | Materiality assessment | Sponsor + analyst | Item scorecard |
| Steward | Assign owner, indicators | Risk Committee | Tracked items list |
| Share | Quarterly briefing pack | Risk team | Horizon brief |
| Sync | Strategy integration | EXCO | Strategic actions |

## 3. Trend Categories

Trends are organized into eight categories. Each category maintains 5-12 tracked items at any time.

**Regulatory and policy.** Vision 2030 program updates, PDPL enforcement evolution, ZATCA digitization roadmap, Ministry of Transport vehicle inspection regulation, Saudi central bank fintech rules affecting payments.

**Market and customer.** Saudi vehicle parc composition (ICE vs EV vs hybrid), parts aftermarket size and structure, OEM direct-to-consumer initiatives that might bypass aftermarket, B2B customer concentration trends.

**Technology.** AI/ML maturation in inspection diagnostics, edge computing in garages, OBD-II/UDS protocol evolution, EV diagnostic standards, cloud market consolidation, identity and auth (e.g., NAFATH integration evolution).

**Competitive.** New entrants in Saudi garage management software, regional consolidators, OEM-built garage networks, marketplace pure-plays from adjacent verticals (e.g., e-commerce expanding into auto parts).

**Talent.** Saudi engineering talent supply, Saudization rate evolution, remote work norm changes, AI productivity multiplier expectations.

**Supply chain.** Global parts manufacturing geography (China + Tier 2 nations), shipping route disruptions (Red Sea, Suez), critical minerals constraints (EV battery materials), counterfeit ecosystem evolution.

**Macro/economic.** Oil price scenarios, Saudi GDP growth, regional currency dynamics, inflation trajectory, interest rate environment affecting B2B credit.

**Threat landscape.** Ransomware ecosystem changes, supply chain cyberattacks (SBOM relevance), AI-enabled fraud, regulator-mandated security disclosures.

```
   Horizon Category Distribution (Q1 2026)
   
   Regulatory      ##########  10 items
   Market          #######     7 items
   Technology      ##########  10 items
   Competitive     #####       5 items
   Talent          ####        4 items
   Supply chain    ######      6 items
   Macro           #####       5 items
   Threat          ########    8 items
                   --- total: 55 tracked
```

## 4. Quarterly Forward Look Process

The quarterly forward look (QFL) is delivered to EXCO and the Risk Committee within 6 weeks of quarter close. The standard process:

**Weeks 1-2 (Scan).** Functional leads contribute curated signals from their domains. Strategy team synthesizes external research. Risk team maintains the master signal log.

**Weeks 3-4 (Score).** Each candidate horizon item is scored on materiality (1-5) and time horizon. Items with materiality 4-5 in Near or Mid horizon receive deep-dive treatment.

**Week 5 (Synthesize).** The QFL pack is drafted, combining:
- Top 5 emerging risks (with leading indicators)
- Top 5 emerging opportunities
- Status update on previously identified trends
- Changes in scoring or velocity
- Recommended strategic actions

**Week 6 (Share).** QFL is presented to EXCO. Strategic actions are assigned. Risk Committee reviews and integrates relevant items into the formal risk register or into the strategic risk appetite review.

## 5. Integration with Strategy and Risk

Horizon outputs feed three workstreams:

**Risk register additions.** Trends that have crossed velocity or materiality thresholds become formal risk register items with treatment plans. The threshold is documented: when leading indicators reach predefined levels, escalation is automatic.

**Strategic option generation.** Identified opportunities feed the strategy refresh cycle. Examples from 2025: EV diagnostics partnership exploration, AI inspection co-pilot pilot, regional expansion option analysis.

**Capability investment decisions.** Trends with long lead-time capability implications (e.g., EV diagnostic engineering skills, AI/ML platform investment) inform multi-year capability plans.

```
   Horizon ---> +-------------+
   Trends       | QFL Pack    |
                +------+------+
                       |
        +--------------+--------------+
        |              |              |
        v              v              v
   Risk Register   Strategy       Capability
   Treatment       Refresh        Investment
   (formal)        (annual)       (multi-year)
        |              |              |
        v              v              v
   Quarterly       Annual         Budget
   Risk review     plan           cycle
```

## 6. Tooling and Sources

The horizon scanning function relies on a curated source library:

| Category | Source Examples |
|---|---|
| Regulatory | Saudi Gazette, ZATCA bulletins, NCA advisories, PDPL/SDAIA updates |
| Industry | OEM analyst days, Saudi automotive trade press, regional consulting reports |
| Technology | Engineering conferences, vendor roadmaps, open-source community signals |
| Threat | NCA threat intel, ISAC feeds, vendor security advisories |
| Macro | IMF/World Bank reports, SAMA bulletins, oil market analyses |
| Talent | Saudi labor ministry data, university partnership signals, recruitment market data |

Tooling includes a horizon item tracker (lightweight database with materiality scores, indicators, status notes), a signal log (raw inputs with classification), and a QFL template repository.

## 7. Use Cases

**Use Case A — EV Diagnostic Capability Build.** Q3 2025 horizon scan identified accelerating EV penetration in Saudi fleet purchases led by government and large corporate fleets. Materiality scored 4 (Mid horizon). Leading indicators included incentive program announcements and OEM EV launch schedules. Strategic action: form EV diagnostics working group, evaluate 3 telematics partners, build capability roadmap. By Q1 2026 the working group had delivered a 12-month capability plan with budget approval.

**Use Case B — PDPL Enforcement Velocity Shift.** Q2 2025 horizon scan flagged that enforcement actions from PDPL regulator had begun moving from advisory to material fines for foreign technology providers. Materiality re-scored from 2 to 4. Strategic action: accelerate PDPL maturity assessment (already in progress) and add data subject request audit prep (now Theme 11 Doc 22) to the audit playbook program.

**Use Case C — Logistics Route Disruption.** Q4 2024 horizon scan flagged elevated Red Sea / Bab-el-Mandeb disruption risk. Materiality scored 3 (Mid). Leading indicators tracked included insurance premiums and major carrier rerouting announcements. Q1 2025 indicators crossed escalation thresholds; risk moved to register; supply chain alternative routing analysis commissioned, completed Q2 2025; dual-route capability stood up for critical SKUs.

## Related Topics

- Theme 10 / Doc 22: Supply Chain Risk Assessment
- Theme 10 / Doc 25: Risk Metrics Governance
- Theme 17 / Founder Executive Strategy
- Theme 02 / Vertical Plays — Strategic Option Generation

## Sources

- Saudi Vision 2030 program documents
- PDPL Executive Regulations
- NCA threat advisories
- SAMA economic bulletins
- Internal strategy team market analysis

## Audiences

- EXCO
- Risk Committee
- Strategy function
- Functional executive sponsors of horizon themes
- Board Strategy Committee (annual presentation)
- Internal Audit
