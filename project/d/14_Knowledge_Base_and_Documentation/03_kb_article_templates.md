# Knowledge Base Article Templates

| | |
|---|---|
| **Audience** | Support authors, CSMs, product managers, anyone seeding the in-app Knowledge Base |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_knowledge_management_framework.md](01_knowledge_management_framework.md), [02_documentation_standards.md](02_documentation_standards.md), [../17_Help_Center_and_Support/01_help_center_design.md](../17_Help_Center_and_Support/01_help_center_design.md) |

## Summary

This document gives the taxonomy, tagging model, and copy-ready templates for articles in the customer Knowledge Base (the in-app `/knowledge-base` surface and the public help center) and for the internal SOP, ADR, and decision-log pages. It exists so that every article lands at a findable leaf node and reads the same way regardless of who wrote it.

## Taxonomy

The knowledge base uses a shallow tree (maximum three levels) plus a flat tag layer. Node IDs are stable, dot-delimited, lowercase (`kb.invoicing.zatca.phase2`), and separate from the human title so titles can be reworded without breaking links. Every node has a `title_en` and `title_ar` and a one-sentence definition that distinguishes it from siblings.

| Top-level branch | Primary persona | Approximate articles at scale | Owner |
|---|---|---|---|
| Getting Started | All new users | 60 | Onboarding |
| Vehicles and Maintenance | Mechanic, fleet manager | 240 | Workshop PM |
| Parts and Inventory | Parts buyer, storekeeper | 180 | Inventory PM |
| Invoicing and ZATCA | Accountant, owner | 200 | Finance PM |
| Customer Management | Service advisor, CSM | 90 | CRM PM |
| Reports and Analytics | Owner, manager | 70 | Analytics PM |
| Integrations and API | Developer, IT | 110 | Platform |
| Admin and Security | Admin, IT | 80 | Security |

Rules: articles attach only to leaf topics, never to a branch or sub-area; each branch has at most 12 sub-areas and each sub-area at most 20 topics. The article counts above are planning estimates from the wave-1 taxonomy study, not current inventory.

## Tags

Every article carries one value from each facet:

| Facet | Values |
|---|---|
| Persona | owner, manager, advisor, technician, accountant, parts_agent, customer_service, end_customer |
| Surface | web, technician_pwa, customer_portal, kiosk, api |
| Regulatory anchor | zatca, vat, pdpl, gosi, labour_law, none |
| Plan minimum | basic, standard, premium, enterprise |
| Language | ar, en, bilingual |

## Template 1: How-to article

The seed library from the engineering docs holds 32 front-office and 34 back-office how-tos in this shape.

```
## How to <task>

_When you'd do this:_ one line.

1. Step using the real menu path (**Customers → New Customer**).
2. Step. Name the field exactly as it appears on screen.
3. Step. State the visible result ("the status badge turns green").

**Tip / See also:** link to the matching manual chapter.
```

Length target: 80 to 250 words. One task per article. If the feature needs an integration key or currently shows preview data, say so in the first line.

## Template 2: FAQ entry

```
**Q: <question in the customer's words>**
A: Two to four sentences. First sentence answers. Second gives the path or condition. Last links to a how-to if one exists.
```

Group FAQ entries under the same headings the seed FAQ uses: Account and access, Plans and billing, Language and RTL, Customers and vehicles, Appointments and job cards, Invoicing VAT and ZATCA, Payments, Notifications, Mobile and technician, Data (backup, import, export), Integrations.

## Template 3: Troubleshooting row

Troubleshooting is a single table so support agents can scan it.

| Symptom | Likely cause | Fix |
|---|---|---|
| Can't edit an invoice | Editing allowed only while status is Draft | Edit before sending; afterwards use the allowed status transitions |
| ZATCA submission returns a stub result | Live credentials not configured | Admin sets `ZATCA_CSID` and `ZATCA_API_URL`; verify before real filings |
| Customer tracking link stopped working | Links expire after 7 days | Issue a fresh link from the job card |

Write the fix as an instruction, name the role that can perform it, and never promise a timeline the product does not enforce.

## Template 4: Standard Operating Procedure

Internal SOPs (the launch set is 50-plus across sales, CS, finance, engineering, people, compliance, and operations) use this frame:

```
# SOP: <verb-first title>
Purpose | Trigger | Owner | Inputs
Steps (numbered; each step names who does it)
Outputs
Linked references
Last reviewed / Next review
Change log
```

Examples in the launch set: monthly close, ZATCA reconciliation, deploy to production, hotfix, rollback, Sev-1 incident declaration, PDPL subject access request, vendor onboarding, procurement above SAR 50K.

## Template 5: Architecture Decision Record

```
# ADR-NNN: <decision, verb-first>
Status: proposed | accepted | superseded by ADR-MMM
Date:
Context: the forces at play, one paragraph
Options considered: 2 to 4, each with a one-line trade-off
Decision:
Consequences: intended benefits, accepted risks, follow-ups
```

ADRs live under `02_Product` or `03_Engineering` and are linked from any spec that depends on them.

## Template 6: Decision log (non-technical)

Same fields as an ADR with "Decider" replacing "Status" ownership, used for pricing, hiring, partnership, and policy decisions. One page per decision; supersession recorded explicitly.

## Article lifecycle

1. **Trigger.** Every resolved support ticket asks "is this a KB article?". CSMs and senior support agents author.
2. **Draft.** Author fills the template in Arabic (customer-facing) and English.
3. **Review.** Native Arabic review plus a product check for accuracy against the current release.
4. **Publish.** Attach to a leaf node, set tags, set `next-review`.
5. **Monitor.** Helpfulness votes and search exits; top-20 articles reviewed monthly.
6. **Retire.** Superseded articles redirect to their successor; the old slug is never reused.

## Quality checklist

- [ ] One task or one question per article
- [ ] Real menu paths and on-screen labels
- [ ] Role that can perform the action is named
- [ ] Preview-data or missing-integration caveats stated up front
- [ ] Arabic and English versions share the node ID
- [ ] No environment values, keys, or customer data
- [ ] Linked to the matching manual chapter or training track

## Open items

- Confirm which KB platform hosts customer articles and whether the in-app `/knowledge-base` reads from it directly `[to confirm]`.
- Decide whether the taxonomy article estimates become targets or stay as sizing guidance.
