# Article Template (base, tutorial, reference, explanation)

| | |
|---|---|
| **Audience** | Writers, reviewers, support agents contributing articles |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_how_to_and_runbook_templates.md`, `03_faq_and_release_note_templates.md`, `../Structure/02_metadata_and_tagging_scheme.md`, `../../Phase 4/Best Practices/01_writing_best_practices.md` |

## Summary

This is the base template for every knowledge base article and the three variants that share it: tutorial (learning-oriented, end to end), reference (facts and fields), and explanation (concepts and design decisions). The section order follows the theme 15 style guide and the Diátaxis modes. How-to, runbook, FAQ, and release-note types have their own templates in the sibling files because their bodies differ.

## Base template

```markdown
---
id: kb.<category>.<subarea>.<topic>
title_en: <Verb-first or noun title, no acronyms except ZATCA, VAT, SAR, GOSI>
title_ar: <Arabic title>
type: <tutorial | reference | explanation>
summary: <One sentence shown in search results.>
owner: <role-slug>
status: draft
version: 0.1.0
created: YYYY-MM-DD
last_reviewed: YYYY-MM-DD
next_review: YYYY-MM-DD
confidentiality: <public | partner | tenant | internal | restricted>
roles: [<role-slugs or all>]
plan_min: <basic | standard | premium | enterprise>
sources:
  - <path>
tags:
  - persona:<value>
  - surface:<value>
  - reg:<value or none>
  - state:draft
  - lang:<en | ar>
---

# <Title>

<One or two sentences: what this page is and who it is for. No "welcome" text.>

## Before you begin
- Role and plan needed (for example: Accountant or Finance Manager; any plan).
- Settings or integrations that must exist (name the environment variable, never the value).

## <Body sections per variant>

## Related
- <Link to sibling how-to or reference by node ID>
- <Manual chapter>

## Open items
<"None" or a short list of facts still to confirm.>
```

## Tutorial variant

Tutorials teach by doing. A reader who completes one has built something real in a sandbox garage.

| Section | Content |
|---|---|
| `## What you will learn` | Three to five bullet outcomes |
| `## Before you begin` | Role, plan, sandbox garage, sample data |
| `## Step 1 — <imperative title>` to `## Step N` | One screen or action per step; one screenshot per significant moment; expected result stated after each step |
| `## Check your work` | What the reader should now see (an invoice in Draft, a job card assigned) |
| `## What is next` | Links to the next tutorial and to the how-to articles used |

Rules: maximum eight steps; each step under 120 words; no branching ("if you are on Premium" belongs in a how-to). Example seed: a tutorial that walks from adding a customer, through a VIN-decoded vehicle, an estimate, a job card, an invoice, to a recorded payment and gate pass, drawn from the front-office how-to series.

## Reference variant

Reference pages state facts and are scanned, not read.

| Section | Content |
|---|---|
| `## Overview` | Two sentences on what the thing is |
| `## Fields` or `## Values` | Table: name, type, required, description, example |
| `## Roles and permissions` | Which of the 24 roles can view, create, edit, delete, approve; cite the RBAC matrix |
| `## Limits and defaults` | Approval ceilings, status workflows, retention (for example the invoice workflow Draft to Sent or Cancelled; Sent to Paid, Overdue, or Cancelled) |
| `## Related` | How-to articles that use this reference |

Rules: tables over prose; every value traceable to a source in `sources:`; environment variables by name only. Example seed: the invoice status workflow, the approval ceilings by role (Branch Manager SAR 50,000; Service Advisor SAR 5,000; Storekeeper SAR 10,000; Accountant SAR 25,000; HR Manager SAR 15,000; Procurement Agent SAR 20,000 per the live RBAC matrix), the 7 UI languages.

## Explanation variant

Explanation pages answer "why" and "how it works" so that readers can make good decisions.

| Section | Content |
|---|---|
| `## Context` | The problem or regulation the feature responds to |
| `## How it works` | Narrative with one diagram at most |
| `## Design decisions` | Why it is built this way; trade-offs |
| `## Limitations` | What it does not do; what needs an integration key |
| `## Related` | How-to and reference pages |

Rules: no steps; no field tables; keep under 200 lines; link out for detail. Example seed: why ZATCA Phase 2 clearance changes the invoice lifecycle; why tenant data is isolated by `garageId` at storage, API, session, and database layers; how the loyalty tiers (Bronze, Silver, Gold) affect pricing.

## Writing rules shared by all variants

1. Title is specific: "Record a cash payment against an invoice", not "Payments".
2. First paragraph states the outcome; no history, no marketing.
3. Second person, present tense, active voice.
4. One idea per paragraph; paragraphs under 80 words.
5. UI labels in bold exactly as displayed; menu paths as `Finance > Invoices`.
6. Bilingual: write English first; Arabic translation is a separate file with the same `id`; Arabic is the primary RTL locale in the product and must be reviewed by a native speaker.
7. Where a feature shows sample data or needs an integration key, say so plainly (the manual and KB seed already follow this rule).
8. Never include credentials, connection strings, or demo passwords.

## Reviewer checklist

- [ ] Front matter complete; five mandatory namespaces present.
- [ ] Type matches the body (a tutorial has steps; a reference has tables).
- [ ] Every fact traceable to `sources:`.
- [ ] Screenshots meet `../Visuals/01_visual_standards_for_kb.md`.
- [ ] Roles and plan stated in "Before you begin".
- [ ] No secrets; no personal data.
- [ ] Under 350 lines (hard maximum 480).
- [ ] Arabic pair exists or is scheduled before `state:published`.

## Open items

- `[to confirm]` Whether tutorials are limited to public confidentiality or may exist at tenant class.
- `[to confirm]` Sandbox garage availability for tutorial verification (plan 34 proposes a tenant-isolated practice environment with daily refresh).
