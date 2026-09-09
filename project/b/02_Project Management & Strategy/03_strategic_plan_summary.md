# Strategic Plan Summary

| | |
|---|---|
| **Audience** | Executives, board, investors, functional leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_project_governance_and_methodology.md`, `../04_Business Plans/01_business_plan_2026.md`, `../03_Business & Financial Documentation/02_financial_projections.md`, `../../2/strategic-plan.md` |

## Summary

The three-year strategic plan sets the direction that every other plan rolls up to. It bets that Saudi independent garages will adopt vertical SaaS late, fast, and around the ZATCA forcing function, and that being Arabic-first, ZATCA-native, and priced for owners is the winning position. This summary records the posture, the north-star objective, the year-by-year outcomes, the capability roadmap, and the review cadence.

## Strategic posture

**The bet.** The Saudi independent-garage segment will adopt software the way Saudi accountants adopted ZATCA: late, fast, and around a regulatory deadline.

**The advantage.** Arabic-first product, ZATCA-native compliance, owner-friendly pricing, mobile-first workflow, and an open ecosystem with public API and webhooks.

**The risk.** Moving too slowly while a foreign competitor with Saudi funding, or an OEM-backed free solution for franchise garages, captures the segment.

## North-star objective

By the end of Year 3, SALIS AUTO is the default operating system for independent garages in KSA, and the credible candidate to be the default across the GCC by the end of Year 5. "Default" is defined as:

- at least 5% of KSA's roughly 25,000 independent-garage establishments using the platform daily;
- at least 12 chains of 3+ branches on the chain tier;
- at least SAR 15M ARR;
- recognition in the Saudi accounting community as the de facto garage software.

## The three years

| | Year 1: Prove the wedge | Year 2: Scale the wedge | Year 3: Defend, adjacent, cross-border |
|---|---|---|---|
| Paying garages | 75 | 400 | 1,260 plus 60 multi-branch chains |
| ARR (SAR) | about 540K | about 3.6M | about 15M |
| Geography | Riyadh, Jeddah, Dammam | plus 8 secondary cities (Khobar, Madinah, Mecca, Buraidah, Hofuf, Tabuk, Abha, Yanbu) | UAE and Bahrain entry |
| Product | ZATCA Phase 2 certified, GA at M12 | Multi-branch consolidation, public API, parts marketplace beta | Financial-services layer, multi-country compliance |
| Organisation | about 17 people; founder leads sales | about 35; Head of People, Compliance Officer, in-house accountant | about 70; VP Sales, VP Customer Success, country leads |
| Capital | Seed SAR 12 to 18M closed by M9 to M12 | Series A preparation; ISO 27001 stage 1 | Series A SAR 60 to 90M closed M27 to M30 |

**Year-1 milestones.** MVP demo to design partners (M3); first ZATCA-cleared B2B invoice in production (M3); first paying customer and public beta (M6); 25 paying tenants and growth tier shipped (M9); GA and 75 paying tenants (M12).

**Year-2 milestones.** 8-city expansion and multi-branch consolidation (M14); public API and webhooks (M16); 200 paying tenants and parts marketplace beta (M18); ISO 27001 stage 1 audit (M22); 400 tenants (M24).

Note: the strategic plan is written in SAR with an ARR ladder of SAR 540K, 3.6M, and 15M. The product fact sheet and financial brief use a dollar plan of $1.1M, $2.25M, and $4.5M revenue. They are separate planning documents and are both reproduced in `../03_Business & Financial Documentation/02_financial_projections.md`.

## Capability roadmap

| Capability | Year 1 | Year 2 | Year 3 |
|---|---|---|---|
| Workshop operations | MVP to GA | Multi-branch | Multi-country |
| Inventory | Basic and reorder | Marketplace beta | Marketplace plus financing |
| Customer portal | v0 | Notifications and reviews | Self-serve insurance |
| Reporting | Owner dashboards | Custom reports | Predictive |
| ZATCA | Phase 2 | Phase 3 ready | Multi-country |
| Mobile | PWA | Native shell candidate | Native if needed |
| API | Internal | Public plus webhooks | Marketplace |
| Tenancy | Multi-tenant | Multi-branch | Multi-country |
| Auth | Email OTP and WebAuthn | SSO and SCIM | Identity federation |

## Strategic pillars

1. Arabic-first product: every feature ships in Arabic before English; RTL is the default.
2. Compliance as moat: ZATCA Phase 2, VAT, Zakat, PDPL built in and audited.
3. Owner-friendly pricing: transparent, no hidden modules, no per-seat shock.
4. Mobile-first workflow: technicians on inexpensive Android phones over LTE.
5. Open ecosystem: public API and webhooks from day one.

## Key assumptions and how they are validated

| Assumption | Validation | Decision threshold |
|---|---|---|
| Garages will pay for the growth tier | 20 paid pilots in months 4 to 6 | 14 of 20 renew at month 3 |
| ZATCA Phase 2 readiness is a top-3 buying trigger | 25 owner interviews | 18 or more cite it |
| Multi-role permissions matter above 10 bays | Pilot data | 70% of growth-tier pilots enable 3+ roles |
| Customer portal usage is non-zero | Pilot telemetry | 30% of completed jobs see at least one portal view |

## What can derail the plan

- Seed funding delays or ZATCA certification delays at the regulator (Year 1).
- Design-partner churn and engineering hiring lag (Year 1).
- A US or EU competitor entering with Saudi venture backing (Year 2).
- Cloud costs rising more than 20% year over year (Year 2).
- ZATCA Phase 3 forcing emergency engineering (Year 2).
- SAMA rules for embedded finance delaying the Year-3 financial layer.

## Review cadence and success criteria

Reviewed weekly (KPIs), monthly (business review), quarterly (strategic review and risk refresh), and annually (re-baseline of this plan and all supporting plans, and at each fundraising cycle).

The plan as a whole succeeds if: Year-3 ARR lands within 15% of plan; tenant count within 10%; zero customer-facing ZATCA penalties caused by platform defects; logo retention of at least 90% (Y1), 92% (Y2), 94% (Y3); and NPS trending up each year.

## Open items

- The 25,000-garage market definition in this plan differs from the 85,000-garage figure in older briefs and the 17,300-workshop figure in the 2026 business plan; one definition should be adopted.
- Whether the SAR ARR ladder or the dollar revenue plan is the board's operating baseline `[to confirm]`.
