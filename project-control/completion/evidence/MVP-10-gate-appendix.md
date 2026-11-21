# MVP-10 — Appendix: the endpoint gate and the bay-clash control

**Canonical evidence for this task is `project-control/completion/evidence/MVP-10.md`.** This
file is the second MVP-10 worker's addendum: two artefacts and one independent measurement that
the main record does not contain. It repeats none of its analysis and claims none of its findings.

**Outcome: NEEDS_HUMAN** (same as the canonical record). Nothing here is blocked on an agent.
**Release SHA:** `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4` on `mvp-06/staging-config`, a shared
working tree carrying other lanes' uncommitted work throughout.
**Environment:** Windows, PowerShell 5.1, Node v24.20.0, npm 11.19.0, PostgreSQL 16.14 on
`127.0.0.1:55432` (the project cluster at `C:\Users\Salisco\.salisauto-pgdata`).
**Test mode:** real-Postgres integration through the seeded harness. No provider, government or
payment endpoint was contacted.
**Recorded:** 2026-10-25, +0300.

---

## 1. What this worker added

| Artefact | What it is | Why it did not exist |
|---|---|---|
| `server/scripts/mvp-coverage-check.ts` + `npm run check:mvp-coverage` | A **gate** that reads an instrumented run's hits and fails when a journey endpoint was never matched, or was matched only with 401 — the state in which the authentication hook refused before the handler and the route's own controls prove nothing | The instrument records the data; nothing judged it. `API_REGISTRY.json` links tests by name, which is what `BL-GAP-PR12` is about |
| `server/tests/mvp-coverage-check.test.ts` | 7 unit cases pinning the three verdicts apart (`HANDLER_REACHED` / `AUTH_ONLY` / `UNTOUCHED`), the refusal note, and that the gate reads the checked-in manifest | The gate had no test of its own |
| `server/tests/appointment-bay-clash.test.ts` | 3 integration cases proving `POST /appointments` refuses a bay clash, allows a booking that only touches the end, and frees the slot when the holder is cancelled | `rules.test.ts` tests `checkBayFree` as a function and `coverage-appointments.test.ts` tests the **bulk** path; nothing exercised the ordinary single booking, so the wiring in `writers.ts` had no runtime evidence |

No route, schema, migration, contract entity, dependency, `.env` value or `BASELINE.json` was
changed. The only edit outside new files is one line in `server/package.json` adding the npm
script. The existing `server/scripts/endpoint-coverage.ts` fix (the Windows `shell` flag) is the
other worker's and is untouched here.

## 2. The bay-clash control, measured at the boundary

