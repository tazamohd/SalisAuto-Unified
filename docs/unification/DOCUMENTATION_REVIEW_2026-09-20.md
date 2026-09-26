# DOCUMENTATION REVIEW 2026-09-20 — every document read, summarised, contradictions listed

Scope: all 513 markdown documents under `docs/`, the 1,035 markdown and text files under
`project/`, the READMEs and docs of every imported line (`legacy/`, `apps-v2/`, `audits/`,
`platform/`, `tools/`, `sites/`), `project-control/`, `chats/` and the agent configuration
folders. Read by four parallel reviewers on 2026-09-20 against `main` after PR #3.

This document does two things: it gives a newcomer the facts that survive the contradictions,
and it lists the contradictions so they can be closed. It proposes nothing; the
`DOCUMENTATION_MIGRATION_MANIFEST.md` already classifies every inherited document.

---

## 1. The product, in the facts every source agrees on

- Multi-tenant workshop-management SaaS for the Saudi automotive aftermarket. One deployment
  serves many garages: organisation → branches. Bilingual Arabic/English with full RTL.
- Scope: booking and check-in, inspection and diagnosis, estimate with customer approval, job
  card, quality control, parts and procurement, ZATCA Phase 2 e-invoicing, payments, general
  ledger, CRM, HR and payroll, insurance and loan workflows, fleet.
- Surfaces: the staff SPA, four portals (customer, technician, supplier, procurement), a kiosk,
  a call-centre console, the customer mobile app (Capacitor), and the bilingual public site.
- Stack of record, from the code: React 18 + Vite SPA (`app/`), **Fastify 5** + Drizzle + Zod
  API (`server/`), PostgreSQL with row-level security, shared `packages/contract/` (Zod
  entities, the permission matrix, business rules).
- Tenancy is a database property: `org_id` on every row, RLS enabled and FORCEd, fail-closed,
  restrictive branch-narrowing policies. Not a `WHERE` clause. Audit log is append-only by
  trigger.
- Money is integer halalas in `bigint`; VAT is basis points (`VAT_RATE_BPS = 1500`). ZATCA
  fields: seller and buyer VAT numbers, QR, hash chain, immutability on issue. Legal
  sufficiency is explicitly not asserted (`LEGAL_REVIEW_REQUIRED.md`).
- RBAC: 15 roles (14 business roles plus the `test` QA role) × 32 modules in
  `packages/contract/src/rbac.ts`; grant letters `v c e d a x` where **`x` is export, not
  delete** (misreading it as delete once granted delete to ~20 role/module cells; see
  `project/handoff/RBAC.md`). Approval ceilings escalate rather than deny: Owner unlimited,
  Branch Manager 50,000, Accountant 25,000, Procurement 20,000, HR 15,000, Parts 10,000,
  Advisor 5,000 SAR; technician, QC, front desk and call centre 0. Six segregation-of-duties
  pairs; seven redacted fields (part cost and margin, labour cost rate, salary, supplier
  purchase price).
- Job lifecycle: eight ordered gates, no skipping; "Invoiced" and "Closed" share the final rail
  position.
- Documentation model: about 124 documents are generated from code by
  `tools/docs/generate.mjs` and diffed by `check.mjs` in CI; the rest are hand-written.
  `docs/00_DOCUMENT_CONTROL/DOCS_INDEX.md` is the entry point.

## 2. State of the product, per the generated documents (the only ones that cannot drift)

| Verified | Partial | Absent |
|---|---|---|
| 436 registered screens render, 0 placeholders | 177 of 436 screens wired to the live API | No production or staging environment defined for the API or database |
| 23 of 23 golden paths pass | Arabic verified on 122 of 436 screens; tablet on 4 | No database provisioning or migration automation, no down migrations |
| RLS on 80 tables, all FORCEd, 0 uncovered | 143 of 529 endpoints have a test matched by path | No defect tracker (3 release gates UNCHECKABLE) |
| Client and server RBAC matrices asserted identical; SOD enforced by test | 1 of 28 lifecycles declares legal transitions | No elicited requirements baseline: every requirement is implementation-derived |
| Audit log append-only at the database | 78 of 212 relationships are FK-backed | `docs/26_LEGAL_COMPLIANCE/` and `docs/99_ARCHIVE/` are empty shells |

