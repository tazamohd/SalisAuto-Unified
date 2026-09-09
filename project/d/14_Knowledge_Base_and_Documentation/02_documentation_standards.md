# Documentation Standards

| | |
|---|---|
| **Audience** | Technical writers, engineers, product managers, support authors, localization leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_knowledge_management_framework.md](01_knowledge_management_framework.md), [03_kb_article_templates.md](03_kb_article_templates.md), [../16_Globalization_Localization_Strategy/02_arabic_first_and_rtl_standards.md](../16_Globalization_Localization_Strategy/02_arabic_first_and_rtl_standards.md) |

## Summary

This is the style and quality standard for every SALIS AUTO documentation surface: the public docs site, the internal wiki, in-product help, the support knowledge base, the API reference, and runbooks, in both Arabic and English. It exists so that three pages read in ten minutes feel like one product, and so that a new author can write in-style from week one.

## Voice and tone

| Attribute | Rule | Example |
|---|---|---|
| Voice | Direct, second person, respectful | "Open the job card and tap **Start**." |
| Tone by type | Instructional for tutorials, terse for reference, conversational for concept pages | Reference: "Returns 200 with the invoice body." |
| Sentence length | Median 15 to 20 words, ceiling 35 | Split anything longer |
| Grammatical voice | Active by default; passive only when the actor is unknown or irrelevant | "ZATCA returns a cryptographic stamp" not "a stamp is returned" |
| Person | "You" for the reader, "we" for SALIS AUTO | Never "the user should" |
| Register (Arabic) | Saudi business register, not Modern Standard Arabic alone and not dialect alone | See localization standards |

Banned patterns: "simply", "just", "obviously", "as per our records", and unexplained acronyms other than ZATCA, VAT, SAR, GOSI, and PDPL.

## Terminology

The official glossary overrides marketing copy and translation memory. Core terms:

| English | Arabic | Do not use |
|---|---|---|
| Job card | بطاقة عمل | Work order (except in imports) |
| Tax invoice | فاتورة ضريبية | Bill, receipt |
| Simplified tax invoice | فاتورة ضريبية مبسطة | Simple invoice |
| Quote | عرض سعر | Estimate (UI uses "Estimate" on some screens; align to glossary at next release) |
| Bay | محطة الإصلاح | Station, slot |
| Service advisor | مستشار الخدمة | Front desk |
| Spare part | قطعة غيار | Item |
| Reconciliation | المطابقة | Matching |

Product name is **SALIS AUTO** (also SalisAuto in prose; SLIS-GMS only in engineering branch names). The full glossary lives in [../26_Appendices_References_Resources/01_glossary.md](../26_Appendices_References_Resources/01_glossary.md).

## Document types and their shapes

| Type | Opens with | Body | Closes with |
|---|---|---|---|
| Tutorial | What you will build and time needed | Numbered steps, each with a visible result | What you learned, next tutorial |
| How-to | "When you'd do this" one-liner | 3 to 9 numbered steps using real menu paths | Tip or "See also" link to the manual chapter |
| Reference | One-sentence definition | Tables: fields, parameters, permissions, limits | Related endpoints or screens |
| Concept | Why the thing exists | Prose with one diagram at most | Links to how-tos |
| Runbook | Alert name, severity, owner | Diagnose, mitigate, verify, communicate, postmortem | Rollback and escalation |
| API endpoint | Method and path | Auth, request, response, errors, example | Rate limits, changelog |

Every non-README document in this handbook follows the corporate format: metadata table, Summary, three to six H2 sections, Open items.

## Code, commands, and examples

- Commands and snippets go in fenced blocks with a language tag.
- Environment variables are referenced by name only (`DATABASE_URL`, `ZATCA_CSID`, `ZATCA_API_URL`). Values, keys, and tokens never appear in any document.
- Examples use the two demo garages (AutoFix Garage, QuickCare Motors) and demo emails under the product domain, never real customer data.
- API examples show request and response with realistic Saudi values: 15-digit TRN formatted `310 122 393 500 003`, phone numbers in E.164 `+966` form, currency in SAR with two decimals.
- Menu paths are written **Settings → General → Notifications**, matching the user manual.

## Screenshots, diagrams, and media

1. Capture from a demo tenant with the dark-first Design System v14.0.0 theme unless the page is about light mode.
2. Crop to the relevant control; annotate with numbered callouts, not arrows drawn by hand.
3. Provide Arabic RTL and English LTR captures for any screen that mirrors.
4. Alt text is mandatory and describes the action, not the picture ("Job card status set to In Progress").
5. Videos carry captions in both languages; see the caption discipline in the wave-1 documentation theme.

## Bilingual considerations

- Arabic is the source for customer-facing copy; English follows. Engineering docs may be English-source, but any string that reaches a customer passes native Arabic review.
- Mixed-script content (VINs, plate numbers, prices, error codes) is wrapped so bidi rendering stays correct; test cases are listed in the localization standards.
- Numbers are stored as Western Arabic digits; display follows locale.
- Dates show Gregorian by default with Hijri alongside on customer-facing surfaces.

## Accessibility and inclusion

- Target WCAG 2.1 AA for the docs site, the same as the product.
- Heading levels are sequential; no skipped levels.
- Tables have header rows; no layout tables.
- Link text says where it goes ("open the ZATCA settings guide"), never "click here".
- Inclusive language: no gendered defaults for roles; technicians, advisors, and owners are "they".

## Enforcement

| Layer | Mechanism | Blocks merge? |
|---|---|---|
| Mechanical | Vale rules: banned words, glossary terms, passive-voice warnings, sentence length | Yes for errors, no for warnings |
| Structural | Template checker: required metadata table, Summary, Open items | Yes |
| Human | Peer review on every pull request; native Arabic review for customer-facing text | Yes |
| Post-publication | Helpfulness votes and search-exit data feed the editorial backlog | No |

## Documentation metrics

We measure four layers, reviewed monthly by the docs owner and quarterly with CS leadership.

| Layer | Metrics | Purpose |
|---|---|---|
| Engagement | Page views, unique visitors, time on page, search queries | What is consumed |
| Outcome | Helpfulness votes, exit rate, related-link clicks, ticket created after view | What is useful |
| Support deflection | Searches resolved without a ticket, tickets where a doc link resolved it, ticket volume per documented feature | Operational return |
| Strategic | Docs NPS, time-to-first-success for integrators, new-hire ramp time | Long-term value |

Self-serve deflection target: 30% or better by year two, matching the support operations plan.

## Open items

- Adopt or adapt an existing Vale rule set and publish it in the engineering repo `[to confirm]`.
- Reconcile "Quote" versus "Estimate" wording across UI, manual, and glossary.
- Decide whether docs-site analytics run on PostHog or a separate tool.
