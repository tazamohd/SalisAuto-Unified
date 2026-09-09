# Strategic Plan and Major Bets

| | |
|---|---|
| **Audience** | Founder, CTO, board, lead investors, senior engineering hires, acquirer diligence teams |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_okrs_and_milestones.md](02_okrs_and_milestones.md), [../01_Ideation_and_Conceptualization/02_concept_origin_and_validation.md](../01_Ideation_and_Conceptualization/02_concept_origin_and_validation.md), [../14_Scaling_and_Growth/README.md](../14_Scaling_and_Growth/README.md), <../../Lettered_Project_Structure/C Strategic Planning/> |

## Summary

This document restates SALIS AUTO's strategic posture and north-star objective, then codifies the seven strategic bets made between mid-2023 and Q1 2026 using the company's Strategic Decision Record discipline. Each bet is presented as situation, decision, outcome and "what we would do differently". It closes with the four bets still in front of the company and the meta-lessons that recur across all of them.

## Strategic posture and north star

The bet at the company level is that Saudi independent garages will adopt vertical SaaS the way Saudi accountants adopted ZATCA: late, fast, and around the regulatory forcing function. The advantage is being Arabic-first, ZATCA-native and priced for owners. The risk is moving too slowly while a foreign competitor or an OEM solution captures the segment.

The three-year north star in the planning library: by the end of Year 3, SLIS-GMS is the default operating system for independent garages in KSA and the credible candidate to be the default across the GCC by Year 5. "Default" is defined as at least 5% of KSA's ~25,000 independent establishments using it daily, at least 12 chains of 3+ branches on the upper tiers, at least SAR 15M ARR, and recognition in the Saudi accounting community as the de-facto garage software. The longer vision, stated in the strategic business plan, is to be the regional standard across the GCC by 2030 with embedded financial services on top of the operating layer.

Five strategic pillars: Arabic-first product, compliance as moat, owner-friendly pricing, mobile-first workflow, and an open ecosystem with a public API and webhooks.

## The Strategic Decision Record discipline

From late 2023 every consequential bet has been written up as a one-page Strategic Decision Record with eight fields: title, date, context, alternatives considered, decision, rationale, owner and review date. Each record gets an outcome appendix at its review date, originally 6 or 12 months later and now 90 days for high-priority bets. A bet is "strategic" if it is hard to reverse, shapes decisions for at least a year, and had reasonable alternatives. More than 30 smaller records exist (Drizzle over Prisma, the bilingual UI library, tier structure, loyalty design); the seven below are the ones investors and acquirers ask about.

## The seven bets

| # | Bet | Decision (date) | Outcome to Q1 2026 |
|---|---|---|---|
| 1 | Architecture | Modular monolith over microservices (Q3 2023) | 200 customers at 99.7% uptime against a 99.5% target; 100+ modules absorbed without re-architecture; ~25 engineers |
| 2 | Hosting | Replit for early iteration, then staged migration to a KSA-resident production stack (Q3 2023 to Q1 2024, executed through Q1 2025) | Managed PostgreSQL, container orchestration, CDN and load balancer in place by the 100-customer mark |
| 3 | Model | GPT-4o primary behind a multi-provider abstraction, Claude documented as secondary, open-source fallback queued (Q2 2024) | 73% AI Service Advisor acceptance (target 60%), 41% chatbot self-resolution, 65% faster insurance claims; governance wrapper cited in three enterprise deals |
| 4 | Market | Vertical KSA-first, GCC in Year 2, MENA in Years 3 to 4 (Q3 2023, re-validated Q1 2024) | 90% retention, 4.6 CSAT, +62 NPS; UAE pilot begun; Egypt queued |
| 5 | GTM | Direct field sales primary, partner-assist secondary, self-serve tertiary (Q1 2024, refined Q3 2024) | 200 customers; ACV grew from ~SAR 14,400 at launch to SAR 24,000 to 72,000 weighted; partners ~20% and self-serve ~10% of new logos |
| 6 | Parts Network | Build in-house with 12 to 15 vetted suppliers in Riyadh and Jeddah (Q3 2024) | 25+ suppliers live; ~15% of customer parts volume (target 30% by Year 2, tracking to 25%); pricing intelligence and supplier scores now in routing |
| 7 | AI build vs buy | Consume frontier models with abstraction; re-evaluate if inference cost exceeds 8% of gross revenue, a use case is accuracy-bottlenecked, or regulation requires full residency (Q4 2024) | Inference cost ~3% of gross revenue; no trigger hit; reviewed quarterly |

