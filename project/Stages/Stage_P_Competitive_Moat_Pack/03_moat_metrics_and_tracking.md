# Moat Metrics and Tracking

| | |
|---|---|
| **Audience** | Founder, head of strategy, finance (investment allocation), leadership team at the quarterly moat review |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_the_seven_moats.md`, `02_competitive_positioning_matrix.md`, `../Stage_C_Templates/` (OKR template), `/c/docs/_WRITING/_PROJECT_PLANS/70_competitive_moat_analysis.md` |

## Summary

This document turns the moat narrative into something the leadership team can score, fund, and review. It carries the seven-archetype scorecard from the moat analysis plan, one tracking metric per moat, the most credible erosion scenario and counter for each top moat, the guidance for splitting incremental investment, and the quarterly review procedure. It exists because the plan's central warning is that shipping a feature or winning a customer is not the same as building a moat, and only measurement keeps that distinction honest.

## 1. The scorecard

The plan scores seven moat archetypes out of 10 today and sets a Year-3 target. The composition, not any single line, is what is defensible.

| Moat archetype | Applies? | Current | Y3 target | Priority | What strengthens it | What erodes it |
|---|---|---|---|---|---|---|
| Regulatory / compliance | Strongly | 5 | 9 | High | Compliance officer (Y2), automated conformance suite, regulator relationships, ZATCA Phase 3 readiness | ZATCA opens a free reference implementation, or competitors match the certification stack |
| Switching cost | Yes | 3 | 8 | High | Multi-branch consolidation, integrations, financial-services bind (Y3), plus export and API tools that earn trust rather than punish exits | A competitor ships a credible migration tool |
| Brand / trust | Yes, especially in KSA | 3 | 8 | High | Arabic-first content, Owner Roundtables, accountant programme, press cadence, founder thought leadership | An Aramco-funded or OEM-backed branded competitor with deeper pockets |
| Distribution | Strongly buildable | 2 | 8 | High | Trusted-accountant programme, reseller channel, vocational pipeline, SME-programme approval, Owner Roundtables | A competitor signs an exclusive with a dominant accounting franchise or buys the top reseller |
| Network effect | Indirectly | 1 | 6 | Medium | Marketplace beta (Y2), insurance integration (Y2), trusted-accountant programme | A larger player offers the same network with subsidised incentives |
| Data | Strongly over time | 1 | 6 | Medium | Tracking-plan discipline, warehouse, dbt mart layer, governance policies | Privacy regulation tightens, or customers refuse data sharing en masse |
| Cost advantage | Partially | 2 | 4 | Low | Engineering efficiency, partner discounts, multi-cloud benchmarking | A mega-scale competitor's structural cost advantage |

The plan describes the moat stack as a chain: distribution feeds brand, brand feeds compliance credibility, compliance is supported by switching cost, switching cost is enabled by the data flywheel from Year 3, and data enables the network effect. The founder-canon view in `01_the_seven_moats.md` names talent, integrations, and the Arabic AI corpus separately; those can be tracked as sub-lines under switching cost and data if the board wants them visible.

## 2. One metric per moat

| Moat | Tracking metric | Source system | Cadence | Owner |
|---|---|---|---|---|
| Regulatory / compliance | ZATCA clearance success rate | E-invoicing submission logs | Monthly | Head of compliance |
| Switching cost | Customer-tenure-weighted retention | Billing and CRM | Quarterly | Head of customer success |
| Brand / trust | Unaided brand recall | Market survey | Semi-annual | Head of marketing |
| Distribution | Pipeline share from channel and referral | CRM source attribution | Monthly | GTM lead |
| Network effect | Marketplace tenant connections | Parts Network dashboard | Monthly | Marketplace product owner |
| Data | Mart-layer data freshness and breadth | Warehouse monitoring | Monthly | Head of data |
| Cost advantage | Unit cost per tenant, trend | Cloud and vendor billing | Quarterly | Finance |

Supporting indicators from the founder canon that enrich the scorecard without replacing it: annual retention (90% reported against an 85% target), competitive churn (low single digits), NPS (+62), CSAT (4.6), named references (30 to 50) and lighthouse accounts (5 to 10), Parts Network suppliers (25+) and routed volume (about 15%), and Saudization band (Platinum or High Green). Each should be re-verified against its system of record before it appears in a board pack.

## 3. Erosion scenarios and counters

The plan works through the most credible erosion scenario for each of the top three moats.

| Moat | It erodes when... | Counter |
|---|---|---|
| Compliance | ZATCA opens a free or cheap reference implementation and compliance becomes table stakes | Layer workflow value above compliance so the product is bought for operations, not for the certificate |
| Brand | An Aramco-backed solution launches with celebrity garage references | Own the accountant and owner channels; brand-by-customer beats brand-by-celebrity |
| Distribution | A competitor signs an exclusive with a national accountant franchise | Hold a portfolio of 50+ trusted accountants rather than one franchise, with non-exclusivity as the baseline contract term |

The competitor watchlist in `02_competitive_positioning_matrix.md` is the early-warning feed for these scenarios. A watchlist item moving from "watching" to "confirmed" should trigger an out-of-cycle moat review.

## 4. Investment allocation guidance

For each incremental SAR spent on moat building, the plan's split is:

| Share | Moat | Typical spend |
|---|---|---|
| 25% | Compliance | Depth, Phase 3 readiness, conformance automation |
| 25% | Distribution | Accountant programme, channel, public affairs |
| 20% | Brand | Arabic content, founder presence, press |
| 15% | Switching cost | Multi-branch, integrations, financial-services bind |
| 10% | Data | Warehouse, tracking |
| 5% | Cost advantage | Engineering efficiency |

The plan's stated strategic identity is the composition of compliance, distribution, and brand, which together take 70% of the split. If a quarter's actual spend drifts materially from this table, the review in section 5 should either re-approve the drift or correct it.

## 5. Quarterly moat review procedure

1. **Prepare.** Two weeks before the leadership offsite, each metric owner in section 2 updates their figure and proposes a 0 to 10 score for their moat with one sentence of justification.
2. **Score.** The leadership team agrees a score per moat and records it against the prior quarter and the Y3 target.
3. **Pick the moves.** For each moat, identify the one or two moves that would materially shift the score next quarter. Reject anything that fails the counterfactual test in `01_the_seven_moats.md`.
4. **Name the threats.** Review the competitor watchlist and the erosion scenarios; decide which threats should worry the team this quarter.
5. **Allocate.** Compare planned spend against the section 4 split and adjust.
6. **Record.** Store the scores, moves, and threats in the strategy folder with the date, and update the pitch deck moat slide if a score changed by 2 points or more.

A short template for the record:

| Quarter | Moat | Prior | Now | Y3 | Move(s) committed | Threat flagged |
|---|---|---|---|---|---|---|
| | | | | | | |

## 6. Anti-patterns to avoid

- Confusing "we shipped a feature" with "we built a moat".
- Confusing "we won a customer" with "we won a moat".
- Building features a competitor can replicate in a quarter and calling them a moat.
- Spending on the cost-advantage moat while the company is sub-scale.
- Outsourcing compliance to a vendor whose moat then exceeds SALIS AUTO's own.

## Open items

- Confirm which of the section 2 metrics already have a dashboard and which need instrumenting before the first scored review `[to confirm]`.
- Agree whether the board sees the seven-archetype scorecard, the founder-canon seven, or both.
- Set the date of the first quarterly moat review and the metric owners by name `[to confirm]`.