Release blockers: **BLK-004** (10 rendered capabilities are mock-only) and **BLK-013** (123
rendered capabilities have no backend collection). Production readiness: 8 of 15 criteria.

Scale: 84 tables, ~1,450 columns, 28 migrations, 529 endpoints under `/api/v1` (358 generated
over 66 collections, 171 explicit), 235 spec files / 2,566 test cases, 18 capability domains.

## 3. Business facts worth keeping (from the hand-written and `project/` material)

- Pricing as published: Starter SAR 999/month, Professional SAR 2,499/month, Enterprise custom;
  VAT 15% on top. See §4 for the four other tier ladders that exist.
- Business plan: Year-1 SAR 1.2M ARR / 50 customers; Year-3 SAR 12M ARR / 500 customers;
  SAR 3M seed then SAR 10M Series A. ROI reference garage (5 bays, 10 technicians, 200 jobs a
  month): net SAR 17,200/month, payback under one month.
- Legal posture: Saudi law, PDPL/SDAIA; tenant is controller, SALIS AUTO is processor; no
  cross-border transfer outside the GCC without consent; 5-year invoice retention. The
  operator-versus-tenant obligation split in
  `project/salisauto_Legal_Compliance_Bundle17/` is the best-written compliance material.
- Commercial: the offer and pricing sheet in `project/salisauto_POC_Commercial_Bundle7/`
  carries SLA tiers (99.5 / 99.9 / 99.95 % uptime, 5 / 10 / 15 % credits, P1 24h / 8h / 2h)
  and a POC scorecard (Day-30 readout).
- Partners: accounting firms rated the highest-value channel; tiers Registered → Certified.
- Training: 10 role courses plus train-the-trainer and a certification framework; activation
  target 30 days from contract.
- Editorial law for marketing surfaces (`sites/salisauto/SITE_PLAN.md`, Arabic): every number
  carries its basis of measurement, no red or green, no exclamation marks, verb+object buttons,
  Arabic written not translated.
- The imported lines: `legacy/salis-gms` holds 73 route files and 38 server modules for domains
  the root server lacks (OBD, LPR, tracking, predictive maintenance, gamification, franchise,
  WhatsApp/SMS campaigns, LMS, kiosk, service chat, auto-reorder) plus the only ADR record of
  the strangler-fig extraction. `platform/super-app` holds the only wallet and double-entry
  ledger code and identity rails. `audits/` holds a June 2026 third-party audit (33 findings,
  P0 security items such as `AUTH_BYPASS=true` allowed in production and self-role
  escalation) whose 23 fix files were **never applied to the root server**. `apps-v2` holds the
  only Prisma-plus-RLS implementation and the `dc2tsx` design-to-TSX generator.

## 4. Contradictions, grouped, with where each side lives

Where the code settles it, the code's answer is given first.

