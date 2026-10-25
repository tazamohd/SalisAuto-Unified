# Testing

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-TST-001 |
| Type | Normative — entry point |
| Owner | 07 Test Infrastructure / 23 QA |
| Detail source of truth | [`system/testing-strategy.md`](system/testing-strategy.md) |
| Policy source of truth | [`MASTER_TEST_STRATEGY.md`](MASTER_TEST_STRATEGY.md) |
| Generated | No |
| Last verified | 2026-09-06 against `7d83317a` |

> The required documentation set names one `docs/TESTING.md`. Two documents
> already cover the ground — a 425-line strategy and a 71-line policy — and
> they are **not reconciled with each other**. This page routes to them, states
> what actually runs, and records the reconciliation as outstanding.

---

## 1. The two existing documents

| Document | Length | Character |
|----------|--------|-----------|
| [`system/testing-strategy.md`](system/testing-strategy.md) | 425 lines | Detailed: pyramid, Vitest, supertest, Playwright, mocking, test data |
| [`MASTER_TEST_STRATEGY.md`](MASTER_TEST_STRATEGY.md) | 71 lines | Policy: layers, principles, coverage gates |

Where they disagree, neither is authoritative. Reconciling them is listed in
[DOCS_INDEX](DOCS_INDEX.md) §6.

---

## 2. What actually runs

| Command | Scope |
|---------|-------|
| `cd app && npm test` | Vitest unit and component tests |
| `cd app && npm run coverage` | Vitest with coverage |
| `cd app && npm run gates` | `registry`, `expand-assertions`, `check-no-fake`, `check-tokens`, `check-i18n`, `check-a11y` |
| `cd app && npm run certify` | `check-no-fake` and `check-tokens` with `--strict` — zero tolerated |
| `cd app && npm run smoke` | Route smoke |
| `cd app && npm run golden` | Golden-path runner |
| `cd app && npm run verify:api` | Behaviour against a live API |
| `cd app && npm run check-bundle` | Bundle budget |
| `cd app && npm run lint:css` | Logical-CSS gate — **not in `gates`** |
| `cd app && npm run lint:a11y` | Translated accessible names — **not in `gates`** |
| `cd server && npm test` | Vitest server tests |
| `cd server && npm run typecheck` | `tsc --noEmit` |
| `cd server && npm run rbac-lab` | RLS and scope policies against a live database — **not in `gates`** |
| Playwright, `app/e2e/` | E2E at two viewports: desktop 1280×720, mobile 390×844 |

The E2E suite covers auth, customers, estimates, invoicing, inventory
receiving and consumption, accounting reconciliation, CRM lead conversion,
employee onboarding, fleet contracts, insurance claims, the customer portal,
the call centre, and accessibility via `axe.spec.ts`.

---

## 3. Priority order

Highest signal first. A test in a lower band does not compensate for a missing
one above it.

1. Business-rule unit tests
2. API integration tests
3. Contract tests
4. RBAC, RLS and tenancy tests
5. Golden-path E2E
6. Finance integrity
7. Inventory integrity
8. Concurrency and idempotency
9. Behavioural and content assertions
10. Responsive, mobile and tablet
11. Arabic and RTL
12. Accessibility
13. Security
14. Performance
15. Visual regression
16. Route smoke

**Every bug fixed becomes a regression test.**

---

## 4. Rules specific to this system

- **Assert 404, not 403, for cross-tenant access.** A test asserting 403 is
  asserting a vulnerability — [ADR-0006](ADR/0006-not-found-for-cross-tenant.md).
- **State must survive a reload.** A status held only in client memory is not a
  status. Golden-path tests reload and re-assert.
- **Money assertions are in halalas.** A test written in SAR decimals is
  testing a formatter, not the rule — [ADR-0002](ADR/0002-money-as-integer-halalas.md).
- **A refused transition is 422 `rule_violated`**, not 400 —
  [State Machines](STATE_MACHINES.md).
- **Idempotency has three cases**, and all three need coverage: same key same
  body replays, same key different body is 409, a genuine second operation with
  a new key succeeds — [ADR-0010](ADR/0010-idempotency-keys.md).
- **Gates ratchet.** Counts in `project-control/BASELINE.json` may fall, never
  rise, and are never raised to accommodate a regression —
  [ADR-0015](ADR/0015-ratcheting-static-gates.md).

---

## 5. Known gaps

| Gap | Impact |
|-----|--------|
| Two unreconciled strategy documents | No single authority on coverage targets |
| `lint:css`, `lint:a11y`, `rbac-lab` outside `gates` | Three checks are advisory; isolation is not exercised in CI |
| No tablet viewport in Playwright | 768/820/834 untested — [Mobile and responsive](MOBILE_RESPONSIVE.md) |
| No RTL viewport project | Arabic layout has no automated coverage |
| No visual regression | Layout changes are caught by eye |
| No horizontal-overflow assertion | A stated hard rule that nothing enforces |
| Coverage figure unpublished | The 80% target is stated; no current measurement is recorded |
| No load or performance test in CI | [`performance-report.md`](99_ARCHIVE/performance-report.md) is a point-in-time document |
