# Translation and Localization of Documentation — Arabic, Glossary, Translation Memory

**Document type:** Practice / tooling reference
**Audience:** Localization leads, technical writers, knowledge engineers, Arabic-speaking customer success leadership, product managers shipping bilingual features, acquirer technical diligence reviewers
**Status:** Production reference
**Related:** `00_theme_overview.md`, `02_docs_style_guide.md`, `theme_08_multi_country/`

---

## Executive Summary

SalisAuto operates in Saudi Arabia, the GCC, and the broader MENA region where Arabic is the dominant business language. Service technicians, workshop owners, junior accountants, and front-of-house staff are far more productive in Arabic; many are not functional readers of technical English. Documentation that ships only in English serves perhaps thirty percent of the operational user base; documentation that ships only in clumsy machine-translated Arabic serves none of them properly. The translation discipline is, therefore, not a polish step — it is a market-access requirement.

This document specifies SalisAuto's localization practice. Arabic and English are co-equal documentation languages. Both are versioned in git, both are reviewed in PRs, both are linted. English changes open Crowdin (or Lokalise / Phrase) tasks automatically. A translation memory and a maintained glossary (the SalisAuto Terminology file from `02_docs_style_guide.md`) drive consistency across translators. RTL display is a first-class concern in the Docusaurus build. Specific challenges are addressed: technical-term register (when to transliterate, when to use Arabic equivalents, when to retain English), code-block handling (always LTR), mixed-direction prose, screenshot localisation, video subtitle pipelines, and the operational workflow that prevents translation drift. The document closes with a maturity model specific to localization and a roadmap for SalisAuto's evolution from "manual Arabic translation" to "in-context, glossary-enforced, freshness-tracked bilingual publishing".

---

## Table of Contents

1. Why Arabic Documentation Is Different
2. The Bilingual Authoring Model
3. The Glossary as the Spine of Translation
4. Translation Memory
5. Choosing a Translation Management System (TMS)
6. The Translation Workflow
7. RTL Display Considerations
8. Technical-Term Register Decisions
9. Screenshots, Videos, and Non-Text Localization
10. Translation Quality Assurance
11. Freshness Tracking and Drift Detection
12. Maturity Model for Localization
13. Use Cases
14. Related Topics
15. Sources
16. Audiences

---

## 1. Why Arabic Documentation Is Different

Translating documentation between European languages is largely a matter of substituting words and adjusting grammar. Translating between English and Arabic is a different kind of engineering. The differences:

**Script and direction.** Arabic is written right-to-left. The user interface, the navigation, the layout, the very direction of scroll, all flip. But code stays LTR. Numbers stay LTR. URLs stay LTR. The result is "bidirectional" text where a single sentence may switch directions multiple times. Every rendering surface needs to handle this correctly, and not all do.

**Vocabulary.** Arabic technical vocabulary is in active evolution. For some concepts there is a stable Arabic equivalent ("invoice" = فاتورة, well established). For others, the field uses transliterated English ("webhook" = ويب هوك), the academic Arabic term, or a hybrid. Different translators make different choices unless the glossary is enforced.

**Register.** Modern Standard Arabic (MSA / فصحى) is the formal register. Spoken dialects (Gulf, Egyptian, Levantine, Maghrebi) are not appropriate for documentation. The translator must consistently use MSA, which is unfamiliar territory for someone who speaks Arabic but does not write it professionally.

**Plural and dual forms.** Arabic distinguishes singular, dual (specifically two of something), and plural. English uses singular and plural. Naïve translation produces grammatically wrong Arabic.

**Verb conjugation.** Arabic verbs encode person, number, and gender in their conjugation. "The user clicks" is one English form. The Arabic form depends on whether "user" is masculine singular (يضغط المستخدم) or feminine singular (تضغط المستخدمة) or plural. Default to masculine plural in technical Arabic unless context dictates otherwise.

**Sentence structure.** Arabic syntax often prefers verb-subject-object where English uses subject-verb-object. Naïve word-for-word translation produces text that reads like a literal translation rather than native Arabic.

**Lexical density.** Arabic sentences expressing the same content as English are typically thirty to forty percent longer in word count and similar in character count. UI elements that fit in English may overflow in Arabic. Documentation pages that are pithy in English become wordy in Arabic.

