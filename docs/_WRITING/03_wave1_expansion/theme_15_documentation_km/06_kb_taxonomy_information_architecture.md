# Knowledge Base Taxonomy and Information Architecture

## Executive Summary

A knowledge base is only as valuable as its findability. For SalisAuto / SLIS-GMS, supporting bilingual (Arabic / English) audiences across mechanics, accountants, parts buyers, fleet managers, and regulators requires a deliberate information architecture. This document defines the canonical topic taxonomy, tagging conventions, URL structure, search optimization, governance rules, and metrics that govern the KB. It standardizes how content is created, classified, surfaced, deprecated, and audited so that users find the right article in under 60 seconds with a stated success rate of 85% — independent of language, role, or entry surface (in-product help, web, chatbot, or support agent macros).

## Table of Contents

1. Taxonomy Foundations and Naming
2. Topic Hierarchy and Categories
3. Tagging Model and Facets
4. URL, Slug, and Localization Architecture
5. Search Optimization and Ranking Signals
6. Governance, Ownership, and Lifecycle
7. Metrics, Dashboards, and Continuous Improvement
8. Migration, Tooling, and Rollout Plan

---

## 1. Taxonomy Foundations and Naming

The taxonomy follows three principles: **mutually exclusive top-level categories**, **collectively exhaustive coverage**, and **role-language symmetry** (every Arabic node has an English counterpart with the same node ID). We adopted a hybrid taxonomy that combines a shallow hierarchical tree (max 3 levels deep) with a flat tag layer for cross-cutting concerns such as persona, product surface, and regulatory anchor.

Node naming uses a stable internal ID (`kb.invoicing.zatca.phase2`) decoupled from the human-readable title. This allows the title to be re-worded for SEO or clarity without breaking inbound links, deep links from the product, or saved searches. We forbid acronyms in titles unless they are universally recognized in Saudi market context (ZATCA, VAT, SAR). Every node carries a one-sentence **definition** that disambiguates it from sibling nodes — this definition is what authors read before classifying a new article.

The naming convention for nodes is `area.subarea.specific`, lowercased, dot-delimited, with a maximum of 30 characters per segment. Bilingual nodes share IDs but carry separate `title_en` and `title_ar` fields.

## 2. Topic Hierarchy and Categories

The top-level structure has eight branches selected from a content audit of 1,200 historical tickets and 380 KB articles. Each branch maps to a primary persona and a coherent product surface.

| Top-Level Category | Primary Persona | Articles (est) | Owner Team |
|---|---|---|---|
| Getting Started | All new users | 60 | Onboarding |
| Vehicles and Maintenance | Mechanic, Fleet Mgr | 240 | Workshop PM |
| Parts and Inventory | Parts Buyer, Storekeeper | 180 | Inventory PM |
| Invoicing and ZATCA | Accountant, Owner | 200 | Finance PM |
| Customer Management | Service Advisor, CSM | 90 | CRM PM |
| Reports and Analytics | Owner, Manager | 70 | Analytics PM |
| Integrations and API | Developer, IT | 110 | Platform |
| Admin and Security | Admin, IT | 80 | Security |

Below each branch sit **subareas** (max 12 per branch) and below those, **specific topics** (max 20 per subarea). Articles attach to specific topics. We forbid articles attaching directly to top-level or subarea nodes — they must always live at the leaf — to prevent the orphan-article anti-pattern.

```
Getting Started
├── account-setup
│   ├── creating-first-workspace
│   ├── inviting-team-members
│   └── role-permissions-basics
├── first-week
│   ├── importing-existing-data
│   ├── connecting-payment-gateway
│   └── configuring-zatca-credentials
└── glossary
    └── (linked to master glossary, see doc 10)
```

## 3. Tagging Model and Facets

While the hierarchy answers "where does this live," tags answer "who, when, what surface, and what state." Tags are flat, namespaced, and machine-validated. Authors choose from controlled vocabularies — free-text tags are blocked at publish time. Five tag namespaces are mandatory on every article.

