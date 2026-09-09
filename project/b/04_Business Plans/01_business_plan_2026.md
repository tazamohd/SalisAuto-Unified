# Business Plan 2026

| | |
|---|---|
| **Audience** | Founder and executive team, board, investors, department heads |
| **Status** | Draft v1.0 (summarises the PMO-approved plan SA-MGT-002 v1.0 of 2026-08-31) |
| **Last updated** | 2026-09-05 |
| **Related** | `02_go_to_market_plan.md`, `03_post_launch_growth_plan.md`, `../03_Business & Financial Documentation/02_financial_projections.md`, `../../2/business-plan.md` |

## Summary

The 2026 business plan positions SALIS AUTO as the only Arabic-first, ZATCA-native workshop management platform in a Saudi aftermarket where most workshops still run on paper, spreadsheets, or fragmented tools. It sets a Year-1 target of SAR 1.2M ARR from 50 customers and a Year-3 target of SAR 12M ARR from 500 customers across three Saudi cities, funded by a SAR 3M seed and a SAR 10M Series A. This summary restates the plan's market analysis, product scope, revenue model, team, projections, risks, and success criteria.

## Executive summary

- Market: a SAR 45B+ automotive aftermarket in which 70% of workshops operate on paper, spreadsheets, or fragmented tools; ZATCA Phase 2 e-invoicing is the regulatory forcing function.
- Product: 13 operational domains across 191+ screens on a multi-tenant architecture.
- Value propositions with numbers: estimate approval cycle from 48 hours to 4 hours; invoice processing from 15 minutes to 2 minutes; workshop throughput up 25%; procurement cycle down 40%.
- Targets: SAR 1.2M ARR and 50 customers in Year 1; SAR 12M ARR and 200+ customers (500 in the projection table) in Year 3.

## Market analysis

| Segment | Workshops | Bays | Share | Character |
|---|---|---|---|---|
| Micro | 12,000 | 1 to 4 | 69% | Owner-operated, paper-based |
| SMB | 4,500 | 5 to 20 | 26% | Some digital tools, growing |
| Enterprise | 800 | 20+ | 5% | Dealer-affiliated or chains |
| Total | 17,300 | | 100% | |

| Metric | Calculation | Value |
|---|---|---|
| TAM | 17,300 workshops times SAR 18,000 average annual SaaS spend | SAR 311M |
| SAM | SMB plus Enterprise, 5,300 workshops | SAR 159M |
| SOM | 10% of SAM over five years | SAR 16M |

Note: the strategic plan sizes the market differently (about 25,000 independent garages, SAR 25 to 30B aftermarket, 7,500 SaaS-ready) and older briefs cite 85,000 garages. This plan's 17,300 figure is sourced from GOSI and Ministry of Commerce registry data.

## Product scope

Thirteen domains: workshop operations, inventory and procurement, finance and accounting (ZATCA, AR/AP, GL, bank reconciliation), CRM and marketing, HR and team, admin portals, AI platform, customer portal, technician portal, supplier portal, reports and analytics, quality control, and insurance integration. Arabic is the primary RTL-native interface with English secondary; all reports are bilingual and ZATCA documents are in Arabic.

The plan describes 14 roles with SAR approval limits (for example Owner unlimited, Finance Manager SAR 100,000, Branch Manager SAR 50,000, Parts Manager SAR 25,000, Service Advisor SAR 10,000, Technician and QC Inspector zero). The shipped platform's RBAC catalogue has 24 roles; the 14-role list is the approval-limit subset used in the rebuild track.

## Revenue model

| | Starter | Professional | Enterprise |
|---|---|---|---|
| Monthly | SAR 999 | SAR 2,499 | Custom |
| Annual (17% discount) | SAR 9,990 | SAR 24,990 | Custom |
| Users included | 5 | 15 | Unlimited |
| Branches | 1 | 3 | Unlimited |
| Domains | 6 core | All 13 | All 13 plus custom |
| AI features | Basic | Advanced | Full plus custom |
| API access | Read-only | Full | Full plus webhooks |
| Support | Email | Email and phone | Dedicated CSM |
| Data retention | 2 years | 5 years | Unlimited |
| Custom reports | 5 | Unlimited | Unlimited |
| Training | Self-serve | 2 sessions | Unlimited |

Additional streams: implementation fees SAR 2,000 to 15,000, training SAR 500 per session, API overages SAR 0.01 per call, data migration SAR 3,000 to 10,000, custom integration SAR 5,000 to 25,000, parts marketplace 2% of GMV, premium support SAR 500 per month. Revenue mix moves from 75% subscriptions in Year 1 to 60% in Year 3 as API and marketplace revenue grows to 18%.

