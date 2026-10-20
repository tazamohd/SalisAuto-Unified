# SalisAuto Documentation Style Guide — Voice, Tone, Structure, Terminology

**Document type:** Style guide / authoring reference
**Audience:** Technical writers, engineers writing documentation, product managers, support content authors, marketing technical writers, localization leads, knowledge engineers
**Status:** Production reference (canonical)
**Related:** `00_theme_overview.md`, `01_documentation_as_code.md`, `06_translation_localization_of_docs.md`

---

## Executive Summary

A style guide is the operating system of a documentation team. Without one, every author makes the same micro-decisions a thousand times and arrives at a thousand different answers. With one, those decisions are made centrally, encoded in tooling, and enforced in CI. This document is SalisAuto's canonical style guide, applying to every documentation surface — the public docs site, the internal wiki, the in-product help, the support knowledge base, the API reference, the runbook collection — in both English and Arabic.

It establishes voice (direct, second-person, respectful), tone (calibrated by audience — instructional for tutorials, terse for reference, conversational for explanation), sentence-length norms (median fifteen to twenty words; ceiling thirty-five), active voice as default, the SalisAuto official terminology (the glossary that overrides all marketing and translation choices), document-type templates (how to write a tutorial, a how-to, a reference page, a concept page, a runbook, an API endpoint reference), and bilingual considerations specific to Arabic (RTL display, technical-term equivalents, formal-vs-colloquial register). The style guide is itself enforced by Vale rules and reviewed in every PR; it is the executable form of editorial judgement at scale.

---

## Table of Contents

1. Why a Style Guide
2. Voice and Tone
3. Sentence-Level Conventions
4. The Official Glossary
5. Document Types and Their Templates
6. How to Write a Tutorial
7. How to Write a How-To Guide
8. How to Write a Reference Page
9. How to Write an Explanation / Concept Page
10. How to Write a Runbook
11. How to Write an API Endpoint Reference
12. Code, Commands, and Examples
13. Screenshots, Diagrams, and Media
14. Bilingual Considerations (Arabic / English)
15. Inclusive Language and Accessibility
16. Use Cases
17. Related Topics
18. Sources
19. Audiences

---

## 1. Why a Style Guide

A SalisAuto reader who lands on three different pages within ten minutes — a tutorial, a how-to, an API reference — should never wonder whether they are on the same product's website. The voice should be consistent. The terminology should be identical. The structure should follow the same rules. The screenshots should look the same. The Arabic should read the same. This consistency is not aesthetic; it is functional. Inconsistency is friction, and friction is churn.

A style guide is also a force-multiplier. When the rules are written down, a new author can produce in-style content from week one. An engineer writing a quick how-to does not need to consult a writer for every decision; they consult the style guide. A translator does not need to invent terminology for every Arabic technical concept; they consult the glossary. A support content author does not need to litigate tone with their manager; they read the guide and apply it.

The style guide is enforced in three layers: by Vale (mechanical rules — banned words, terminology, passive-voice warnings), by human review (judgement rules — does this read well? does this serve the audience?), and by templates (structural rules — is this a tutorial that should have a "what you'll learn" header? Is this a how-to that should have a "prerequisites" section?).

## 2. Voice and Tone

### 2.1 Voice

SalisAuto's voice is **direct, second-person, and respectful**.

**Direct.** We do not say "It is recommended that users consider configuring the invoice notification settings." We say "Configure the invoice notification settings."

**Second-person.** We address the reader as "you". We do not write in the third person ("the user can…"), and we do not write in the first-person plural except in a few specific contexts (explanation pieces where we discuss our own design decisions, post-mortems where "we" means the company).

**Respectful.** Our readers are workshop owners, service technicians, integration partners, fleet managers, auditors. They are professionals doing real work. We do not condescend. We do not assume they are confused. We do not over-explain. When we explain something basic (because the audience includes beginners), we do so without flagging it as "obvious" or "easy".

### 2.2 Tone

