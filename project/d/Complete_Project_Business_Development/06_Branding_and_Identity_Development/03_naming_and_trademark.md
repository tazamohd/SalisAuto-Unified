# Naming and Trademark

| | |
|---|---|
| **Audience** | Founder, legal counsel, marketing, engineering leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_brand_identity_system.md](01_brand_identity_system.md), [../05_Legal_and_Regulatory_Setup/01_entity_and_governance_setup.md](../05_Legal_and_Regulatory_Setup/01_entity_and_governance_setup.md), <../../Lettered_Project_Structure/F Branding and Positioning/>, <../../23_Intellectual_Property_and_Contracts/> |

## Summary

This document records the names SALIS AUTO uses, when each is used, and how the brand is protected: trademark marks, classes and geography, domains, the sub-brand pipeline, IP assignment, trade secrets and the open-source posture. It is the reference for legal and marketing when a new name, domain or sub-brand is proposed.

## Name variants and where each is used

| Variant | Used in |
|---|---|
| SALIS AUTO | Product name in marketing, fact sheet, press, customer-facing surfaces |
| SalisAuto | Product documentation, code-adjacent docs, master brand in the brand architecture |
| SLIS-GMS | Engineering branches, contracts, technical material, app-store listings, the compose database name |
| SALIS Auto GMS | Marketing plan and 90-day GTM plan |
| سليس | Arabic monogram and wordmark |

One expansion appears in the customer-lifecycle material ("Salis Logistics Information System for Garage Management") and is not used elsewhere; treat it as informal `[to confirm]`.

## IP principles

1. Register what the company depends on; observe what it does not.
2. Trademark before launch in KSA; expand to the GCC and the Madrid Protocol with the seed round.
3. Defensive patents only where they create a credible deterrent; otherwise publish defensively.
4. Open-source contributions are permitted, monitored and correctly licensed.
5. All IP created by employees and contractors is assigned to the company.

## Trademark strategy

**Marks to register:** SalisAuto (Arabic and Latin wordmark), SLIS-GMS (Latin), the Arabic monogram, and sub-brands as they launch (SalisAuto Parts, SalisAuto Pay, SalisAuto Academy).

**Nice classes:**

| Class | Scope | Timing |
|---|---|---|
| 9 | Software | At filing |
| 35 | Business management | At filing |
| 36 | Financial services | Once the financial layer is relevant |
| 37 | Vehicle maintenance and repair | At filing |
| 41 | Training and education | With the Academy |
| 42 | SaaS and software development | At filing |
| 45 | Compliance services | At filing |

**Geography:** file with SAIP in KSA first; then Bahrain, UAE, Kuwait, Oman and Qatar in the sequence of market entry; Madrid Protocol filing once funded; watch services in KSA and the GCC. The annual trademark renewal check sits in May on the compliance calendar.

## Domains

| Type | Domains |
|---|---|
| Primary | salisauto.com, salisauto.sa; production support site salisauto.app |
| Defensive | salisauto.net, salisauto.org, common misspellings |
| Sub-brands (held) | salisautopay.com, salisautoparts.com |
| Email | The salisauto.com domain; support at support@salisauto.app |

Renewal alerts fire at 90, 60 and 30 days before expiry. The reporting engine sends from a reports address on a salis-auto domain variant; consolidate to one domain family `[to confirm]`.

## Patents, copyright and trade secrets

- **Patents.** In Year 1, file one utility-model-equivalent if a clearly novel workflow emerges (a specific multi-bay scheduling algorithm is the example given); defensive publication for clever solutions not worth patenting; annual review of patentable subject matter from Year 2; foreign filings only after material market presence.
- **Copyright.** All source code, design assets, illustration, photography, video, documentation, marketing copy and training content belong to the company; every contractor signs a contributor agreement.
- **Trade secrets.** Source code, customer lists, pricing models, the roadmap, algorithms (ZATCA signer wrapping, multi-bay scheduling, the churn model) and any training data and weights. Protected through access controls, non-disclosure obligations, employment terms, vendor NDAs and physical office access policy.

## IP assignment

Every employee signs IP assignment, confidentiality and non-solicitation terms at hire; contractors sign equivalent terms before any work; open-source contributions by employees require disclosure and approval to avoid conflicting assignments. The people contract library in stage 05 holds the templates.

## Open-source posture

- **Use.** Standard frameworks and libraries with licence compliance reviewed per dependency; avoid AGPL in dependencies of revenue-generating services.
- **Contribute.** Bug fixes upstream and domain-specific libraries (an open ZATCA UBL helper and an Arabic RTL Tailwind preset are the examples), driven by impact and recruiting value.
- **Approval flow.** Engineer drafts contribution intent, Tech Lead approves, entry logged in the IP register.
- **Licence for public projects.** Permissive (MIT or Apache).

## Brand enforcement

Watch services cover KSA, the GCC and key global jurisdictions. Logo misuse is monitored and takedowns issued. Tenant co-branding preserves a small SLIS-GMS attribution unless disabled under an Enterprise contract. Sub-brands always carry the master mark.

## Procedure for a new name or sub-brand

1. Marketing proposes the name with Arabic and Latin forms and the surfaces it will appear on.
2. Legal runs a clearance search in KSA and the GCC and checks domain availability.
3. Design produces the lockup within the master-brand endorsement model.
4. Founder and Design sign off; legal files the mark in the relevant classes.
5. The asset is added to the versioned asset store and the brand audit list.

## Open items

- Confirm which marks have actually been filed with SAIP and their status `[to confirm]`.
- Decide whether salisauto.app or salisauto.com is the canonical customer-facing domain and align email and reporting sender domains.
