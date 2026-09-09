# Help Center Design

| | |
|---|---|
| **Audience** | Head of CS, support lead, KB authors, product (in-app help), marketing (public docs) |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_support_process_and_escalation.md](02_support_process_and_escalation.md), [03_faq_and_troubleshooting_digest.md](03_faq_and_troubleshooting_digest.md), [../14_Knowledge_Base_and_Documentation/03_kb_article_templates.md](../14_Knowledge_Base_and_Documentation/03_kb_article_templates.md) |

## Summary

The help center is the self-service front door for SALIS AUTO customers: the in-app Knowledge Base at `/knowledge-base`, the public help site, contextual help inside screens, and the AI assistant that answers from the same content. This document defines its structure, entry points, content sources, search behaviour, and the deflection targets that justify it. Goal: a user finds the right answer in under 60 seconds, in Arabic or English, on any device.

## Design goals

| Goal | Measure |
|---|---|
| Findability | 85% of searches end on a relevant article without a ticket |
| Bilingual parity | Every article exists in Arabic and English under the same node ID |
| Honesty | Articles state when a feature needs an integration key or currently shows preview data |
| Deflection | Self-serve deflection 30% or better by year two |
| Freshness | Top-20 articles reviewed monthly; every article has a next-review date |

## Entry points

| Surface | Where | Behaviour |
|---|---|---|
| In-app Knowledge Base | `/knowledge-base` in the sidebar | Search plus browse by the eight taxonomy branches |
| Contextual help | "?" icon on each screen | Opens the leaf article for that screen; falls back to the branch page |
| Public help site | Help subdomain linked from the marketing site and footer | Same content, public-read, SEO-indexed in both languages |
| AI assistant and chatbot | In-app chat | Retrieval over published articles; answers cite the article; escalates to a ticket when confidence is low |
| Support macros | Agent tooling | Macros link to articles rather than restating them |
| Onboarding emails and academy | Lifecycle emails, training tracks | Deep links to how-tos by persona |

## Content sources

The help center is seeded from the engineering documentation set and grows through the ticket-to-article loop.

| Source | Content | Volume |
|---|---|---|
| How-To: Front Office | Login, customers, vehicles and VIN, appointments, estimates, job cards, tracking links, invoices, payments, gate pass, reminders | 32 articles |
| How-To: Back Office and Technician | Inventory, purchasing, finance and accounting, ZATCA, HR and payroll, reports and BI, admin and settings, technician mobile | 34 articles |
| FAQ and Troubleshooting | Grouped FAQ plus a symptom → cause → fix table | 1 document, 11 FAQ groups |
| Power-user tips ("Secrets") | Speed, getting paid, customer delight, shop efficiency, Saudi-readiness, plan upgrades, mobile | 45 tips |
| User manual | 16 chapters by menu area | Linked as "See also" from every how-to |
| Training tracks | Orientation plus five role tracks and assessments | Linked from persona landing pages |

## Information architecture

Eight top-level branches, shallow tree, leaf-attached articles:

1. Getting Started
2. Vehicles and Maintenance
3. Parts and Inventory
4. Invoicing and ZATCA
5. Customer Management
6. Reports and Analytics
7. Integrations and API
8. Admin and Security

Each branch has a persona landing page (owner, manager, advisor, technician, accountant, parts agent, customer service, end customer) listing the ten most-used articles for that role. Node IDs are stable and shared across languages; slugs are localized.

## Search

- Workspace-wide search across titles, bodies, tags, and synonyms.
- Synonym list maintained for Arabic and English variants (job card / work order / بطاقة عمل; estimate / quote / عرض سعر).
- Ranking signals: exact title match, tag match to the user's role and plan, helpfulness score, recency.
- Zero-result searches are logged weekly and become article requests.
- Voice search terms from the mobile PWA are captured in the same log.

## Article rules

- One task per how-to; 80 to 250 words; real menu paths and on-screen labels.
- First line states preview-data or missing-integration caveats.
- Role that can perform the action is named ("Ask an admin or manager").
- Environment variables referenced by name only; never a value.
- Screenshots captured from demo garages, never from a customer tenant.

## Plan and role awareness

The sidebar hides menus a role or plan does not include, so articles must say which plan unlocks a feature. Reference from the FAQ: Analytics is ADMIN, MANAGER, ACCOUNTANT; Team and HR is ADMIN, MANAGER; Emerging Technologies requires a higher plan; Enterprise and Franchise requires the Enterprise plan. Loyalty Gold-tier customers receive a dedicated support hotline regardless of subscription tier.

## Governance

| Activity | Owner | Cadence |
|---|---|---|
| Ticket-to-article review ("is this a KB article?") | Support agent closing the ticket | Every resolved ticket |
| Authoring | Senior support and CSMs | Continuous |
| Native Arabic review | Localization reviewer | Before publish |
| Top-20 article review | KB owner | Monthly |
| Zero-result search review | KB owner | Weekly |
| Freshness audit | Head of CS | Quarterly |
| Taxonomy refresh | Product and CS | Annually |

## Metrics

| Metric | Definition |
|---|---|
| Search success | Sessions where a search led to an article view with no ticket in 24 hours |
| Helpfulness | Thumbs up ÷ total votes per article |
| Deflection | KB sessions without a ticket ÷ KB sessions |
| Ticket density per documented feature | Tickets tagged to a feature ÷ articles for that feature |
| Time to find | Median seconds from search to article open |

## Open items

- Confirm the KB platform (Notion, Helpjuice, or Zendesk Guide) and whether `/knowledge-base` embeds or syncs it `[to confirm]`.
- Confirm the AI assistant's retrieval source is the published KB and not draft content.
- Decide whether the public help site indexes the power-user tips or keeps them customer-only.
