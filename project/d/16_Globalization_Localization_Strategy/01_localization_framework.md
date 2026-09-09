# Localization Framework

| | |
|---|---|
| **Audience** | Localization lead, product, engineering, marketing, CS; country leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_arabic_first_and_rtl_standards.md](02_arabic_first_and_rtl_standards.md), [03_multi_country_expansion_playbook.md](03_multi_country_expansion_playbook.md), [../09_Security_Compliance_and_Governance](../09_Security_Compliance_and_Governance), [../14_Knowledge_Base_and_Documentation/02_documentation_standards.md](../14_Knowledge_Base_and_Documentation/02_documentation_standards.md) |

## Summary

This document is the operating framework for how SALIS AUTO localizes its product, content, and operations: which languages and registers we support, how strings move from author to release, who signs off, what tooling we use, and what "done" means. It complements the Arabic-first standards (the *what*) with the workflow (the *how*) and connects both to the country expansion playbook.

## Principles

1. **Arabic is the source, not a translation target.** Customer-facing copy is written in the Saudi business register first; English is adapted from it.
2. **RTL is the default layout.** LTR is the switch.
3. **Translation memory and glossary are mandatory inputs**, not optional aids.
4. **Machine translation may draft, never deliver.** Native review is non-negotiable for anything a customer sees.
5. **Releases without complete localization do not ship.** 100% string coverage is a release gate.

## Language scope

The platform ships seven UI languages with more than 2,000 translation keys and 100% Arabic coverage.

| Language | Role | Status |
|---|---|---|
| Arabic (Saudi register) | Primary, default | Live |
| English | Secondary, international, developer docs | Live |
| French, Spanish, German, Chinese, Hindi | UI languages for international and workforce users | Live in UI; content depth varies |
| Urdu, Tagalog, Bengali, Indonesian | Workforce languages for staff-only screens (technician PWA, parts agent) | Year-two roadmap |
| Arabic (UAE register), Arabic (Bahrain register) | Market-specific compliance copy and tone | Year-three with country entry |

Discrepancy note: the localization plan lists Hindi as a year-two workforce language while the product fact sheet counts it among the seven live UI languages; this handbook follows the fact sheet.

## Surfaces in scope

- Product UI: web app, technician PWA, customer portal and mobile PWA, kiosk, vendor and purchase-agent portals
- Notifications: email, SMS, WhatsApp Business templates, push and in-app
- In-product help, tooltips, and the Knowledge Base
- Customer-facing documents: tax invoices, simplified invoices, quotes, job cards, gate passes
- Marketing site, sales collateral, training and certification content
- Internal staff documentation (Arabic and English)
- Video and audio: captions, subtitles, dubs

## Workflow

```
1. Author drafts copy (PM, designer, marketer)  -> Arabic source
2. Keys committed to repo / pushed to TMS
3. Arabic source review by in-house writer (register, glossary)
4. English adaptation by bilingual adapter
5. Native reviewer QA (customer-facing) 
6. Designer sign-off in RTL and LTR
7. Engineering pulls translations; pseudo-localization runs in CI
8. QA validates in staging (bidi, truncation, plurals)
9. Release
```

Freeze cut-off is three business days before a release. Strings introduced mid-sprint are re-prioritised, not squeezed in.

## Roles

| Role | Responsibility |
|---|---|
| Author | Writes source copy with intent and context notes |
| Localization lead | Owns the pipeline, glossary approvals, vendor management, KPIs |
| Arabic writer/reviewer | Native Saudi-register expert; final say on customer-facing Arabic |
| English adapter | Bilingual; adapts rather than translates literally |
| Designer | Verifies layout in both directions |
| QA | Pre-release validation of coverage and rendering |
| Vendors | Two Saudi-based partners on retainer for surge; one legal/compliance Arabic specialist on call |

## Tooling

| Need | Tool |
|---|---|
| i18n framework | `i18next` with `react-i18next` and browser language detector; detection order cookie → localStorage → navigator → HTML tag |
| Locale files | `en.json`, `ar.json`, and siblings, same key tree under namespaces such as `common`, `dashboard`, `customers`, `vehicles`, `invoices` |
| Translation management system | Phrase, Lokalise, or Crowdin `[to confirm]` |
| Translation memory and termbase | Inside the TMS; segmented by domain (workshop, parts, ZATCA) |
| QA | Pseudo-localization in CI, glossary enforcement, missing-key detection |
| Subtitling and dubbing | Per video production playbook |

## Service levels

| Content | Source-to-merged target |
|---|---|
| Standard UI string | 2 business days |
| Marketing copy | 5 business days |
| Long-form (KB article, blog) | 5 to 7 business days |
| Video subtitles | 3 business days |
| Urgent (security advisory, regulatory notice) | 24 hours |

## Quality bar and checks

Quality means: fidelity to source meaning, correct register, glossary terms enforced, length within UI constraints, bidi correctness for mixed-script content, and cultural appropriateness.

| Check | Automated | Manual |
|---|---|---|
| Missing keys | CI | — |
| Glossary adherence | CI lint | Monthly spot audit |
| Pseudo-localization (expansion, truncation) | CI | — |
| Native review | — | Every new customer-facing string and every changed string per release |
| Cultural review | — | Marketing and CS at campaign level |

## Glossary and translation memory

- Bilingual glossary maintained in the TMS; authors suggest terms, the localization lead approves; versioned with date.
- A public subset is published for customers and partners (see [../26_Appendices_References_Resources/01_glossary.md](../26_Appendices_References_Resources/01_glossary.md)).
- Translation memory updated after every release, cleaned quarterly, leverage target 60% or better on product copy.

## Cultural adaptation beyond words

- Imagery shows local garages, owners, and vehicles.
- Product observes Ramadan working-hour templates, National Day banners, Eid greetings.
- CS communication follows local hospitality norms in greetings, sign-offs, and response cadence.
- Sales materials avoid colour symbolism and illustration choices that read poorly in the Gulf.

## KPIs

| KPI | Target |
|---|---|
| Localization coverage at release | 100% |
| String source-to-shipped time (P50) | < 4 business days |
| Localization bugs per release | < 3 |
| TM leverage on product copy | ≥ 60% |
| Glossary adherence (audit) | ≥ 95% |
| Vendor SLA hit rate | ≥ 95% |
| Reviewer satisfaction | > 4 / 5 |

## Open items

- Select the TMS and confirm it supports Arabic plural rules and bidi preview `[to confirm]`.
- Decide the year-two order for workforce languages on staff screens.
- Confirm whether the five non-Arabic, non-English UI languages receive native review or machine-plus-spot-check.
