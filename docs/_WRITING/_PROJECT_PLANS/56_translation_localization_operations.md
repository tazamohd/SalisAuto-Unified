# 56 — Translation & Localization Operations Manual

## 1. Purpose

The day-to-day operating manual for how translation, transcreation, and localization actually happen — who, with what tools, on what cadence, to what quality bar. Complements plan 15 (Arabic strategy) with workflow specifics.

## 2. Principles

1. Arabic source for product copy whenever possible.
2. Translation memory and glossary are mandatory inputs.
3. Machine translation is permitted as a first pass, never as a final delivery.
4. Native review is non-negotiable for anything customer-facing.
5. Releases without complete localization don't ship.

## 3. Scope

- Product UI (web, mobile, customer portal)
- Email and SMS / WhatsApp templates
- In-product help and tooltips
- Knowledge base
- Marketing site
- Sales collateral
- Customer-facing documents (invoices, quotes, work orders)
- Internal-staff documentation (Arabic + English)
- Video / audio (captions, dubs)

## 4. Languages

| Language | Status | Markets |
|---|---|---|
| Arabic (Saudi register) | Primary | KSA |
| English | Secondary | KSA, international |
| Arabic (UAE register) | Y3 | UAE |
| Arabic (Bahrain register) | Y3 | Bahrain |
| Workforce languages on staff screens (Urdu / Tagalog / Bengali / Hindi) | Y2 | KSA staff usability |

## 5. Tools

- i18n framework in code (React-i18next or equivalent)
- Translation management system (TMS): Phrase, Lokalise, or Crowdin
- Translation memory (TM)
- Termbase (glossary)
- Quality-assurance tool (e.g., XTM, Smartcat) for pseudo-localization and consistency checks
- Subtitling and dubbing tools for video

## 6. Workflow

```
Author drafts copy
  -> commits keys to repo / pushes to TMS
  -> Arabic source review (in-house writer)
  -> English adaptation
  -> Native reviewer QA
  -> Designer sign-off (RTL + LTR)
  -> Engineering pulls translations
  -> QA validates in staging
  -> Release
```

## 7. Roles

- Author: PM, designer, or marketer writing source
- Localization lead: oversees pipeline
- Arabic writer/reviewer: native-Saudi register expert
- English adapter: bilingual
- Designer: RTL + LTR verification
- QA: pre-release validation
- Vendor (external) for surge capacity

## 8. SLAs

- Standard string: 2 business days source-to-merged
- Marketing copy: 5 business days end-to-end
- Long-form (KB article, blog): 5–7 business days
- Video subtitles: 3 business days
- Urgent (security advisory, regulatory): 24 hours

## 9. Quality bar

- Source-meaning fidelity
- Register appropriate (no MSA-only, no dialect-only)
- Glossary terms enforced
- Length checks against UI constraints
- Bidi correctness (mixed-script content)
- Cultural appropriateness

## 10. Quality checks

- Automated: pseudo-localization in CI, glossary enforcement, missing-key detection
- Manual: native review for every new copy + on each release for changed copy
- Spot audits monthly

## 11. Glossary maintenance

- Bilingual glossary (Arabic + English) maintained in TMS
- New terms added by author with suggestion; localization lead approves
- Versioned with date
- Public-facing glossary subset published in `_field_manuals/glossary.md`

## 12. Translation memory

- Updated after every release
- Match rates monitored
- Cleaned quarterly
- Domain-specific (workshop / parts / ZATCA) segmented

## 13. Vendor management

- 2 Saudi-based translation partners on retainer for surge
- 1 specialist (legal / compliance Arabic) on call
- Vendor SLAs + PDPL compliance contractually required
- Quarterly performance review

## 14. Cost discipline

- TM leverage targeted at >= 60% for product copy
- Surge work pre-priced
- Annual budget vs spend tracked

## 15. Release coordination

- Localization sprint aligns with engineering sprint
- Freeze cut-off: 3 business days before release
- No release without 100% string coverage
- Strings introduced mid-sprint require re-prioritisation

## 16. Risks

- Vendor inconsistency
- Register drift between team members
- Untranslated strings shipping to production
- Pseudo-localization not run
- Glossary disagreement between teams

## 17. KPIs

| KPI | Target |
|---|---|
| Localization coverage at release | 100% |
| String-source-to-shipped time (P50) | < 4 business days |
| Bug rate (localization-related per release) | < 3 |
| TM leverage (product copy) | >= 60% |
| Glossary adherence (audit) | >= 95% |
| Reviewer satisfaction | > 4 / 5 |
| Vendor SLA hit rate | >= 95% |
