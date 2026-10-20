# 12 — QA & Testing Plan

## 1. Testing principles

1. Compliance code (ZATCA, billing, auth, RLS) gets the highest test density.
2. Tests live with the code they cover.
3. The CI pipeline is the gate. If it fails, the branch fails.
4. Bugs are added to the test suite when fixed, not just patched.
5. Manual testing is reserved for what automation cannot reach (Arabic UX nuance, real-device PWA, payment-rail edge cases).

## 2. Test pyramid

```
        E2E (Playwright)            ~5%     critical journeys only
   API / integration tests          ~25%    every public endpoint, every workflow
        Unit tests                  ~70%    business logic, services
```

Plus contract tests (Pact) for API consumers and visual-regression tests for the UI library.

## 3. Coverage targets

| Layer | Y1 target | Y2 target |
|---|---|---|
| Unit | 70% | 80% |
| Integration | 50% | 65% |
| E2E critical journeys | 100% of P0 flows | 100% of P0 + 75% of P1 |
| RLS / multi-tenant isolation | 100% of tables | 100% |
| ZATCA invoice validation | 100% of generated XML against schema | 100% |

## 4. Critical (P0) journeys

1. Owner signs up tenant, completes onboarding, logs in next day
2. Service advisor creates a job card from a phone call
3. Technician opens the job card on mobile, attaches photos, marks complete
4. Accountant issues a B2B tax invoice — XML is signed, QR is valid, Fatoora clearance returns success
5. Accountant issues a B2C simplified invoice — XML is signed, QR is valid, batch report submits
6. Customer follows the portal link, sees status, approves quote
7. Customer pays via Mada / Apple Pay; payment reconciles to the invoice
8. Owner runs end-of-day cash report; numbers match invoices and payments

## 5. Test types and tooling

| Type | Tool | When |
|---|---|---|
| Unit | Vitest | On commit |
| Integration | Vitest + test containers | On PR |
| E2E | Playwright | On PR + nightly |
| Visual regression | Playwright + Chromatic-equivalent | On PR for UI |
| Accessibility | axe-core | On PR for UI |
| Contract tests | Pact | On PR for API |
| Load / perf | k6 | Before each release + ad-hoc |
| Security | OWASP ZAP, Trivy, npm-audit | Nightly + on PR |
| Schema validation (ZATCA) | xmllint + ZATCA reference schemas | On PR + nightly |
| Multi-tenant fuzz | Custom test suite | On PR for any RLS-touching change |

## 6. Manual / exploratory testing

- Arabic UX walkthrough (native reviewer) per release
- Real-device PWA testing across 5 device classes
- Payment-rail dry run on a sandbox account per release
- "New owner" persona walkthrough — fresh tenant, no prior context
- ZATCA Fatoora portal end-to-end with the sandbox certificate

## 7. Environments

Refer to plan 04 for the full environment list. Test-specific notes:

- `ci` is ephemeral; tests run against fresh fixtures.
- `staging` mirrors prod data structure with PDPL-cleansed copies; QA validates pre-release here.
- `sandbox` is the tenant-isolated env customers use; QA validates the customer onboarding flow here.

## 8. Release qualification

Every release qualifies through:

1. CI green on the release tag
2. P0 journeys green in staging
3. Visual regression delta reviewed
4. Manual Arabic UX sign-off
5. ZATCA portal end-to-end on sandbox cert
6. Performance regression check (no P95 latency degradation > 10%)
7. Security scan: zero high; medium triaged
8. Release notes published (Arabic + English)

## 9. Bug lifecycle

- Sev-1 (data corruption, billing wrong, ZATCA invalid) — hotfix in 24 h
- Sev-2 (workflow broken, multi-step workaround required) — fix in next release
- Sev-3 (cosmetic, edge case) — backlog with prioritization
- All bugs get a regression test before closing

## 10. Defect KPIs

| KPI | Target |
|---|---|
| Sev-1 defects per release | 0 |
| Sev-2 defects per release | <= 2 |
| Mean time to detect (Sev-1) | < 1 h post-release |
| Mean time to fix (Sev-1) | < 8 h |
| Defect-escape rate (bugs in prod / total bugs found) | < 5% |
| Flaky-test rate | < 1% |

## 11. Test data management

- Synthetic data generator for personas, vehicles, parts (Arabic names, Saudi plates, realistic VINs)
- PDPL-cleansed staging snapshot refreshed weekly
- No production data in dev / CI
- Seed scripts for design-partner-like tenants

## 12. Compliance-specific test plan

- ZATCA Phase-2 conformance suite (XML schema, QR TLV, signature, clearance) — automated, gated
- VAT calculation correctness — golden-file tests across edge cases (mixed rates, refunds, partial payments)
- PDPL data-subject endpoints — automated rights flow (access, rectification, erasure)
- Audit log immutability — hash chain validation tested nightly

## 13. Release cadence and risk

- Hotfix release: any time
- Minor release: every 2 weeks
- Major release: every 4 weeks
- Heightened-risk releases (billing, ZATCA, RLS): require a Friday-eve pre-release smoke test plus rollback plan

## 14. Continuous improvement

- Test failures > 2 weeks old get triaged in the engineering review
- Test suite latency tracked; if > 15 min on PR, optimisation is prioritised
- Post-incident: every Sev-1 / Sev-2 adds a test
- Quarterly: prune obsolete tests