Tone varies by document type. The voice is constant; the tone modulates.

| Document Type | Tone |
|---------------|------|
| Tutorial | Patient, instructional, encouraging |
| How-to guide | Concise, task-focused, neutral |
| Reference | Terse, exhaustive, dry |
| Explanation | Conversational, exploratory, contextual |
| Runbook | Imperative, time-sensitive, calm |
| Release notes | Newsworthy, brief |
| Error messages | Direct, actionable, blame-free |

A tutorial tells the reader "Now you will create your first invoice. This may feel slow on the first attempt — that is normal." A reference page says "POST /invoices. Creates an invoice. Required fields: `customer_id`, `amount`, `currency`. Returns 201 with the invoice object." Both are SalisAuto's voice. The tones differ because the reader's situation differs.

### 2.3 What we avoid

- **Marketing language in technical docs.** "Powerful", "seamless", "revolutionary", "next-generation". Reserve for marketing pages.
- **Apologies.** "We're sorry but…" — say what is true, fix what is wrong, do not perform contrition.
- **Hedging without reason.** "Generally", "typically", "in most cases" — use only when the qualifier is materially true; otherwise, drop it.
- **Exclamation marks.** Almost never. They patronise.
- **Emoji in body text.** Acceptable in release notes and changelogs; not in tutorials, reference, or runbooks.
- **Contractions in formal reference.** "Do not" rather than "don't" in reference and runbooks. Tutorials and explanation may use contractions for warmth.

## 3. Sentence-Level Conventions

### 3.1 Sentence length

Target median: fifteen to twenty words. Ceiling: thirty-five. Sentences longer than thirty-five words should be split unless they are list-style enumerations.

Why this matters: longer sentences increase cognitive load, and translation into Arabic compounds the problem (Arabic syntax handles long sentences differently from English). A Vale rule warns on sentences exceeding thirty words.

### 3.2 Active vs passive voice

Active voice is the default. "The system sends the invoice", not "The invoice is sent by the system." Passive voice is permitted in two cases: when the actor is unknown or irrelevant ("The invoice was created on 12 March"), and when the recipient is the meaningful subject ("Your data is encrypted at rest").

Vale flags passive voice as a warning, not an error. The writer must consciously decide.

### 3.3 Pronouns

"You" — the reader. "We" — SalisAuto, the company, when discussing decisions or roadmap. "The system" / "The platform" / "SLIS-GMS" — the product itself. Never "the user" except when describing a system actor in API reference documentation.

### 3.4 Numbers

Spell out integers under ten ("five attempts", "three retries"). Use numerals for ten and above ("12 retries", "1,198 endpoints"). Use numerals for all measurements regardless of size ("3 seconds", "5 MB", "0.5 percent"). Use numerals for currency ("SAR 100", "USD 1,000"). Use "percent" or `%` consistently within a document.

### 3.5 Dates and times

ISO 8601 in reference: `2026-05-31`. Spelled-out in prose: "31 May 2026". Times in 24-hour for runbooks ("02:15 AST"). Always include time zone (AST = Arabia Standard Time, UTC+3) in any operational context.

### 3.6 Capitalisation

- Sentence case for headings (not Title Case): "Create your first invoice", not "Create Your First Invoice".
- Proper nouns: SalisAuto, SLIS-GMS, ZATCA, SAMA, Tabby, Tamara, Aramco, Tawuniya.
- API names: as written in the spec — `POST /invoices`, not `Post /Invoices`.
- Roles: lowercased — "the workshop owner", not "the Workshop Owner".

### 3.7 Punctuation

- Oxford comma: yes. "Tabby, Tamara, and HyperPay" — not "Tabby, Tamara and HyperPay".
- Em dashes (—) with no surrounding spaces in prose; readers expect this from English typography. Avoid in Arabic, which uses different punctuation.
- Smart quotes (" ") in body prose. Straight quotes (`"`) in code.

## 4. The Official Glossary

