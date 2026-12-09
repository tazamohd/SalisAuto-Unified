# Executive summary

**Status:** NORMATIVE · **Owner:** Product owner · **Audience:** executives, sponsors, incoming team members, agents · **Last reviewed:** 2026-12-09 against branch `claude/affectionate-clarke-2xajhj`

If you read one document about SALIS AUTO, read this one. It answers what the product is, what state it is in, and what would have to be true before it ships.

## What SALIS AUTO is

A multi-tenant workshop management system for the Saudi automotive aftermarket. One deployment serves many garages; each garage is an organization, and organizations run branches.

It covers the operation end to end: booking and check-in, diagnosis and estimating, customer approval, the job card through the workshop, quality control, parts and procurement, invoicing under ZATCA VAT rules, payment and accounting, plus CRM, HR and payroll, insurance and loan workflows. Four portals face outward — customer, technician, supplier and procurement — alongside a kiosk, a call-centre console, a customer mobile app and a public website.

## Why it exists

Independent Saudi workshops run on paper job cards, a spreadsheet for parts, and WhatsApp for customer approval. The costs of that are specific: a job card that cannot be found, a part reserved twice, an estimate approved verbally and disputed at collection, a VAT return assembled by hand.

Seven objectives follow from that, and every capability in the product traces to one of them:

| Objective | Benefit |
|---|---|
| Increase workshop throughput | More jobs completed per bay per day |
| Protect parts and labour margin | Cost visibility and controlled procurement |
| Shorten the cash cycle | Faster invoicing, fewer unpaid balances |
| Retain customers | Repeat service revenue |
| Use technician capacity well | Utilisation and scheduling |
| Give owners operational visibility | Decisions made on current numbers |
| Keep financial control auditable | Approvals, segregation of duties, an audit trail |

The full mapping of objectives to capabilities to endpoints, screens and tests is in the [business capability map](../07_BUSINESS_ANALYSIS/BUSINESS_CAPABILITY_MAP.md).

## What exists today

Measured from source, not estimated — and deliberately not repeated as a list of numbers here, because a count written into prose goes stale the next time a route or a table is added.

The live figures are in [the documentation status](../00_DOCUMENT_CONTROL/DOCUMENTATION_STATUS.md), which is regenerated from the schema, the routers, the permission matrix and the spec files on every run of `node tools/docs/generate.mjs`. In shape: a few hundred tables, well over a thousand endpoints, a permission matrix of a few dozen modules against fifteen roles, several hundred screens, and a test suite of over ten thousand cases.

## What is genuinely strong

**The security model is enforced by the database and the server, not by convention.** Tenant isolation is a row-level-security policy that fails closed — a connection with no request context reads nothing — and it is `FORCE`d, so even the table owner is subject to it. The permission matrix exists once and both sides read it; a test asserts the two copies are identical rather than similar. Segregation of duties is enforced, not advisory: the person who raised a document cannot approve it, and a technician cannot pass quality control on their own repair. The audit log rejects `UPDATE` and `DELETE` at the database level, for everyone.

**Money is structurally protected.** Every money value is an integer count of halalas in a `bigint` column. Totals are computed server-side; a client-supplied total is never trusted. Rounding happens once, not per line.

**The product surface is complete, asserted and backed.** Every registered screen renders, and every one has an end-to-end test asserting its *content* rather than merely that its route resolves. No screen is left without a backend: the gap of capabilities that could only show an empty state, which stood at 115 in October, is closed. Arabic and tablet layouts are verified on every screen, and RTL hazards are at zero.

## What is not done

**All twenty-three golden paths now pass, on desktop and at phone width, and there is no open release blocker.** The last three failures — customer estimate approval, the customer portal and the kiosk — were fixed and recorded on 30 November, which closed BLK-013. Live status is in [golden paths](../10_SCENARIOS_USE_CASES/GOLDEN_PATHS.md).

The two core MVP journeys now also run against real persisted data. They are the car owner from sign-up to a paid visit (GP-MVP-01) and the shop floor from booking to parts issue (GP-MVP-02). Both pass in the live lane, which uses a real API, Postgres and row-level security, on desktop and on a phone in Arabic. The walk found five product gaps and fixed them, and lists the rest. These runs were on a local live stack, not staging. See [Sprint 6 certification](../../project-control/mvp/SPRINT_6_GP_MVP_CERTIFICATION.md).

What remains:

