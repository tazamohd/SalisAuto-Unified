# KB Information Architecture

| | |
|---|---|
| **Audience** | Information architects, writers, support lead, platform configurator |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_metadata_and_tagging_scheme.md`, `../Templates/01_article_template.md`, `../../Phase 1/Archive Setup/02_folder_taxonomy_and_naming.md`, `../../Phase 4/Best Practices/02_search_and_findability.md` |

## Summary

The knowledge base serves bilingual (Arabic and English) readers across 24 professional roles, several portals, and external audiences. This document fixes the browsing structure: a shallow hierarchy of eight top-level categories, each with subareas and leaf topics, plus a flat tag layer for cross-cutting facets. It draws on the theme 15 taxonomy deep dive and on the `DOCWRITR` user manual, whose 16 chapters already mirror the application's sidebar menu groups. The target is that a reader finds the right article in under 60 seconds with an 85% success rate, independent of language, role, or entry surface.

## Design principles

1. Mutually exclusive top-level categories; collectively exhaustive coverage.
2. Shallow tree: category, subarea, topic. Never deeper than three levels.
3. Articles attach only to leaf topics, never to a category or subarea, to avoid orphan articles.
4. Stable node IDs (`kb.invoicing.zatca.phase2`) decoupled from titles so titles can be reworded without breaking links.
5. Role-language symmetry: every Arabic node has an English counterpart with the same ID.
6. Structure answers "where does this live"; tags answer "who, when, which surface, which state".
7. No acronyms in titles unless universally recognised in the Saudi market (ZATCA, VAT, SAR, GOSI).

## Top-level categories

| ID | Category | Primary personas | Manual chapters covered | Owner |
|---|---|---|---|---|
| `kb.start` | Getting Started | All new users | 00 Getting Started | Onboarding |
| `kb.ops` | Operations, Vehicles and Customers | Service advisor, technician, receptionist | 01 Operations, 02 Customers and Vehicles, 15 Technician Portal | Workshop PM |
| `kb.parts` | Parts and Inventory | Parts manager, inventory controller, purchase agent, supplier | 03 Inventory and Purchasing | Inventory PM |
| `kb.finance` | Invoicing, ZATCA and Accounting | Accountant, finance manager, owner | 04 Finance and Invoicing, 05 Accounting | Finance PM |
| `kb.people` | Team, HR and Payroll | HR manager, branch manager | 06 Team and HR | HR |
| `kb.growth` | Reports, Analytics and Marketing | Owner, manager, marketing manager, data analyst | 07 Analytics and BI, 08 Marketing and Growth | Analytics PM |
| `kb.platform` | Integrations, AI and Advanced | Developer, IT, AI automation specialist | 10 AI and Automation, 11 Advanced Tech, endpoints catalog | Platform |
| `kb.admin` | Admin, Security and Compliance | Admin, platform admin, compliance officer | 09 Compliance and Safety, 12 System and Settings, 13 Platform Administration | Security |

Customer Portal (chapter 14) content is published in `kb.start` and `kb.ops` with `persona:end-customer` rather than as its own category, because end customers reach it through the portal help surface, not the category tree.

Theme 15 proposed eight categories with an article estimate of about 1,030 articles at maturity (Getting Started 60, Vehicles and Maintenance 240, Parts and Inventory 180, Invoicing and ZATCA 200, Customer Management 90, Reports and Analytics 70, Integrations and API 110, Admin and Security 80). The mapping above merges Customer Management into Operations and adds People; estimates are re-baselined in Phase 4.

## Subareas and topics

Limits: at most 12 subareas per category and 20 topics per subarea. Example for `kb.finance`:

```
kb.finance
├── invoicing
│   ├── create-invoice-from-job-card
│   ├── send-invoice
│   ├── record-payment
│   ├── gate-pass-on-paid-invoice
│   └── invoice-status-workflow
├── zatca
│   ├── configure-credentials        (env: ZATCA_CSID, ZATCA_API_URL)
│   ├── submit-invoice-phase2
│   ├── validation-errors
│   └── five-year-archival
├── vat
│   ├── vat-summary
│   └── vat-15-percent-rules
└── accounting
    ├── income-statement
    ├── balance-sheet
    ├── ar-aging
    ├── journal-entry
    └── zakat-preparation