The glossary is the single most consequential element of the style guide. It resolves the thousand tiny terminology choices that, if left to individual authors, would produce inconsistency. The glossary is bilingual and authoritative.

A small excerpt:

| English (canonical) | Arabic (canonical) | Notes |
|---------------------|--------------------|---|
| Job card | بطاقة العمل | Not "work order", not "service ticket". |
| Service technician | فني الصيانة | Not "mechanic", not "bay technician". |
| Invoice | فاتورة | |
| Credit note | إشعار دائن | |
| ZATCA Phase 2 | المرحلة الثانية من نظام الفوترة الإلكترونية | Spell out on first use. |
| Tenant | منشأة | Customer organisation (not "company" or "account"). |
| Workshop | ورشة | The customer's physical premises. |
| VIN (Vehicle Identification Number) | رقم تعريف المركبة | Always spell out on first use; abbreviate thereafter. |
| Buy-now-pay-later (BNPL) | اشترِ الآن وادفع لاحقًا | Spell out on first use. |
| API endpoint | نقطة نهاية واجهة برمجة التطبيقات | In Arabic, may use English "API endpoint" inline for developer audiences. |
| Webhook | ويب هوك | Loanword; transliterate. |
| Worker (BullMQ) | عامل (worker) | Include English in parentheses for technical contexts. |
| Neural network | شبكة عصبية | |
| Failure prediction | التنبؤ بالأعطال | |
| Predictive maintenance | الصيانة التنبؤية | |
| Service-level agreement (SLA) | اتفاقية مستوى الخدمة | |

The full glossary lives in `salisauto-docs/glossary.md` and is enforced by the Vale `SalisAuto.Terminology` rule. When a term is added or changed, every author is notified via Slack and the affected pages are auto-flagged for review.

The glossary is also the input to the translation memory (Crowdin / Lokalise — see `06_translation_localization_of_docs.md`). When a translator hits a glossary term, the canonical Arabic equivalent is suggested automatically.

### 4.1 How to propose a glossary change

Open a PR against `glossary.md`. Tag the localization lead and the head of customer success. The proposal includes the proposed term, the rationale, the impact (how many existing pages use the old term), the migration plan (the writer commits to updating affected pages within thirty days).

## 5. Document Types and Their Templates

SalisAuto recognises seven primary document types. Each has a template, a header schema, and required sections.

| Document Type | Header Schema | Required Sections |
|---------------|---------------|-------------------|
| Tutorial | `type: tutorial`, `audience`, `duration` | What you'll learn, Prerequisites, Steps, What's next |
| How-to guide | `type: how-to`, `audience`, `task` | When to use, Prerequisites, Steps, Verification, Troubleshooting |
| Reference page | `type: reference`, `audience` | Synopsis, Parameters, Returns, Errors, Examples |
| Explanation | `type: explanation`, `audience` | Context, Discussion, Decision, Related |
| Runbook | `type: runbook`, `service`, `severity` | Symptoms, Detection, Response, Verification, Postmortem |
| ADR (architecture decision record) | `type: adr`, `status`, `date` | Context, Decision, Consequences, Alternatives |
| KB article | `type: kb`, `audience`, `severity` | Symptom, Cause, Resolution, Prevention |

Templates live in `salisauto-docs/templates/` and are scaffolded by a `pnpm docs new <type>` command that prompts the author for the metadata, applies the template, and creates the file in the correct directory.

## 6. How to Write a Tutorial

A tutorial takes a beginner from zero to first success. It is the one document type where the author is responsible for the reader's outcome.

**Structure:**

```markdown
# Title — verb + noun + outcome

> Duration: 20 minutes
> Audience: Workshop owner (first-time user)

## What you'll learn
- Outcome 1
- Outcome 2
- Outcome 3

## Before you begin
- Prerequisite 1 (with link)
- Prerequisite 2

## Step 1 — short imperative title
Explanation of what we're doing and why (one to two sentences).

[Action step]

[Expected outcome — what the reader sees]

## Step 2 — short imperative title
...

## What's next
- Link to follow-on tutorial
- Link to relevant how-to
```

