# Glossary Expansion and Management: Term Review and Translation Control

## Executive Summary

Vocabulary is the silent infrastructure of a product. When customers and staff share a precise vocabulary, conversation is fast and decisions are clear; when they don't, every exchange contains hidden translation. For a bilingual KSA company like SalisAuto, with English- and Arabic-speaking customers, partners, and developers, the glossary is a load-bearing artifact. This document specifies the SalisAuto glossary system: scope (what's a term and what isn't), governance (who decides), bilingual mapping discipline, version control, integration with docs and SLIS-GMS UI strings, translation memory, exception handling for OEM and regulatory terms, and the rituals that keep the glossary fresh and adopted.

## Table of Contents

1. Why a Glossary Matters
2. What Goes In (and What Doesn't)
3. Bilingual Mapping Discipline
4. Governance and Term Review
5. Translation Memory and Integration
6. Exceptions and Edge Cases
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why a Glossary Matters

Three concrete examples of cost from glossary chaos:

- A customer reads "service ticket" in docs and "repair order" in the UI and "RTO" in the API. They ask support; support guesses. Two minutes lost. Multiplied by thousands.
- An Arabic-speaking partner reads "بطاقة خدمة" (service card) on one page and "أمر إصلاح" (repair order) on another. They ask the integration partner to clarify. A meeting becomes an extra week.
- A regulator asks for the "تقرير الانبعاثات" (emissions report); we have an "emissions test report" feature. The translator translates literally; the regulator's specific term is "شهادة فحص الانبعاثات" (emissions inspection certificate). Compliance debt.

A maintained glossary is the cheapest defence against these costs.

## 2. What Goes In (and What Doesn't)

### In

- **Domain concepts:** RTO, bay, technician, master tech, fleet, compound.
- **Product entities:** workshop, customer, vehicle, RTO, parts, invoice, settlement.
- **Roles and capabilities:** service advisor, parts manager, master tech.
- **Status values:** Open, Awaiting Customer, In QA, Closed, Cancelled.
- **API symbols** with one-line semantic descriptions.
- **OEM terms** with explicit attribution (Toyota Techstream, BMW ISTA, etc.).
- **Regulatory terms:** ZATCA, PDPL, MoMRA, MoCI, SASO.
- **KSA-specific business terms:** Iqama, Wasel, Salatak (prayer time tracking).

### Out

- One-off jargon used by a single team.
- Marketing slogans.
- Personal nicknames for projects.
- Acronyms not actually used by a constituency.

### Term entry template

Each term has:

- Canonical English form.
- Canonical Arabic form.
- Short definition (≤ 50 words English; equivalent Arabic).
- Long definition (optional).
- Examples (1-3).
- Related terms.
- Do-not-use alternates (deprecated synonyms).
- Source/owner.
- Status (active, deprecated, draft).

```
Term: Repair Order (RTO)
Arabic: أمر الإصلاح / RTO
Def (EN): The work record for a vehicle visit, opened by a service advisor,
          worked by technicians, and closed on customer collection.
Def (AR): سجل العمل لزيارة المركبة، يفتحه مستشار الخدمة، ويعمل عليه الفنيون،
          ويُغلق عند استلام العميل.
Example: "Open the RTO before you begin the inspection."
Do not use: ticket, service ticket, job card
Owner: ops-docs-lead
Status: active
```

## 3. Bilingual Mapping Discipline

### Principle

Each English term maps to one canonical Arabic term and vice versa. Where a single English term legitimately needs two Arabic forms (different contexts), both are documented with the context.

### Patterns

- **Direct translation** (when sense maps cleanly): customer ↔ عميل.
- **Calque** (translation of structure): repair order ↔ أمر إصلاح.
- **Loanword preserved** (when industry uses the English term): RTO, API, SDK kept in Arabic as is, with explanation.
- **Local term preferred** (when the local term is widely used and richer): "ورشة" (workshop) is preferred over a literal translation.

### Examples of decisions

| English | Arabic | Notes |
|---|---|---|
| Workshop | ورشة | Direct |
| Service advisor | مستشار الخدمة | Calque |
| RTO | أمر الإصلاح / RTO | Both; product-page uses Arabic, API page keeps RTO |
| Master technician | فني رئيسي | Calque |
| ZATCA | هيئة الزكاة والضريبة والجمارك | Official acronym kept; expansion offered first mention |
| ADAS | أنظمة مساعدة السائق المتقدمة (ADAS) | Expansion preferred Arabic; English acronym retained |
| Andon | أندون | Loanword (no native equivalent) |

### Naming consistency

Once a translation is canonical, it is used everywhere: docs, UI, training material, contracts, marketing. The glossary is the single source of truth.

## 4. Governance and Term Review

### Stewards

- **Glossary lead:** a senior bilingual technical writer.
- **Domain stewards:** named lead for each domain (operations, parts, finance, compliance, developer, OEM).
- **Reviewers:** Arabic editor, English editor, product PM, legal (for regulatory terms).

### Workflow

```
   Term proposed --> Glossary lead triages
                          |
                  (in scope? duplicate?)
                          |
                  Domain steward reviews
                          |
                  Arabic + English review
                          |
                  Glossary entry committed
                          |
              Notify docs writers; trigger UI string update
```

### Cadence

- **Continuous:** new terms proposed any time via a slash-command or form.
- **Weekly:** glossary lead clears intake.
- **Monthly:** review of contested terms with stewards.
- **Quarterly:** purge — deprecated terms reviewed; unused terms removed.
- **Annually:** wholesale review.

### Disputes

When stewards disagree (e.g., should we use "العميل" or "الزبون" for customer?), the decision goes to a small committee: VP Product, VP Marketing, Arabic editor, legal. They decide; rationale recorded.

### Deprecation

A term being deprecated:

- Marked status=deprecated.
- Old uses identified via search; replacement scheduled.
- 90-day grace period.
- After grace period, deprecated term flagged in linting.

## 5. Translation Memory and Integration

### Translation memory (TM)

A TM tool (memoQ, Phrase, or Smartling) stores aligned EN/AR segments. The TM:

- Auto-suggests translations to writers and translators.
- Enforces glossary terms via a terminology check.
- Tracks reuse rate (target ≥ 70% on substantive content).

### UI strings

SLIS-GMS UI strings are kept in i18n files (e.g., JSON). A pre-commit lint check flags any UI string that uses a deprecated term. The CI pipeline blocks merges that violate the glossary.

```
   [SLIS-GMS code] --> [i18n.json EN] --> [Phrase] --> [i18n.json AR]
                                                 |
                                          [Glossary check]
```

### Docs

The docs build pipeline includes a glossary check:

- Unknown technical terms surfaced in a warning.
- Deprecated terms flagged.
- "Term not in glossary" suggestion to add.

A "Glossary" page in docs lists all active terms; in-line tooltips on first usage of a term link to the entry.

### API

API symbol names (endpoint names, field names) are governed by their own naming convention (English, snake_case for fields, kebab-case for URLs) but their semantic descriptions follow the glossary.

## 6. Exceptions and Edge Cases

### OEM-trademarked terms

Toyota, BMW, Mercedes terms (Techstream, ISTA, XENTRY) are trademarks. They appear with proper capitalisation, attribution on first use, and never paraphrased. The Arabic version is transliterated, not translated.

### Regulatory terms

KSA regulatory terms have legal weight. We use the regulator's official term in Arabic (e.g., the exact phrase ZATCA uses for "tax invoice"). The English version often differs from a literal translation — we follow the regulator, not the literal sense.

### Religious / cultural terms

Terms like Salah (prayer), Iftar, Ramadan, Eid Al-Fitr, Eid Al-Adha are preserved in Arabic transliteration in English content with brief gloss on first use. We don't translate "Eid" as "festival" — it loses meaning.

### Technical English in Arabic content

Some terms are universally English in the Arabic IT vocabulary (API, SDK, OAuth). We use them as-is, with optional explanation on first use, rather than coining Arabic neologisms.

### Pluralisation and conjugation

Arabic has rich morphology; the glossary entry includes the singular form and notes plural/feminine where relevant for UI strings.

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Disputed customer term resolved.** The Arabic translation of "customer" varied: عميل in some pages, زبون in others, مستفيد in a third. The committee decided: عميل. Decision logged. UI strings, docs, contracts updated in 3 weeks. Forum confusion ended.

**Use case 2 — ZATCA term alignment.** Initial docs translated "tax invoice" literally. ZATCA's official term is "فاتورة ضريبية". The glossary entry was updated; a docs sweep replaced 47 occurrences. Compliance audit later noted alignment with regulator vocabulary positively.

**Use case 3 — Glossary check catches a bug.** A new feature shipped UI strings using "ticket" instead of "RTO". The CI glossary lint blocked the merge until corrected. Customer never saw the inconsistency.

### Related topics

- `16_docs_branding_marketing.md` — Glossary affects search and SEO.
- `17_community_forum_design.md` — Forum threads inform new terms.
- `18_education_certification_program.md` — Glossary is reference for learners.
- `19_public_docs_roadmap.md` — Glossary expansion as a roadmap stream.

### Sources

- Hart, *English in the Workplace*.
- *The Chicago Manual of Style*.
- *مجمع اللغة العربية* (Arabic Language Academy) reference works.
- ZATCA / PDPL / MoMRA public documentation.
- ASD-STE100 (Simplified Technical English).

### Audiences

- Docs writers and editors
- Translators and Arabic-language stewards
- Product designers (UI strings)
- Engineering (i18n implementation)
- Compliance and legal
