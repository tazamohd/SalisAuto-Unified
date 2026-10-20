# Theme 8.3 — Localisation Engineering

> **The engineering playbook for adding a new locale.** This document is the technical and process specification for adding a country and language to the SalisAuto / SLIS-GMS platform. It covers the i18n string-extraction pipeline, the translation vendor workflow with in-context preview and glossary management, the legal-document translation track, the customer-facing template translation track, date/number/currency formatting per locale, RTL nuances per Arabic dialect, and the QA gates that separate a "translated" locale from a "launchable" locale.

---

## Executive Summary

Localisation engineering at SalisAuto is not a single project — it is a continuous discipline that touches every part of the product surface: the customer-facing web app, the technician mobile app, the customer portal, the dashboard, the printed invoice templates, the emailed receipts, the SMS notifications, the WhatsApp Business notifications, the marketing site, the contracts and EULAs, the data-protection notices, the API response messages, the error codes, the admin console, and the internal knowledge base. Each new locale is a multi-week engineering project that ends with a stable feature flag in production and a country-launch readiness signal. This document establishes the canonical localisation pipeline (string extraction via i18next + a Lokalise-style TMS, translation vendor management with three-tier vendor relationships, in-context preview via a staging-link workflow, glossary management with domain-specific term sheets), the legal-document translation track (separate workflow because back-translation and certification are required), date/number/currency formatting per locale (with Hijri-Gregorian dual rendering for KSA, Buddhist-era considerations for the broader region's edge cases, locale-specific decimal separators), and the RTL nuances per Arabic dialect (Modern Standard Arabic vs Gulf Arabic vs Egyptian Arabic vs Moroccan Darija). The QA gates ensure no locale ships at less than 99.5% string coverage, 100% legal-document certification, and a passing rate on the locale-specific automated UI regression suite.

---

## Table of Contents

1. The Localisation Engineering Discipline
2. The i18n Pipeline — Extraction, TMS, Sync
3. Translation Vendor Management
4. The In-Context Preview Workflow
5. Glossary and Term-Sheet Management
6. Legal-Document Translation Track
7. Customer-Facing Template Translation Track
8. Date, Number, Currency, Address Formatting per Locale
9. RTL Nuances per Arabic Dialect
10. The Locale-Ready QA Gates
11. Use Cases
12. Related Topics and Adjacent Documents
13. Sources
14. Audiences

---

## 1. The Localisation Engineering Discipline

A B2B SaaS platform serving multiple countries accumulates four categories of localisable content. The first category is **UI strings** — the labels, buttons, tooltips, validation messages, table headers, navigation items, modal dialogues, empty states, error toasts, and onboarding tour content that the user sees in the running product. UI strings change frequently as features ship, run in the thousands (SalisAuto's KSA codebase has approximately 8,000–12,000 user-visible strings as of 2026), and require continuous re-translation as features evolve. The second category is **content** — the marketing site copy, help-centre articles, knowledge-base entries, in-product onboarding content, training video transcripts, and blog posts. Content is lower-velocity than UI strings but higher-volume per page and more sensitive to tone, voice, and SEO considerations. The third category is **legal and regulatory documents** — the Terms of Service, the Master Subscription Agreement, the Data Processing Addendum, the Privacy Policy, the GDPR / PDPL notices, the country-specific cancellation policies. Legal documents are low-velocity but extremely sensitive to translation precision; certified translations are typically required for regulatory filings and customer-facing legal binding. The fourth category is **transactional templates** — the invoice templates (with country-specific tax-invoice requirements), receipt templates, SMS notification templates, email notification templates, WhatsApp Business templates, push-notification templates, printed work-order templates. Transactional templates carry both customer-facing language and structured metadata (the customer's customer expects an invoice in their language, formatted to local convention).

The localisation engineering discipline organises these four categories into separate pipelines because they have different velocity, different ownership, different review processes, and different QA gates. UI strings flow through the i18n pipeline and the TMS; content flows through a CMS-and-TMS hybrid pipeline; legal documents flow through a separate vendor-managed and counsel-reviewed pipeline; transactional templates flow through a template engine that supports per-locale variants.

The discipline also distinguishes between **language** and **locale**. A language is "Arabic" — a script and a grammar. A locale is "Arabic as used by an Emirati B2B audience in formal business contexts" — a specific combination of language, region, register, and conventions. SalisAuto's locale set as of Year-3 plan is:

| Locale code | Description | Source language | Status |
|---|---|---|---|
| `ar-SA` | Saudi Arabian Arabic (formal MSA blend) | Arabic | Live |
| `ar-AE` | UAE Arabic | Arabic | Y2 Q3 launch |
| `ar-BH` | Bahraini Arabic | Arabic | Y3 Q1 launch |
| `ar-QA` | Qatari Arabic | Arabic | Y3 Q2 (partner-channel) |
| `ar-OM` | Omani Arabic | Arabic | Y3 Q3 |
| `ar-KW` | Kuwaiti Arabic | Arabic | Y3 H2 |
| `ar-EG` | Egyptian Arabic | Arabic | Y4 Q4 |
| `ar-JO` | Jordanian Arabic | Arabic | Y3 Q4 |
| `ar-MA` | Moroccan Arabic (Darija influence) | Arabic | Y4 Q2 |
| `en-US` | English (US) | English | Live (default) |
| `en-GB` | English (UK/British conventions) | English | Y4+ (low priority) |
| `fr-MA` | Moroccan French | French | Y4 Q2 |
| `fr-FR` | Standard French (West Africa fallback) | French | Y5+ |
| `sw-KE` | Kenyan Swahili | Swahili | Y5+ (JV-dependent) |

The locale set distinguishes regional Arabic variants because, while approximately 90–95% of UI strings translate identically across all Arabic locales (Modern Standard Arabic forms the base), the residual 5–10% is sufficient to materially affect customer perception of local-fit. The lexical and idiomatic variations between Gulf Arabic and Egyptian Arabic are significant enough that a Gulf-Arabic-only build feels foreign to Egyptian users.

## 2. The i18n Pipeline — Extraction, TMS, Sync

The i18n pipeline is the engineering machinery that turns developer-written code into multi-locale UI. The pipeline has six stages, each with explicit tooling and explicit ownership.

**Stage 1 — Source-of-truth strings.** Developers write user-visible strings using the i18n library (i18next for the web app and React Native bindings for the mobile app). Strings are referenced by key, never by raw text — `t('workOrder.assignTechnician.button')` not `<Button>Assign Technician</Button>`. The source-of-truth string for each key lives in `en-US.json` files organised by feature module. Lint rules prevent merging code that contains raw English text in JSX or render functions.

**Stage 2 — Extraction.** A CI job runs on every merged PR that scans the codebase, extracts all `t('...')` keys, and produces a master `en-US.json` for the build. The job compares against the prior master, identifies newly-added keys, removed keys (deprecation candidates), and modified keys (source-string changed but key unchanged — a translation-stale signal), and emits a change report.

**Stage 3 — TMS sync.** The change report is pushed to the Translation Management System (Lokalise is the SalisAuto choice as of 2026, with Crowdin as a fall-back evaluated annually). The TMS receives new keys and source strings; flags the new keys as "untranslated"; flags the modified keys as "stale"; emits translator-task assignments to vendor accounts.

**Stage 4 — Translation.** Vendors translate, working in the TMS UI with in-context preview links (see section 4). Translations are saved as drafts, then submitted for review.

**Stage 5 — Review and approval.** SalisAuto's in-house locale leads (a small contract pool of native-speaker reviewers per locale) review submitted translations against the glossary and the term sheet. Approved translations are marked "final"; rejected translations return to the vendor with comments.

**Stage 6 — Sync back and deploy.** A CI job pulls approved translations from the TMS into the codebase via the TMS CLI; the translations land in `locale-code.json` files; a normal CI build packages them into the app bundle; a release-engineering process deploys to staging and then production.

```
i18n PIPELINE — END-TO-END
┌─────────────────────────────────────────────────────────────┐
│ Dev writes t('key') ──> en-US.json source-of-truth          │
│            │                                                │
│            ▼                                                │
│ CI extraction job ──> change report ──> TMS push            │
│            │                                                │
│            ▼                                                │
│ Vendor translates in TMS w/ in-context preview              │
│            │                                                │
│            ▼                                                │
│ Reviewer approves ──> "final" status in TMS                 │
│            │                                                │
│            ▼                                                │
│ CI pull job ──> ar-SA.json, ar-AE.json, ... ──> build       │
│            │                                                │
│            ▼                                                │
│ Deploy to staging ──> locale QA ──> production              │
└─────────────────────────────────────────────────────────────┘
```

The pipeline supports **pseudo-locales** for development. A `qa-XA` pseudo-locale wraps every source string in markers and inserts diacritics to expose hard-coded strings that bypass the i18n call; an `qa-XB` pseudo-locale renders strings reversed to surface RTL bugs in LTR-default components. Developers run pseudo-locales locally to catch i18n bugs before code review.

## 3. Translation Vendor Management

SalisAuto manages translation vendors in three tiers. The tiering reflects the trade-off between cost, speed, quality, and specialisation.

**Tier 1 — Specialist vendors per locale family.** For each major locale family (Gulf Arabic, Egyptian Arabic, Maghreb Arabic, French, Swahili), SalisAuto contracts a specialist vendor with proven experience in B2B SaaS and ideally automotive-or-fintech vertical exposure. Vendor selection follows a structured RFP process: candidate vendors submit a sample translation of a 500-word brief, the in-house locale lead reviews blind samples, the vendor with the highest quality score at acceptable cost wins the engagement. Tier-1 vendors are paid USD 0.10–0.18 per source word for new translations, USD 0.05–0.08 per word for review-edit-revise on existing translations. Typical Tier-1 vendor names in the region: **Future Trans** (Cairo), **Saudisoft** (Riyadh), **Arabize** (Cairo), **Quadrant** (Beirut-Dubai), **AB Language Solutions** (Amman).

**Tier 2 — TMS marketplace vendors.** For overflow capacity and lower-priority strings (admin console, internal tooling), SalisAuto uses the Lokalise / Crowdin marketplace of independent translators. Cost is USD 0.06–0.10 per word; quality variance is higher; SLA is faster.

**Tier 3 — Machine translation with human-in-the-loop.** For pseudo-locale testing, for first-draft translations of internal-facing strings, and for help-centre overflow, SalisAuto uses DeepL Pro or Google Cloud Translation API with a downstream human-review pass. Machine translation alone is **not** used for any customer-facing string in production — the quality variance is unacceptable for B2B trust signals.

The vendor relationship is governed by a contract that includes: confidentiality (the platform's UI strings reveal product roadmap and competitive intelligence), exclusivity per-locale (a single Tier-1 vendor per locale family to maintain voice consistency), a service-level commitment (10-business-day turnaround for batches under 5,000 words, 20 days for larger batches), a quality-rating mechanism (the in-house locale lead scores each batch on a 1–5 scale; sustained scores below 3.5 trigger vendor replacement), and a glossary-update obligation (the vendor is expected to surface candidate terms for the glossary as part of the translation work).

## 4. The In-Context Preview Workflow

A translation made in isolation, with only a key and a source string, is reliably worse than a translation made with full context — including the surrounding UI, the user state, the data displayed, and the action the user is about to take. SalisAuto's in-context preview workflow gives vendors a live, navigable build of the staging environment with a translation-overlay mode.

The workflow works as follows. The vendor logs into the TMS and selects a string to translate. The TMS UI offers an "Open in context" button that launches a staging link in a new tab. The staging link is a special build of the SalisAuto app running on a per-locale staging environment, with a query parameter `?preview=tms&key=workOrder.assignTechnician.button` that causes the app to navigate to the screen containing that string and highlight the string with a translation-overlay popup. The vendor sees the string in situ — they see whether the string is a button label (short, action-oriented), a column header (compact), a tooltip (longer, descriptive), a validation error (terse, instructive), or an empty-state caption (longer, encouraging). The vendor types the translation; the app re-renders with the new translation; the vendor saves; the next string in the queue is loaded.

For strings that appear in multiple contexts (e.g., the word "Cancel" might appear on a button, in a confirmation dialogue, and in a help tooltip), the TMS shows each context separately and supports per-context translation overrides — necessary because a single Arabic word may not work in all UI placements (length constraints, formality register).

The in-context preview also surfaces **length-constraint failures**. Arabic translations are commonly 20–30% longer than English equivalents in character count, which causes UI breakage in tight layouts (table headers, button labels). The preview shows a warning if the translation overflows its container, and the vendor is prompted to provide a shorter alternative.

## 5. Glossary and Term-Sheet Management

A glossary is the cornerstone of translation consistency. Without a glossary, a single concept ("work order", "vehicle inspection", "invoice", "service estimate") will be translated differently across the product surface by different translators at different times, producing a feel of fragmentation that erodes trust.

SalisAuto maintains a **product glossary** per language with approximately 200–400 terms covering the core domain vocabulary: workshop-management terms (work order, technician, bay, lift, diagnostic, body shop, paint shop), inspection terms (PDI, MPI, ETKA codes), parts terms (OEM, aftermarket, OE-equivalent, used, refurbished), financial terms (invoice, tax invoice, simplified tax invoice, receipt, credit note, debit note, refund, partial payment), customer terms (customer, fleet, dealer, owner-operator), and platform terms (subscription, tier, add-on, integration, partner).

Each glossary entry has the source term (in English), the target term per locale, a definition, sample usage, and a "never translate as" anti-pattern field that prevents common translation mistakes (e.g., "in Arabic, 'invoice' should be translated as فاتورة not إيصال — the latter means 'receipt' and is a distinct legal document").

The glossary is maintained collaboratively in the TMS with a quarterly review by the in-house locale leads. When vendors translate, the TMS surfaces glossary matches automatically — if a source string contains "work order", the translation pane shows the glossary's canonical translation of "work order" in the target locale.

A **term-sheet** is a higher-order document per locale that captures voice, tone, register, and stylistic conventions. The KSA term sheet specifies: formal MSA register (no colloquialisms), polite imperative form for action buttons, second-person plural (أنتم) for customer-facing instructions rather than singular, Hijri-date-with-Gregorian-secondary in date displays, "ريال سعودي" rather than the abbreviation "ر.س" in formal documents but "ر.س" acceptable in compact UI. The term sheet for each new locale is drafted during the launch project and reviewed by the Country Manager before vendor work begins.

## 6. Legal-Document Translation Track

Legal documents — Terms of Service, Master Subscription Agreement, Data Processing Addendum, Privacy Policy, country-specific consumer notices — run on a separate pipeline from product strings, with three properties that distinguish them.

**First, certified translation is mandatory** for filings with most regulators in the region. The translation must carry a sworn-translator stamp or a translation-company certification stating the translation is a true rendering of the source. SalisAuto uses an approved sworn-translator network per jurisdiction (for KSA: certified translators registered with the Ministry of Justice; for UAE: legal translators registered with the Ministry of Justice's Translation Departments; for Egypt: Egyptian Translators and Linguists Association members).

**Second, back-translation is the QA mechanism.** After the forward translation (English to Arabic), a different translator produces a back-translation (Arabic back to English). The General Counsel and the in-house locale lead compare the back-translation to the original English to identify any drift in legal meaning. This is materially more expensive than product-string translation (effectively three times the per-word cost) but is the only defensible QA for legal documents.

**Third, legal-document translations are versioned with the source legal version.** If the English MSA is updated from v3.2 to v3.3, every locale's translation must be re-issued; old translations are archived but never deleted. The version control is operated through a document management system (the SalisAuto General Counsel uses NetDocuments or Box for legal docs) with the TMS used only as a staging layer for the translation work.

The legal-document translation timeline per new locale is approximately 4–6 weeks for the full set (MSA, DPA, Privacy Policy, TOS, country-specific consumer notice), with cost in the range USD 8K–15K per locale depending on document length and certification requirements.

## 7. Customer-Facing Template Translation Track

Transactional templates — invoices, receipts, SMS, email, WhatsApp, work orders, estimates — are translated through a hybrid track that combines TMS-managed source-string translation with template-engine-rendered metadata.

Each template has two components: **static labels** (e.g., the invoice's section headers "Bill To", "Items", "Tax", "Total") which are TMS-managed translations, and **structured metadata** (the customer name, the line items, the tax calculation) which is dynamic data inserted at render time. The template engine (Mustache or Handlebars patterns wrapped in a SalisAuto rendering service) accepts a locale code and renders the static labels in that locale plus the dynamic metadata in the locale's number/date/currency conventions.

The translation work for templates is constrained by **document-level legal requirements** per country. A KSA tax invoice must carry: the supplier's name and VAT registration number, the customer's name and VAT registration number (for B2B), the invoice date in Hijri or Gregorian, the unique invoice number, the description of goods/services, the unit price excluding VAT, the VAT rate, the VAT amount, the total excluding VAT, and the total including VAT — with specific Arabic labels in defined positions per ZATCA Phase 2 specification. The template per country must encode these requirements exactly; the translation team works with the General Counsel and the Tax-Tech engineering team to validate that the template meets specification.

SMS templates have a separate constraint: the 70-character GSM-7 limit for non-Arabic scripts and the 67-character UCS-2 limit for Arabic. An Arabic SMS that exceeds 67 characters fragments into multiple billed messages. The template translation work explicitly tests length and produces alternate-shorter variants when over-length.

WhatsApp Business templates have an approval workflow with Meta: every template must be pre-approved before send, in each locale, and the templates are categorised (transactional, marketing, OTP). The translation team works with the Marketing Ops team to submit templates for approval and to maintain a registry of approved template IDs per locale.

## 8. Date, Number, Currency, Address Formatting per Locale

| Locale | Date format | Hijri secondary | Decimal | Thousands | Currency | Currency symbol position |
|---|---|---|---|---|---|---|
| ar-SA | dd/mm/yyyy AD | 1 Rabi'-II 1448 AH | , | . | SAR | ر.س after amount |
| ar-AE | dd/mm/yyyy | optional | . | , | AED | د.إ after amount |
| ar-EG | dd/mm/yyyy | rare | . | , | EGP | ج.م after amount |
| ar-MA | dd/mm/yyyy | n/a | , | . (or space) | MAD | د.م. after amount |
| en-US | mm/dd/yyyy | n/a | . | , | USD | $ before amount |
| fr-MA | dd/mm/yyyy | n/a | , | . (or space) | MAD | DH after amount |

Number-formatting differences matter in two places: in the printed invoice (a Saudi customer expects "1.234,56 ر.س"; a French-Moroccan customer expects "1 234,56 DH"; a US customer expects "$1,234.56"), and in the data-entry forms (where a user typing "1,500" might mean 1,500 in en-US or 1.5 in some European-influenced locales). The platform uses ICU MessageFormat for number formatting in display contexts and explicit numeric parsers for form inputs with locale-aware validation.

**Address formatting** differs across locales: the KSA address structure uses the National Address system (postal code 5+4, "short address" alphanumeric code, district, city, country); UAE addresses use Makani codes plus area names; Egyptian addresses use a free-form descriptive convention. Each locale's address form has a country-specific layout, validation rules, and a postal-service-API integration where available (SPL for KSA, Emirates Post for UAE).

**Phone-number formatting** uses libphonenumber per country with locale-aware display patterns.

**Time-zone handling** stores all times in UTC in the database and renders in the user's locale time zone with explicit display of the abbreviation (AST / GST / EET / EAT / WAT). Daylight-saving handling is country-specific — KSA, UAE, Egypt, and most GCC countries do not observe DST; Morocco shifts between summer and winter time with religious-calendar adjustments around Ramadan that have caught more than one SaaS implementation off guard.

## 9. RTL Nuances per Arabic Dialect

Right-to-left layout is a global UI mode in the platform. The CSS architecture uses **logical properties** (`margin-inline-start` not `margin-left`) so that switching `dir="rtl"` on the document root flips the UI without per-component overrides. Custom components that pre-date logical properties have explicit RTL-test coverage; the QA suite includes screenshot diffs in both LTR and RTL modes.

Dialect-specific nuances are not script differences — all Arabic locales share the same script — but they are register and lexical differences that affect UI feel. The KSA register defaults to formal MSA; the UAE register accepts slightly more English-loanword usage in business contexts; the Egyptian register accepts colloquial-MSA blends for consumer-facing contexts but reverts to MSA for legal documents; the Moroccan register frequently incorporates French loanwords ("le tableau de bord" or "لوحة التحكم" both appear in Moroccan business software). The term-sheet per locale captures these defaults.

**Numeric digit rendering** is a recurring source of bugs: Arabic locales can render numbers either in **Arabic-Indic digits** (٠١٢٣٤٥٦٧٨٩) or in **Western Arabic digits** (0123456789). KSA business documents typically use Western Arabic digits with Arabic letter labels (1,234 ر.س); some Egyptian government documents use Arabic-Indic; consistent rendering requires explicit locale configuration in the number-formatting layer.

**Bidirectional text** (mixed Arabic and Latin text in the same string, e.g., "Email: user@example.com") requires Unicode bidirectional control characters (LRM, RLM) inserted at the boundary or properly-applied CSS `unicode-bidi: isolate` on the embedded segment. The KSA codebase has been hardened against bidi bugs since launch; new locales inherit the same handling.

## 10. The Locale-Ready QA Gates

Before a new locale ships to production, it passes five gates.

**Gate 1 — 99.5% string coverage.** Every customer-facing key has a non-empty translation in the locale. Any missing key falls back to English in the running app, which is acceptable as a fallback but unacceptable as a launch state.

**Gate 2 — Glossary compliance.** Every term in the product glossary has its canonical translation in the locale. A TMS report enforces this before sync.

**Gate 3 — Length-overflow regression.** The locale-specific UI screenshot suite (run via Playwright or Percy) shows no new layout regressions versus the en-US baseline. New length-overflow issues are fixed either by shortening the translation or by adjusting the UI.

**Gate 4 — Legal-document certification.** The locale's MSA, DPA, Privacy Policy, and country-specific consumer notices have certified translations on file. Without certification, the customer-facing legal flow falls back to a parallel English version, which is allowed only for cross-border customers in passport mode.

**Gate 5 — Locale-expert acceptance.** A qualified native speaker (the Country Manager, ideally with an in-country marketing or customer-success colleague) runs through the top-30 user journeys and signs off that the locale is "production-ready". Sign-off is captured in the launch readiness document.

Only after all five gates pass does the locale feature flag enable for production traffic.

## 11. Use Cases

**Use case 1 — Adding ar-AE.** The localisation engineering project starts 12 weeks before the UAE lite launch. The TMS adds the `ar-AE` locale; the Tier-1 Arabic vendor adapts ~5,000 KSA-source strings to UAE register; the in-house UAE-resident reviewer signs off; legal documents are translated and certified by a UAE-registered legal translator; templates are tested against UAE invoice requirements. Total cost: USD 35K–55K. Total elapsed time: 10 weeks.

**Use case 2 — A new feature ships with English-only strings on Friday.** Monday CI flags 47 new `t('...')` keys without `ar-SA` translations. The vendor SLA commits to 10-business-day turnaround. The translations land the following Monday; staging deploys Tuesday; production deploys Wednesday. The English fallback covers the gap.

**Use case 3 — Egyptian Tax Authority updates an invoice-template requirement.** The General Counsel notifies the Tax-Tech team; the EGP invoice template is updated with the new field; the ar-EG translation is updated; back-translation is run; the General Counsel signs off; the new template ships to production with a fixed effective date matching the ETA mandate.

**Use case 4 — A Saudi customer reports a UI bug where an Arabic label overflows a button.** The locale lead reproduces; the translation is shortened from "تعيين فني للأمر" to "تعيين فني"; the change is reviewed; the in-context preview confirms no semantic loss; the build ships.

**Use case 5 — A Moroccan customer requests a French UI.** The customer's preference is stored against their user profile; the user's session loads fr-MA strings; the help-centre links route to French articles; invoices are issued with French labels and MAD formatting.

## 12. Related Topics and Adjacent Documents

- `00_theme_overview.md` — the parent expansion framework.
- `01_gcc_expansion_sequencing.md` — per-country locale launches.
- `02_mena_expansion.md` — French and Egyptian-Arabic locale planning.
- `05_country_compliance_roadmap.md` — legal-document requirements per country.
- Theme 14 (Process Excellence) — the localisation pipeline as a continuous-improvement target.
- Theme 15 (Documentation & KM) — knowledge-base translation overlap.

## 13. Sources

- Unicode CLDR (Common Locale Data Repository) for locale-aware formatting.
- ICU MessageFormat specification.
- W3C internationalisation working group guidance.
- ZATCA Phase 2 e-invoicing specification (KSA-specific invoice template).
- Lokalise and Crowdin product documentation.
- Industry practice from Mozilla, WordPress, GitHub i18n teams.

## 14. Audiences

- **Engineering — Frontend, Mobile, Backend** — implementing the i18n pipeline.
- **Localisation Lead / Manager** — the discipline owner.
- **Translation Vendors** — Tier-1 and Tier-2 contracted partners.
- **In-house Locale Reviewers** — native-speaker reviewers per country.
- **Country Managers** — locale acceptance owners.
- **General Counsel** — legal-document translation owner.
- **Tax-Tech engineering** — invoice-template specification owner.