**Rules:**

- One path to success. No "you can also" branches.
- Every step has an expected outcome. The reader knows whether they succeeded.
- Screenshots after every significant UI step.
- No reference material inline. Link out to it.
- No troubleshooting inline. Link to the troubleshooting guide.
- The reader finishes with something working, however small.

**Anti-pattern to avoid:** the tutorial that explains every option, every alternative, every configuration. That is reference, not tutorial. The tutorial reader does not want choices; they want guidance.

## 7. How to Write a How-To Guide

A how-to guide solves a single, specific problem for someone who already knows the basics. It is task-oriented and brief.

**Structure:**

```markdown
# How to <task>

> Audience: <role>
> Time: 5 minutes

## When to use this guide
One sentence describing the trigger condition.

## Prerequisites
- Bullet 1
- Bullet 2

## Steps
1. First step (imperative).
2. Second step.
3. Third step.

## Verify
How the reader confirms success.

## Troubleshooting
- If X happens, do Y.
- If Z happens, see [runbook link].

## See also
- Related how-tos
- Related reference
```

**Rules:**

- Task in the title — "How to enable ZATCA Phase 2", not "ZATCA Phase 2 configuration".
- Numbered steps, imperative voice.
- No history, no rationale, no explanation. Link to the explanation page if the reader needs it.
- Minimum viable path.

## 8. How to Write a Reference Page

Reference is the documentation type where structure trumps prose. The reader is scanning, not reading. Every page of a given reference type follows the identical structure, so the reader can predict where to find any fact.

**Structure for an API endpoint reference:**

```markdown
# POST /invoices

Creates an invoice.

## Synopsis

POST /v2/invoices

## Authentication
Required. Bearer token with scope `invoices:write`.

## Request

### Headers
| Name | Required | Description |
|------|----------|-------------|
| Authorization | Yes | Bearer token |
| Content-Type | Yes | application/json |
| Idempotency-Key | Recommended | UUID for retry safety |

### Body
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| customer_id | string (UUID) | Yes | The customer to bill |
| amount | integer | Yes | Amount in minor units |
| currency | string | Yes | ISO 4217 (e.g. SAR) |
| items | array | No | Line items |

## Response

### 201 Created
```json
{ "id": "...", "status": "draft", ... }
```

### 400 Bad Request
Validation failure. See [error codes](../errors).

### 401 Unauthorized
Missing or invalid token.

### 429 Too Many Requests
Rate limit exceeded. Retry after the `Retry-After` header.

## Examples

[curl]
[JavaScript]
[Python]
[PHP]

## See also
- [Idempotency](../concepts/idempotency)
- [Webhook events](../webhooks/invoices)
```

**Rules:**

- Tables for parameters. Always.
- All four code samples for every endpoint (curl, JavaScript, Python, PHP) — see `03_api_documentation_philosophy.md`.
- Every error code listed.
- No marketing prose. No "powerful endpoint". Just the facts.

## 9. How to Write an Explanation / Concept Page

An explanation page builds the reader's mental model. It is the document where the writer can be a little more discursive.

**Structure:**

```markdown
# <Concept>

## Context
What problem does this solve? Why does the platform have this concept?

## How it works
Mid-level technical discussion, with diagrams.

## Design decisions
Why we built it this way. What we considered. What we rejected.

## Limitations
Honest constraints. What this concept does not do.

## Related
- Reference for the API surface
- How-to for using it
- Tutorial for first encounter
```

**Rules:**

- Tone is conversational but not chatty.
- ASCII or Mermaid diagrams welcome.
- Reference links abundantly.
- Two thousand to four thousand words; longer than how-tos, shorter than this document.

## 10. How to Write a Runbook

A runbook is read at 02:15 by an on-call engineer who is half-awake. Every word matters; every step must be unambiguous; every decision branch must be explicit.

**Structure:**

