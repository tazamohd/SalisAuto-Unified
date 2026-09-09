# Knowledge Base Administration Guide

| | |
|---|---|
| **Audience** | Garage administrators (ADMIN), platform operators (PLATFORM_ADMIN), knowledge-base owners in Customer Success |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_maintenance_checklist.md](02_maintenance_checklist.md) · [../Help Center/README.md](../Help%20Center/README.md) · [../Best Practices/01_documentation_best_practices.md](../Best%20Practices/01_documentation_best_practices.md) |

## Summary

This guide explains how SALIS AUTO's knowledge content is owned, structured, published, and retired. It covers two surfaces: the in-product Knowledge Base (the `/knowledge-base` page under the Quality & Delivery navigation group) and the internal workspace that holds plans, SOPs, runbooks, and decision logs. It exists so that every article has a named owner, a review date, and a predictable place to live.

## 1. Knowledge architecture

The internal workspace is organised into twelve numbered areas. Customer-facing help content is a slice of this tree, not a separate world.

| Area | Holds | Typical owner |
|---|---|---|
| 01_Company | Mission, values, OKRs, plans index | Founder / Operations |
| 02_Product | Specs, ADRs, telemetry, glossary | Product |
| 03_Engineering | Runbooks, on-call, infrastructure | Tech Lead |
| 04_Sales | Battle cards, playbooks, pricing | GTM lead |
| 05_Marketing | Campaigns, calendar, brand | Marketing |
| 06_Customer Success | Playbooks, health, training | Customer Success |
| 07_Operations | SOPs, RACI, vendor master | Operations |
| 08_Finance | Close, AR/AP, tax, treasury | Finance |
| 09_People | Handbook, policies, onboarding | People / HR |
| 10_Legal & Compliance | Policies, contracts, register | Legal |
| 11_Field Manuals | Arabic/English customer-facing manuals | Customer Success + Product |
| 99_Archive | Versioned, time-stamped retired content | Operations |

The public Help Center (see `e/Help Center`) is generated from area 11 plus selected how-to articles. Nothing is published externally unless it has passed the lifecycle in section 4.

## 2. Document types and when to use each

| Type | Use it for | Promotion rule |
|---|---|---|
| Plan | Strategic intent, tactics, KPIs | Reviewed quarterly |
| Spec / PRD | Product features with acceptance criteria | Owned by Product |
| ADR | One architecture decision: chosen option, alternatives, rationale, status | Never deleted, only superseded |
| SOP | Repeatable task with steps and owners | Template in section 3 |
| Runbook | On-call action for a specific alert or scenario | Linked from monitoring |
| Playbook | Sales, CS, or marketing motion with sequenced steps | Owned by the function lead |
| Policy | Rule, scope, owner, review cadence | Annual review pass in May |
| Reference | Taxonomies, glossaries, domain knowledge | See `e/Best Practices/02_workshop_knowledge_capture.md` |
| Note | Meeting or decision capture | Promoted to a higher type if still used after 30 days |

## 3. The SOP template

Every SOP in the library uses the same nine headings so that support agents and new hires can skim any procedure the same way.

1. **Purpose** — one sentence.
2. **Trigger** — the event or schedule that starts the procedure.
3. **Owner** — a named role, never a team.
4. **Inputs** — records, access, or approvals needed before step 1.
5. **Steps** — numbered, one action per line, real menu paths (`Sidebar group → Item`).
6. **Outputs** — what exists when the procedure is done.
7. **Linked references** — manual chapters, runbooks, decision logs.
8. **Last reviewed / next review** — dates.
9. **Change log** — date, author, what changed.

The launch library targets 50+ SOPs grouped as Sales & Marketing, Customer Success, Finance (monthly close, VAT preparation, ZATCA reconciliation, annual Zakat preparation), Engineering & Ops (deploy, hotfix, rollback, ZATCA failure runbook, database restore drill, Sev-1 declaration, postmortem), People, Compliance (PDPL subject access and erasure requests, vendor risk assessment, annual access review), and Operations.

## 4. Article lifecycle

```
Draft → Reviewed → Published → (review date) → Refreshed | Soft-archived → Archived
```

| Stage | Rule |
|---|---|
| Draft | Author fills the template; LLM-assisted drafting is allowed with disclosure |
| Reviewed | A second human reads it; anything customer-facing is also checked against the live screens |
| Published | Required tags set: type, owner, status, last-reviewed |
| Review date | Owner is notified automatically; top-20 help articles are reviewed monthly |
| Soft-archive | 90 days past review with no action triggers a soft-archive prompt |
| Archive | 30 days in soft-archive moves the document to 99_Archive with its version history |

Orphan documents (no owner) are deleted at the quarterly cull.

## 5. Administering the in-product Knowledge Base

The in-app page is where staff search articles while working. Administrators seed it from the how-to library and keep it current.

1. Open **Quality & Delivery → Knowledge Base** (`/knowledge-base`).
2. Create articles from the how-to source files (front office, back office and technician, FAQ and troubleshooting, power-user tips). Keep the article shape: title as a task ("How to ..."), one line on when you would do this, numbered steps, a tip, and a see-also link to the manual chapter.
3. Tag each article with product area (auth, job_card, parts, invoicing_zatca, customer_portal, payments, reporting, mobile_pwa, api, billing, branding) and persona (owner, manager, advisor, technician, accountant, parts_agent, customer_service, end_customer).
4. After every resolved support ticket ask: "is this a KB article?" If yes, the senior support agent or CSM drafts it within the week.
5. Review the top-20 articles monthly against the live product; screens change, and a stale step costs more than a missing one.

Support-driven articles should target a self-serve deflection rate above 30% by Year 2.

## 6. Permissions and external sharing

- Default is open within the company.
- Restricted areas: HR (compensation, performance), Legal (active matters), Security (incident details), Finance (account credentials, banking).
- Anything touching customer data follows PDPL handling rules; no customer personal data is pasted into external LLM tools, only into approved internal endpoints.
- External sharing uses expiring links with watermarks.
- Never store environment values, API keys, or connection strings in any article. Refer to variables by name only (for example `ZATCA_CSID`, `ZATCA_API_URL`).

## 7. Administration KPIs

| KPI | Target |
|---|---|
| Documents with a named owner | 100% |
| Documents past review date | < 10% at any time |
| Top-20 help articles reviewed in the last 30 days | 100% |
| Support tickets converted to articles (where applicable) | Tracked weekly |
| Self-serve deflection | > 30% by Year 2 |

## Open items

- Confirm the workspace tool (Notion or Confluence) so that tag names and permission groups can be documented exactly.
- Confirm whether the in-product Knowledge Base supports Arabic and English versions of the same article under one ID.
- Public help-center platform choice (Notion, Helpjuice, Zendesk Guide) `[to confirm]`.
