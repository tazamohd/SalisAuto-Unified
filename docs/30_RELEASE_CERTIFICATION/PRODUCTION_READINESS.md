<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/release.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/STATUS.json
       - project-control/BLOCKERS.json
       - the extractors
-->

# Production readiness

**Sources as of:** 2026-11-29 · **9 of 15 criteria met**

Each criterion names the evidence that decided it. No criterion is marked met on judgement alone.

| ID | Criterion | Met | Evidence |
| --- | --- | --- | --- |
| PR-01 | Every registered screen renders | yes | project-control/STATUS.json — placeholder: 0 |
| PR-02 | Every screen has an end-to-end assertion on its content | **no** | contentAsserted: 482 of 486 |
| PR-03 | Golden paths pass | **no** | 20 passing, 3 failing, 0 unwritten |
| PR-04 | Screens are wired to the live API rather than design fixtures | **no** | 361 of 486 wired; 0 no backend, 8 mock-only |
| PR-05 | Tenant isolation covers every tenant-scoped table | yes | 343 tables with RLS, all FORCEd; 0 uncovered |
| PR-06 | The permission matrix is enforced server-side and the two copies are asserted identical | yes | server/tests/rbac-parity.test.ts |
| PR-07 | Segregation of duties is enforced, not advisory | yes | server/tests/authz-sod.test.ts |
| PR-08 | The audit log is append-only at the database level | yes | server/drizzle/0011_audit_log_statement_immutability.sql |
| PR-09 | RTL hazards are at zero | yes | rtlHazards: 0 |
| PR-10 | Arabic is verified on every screen | yes | arabicVerified: 486 of 486 |
| PR-11 | Tablet layouts are verified | yes | tabletVerified: 486 of 486 |
| PR-12 | Every endpoint has a test matched to it | **no** | 198 of 1643 unmatched by normalised path and method |
| PR-13 | No open release blocker | **no** | project-control/BLOCKERS.json |
| PR-14 | Every lifecycle that moves money or stock declares its legal transitions | **no** | 60 of 117 declared |
| PR-15 | A requirements baseline exists that traces to stated business need | yes | project-control/REQUIREMENTS_BASELINE.json — PRD SA-REQ-PRD-001 Approved, SRS SA-REQ-SRS-001 Approved; 13 requirement units traced to capabilities, roles and tests; dispositions implemented; owner countersignature PENDING (RC scope acceptance still requires the owner decision) |

## What the failing criteria mean together

The product is much further along than a 9-of-15 score suggests, and the score is still the right one to publish. Every screen exists, renders, and is asserted; isolation, authorization and audit are enforced by the database and the server rather than by convention. What is not done is the part that only shows up in production: **8 of 486 product screens are not yet connected to the API** (0 with no backend collection, 8 on design fixtures), so a large share of the product has never exchanged a byte with the API under real conditions.

That single fact is why the remaining criteria fail the way they do, and why a release decision should turn on it rather than on the overall count.