```markdown
# Runbook: <symptom>

> Service: <service-name>
> Severity: P1 | P2 | P3
> Owner: <team>
> Last drilled: <date>

## Symptoms
What the on-call sees that triggers this runbook.

## Detection
The alert that fires, the dashboard panel that turns red, the customer report.

## Immediate response (first 5 minutes)
1. Acknowledge the page in Opsgenie.
2. Post in #incidents: "Investigating <symptom>."
3. Run: `kubectl get pods -n production -l app=invoice-worker`.
4. Check: <specific dashboard URL>.

## Diagnosis
Decision tree.

If A, go to section X.
If B, go to section Y.

## Mitigation
Specific commands. No "try restarting" — say which command, in which environment, with which flags.

## Verification
How to confirm the mitigation worked.

## Communication
What to post to customers, when, and in which channel.

## Postmortem
Template link.

## Last incidents using this runbook
- 2026-04-12 (ticket #4521)
- 2026-02-03 (ticket #4117)
```

**Rules:**

- Every command is copy-pasteable.
- No "you might want to" — only "do this".
- Every decision branch is enumerated.
- The runbook is drilled (rehearsed) at least quarterly; if the last-drilled date is older than ninety days, the runbook is treated as untrusted.

## 11. How to Write an API Endpoint Reference

Covered in detail in `03_api_documentation_philosophy.md`. Summary: generated from OpenAPI, augmented with hand-written examples in four languages, organised by resource not by HTTP verb, every endpoint has an "Examples" section, every endpoint links to relevant concepts and how-tos.

## 12. Code, Commands, and Examples

### 12.1 Code blocks

Always tagged with a language: ` ```typescript `, ` ```bash `, ` ```json `. Untagged blocks fail Markdownlint.

### 12.2 Commands

- Use `$` prefix for shell commands the reader runs as a regular user.
- Use `#` prefix for commands that require root or special privilege.
- Use `>` for SQL prompts.

### 12.3 Placeholders

Use `<angle-brackets>` for placeholders: `curl -H "Authorization: Bearer <YOUR_TOKEN>" ...`. The reader knows to substitute.

### 12.4 Outputs

Show expected output where it aids understanding. Truncate with `...` where the full output is irrelevant.

### 12.5 Examples must be runnable

Every code sample in the documentation is tested. The CI pipeline extracts code blocks tagged as runnable, executes them against a staging environment, and fails on output mismatch. This ensures sample code never drifts from working state.

## 13. Screenshots, Diagrams, and Media

### 13.1 Screenshots

- One screenshot per significant UI moment.
- Annotated with arrows / boxes only when the action is ambiguous from the surrounding text.
- Cropped to the relevant region — no full-window screenshots unless the layout matters.
- Light-mode for default; dark-mode variants where the reader's UI is likely dark.
- Saved as PNG, optimised with `oxipng`, named with kebab-case (`create-invoice-step-3.png`).
- Stored in `static/img/<doc-path>/` to mirror the doc's location.

### 13.2 Diagrams

- ASCII diagrams in plain Markdown for simple sequences.
- Mermaid for flow charts, sequence diagrams, ERDs.
- Excalidraw exported as SVG for hand-drawn-feel architecture diagrams.
- D2 or PlantUML for complex system diagrams.
- Always include alt text for accessibility.

### 13.3 Video

- Used sparingly. Long videos are unsearchable and untranslatable.
- When used: under three minutes, captioned in both English and Arabic, hosted on the SalisAuto YouTube or self-hosted via Cloudflare Stream.

## 14. Bilingual Considerations (Arabic / English)

Arabic is a first-class language in SalisAuto. Not an afterthought. Not a marketing checkbox. The majority of our service technicians read primarily in Arabic.

### 14.1 RTL display

The docs site detects locale and switches to RTL layout for Arabic. This affects: text alignment (right-aligned), navigation (mirrored), code blocks (remain LTR — code is always LTR), tables (column order may need adjustment), screenshots (use Arabic-locale screenshots in Arabic pages).

### 14.2 Technical-term register

