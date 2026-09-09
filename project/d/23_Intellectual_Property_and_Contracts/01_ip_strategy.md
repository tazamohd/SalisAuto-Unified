# IP Strategy

| | |
|---|---|
| **Audience** | General Counsel, founder, Tech Lead, engineering managers, Head of Marketing, investors and acquirers in diligence |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_contract_templates_overview.md`, `03_trademark_and_brand_protection.md`, `../12_Innovation_AI_and_Future_Trends/`, `../22_Exit_Strategy_and_Succession_Planning/01_exit_optionality.md` |

## Summary

This document sets out how SALIS AUTO identifies, registers, protects and, where useful, shares its intellectual property. The guiding rule is to register what the company depends on and observe what it does not: trademarks are filed before launch, patents are pursued only where they deter, trade secrets are protected through access control and contract, and open source is used and contributed to deliberately. Every line of code, design asset and document created by staff or contractors is assigned to the company, which is what makes the IP register credible in any fundraising, audit or exit.

## 1. Principles

1. Register what we depend on; observe what we don't.
2. Trademark before launch in KSA; expand to the GCC and the Madrid Protocol with the seed round.
3. Defensive patents only where they create a credible deterrent; otherwise publish defensively.
4. Open-source contributions are permitted, monitored and licensed correctly.
5. All IP created by employees and contractors is assigned to the company.

## 2. The IP portfolio at a glance

| Asset class | What is covered | Protection route | Owner |
|---|---|---|---|
| Trademarks | SalisAuto (Arabic and Latin wordmark), SLIS-GMS, the Arabic monogram, sub-brands as launched (Parts, Pay, Academy) | Registration at SAIP, then GCC offices, then Madrid | General Counsel |
| Domains | Primary, defensive and sub-brand domains | Registrar portfolio with renewal alerts | IT and Marketing |
| Copyright | Source code, design assets, illustration, photography, video, documentation, marketing copy, training content | Automatic on creation; ownership secured by assignment | Company |
| Patents | Novel workflows such as a specific multi-bay scheduling algorithm | Utility-model filing in Year 1 if a clear candidate emerges; annual review from Year 2 | CTO and General Counsel |
| Trade secrets | Source code, customer lists, pricing models, roadmap, algorithms, training data and weights | Access control, NDAs, employment terms, office access policy | CISO and General Counsel |

Details of the trademark and domain programme are in `03_trademark_and_brand_protection.md`.

## 3. Trade secrets and access

Named secrets: source code; customer lists; pricing models; the roadmap; algorithms including the ZATCA signer wrapping, multi-bay scheduling and the churn model; and ML training data and weights where applicable.

Controls:

| Control | Practice |
|---|---|
| Access control | Repository and data access by role, aligned with the 24-role RBAC model used in the product itself |
| Non-disclosure | Mutual or one-way NDA before any third party sees non-public material |
| Employment terms | IP assignment, confidentiality and non-solicitation signed at hire |
| Vendor NDAs | Signed before any statement of work |
| Physical access | Office access policy; visitor escorting |

## 4. IP assignment

- Every employee signs an IP assignment, confidentiality and non-solicitation agreement at hire.
- Contractors sign equivalent terms before any work begins; a contributor agreement covers every contractor.
- Employees contributing to open source must disclose and obtain approval, so that no conflicting prior employer assignment taints the contribution.
- Target: 100% assignment coverage of staff and contractors, verified at each governance review.

## 5. Open-source policy

What we use: standard frameworks, libraries and tools, with licence compliance reviewed per dependency. The production stack (React, Node/Express, Drizzle, PostgreSQL, Redis, Caddy) is permissively licensed; the rule is to avoid AGPL-licensed dependencies inside revenue-generating services.

What we contribute: upstream bug fixes, and domain-specific libraries where impact and recruiting value justify it, for example an open ZATCA UBL helper or an Arabic RTL Tailwind preset.

Approval flow:

1. The engineer drafts a contribution intent (what, why, which licence).
2. The Tech Lead approves or declines.
3. The decision is logged in the IP register.

Licence posture for our own public projects: permissive (MIT or Apache 2.0).

## 6. Third-party content

- Stock images and fonts: licensed and tracked in the asset register.
- Music for video content: licensed and tracked.
- Customer photos and logos: only with written consent, using the customer reference consent template.
- Press content: quoted within permitted use.

## 7. AI, ML and IP

- Training-data provenance is documented for every model the company trains.
- Customer data is never used to train external general-purpose models.
- Model outputs are reviewed for IP risk before publication.
- Vendor terms (including the OpenAI models used by the assistant features) are reviewed for ownership of generated outputs.
- These rules sit inside the AI Governance framework v2.0.0 and the SDAIA AI ethics alignment work.

## 8. Diligence readiness

Any investor, auditor or acquirer should be able to receive within days:

- [ ] The IP register exported on demand
- [ ] Clean chain of title for all material IP
- [ ] Confirmation of no known infringement claims
- [ ] An audit of all open-source dependencies and their licences
- [ ] Documented trademark coverage by mark, class and jurisdiction

## 9. KPIs

| KPI | Target |
|---|---|
| Marks filed in priority classes in KSA | 100% by Year 1 |
| GCC trademark coverage | Filed by Year 2 |
| Madrid Protocol filings | Initiated after the seed round |
| IP-assignment coverage of staff and contractors | 100% |
| Open-source contributions disclosed | 100% |
| Brand infringement matters resolved within 60 days | 90% or more |
| Patents or defensive publications | 2 or more by Year 2 |

## Open items

- Confirm whether a utility-model candidate (multi-bay scheduling) has been identified for a Year 1 filing `[to confirm]`.
- Choose the tool that holds the IP register and the open-source dependency audit.
- Confirm the licence review outcome for any AGPL dependency currently in the monolith `[to confirm]`.
- Decide whether the ZATCA UBL helper is released publicly and under which licence.