**Cultural and religious touchpoints.** Examples that work in English ("imagine you're hosting a Thanksgiving dinner") fail in Arabic and may even offend. Examples must be neutral or locally relevant ("imagine you're hosting an Eid gathering" works for both Saudi customers and is religiously appropriate).

These differences mean that translation is not done by tooling alone, not by general-purpose translators alone, and certainly not by Google Translate alone. Effective Arabic technical translation requires the combination of a maintained glossary, a translation memory, a human translator with technical-writing background, and a review process that catches register and grammatical issues.

## 2. The Bilingual Authoring Model

There are three patterns for bilingual documentation.

**Pattern A — English-first, Arabic translation downstream.** The default authoring language is English. When English content stabilises, it is translated into Arabic. Arabic translations always lag English. Risks: Arabic is perpetually second-class; users notice that the Arabic site is out of date; "translated" reads as "machine-translated" because the translator has no input into the source.

**Pattern B — Parallel authoring.** Some content is authored in Arabic first, some in English first. Both languages are first-class. The team includes Arabic-native technical writers. Slower for any single document; faster overall because both versions ship together.

**Pattern C — Strict parallel.** No content ships in one language without the other. Every PR includes both languages, reviewed by both an English-language writer and an Arabic-language writer.

SalisAuto aims at **Pattern B with a Pattern C target for customer-critical content** (the top-50 most-viewed pages, all API reference, all tutorial flows, all error pages, and all in-product help strings). For long-tail explanation content, Pattern A (English-first with Arabic following within the SLA) is acceptable.

The Docusaurus i18n model supports this. The file layout:

```
docs/
├── tutorials/
│   └── first-invoice.md           (English source)
i18n/
└── ar/
    └── docusaurus-plugin-content-docs/
        └── current/
            └── tutorials/
                └── first-invoice.md   (Arabic translation)
```

When `docs/tutorials/first-invoice.md` changes, CI computes a diff hash and stores it. The Arabic counterpart includes a frontmatter field `source_hash` that records the English hash it was translated from. When the source hash diverges from `source_hash`, the Arabic file is marked "stale" and a translation task is opened in the TMS.

## 3. The Glossary as the Spine of Translation

The glossary documented in `02_docs_style_guide.md` is the single most consequential artefact in the localization system. It establishes, for every term that has terminology weight in SalisAuto's domain:

- The canonical English form.
- The canonical Arabic form.
- The rationale (why this Arabic term, not an alternative).
- The first-use spell-out (e.g., abbreviations).
- The capitalisation and transliteration rules.

The glossary is not large — currently 287 entries covering domain vocabulary (workshop, job card, technician, fleet), product vocabulary (tenant, plan, role), regulatory vocabulary (ZATCA, SAMA, PDPL), technical vocabulary (API, endpoint, webhook, queue, worker, retry), and financial vocabulary (invoice, credit note, refund, settlement, BNPL).

The glossary is enforced at three layers:

**Vale at authoring time.** Vale's terminology rule (the `SalisAuto.Terminology` style) flags non-canonical English usage. A writer who types "work ticket" gets a warning to use "job card".

**TMS lookup at translation time.** When a translator works in Crowdin (or Lokalise / Phrase), the glossary entries appear inline. If the source text contains "job card", the translator sees "بطاقة العمل" as the suggested translation. They can accept or override.

**QA at review time.** The translation review pipeline runs a glossary-consistency check across the translated document. Inconsistent terminology is flagged for the reviewer.

The glossary is itself versioned in git. Adding a term requires a PR and review. Changing an established term requires additional approval (the localization lead and the head of customer success) because the change cascades across the entire corpus.

## 4. Translation Memory

Translation memory (TM) is the database of source-and-translation pairs accumulated as the team translates. Every sentence translated enters the TM. When a similar sentence appears in a new document, the TM suggests the prior translation.

The TM provides:

- **Consistency.** The same English sentence renders to the same Arabic sentence every time, regardless of which translator works on it.
- **Speed.** A translator working on a new page sees suggested translations for sentences that resemble previously translated content. Often they accept with minor edits.
- **Cost reduction.** TMS billing is typically per-word; words matched by TM are charged at a lower rate.
- **Onboarding.** A new translator joining the team inherits the TM and the glossary; they do not start from scratch.