| Topic | Code / generated docs say | Other documents say |
|---|---|---|
| **API framework** | Fastify 5 (`server/package.json`, `docs/14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md`) | Express 4.21 in `docs/architecture.md:17`, `docs/requirements/prd.md:743`, `docs/project-management/pmp/project-charter.md:188`, `docs/marketing/product-overview.md:179`, `docs/marketing/press-kit.md:317`, `docs/departments/it-technology.md:16`, `docs/certification-report.md:96`; "Express/Fastify" hedges in three more |
| **Roles** | 15 (`packages/contract/src/rbac.ts`) | 14 in `docs/system/adr/adr-005`, `adr-007`, `requirements/prd.md`, `srs.md`, `knowledge-base/reference/rbac-matrix.md`; 24 in `project/b/04_Business Plans/01_business_plan_2026.md:42` and legacy `replit.md`; 9 in `audits/FULL_AUDIT_REPORT.md`; a different role *list* altogether in `docs/management/sales-management-plan.md:296-308` |
| **Modules** | 32 (`rbac.ts`, `docs/MASTER_RBAC_MATRIX.md`) | 33 in `docs/19_SECURITY/RBAC_MATRIX.md:12` ("33 × 15 = 495", arithmetically wrong); 28 in ~50 places across `docs/system`, `requirements`, `knowledge-base`; 24 elsewhere |
| **Grant letter `x`** | export (`project/handoff/RBAC.md`, `docs/19_SECURITY/RBAC_MATRIX.md`) | delete in `docs/MASTER_RBAC_MATRIX.md:5` and `docs/knowledge-base/reference/rbac-matrix.md` |
| **Dashboard grants** | `vedx …` row in `docs/MASTER_RBAC_MATRIX.md` | `vx …` row in `docs/knowledge-base/reference/rbac-matrix.md` |
| **Screens** | 436 (`project-control/MASTER_REGISTRY.json`) | 191+ in `prd.md`, `srs.md`, `adr-001`, `adr-003`, `screen-catalog.md`; 304 in `project/handoff/README.md`; 402 in `project/b/05_…/01_solution_architecture.md`; 435 in `docs/certification-report.md` |
| **Endpoints** | 529 (`docs/17_API_INTEGRATION/API_OVERVIEW.md`) | 303 in `docs/00_DOCUMENT_CONTROL/ACRONYMS.md` (also generated); 385 in `project-control/SOURCE_RECONCILIATION.md`; 429 in `audits/FULL_AUDIT_REPORT.md` |
| **Collections / explicit split** | 66 / 171 (`API_OVERVIEW.md`) | 52 / 131 (`MASTER_ARCHITECTURE.md:56`) |
| **Tables** | 84, 80 with RLS (`docs/18_DATABASE/DATABASE_DESIGN.md`) | 68 in `docs/DATA_MODEL.md:24`; 69 / 22 RLS in `docs/MASTER_SRS.md:208`; 64 in `MASTER_ARCHITECTURE.md:46`; 76 in the audit; "320+" in legacy `replit.md` |
| **Relationships without FK** | 134 of 212 (`DOCUMENTATION_GAP_REPORT.md`) | 103 of 164 (`EXECUTIVE_SUMMARY.md:51`, `MASTER_ARCHITECTURE.md` §5.1) |
| **Lifecycles** | 27 of 28 lack transitions (`KNOWN_LIMITATIONS.md`) | 17 of 18 (`MASTER_ARCHITECTURE.md` §5.2, `EXECUTIVE_SUMMARY.md:52`) |
| **Fixture-backed screens** | 10 of 436 (`PRODUCTION_READINESS.md:36`) | "about two thirds" (`EXECUTIVE_SUMMARY.md:47`, `MASTER_ARCHITECTURE.md` §5.3); 177 wired of 436 (`PROJECT_DASHBOARD.md`) fits neither |
| **Token transport** | Bearer access token (`API_OVERVIEW.md`) | JWT in httpOnly cookies (`docs/system/adr/adr-005-jwt-httponly.md`, cited as current) |
| **API port / hashing / prefix** | 3001, Argon2, `/api/v1`, `CORS_ORIGINS` (`docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md`) | 4000, bcrypt, `/auth`, `CORS_ORIGIN` (`docs/api.md`) |
| **Drizzle version** | ^0.45 (`server/package.json`) | 0.36 in `adr-002` and `backend-architecture.md:12` |
| **Test counts** | 2,566 cases / 235 files (`TEST_CATALOG.md`) | 3,593 + 2,495 (`unification/FINAL_VERIFICATION.md`); 770 (`RELEASE_GATES.md`); 1,513 + 50 (`release-blockers.md`); 1,563 (`certification-report.md`) |
| **Hosting** | Vercel from this repository (verified live 2026-09-20, `CONSOLIDATION_2026-09-20.md` §7) | GitHub Pages as *the* host (`devops-guide.md:12`); Netlify + `netlify.toml` (`docs/DEPLOYMENT.md`, `adr-001`, `LEGAL_REVIEW_REQUIRED.md`); Fly.io/Railway/Render/Neon/Supabase (`SALIS_AUTO_EXECUTION_PLAN.md`, `deployment-plan.md`, `capacity-rollback-plan.md`); Replit/Railway/Render configs in `legacy/` and `audits/`; Hostinger only in the generated deployment doc |
| **Pricing tiers** | plan gating `STARTER / PRO / ENTERPRISE`; data model `starter / business / enterprise` (`srs.md:319`) | Starter / Professional / Enterprise (marketing, business plan); Basic / Standard / Premium (fact sheet, Bundle 7); Starter / Growth / Pro / Chain / Enterprise (numbered project plans); Enterprise "custom" vs hard-coded SAR 5,000 (`financial-plan.md:32`) |
| **Prices** | — | SAR 999 / 2,499 (marketing) vs a SAR 299–1,199 ladder (strategic plan) vs SAR 300–1,500 willingness-to-pay (`project/a/01_Strategy/02_…md:33`) |
| **Market size** | — | SAR 45B+ aftermarket, TAM SAR 311M (`project/b/…/01_business_plan_2026.md`); SAR 25–30B, 25,000 garages (strategic plan); SAR 18.5B (`project/a/01_Strategy/02_…md:18`); "85,000 garages" in older briefs |
| **Company name** | — | `SALISCO` (marketing), `Salisco` (inventory), **`saleisco.com`** (the deployed corporate domain and Vercel project); marketing copy says `salisco.com` |
| **Arabic brand name** | — | سالس أوتو only in `docs/brand-board.html:1062`; marketing Arabic copy leaves "SALISCO" in Latin script; the site line uses ساليسكو (`3a538f91`) |
| **Demo password** | `Salis-Demo-2026`, defined once in `packages/contract/src/demo.ts` (resolved 2026-09-21; before that the seeder used `salis1234` and the app and 20+ documents used `Demo@1234`, both shorter than the 12-character policy) | — |
| **Demo account domain** | `@salisauto.sa` | `admin@salisauto.com` in `training-rollout-plan.md:34` |
| **Product boundary** | root README: SALIS AUTO is the product line | `platform/super-app/README.md`: SALIS AUTO is the garage/supply backbone of a separate super app |
| **Completeness claims** | `STATUS.json` `productionReady: 0` | "Production Ready / 93.75 % complete / 104 modules / 8 phases" in `legacy/gms-design-system/README.md` and `audits/README.md`; "156+ modules / 14 phases" and "175+ modules / 320+ tables" in the same folders' `replit.md` |
| **Document counts** | 513 docs (`DOCS_INDEX.md`) | 208 (`docs/DOCS_INDEX.md`); 296 vs 370 pre-existing (manifest vs index) |
| **Bundle programme** | — | `project/salisauto_Full_20_Bundles_MasterPack/README.md` claims 20 bundles; 6 exist (7, 15, 16, 17, 18, 19) |

