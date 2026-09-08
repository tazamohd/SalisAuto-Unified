# Help Center Information Architecture

| | |
|---|---|
| **Audience** | Support leads, knowledge-base authors, product owners of the in-app knowledge base |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_support_tiers_and_sla.md](02_support_tiers_and_sla.md) · [03_top_30_faq.md](03_top_30_faq.md) · [../User Documentation/01_user_manual_index.md](../User%20Documentation/01_user_manual_index.md) |

## Summary
This document defines how the help centre is organised: its sections, the article types, the template every article follows, the tagging taxonomy shared with the support desk, and the rules for keeping it fresh. It builds on the knowledge-base README and article format in the engineering docs, the support operations manual (plan 81) and the training curriculum, so that the in-app knowledge base, the public help site and the support macros all use one structure.

## Goals

- Self-serve deflection above 30% by Year 2.
- Every resolved ticket answers the question "is this a knowledge-base article?"
- Arabic primary, English complete; both directions never mixed on one line.
- Articles state plainly when a feature needs an integration key, shows sample data, or is still rolling out.

## Surfaces

| Surface | Audience | Content |
|---|---|---|
| In-app Knowledge Base (`/knowledge-base`) | Signed-in staff | How-to articles, FAQ, troubleshooting, release notes |
| Public help site | Prospects, customers' end customers | Getting started, customer-portal guides, tracking-link help, policies |
| Support macros | Agents | Bilingual response templates linked to articles |
| Training tracks | New staff | Structured curriculum that links to the same articles for depth |

## Top-level sections

The sections mirror the sidebar navigation groups so that a user who is looking at a screen can find its article by the same name.

| Section | Manual chapter | Typical articles |
|---|---|---|
| Getting started | 00 | Sign in, sign out, roles and plans, sidebar, search, language and RTL, theme, dashboard |
| Operations | 01 | Job cards, appointments, estimates, scheduling, service bays, quality control |
| Customers and vehicles | 02 | Add customer, add vehicle with VIN decode, history, notes, fleet |
| Inventory and purchasing | 03 | Low stock, alerts, adjustments, supplier comparison, purchase orders, deliveries, auto-reorder |
| Finance and invoicing | 04 | Invoice workflow, payments, receipts, payment plans, gate pass, ZATCA validate, QR, submit |
| Accounting | 05 | Chart of accounts, journal entries, statements, AR/AP, VAT summary, month-end |
| Team and HR | 06 | Technicians, employees, leave, payroll, performance, training LMS |
| Analytics and BI | 07 | Which report answers which question, custom reports, exports |
| Marketing and growth | 08 | Reminders, reviews, loyalty, SMS, WhatsApp, email campaigns |
| Compliance and safety | 09 | Saudi compliance dashboard, audit trail, safety |
| AI and automation | 10 | Chatbot, predictions, smart assignment, damage assessment |
| System and settings | 12 | Subscription, settings tabs, backup, import/export, integrations |
| Platform administration | 13 | Tenants, billing, suppliers, stores, tickets, health |
| Customer portal | 14 | Booking, tracking link, Pay Now status, reviews |
| Technician portal | 15 | Clock in with GPS, jobs, photos, parts requests, guides |
| Troubleshooting | FAQ | Symptom → cause → fix tables |

## Article types

| Type | Purpose | Length |
|---|---|---|
| How-to | One task, numbered steps, real menu path | 5 to 12 steps |
| FAQ | One question, one direct answer | Under 120 words |
| Troubleshooting | Symptom, likely cause, fix | One table row or short article |
| Concept | Explains a workflow or status model (for example the invoice lifecycle) | 200 to 400 words |
| Reference | Lists (roles, plans, shortcuts, statuses) | Table |
| Release note | What changed, who it affects, what to do | Per release |

## The article template

```
## How to <task>
_When you'd do this:_ one line.
1. Step with the exact on-screen label and path (for example Finance → Invoices, `/invoices`).
2. ...
**Tip:** one practical note.
**Needs:** role and plan; integration key if any; "shows sample data" if applicable.
**See also:** manual chapter and section.
```

Rules: one task per article; real labels only; no screenshots of live customer data; state the role and plan gate; say when a feature is preview, sample or key-dependent; end with a link to the manual.

## Tagging taxonomy

Shared with the support desk so that tickets and articles link:

| Facet | Values |
|---|---|
| Product area | auth, job_card, parts, invoicing_zatca, customer_portal, payments, reporting, mobile_pwa, api, billing, branding |
| Issue type | how_to, bug, outage, feature_request, training, billing_question, cert, migration, pricing |
| Persona | owner, manager, advisor, technician, accountant, parts_agent, customer_service, end_customer |
| Saudi context | ramadan, hajj, national_day, season, none |
| Role gate | PLATFORM_ADMIN, ADMIN, MANAGER, ADVISOR, TECHNICIAN, ACCOUNTANT |
| Plan gate | STARTER, PRO, ENTERPRISE |

## Search and navigation

- Search indexes title, first paragraph, tags and menu path; synonyms for Arabic and English terms (for example فاتورة and invoice, زاتكا and ZATCA).
- Each section page opens with the five most-read articles.
- Every article links to the manual chapter and, where relevant, to the training lesson.
- In-app contextual help: the `?` overlay on each page links to that page's section.

## Freshness and ownership

| Rule | Detail |
|---|---|
| Authors | Senior support and customer-success managers |
| Review | Top-20 articles monthly; all articles at each release; quarterly freshness audit |
| Ownership | Every article has an owner; orphaned articles are archived |
| Metrics | Views, helpfulness votes, deflection, tickets linked |
| Seeding | Seed the in-app KB with the 66 how-to articles, the FAQ and the 45 power-user tips from the engineering docs, then grow from tickets |

## Localisation

Arabic is the primary language for KSA users with English as a complete parallel. Right-to-left rendering is verified for every article. Where the product itself is still rolling out a language, the article says so instead of promising full translation.

## Open items
- Confirm whether the in-app knowledge base supports tags and search facets as described, or only free text.
- Decide whether the public help site is a separate property or a filtered view of the in-app KB.