The **persona** namespace classifies the intended reader (`persona:mechanic`, `persona:accountant`, `persona:owner`, `persona:fleet-manager`, `persona:parts-buyer`, `persona:admin`, `persona:developer`). The **surface** namespace identifies where the article is most likely to be invoked (`surface:invoice-editor`, `surface:vehicle-detail`, `surface:dashboard`). The **regulatory** namespace anchors the article to applicable rules (`reg:zatca-phase2`, `reg:vat-15`, `reg:pdpl`, `reg:saber`). The **lifecycle** namespace records article state (`state:draft`, `state:published`, `state:stale-warning`, `state:deprecated`). The **language** namespace handles bilingual pairs (`lang:en`, `lang:ar`, `lang:bilingual-paired`).

A sixth optional namespace, **journey**, links articles to common user journeys (`journey:onboarding-day-7`, `journey:month-end-close`, `journey:ramadan-ops`). Journey tags power curated landing pages and email nurture sequences. The tag governance committee meets monthly to approve new tag values and retire unused ones; a tag with fewer than three articles after 90 days is auto-flagged for removal.

## 4. URL, Slug, and Localization Architecture

URLs are persistent contracts. We use the pattern `/help/{lang}/{category}/{subarea}/{slug}-{article_id}`. The numeric article ID at the end allows the slug to be re-edited for SEO without 301 churn — the canonical resolver looks up by ID and redirects to the current slug. Arabic articles use English transliterated slugs (`fawatir-zatca-marhala-2`) rather than Arabic URL characters to preserve copy-paste reliability across email clients, ticket systems, and WhatsApp Business.

Language switching is handled at the article level, not the site level. Each article carries a `paired_with` field pointing to its translated counterpart; the language toggle navigates directly to the paired article, preserving the user's current context. If a paired article does not yet exist, the toggle is disabled with a tooltip ("Arabic version coming") rather than dropping the user back to the home page — a behavior previously responsible for 12% of help-session abandonment.

```
URL Pattern Examples
────────────────────
/help/en/invoicing/zatca/phase-2-onboarding-1042
/help/ar/invoicing/zatca/marhala-2-tasjeel-1042
/help/en/vehicles/maintenance/oil-change-intervals-0875
/help/ar/vehicles/maintenance/intervalat-taghyir-zayt-0875
```

## 5. Search Optimization and Ranking Signals

Search is the single most-used KB navigation surface — 71% of sessions start with a query rather than browsing. We use a hybrid retrieval system combining BM25 lexical matching, vector embeddings (multilingual model fine-tuned on auto-industry Arabic-English pairs), and signal-based reranking.

The ranking model blends six signals, weighted and tuned monthly against a holdout query set with labeled relevance: recency, deflection rate (how often this article ends a session without escalation to support), persona match (boost if user's role tag matches article's persona tag), surface match (boost if user came from the product surface this article references), thumbs-up rate from the last 90 days, and explicit pinning by editors for time-sensitive topics. Synonyms and Arabic dialect variants are managed in a dedicated thesaurus — for example, "فاتورة" (formal) and "بل" (colloquial Saudi loan-word) both map to "invoice." The thesaurus contains 1,400 pairs as of this writing and grows by approximately 40 entries per month based on zero-result query analysis.

Zero-result and one-result queries are logged separately and reviewed weekly. A zero-result rate above 4% triggers an investigation: either the content gap is real (commission a new article) or the synonym list is incomplete (extend the thesaurus). One-result queries with a low click-through suggest mis-titled articles — these are surfaced to authors for retitling.

## 6. Governance, Ownership, and Lifecycle

Every node and every article has a named owner — a specific person, not a team alias. The owner is accountable for accuracy, freshness, and translation parity. Articles carry a **review_due** date (default 180 days post-publish, shorter for regulatory content at 90 days) after which they enter a `state:stale-warning` and a banner appears to readers acknowledging that the article is overdue for review. If the owner fails to refresh within 30 days of the stale warning, the article is automatically demoted in search ranking by 50% and the owner's manager is notified.