### What the founders would do differently

- **Bet 1.** Enforce module boundaries as a hard discipline earlier; invest in a durable job queue earlier (workers were built ad hoc, later consolidated on Redis + BullMQ).
- **Bet 2.** Start the migration two months earlier; build observability in parallel rather than during the migration.
- **Bet 3.** Build the multi-provider abstraction from day one (retrofitting cost about two weeks); start the AI Human Rights Impact Assessment in Q3 2024 rather than Q1 2025.
- **Bet 4.** The bet was right; spend more time educating investors on why depth-first beats a TAM-maximalist pitch.
- **Bet 5.** Establish the formal sales function at customer 30 rather than customer 60; the delay cost a quarter of pipeline coverage in 2024.
- **Bet 6.** Start supplier recruitment earlier (the first six took three months each); build the dispute-resolution flow before launch.
- **Bet 7.** Make the re-evaluation triggers visible in the AI Governance package so the team stops re-litigating a settled question.

## The bets still in front (2026 to 2027)

| Bet | Question | Precursor |
|---|---|---|
| A: Embedded finance | Whether to become a credit intermediary (workshop-to-customer or workshop-to-supplier) with the SAMA implications | Tabby and Tamara BNPL integrations |
| B: OEM data partnerships | Whether to negotiate VIN-decoded service history, recall and parts-compatibility data with Toyota, Nissan or Hyundai | Current early-stage OEM integrations |
| C: Expansion sequencing | UAE next (closer regulatory profile) or Egypt (larger, harder market) | UAE pilot |
| D: Native mobile | Whether the PWA approach that holds at 200 customers will hold at 2,000 | Phase 11 PWA |

Each will receive a Strategic Decision Record.

## Three-year strategic bets by year (planning library)

| Year | Theme | Bets |
|---|---|---|
| 1 | Prove the wedge | Ship the MVP small and right; design-partner-led roadmap; every release passes ZATCA conformance; Riyadh, Jeddah and Dammam only; founder leads sales |
| 2 | Scale the wedge | Eight secondary cities; trusted-accountant and reseller channels; parts marketplace beta with five distributors; hire Head of People, Compliance Officer and in-house accountant; measured marketing engine |
| 3 | Defend, adjacent, cross-border | UAE and Bahrain; parts-financing pilot with a SAMA-licensed partner; direct-billing pilots with two insurers; fleet APIs for corporate accounts; distribution via associations, colleges and SME programmes |

Derailers named for each year: seed delays, ZATCA certification delays, design-partner churn and hiring lag (Year 1); a US or EU competitor with Saudi backing, cloud costs up 20%+, ZATCA Phase 3 emergency work, sales-hire churn (Year 2).

## Cross-cutting lessons

1. **Reversibility is the most important variable.** Reversible decisions (AI provider, channel mix) are made fast and reviewed often; irreversible ones (architecture, market focus, founding team) get the slow treatment.
2. **The first 90 days of an outcome are the most informative.** Review cadence was shortened accordingly.
3. **Build versus buy is asymmetric.** Build costs are hidden in carrying cost; the default for non-core capabilities is buy.
4. **Saudi-specific choices are systematically undervalued by global advisors.** KSA-first, in-Kingdom hosting and Arabic-first UI were seen as unnecessary localisations and turned out to be deal-determining.

## Open items

- The strategic-bets record cites a three-person founding engineering team; the HR plan shows a Year 1 engineering team of 11. Confirm the headcount at each bet's date `[to confirm]`.
- Bet C (UAE versus Egypt) is due a Strategic Decision Record; none is in the library yet.
