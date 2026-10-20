# Test Pyramid Strategy — Unit/Integration/E2E Balance, Test Data, and Flake Elimination

**Document type:** Engineering practice deep dive
**Audience:** All product engineers, QA engineers, platform engineers, engineering managers, SRE
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/22_release_engineering.md`

---

## Executive Summary

The test pyramid is the heuristic that organises SalisAuto's testing investment — many fast, narrow tests at the base; fewer, slower, wider tests at the top. Done well, the pyramid catches defects close to where they were introduced, gives engineers fast feedback, and produces a CI signal that is trusted. Done badly, it inverts into an ice-cream cone of slow, flaky end-to-end tests that nobody trusts and everybody works around. This document specifies SalisAuto's pyramid composition (the target ratios and the rationale), the test-data management practice that keeps tests deterministic at scale, the snapshot-testing discipline that prevents snapshot rot, the flaky-test elimination protocol that treats flakes as P2 incidents, and the coverage targets that distinguish "useful coverage" from "vanity coverage." It is written for the senior engineer who writes tests daily and for the engineering manager who must defend the testing budget against feature pressure.

---

## Table of Contents

1. Why the Pyramid Is the Right Mental Model
2. The SalisAuto Pyramid Composition
3. Unit Tests — Speed, Isolation, and Coverage
4. Integration Tests — The Hardest Tier to Get Right
5. End-to-End Tests — Few, High-Value, Reliable
6. Test Data Management
7. Snapshot Testing — Discipline and Rot
8. Flaky Test Elimination
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why the Pyramid Is the Right Mental Model

The test pyramid, formalised by Mike Cohn in *Succeeding with Agile* (2009), is now decades-old wisdom — and like much decades-old wisdom, it is widely cited and frequently violated. The pyramid says: have many fast, narrow tests (unit tests) at the base; some integration tests in the middle; few end-to-end tests at the top.

The argument is straightforward. The cost of a test (to write, to run, to maintain) and the breadth of what it covers are inversely related to how fast and how reliable it is. A unit test is cheap, fast, and reliable, but it tells you little about whether the system as a whole works. An end-to-end test tells you the whole system works, but it is slow, expensive to maintain, and prone to false positives. The pyramid's prescription is to lean on the cheap tier and reserve the expensive tier for the cases that matter most.

The anti-pattern is the "ice cream cone" — few unit tests, some integration tests, and a fat layer of slow flaky E2E tests at the top. The team that lands here has slow CI, untrusted signal, and tests that detect failures hours after they were introduced rather than seconds. SalisAuto's previous engineering org was firmly in ice-cream-cone territory in 2024; the migration toward a true pyramid was a Q3 2025 initiative.

The principles guiding the practice:

- **Tests are infrastructure.** They are not a project that ends; they evolve with the code.
- **Fast feedback is the goal, not coverage percentage.** A 60% unit-test suite that runs in 90 seconds is more valuable than a 95% suite that runs in 30 minutes.
- **Every test must justify its tier.** The right test for the case — not the easy test for the engineer.
- **Flakes are bugs.** A test that fails 1 in 100 runs is broken; do not retry, fix.
- **Tests are read more than written.** Optimise for the reader six months from now.

## 2. The SalisAuto Pyramid Composition

### 2.1 The Target Composition

SalisAuto's target distribution, measured in test count:

```
                  ┌─────────────────────┐
                  │   E2E tests (~50)   │  2%
                  └─────────────────────┘
              ┌───────────────────────────────┐
              │  Integration tests (~400)     │  17%
              └───────────────────────────────┘
        ┌─────────────────────────────────────────────┐
        │       Unit tests (~2000+)                   │  81%
        └─────────────────────────────────────────────┘
```

The percentages are not strict — they are observed outcomes of healthy engineering, not goals to enforce. What matters is:

- The unit-test suite must run in under 90 seconds in CI.
- The integration-test suite must run in under 8 minutes in CI.
- The E2E suite must run in under 12 minutes in CI.
- The total CI feedback time must be under 15 minutes on a typical PR.

### 2.2 The Total CI Time Budget

The PR pipeline runs:

```
Stage 1 (parallel, ~2 minutes):
  - lint
  - typecheck
  - unit tests
  - bundle size check

