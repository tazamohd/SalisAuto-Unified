# Documentation Best Practices

| | |
|---|---|
| **Audience** | Technical writers, engineers and product managers writing docs, support content authors, localization leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_workshop_knowledge_capture.md](02_workshop_knowledge_capture.md) · [../Admin & Maintenance/01_kb_administration_guide.md](../Admin%20%26%20Maintenance/01_kb_administration_guide.md) · [../Help Center/Articles/README.md](../Help%20Center/Articles/README.md) |

## Summary

SALIS AUTO documents a platform with 156+ modules, 235 UI pages, 1,000+ API endpoints, 24 roles, and 7 UI languages. Without shared rules every author makes the same micro-decisions differently. This document sets the practices: docs are treated as code, content is organised by the four Diátaxis modes, voice and terminology are fixed, and Arabic and English are produced as equals. It is the short form of the documentation style guide and the docs-as-code discipline.

## 1. Documentation as code

| Practice | Rule |
|---|---|
| Source of truth | Markdown in the repository, versioned in git, changed through pull requests |
| Review | Every docs change gets a reviewer; customer-facing steps are checked against the live screen |
| Linting | Prose linter (Vale) and Markdown linter run in CI; broken links fail the build |
| Publishing | Static site build from the same source; no hand-edited copies on the public site |
| Release notes | Every user-visible change ships with a changelog entry in the same pull request |
| Ownership | Every file has an owner in front matter; orphaned files are removed at the quarterly cull |

Writing docs where the code lives keeps the manual honest: when a route or button label changes, the docs diff sits next to the code diff.

## 2. Four modes, four shapes (Diátaxis)

| Mode | Reader wants to | Shape | SALIS AUTO example |
|---|---|---|---|
| Tutorial | Learn by doing | Lesson with objective, steps, hands-on exercise, knowledge check | Training tracks 01 to 05 |
| How-to | Get a task done | "How to X", one line on when, numbered steps, tip, see-also | Front-office and back-office how-to articles |
| Reference | Look something up | Tables, exact labels, routes, endpoints | Endpoint catalogue, module reference |
| Explanation | Understand why | Prose with context and trade-offs | ZATCA Phase 2 concept page, tenancy model |

Do not mix modes in one page. A how-to that explains the history of ZATCA loses the reader; a concept page full of click steps goes stale.

## 3. Voice, tone, and sentence rules

- **Voice:** direct, second person, respectful. "Select **Create Job Card**." not "The user should click on the button."
- **Tone by mode:** instructional in tutorials, terse in reference, conversational in explanation.
- **Sentence length:** median 15 to 20 words, ceiling 35.
- **Active voice** by default. Passive only when the actor is unknown or irrelevant.
- **Numbers:** digits for anything countable (3 tabs, 15% VAT); spell out at the start of a sentence.
- **Dates:** ISO `2026-09-05` in reference material; Hijri alongside Gregorian where the product shows both.
- **UI labels:** bold, exactly as on screen (**Mark as Fully Received**). Routes in code style (`/purchase-orders`).
- **Avoid:** "simply", "just", "easy", "as per our records", marketing adjectives inside instructions.

## 4. Terminology and glossary discipline

One official glossary, bilingual, owned by Product. Rules:

1. One term per concept: "job card" (not work order, ticket, or repair order) inside product docs.
2. Regulatory names stay as the regulator writes them: ZATCA, Fatoorah, GOSI, Nitaqat, PDPL, NCA-ECC, Mada, STC Pay.
3. Role names use the product's six operational roles when writing for end users: PLATFORM_ADMIN, ADMIN, MANAGER, ADVISOR, TECHNICIAN, ACCOUNTANT. The wider catalogue of 24 professional roles belongs in reference material.
4. Plan names: the manual currently shows STARTER / PRO / ENTERPRISE while commercial documents use Basic / Standard / Premium plus Enterprise. State which set you are using and link to the pricing sheet.
5. Glossary changes are proposed by pull request with a one-line rationale.

## 5. Bilingual production (Arabic and English)

- Arabic is the primary customer-facing language; English is the engineering language. Both are first-class, neither is a translation afterthought.
- Every article carries the same stable ID in both languages so deep links and in-product help never break when a title is reworded.
- Write English with translation in mind: short sentences, no idioms, consistent labels.
- Screenshots exist in both directions; RTL mirrors layout and flips directional icons.
- Saudi business register in Arabic: warm, formal, specific next step, time-bound commitments.

## 6. Screenshots and media

- Use placeholders `[Screenshot: <screen> — <what to notice>]` in drafts; replace with real captures before publishing.
- Capture from a demo garage, never from a live tenant. Blur nothing; use fictional data instead.
- Annotate with numbered callouts that match the step numbers.
- Short video (2 to 6 minutes) for tutorials; captions in both languages.

## 7. Quality checklist before publishing

- [ ] Correct Diátaxis mode and template
- [ ] Every step verified on the current build
- [ ] Labels and routes exact
- [ ] No environment values, keys, or credentials (variable names only, for example `ZATCA_CSID`)
- [ ] No unverified product numbers; anything not in a source is marked `[to confirm]`
- [ ] Owner, status, last-reviewed date set
- [ ] Arabic counterpart scheduled or delivered
- [ ] Links resolve; see-also points to the manual chapter

## 8. Measuring documentation

| Metric | Why |
|---|---|
| "Was this helpful?" ratio per article | Finds weak articles |
| Search terms with zero results | Finds missing articles |
| Ticket deflection rate | Business value; target > 30% by Year 2 |
| Time since last review, top-20 articles | Freshness |
| Percentage of pages with an owner | Governance |

## Open items

- Confirm the documentation site generator and linter configuration in the engineering repository.
- Confirm whether the 24-role catalogue or the six operational roles is the canonical set for public docs.
- Glossary location and owner `[to confirm]`.
