# Help Center Structure

| | |
|---|---|
| **Audience** | Support lead, knowledge-base editors, product managers, Customer Success |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_top_help_articles.md](./02_top_help_articles.md), [03_troubleshooting_guide.md](./03_troubleshooting_guide.md), `../10_Customer Experience & Support/02_support_operations.md`, `../11_Training & Development/` |

## Summary

This document defines the structure of the SALIS AUTO help centre: the in-app knowledge base seeded from the codebase how-to articles, the public Arabic-first help centre, and the editorial rules that keep both accurate. It is built on the existing knowledge-base set (32 front-office articles, 34 back-office and technician articles, a grouped FAQ with a troubleshooting table, and 45 power-user tips) and the self-serve content commitments in the customer success plan.

## Surfaces

| Surface | Audience | Content | Entry |
|---|---|---|---|
| In-app knowledge base | Signed-in staff | How-to articles, FAQ, troubleshooting, power-user tips | Knowledge base page inside the platform; help links from each screen |
| Public help centre | Prospects, owners, end customers | Arabic-first articles, tutorial videos, ZATCA setup guide, owner playbook PDF | Help site linked from the product site and onboarding emails |
| Platform admin help and support | Platform administrators | Subsystem health (API, database, WebSocket, file storage, email, SMS, AI services, ZATCA API) and escalation | Platform administration area |
| Contextual help | All users | Tooltips, empty-state guidance, "see also" links to the manual | Per screen |

## Information architecture

```
Help Centre
├── Getting started
│   ├── Sign in, roles, plans, language and RTL
│   └── 30-minute Quick Start
├── Front office
│   ├── Customers and vehicles
│   ├── Appointments and check-in
│   ├── Estimates
│   ├── Job cards and tracking links
│   └── Invoices, payments, receipts, gate pass
├── Back office
│   ├── Inventory and purchasing
│   ├── Finance, accounting, VAT and ZATCA
│   ├── HR and payroll
│   └── Reports and BI
├── Technician mobile
├── Admin and settings
│   ├── Users, roles, 2FA
│   ├── Subscription and plan gating
│   ├── Integrations and payment gateways
│   └── Backup, export, import
├── Customer portal (for end customers)
├── FAQ
├── Troubleshooting (symptom, cause, fix)
├── Power-user tips
└── Contact support
```

## Article format

Every how-to article follows one shape so it is skimmable and translatable.

```
## How to <task>
_When you would do this:_ one line.
1. Step using the real menu path
2. Step
3. Step
**Tip / See also:** link to the matching manual chapter
```

Rules:

- Use the menu labels the user sees, not endpoint names.
- Say plainly when a feature needs an integration key, is plan-gated, or currently shows sample data.
- One task per article; link rather than repeat.
- Arabic version is the primary draft for customer-facing articles; English follows.
- Amounts in SAR; VAT stated as 15%.

## Content inventory (seed set)

| Set | Count | Coverage |
|---|---|---|
| Front-office how-to | 32 | Login, language, search, customers, vehicles and VIN, appointments, estimates, job cards, tracking link, ETA, invoices, payments, receipts, gate pass, reminders, reviews |
| Back-office and technician how-to | 34 | Inventory, purchasing, finance and accounting, ZATCA, HR and payroll, reports and BI, admin and settings, technician mobile |
| FAQ | 11 groups | Account and access, plans and billing, language and RTL, customers and vehicles, appointments and job cards, invoicing VAT and ZATCA, payments, notifications, mobile and technician, data, integrations |
| Troubleshooting | 25 rows | Symptom, likely cause, fix |
| Power-user tips | 45 | Speed, getting paid, customer delight, shop efficiency, Saudi readiness, plan upgrades, mobile |
| Planned public content | 30+ videos under 2 minutes, 10+ written walkthroughs, visual ZATCA setup guide, troubleshooting flowcharts, owner playbook PDF | From the customer success plan |

## Tagging and search

| Tag | Values |
|---|---|
| Product area | auth, job_card, parts, invoicing_zatca, customer_portal, payments, reporting, mobile_pwa, api, billing, branding |
| Persona | owner, manager, advisor, technician, accountant, parts_agent, customer_service, end_customer |
| Plan gate | none, PRO, ENTERPRISE |
| Integration required | none, sms, whatsapp, email, ai, payment_gateway, zatca |
| Language | ar, en |

Tags mirror the support ticket taxonomy so ticket trends map directly to article gaps.

## Editorial workflow

1. **Source.** A resolved ticket without an article, a release note, or a support theme.
2. **Draft.** Agent or CSM drafts in the article format; Arabic first for customer-facing content.
3. **Verify.** Editor reproduces the steps in the sandbox on the current release.
4. **Publish.** Tagged, linked from the relevant screen, added to the index.
5. **Review.** Every article reviewed at each major release; stale articles flagged by the release checklist.

## Measures

| Measure | Target |
|---|---|
| Article coverage of top 50 ticket types | 100% |
| Articles reviewed within one major release cycle | 100% |
| Search success (viewer finds an article without opening a ticket) | Rising quarter on quarter `[to confirm]` |
| Arabic parity for customer-facing articles | 100% |

## Open items

- Confirm the help-centre platform and whether it supports Arabic search.
- Confirm the current number of published public articles and videos.
- Confirm the owner of the editorial review at each release.