Stage 2 (parallel, ~8 minutes):
  - integration tests
  - contract tests (PactJS)
  - migration test
  - security scan (Snyk)

Stage 3 (parallel, ~12 minutes):
  - E2E tests (Playwright)
  - visual regression (Percy)
  - performance regression
```

Total wall-clock: ~13 minutes from PR open to green.

### 2.3 The "Right Test for the Case" Heuristic

When an engineer writes a test for a new feature, the question is "what is the cheapest tier that gives me confidence?" A pure function over data: unit test. A function that depends on the database: integration test (or a unit test with the database mocked, depending on the case). A workflow that crosses the frontend, the API, and a third-party integration: E2E test, but only for the critical path.

The default direction is to push tests down the pyramid — write the unit test first, write the integration test only if the unit test cannot give the right confidence, write the E2E test only for the workflows where the user's journey itself is what's being verified.

## 3. Unit Tests — Speed, Isolation, and Coverage

### 3.1 What Counts as a Unit Test

SalisAuto's definition: a unit test runs in under 100ms, has no I/O, depends on no external services, and exercises a single module's behaviour. Tests that take longer or depend on the database are integration tests, even if they look like unit tests structurally.

The 100ms ceiling matters. The unit-test suite has thousands of tests; if each is 200ms, the suite is half an hour.

### 3.2 The Tool — Vitest

Vitest replaced Jest in Q3 2025. The migration cut the unit suite runtime from 4 minutes to 78 seconds; the savings come from Vitest's worker model and esbuild-based transform pipeline.

The Vitest configuration enforces:

- Each test file runs in a worker; workers parallelise across cores.
- Coverage is collected via V8 (faster than Istanbul).
- Snapshots are stored in `__snapshots__/` adjacent to test files.

### 3.3 The Test Authoring Standards

```typescript
// services/api/src/invoices/totals.test.ts
import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotal } from './totals';

describe('calculateInvoiceTotal', () => {
  it('sums line items with VAT applied per line', () => {
    const lines = [
      { quantity: 2, unitPrice: 100, vatRate: 0.15 },
      { quantity: 1, unitPrice: 50,  vatRate: 0.15 },
    ];
    expect(calculateInvoiceTotal(lines)).toEqual({
      subtotal: 250,
      vat: 37.5,
      total: 287.5,
    });
  });

  it('returns zero totals for an empty invoice', () => {
    expect(calculateInvoiceTotal([])).toEqual({
      subtotal: 0, vat: 0, total: 0,
    });
  });

  it('handles fractional currency with banker rounding', () => {
    // Specific to ZATCA's rounding rule (half-to-even)
    const lines = [{ quantity: 1, unitPrice: 0.125, vatRate: 0.15 }];
    const total = calculateInvoiceTotal(lines);
    expect(total.subtotal).toBe(0.12); // not 0.13 (half-to-even)
  });
});
```

The team's authoring guide:

- **Names describe behaviour, not method.** `'sums line items with VAT applied per line'` not `'calculateInvoiceTotal works'`.
- **One assertion per behaviour.** Multiple `expect()` calls are allowed if they verify the same logical behaviour.
- **Arrange-Act-Assert structure.** Visually clear in the test body.
- **No setup that hides intent.** A `beforeEach` that sets up the world makes tests hard to read; prefer inline setup.

### 3.4 Coverage Targets

The coverage target is 80% line coverage for new code (enforced in CI), 70% overall. Coverage is reported but not gated for legacy modules.

The team's view on coverage: it is a leading indicator, not a goal. A module at 95% line coverage can still be untested in the cases that matter; a module at 60% can be well-tested if the right behaviours are covered. The team treats coverage as a heat map showing where attention is needed, not a target to optimise.

The CI bot comments on every PR with the coverage delta:

> **Coverage:** 81.4% (was 81.1%, +0.3%). New code coverage: 92%. Passing.

### 3.5 The "Don't Test the Framework" Rule

The team writes no unit tests for:

- Trivial getters/setters.
- Framework-provided behaviour (Drizzle ORM, Hono router, Hookform's validation — all are tested by their authors).
- Pure data DTOs (no logic).

These tests add lines to the suite without adding signal.

## 4. Integration Tests — The Hardest Tier to Get Right

### 4.1 What Counts as an Integration Test

An integration test exercises a real database, a real Redis, a real queue — but stubs third-party HTTP calls (Stripe, ZATCA, OpenAI). The integration test verifies that the application's components work together with their actual dependencies.

The boundary at the third-party HTTP call is deliberate: the team has no ability to make Stripe behave deterministically in CI, and tests that call the real Stripe become flaky, slow, and expensive.

### 4.2 The Test Database

Each CI job spins up its own Postgres via Docker. The job runs all migrations to bring the schema to current, then runs the integration tests. After each test, the test framework truncates the affected tables (not the whole schema) for isolation.

```typescript
beforeEach(async () => {
  await db.execute('TRUNCATE invoices, invoice_lines RESTART IDENTITY CASCADE');
});