Arabic technical writing has multiple registers — pure Arabic with neologisms, transliterated English, or mixed. The SalisAuto convention:

- For terms with stable Arabic equivalents (invoice = فاتورة), use Arabic.
- For terms with no stable Arabic equivalent and high developer-audience (API endpoint, webhook), use English inline with Arabic gloss on first use: "نقطة نهاية API (API endpoint)".
- For brand and product names, do not translate (SalisAuto remains SalisAuto in Arabic).
- For ZATCA, SAMA, and other Saudi acronyms — use the Arabic form for non-technical audiences, English for developer-facing.

### 14.3 Formality

Arabic has more formality gradient than English. SalisAuto uses Modern Standard Arabic (MSA / فصحى) — neither colloquial Gulf Arabic nor archaic classical Arabic. Address the reader respectfully but without excessive honorifics.

### 14.4 Plural and dual forms

Arabic has singular, dual, and plural. English translations often elide this. Style: prefer plural forms unless the dual is materially clearer ("the two services" rather than "the services" when referring to exactly two).

### 14.5 What does NOT translate

- Code samples.
- API endpoint paths (`POST /invoices` stays English).
- Error codes and field names.
- HTTP status codes.
- File paths.
- CLI flags.

What DOES translate:

- All prose body content.
- Headings.
- Table column headers (with care — keep "POST /invoices" English even in an Arabic table).
- UI strings shown in screenshots (use Arabic-locale screenshots).

## 15. Inclusive Language and Accessibility

- Replace gendered pronouns where possible ("they" rather than "he/she").
- Replace ableist metaphors ("blocker" rather than "blind spot", "primary/replica" rather than "master/slave").
- Replace violence metaphors where neutral alternatives exist.
- Provide alt text on every image.
- Maintain colour contrast above WCAG AA on the rendered docs site.
- Caption all video.
- Test with a screen reader at least quarterly.

## 16. Use Cases

**Use Case 1 — Engineer drafts a how-to.** A backend engineer ships an idempotency feature. They draft a how-to using the template. CI runs Vale, which flags "you can just retry" (banned: "just"). The engineer revises. The writer reviewer adjusts tone, adds a verification step, approves.

**Use Case 2 — Translator updates Arabic glossary.** The localization lead proposes changing the Arabic for "credit note" based on customer feedback. They open a PR against `glossary.md`. The translation-memory tool re-indexes; the previous translations are flagged for review.

**Use Case 3 — Support content gets standardised.** A support manager realises the KB articles have drifted from the style guide. They run Vale across the KB corpus, generate a baseline, and create a sprint to bring KB articles into compliance.

**Use Case 4 — Marketing wants to use "BNPL" instead of "buy-now-pay-later".** The marketing lead opens a glossary PR. The technical writer reviews. They agree to use "BNPL" after first-use spell-out: "buy-now-pay-later (BNPL)". The Vale rule updates accordingly.

**Use Case 5 — Runbook reviewed quarterly.** Every quarter, the SRE lead reviews the runbook collection. Any runbook not drilled in ninety days is flagged. The team drills, updates, and re-stamps the "last drilled" date.

## 17. Related Topics

- `01_documentation_as_code.md` — Vale enforcement
- `03_api_documentation_philosophy.md` — API reference style
- `06_translation_localization_of_docs.md` — Arabic pipeline
- `theme_06_brand_marketing_assets/` — marketing voice
- `theme_05_customer_lifecycle/` — KB article style

## 18. Sources

- Microsoft Writing Style Guide.
- Google Developer Documentation Style Guide.
- The Chicago Manual of Style.
- Apple Style Guide.
- Mailchimp Voice and Tone Guide.
- "Every Page Is Page One" — Mark Baker.
- "Modern Technical Writing" — Andrew Etter.

## 19. Audiences

- Technical writers (primary)
- Engineers writing documentation
- Product managers writing release notes
- Support content authors
- Marketing technical writers
- Localization leads
- Knowledge engineers
