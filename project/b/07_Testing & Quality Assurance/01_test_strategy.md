# Test Strategy

| | |
|---|---|
| **Audience** | QA engineers, SDETs, engineering managers, release owners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_test_plan_and_coverage_matrix.md](./02_test_plan_and_coverage_matrix.md), [03_qa_checklists_and_release_gates.md](./03_qa_checklists_and_release_gates.md), `../08_Deployment & Maintenance/`, `../09_Security & Compliance/` |

## Summary

This document defines how SALIS AUTO is tested: the principles, the test pyramid, the tooling per layer, and the environments tests run in. It reconciles the codebase test strategy (Jest, Supertest, Playwright) with the QA plan in the project plan library (Vitest, Playwright, k6, Pact). Where the two disagree, the later QA plan is treated as the target state and the codebase strategy as the current state, and the difference is called out explicitly.

## Testing principles

1. **Compliance code gets the highest test density.** ZATCA e-invoicing, VAT, billing, authentication, and multi-tenant isolation are tested first and most.
2. **Tests live with the code they cover.** No separate QA repository.
3. **CI is the gate.** A failing pipeline fails the branch. There is no manual override short of a documented hotfix path.
4. **Every fixed bug becomes a regression test.** A bug is not closed until its test exists.
5. **Manual testing is reserved for what automation cannot reach.** Arabic UX nuance, real-device PWA behaviour, and payment-rail edge cases.

## Test pyramid

The codebase strategy and the QA plan describe slightly different splits. Both agree on the shape: unit-heavy, thin E2E.

| Layer | Codebase strategy (current) | QA plan (target) | Purpose |
|---|---|---|---|
| Unit | ~60% | ~70% | Business logic, services, VAT and TRN utilities, storage methods |
| Integration / API | ~30% | ~25% | Every public endpoint and every workflow through the Express app |
| E2E | ~10% | ~5% | Critical (P0) customer journeys only |

Additional layers in the target state: contract tests (Pact) for API consumers and visual-regression tests for the shared UI library.

## Tooling by layer

| Type | Current stack | Target stack | Runs |
|---|---|---|---|
| Unit | Jest + ts-jest + Testing Library | Vitest | On commit |
| Integration | Supertest against Express (session cookies, validation failures) | Vitest + test containers | On PR |
| E2E | Playwright (Cypress referenced in older docs) | Playwright | On PR + nightly |
| Visual regression | Not yet | Playwright + Chromatic-equivalent | On PR for UI |
| Accessibility | Manual WCAG 2.1 AA checks | axe-core | On PR for UI |
| Contract | Not yet | Pact | On PR for API |
| Load / performance | Ad-hoc | k6 | Before each release |
| Security | npm-audit | OWASP ZAP, Trivy, npm-audit | Nightly + on PR |
| ZATCA schema | Manual validation | xmllint + ZATCA reference schemas | On PR + nightly |
| Multi-tenant fuzz | Manual review | Custom suite | On PR for any RLS-touching change |

Coverage thresholds in the current Jest configuration are 70% for branches, functions, lines, and statements. Representative unit suites cover 15% VAT calculation, 15-digit TRN validation, and Drizzle-backed storage methods.

Discrepancy note: the codebase strategy names Jest as the unit runner; the QA plan names Vitest. The migration is treated as a roadmap item `[to confirm]`.

## Coverage targets over time

| Layer | Year 1 target | Year 2 target |
|---|---|---|
| Unit | 70% | 80% |
| Integration | 50% | 65% |
| E2E critical journeys | 100% of P0 flows | 100% of P0 plus 75% of P1 |
| Multi-tenant isolation (RLS) | 100% of tables | 100% |
| ZATCA invoice validation | 100% of generated XML against schema | 100% |

## Test environments

| Environment | Purpose | Data |
|---|---|---|
| `ci` | Ephemeral, per pipeline run | Fresh synthetic fixtures |
| `staging` | Pre-release validation of P0 journeys, visual diffs, Arabic sign-off | PDPL-cleansed snapshot refreshed weekly |
| `sandbox` | Tenant-isolated environment customers use for onboarding and training | Seeded demo garage |
| `production` | Live | Never used for testing; smoke checks only |

Rules that apply everywhere:

- No production data in dev or CI.
- Synthetic data generator produces Arabic names, Saudi plates, and realistic VINs.
- Seed scripts create design-partner-like tenants so multi-tenant paths are exercised.

## Compliance-specific testing

Compliance tests are automated and gated, not optional.

- **ZATCA Phase 2 conformance suite.** XML schema, QR TLV structure, cryptographic signature, and clearance flow, run against the Fatoora sandbox.
- **VAT correctness.** Golden-file tests across mixed rates, refunds, partial payments, zero-rated exports.
- **PDPL data-subject endpoints.** Automated access, rectification, and erasure flows.
- **Audit log immutability.** Hash-chain validation run nightly.
- **Multi-tenant isolation.** Every query scoped by `garageId`; fuzz suite attempts cross-tenant reads on every RLS-touching change.

## Manual and exploratory testing

Reserved for each release:

- Arabic UX walkthrough by a native reviewer.
- Real-device PWA testing across five device classes.
- Payment-rail dry run on a sandbox account (Mada, Apple Pay, STC Pay).
- "New owner" persona walkthrough on a fresh tenant with no prior context.
- ZATCA Fatoora portal end-to-end with the sandbox certificate.

## Test data management

- Synthetic generator for personas, vehicles, and parts.
- Weekly refresh of the PDPL-cleansed staging snapshot.
- Seeded demo accounts exist for every role; their identifiers and passwords are held in the environment and are never reproduced in documentation.
- E2E selectors use `data-testid` attributes; the frontend inventory reports 958+ such hooks.

## Open items

- Confirm the Jest to Vitest migration timeline and whether the 70% coverage threshold moves with it.
- Confirm whether Cypress is still referenced anywhere in CI or has been fully replaced by Playwright.
- Decide on the visual-regression service (Chromatic or equivalent) `[to confirm]`.
- Confirm ownership of the multi-tenant fuzz suite.
