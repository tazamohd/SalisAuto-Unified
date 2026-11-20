# Executive summary

**Status:** NORMATIVE · **Owner:** Product owner · **Audience:** executives, sponsors, incoming team members, agents

If you read one document about SALIS AUTO, read this one. It answers what the product is, what state it is in, and what would have to be true before it ships.

## What SALIS AUTO is

A multi-tenant workshop management system for the Saudi automotive aftermarket. One deployment serves many garages; each garage is an organization, and organizations run branches.

It covers the operation end to end: booking and check-in, diagnosis and estimating, customer approval, the job card through the workshop, quality control, parts and procurement, invoicing under ZATCA VAT rules, payment and accounting, plus CRM, HR and payroll, insurance and loan workflows, and fleet contracts and invoicing for fleet customers. Four portals face outward — customer, technician, supplier and procurement — alongside a fleet portal, a kiosk, a call-centre console, a customer mobile app and a public website.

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

The live figures are in [the documentation status](../00_DOCUMENT_CONTROL/DOCUMENTATION_STATUS.md), which is regenerated from the schema, the routers, the permission matrix and the spec files on every run of `node tools/docs/generate.mjs`. In shape: hundreds of tables, over fifteen hundred endpoints, a permission matrix of 38 modules against 15 roles, several hundred screens, and a test suite in the thousands of cases.

## What is genuinely strong

**The security model is enforced by the database and the server, not by convention.** Tenant isolation is a row-level-security policy that fails closed — a connection with no request context reads nothing — and it is `FORCE`d, so even the table owner is subject to it. The permission matrix exists once and both sides read it; a test asserts the two copies are identical rather than similar. Segregation of duties is enforced, not advisory: the person who raised a document cannot approve it, and a technician cannot pass quality control on their own repair. The audit log rejects `UPDATE` and `DELETE` at the database level, for everyone.

**Money is structurally protected.** Every money value is an integer count of halalas in a `bigint` column. Totals are computed server-side; a client-supplied total is never trusted. Rounding happens once, not per line.

**The product surface is complete and asserted.** Every registered screen renders, and every one has an end-to-end test asserting its *content* rather than merely that its route resolves. Twenty-three golden paths pass. RTL hazards are at zero.

## What is not done

**No screen reads a design fixture or names a missing backend collection — but only 352 of 471 registered screens are data-backed.** The other 119 read no collection by design: 62 content-only screens (auth, public, identity and native-build pages with no collection to read), 28 reference-only design-system surfaces, and 29 waiting on an external service. "Reads no collection by design" is a scope statement rather than a defect, but it means those screens have never exchanged a byte with the API, and no release decision should be taken without that in view. The exact figures are in [the project dashboard](../04_PROJECT_MANAGEMENT/PROJECT_DASHBOARD.md), which is generated.

Three other gaps matter:

- **Endpoint-to-test matching is not complete.** 194 of 1541 endpoints have no spec file naming their path — over-reported by indirect coverage, but still the number to drive to zero before claiming every endpoint is exercised.
- **Release evidence is older than the code it would certify.** The checked-in release-gate record is dated 2026-10-27 and decided 4 gates PASS, 3 FAIL and 7 UNCHECKABLE, with `certifiable: false`; the server suite has never run against a database in the certification environment; the recorded backup/restore drill ran against a local database rather than a production host; and staging's database secrets are malformed (DEF-092). The code is ahead of the proof, and the proof on file predates hundreds of commits.
- **Referential integrity is partly in the database, by recorded decision.** Most relationships (442 of 855) are naming-convention links with no constraint behind them. The foreign-key position is settled in [ADR-0009](../31_ARCHITECTURE_DECISIONS/ADR_009_FOREIGN_KEY_POSITION.md): the money/stock and ownership constraint migrations (0141, 0142) are checked in and add their constraints `NOT VALID` — the orphan report and `VALIDATE CONSTRAINT` pass over a real database remain an operator follow-up.

The full list, with evidence for each, is in [production readiness](../30_RELEASE_CERTIFICATION/PRODUCTION_READINESS.md) — **12 of 15 criteria are met**, and the number is generated, not maintained by hand.

## What this documentation set can and cannot tell you

Every factual document here is generated from the implementation and diffed on every check, so it cannot drift from the code without breaking the build. That makes it reliable about *what the system does*.

It cannot by itself tell you whether the system does what the business asked for — that answer lives in the [requirements baseline](../../project-control/REQUIREMENTS_BASELINE.json), thirteen requirement units and five non-functional units each quoting the workspace document that states them, traced through objectives to capabilities in the [traceability matrix](../09_SYSTEM_ANALYSIS/REQUIREMENTS_TRACEABILITY_MATRIX.md). The needs are stated; the product owner's countersignature is still open, and the requirements catalogue remains reverse-engineered from the implementation, saying so on every row.

Market sizing, pricing and financial projections are likewise absent rather than estimated. Anything of that kind is marked `RESEARCH_REQUIRED`; nothing in this set fabricates a figure to fill the space.

## What would have to be true to ship

1. The open release blockers closed (BLK-006, BLK-009, BLK-010 on 2026-11-18) and a fresh release-gate run at the exact release commit — with the server suite actually run against a database — so the gate record certifies the tree it is filed against, not an ancestor.
2. Endpoint test coverage driven to every endpoint, and the server suite producing certification artefacts in CI.
3. The database-level integrity work finished in the environment: the orphan report and `VALIDATE CONSTRAINT` pass of migrations 0141/0142 run clean on the production database, not just on seed data.
4. Staging repaired (DEF-092) and a backup/restore drill executed against a production-shaped host, so the recovery claim has production evidence; monitoring and alerts observed firing in that environment.
5. Provider readiness made real: the CNTXT contract signed, Unifonic's KSA residency and CST claims obtained in writing, the non-KSA sub-processors replaced or given a recorded lawful-transfer basis, and the stack configured and exercised — the owner's 2026-11-12 selection is none of contracted, verified, configured, deployed or tested.
6. The requirements baseline countersigned by the product owner and the MVP scope accepted or amended, so "does it do what was asked" carries a signature.
7. The owner's written go-live authorization, recorded after the above — not before.

## Where to go next

| You are | Read |
|---|---|
| An executive | This document, then [production readiness](../30_RELEASE_CERTIFICATION/PRODUCTION_READINESS.md) |
| A product owner | The [business capability map](../07_BUSINESS_ANALYSIS/BUSINESS_CAPABILITY_MAP.md) |
| An architect | [Master architecture](../14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md), then the [C4 model](../15_C4_ARCHITECTURE_DIAGRAMS/C4_MODEL.md) |
| An engineer | The [API overview](../17_API_INTEGRATION/API_OVERVIEW.md) and the [entity catalogue](../13_DATA_MODELING/ENTITY_CATALOG.md) |
| An auditor | The [RBAC matrix](../19_SECURITY/RBAC_MATRIX.md) and [tenant isolation](../19_SECURITY/TENANT_ISOLATION.md) |
| Anyone about to rely on these documents | The [gap report](../00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md) |