it('persists an invoice with its line items', async () => {
  const invoice = await invoiceService.create({
    customerId: 'cust_123',
    lines: [
      { description: 'Oil change', quantity: 1, unitPrice: 150 },
    ],
  });

  const fetched = await db.query.invoices.findFirst({
    where: eq(invoices.id, invoice.id),
    with: { lines: true },
  });

  expect(fetched).toMatchObject({
    customerId: 'cust_123',
    lines: [{ description: 'Oil change' }],
  });
});
```

### 4.3 The HTTP Stub Layer

External HTTP calls are stubbed via MSW (Mock Service Worker). Each integration test imports a stubs file that defines the expected requests and the stubbed responses:

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

export const server = setupServer(
  http.post('https://api.stripe.com/v1/charges', () => {
    return HttpResponse.json({ id: 'ch_test_123', status: 'succeeded' });
  }),
  http.post('https://zatca-sandbox.gov.sa/.../invoices', () => {
    return HttpResponse.json({ uuid: 'inv_uuid_123', status: 'CLEARED' });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

The `onUnhandledRequest: 'error'` mode is strict — any HTTP call that the test does not explicitly stub is an error. This forces every external call to be acknowledged in the test, preventing leakage of un-noticed network calls into the suite.

### 4.4 The "What Makes Integration Tests Hard"

Integration tests are the hardest tier because they're large enough to be slow, network-y enough to be flaky, and broad enough that failures are hard to diagnose.

The team's discipline:

- **Each integration test is independent.** No shared state between tests; explicit setup in each.
- **Each integration test is timed.** A test that runs in over 5 seconds is flagged for refactor.
- **Each integration test names the behaviour, not the implementation.** `'rejects an invoice without a customer'` not `'POST /invoices returns 400'`.

### 4.5 Contract Testing as Complement

For service-to-service interactions (currently the API and the worker service), the team uses PactJS for consumer-driven contract tests. The contracts ensure that the consumer's expectations are upheld without requiring a full integration test in the consumer's CI.

The contracts are recorded in CI on every consumer build and verified against the provider on every provider build. A breaking contract change fails the provider's CI.

## 5. End-to-End Tests — Few, High-Value, Reliable

### 5.1 The 50-Test Ceiling

The team's E2E suite has ~50 tests. The ceiling is enforced because:

- Each E2E test takes 30-120 seconds (browser launch, page navigation, network).
- Each E2E test has a non-trivial maintenance burden.
- Each E2E test has a higher flake risk than unit/integration.

50 tests is enough to cover the critical user journeys; more is diminishing returns.

### 5.2 What Gets an E2E Test

The criteria:

- The user journey crosses multiple major components (frontend, API, database).
- The journey is a top-tier customer use case (creating an invoice, processing a payment, completing a job).
- The journey is unlikely to be fully covered by unit + integration tests.

The team's list of E2E test categories:

| Category | Test count |
|---|---|
| Authentication and onboarding | 4 |
| Job card creation and management | 8 |
| Invoice creation and ZATCA submission | 10 |
| Payment processing | 6 |
| Customer management | 4 |
| Vehicle history | 4 |
| Garage settings | 4 |
| Reporting | 4 |
| Multi-tenant isolation | 4 |
| Arabic / RTL layout | 2 |

### 5.3 The Tool — Playwright

Playwright runs the E2E tests against a deployed copy of the application (staging or a per-PR review app). The Playwright configuration:

- Tests run in parallel across 8 workers.
- Each test gets its own browser context (isolated cookies, storage).
- Tests are tagged with `@smoke`, `@regression`, `@critical`.
- The `@critical` subset runs on every PR; the full suite runs on merge to main.

```typescript
test.describe('Invoice creation', () => {
  test('@critical creates an invoice and submits to ZATCA', async ({ page, request }) => {
    await loginAs(page, 'garage-owner@test.salisauto.com');
    await page.goto('/jobs/123/invoice');
    await page.getByLabel('Customer').selectOption({ label: 'Ahmad Al-Saud' });
    await page.getByLabel('Description').fill('Oil change and filter replacement');
    await page.getByRole('button', { name: 'Generate Invoice' }).click();

    await expect(page.getByText('Invoice generated')).toBeVisible();
    await expect(page.getByText('ZATCA: CLEARED')).toBeVisible({ timeout: 15000 });

    const invoiceId = await page.getByTestId('invoice-id').textContent();
    const apiResponse = await request.get(`/api/invoices/${invoiceId}`);
    expect(apiResponse.ok()).toBeTruthy();
  });
});
```

### 5.4 The Critical Path vs Regression Distinction

The `@critical` subset is the absolute minimum — the tests that must pass for any deploy. Currently 12 tests; runs in 4 minutes.

The full suite is the regression net. It runs on merges and nightly. A failure on the full suite triggers an investigation but does not block emergency hotfixes.

### 5.5 The "Test the Application Behind the URL"

The E2E tests run against a deployed environment, not a local-built one. The deployed environment is either:

- The PR's preview environment (for PR-triggered runs).
- The staging environment (for nightly runs).
- The production canary (for post-deploy smoke).

This means the E2E tests verify the actual deployed artefact — the bundles, the CDN, the load balancer, the Kubernetes routing — not a developer's local build.

## 6. Test Data Management

### 6.1 The Three Strategies

SalisAuto uses three test-data strategies, each appropriate to a tier:

- **Inline.** Test data declared in the test file. Suitable for unit tests and small integration tests.
- **Factories.** Programmatic builders for complex objects. Suitable for integration tests.
- **Seeded.** Pre-built data restored before each test run. Suitable for E2E tests.

### 6.2 Test Factories

The team uses a custom factory library inspired by FactoryBot:

```typescript
const invoiceFactory = defineFactory({
  customer_id: () => `cust_${ulid()}`,
  garage_id: () => `garage_${ulid()}`,
  status: 'draft',
  total: 250.00,
  currency: 'SAR',
  zatca_phase: 'phase-2',
  created_at: () => new Date(),
});