`server/src/writers.ts` runs `checkBayFree` for the `appointments` slot before writing, and
`packages/contract/src/rules/workshop.ts` defines overlap as half-open intervals. Until this test
nothing called `POST /appointments` twice into the same bay, so GP-MVP-01 `REG-04` and GP-MVP-02
`CYC-01` ("two advisors book the same bay and time: one appointment is created and the other is
refused") rested on a unit test of the rule plus the bulk-edit path.

The test asserts the behaviour and then reads the table back, because a 422 that still wrote the
row would read the same in the response:

| Case | Assertion | Result |
|---|---|---|
| Same slot twice | second answers `422 rule_violated`, message names the bay, exactly one live row | **pass** |
| Partial overlap 10:30 for 60 min against a 10:00–11:00 booking | `422`; the refused row is absent | **pass** |
| Booking starting exactly at the first one's end | `201` (half-open, no collision) | **pass** |
| Cancelling the holder, then rebooking the slot | `PATCH` `200`; rebooking `201`; the cancelled row stays as history and no longer blocks | **pass** |

Command and result:

```
cd server
TEST_DATABASE=salis_auto_test_mvp10 npx vitest run tests/appointment-bay-clash.test.ts tests/mvp-coverage-check.test.ts
→ 2 files passed, 10 tests passed, exit 0, 21.3 s
```

The control is therefore **enforced and now proven**, not a defect. The gap was evidentiary.

## 3. Independent endpoint measurement

A separate instrumented run from the canonical record's, on its own database
(`TEST_DATABASE=salis_auto_test_mvp10`) and its own hits directory
(`ENDPOINT_COVERAGE_DIR=%TEMP%\mvp10-cov`), so the two workers could not reset each other's schema
or wipe each other's hits. It requested 54 test files in four batches; the fourth was terminated by
the host before it printed a summary. **30 files ran under a printed summary** (10 + 10 + 10) and
**18 more wrote hits before the fourth batch was terminated** — 56 hits files in all. No result is
claimed for the six files the terminated batch never reached.

| Verdict (89 journey endpoints) | Count |
|---|---:|
| Reached the handler (a status other than 401) | **80** |
| Matched only with 401 | **0** |
| Never matched in this run | **9** |

The 9 are all reads except one OTP resend, and each has a registered test outside the executed
files — the same measurement limit the canonical record describes, reached independently:

`GET /diagnostics/devices/:id/readings` · `GET /invoices` · `GET /job-timer/current` ·
`GET /kb/dtc` · `GET /payments` · `POST /public/customers/resend-otp` · `GET /staff-schedules` ·
`GET /technician-profile/me` · `GET /vehicles/:id`

The statuses recorded for the critical writes show reasoning as well as reach. A sample, taken
from the measured hits and not from reading the source:

| Endpoint | Statuses observed |
|---|---|
| `POST /accounting/supplier-bills/:id/payments` | 201, 400, 403, 404, 409, 422 |
| `POST /invoices/:id/payments` | 201, 400, 404, 409, 422 |
| `POST /invoices/:id/checkout` | 201, 400, **503** (gateway unconfigured — no success claimed) |
| `POST /inventory/:id/movement` | 200, 400, 403, 404, 422 |
| `POST /inventory/:id/reservation` | 200, 422 |
| `POST /gate-passes/scan` | 200, 400, 403, 404, 409 |
| `POST /estimates/:id/approve` | 200, 403, 409, 422 |
| `POST /procurement/purchase-orders/:id/receive` | 200, 400, 422 |
| `PATCH /parts-network/orders/:id` | 200, 422 |

The gate reproduces the verdict from the hits without re-running anything:

```
cd server
ENDPOINT_COVERAGE_DIR=%TEMP%\mvp10-cov npx tsx scripts/mvp-coverage-check.ts
→ MVP endpoint verification: 80/89 reached their handler (0 auth-only, 9 untouched); exit 1
```

Exit 1 is the honest answer for a partial run: the gate fails until every journey endpoint is
matched. On a complete run of the manifest's acceptance files it is the check the orchestrator can
wire into CI; that wiring is a human decision, not this worker's.

## 4. Suite state observed, and what belongs to whom

Four batches of the critical files: **27 of 30 files passed** (batch 1: 10/10, 136 tests; batch 2:
8/10, 15 tests failed; batch 3: 9/10, 1 test failed). The fourth batch was terminated by the host
with no summary — no result is claimed for it. The failures are the ones the canonical record's
§5.2 assigns to the in-flight `0138_ownership_reference_integrity.sql`:
*(origin/main's wording of the same sentence, kept verbatim: §5.2 assigns to the `0141_ownership_reference_integrity.sql` migration.)*

| Failing suite | Failure | Owner |
|---|---|---|
| `customer-registration.test.ts` | teardown `delete from users` violates `user_sessions_user_fk` (23503) | migration 0138's lane |
| `delivery-signoff.test.ts` | fixture `insert into technicians … user_id` violates `technicians_user_fk` (23503) | migration 0138's lane |
| `lifecycle-transitions.test.ts` | `POST /leave-requests/:id/approve` answers `422 rule_violated: That reference does not exist.` where the test expects `200` | to be confirmed by that lane |

None of the three touches a file this worker added; all three fail because a constraint the
migration added is not satisfied by the suite's own fixtures.

`cd server && npx tsc --noEmit` → **exit 2, 5 errors**, all in other lanes' files
(`scripts/check-rls-coverage.ts` ×2, `tests/loop-tables-isolation.test.ts` ×2,
`tests/obd-live-bridge.test.ts` ×1). The typecheck error the canonical record attributed to this
worker's harness is fixed. `cd packages/contract && npx tsc --noEmit` → **exit 0**. From `app/`,
`check-no-fake`, `check-tokens`, `check-i18n`, `check-a11y` and `tsc --noEmit` all → **exit 0**
(this worker changed no app file).

## 5. Not verified here

- The full server suite. It was not run to completion by either worker (§7.1 of the canonical
  record); no pass is claimed.
- The 9 endpoints in §3, for the reason given there.
- The `job_cards.r_own` repair (§5.1 of the canonical record) — a migration and a security review,
  outside this worker's allocation.
- Whether `lifecycle-transitions.test.ts`'s leave-request failure is the same 0138 cause or a
  separate one; the message names a reference check, and the owning lane should confirm.

## 6. Files this worker changed

| File | Change |
|---|---|
| `server/scripts/mvp-coverage-check.ts` | new — the gate |
| `server/tests/mvp-coverage-check.test.ts` | new — 7 unit cases |
| `server/tests/appointment-bay-clash.test.ts` | new — 3 integration cases |
| `server/package.json` | one line: `check:mvp-coverage` |
| `project-control/completion/evidence/MVP-10-gate-appendix.md` | this file |