SalisAuto's TM is stored in the TMS (Crowdin or Lokalise — see section 5). It is exported quarterly and backed up to S3 in TMX (Translation Memory eXchange) format, so the asset survives any tooling migration.

Two TM hygiene practices:

**TM cleaning.** Periodically (annually), the TM is reviewed for stale or wrong translations. A translation that was correct in 2024 may be incorrect in 2026 because the glossary changed. The cleanup pass updates TM entries; subsequent translations benefit.

**Domain partitioning.** The TM is partitioned by document domain (API reference, tutorials, support KB). A sentence in an API reference may translate differently from the same sentence in a tutorial because the audience and register differ. Crowdin and Lokalise support this via projects or folders.

## 5. Choosing a Translation Management System (TMS)

The TMS market has three serious contenders.

**Crowdin.** Strong glossary, strong TM, strong CI integration, good Arabic support. Pricing scales with strings and users. Open-source project tier is free. SalisAuto's choice.

**Lokalise.** Strong design-tool integration (Figma plugin), strong API. Better UX for in-context translation. Slightly more expensive at scale.

**Phrase (formerly PhraseApp).** Enterprise focus, strong workflow customisation. Higher minimum spend.

Selection criteria for SalisAuto were: CI integration with GitHub Actions; native Arabic support including RTL preview; glossary enforcement with custom rules; TM management with TMX export; pricing under SAR 50k/year at our scale; SOC 2 compliance for hosting our content. Crowdin met all criteria; we adopted it.

The TMS is integrated with the docs repository through Crowdin's GitHub Action. The workflow:

1. English content lands in `docs/`.
2. The action detects diffs against `source_hash` markers.
3. New strings are uploaded to Crowdin.
4. Translators work in Crowdin's web UI with glossary, TM, and context.
5. Completed translations flow back as a PR to the docs repo, reviewed by an Arabic-speaking writer, merged.

## 6. The Translation Workflow

A typical translation flow for a new page:

```
Day 0  | English page authored, reviewed, merged.
Day 0  | CI detects English change; Crowdin task auto-opens.
Day 0  | TM pre-populates translation for high-similarity strings.
Day 1  | Translator begins work in Crowdin. Sees glossary, TM, context.
Day 2  | Translator completes draft. Submits for review.
Day 3  | Arabic reviewer (technical writer with Arabic mother tongue) reviews.
Day 4  | Reviewer requests changes or approves. PR opens to docs repo.
Day 5  | English-side writer reviews PR for code-block correctness, link integrity.
Day 5  | CI runs Markdownlint, Vale on Arabic-rule set, RTL preview.
Day 5  | PR merges. Arabic page deploys.
```

The target SLA: Arabic publication within five business days of English merge for top-50 pages, within ten business days for the long tail, within thirty days for explanatory deep-dives.

For urgent content (security advisories, compliance updates), the SLA tightens to twenty-four hours, with the localization lead working alongside the writers in real-time.

When a translator is unavailable (illness, leave), the work routes to the backup translator pool. Critical content is multi-sourced — assigned to two translators in parallel, with the better translation chosen — though this is rare due to cost.

## 7. RTL Display Considerations

The Docusaurus i18n plugin handles RTL switching at the HTML and CSS layers automatically. Where it does not: code blocks (kept LTR), inline code (kept LTR), URLs (kept LTR), file paths (kept LTR), inline English brand names (kept LTR within the Arabic flow).

The result is bidirectional prose. The browser's Unicode Bidi Algorithm handles this in most cases, but pathological cases produce visual confusion. Specific patterns we tested and handled:

**Sentence starting with English brand name.** "SalisAuto هو نظام إدارة الورش" — the rendered output should be `SalisAuto` left-aligned on the right side. Test passes.

**Sentence with embedded code.** "استخدم الأمر `npm install` لتثبيت الحزم" — the code block remains LTR while the surrounding Arabic flows RTL. Test passes.

**Code block with Arabic comments.** Discouraged. If unavoidable, the code remains LTR and the comments wrap naturally; modern editors handle this. SalisAuto's policy is that code samples remain English-commented; the Arabic explanation surrounds the code, not inside it.

**Tables.** Column order flips. For an API parameter table, the leftmost column in English (parameter name) becomes the rightmost in Arabic. This is desirable — Arabic readers naturally read tables right-to-left. Verified across major browsers and screen readers.