```

Each node carries a one-sentence definition that distinguishes it from siblings; authors read the definition before classifying an article.

## Article types

The KB uses the four Diátaxis modes plus two operational types inherited from plan 25.

| Type | Purpose | Template |
|---|---|---|
| Tutorial | Learning-oriented, end to end, for new users | `../Templates/01_article_template.md` (tutorial variant) |
| How-to | Task-oriented, numbered steps, one outcome | `../Templates/02_how_to_and_runbook_templates.md` |
| Reference | Facts: fields, roles, limits, endpoints | `../Templates/01_article_template.md` (reference variant) |
| Explanation | Concept pages: why ZATCA Phase 2 works as it does | `../Templates/01_article_template.md` (concept variant) |
| FAQ and troubleshooting | Symptom, cause, fix | `../Templates/03_faq_and_release_note_templates.md` |
| Runbook and release note | Internal operations; customer-facing change summaries | `../Templates/02_...` and `03_...` |

## Entry surfaces

| Surface | How it reaches the tree |
|---|---|
| In-app help (`/knowledge-base` route and contextual help) | Deep link by node ID and `surface:` tag |
| Web help centre | Category browse plus search |
| Support agent macros | Link by node ID |
| AI assistant and chatbot (RAG) | Indexed by node ID, tags, and language |
| Learning centre | Lessons link to how-to and reference nodes |

## URL and slug rules

- Pattern: `/{lang}/{category}/{subarea}/{topic}` with lowercase kebab-case slugs, for example `/en/finance/zatca/submit-invoice-phase2` and `/ar/finance/zatca/submit-invoice-phase2`.
- The slug is derived from the node ID, not the title; retitling never changes the URL.
- Redirects are mandatory when a node is merged or deprecated; a node is never deleted without a redirect.
- Maximum 30 characters per slug segment.

## Mapping from existing sources

| Source | Lands in |
|---|---|
| `DOCWRITR/knowledge-base/how-to-front-office.md` (32 articles) | `kb.start`, `kb.ops`, `kb.finance` how-to leaves |
| `DOCWRITR/knowledge-base/how-to-back-office.md` (34 articles) | `kb.parts`, `kb.finance`, `kb.people`, `kb.growth`, `kb.admin`, `kb.ops` (technician mobile) |
| `DOCWRITR/knowledge-base/faq-troubleshooting.md` | FAQ nodes in each category, troubleshooting table split by product area |
| `DOCWRITR/knowledge-base/salisauto-secrets.md` (45 tips) | Explanation and how-to leaves tagged `journey:power-user` |
| `DOCWRITR/manual` chapters | Reference and tutorial leaves per the table above |
| `DOCWRITR/endpoints` (9 domain docs) | `kb.platform.api` reference leaves; public subset only |
| Old archive `08_User_Guides` role folders | Role landing pages (see `02_metadata_and_tagging_scheme.md`, `persona:` namespace) |

## Governance

- Adding a category requires documentation-lead approval; adding a subarea requires the category owner; adding a topic is a writer's decision recorded in the node registry.
- The node registry is a single Markdown table `[to confirm]` location, listing ID, `title_en`, `title_ar`, definition, owner, state.
- Quarterly taxonomy review alongside the Phase 4 cadence.

## Open items

- `[to confirm]` Location and format of the node registry.
- `[to confirm]` The names of the 18 workflow-based navigation groups, to check the category mapping against the live sidebar.
- `[to confirm]` Whether Customer Portal content gets its own category once end-customer article volume justifies it.