## 5. Stale or superseded documents (still present)

Superseded by the generated set and already classified for archive by the manifest:
`docs/api.md`, `docs/architecture.md`, `docs/MASTER_ARCHITECTURE.md`, `docs/MASTER_RBAC_MATRIX.md`,
`docs/DATA_MODEL.md`, `docs/DATABASE.md`, `docs/MASTER_SRS.md`, `docs/MASTER_GAP_REPORT.md`,
`docs/MASTER_SCOPE_REGISTRY.md`, `docs/SALIS_AUTO_MASTER_MATRIX.md`, `docs/MASTER_RELEASE_PLAN.md`,
`docs/documentation-index.md`, `docs/DOCS_INDEX.md`, the 2026-08-29 point-in-time reports
(`certification-report.md`, `registry-audit.md`, `release-blockers.md`, `pr48-reconciliation.md`,
`A11Y_AUDIT.md`, `performance-report.md`, `security-report.md`),
`docs/knowledge-base/reference/{rbac-matrix,screen-catalog,data-dictionary}.md`,
`docs/requirements/{prd,srs}.md` (13 domains / 191+ screens / 14 roles / 28 modules throughout).

Hosting-era stale: `docs/DEPLOYMENT.md`, `docs/system/adr/adr-001-react-spa.md`,
`docs/system/business-continuity.md`, `docs/management/vendor-management-plan.md`,
`docs/project-management/planning/{deployment-plan,capacity-rollback-plan}.md`,
`docs/SALIS_AUTO_EXECUTION_PLAN.md`, `docs/system/operations/{devops-guide,environment-setup}.md`,
`docs/system/adr/adr-002-pglite-dev-mode.md`.