This tier ladder differs from the fact-sheet tiers (Basic, Standard, Premium) and the strategic plan's SAR 299 to 1,199 ladder; the discrepancy is recorded in `../03_Business & Financial Documentation/01_business_model_and_revenue_streams.md`.

## Unit economics

| Metric | Target |
|---|---|
| CAC (blended) | SAR 5,000 |
| ARPA | SAR 2,000 per month |
| LTV (5-year tenure) | SAR 120,000 |
| LTV to CAC | 24x |
| Payback | 3 to 4 months |
| Gross margin | 75 to 80% |
| Net revenue retention | 110% |

## Competitive landscape

| Competitor | Type | Strength | Weakness |
|---|---|---|---|
| CDK Global | International DMS | Enterprise features | No Arabic, SAR 15K+ per month, 3-month implementation |
| Odoo | Generic ERP | Flexible, open source | Not automotive-specific, ZATCA by plugin |
| SAP Business One | Generic ERP | Enterprise-grade | Over-complex, expensive |
| Local POS tools | Regional | Simple, cheap | Single purpose, no ZATCA |
| Paper and Excel | Status quo | Free, familiar | No compliance, no data |

SALIS AUTO's matrix position: full Arabic RTL, native ZATCA Phase 2, workshop-specific, AI features, multi-tenant SaaS, mobile-first, SAR 999 to 5,000 per month, one-week implementation, local support.

## Team and Saudization

Core team of 21 at Q4 2026: Engineering 8 (CTO, four full-stack, mobile, DevOps, QA), Product 3, Sales 5, Customer Success 3, Operations 2. Hiring roadmap reaches 34 by Q4 2027 and 46 by H2 2028. Saudization (Nitaqat) targets: 30% in Year 1 through Saudi sales and customer success hires, 40% in Year 2 through engineering graduates and internships, 50% in Year 3 through a leadership development programme.

## Financial projections

| | Year 1 | Year 2 | Year 3 | Year 5 |
|---|---|---|---|---|
| Customers | 50 | 200 | 500 | 1,500 |
| ARPA (SAR per month) | 1,500 | 1,800 | 2,000 | 2,500 |
| ARR | SAR 1.2M | SAR 4.8M | SAR 12M | SAR 45M |
| Total revenue with services | SAR 1.5M | SAR 5.4M | SAR 13M | SAR 48M |
| Total costs | SAR 5.8M | SAR 9.2M | SAR 12.7M | SAR 28M |
| Net income | (SAR 4.3M) | (SAR 3.8M) | SAR 0.3M | SAR 20M |

Year-1 costs: personnel SAR 4.2M, infrastructure SAR 360K, marketing and sales SAR 800K, office SAR 300K, legal and compliance SAR 150K.

## Funding

| Round | Amount | Timing | Use |
|---|---|---|---|
| Seed | SAR 3M | Q3 2026 | Engineering and product 45%, sales and marketing 25%, operations 15%, reserve 15% |
| Series A | SAR 10M | Q3 2027 | Engineering 35%, sales and marketing 30%, customer success 15%, infrastructure 10%, reserve 10% |
| Series B (optional) | SAR 25M | Q4 2028 | Market leadership, GCC entry |

## Risks

| Risk | Probability | Impact | Mitigation |
|---|---|---|---|
| Slow adoption | Medium | High | Free pilot, ROI guarantee |
| Higher churn | Medium | High | Dedicated CS, quarterly reviews |
| Competitor with Saudi backing | Medium | High | Speed to market, customer lock-in through depth |
| Data breach | Low | High | SOC 2, penetration testing |
| ZATCA API changes | Medium | Medium | Abstraction layer, rapid response |
| Scalability bottleneck | Medium | Medium | Load testing, horizontal scaling |
| Data migration failures | Medium | Medium | Validation pipeline, rollback plan |

## Year-1 go/no-go criteria

| Criterion | Threshold |
|---|---|
| Paying customers | 30 or more |
| NPS | 40 or more |
| Monthly churn | under 8% |
| ZATCA compliance pass rate | 100% |
| Platform uptime | 99% or more |
| Team retention | 85% or more |

## Open items

- One market-sizing definition should be adopted across the business plan, strategic plan, and briefs.
- One tier ladder and price card should be adopted across the business plan, strategic plan, and product fact sheet `[to confirm]`.
- Year-3 customer count is stated as 200+ in the executive summary and 500 in the projection table; the projection table is used above.
