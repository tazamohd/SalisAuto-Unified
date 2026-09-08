# QA Strategy

| | |
|---|---|
| **Audience** | QA engineers, developers, engineering leads, release managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_test_cases_by_module.md](02_test_cases_by_module.md) · [03_bug_triage_and_release_criteria.md](03_bug_triage_and_release_criteria.md) · [../02_Project_Management_and_Strategy/01_project_management_methodology.md](../02_Project_Management_and_Strategy/01_project_management_methodology.md) · [../08_Deployment_Maintenance_DevOps/01_cicd_pipeline.md](../08_Deployment_Maintenance_DevOps/01_cicd_pipeline.md) |

## Summary

This document sets the testing principles, pyramid, coverage targets, tooling, environments, test-data rules, and compliance-specific test plan for SALIS AUTO. It reconciles the planning-era QA plan (Vitest, Playwright, Pact, k6) with the tooling recorded in the production QA reports (Jest, Supertest, Playwright or Cypress) and records the production-readiness timeline through January 2026.

## Testing principles

1. Compliance code (ZATCA, billing, authentication, tenant isolation) receives the highest test density.
2. Tests live with the code they cover.
3. The CI pipeline is the gate; a failing pipeline fails the branch.
4. Every fixed bug adds a regression test before closing.
5. Manual testing is reserved for what automation cannot reach: Arabic UX nuance, real-device PWA behaviour, payment-rail edge cases.

## Test pyramid and coverage

| Layer | Share of effort | Coverage target (Year 1 / Year 2) |
|---|---|---|
| Unit | ~60 to 70% | 70% / 80% branches, functions, lines, statements |
| Integration and API | ~25 to 30% | 50% / 65%; every public endpoint and workflow |
| End to end | ~5 to 10% | 100% of P0 journeys; add 75% of P1 in Year 2 |
| Tenant isolation | | 100% of tenant-scoped tables |
| ZATCA XML validation | | 100% of generated XML against the reference schema |

Contract tests for API consumers and visual-regression tests for the UI library supplement the pyramid. The PRD sets unit coverage at 80% or better and UAT pass rate at 85% or better.

## Tooling

| Type | Tool | When it runs |
|---|---|---|
| Unit | Jest with ts-jest and Testing Library (planning docs also specify Vitest) | On commit |
| Integration | Supertest against the Express app; test containers | On PR |
| End to end | Playwright (Cypress referenced in older reports) | On PR and nightly |
| Visual regression | Playwright snapshots | On PR for UI changes |
| Accessibility | axe-core | On PR for UI changes |
| Contract | Pact | On PR for API changes |
| Load and performance | k6 | Before each release and ad hoc |
| Security | OWASP ZAP, Trivy, npm audit | Nightly and on PR |
| ZATCA schema validation | xmllint with ZATCA reference schemas | On PR and nightly |
| Multi-tenant fuzzing | Custom suite | On PR for any isolation-touching change |

Unit coverage thresholds are enforced in the Jest configuration. Representative unit suites cover 15% VAT calculation, 15-digit TRN validation, and storage-layer methods. Integration suites exercise authenticated session cookies and validation failures.

## Critical (P0) journeys

1. Owner signs up a tenant, completes onboarding, logs in the next day.
2. Service advisor creates a job card from a phone call.
3. Technician opens the job card on mobile, attaches photos, marks it complete.
4. Accountant issues a B2B tax invoice: XML signed, QR valid, Fatoora clearance succeeds.
5. Accountant issues a B2C simplified invoice: XML signed, QR valid, batch report submitted.
6. Customer follows the portal link, sees status, approves the quote.
7. Customer pays via Mada or Apple Pay; payment reconciles to the invoice.
8. Owner runs the end-of-day cash report; numbers match invoices and payments.

## Manual and exploratory testing

- Arabic UX walkthrough by a native reviewer every release.
- Real-device PWA testing across five device classes.
- Payment-rail dry run on a sandbox account every release.
- "New owner" persona walkthrough on a fresh tenant.
- ZATCA Fatoora portal end to end with the sandbox certificate.

## Environments and test data

`ci` is ephemeral with fresh fixtures; `staging` mirrors production structure with a PDPL-cleansed snapshot refreshed weekly; `sandbox` is the tenant-isolated environment customers use and where onboarding flows are validated. No production data reaches dev or CI. A synthetic generator produces Arabic names, Saudi plates, and realistic VINs; seed scripts create design-partner-like tenants. The demo environment carries 6,250+ seeded records and 70 staff users. Seeded credentials for QA accounts are documented in the QA reports and never in this handbook.

## Compliance-specific test plan

| Area | Tests |
|---|---|
| ZATCA Phase 2 | Automated conformance suite: XML schema, QR TLV, signature, clearance; gated in CI |
| VAT | Golden-file tests across mixed rates, refunds, partial payments |
| PDPL | Automated data-subject rights flows: access, rectification, erasure |
| Audit log | Nightly hash-chain immutability validation |

## Production-readiness timeline

| Date | Checkpoint | Result |
|---|---|---|
| 17 Oct 2025 | Review summary | 0 TypeScript errors, 200+ endpoints without duplicates, architect sign-off |
| 17 Oct 2025 | End-to-end run | 36 of 36 modules passed; approved for deployment |
| 19 Oct 2025 | Bug-fix milestone | Two critical TanStack Query issues fixed (query-key flattening produced malformed URLs) |
| 26 Dec 2025 | Comprehensive test report | 156+ modules, 320+ tables; overall health 78% (Auth 100%, Core APIs 72%, Schema 85%, UI 95%, AI accessibility 100%, Security 98%); three critical API bugs and 17 missing routes surfaced |
| 7 Jan 2026 | System check | 246 unique routes, 215 tested over HTTP, zero 404s and zero 500s; only minor cleanup remaining |

Frontend inventory at the December check: 249 page components, 834 buttons, 150+ forms, 500+ cards, 100+ tables, 958+ `data-testid` hooks. Performance observed: page load under 2 s average, API under 500 ms average, with one slow HR endpoint flagged at about 1.5 s.

## Continuous improvement

- Test failures older than two weeks are triaged in the engineering review.
- If the PR suite exceeds 15 minutes, optimisation is prioritised.
- Every Sev-1 or Sev-2 incident adds a test.
- Obsolete tests are pruned quarterly.
- Flaky-test rate target under 1%.

## Open items

- Confirm the single unit-test runner in use (Jest versus Vitest) `[to confirm]`.
- Confirm whether Cypress remains in use alongside Playwright.