- **Staging has never come up.** The VPS deployment, database setup and backup/restore drill are all written (`deploy/staging/`, `.github/workflows/deploy-api-staging.yml`, `staging-*.yml`), but every run so far has failed at start-up, before any step executed — the GitHub Actions account problem recorded in [DEF-091](../29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md). Until one run succeeds there is no evidence that the system deploys, restores or recovers. The code is ahead of the proof.
- **New lifecycles have not been classified.** The lifecycles reviewed in October that move money or stock all declare their legal transitions and the server enforces them. Since then the code has grown lifecycles that list their states but no transitions, and about twenty of them have not yet been assessed for whether they move money or stock. Until each is either given a transition table or classified as not touching money or stock, readiness criterion PR-14 stays unmet. The list is in [state machines](../12_UML_BPMN_MODELS/STATE_MACHINES.md), each marked `UNASSESSED`.
- **Endpoint-to-test matching is not complete.** A minority of endpoints has no spec file naming its path — over-reported by indirect coverage, but still the number to drive to zero before claiming every endpoint is exercised.
- **The release-gate record is out of date.** It was last run on 22 November, before the golden-path fixes, so it still reports three failing gates: two of them (no critical golden-path failure, no broken critical mobile workflow) on golden-path results that have since gone green, and the third (no major data-loss path) on a handful of server tests that failed in that run. The gate runner needs the server suite and a database, so it has to be re-run on a machine that has both before the gate record can be relied on. See [release gates](../30_RELEASE_CERTIFICATION/RELEASE_GATES.md).

**Settled since the last review:** the foreign-key position. Most relationships are still naming-convention links rather than database constraints, and [ADR-009](../31_ARCHITECTURE_DECISIONS/ADR_009_FOREIGN_KEY_POSITION.md) (accepted) records when a constraint is required and why the rest are not.

The full list, with evidence for each, is in [production readiness](../30_RELEASE_CERTIFICATION/PRODUCTION_READINESS.md). Its count of criteria met is generated, not maintained by hand, so it is not repeated here.

## What this documentation set can and cannot tell you

Every factual document here is generated from the implementation and diffed on every check, so it cannot drift from the code without breaking the build. That makes it reliable about *what the system does*.

It cannot by itself tell you whether the system does what the business asked for — that answer lives in the [requirements baseline](../../project-control/REQUIREMENTS_BASELINE.json) — the stated business need, then functional and non-functional requirement units taken from the approved PRD and SRS — traced through objectives to capabilities in the [traceability matrix](../09_SYSTEM_ANALYSIS/REQUIREMENTS_TRACEABILITY_MATRIX.md). The needs are stated; the product owner's countersignature is still open, and the requirements catalogue remains reverse-engineered from the implementation, saying so on every row.

Market sizing, pricing and financial projections are likewise absent rather than estimated. Anything of that kind is marked `RESEARCH_REQUIRED`; nothing in this set fabricates a figure to fill the space.

## What would have to be true to ship

1. The release gates re-run on current code, with the server suite green, so the gate record matches the golden-path record.
2. One successful staging deployment on the VPS and one successful backup/restore drill against it, so the deploy and recovery claims have evidence. That first needs CI runs to start again (DEF-091; a self-hosted runner on the VPS is the prepared route).
3. Every `UNASSESSED` lifecycle either given a transition table or classified as not moving money or stock.
4. Endpoint test coverage driven to every endpoint.
5. The requirements baseline countersigned by the product owner, so "does it do what was asked" carries a signature.

## Where to go next

| You are | Read |
|---|---|
| An executive | This document, then [production readiness](../30_RELEASE_CERTIFICATION/PRODUCTION_READINESS.md) |
| A product owner | The [business capability map](../07_BUSINESS_ANALYSIS/BUSINESS_CAPABILITY_MAP.md) |
| An architect | [Master architecture](../14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md), then the [C4 model](../15_C4_ARCHITECTURE_DIAGRAMS/C4_MODEL.md) |
| An engineer | The [API overview](../17_API_INTEGRATION/API_OVERVIEW.md) and the [entity catalogue](../13_DATA_MODELING/ENTITY_CATALOG.md) |
| An auditor | The [RBAC matrix](../19_SECURITY/RBAC_MATRIX.md) and [tenant isolation](../19_SECURITY/TENANT_ISOLATION.md) |
| Anyone about to rely on these documents | The [gap report](../00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md) |
