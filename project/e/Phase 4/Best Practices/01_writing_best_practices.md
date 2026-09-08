# Writing Best Practices

| | |
|---|---|
| **Audience** | Contributors, editor, translator, category owners, support agents who write articles |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_search_and_findability.md`, `../../Phase 2/Templates/01_article_template.md`, `../../Phase 2/Structure/02_metadata_and_tagging_scheme.md`, `../../Best Practices/01_documentation_best_practices.md` |

## Summary

These are the writing rules every SALIS AUTO knowledge base article follows, condensed from the documentation style guide, the translation and localisation practice, and the accessibility patterns in the theme 15 deep dives. They exist so that an article written by a support agent in Riyadh reads the same as one written by a product manager, and so the Arabic pair can be produced without guesswork. The Phase 2 templates give the skeleton; this document gives the voice, the sentence rules, and the checks.

## Voice and tone

The voice is constant: **direct, second-person, respectful**. Say "Configure the invoice notification settings", not "It is recommended that users consider configuring". Address the reader as "you". Readers are workshop owners, service advisors, technicians, accountants, and auditors doing real work; do not condescend and do not flag anything as obvious.

Tone changes with the document type.

| Document type | Tone | Example opening |
|---|---|---|
| Tutorial | Patient, instructional, encouraging | "In this tutorial you create your first job card and convert it to an invoice." |
| How-to guide | Concise, task-focused, neutral | "Use this guide to submit a cleared invoice to ZATCA." |
| Reference | Terse, exhaustive, dry | "Statuses: Draft, Sent, Paid, Overdue, Cancelled." |
| Explanation | Conversational, contextual | "Why the gate pass is idempotent." |
| Runbook | Imperative, calm, time-stamped | "02:15 AST. Confirm the queue depth before restarting the worker." |
| Release note | Newsworthy, brief | "Auto-reorder now respects supplier lead time." |
| KB troubleshooting article | Symptom, cause, resolution, prevention | "Symptom: Pay Now shows a contact message." |

Avoid: marketing words in technical text (powerful, seamless), apologies, hedges without reason (generally, typically), exclamation marks, emoji in body text outside release notes, and contractions in reference and runbooks.

## Sentence-level rules

| Rule | Value |
|---|---|
| Sentence length | Median 15 to 20 words; ceiling 35; the prose linter warns above 30 |
| Voice | Active by default; passive only when the actor is unknown or the recipient is the subject |
| Pronouns | "You" for the reader; "we" for SALIS AUTO the company; "the system" or "the platform" for the product; never "the user" outside API reference |
| Numbers | Spell out integers under ten; numerals from 10; numerals for all measurements and currency (SAR 100, 3 seconds, 15%) |
| Dates and times | ISO 8601 in reference (`2026-09-05`); spelled out in prose (5 September 2026); 24-hour times with time zone (AST, UTC+3) in runbooks |
| Headings | Sentence case; customer-facing headings framed as questions (see `02_search_and_findability.md`) |
| Proper nouns | SALIS AUTO, SLIS-GMS, ZATCA, SAMA, GOSI, Nitaqat as written; API paths as in the spec (`POST /invoices`); roles lower-case in prose |
| Punctuation | Oxford comma; smart quotes in prose, straight quotes in code; no em-dashes in Arabic text |
| Menu paths | Bold labels in the order the user sees them: **Operations → Estimates → Create Estimate**, followed by the route in code (`/estimates`) on first mention |

## Structure by document type

Every article uses the Phase 2 template for its type. The required sections are fixed so readers learn where to look.

| Type | Front matter | Required sections |
|---|---|---|
| Tutorial | `type: tutorial`, `audience`, `duration` | What you will learn; Before you begin; numbered steps with imperative titles; What is next |
| How-to | `type: how-to`, `audience`, `task` | When to use this guide; Prerequisites; Steps; Verify; Troubleshooting; See also |
| Reference | `type: reference`, `audience` | Synopsis; Parameters or fields; Returns or statuses; Errors; Examples |
| Explanation | `type: explanation`, `audience` | Context; Discussion; Decision; Related |
| Runbook | `type: runbook`, `service`, `severity` | Symptoms; Detection; Response; Verification; Post-mortem link |
| KB article | `type: kb`, `audience`, `severity` | Symptom; Cause; Resolution; Prevention |
| Release note | `type: release-note`, `version`, `date` | Added; Changed; Fixed; Deprecated; Security; Docs updated |

Structural habits that make articles scannable and machine-friendly:

- One task per how-to. If a task has a fork ("estimate to job card" versus "estimate to invoice"), write two articles and cross-link.
- Open with a one-line "When you would do this" so a reader can confirm they are in the right place.
- Keep a step to one action and one observable result. "Select **Save Vehicle**. A success toast confirms it."
- Put every screenshot after the step it illustrates, with descriptive alt text and a caption that names the screen and route.
- Close with "See also" pointing to the manual chapter and section number, as the seed how-tos do.
- Prefer a table to a paragraph when three or more items share the same attributes.

## Bilingual authoring

Arabic is the primary customer language and the product is Arabic RTL first, so bilingual production is designed in, not added afterwards.

1. **Same ID, same path.** The Arabic pair lives at the mirrored path under `content/ar/` with the same article ID and the same section order. Search, analytics, and feedback join on the ID.
2. **Glossary first.** Product terms use the canonical pair from the glossary: job card (بطاقة العمل), invoice (فاتورة), credit note (إشعار دائن), tenant (منشأة), workshop (ورشة), VIN (رقم تعريف المركبة). Never "work order" or "mechanic" in English; never a competing Arabic term.
3. **Register.** Technical terms for developers may stay in English inline ("API endpoint"); loanwords such as webhook are transliterated.
4. **Screens.** Arabic articles use Arabic RTL captures, never English captures with translated captions.
5. **Drift.** An English change without an Arabic update within 10 working days is flagged as drift and listed weekly.
6. **Review.** A native Arabic writer reviews every pair before publish; machine-assisted drafts are permitted with disclosure and human review.

Write English with translation in mind: short sentences, no idioms, no culturally bound examples, consistent terminology, and no meaning carried by colour or position alone.

## Terminology and glossary discipline

- The glossary is bilingual and authoritative; the prose linter enforces canonical terms.
- To change or add a term, open a pull request against the glossary with the proposed term, rationale, number of affected pages, and a migration commitment to update those pages within 30 days. Tag the localisation lead and the head of customer success.
- Spell out acronyms on first use in every article (ZATCA Phase 2 (Fatoorah), VIN, BNPL, SLA), then abbreviate.
- Use the product's own labels for screens and statuses exactly as displayed, including capitalisation: **Mark as Sent**, **Convert to Job Card**, status **Overdue**.
- Currency is SAR unless the article is about multi-currency; VAT is 15% and is always stated when totals are shown.

## Accuracy and safety

- Every statement about product behaviour is checked against the live screen or the endpoint catalogue by the engineering reviewer.
- Where a screen still shows sample or preview data (for example parts of the technician mobile portal), say so plainly rather than describing it as live.
- Never include environment values, keys, or credentials; refer to variables by name only (`ZATCA_CSID`, `ZATCA_API_URL`).
- Use synthetic example data from the vehicle data templates; never a real customer's name, plate, or national ID.
- Plan-gated or integration-dependent features state the dependency in the first paragraph.

## Pre-publish checklist

- [ ] Correct template and front matter; mandatory tags present (type, owner, status, last-reviewed, confidentiality, roles)
- [ ] Title is a verb phrase (how-to) or a question (customer-facing) and matches the primary search term
- [ ] First paragraph answers the question in 30 words or fewer
- [ ] Every step has one action and one result; menu path and route given on first mention
- [ ] Prose linter and Markdown linter pass; no sentence above 35 words
- [ ] Glossary terms canonical in both languages; acronyms spelled out on first use
- [ ] Screenshots follow the Phase 2 visual standards, with alt text and captions
- [ ] No secrets, no real customer data, no unverified product claims
- [ ] Arabic pair drafted or scheduled within 10 working days
- [ ] "See also" links resolve; manual chapter and section cited
- [ ] Reviewed by the category owner and, for `reg:` content, the compliance reviewer

## Open items

- `[to confirm]` Whether contractions are allowed in Arabic tutorials or the formal register is used throughout.
- `[to confirm]` Name and location of the shared glossary file in the docs repository.
- `[to confirm]` Whether the 30-word answer rule applies to internal runbooks or only to customer-facing articles.