**Lists with mixed content.** A list of features in Arabic with English brand names interspersed handles correctly with the Unicode algorithm provided the writer uses appropriate directional marks (`U+200F` RTL mark, `U+200E` LTR mark) for ambiguous cases.

Docusaurus's RTL theming covers the navigation, sidebar, table of contents, footer, search bar, and language switcher. Visual regression tests run on the Arabic build via Percy or Chromatic to catch regressions where a CSS change disturbs RTL layout.

## 8. Technical-Term Register Decisions

Specific decisions on how to render English technical terms in Arabic documentation. These decisions are encoded in the glossary; this section explains the principles.

**Use Arabic equivalents where stable.**
- Invoice → فاتورة
- Customer → عميل
- Payment → دفعة
- Workshop → ورشة
- Technician → فني
- Vehicle → مركبة
- Report → تقرير

**Use English-in-Arabic-script (transliteration) where the term is established in MENA tech culture.**
- API → API (kept English) or واجهة برمجة التطبيقات (formal Arabic)
- Webhook → ويب هوك (transliterated)
- Cache → ذاكرة التخزين المؤقت or "cache" inline
- Token → توكن (transliterated) or رمز (Arabic) — context-dependent
- Endpoint → نقطة نهاية (Arabic) or "endpoint" inline for developer-facing

**Keep English entirely for code-adjacent terms.**
- HTTP, JSON, REST, GraphQL, SQL, OAuth.
- HTTP status codes (200 OK, 404 Not Found stay English).
- Library, framework, and tool names (React, PostgreSQL, Redis, Docker).

**For Saudi-specific regulatory terms, use the Arabic form per official guidance.**
- ZATCA → هيئة الزكاة والضريبة والجمارك (the formal Arabic name) or "ZATCA" inline for brevity
- SAMA → البنك المركزي السعودي
- PDPL → نظام حماية البيانات الشخصية

The decisions cluster into two principles. First: optimise for reader comprehension over linguistic purity. A workshop technician reading the documentation needs to understand fast; pedantic Arabic neologisms slow them down. Second: encode the decision in the glossary so it is consistent across thousands of pages and dozens of translators.

## 9. Screenshots, Videos, and Non-Text Localization

Documentation is not just text.

**Screenshots.** Arabic pages need Arabic-locale screenshots. The product itself supports Arabic UI; the screenshot pipeline uses the Arabic-locale build. Screenshots are stored separately for each locale: `static/img/<doc>/en/` and `static/img/<doc>/ar/`. The Markdown reference uses Docusaurus's locale-aware image resolution to pick the right one.

**Diagrams.** ASCII diagrams typically work in both locales because they are language-neutral. Mermaid diagrams with text labels need locale variants. PowerPoint or Figma diagrams need full re-creation.

**Videos.** All videos have subtitles in both English and Arabic. Where the spoken language is English, Arabic subtitles are sufficient. Where Arabic-spoken videos are produced, English subtitles are required for partner and acquirer access. Subtitle files (.vtt, .srt) are version-controlled alongside the docs.

**Audio narration.** For tutorial videos with narration, we produce both English and Arabic audio tracks. The video player switches based on locale preference.

**PDFs.** Compliance docs and executive overviews shipped as PDF have bilingual variants. The Arabic PDF uses Arabic typography (Naskh font family), RTL layout, and Arabic page numbers. Generating Arabic PDFs reliably required moving from generic PDF tools to LibreOffice with bidi support or to Typst with the Arabic language pack.

## 10. Translation Quality Assurance

Three layers of QA on every translated document.

**Mechanical QA (automated).**
- Markdownlint runs on Arabic files.
- Vale runs with the Arabic ruleset.
- Glossary-consistency check via Crowdin.
- Link integrity check (Arabic anchor links resolve correctly).
- Code-block correctness (Arabic edits do not corrupt code samples).

**Linguistic QA (Arabic reviewer).**
- Grammatical correctness.
- Register consistency (MSA throughout, no colloquialisms).
- Terminology consistency.
- Tone alignment with the SalisAuto voice.

**Functional QA (technical writer with Arabic competence).**
- The Arabic page reads as a coherent document, not a literal translation.
- Examples make sense in Arabic context.
- Cross-references point to Arabic pages where Arabic versions exist.
- RTL layout renders correctly in browser preview.

