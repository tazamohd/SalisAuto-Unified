# FAQ and Release Note Templates

| | |
|---|---|
| **Audience** | Writers, support agents, product managers, release managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_article_template.md`, `02_how_to_and_runbook_templates.md`, `../../Phase 4/Feedback System/02_feedback_triage_and_metrics.md`, `../../Phase 4/Help Center/02_article_backlog_top_50.md` |

## Summary

FAQ entries and troubleshooting rows are the fastest articles to write and the most read, because they map directly onto support tickets. Release notes are product: they tell customers what changed and tell support what to expect. This document gives a template for each, keeps the symptom, cause, fix shape already used in the `DOCWRITR` FAQ, and separates the customer-facing release note from the internal one as theme 15 recommends.

## FAQ entry template

FAQ entries are grouped in one file per subarea, not one file per question, so that readers can scan.

```markdown
---
id: kb.<category>.<subarea>.faq
title_en: <Subarea> — frequently asked questions
title_ar: <Arabic title>
type: faq
summary: Answers to the most common questions about <subarea>.
owner: <role-slug>
status: draft
version: 0.1.0
created: YYYY-MM-DD
last_reviewed: YYYY-MM-DD
next_review: YYYY-MM-DD
confidentiality: <public | tenant>
roles: [all]
sources:
  - DOCWRITR/knowledge-base/faq-troubleshooting.md
tags:
  - persona:<value>
  - surface:<value>
  - reg:<value or none>
  - state:draft
  - lang:en
  - area:<support product-area tag>
---

# <Subarea> — frequently asked questions

### <Question exactly as a customer would ask it?>
<Answer in one to four sentences. Link to the how-to node for steps.>

### <Next question?>
<Answer.>
```

### FAQ rules

1. Questions are written in the customer's words, taken from ticket subjects where possible.
2. Answers state the fact first, then the condition ("Yes. Only while the invoice is in Draft.").
3. Never more than 15 questions per file; split by subarea beyond that.
4. Every answer that involves steps links to the how-to rather than repeating them.
5. Tag `area:` with the plan 81 product-area vocabulary (`auth`, `job_card`, `parts`, `invoicing_zatca`, `customer_portal`, `payments`, `reporting`, `mobile_pwa`, `api`, `billing`, `branding`) so that ticket analytics and FAQ coverage can be compared.

Seed FAQ groups from `DOCWRITR`: account and access; plans and billing; language and RTL; customers and vehicles; appointments and job cards; invoicing, VAT and ZATCA; payments; notifications; mobile and technician; data (backup, import, export); integrations (SMS, WhatsApp, email, AI).

## Troubleshooting table template

```markdown
## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| **<What the user sees>** | <Cause> | <Fix, or link to how-to or runbook> |
```

Rules: symptom in bold and in the user's words; one cause per row (add a second row for a second cause); fix names the role who can act when the reader cannot. Example rows adapted from the seed: a missing menu item is caused by role or plan and fixed by asking the admin to check the role or upgrade the plan; a ZATCA submission that returns a development result is caused by live credentials not being configured and fixed by an admin setting `ZATCA_CSID` and `ZATCA_API_URL`; an SMS that does not send is caused by the gateway not being configured.

## Customer-facing release note template

```markdown
---
id: rn.<YYYY>.<MM>.<version>
title_en: Release <version> — <headline>
title_ar: <Arabic title>
type: release-note
summary: <One sentence on the most important change.>
owner: product-manager
status: published
version: 1.0.0
created: YYYY-MM-DD
last_reviewed: YYYY-MM-DD
next_review: YYYY-MM-DD
confidentiality: public
roles: [all]
sources:
  - <internal changelog reference>
tags:
  - persona:owner
  - surface:dashboard
  - reg:<value or none>
  - state:published
  - lang:en
---

# Release <version> — <headline>

**Released:** YYYY-MM-DD (Hijri date alongside where the audience expects it)

## New
- **<Feature>** — what it does for you and where to find it (menu path). Plan: <tier>.

## Improved
- **<Area>** — what changed.

## Fixed
- <Symptom users reported> is resolved.

## Compliance
- <ZATCA, VAT, PDPL, or other regulatory change, if any.>

## Action needed
- <Only if an admin must do something, for example re-enter an integration setting.>

## Learn more
- Links to updated how-to articles.
```

### Customer-facing rules

1. Written for the garage owner, not the engineer: outcomes, not implementation.
2. Group by New, Improved, Fixed, Compliance, Action needed; omit empty groups.
3. Every "New" item links to a how-to or reference article published in the same release.
4. Bilingual: Arabic and English published together; Arabic is the primary locale.
5. Nothing about internal systems, vendors, or incident attribution.

## Internal release note template

```markdown
# Internal release <version> — YYYY-MM-DD

## Scope
<Modules and portals touched; migration required yes or no.>

## Changes by area
| Area | Change | Ticket | Owner |

## Support impact
- Expected questions and the macro or KB article to use.
- Known issues and workarounds.

## Operations
- Deploy steps or runbook reference; rollback plan; monitoring to watch.

## Environment and configuration
- New or changed environment variables by NAME only.
```

Internal notes are `confidentiality: internal` and are the source from which the customer-facing note is written, never the reverse. Versioning follows the engineering convention `[to confirm]` (theme 15 shows a semantic `major.minor.patch` changelog with dated headings).

## Checklist for FAQ and release notes

- [ ] FAQ questions match real ticket language; `area:` tag set.
- [ ] Troubleshooting rows have exactly one cause each.
- [ ] Customer-facing release note contains no internal system names.
- [ ] Every new feature in a release note links to an article.
- [ ] Arabic version published at the same time.

## Open items

- `[to confirm]` Versioning convention used by engineering for release numbers.
- `[to confirm]` Whether release notes are published in-app, on the web help centre, by email, or all three (theme 15 lists all as distribution channels).
