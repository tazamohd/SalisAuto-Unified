# ESG Framework

| | |
|---|---|
| **Audience** | Founder, public-affairs lead, people-operations lead, head of security, finance, board members reviewing the annual report |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_vision_2030_alignment_map.md`, `03_esg_metrics_and_reporting.md`, `../../Stage_E_Templates/` (compliance register), `/c/docs/_WRITING/_PROJECT_PLANS/51_esg_sustainability_plan.md` |

## Summary

This document is SALIS AUTO's environmental, social, and governance framework: the principles it commits to, the materiality assessment that decides which themes matter for a software company serving Saudi garages, and the concrete commitments under each of the three letters. It exists so that ESG claims made to investors, enterprise customers, and government programmes rest on the same honest baselines, and so that no one on the team writes a sustainability claim that cannot be measured. The reporting ladder and KPIs live in `03_esg_metrics_and_reporting.md`.

## 1. Principles

1. Align with Saudi Vision 2030 and the Saudi Green Initiative.
2. Environmental claims must be measurable and honest. No greenwashing.
3. Social impact is created through customer success and Saudization, not press releases.
4. Governance is the bedrock. Without it, E and S claims are noise.
5. Reporting matches the company's scale: thin in Year 1, formal by Year 3 in anticipation of institutional capital.

## 2. Materiality assessment

The ESG plan maps themes by relevance to the business and its stakeholders. Because SALIS AUTO is a cloud software company, physical-product themes rank low and data, people, and governance themes rank high.

| Materiality | Themes | Why it ranks here |
|---|---|---|
| High | Saudization and local-talent development; customer SME digitisation (Vision 2030); data privacy and protection (PDPL); cybersecurity posture; governance and ethics; energy footprint of cloud and operations | Directly tied to the licence to operate in KSA, to enterprise procurement, and to the Vision 2030 narrative |
| Medium | Workforce diversity, equity, and inclusion; supplier responsibility; community engagement | Matters to talent brand and to some enterprise buyers; builds over Years 2 and 3 |
| Lower (current scope) | Physical-product circularity; direct land and water use | Not material for a software business; revisit only if hardware bundles grow |

Review the assessment annually alongside the Vision 2030 refresh, and whenever the company enters a new country or adds a hardware line.

## 3. Environment

| Area | Commitments |
|---|---|
| Cloud and energy | Prefer in-Kingdom hosting providers that report energy and carbon; track cloud unit-energy approximations using cost as a proxy; publish an annual emissions estimate covering Scope 2 and a Scope 3 proxy; optimise workloads through off-peak batch jobs and idle scale-down |
| Office | Energy-efficient lighting and equipment; paper-light operations; recycling where local infrastructure supports it; sustainable supplier preference when cost is comparable |
| Travel | Default to virtual meetings where they work; a carbon-aware travel policy; track travel emissions |
| Customer-side impact | Help garages cut paper waste through digital invoices and digital job cards; quantify paper saved in the annual report as an educational metric |

The customer-side line is the one most specific to SALIS AUTO. Every ZATCA e-invoice, digital job card, and portal-delivered quote replaces a printed document at a garage, and the platform can count them. The plan asks that this be reported honestly as an educational figure rather than as a carbon offset claim.

## 4. Social

### 4.1 Workforce

- Saudization per the workforce localisation plan: Green tier in Year 1 at 17 headcount, Green plus a 5% buffer in Year 2 at 35, Platinum aspiration in Year 3 at 70. Details in `02_vision_2030_alignment_map.md`.
- Diversity and inclusion, with a female-participation goal of more than 20% in Year 1, 25% in Year 2, and 30% in Year 3.
- Equitable pay: compensation bands apply equally to Saudi and non-Saudi staff, with no Saudi-specific lower band.
- Learning and development through the career ladder and the customer academy.
- Workplace safety and mental-health support resources.

### 4.2 Customers (independent SMEs)

- Digital inclusion: bring independent garages into the digital economy.
- Free Arabic education content through the customer academy.
- Affordable pricing per the financial plan.
- Accessibility in product, with the design system targeting WCAG 2.1 AA.

### 4.3 Community

- Vocational education partnerships with TVTC and universities.
- Local supplier preference.
- Charitable and Zakat contributions where appropriate.

### 4.4 Supply chain

- A vendor code of conduct, adopted in Year 2 and covering 100% of material vendors.
- Annual audits of material vendors.
- PDPL clauses in every vendor contract that touches personal data.

## 5. Governance

Governance is cross-linked to the corporate governance manual and the security and compliance plan rather than duplicated here. The ESG-relevant commitments are:

| Commitment | Status target |
|---|---|
| Anti-bribery and anti-corruption policy | Adopted and trained |
| Whistleblower channel | Live and communicated to all staff |
| Conflict-of-interest discipline | Annual declarations |
| Audit independence | Maintained from first external audit |
| Diverse board | Year 3 and beyond aspiration |
| Security baseline | 100% MFA and 100% mobile-device management in Year 1; ISO 27001 certification in Year 3 |
| Privacy | Zero PDPL incidents each year; SDAIA notifications filed as a data controller |

## 6. Targets by year

| Year | Targets |
|---|---|
| Year 1 (honest baselines) | Saudization Green tier; female participation above 20%; 100% MFA and 100% MDM; zero PDPL incidents; energy and emissions baseline established |
| Year 2 | Saudization Green plus 5%; female participation above 25%; 10% year-on-year reduction in unit cloud energy intensity; ESG section in the annual report aligned to SASB; vendor code of conduct adopted |
| Year 3 | ISO 27001 certified; Platinum-tier Saudization aspiration; female participation above 30%; externally reviewed ESG report; public commitments to additional measurable targets |

Discrepancy to note: the ESG plan sets Year-1 female participation above 20%, while the Saudization plan states the goal as at least 25% by Year 2; the two are consistent as a ladder and are combined that way above.

## Open items

- Choose the cost-to-energy proxy factor for cloud usage and record its source so the Year-1 baseline is reproducible `[to confirm]`.
- Confirm whether the current hosting provider publishes energy and carbon data; the founder canon references an AWS KSA region, the compliance brief references Neon-hosted PostgreSQL `[to confirm]`.
- Decide the counting rule for "paper saved" (invoices only, or invoices plus job cards plus quotes) before the Year-2 report.
- Name the owner of the vendor code of conduct and the date of the first material-vendor audit `[to confirm]`.
