# Getting Help

| | |
|---|---|
| **Audience** | All SALIS AUTO users; garage administrators who triage staff questions |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_top_20_how_to_articles.md`, `03_troubleshooting_common_issues.md`, `../03_Business & Financial Documentation/01_pricing_plans_explained.md`, `../01_Introduction & Overview/03_key_concepts_and_glossary.md` |

## Summary

This article explains where to get help with SALIS AUTO and how to get it fast. Most questions are answered by your own garage administrator, because they control accounts, roles, plans, and integrations. Platform support handles everything else, with response times that depend on your subscription tier and the priority of the issue. Follow the ticket checklist and you will usually get a resolution on the first reply.

## The support ladder

| Step | Who | What they can fix |
|---|---|---|
| 1 | **Your garage administrator or manager** | Account activation, password resets, role changes, plan upgrades, integration keys, backups, feature flags |
| 2 | **This help centre and the in-app Knowledge Base** | How-to steps and troubleshooting for every daily task |
| 3 | **The User Manual and training tracks** | Deeper chapters by menu area, role-based courses |
| 4 | **Platform support** | Defects, outages, ZATCA and payment-gateway issues, data recovery, anything the administrator cannot resolve |
| 5 | **Customer Success Manager** (Enterprise, and Gold loyalty tier) | Account reviews, escalations, roadmap questions |

Support contact: support@salisauto.app and https://salisauto.app. Enterprise accounts and Gold-tier loyalty customers also have a dedicated support line.

## What your administrator handles

Password resets and account unlocks are not self-service for staff; ask your administrator. The same applies to:

- A menu item you cannot see. It is almost always a **role** gate (for example Analytics is Admin, Manager, and Accountant only; Team & HR is Admin and Manager) or a **plan** gate (Emerging Technologies at the PRO plan code, Enterprise & Franchise at ENTERPRISE).
- Integrations that do nothing. SMS, WhatsApp, email, AI features, and payment gateways each need an integration key configured by an administrator. No keys are stored in or shown by the app.
- ZATCA submissions that return a development stub. The administrator must configure `ZATCA_CSID` and `ZATCA_API_URL`.
- Two-factor authentication setup and backup codes, from Security → 2FA.

## In-app help surfaces

| Surface | Where | Use it for |
|---|---|---|
| Knowledge Base page | Quality & Delivery → Knowledge Base (`/knowledge-base`) | Seeded how-to articles from this folder |
| Help & Support tickets | Platform Administration console (platform administrators) | Ticket queue and responses |
| System Health | Platform Administration → System Health | Live status of API server, database, WebSocket, file storage, email, SMS, AI services, and the ZATCA e-invoice API |
| Notification Center | System & Settings → Notification Center | Full history of alerts about jobs, payments, appointments, invoices, system messages |
| Quick Actions | Ctrl+K (Cmd+K on Mac) | Jump to new job card, appointment, invoice, or inventory check |

## How to open a good ticket

Include all of the following so support can act immediately:

1. **Garage name** and the **email** of the user affected (never the password).
2. **Role** and **plan** shown in the sidebar.
3. **Page and menu path**, for example Finance → Invoices, and the URL if visible.
4. **What you did**, step by step, and **what you expected**.
5. **What happened instead**, with the exact error text or a screenshot. Blur customer personal data before attaching.
6. **When** it happened (date, time, time zone) and whether it repeats.
7. **Impact**: how many users, whether customers are affected, whether invoicing or payments are blocked.
8. For ZATCA or payment issues, the **invoice number** or **payment reference**; never include API keys or certificates.

## Priority levels and response targets

| Priority | Definition | Basic | Standard | Premium |
|---|---|---|---|---|
| P1 critical | Platform down, authentication failure, database unavailable; all users affected | 24 hours | 8 hours | 2 hours |
| P2 | Major function unavailable for a group of users, or a compliance deadline at risk | 48 hours | 24 hours | 8 hours |
| P3 and P4 | Single-user issue, cosmetic defect, how-to question | 5 business days | 3 business days | 1 business day |

These are the production SLA figures; the sales template quotes tighter targets (for example 30 minutes for Severity 1 on Premium, 24/7). Your signed contract governs. Uptime commitments are 99.5%, 99.9%, and 99.95% by tier, with service credits of 5%, 10%, and 15% of the monthly fee on breach.

## Incident communication

For a platform-wide incident the support team follows a five-phase response: detection within 1 hour, containment within 4 hours, investigation within 24 hours, customer notification within 72 hours (the PDPL deadline for personal-data incidents), then recovery and a post-mortem. Status is posted to affected garages' administrators and reflected on the System Health page.

## Protecting your data while getting help

- Never send passwords, backup codes, or integration keys to support or colleagues.
- Do not email backups to personal accounts; download them from Backup & Export (Admin and Manager only) and keep a copy away from the main computer.
- When sharing screenshots of customer records, redact names, phone numbers, plates, and VAT numbers unless support explicitly needs them.
- AI outputs in the product are assistance, not authority. If an AI recommendation looks wrong, report it through a ticket so it can be reviewed in the weekly sample check.

## Open items

- Confirm the live-chat and phone channels listed in older support documentation are still staffed `[to confirm]`.
- Confirm the public status page address, if one exists, for customers to check during incidents `[to confirm]`.
