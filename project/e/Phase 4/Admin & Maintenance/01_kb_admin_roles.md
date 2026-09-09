# KB Admin Roles

| | |
|---|---|
| **Audience** | Documentation lead, head of customer success, support lead, engineering lead, everyone holding a KB role |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_review_and_update_cadence.md`, `../../Phase 3/Permissions/01_access_model_by_role.md`, `../../Phase 3/Platforms/02_publishing_pipeline.md`, `../Feedback System/02_feedback_triage_and_metrics.md` |

## Summary

The knowledge base needs a small number of clearly separated roles so that articles have owners, reviews happen, and nobody publishes to a tier they are not entitled to. These KB roles are distinct from the product's 24 professional roles: a KB "category owner" is a job in the documentation programme, not a permission in the garage management system. Roles are assigned to positions, recorded in the node registry and in `CODEOWNERS`, and reviewed quarterly.

## Roles

| KB role | Held by (position) | Responsibility | Repository permission |
|---|---|---|---|
| Programme owner | Documentation lead | Taxonomy, templates, cadence, metrics, budget; final say on classification disputes below the compliance officer | Admin |
| Category owner | Product manager or lead for each of the eight categories (Onboarding, Workshop, Inventory, Finance, HR, Analytics, Platform, Security) | Accuracy of their directory; approves pull requests; keeps the node registry for their branch; owns the backlog for their category | Maintainer on their directory |
| Editor | Senior technical writer or senior support agent | Style, structure, bilingual pairing; edits any article; runs the monthly top-20 review | Write |
| Contributor | Any writer, support agent, customer success manager, engineer | Drafts and updates articles via pull request | Write to branches |
| Engineering reviewer | Engineer nominated per domain (endpoints catalog domains) | Verifies product behaviour, API statements, environment variable names | Review |
| Compliance reviewer | Compliance officer | Approves `reg:`-tagged content, class widening, governance documents | Review, required for `reg:` |
| Translator | Native Arabic writer | Arabic pairs; reviews Arabic captures; owns Arabic glossary | Write to `content/ar/` |
| Platform admin | Engineer owning the pipeline | CI, builds, deploys, rollback, search index, analytics | Admin on CI and hosting |
| Feedback triager | Support lead or delegate | Weekly triage of helpfulness votes, comments, zero-result searches, and ticket-derived article requests | Issue tracker |
| Learning owner | Instructional designer | Course catalogue, learning paths, assessments | Write to learning content |

One person may hold more than one role; the same person may not be both contributor and sole reviewer on the same change.

## Responsibilities by activity (RACI)

R = responsible, A = accountable, C = consulted, I = informed.

| Activity | Programme owner | Category owner | Editor | Contributor | Eng reviewer | Compliance | Translator | Platform admin |
|---|---|---|---|---|---|---|---|---|
| Add a category or subarea | A | R | C | I | I | I | I | I |
| Add a topic node | I | A | C | R | I | I | I | I |
| Draft an article | I | A | C | R | C | I | I | I |
| Approve an article for publish | I | A | R | I | C | C when `reg:` | I | I |
| Translate to Arabic | I | I | C | I | I | I | R/A | I |
| Widen confidentiality class | A | R | C | I | C | A (veto) | I | I |
| Deploy or roll back | I | I | I | I | I | I | I | R/A |
| Monthly top-20 review | A | C | R | C | I | I | C | I |
| Quarterly freshness audit | A | R | C | I | I | C | C | I |
| Feedback triage | I | C | C | I | I | I | I | I (triager is R/A) |
| Metrics report | A | C | R | I | I | I | I | C |
| Deprecate an article | I | A | R | I | C | I | I | I |

## Permissions map to the pipeline

| KB role | Can merge to `main` | Can change vocab or templates | Can deploy | Can grant `restricted` access |
|---|---|---|---|---|
| Programme owner | Yes | Yes | No | Yes (with content owner) |
| Category owner | Their directory | No | No | No |
| Editor | With owner approval | Proposals only | No | No |
| Contributor | No | No | No | No |
| Reviewers | No | No | No | No |
| Translator | `content/ar/` with editor approval | Arabic glossary | No | No |
| Platform admin | Infrastructure only | No | Yes | No |

## Onboarding a new KB role holder

1. Read the Phase 2 templates and the metadata scheme.
2. Read the confidentiality classes and sign the acknowledgement `[to confirm]` form.
3. Shadow one review cycle.
4. First contribution reviewed by the editor and the category owner.
5. Added to `CODEOWNERS` and the node registry.

Support agents follow the plan 81 rhythm in parallel: week 1 KB tour and macro memorisation; month 1 internal support certification.

## Capacity planning

| Stage | Minimum staffing |
|---|---|
| Launch (Phase 4 start) | Programme owner (part time), one editor, translator (part time), platform admin (part time), eight category owners (existing product roles) |
| Steady state | Add a second writer when the backlog exceeds 60 open items for two consecutive months or when the theme 15 return-on-documentation model justifies it |
| Learning centre | Instructional designer at 2 modules per week pre-launch and 1 module per week sustaining (plan 34) |

## Open items

- `[to confirm]` Names of the eight category owners.
- `[to confirm]` Acknowledgement form for confidentiality rules.
- `[to confirm]` Whether the feedback triager sits in support or customer success.