// Usage
const invoice = await invoiceFactory.build();
const cleared = await invoiceFactory.build({ status: 'cleared' });
const batch = await invoiceFactory.buildList(10);
```

Factories are colocated with the schemas they represent and used across integration and E2E tests. The factory's defaults reflect the canonical "valid invoice" — tests override only what's relevant to their case.

### 6.3 The Seeded E2E Environment

The E2E test environment is seeded once at the start of each suite run with:

- 5 test garages (different countries, tiers, ZATCA phases).
- 50 test customers.
- 200 test vehicles.
- 100 test jobs in various states.
- 50 test invoices in various states.

The seed data is deterministic — every run starts from the same state. Tests that create new data clean up after themselves.

### 6.4 The PII Boundary

No test in any tier ever uses production PII. Test data is generated, not extracted. Even the staging snapshot (used for migration testing, not test execution) is sanitised.

Test customer names are obviously synthetic (`Test Customer 1`, `Ahmad Test`, `محمد تجريبي`). Test phone numbers use the reserved E.164 ranges. Test emails use the `@test.salisauto.com` domain.

## 7. Snapshot Testing — Discipline and Rot

### 7.1 What Snapshot Tests Are Good For

Snapshot tests serialise a value (a React component's rendered output, a serialised API response, a SQL query plan) and compare against a stored snapshot. They are powerful for capturing complex outputs that would be tedious to assert field-by-field.

The right uses:

- React component snapshots for visual structure (with Storybook + Chromatic for the visual side).
- API response shape verification.
- Generated SQL queries from query builders.
- ZATCA XML document shapes.

### 7.2 The "Snapshot Rot" Anti-Pattern

The danger: a snapshot test becomes a regression test for "whatever the code produced last time." When something changes, the engineer regenerates the snapshot without understanding what changed. The snapshot ceases to provide signal.

Symptoms:

- Snapshot files in the thousands.
- PRs that update 200 snapshots without explanation.
- Engineers running `--update-snapshots` reflexively.

### 7.3 The Discipline

The team's snapshot rules:

- **Snapshots are small and focused.** A snapshot of a single component, not a whole page.
- **Snapshot updates require justification.** Every snapshot change in a PR must be acknowledged in the description.
- **Snapshots are reviewed.** The PR review includes scanning the snapshot diff, not just the code diff.
- **Snapshot file size is bounded.** A snapshot file larger than 200 lines is split or replaced with explicit assertions.

The CI bot comments when a PR updates snapshots:

> **Snapshots updated:** 3 snapshots changed in this PR. Please confirm in the description that these changes are intentional.

### 7.4 The Visual Regression Boundary

For UI changes, the team uses Percy for visual regression — full-page screenshots compared pixel-by-pixel. Percy is better than snapshot testing for visual changes because:

- It catches what humans care about (the rendered pixels), not the implementation (the DOM tree).
- It produces a visual diff that humans can review.

Snapshot tests are reserved for non-visual cases.

## 8. Flaky Test Elimination

### 8.1 The Zero-Flake Goal

A flaky test is a test that sometimes passes and sometimes fails without any change to the code being tested. Flakes are insidious — they erode trust in CI, they hide real regressions (engineers retry without investigating), and they are a tax on every engineer's day.

The team's goal: zero flakes. The current rate (Q1 2026): 0.3% — one flake per ~300 test runs. The goal is under 0.1%.

### 8.2 The Detection

The CI infrastructure tracks every test result. A test is flagged as a "candidate flake" if it has both passed and failed against the same SHA within the last 7 days. The flake dashboard surfaces:

- Top-flaking tests by flake rate.
- Owning team (from CODEOWNERS of the test file).
- Median time since last flake.
- Last 10 results (visual sparkline of pass/fail).

### 8.3 The Quarantine Protocol

When a test is flagged:

1. The test is automatically quarantined — moved to a separate suite that runs in CI but does not gate the build.
2. A P2 ticket is filed against the owning team with a 7-day SLA to fix or delete.
3. After 7 days, an unfixed flaky test is deleted from the codebase. The engineer who introduced it (per `git blame`) is pinged.

The protocol is deliberately harsh because flakes are existential to CI trust. A test that has been flaky for 6 weeks is not "almost fixed" — it is a broken test, and a broken test is worse than no test.

### 8.4 The Common Flake Sources and Their Fixes

| Cause | Fix |
|---|---|
| Timing race (waiting for state) | Replace `await sleep(100)` with explicit polling for the condition |
| Async leak (unhandled promise) | Add `await` or `.catch()`; configure Vitest to fail on unhandled rejections |
| Shared state between tests | Each test creates and tears down its own state |
| Order dependency | Tests do not depend on execution order; CI runs tests in random order to detect |
| Test data collisions | Use UUIDs / ULIDs for IDs; never hardcoded values |
| External service flake (third party) | Stub the external service |
| Browser timing (E2E) | Use Playwright's auto-waiting; never `page.waitForTimeout()` |
| Snapshot environment drift | Snapshot scoped to the value, not the environment (no dates, no platform-specific paths) |

### 8.5 The "Retry Forbidden" Rule

The team forbids automatic retries of failed tests. A test that needs a retry is broken. The exception: a documented retry of an integration test that depends on a known-flaky third party (e.g. occasional 5xx from a sandbox service), with a maximum of one retry and a logged warning.

The temptation to add `retries: 3` is real because it makes CI green. The damage is that it hides real regressions: the test was failing because of a real bug, but the retry passed because the bug was timing-sensitive.

## 9. Use Cases

### 9.1 Use Case 1 — The Unit Suite That Wasn't

A new engineer wrote "unit tests" for a service module — except the tests actually instantiated a real Postgres connection and made queries. The tests passed but the unit suite runtime jumped from 78s to 220s. The platform engineer noticed the regression in the weekly CI metrics dashboard and reviewed the offending PR. The tests were rewritten with the database mocked at the repository boundary; the unit suite returned to 80s. The engineer learned the team's "unit test" definition; the lesson was added to the onboarding tutorial.

### 9.2 Use Case 2 — The Flaky ZATCA Test

The integration test "submits an invoice to ZATCA and confirms CLEARED status" had been flaking 8% of the time. Investigation: the test was awaiting a `setTimeout`-based delay for the ZATCA stub to process. The race was between the test's polling and the stub's response. The fix: replace the timeout with a deterministic polling-with-timeout on the expected state. Flake rate dropped to zero. The pattern was documented in the testing handbook.

### 9.3 Use Case 3 — The E2E Test That Saved a Release

The Friday afternoon release candidate passed the unit and integration suites but failed the `@critical` E2E test "creates an invoice and submits to ZATCA." Investigation: a recent change to the Hono router had inadvertently broken the `/api/invoices/submit` route — the unit and integration tests for the handler still passed because they imported the handler directly, but the route was no longer registered. The E2E test caught it; the release was delayed 30 minutes for the fix. The lesson: the integration tests were updated to also exercise the route through the HTTP boundary, not just the handler module.

### 9.4 Use Case 4 — The Snapshot That Hid a Regression

A PR updated 47 snapshots silently. The reviewer approved without scrutinising the snapshot diff. A week later, a customer reported that the invoice PDF was missing the VAT registration number. Root cause: the snapshot update had removed the VAT field from the rendered output, and nobody had noticed. The fix: the post-incident process improvement included a CI bot that comments on PRs with more than 5 snapshot changes asking for explicit justification, and the team adopted Percy for visual regression of the PDF output.

## 10. Related Topics

- `06_developer_experience_dx.md` (this theme) — Test speed is a DX axis.
- `07_code_review_culture.md` (this theme) — Tests are part of the review surface.
- `08_database_migration_safety.md` (this theme) — Migration tests as a tier.
- `10_incident_postmortems_culture.md` (this theme) — Post-incident test additions.
- `_TOPIC_FULL/04_platform_architecture.md` — The architecture under test.
- `_TOPIC_FULL/22_release_engineering.md` — Release engineering and the test gate.

## 11. Sources

- Mike Cohn. *Succeeding with Agile.* Addison-Wesley, 2009 (original test pyramid).
- Martin Fowler. "The Practical Test Pyramid." martinfowler.com, 2018.
- Kent C. Dodds. "Write tests. Not too many. Mostly integration." kentcdodds.com, 2019.
- Google Testing Blog. "Just Say No to More End-to-End Tests." 2015.
- Vitest team. *Vitest documentation.* vitest.dev, 2025.
- Microsoft. *Playwright documentation.* playwright.dev, 2025.
- Pact Foundation. *Consumer-driven contract testing.* docs.pact.io, 2025.
- Mock Service Worker. *MSW documentation.* mswjs.io, 2025.
- Google Engineering Practices. *Flaky tests at Google and how we mitigate them.* 2016.
- Internal: SalisAuto testing handbook and flake dashboard.

## 12. Audiences

- **All product engineers** — primary authors of tests.
- **QA engineers** — owners of the E2E suite and the test data strategy.
- **Platform engineers** — owners of the test infrastructure.
- **Engineering managers** — defenders of the test budget.
- **SRE** — consumers of the production canary smoke tests.
- **New-hire engineers** — first beneficiaries of fast feedback.
