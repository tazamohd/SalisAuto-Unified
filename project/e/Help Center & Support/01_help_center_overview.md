# Help Center Overview

| | |
|---|---|
| **Audience** | Support leads, Customer Success, knowledge-base authors, garage administrators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_contact_channels_and_escalation.md](02_contact_channels_and_escalation.md) · [../Help Center/README.md](../Help%20Center/README.md) · [../Admin & Maintenance/01_kb_administration_guide.md](../Admin%20%26%20Maintenance/01_kb_administration_guide.md) |

## Summary

The SALIS AUTO Help Center is the self-service front door for every user: garage staff, technicians on the shop floor, accountants, and the garage's own customers. It combines the in-product Knowledge Base, the public help site, the user manual, and the role-based training course. This document describes what the Help Center contains, how it is organised, how content flows in from support, and how its success is measured.

## 1. What the Help Center is made of

| Layer | Content | Where it lives |
|---|---|---|
| How-to articles | 32 front-office and 34 back-office and technician quick articles: login, customers, vehicles and VIN, appointments, estimates, job cards, tracking links, invoices, payments, gate pass, reminders, inventory, purchasing, accounting, ZATCA, HR and payroll, reports, admin, technician mobile | In-product Knowledge Base (`/knowledge-base`) and the public site |
| FAQ and troubleshooting | Grouped questions plus a symptom → cause → fix table | Same |
| Power-user tips | 45 tips across speed, getting paid, customer delight, shop efficiency, Saudi readiness, plan upgrades, mobile, analytics | Same |
| User manual | 16 chapters by menu area, from Getting Started to the Technician Portal | Long-form reference |
| Training course | Orientation plus five role tracks and an assessment pack | Learning Center |
| Public guides | ZATCA and VAT explainers, seasonal maintenance guides, glossary | Public site (marketing slice) |

## 2. Article shape

Every how-to article is skimmable in under a minute:

```
## How to <task>
When you'd do this: one line.
1. Step  2. Step  3. Step
Tip / See also: link to the matching manual chapter.
```

Longer articles (the seed set in `e/Help Center/Articles`) add: audience, prerequisites, screenshot placeholders, a troubleshooting table, and related articles. Where a feature needs an integration key or currently shows sample data, the article says so plainly.

## 3. Information architecture

Top-level categories map to personas and product surfaces so that a mechanic and an accountant never wade through each other's content.

| Category | Primary persona |
|---|---|
| Getting Started | All new users |
| Vehicles and Maintenance | Mechanic, fleet manager |
| Parts and Inventory | Parts buyer, storekeeper |
| Invoicing and ZATCA | Accountant, owner |
| Customer Management | Service advisor, CSM |
| Reports and Analytics | Owner, manager |
| Team and HR | Manager, HR |
| Account and Billing | Administrator |

Rules: categories are mutually exclusive; every Arabic node has an English counterpart with the same stable ID (`area.subarea.specific`); titles can be reworded for clarity without breaking links.

## 4. How content gets in

1. **Seed** from the how-to library, FAQ, and tips. Drop them into the in-app Knowledge Base as seed articles.
2. **Support loop**: every resolved ticket ends with the question "is this a KB article?". Authors are senior support agents and CSMs.
3. **Product releases**: every user-visible change ships with a changelog entry and, where a screen changed, a refreshed article.
4. **Site visits**: scenarios and Arabic customer scripts from the Workshop Domain Library become articles for advisors.
5. **Review**: top-20 articles reviewed monthly; full freshness audit quarterly.

## 5. Self-service journey

```
User has a question
  → In-product help link on the screen (contextual)
  → Knowledge Base search (article, FAQ, tip)
  → User manual chapter (see-also link)
  → Contact support (channels in 02_contact_channels_and_escalation.md)
```

The order matters: each step should resolve a share of questions before a human is involved. The deflection target is above 30% by Year 2.

## 6. Getting more help (what the user sees)

1. Ask your garage administrator or manager first; they set up accounts, roles, and your plan and can fix most access questions.
2. Check your role and plan; a missing page is usually a role or plan gate.
3. Platform-level issues go to platform administrators, who monitor subsystem health (API server, database, WebSocket, file storage, Email, SMS, AI Services, ZATCA E-Invoice API) and run the Help & Support ticket queue.
4. Read the User Manual for step-by-step chapters.
5. Contact support: support@salisauto.app or the in-app channel.

## 7. Measuring the Help Center

| Metric | Target or use |
|---|---|
| Self-serve deflection | > 30% by Year 2 |
| "Was this helpful?" ratio | Flags weak articles |
| Zero-result searches | Flags missing articles |
| Support tickets per certified tenant | Reduce by 25% or more |
| Top-20 article freshness | Reviewed within 30 days |

## Open items

- Help Center platform (Notion, Helpjuice, Zendesk Guide) `[to confirm]`.
- Whether in-product contextual help links exist on every screen or only on priority screens `[to confirm]`.
- Public site URL and Arabic slug convention `[to confirm]`.
