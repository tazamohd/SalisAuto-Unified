# Content Gap Analysis

| | |
|---|---|
| **Audience** | Documentation owners, product and customer-success leads, the founder deciding the next writing wave |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_source_document_analysis.md](01_source_document_analysis.md) · [../Archive Setup/02_archive_setup_procedure.md](../Archive%20Setup/02_archive_setup_procedure.md) · [../02_Project Management & Strategy/02_strategic_priorities_2026.md](../02_Project%20Management%20%26%20Strategy/02_strategic_priorities_2026.md) |

## Summary
This analysis rates coverage across the source libraries topic by topic, names where the documentation is deep, where it is thin, and where it contradicts itself, and recommends the next writing priorities. It reads the three library indexes (briefs, wave-1 master index, project-plans index) and the plans backlog alongside the counts in the source document analysis.

## Rating scale

| Rating | Meaning |
|---|---|
| Deep | Multiple sources, recent, consistent, written against the product or a plan with KPIs |
| Adequate | One good source; enough to act on |
| Thin | Mentioned but not documented to the level a new hire or buyer needs |
| Contradictory | Sources disagree in ways that matter |
| Missing | Nothing usable |

## Coverage by topic

| Topic | Rating | Evidence |
|---|---|---|
| Product identity, vision, scale | Deep | Brief 01, one-pager, narrative, manual README |
| Saudi regulation (ZATCA, VAT, Zakat, PDPL, NCA-ECC, labour) | Deep | Brief 09, 112 wave-2 regulatory files, plans 94 and 95, manual chapter 09 |
| User manual by screen | Deep | 16 manual chapters written against live screens, with sample-data and integration-key caveats |
| Role-based training | Deep | Orientation, five tracks, assessments; customer academy plan |
| Front- and back-office how-to | Deep | 66 knowledge-base articles plus FAQ and 45 power-user tips |
| API surface | Adequate | Modular catalogue (about 483 endpoints) and legacy catalogues; conventions file references an API.md that is not present in the library `[to confirm]` |
| Deployment and operations | Adequate | Deployment guide is precise but short; restore procedure is delegated to a repository-root file not in the library |
| Financial model and unit economics | Contradictory | Plans quote SAR ARR by year; briefs and fact sheet quote USD revenue; three tier-naming systems |
| Funding history | Contradictory | Plans treat seed as a future milestone; founder library describes seed and Series A as closed |
| Pricing | Contradictory | Basic/Standard/Premium versus Starter/Growth/Pro/Chain/Enterprise versus in-app STARTER/PRO/ENTERPRISE |
| Board, governance, IPO readiness | Adequate | Plans 26, 75, 86 and founder library; no current board composition recorded |
| HR and people operations | Adequate | Plans 10, 44, 45, 89, 93; brief 17; 37 wave-1 HR files; manual chapter 06 flags several HR tabs as beta |
| Multi-branch and enterprise onboarding | Adequate | Plan 35; manual mentions branches; no branch-level manual chapter |
| Approvals and audit trail | Thin | Training lessons only; audit endpoints flagged as unauthenticated; no approvals matrix document |
| Marketing and media production | Adequate | Video scenarios, content playbook, print standards; brand and marketing assets theme is empty in both waves |
| Help centre information architecture | Thin | Knowledge-base README describes seeding into the in-app KB; no taxonomy beyond support tagging |
| Support operations | Deep | Plan 81 plus plan 14 |
| Learning centre catalogue | Adequate | Training README and academy plan; no assessment bank beyond two quizzes and two capstones |
| Security posture | Adequate but urgent | Brief 12 and plan 13 exist; the endpoint catalogue records many unauthenticated business endpoints, which is a product finding rather than a documentation gap |
| Data model | Adequate | Brief 29 and DATABASE.md; schema now 407 tables versus 320+ in briefs |
| AI governance | Adequate | Plan 39, plan 101, SDAIA sub-folder; wave-2 AI/ML theme empty |
| Customer lifecycle and CX | Adequate | Briefs 21 and 14, plans 62, 78, 90, 96; wave-2 customer lifecycle theme empty |
| Partner and channel | Deep | 51 wave-1 files, plans 17, 84 |
| Brand and visual identity | Thin in libraries | Plans 21, 22, 98 and the design brief exist; the brand-assets theme folder is empty |
| Process excellence | Deep | 38 wave-1 files |

## Where sources contradict

1. **Tier names and prices.** Decide the public price card and record the mapping to in-app plan labels; update briefs 03 and 27 and plan 71 to reference it.
2. **Financial model currency and vintage.** Choose one model for the 2026 budget and mark the other as historical in its index entry.
3. **Funding stage.** Record the actual funding history in the plans index so that plan 18, plan 86 and the founder library agree.
4. **Endpoint counts.** State the surface (monolith, modular, mobile) whenever a count is quoted.
5. **Module and table counts.** Briefs say 141+ or 156+ modules and 290+, 320+ or 407 tables depending on vintage; adopt the fact-sheet figures and add "as of" dates.

## Product findings surfaced by documentation

These are not writing gaps but must be tracked because the documents expose them:

- Modular endpoints registered without an authentication guard, including audit, technician mobile, CRM, portal, inventory-management, marketing, SMS and WhatsApp routes.
- Duplicate route paths across modules where registration order decides the winner.
- Screens still on sample data: Profit Analysis, Customer LTV, Heat Maps, BI Dashboard, Marketing Hub, several HR tabs, parts of the platform console.
- A possible missing `db:migrate` script that would block container start-up.
- A saved browser page in the project folder whose name indicates stored API keys.

## The plans backlog

The plans backlog records that plans 81 to 100 were the last tier-1 batch and lists remaining tiers: sales one-pagers and templates, more workflows, cross-cutting assets and helper scripts. The 101st plan (SDAIA AI ethics) was added after the backlog was written. The wave-1 master index reports 350+ discovered sub-topics across theme discovery logs as the next expansion candidates.

## Recommended next writing, in priority order

| # | Deliverable | Why | Effort |
|---|---|---|---|
| 1 | Pricing and tier reconciliation note, adopted as the single price card | Removes the most damaging contradiction | Small |
| 2 | Funding and financial-model "as of" register in the plans index | Stops decks quoting stale milestones | Small |
| 3 | Approvals matrix and audit-trail policy for tenants | Thin area with compliance weight | Medium |
| 4 | Restore runbook and disaster-recovery drill record inside the library | Deployment guide delegates it elsewhere | Medium |
| 5 | Help-centre taxonomy and article template for the in-app knowledge base | Needed before seeding the in-app KB | Small |
| 6 | Assessment bank expansion: quizzes for advisor, technician and manager tracks | Only accountant and admin have quizzes today | Medium |
| 7 | Brand and marketing assets theme (empty in both waves) | Marketing has playbooks but no asset library | Medium |
| 8 | Branch-level manual chapter and multi-branch admin guide | Chains are a strategic priority | Medium |
| 9 | API conventions document (the referenced API.md) with auth, roles, errors, rate limits | Referenced but absent from the library | Small |
| 10 | Wave-2 fill for the empty themes (AI/ML governance, customer lifecycle, partner channel, multi-country, HR, process excellence, documentation) | Master index promises depth that is not there | Large |

## Maintenance

Re-run the source document analysis quarterly, update the ratings table, and move completed items off the recommendation list into the relevant folder README.

## Open items
- Confirm whether an API.md exists in the repository outside the documentation library.
- Confirm which empty wave-2 themes are intentional (content moved to wave 1) versus unwritten.