QA findings are recorded in Crowdin, fed back to the translator for learning. Translators with high-QA-flag rates get additional pairing; translators with consistently low-flag rates are promoted to reviewer status.

## 11. Freshness Tracking and Drift Detection

Translation drift is the silent failure mode. The English page is updated, the Arabic page is not, both are published, the Arabic reader sees stale content. We prevent drift through several mechanisms:

**Source-hash tracking.** Every Arabic page has frontmatter `source_hash` referencing the English source it was translated from. CI compares `source_hash` to the current English file hash; mismatch triggers a Crowdin task.

**Staleness banner.** Pages flagged stale display a banner: "This page has been updated in English and the Arabic translation is pending." The banner links to the English version. The banner clears when translation is updated.

**Freshness dashboard.** A dashboard shows, per docset, the percentage of pages with current translations, the average lag time (days between English merge and Arabic merge), and the top-10 stale pages by view count. The localization lead reviews weekly.

**Critical-content alerts.** If a top-50 page is stale for more than five business days, an alert fires to the localization lead and the head of customer success. The escalation forces prioritisation.

**Translation-debt acknowledgement.** Sometimes translation is deferred for capacity reasons. The deferral is logged with an estimated catch-up date. Translation debt is reported in the monthly localization report.

## 12. Maturity Model for Localization

A five-level model specific to documentation localization.

| Level | Name | Description |
|------:|------|-------------|
| 0 | English-only | No Arabic content. Common at pre-PMF startups. |
| 1 | Sporadic | Some pages translated manually, ad-hoc. |
| 2 | Coverage with drift | All key pages have Arabic, but drift is uncontrolled. |
| 3 | Managed | TMS in use, glossary maintained, drift detected. |
| 4 | Strategic | Parallel authoring for critical content, NPS tracked per language. |
| 5 | Native parity | Arabic is the authoring language for Arabic-speaking authors; English follows. |

SalisAuto today sits at Level 2 with elements of Level 3. The transition to Level 3 (Crowdin adoption, glossary enforcement, freshness tracking) is in progress. The aspiration for end-2027 is Level 4 across all customer-facing docs.

## 13. Use Cases

**Use Case 1 — New tutorial ships bilingually.** Engineer drafts English tutorial. Writer edits. Merges to main. Crowdin task auto-opens. Translator works with TM and glossary, completes within three days. Arabic reviewer approves. Both versions deploy together.

**Use Case 2 — Glossary change cascades.** The product team renames a feature. The glossary is updated. CI flags every page using the old term. Writers update English; translators update Arabic. Two-week cleanup completes the cascade.

**Use Case 3 — Drift detected on top-viewed page.** A high-traffic API reference page was updated in English five days ago; Arabic has not caught up. Alert fires. Localization lead reassigns from backlog; Arabic publishes the next day.

**Use Case 4 — A security advisory ships within 24 hours bilingually.** A vulnerability disclosure requires immediate publication. The localization lead and a translator work alongside the security writer; English and Arabic publish within four hours of the security team's approval.

**Use Case 5 — A new partner is GCC-based and prefers Arabic.** Partner-onboarding documentation has Arabic equivalents for every required step. The partner ramps in Arabic and never needs to fall back to English. Time-to-first-success matches the English benchmark.

## 14. Related Topics

- `02_docs_style_guide.md` — the glossary lives here
- `01_documentation_as_code.md` — the CI integration
- `05_documentation_metrics.md` — Arabic-vs-English engagement metrics
- `theme_08_multi_country/` — broader localization beyond docs
- `theme_06_brand_marketing_assets/` — brand-side Arabic considerations

## 15. Sources

- Unicode Bidirectional Algorithm: https://www.unicode.org/reports/tr9/
- Crowdin documentation: https://support.crowdin.com
- Lokalise documentation: https://docs.lokalise.com
- Phrase documentation: https://phrase.com/docs
- "Translation and Localization Project Management" — Keiran Dunne.
- "The Routledge Handbook of Arabic Translation".
- ASTM F2575 — Standard Guide for Quality Assurance in Translation.
- W3C Internationalization Best Practices.
- Microsoft Arabic style guide.

## 16. Audiences

- Localization leads (primary)
- Technical writers and knowledge engineers
- Arabic-speaking customer success leadership
- Product managers shipping bilingual features
- Engineering managers overseeing i18n
- Acquirer technical diligence reviewers