```
Article Lifecycle States
────────────────────────
draft ──► review ──► published ──► stale-warning ──► deprecated ──► archived
                          ▲                                 │
                          └───────── refresh ───────────────┘
```

Deprecation is non-destructive. A deprecated article remains accessible by direct URL with a prominent banner pointing to the replacement, and inbound links from the product are surveyed and migrated before archival. Hard-deletion only occurs after 18 months in archived state and only for articles with fewer than 10 visits in the prior quarter. This policy protects bookmarked URLs in customer SOPs and external SEO equity.

## 7. Metrics, Dashboards, and Continuous Improvement

The KB dashboard tracks four health metrics at the system level: **findability** (% of sessions where the user clicked a result within 60 seconds), **deflection** (% of help sessions that did not escalate to a support ticket within 24 hours), **freshness** (% of articles within their review-due window), and **translation parity** (% of articles with a paired counterpart in the other language).

| Metric | Current | Target (Q3) | Owner |
|---|---|---|---|
| Findability | 78% | 85% | Search PM |
| Deflection | 64% | 72% | KB Lead |
| Freshness | 81% | 90% | Content Ops |
| Translation Parity | 67% | 80% | Localization |

Per-article metrics include views, time-on-page, scroll depth, thumbs-up/down rate, "Did this answer your question?" yes/no, and inbound source (search query, product deep-link, support agent share, external referral). These feed a weekly article triage where the bottom 20 articles by satisfaction are flagged for rewrite, merge, or deprecation.

## 8. Migration, Tooling, and Rollout Plan

Migration from the legacy KB (a flat collection of 380 unstructured articles) occurs in four waves over 16 weeks. Wave 1 establishes the taxonomy backbone in the new CMS and migrates the top 50 most-viewed articles with full re-tagging and translation parity. Wave 2 covers regulatory and invoicing content (200 articles) given its impact on ZATCA compliance. Wave 3 handles workshop and parts content. Wave 4 cleans up the long tail with aggressive merge-or-deprecate decisions.

Authoring uses a markdown-first workflow with required frontmatter validating taxonomy node, tags, owner, and review date. A pre-publish lint catches missing fields, broken internal links, missing Arabic counterparts (warning only, not blocking), and prohibited free-text tags. Authors get a Slack notification when their articles enter `state:stale-warning`.

### Use Cases

**Use Case 1 — Mechanic searches for oil change interval in Arabic.** Mechanic types "كل كم كيلو زيت" into in-product help. Synonym layer maps "زيت" to "oil change" plus persona-boost for `persona:mechanic` plus surface-boost for `surface:vehicle-detail` surfaces the canonical article in position 1 with a thumbnail. Time to find: 12 seconds.

**Use Case 2 — New accountant onboarding to ZATCA Phase 2.** Accountant navigates Getting Started → first-week → configuring-zatca-credentials. The journey tag `journey:onboarding-day-7` surfaces a curated landing page bundling the five articles needed for first ZATCA submission, in sequence, with progress tracking.

**Use Case 3 — Auditor demands proof that a deprecated process article was communicated to customers.** KB lifecycle log shows the deprecation date, the banner content, the replacement link, and the inbound traffic decline curve over the following 90 days. Compliance accepted.

## Related Topics

- 01 In-product Contextual Help
- 02 Video Strategy for Docs
- 04 Changelog and Release Notes Discipline
- 10 Glossary and Terminology Management

## Sources

- Internal KB analytics dashboards (Q1-Q4 prior year)
- ZATCA Phase 2 technical guidance documents
- Industry benchmark: technical writing conferences and SaaS KB audits
- User research interviews with 24 mechanics and accountants across Riyadh, Jeddah, Dammam

## Audiences

- KB Editors and Content Operations
- Search PM and Discovery Engineering
- Localization Lead and Arabic Translators
- Support Leadership and Customer Success