Wrong content for its place: `apps-v2/README.md` is the Claude Design handoff text, not a
description of apps-v2 (read `apps-v2/IMPLEMENTATION.md` instead). `docs/research/` holds one
unrelated skills survey.

## 6. Duplicates that remain (content-level, not byte-identical)

Byte-identical duplicates were removed in the same PR as this document (see §7). What remains
is the same subject written several times:

- Three architecture overviews, three documentation indexes, four RBAC matrices, four
  glossaries, five data-model documents, three requirement sets, three release plans, four test
  strategies, three observability documents, five backup/DR documents.
- The diagram set three times: `docs/mermaid/`, `docs/visualizations/` (HTML),
  `docs/33_MASTER_DIAGRAM_LIBRARY/`.
- How-to guides three times: `docs/mermaid/user-flows/`, `docs/knowledge-base/how-to/`,
  `docs/enablement/how-to/`; role journeys twice; workflow docs twice by filename.
- Under `project/`, eight independently written renderings of the same corporate corpus
  (`a/ b/ c/ d/ e/ f/ g/ h/`, 193 README files between them) with five separate business plans.
- Three renderings of the company site: `site/`, `sites/salisco/`, `sites/salisco-next/`.

## 7. Repository hygiene performed alongside this review

Removed, all byte-identical to a retained copy or content-free: `project/app pages/` (306
files, a third copy of the prototypes), `project/handoff/design/` (the second copy),
`project/screens/` (210, identical to `project/spec-shots/`), `project/visuals/` (3,543
machine-named PNG fragments averaging 1.7 KB, unindexed and unreferenced),
`project/SalisAuto_KnowledgeBase_Starter/` (the empty template of the populated KB), 14
`project/2/*.md` identical to their `docs/` twins, `obsidian-starter-kit/` (a generic Obsidian
vault kit unrelated to the product), 9 zero-byte files, 2 logs, a git bundle and a tarball
that duplicated the tree beside them, 3 "(1)"-style icon copies, 6 files from the old
`salisco-site` import left under `site/`, a duplicate 14 MB video, a 1.3 MB saved browser page
of a Google AI Studio **API keys** console, a scratch note that embedded a local PostgreSQL
password, a 9 MB agent-transcript dump, shell-quoting accident files (`'`, `` `.txt ``,
`Read and follow `…`), and the harness files `.gitignore` already excluded. The prototype
that existed only in `app pages/` was kept at `project/handoff/PublicPortal.Marketplace.dc.html`.

Kept on purpose and flagged for a decision: `audits/video-series/` (145 MB of renders and
voice tracks that belong in object storage, not git), `audits/slsdb.sql` (4.4 MB pg_dump of
a live database with real user rows and password hashes — since removed from the tree;
purging it from history is an owner action, pending), `project/2/PROMO_MAX_BEST_YOU_COULD.mp4`
(6 MB), the eight overlapping `project/{a..h}` doc estates, and the docs listed in §5 and §6 (the manifest's ARCHIVE/MERGE plan is the right
instrument for those; executing it is a documentation decision, not a hygiene one).
