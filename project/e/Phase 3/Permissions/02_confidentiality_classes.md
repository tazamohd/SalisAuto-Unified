# Confidentiality Classes

| | |
|---|---|
| **Audience** | Writers, reviewers, security and compliance officer, documentation lead |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_access_model_by_role.md`, `../Platforms/02_publishing_pipeline.md`, `../../Phase 2/Structure/02_metadata_and_tagging_scheme.md`, `../../Phase 4/Admin & Maintenance/02_review_and_update_cadence.md` |

## Summary

Every document in the archive and every article in the KB carries one of five confidentiality classes. The class decides which build it enters, who can read it, and what review it needs before it moves. The scheme extends the three-tier model (public, partner, internal) in the theme 15 governance deep dive with a `tenant` class for content that is only meaningful to signed-in garage users and a `restricted` class for material that even most internal staff should not see. When uncertain, the class is internal: moving content from internal to public is hard to reverse once indexed; moving the other way is easy.

## The five classes

| Class | Who may read | Where it is published | Examples |
|---|---|---|---|
| `public` | Anyone | Public help centre, search engines, marketing site | Product overview, tutorials, general how-to, public API reference, error-code catalogue, public release notes, status page, privacy policy and terms, sanitised post-mortems |
| `partner` | Authenticated partners (resellers, integration, BNPL, insurance) | Partner space | Partner integration guides, sandbox documentation, partner-specific endpoints, partner SLA references, test credentials handling |
| `tenant` | Signed-in garage users, filtered by role and plan | In-app help centre | Role-specific how-to, screens that need an integration key, subscription and billing articles, technician mobile guides, compliance dashboards |
| `internal` | SALIS AUTO employees and contractors | Internal wiki or internal docs site | Architecture decision records, runbooks, full post-mortems, on-call schedules, internal API reference, security playbooks, internal training, detailed roadmap, support macros |
| `restricted` | Named individuals granted by the owner | Access-controlled store | Vendor contracts and configurations, customer-specific notes, board memos and financials, HR and compensation, incident histories with attribution, compliance evidence, anything containing personal data under PDPL |

## Classification table by content type

| Content type | Class | Reason |
|---|---|---|
| Marketing pages, product overview | public | Promotional |
| Tutorials, general how-to | public | Acquisition and self-serve support |
| Role-specific how-to that assumes a signed-in session | tenant | Only useful with access |
| FAQ (general) | public | Deflection |
| FAQ (plans, billing, integration keys) | tenant | Assumes a subscription |
| Public API and webhook reference, error codes, SDK docs | public | Integration |
| Internal API reference | internal | Not for partners |
| Release notes (customer summary) | public | Customer communication |
| Release notes (internal) | internal | Support and operations impact |
| Runbooks | internal | Operational detail |
| Post-mortems (full) | internal | Attribution |
| Post-mortems (sanitised) | public | Trust signal |
| Architecture overview (sanitised) | public | Marketing and diligence |
| Architecture decision records, detailed topology | internal | Reveals design |
| RBAC matrix and approval ceilings | tenant | Garage administrators configure roles |
| Data seeding guide, demo account lists | restricted | Contains credentials references |
| Roadmap (high level) | public or partner | Marketing |
| Roadmap (detailed) | internal | Strategic |
| Compliance evidence (ZATCA, PDPL, NCA-ECC audits) | restricted | Auditor access via a document room |
| Customer case studies (named) | public only with written customer consent; otherwise restricted | Contractual |
| Training tracks (customer academy) | tenant | Free for paying customers per plan 34 |
| Training (internal support certification) | internal | Operational |
| Governance set (accountability, human-rights impact, fairness, transparency, SDAIA alignment) | public after legal review; internal until then | Trust and regulatory |
| Chat exports, logs, installer records | restricted or dropped | Secrets and personal data |

New content types are added to this table by a pull request approved by the compliance officer.

## Rules

1. Class is set in front matter (`confidentiality:`) and cannot be blank.
2. Class is inherited downward: an image or attachment used by an internal article is internal even if it looks harmless.
3. A file never holds two classes; split it.
4. Personal data (customer names, plates, VINs, phone numbers, employee records) makes a document `restricted` regardless of subject, in line with PDPL.
5. Credentials, connection strings, seeded passwords, and API keys are never stored in any class; documents reference environment variable names only (`DATABASE_URL`, `SESSION_SECRET`, `ZATCA_CSID`).
6. The public build must contain zero `tenant`, `internal`, or `restricted` files; the pipeline fails the build otherwise.
7. `restricted` content is not indexed by any search or AI assistant.

## Sanitisation protocol (moving a document to a wider class)

Adapted from the theme 15 protocol for post-mortems and architecture overviews.

1. Decide whether to publish at all. For incidents: customer-impacting downtime over fifteen minutes, any data exposure, a regulatory notification, or significant customer communication.
2. Draft the wider-class version as a new file; never edit the original in place.
3. Strip: individual names (use roles), internal system and host names, vendor names not already public, sub-minute timeline detail, internal channel names, ticket numbers, dashboard URLs, environment values.
4. Keep: the customer-experienced timeline and impact, root cause at an explanatory level, remediation, promised follow-ups.
5. Add: acknowledgement of impact, the controls being added, a contact.
6. Review: security, customer success, engineering, and legal each approve; disagreements go to the CTO.
7. Publish, notify affected customers, and cross-link both versions in front matter (`supersedes:` is not used; use `related:`).

## Periodic audit

| Cadence | Check | Owner |
|---|---|---|
| Every publish | Pipeline confirms class matches build target | Pipeline |
| Monthly | Sample 20 tenant and 20 public articles for misclassification | Documentation lead |
| Quarterly | Review every `restricted` grant; remove stale grants | Content owners |
| Annually | Re-validate the classification table against new content types and regulation (ZATCA phases, PDPL guidance, NCA-ECC updates) | Compliance officer |

## Failure modes to watch

| Failure | Sign | Fix |
|---|---|---|
| Public how-to references an internal host or a demo password | Secret scan hit | Replace with variable name; re-publish |
| Tenant article copied into a public bundle | Bundle manifest lists a tenant ID | Bundle packaging checks class (Phase 4 Export) |
| Screenshot with real customer data | Reviewer spots a real plate or name | Re-capture from demo garage |
| Internal roadmap detail in a release note | Product manager review | Use the customer-facing template only |

## Open items

- `[to confirm]` Whether the governance document set moves to public after legal review, and when.
- `[to confirm]` Partner space and its authentication.
- `[to confirm]` Document room tool for `restricted` compliance evidence.
