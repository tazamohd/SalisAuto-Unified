# Lane 08 — App and contract verification, and the quality of the test suite

Reviewer lane: frontend-and-contract test executor. Scope: `app/` and `packages/contract/`. The server suite was not touched.
Tree: branch `feature/port-16-boards`. Runs started on the uncommitted tree; at 07:06:40 on 2026-11-14 the owner committed the demo-login removal as `805b98d384` ("registration is the only way in, and the demo logins are gone"), so the tracked content of the suite runs equals that commit (INFERRED: I did not diff the two, and `git status` showed the same 16 app files before and no app file different after).
All logs are in `audit-2026-11-14/_work/lane08/` (names in brackets below).

---

## 1. Verdict

The contract package is green: typecheck clean, 21 files / 201 tests pass. The app typechecks clean and builds, but **the app unit/component suite is red: 98 tests failed in 46 of 399 files (6,507 of 6,605 passed)**, reproduced three times and again by re-running only the 46 files alone, so it is not load flake. The previous audit's "6,225/6,225 green" no longer holds on this tree.

Every failure I diagnosed is a stale test or a missing dependency, not a product bug: seven committed test files import `react-router-dom`, which is not in `package.json` or the lockfile (the app moved to `react-router` 7); about 23 tests seed fixture rows through `repository.*.create()` which the fixture repository now refuses on purpose (D1); money now renders `500.00 SAR` per the design master while tests expect `SAR 500.00`; headings and the sidebar were redone by the design port and their tests were not. The practical effect is that the safety net has holes exactly where the design port landed (workshop, sidebar, inventory, compliance), and `ci.yml` runs the whole suite (`ci.yml:53`), so a CI run of this tree would be red.

Static gates are healthy (13 of 15 read-only gates pass with no tracked-file changes; the other two fail for reasons below). `npm run check-bundle` fails: the entry chunk is 315.0 kB against a 300 kB budget. `npm run check-sw` fails on this Windows checkout because of a CRLF bug in the gate. The coverage gate is still red (functions 50.56% vs 60, branches 50.46% vs 75) and still not in CI. The registry/status counts (`e2eCovered 464`, `axeSwept 464`, `tabletVerified 464`, `arabicVerified 464`, golden 23/23) are static route-membership counts and a 2026-11-07 run record with no commit stamp; I could not re-run any Playwright sweep, and what they print does not prove that anything passed.

---

## 2. Scoreboard

All numbers below were seen in a log or a command output. Durations are wall clock.

| Item | Command | Result | Log |
|---|---|---|---|
| contract typecheck | `cd packages/contract && npm run typecheck` | exit 0, 16 s | `contract-typecheck.log` |
| contract tests | `npm test` | `Test Files  21 passed (21)` / `Tests  201 passed (201)`, exit 0, vitest 4.1.12 | `contract-test.log` |
| app typecheck | `cd app && npm run typecheck` (`tsc --noEmit`) | exit 0, 73 s | `app-typecheck.log` |
| app tests, run 1 | `npm test` | `Test Files  46 failed \| 353 passed (399)` / `Tests  98 failed \| 6507 passed (6605)`, exit 1, 256 s, vitest 5.0.4 | `app-test.log` |
| app tests, 46 failing files re-run alone | `npx vitest run <those files>` | `Test Files  46 failed (46)` / `Tests  98 failed \| 201 passed (299)`, 53 s | `app-test-rerun-failed.log` |
| app tests, run 2 (`npm run coverage`) | | `47 failed \| 352 passed`, `100 failed \| 6505 passed`; the extra two are `technician-jobs-redirect` (see D-09). No coverage summary printed (vitest suppresses it when tests fail), exit 1, 329 s | `app-coverage.log` |
| app tests + coverage, run 3 | `npx vitest run --coverage --coverage.reportOnFailure=true` | `46 failed \| 353 passed`, `98 failed \| 6507 passed`; Statements 58.92% (22793/38682), Branches 50.46% (19034/37720), Functions 50.56% (7069/13980), Lines 60.89% (21155/34740); exit 1, 290 s | `app-coverage-reportOnFailure.log` |
| coverage thresholds | `app/vitest.config.ts:76-92` | ERROR global functions 50.56% < 60, branches 50.46% < 75; ERROR `Charts.tsx` lines 61.76 / functions 78.57 / statements 62.5 / branches 47.82 vs 90. Lines (25) and statements (25) met. `rbac.ts` and `Money.tsx` thresholds raised no error | same |
| build | `SALIS_BUILD_KIND=test npm run build` | exit 0, 115 s (vite 35.7 s), 219 chunks, build-sw: 13 precached | `app-build.log` |
| `dist/` ignored by git | `git check-ignore -v dist` | `app/.gitignore:2:dist/` | |
| check-bundle | `npm run check-bundle` | exit 1: `index-C1eDDdgG.js is 315.0 kB, over its 300 kB budget (the entry chunk)`; largest chunks 329.1 / 325.8 / 320.0 kB raw (non-entry budget 375) | `check-bundle.log` |
| check-sw | `npm run check-sw` | exit 1: `could not read the PRECACHE list out of dist/sw.js` | `check-sw.log` |
| Playwright, fixture lane, self-contained | `npx playwright test e2e/auth.spec.ts --project=desktop` | 11 passed, 1 failed, 153 s; `-g "register link" --repeat-each=3` → 3 failed | `e2e-auth.log`, `e2e-auth-register-x3.log` |

Suite shape (commands in section 4.1):

| | Count |
|---|---|
| vitest files | 399 (389 under `app/tests`: 135 root + 201 `component` + 53 `unit`; 10 under `app/src`) |
| vitest tests executed | 6,605 (static `it(`/`test(` declarations: 3,330; the rest come from `it.each`/loops) |
| `expect(` calls | 8,543 |
| snapshot assertions | 0 |
| files with zero `expect(` | 0 |
| `vi.mock(` calls | 233 |
| e2e Playwright spec files | 109 (60 top-level, 9 `live`, 40 `quadrants`); 114 files in `app/e2e` including helpers/fixtures; 612 `test(` declarations |
| skips / todo / only in vitest | 0 (two comment-only mentions of `it.fails`) |
| Playwright conditional skips | 9 call sites (list in 4.3) |
| msw importers | 0 |

Gates (each run individually, `gates/<name>.log`):

| Gate | Exit | Output line |
|---|---|---|
| check-no-fake | 0 | `0 placeholder routes, 0 source markers` |
| check-tokens | 0 | `0 forbidden, 0 drift, 3 inline token literals` |
| check-ux | 0 | `check-ux-ratchet OK` |
| check-i18n | 0 | `7504 of 7504 unique literals covered`, `1553 (0 problems)` |
| check-a11y | 0 | `Total 0 baseline 0` |
| check-headers | 0 | `8 headers, all 4 deploy configs in sync` |
| check-permissions | 0 | `10 features (9 denied outright), 4 host configs in agreement` |
| check-icons | 0 | `3 manifest icon(s)` OK |
| check-native | 0 | `Android 1.0 (API 26+), iOS 1.0 (16.4+) … 4 gaps still uninstalled` |
| check-store | 0 | `2 App Store and 2 Google Play locales within limits` |
| check-design-coverage | 0 | `40 of 72 ported and swept, 32 owed (ledger 32)` |
| check-claims | 0 | `0 violations across 78 public files` |
| check-api-config | 1 without `SALIS_BUILD_KIND`; 0 with `SALIS_BUILD_KIND=test` | `OK — test build on fixtures` (CI sets it; the script demands a declared build kind by design) |
| lint:css | 0 | `clean — no physical-direction utilities in src/` |
| lint:a11y | 0 | `clean — every aria-label goes through t()` |
| check-production-delivery | 0 | OK (demo/test/local build) |
| check-bundle | 1 | see above |
| check-sw | 1 | see above |

`npm run gates` chains `registry && expand-assertions && check-no-fake && check-tokens && check-ux && check-i18n && check-a11y && check-headers && check-permissions && check-icons && check-native && check-store && check-design-coverage` (`app/package.json`). All thirteen members pass. `lint:css`, `lint:a11y`, `check-claims`, `check-api-config`, `check-bundle`, `check-sw` are separate scripts.

---

## 3. What is done and working

- **Contract**: 21 files, 201 tests, typecheck clean (was 8 files / 62 tests on 2026-11-10 — the package has more than tripled in test count).
- **App typecheck** clean (`tsc --noEmit`) and **build** succeeds with `SALIS_BUILD_KIND=test`.
- **Static gates**: the whole `gates` chain and the logical-CSS / translated-aria gates pass with the committed ratchets (`BASELINE.json`: inlineTokens 3, everything else 0). `check-i18n` shows 7,504/7,504 literals have Arabic.
- **Registry gates are idempotent apart from stale artifacts**: `expand-assertions` produced zero changes (`0 new content assertions … 1460 routes already have assertions`) and `gen:headers` reported `already up to date — 8 headers`. `registry` did change nine tracked files (finding D-12).
- **High-value logic tests are real and strong** (sampled, section 4.4): money and VAT invariants (`finance-integrity`, `finance-money`, `money-f007`), inventory movement invariants (`inventory-invariant`), the full role × module × action RBAC matrix (`unit/rbac.test.ts`, 1,349 lines; `rbac-matrix.test.ts`), service-worker behavior, session refresh single-flight, API request-shape tests that assert URL, method, auth header, body and path-escaping (`hr-api`, `insurance-api`), and component tests that assert on what was sent (`register-payment` reuses the idempotency key on retry; `workshop-qc-recorded` asserts the server record precedes the card move).
- **Demo-account removal agrees with the suites that run**: `tests/test-account.test.tsx` (rewritten) and `tests/login-live.test.tsx` (asserts no demo password, role cards or badge) are not among the failures; the e2e login spec asserts the role picker is gone and `#pw` is empty, and that test passes in the Playwright run. Details in 4.2.
- **Playwright can run self-contained on this machine**: the fixture lane (`playwright.config.ts:189-205`) builds and previews its own server and needs only a Chromium, which is installed under `ms-playwright`; 12 tests ran in 153 s.

---

## 4. What is incomplete, missing or unproven

### 4.1 The failing tests: every one, with diagnosis

Counts: 98 failed tests, in 46 files; 8 of those files fail at load (0 tests collected). Deterministic across 3 full runs and an isolated re-run, except where stated. Full per-test list with the first assertion line: `failures-summary.txt` (105 lines) and `failing-files.txt`. The cause cluster, the files and my diagnosis:

| # | Cluster | Failing tests / files | Evidence | Diagnosis |
|---|---|---|---|---|
| F1 | `react-router-dom` cannot be resolved | 7 files fail to load: `tests/auth-login`, `auth-onboarding`, `auth-status`, `auth-verification`, `portal-surfaces`, `component/admin-settings`, `component/customer-app-home` | `Failed to resolve import "react-router-dom" from "tests/auth-login.test.tsx"`. `package.json` and `package-lock.json` list only `react-router` ^7.18.4; `git ls-files tests \| xargs grep -l react-router-dom` = 7 files; 18 other test files already import `react-router`. `node_modules/react-router-dom` is a leftover folder with no `package.json` | **Test (import) is wrong.** The Wave 2 migration (`2c4cebaae4`) removed the package; these tests were never moved. `npm ci` in CI would fail identically (INFERRED from lockfile). Consequence: the rewritten `auth-login.test.tsx` is **not executed at all** |
| F2 | Fixture repository refuses writes (D1) | 23 tests: `vendor-bill-view` 8, `parts-flow-screens` 5, `technician-management` 4, `vehicle-inspections` 2, `vehicle-odometer-history` 2, `tools` 1, `vehicle-storage` 1 | `RepositoryError: This build reads demo data. Saving needs the API` thrown from `src/data/repository/mock.ts:180` via `Object.create` (`mock.ts:245`); tests seed with e.g. `repository.workshopTools.create(patch)` (`tests/component/tools.test.tsx:46`). `mock.ts` says "Every write is the same refusal" and offers `seedFixtureRows` (`mock.ts:278`) for tests; `refuseWrite` entered in `0e43e52e8d` (2026-11-12) | **Test is wrong** (stale vs a deliberate, documented decision). `seedFixtureRows` is used by 40 test files; these have not been moved. |
| F2b | Same cause, INFERRED | `compliance-registers` 5, `compliance-management` 2, `warranty-management` 2, `workflow-builder-wiring` 3, `call-center` 1, `templates` 1, `sal-batch-1` 1, `workshop-job-cards` 1 | Each fails on "Unable to find … <seeded row name>" or a form that does not save (e.g. "Job Card Lifecycle", "Gulf Oil Recovery", "Frame Straightener Rig"). I did not open each; they create through the form/repository and then look for the row | INFERRED same cause; moderate confidence |
| F3 | Design-port headings and layout changed | `workshop-inspection` 3, `workshop-inspection-result` 2, `action-gating-rbac` 2 (heading `/Vehicle Inspection/`), `workshop-estimate-header` 3, `workshop-estimate` 2 (`/Cost Estimate/`), `workshop-delivery` 3, `workshop-stage-frame` 3, `workshop-stage-chain` 1, `workshop-schedule` 1, `workshop-vehicle-picker` 5 (label "Make" not found), `portal-kiosk` 2, `auth-chain` 4 (no `data-testid="auth-progress"`) | Rendered DOM in the log: `WorkshopInspection.tsx:375-377` renders `<h1>Multi-point inspection</h1>`; the test file's own comment says "The names moved with the design port" yet still looks for `Vehicle Inspection` | **Test is stale** vs the redone screens. Whether the new screens themselves are right is lane 05's call |
| F4 | Money format changed | `Charts.test` 2, `inventory-screen` 2 (`SAR 500.00`, `SAR 150.00` not found; DOM has `500.00 SAR`) | `Money.tsx:11` cites "Workshop Flow master (§9): `1,546.75 SAR`"; `formatSar` tests (`money-f007`) already assert `0.00 SAR` | **Test is stale**; the format is a documented design decision. Note `Charts.tsx` carries a 90% per-file coverage threshold that these two failures drag down |
| F5 | Sidebar rewritten | `component/Sidebar.test.tsx` 5 | `Sidebar.tsx` has no `aria-expanded` (`grep` = 0 matches); the tests query `nav [aria-expanded]` and collapse/expand groups; last Sidebar change `1cb5057ef4` merge + the uncommitted/now-committed `BranchSwitcher` edit | **Test is stale** (collapsible groups no longer exist). Dead coverage: nothing now tests role-filtering of the rail |
| F6 | `WorkflowStepper` renders both languages in one string | `WorkflowStepper.test` 3 | `expected [ 'Check-Inالاستلام', …] to deeply equal [ 'Check-In', …]` | **Test is stale** (bilingual labels) |
| F7 | `AR_OVERRIDES` no longer exported | `unit/nav-contract.test.ts` (suite load, `TypeError: Cannot convert undefined or null to object`, line 18) | `ar-overrides.ts` exports only `loadArOverrides()` (line 37); the overrides were sharded into `ar-overrides-{1,2,3}.ts` | **Test is wrong** (the sibling `ar-coverage.test.ts` already does `await loadArOverrides()`). The nav-vs-Arabic contract is currently unenforced |
| F8 | Registry/ledger totals | `mvp-scope-reconciliation` 3 (`expected 462 to be 464`) | Ledger attributes 462 screens; registry has 464 capabilities | **Code/data is out of step**: two registered screens are unattributed in the MVP scope ledger (not the test's fault) |
| F9 | Arabic ratchets | `src/data/ar-coverage.test.ts` 2 (`overrides no source asks for: expected 1605 to be less than or equal to 1550`; supplement keys not in source), `i18n-supplement.test.ts` 2 (3 supplement keys whose English left the source; duplicates `'Applying...'`, `'Breadcrumb'`) | The ratchet at 1,550 has been exceeded by 55 | **The tests are right**; dictionaries carry dead and duplicated entries after the demo removal and the port. A real finding, not a stale test |
| F10 | Lint-style tests | `unit/feature-definitions.test.ts` 2 (`only name routes the kit renders`: 20 routes incl. `/vin-decoder`; `fewer than half the screens stay plain lists: expected 25 to be greater than 92.5`), `unit/jsx-props.test.ts` 2 (`passesScreenFrameQuery` false for the Customers and Vehicles registry screens), `icon-registry.test.ts` 1 (`Rows3` used at `DataTable.tsx:116` has no icon entry) | See logs | `icon-registry` is a **real code defect**: the compact `DataTable` toggle renders no icon (D-08). The other two are guards that the code no longer satisfies or whose heuristic is stale; I did not resolve which |
| F11 | Sub-failures I could not classify individually | `inventory-search` 4 (dir attr, dialog, checkbox, `Record movement` button not found), `inventory-screen` 1 (`adding a part` row still present), `component/sal-batch-1`, `templates` (multiple elements "Plain reminder"), `portal-surfaces`/`auth-*` (cannot load) | | NOT VERIFIED which side is wrong; `inventory-search` queries four controls that the screen no longer exposes |

One flaky test: `tests/technician-jobs-redirect.test.tsx` (2 of its 4 tests) failed in run 2 only — `expected '/technician-app-jobs' to be '/technician-portal-my-jobs'` after `waitFor` (the test is `tests/technician-jobs-redirect.test.tsx:57-59`, a plain `waitFor` with no raised timeout), and passed in run 1, run 3 and isolation. It is a timing flake under coverage load; the 2026-11-10 audit's "known red" was this. Failed 1 time of 3 full runs.

Playwright `e2e/auth.spec.ts` (`--project=desktop`): 11 pass, **`register link navigates to registration screen` fails 3 of 3** (`Expected substring: "Create Account"`, received the Login page text). The failure screenshot shows the Register page fully rendered at the moment of capture. Diagnosis: **the test races the lazy route** — `waitForFunction(() => !body.includes('Loading'))` passes immediately because the old page is still on screen, then it reads body text. Test at `e2e/auth.spec.ts:45-53` is not part of the demo-removal diff. Code is fine, test is wrong.

### 4.2 Do the suites agree with the demo-account removal?

- `tests/test-account.test.tsx` was rewritten (129 lines changed): registration with no API now asserts `no API configured`, `signedIn:false status:anonymous`, and the 12-character rule before any request. It is not in the failure list, i.e. it runs and passes (INFERRED from absence in the failure list; the default reporter does not list passing files). The deleted cases (create account locally, duplicate address, shadowing `owner@salisauto.sa`) are server concerns now; the new header comment says so.
- `tests/login-live.test.tsx` passes and asserts that `DEMO_PASSWORD` does not appear in the DOM, there are no role cards and no `aria-pressed` buttons, in both languages.
- `tests/auth-login.test.tsx` (52 lines changed) **cannot load** (F1), so its updated assertions never ran. Of all the changed tests this is the one that matters most and it has not executed.
- Deleted with the feature: `app/src/data/auth.test.ts` (96 lines), `app/tests/login-demo-password.test.tsx` (32 lines). Their coverage is replaced only by the two tests above and the server tests.
- `e2e/auth.spec.ts` was updated (three role-card specs removed, one asserts the picker is gone). Passing: the "renders the credentials form and nothing that fills it" test. Signing in through the UI is now covered only by `e2e/live/*` (needs a database + API; not run).
- Residual: `DEMO_PASSWORD` still exists in `packages/contract/src/demo.ts` and is consumed by `e2e/live/fixtures.ts:26,41,87`, `e2e/live/workshop-full-flow.spec.ts:39,84`, `scripts/verify-live-api.mjs:58` and the server seed (`server/src/db/seed.ts`). These are test/seed paths, not shipped UI, but the shared password is still the live-lane credential. Security lanes should look at it.

### 4.3 Skipped, todo and conditional tests — complete list

Searched `app/tests`, `app/src`, `app/e2e` for `.skip/.todo/.only/.fixme/.fails`, `xit(`, `xdescribe(`.

| Where | What |
|---|---|
| vitest | **none** (`it.only`/`describe.only`/`.todo`/`.skip`: 0). Comment-only mentions: `tests/money-f007.test.ts:12`, `tests/unit/rbac.test.ts:140` ("was `it.fails`") |
| `e2e/axe.spec.ts:22` | `test.skip` when viewport < 860 (desktop only) |
| `e2e/data-table.spec.ts:12, 48` | `test.skip` when viewport < 860 |
| `e2e/keyboard.spec.ts:11` | same |
| `e2e/keyboard.spec.ts:74` | `test.skip(true, 'role has no create grant on this build')` — a runtime skip when the control is absent; it would hide a regression that removes the control |
| `e2e/nav-journey.spec.ts:13` | viewport < 860 |
| `e2e/offline.spec.ts:29` | conditional on browser |
| `e2e/states.spec.ts:39` | `test.skip(!hasApi, 'fixtures cannot fail; exercised against a live API')` — the error-state spec runs only against a live API, so it never runs in the fixture lane |
| `e2e/visual.spec.ts:11` | `test.skip(!process.env.VISUAL, …)` — the entire visual sweep is opt-in |

### 4.4 Test quality — sample and mechanical scan

Mechanical scan over all 399 vitest files (`analyze-tests.mjs`): 0 snapshot assertions, 0 files without an `expect(`, 101 uses of weak matchers (`toBeDefined`, `toBeTruthy`, `expect(true)`, `not.toThrow()`), concentrated in `shared-vehicle-history.test.tsx` (29 of 48 `expect`s), `workshop-floor.test.tsx` (13 of 29), `rbac-matrix.test.ts` (10 of 116). Thirteen files assert only `toBeInTheDocument` (list in the scan output). One file has fewer `expect` than tests: `component/ux-states.test.tsx` (28 tests, 23 expects; its "Vehicle History" and "Client Portal Dashboard" cases showed no inline `expect(` in the first 40 lines — they likely use a helper, NOT VERIFIED).

Manual read: **43 files** (the first up-to-five tests and their first three assertions per file for 39 of them; failing files read in more depth). Not the whole of each file. Files: route-smoke, ux-states, reference-arabic, technician-portal-guides, workshop-technician-kb, gate-pass-qr, branding-contract-parity, accounting-gap-reports, settings-security-settings, hr-timesheets, Popover, finance-integrity, money-f007, inventory-invariant, rbac-matrix, unit/rbac, finance-money, workshop-floor, shared-vehicle-history, session-refresh, login-live, Drawer, production-delivery, service-worker, hr-api, crm-gaps, insurance-api, workshop-qc-recorded, procurement-rules, technician-kpis, native-bridge, push-registration, claim-settlement, bank-recon-match, register-payment, public-pages (first test only), auth-login, test-account, Sidebar, workshop-inspection, tools, Charts, technician-jobs-redirect.

Findings:

1. **`tests/route-smoke.test.tsx` — cannot fail meaningfully.** Every registered screen gets `expect(container.innerHTML.length).toBeGreaterThan(0)` (`route-smoke.test.tsx:198-199`). `TEST_STATUS.json` already says it is excluded from credit, which is honest.
2. **Duplicate tests**: `component/technician-portal-guides.test.tsx` and `component/workshop-technician-kb.test.tsx` are near-identical (same three tests, same seeded procedure, same torque-spec modal) against two screens.
3. **Tests that read source text instead of behavior**: `tests/crm-gaps.test.ts` regex-matches server source (`defineBlock('leads')).toMatch(/writable:\s*true/)`) and titles cases `LANDED:` / `GAP:`. It tracks the existence of code, not its behavior; one case asserts a gap *stays* a gap (`registry).not.toMatch(…lead(Activity|Notes…)`), so closing the gap will fail the test.
4. **Mirror/parity tests** (`finance-money`, `inventory-invariant`, `branding-contract-parity`): the app re-implements the server/contract rule and the test proves the two copies agree. That is the correct defense for duplicated logic and the assertions are strong (whole-matrix, sequence-invariant), but it assumes the contract implementation is the correct one.
5. **Heavily-mocked component tests**: `vi.mock('@/data/repository')` + `vi.mock('@/data/useCollection')` appear in 233 places; for screens (`hr-timesheets`, `claim-settlement`, `register-payment`, `bank-recon-match`) they mock the data layer, not the unit under test, and assert on what the screen sends — good. A few (`hr-timesheets`) assert only that seeded text appears.
6. **Weakened-assertion trail**: test headers narrate loosening ("so these match the English within the pair rather than the whole of a heading's text", `workshop-inspection.test.tsx`; "read off that panel's text instead of matched as one string"). Not wrong, but they show the assertions were relaxed to survive the design port, and then the headings changed again and they broke (F3).
7. **Strong**: money/VAT, inventory invariants, RBAC matrix, request-shape tests, StrictMode single-flight refresh, service-worker behavior; `ar-coverage` is no longer "a test that cannot fail" (it now fails on its ratchet).

### 4.5 Screens and modules without meaningful tests

My scan (`screen-test-import-scan.mjs`): of 627 `.tsx` files under `src/screens`, 133 are imported by at least one vitest file via `@/screens/…`. It is a lower bound (a test may render a screen through the router or a registry without importing it by that path). Per directory imported/total: `workshop` 31/73, `public` 4/69, `portals` 18/57, `accounting` 11/56, `admin` 7/51, `registry` 1/36, `auth` 9/22, `crm` 4/22, **`ai` 0/19, `compliance` 0/16** (compliance has tests that import via other paths and fail, see F2b), `finance` 7/19, `hr` 10/19, `inventory` 2/15, `parts` 1/15, `network` 5/14, `workshop-ops` 1/14, `customer-app` 5/12, **`insurance` 0/12, `dashboard` 0/9, `bi` 0/8, `call-center` 0/8, `settings` 0/7, `emerging` 0/6, `fleet` 0/3, `support` 0/2, `quality-control` 0/1**.
The registry's own figure (`TEST_STATUS.json`, regenerated by me, unchanged in these fields): component 148/464 screens, unit 6/464, integration 0/464 (msw is a dependency imported by nothing: `grep` for `msw` in `tests`/`src` = 0), visual 0/464, API null. So **316 of 464 screens have no component test** and none have an integration test.

### 4.6 What the records claim versus what exists and runs

- **`STATUS.json` `e2eCovered 464`, `axeSwept 464`, `tabletVerified 464`, `arabicVerified 464`, `contentAsserted 461`** are *computed from membership in route lists*, not from a run result: `build-registry.mjs:2343` `e2eCovered = count(entries, e => e.tests.e2e)`; `:1522` `accessibilityStateOf = AXE_SWEPT_ROUTES.has(route) ? 'DONE'`; `:1668-1675` tablet is `DONE` when the route is in the tablet sweep's route set; `:1676-1681` arabic is `VERIFIED` when the route is in the audit's route set; `contentAsserted` is membership in the smoke script's content-assertion map (`:342-344, 1928`). They say "a sweep would visit this route", not "the sweep passed". I could not run any of those sweeps (Playwright, 10,000+ checks, need minutes to hours); their last pass is not recorded anywhere with a commit.
- **`GOLDEN_PATHS.json` 23/23 PASSING**: `generatedAt 2026-11-07T08:13:39Z`, keys `generatedAt, generator, note, base, projects, totals, errors, paths` — **no `releaseSha`, no lane, no mode**, so it cannot be attributed to a commit; it is 7 days and many commits old. Its `project-control` file mtime is 2026-11-12 22:01 (touched, content stamp unchanged). `ci.yml:314` still says "Sixteen of twenty-three paths fail today" — contradicts the record. I did not re-run `npm run golden` (needs preview + Playwright over 23 specs × 2 projects).
- **`TEST_STATUS.json` "visual: never written"** is wrong in kind: `e2e/visual.spec.ts` exists (hero routes × theme × language), but it is opt-in (`VISUAL=1`) and **no snapshot directory exists** (`ls e2e/*-snapshots` → not found), so it cannot pass or fail anywhere today. The statement "nothing captures or compares a screenshot" should read "an opt-in sweep exists with no baselines".
- **`TEST_STATUS.json` unit/component notes** said "390 vitest file(s) under app/tests"; actual 389. My `registry` run corrected the note.
- **`TEST_REGISTRY.json`** (2026-11-12): 778 suites / 8,048 cases. Vitest reports 6,605 app tests and contract 201; e2e declarations 612; the server's share I do not count. Plausible, NOT VERIFIED.
- **`docs/TESTING.md`** ("Last verified 2026-09-06"): lists `gates` as six checks (it is thirteen plus registry/expand-assertions), says "No tablet viewport" and "No RTL viewport project" (`e2e/tablet.spec.ts` and `e2e/rtl-layout.spec.ts` exist and are wired into `ci.yml:680,721`), "coverage figure unpublished" (now measured, 3.).

### 4.7 Playwright suites and what each needs to run

I ran only `e2e/auth.spec.ts`. The rest, with prerequisites:

| Suite | Files | Needs | Run here? |
|---|---|---|---|
| Fixture lane (`desktop`, `mobile` projects), 60 top-level specs incl. the 23 golden-path journeys, a11y, axe, tablet, RTL, security-headers, offline | 60 | Chromium (installed) + the config's own `npm run build && npm run preview` (self-contained; writes `dist/`) | Partly: `auth.spec.ts` only. Whole suite = tablet ~3,500 + a11y-inventory ~880 + rtl 870 checks and the specs; hours |
| Quadrants (`light-en`, `dark-en`, `light-ar`, `dark-ar`) | 40 in `e2e/quadrants` + `theme-quadrant.spec.ts` | same | No |
| Live (`playwright.live.config.ts`, `e2e/live/`) | 9 | PostgreSQL 16 + migrations + seed + API (`scripts/e2e-live-server.ts`); Docker not running | No — NOT VERIFIED |
| Store screenshots (`playwright.store.config.ts`) | | Chromium; generates assets | No |
| `npm run smoke`, `npm run golden`, `npm run audit-arabic` | scripts | A preview server on `:4173` | No |
| `e2e/visual.spec.ts` | 1 | `VISUAL=1` and baselines generated on the CI Linux image | No (no baselines exist) |

---

## 5. Defects and risks

| ID | Sev | Finding | Evidence | Tag | Suggested fix |
|---|---|---|---|---|---|
| D-01 | HIGH | App test suite is red on this tree: 98 tests in 46 files, deterministic. `ci.yml` runs it (`ci.yml:53`), so CI would fail. AGENTS.md demands `gates && typecheck && test` before finishing | `app-test.log`: `Test Files 46 failed \| 353 passed (399)`; isolated rerun same 98 | VERIFIED | Triage per table 4.1; do not edit assertions to pass — fix the stale seeds/headings, then re-baseline |
| D-02 | HIGH | Seven committed test files import `react-router-dom`, which is not a dependency; the suites cannot load, including the rewritten login test that guards the demo-removal change | `auth-login.test.tsx:2`; `package.json`/lockfile list only `react-router`; 7 files by `git ls-files` grep | VERIFIED | Change the import to `react-router` (18 sibling tests already do) |
| D-03 | MEDIUM | ~23 (up to ~38) component tests seed through `repository.*.create()` which the fixture refuses by design; the tests are stale and now test nothing | `mock.ts:175-182, 241-259`; `tools.test.tsx:46` | VERIFIED (23) / INFERRED (rest) | Seed with `seedFixtureRows`; add the live-API variant where write behavior is the point |
| D-04 | MEDIUM | Design-port screens lost their tests: workshop inspection/estimate/delivery/stage, sidebar, workflow stepper, kiosk, onboarding progress, inventory search all assert the old DOM | table 4.1 F3, F5, F6, F11 | VERIFIED | Rewrite against the board DOM (ask lane 05 whether the new DOM is right first) |
| D-05 | HIGH | Coverage gate is red and not in CI: functions 50.56% < 60, branches 50.46% < 75; `Charts.tsx` 47.82% branches vs 90 (partly because its own tests fail) | `app-coverage-reportOnFailure.log`; `grep coverage ci.yml` finds only a comment (line 97) | VERIFIED | Decide: re-baseline downward in a recorded decision or schedule coverage; if kept as a gate, add it to CI. The config comment still cites "28.4% / 81.8% / 65.2%" |
| D-06 | HIGH | Entry chunk is 315.0 kB, 15 kB over its 300 kB budget; `check-bundle` fails. Whether it fails on `HEAD~1` or only with the demo-removal/port work, NOT VERIFIED | `check-bundle.log`: `index-C1eDDdgG.js is 315.0 kB, over its 300 kB budget (the entry chunk)`. `ci.yml` runs `check-bundle` in the build job | VERIFIED (on this tree) | Find what pulled a module into the entry (`src/routes/index.tsx`, `FeatureScreenRoute.tsx` pattern per the gate's own hint) |
| D-07 | LOW | `check-sw` regex `const PRECACHE = (\[[\s\S]*?\])\n` fails when `dist/sw.js` has CRLF line endings, which happens on a Windows checkout (`public/sw.js` is `i/lf w/crlf`); build-sw reports OK, check-sw reports FAIL. CI on Linux is unaffected | `scripts/check-sw.mjs:39`; `dist/sw.js` contains `\r`; regex with `\r?\n` matches | VERIFIED | Use `\r?\n` in the regex (or normalize EOLs in build-sw) |
| D-08 | MEDIUM | `DataTable` compact mode uses icon `Rows3`, which is not in the icon registry: it renders nothing at runtime | `DataTable.tsx:116`; `icon-registry.test.ts`: `Rows3 (src\components\ui\DataTable.tsx)` | VERIFIED | Register the icon or use an existing one |
| D-09 | LOW | Timing-sensitive test: `technician-jobs-redirect` failed 2 of 4 tests in 1 of 3 full runs (the earlier "known red") | `app-coverage.log`; test lines 57-59 plain `waitFor` | VERIFIED (flake) | Wait on the route, not a fixed timeout |
| D-10 | MEDIUM | `e2e/auth.spec.ts` "register link" races the lazy route and fails 3/3 locally | `e2e-auth-register-x3.log`; screenshot shows page rendered | VERIFIED | `waitFor` the heading rather than the absence of the word "Loading" |
| D-11 | MEDIUM | Arabic dictionaries carry dead entries: ratchet 1,605 > 1,550; 3 supplement keys with no English source; duplicate keys `Applying...`, `Breadcrumb` (duplicate would win and hide one) | `ar-coverage.test.ts`, `i18n-supplement.test.ts` failures | VERIFIED | Remove/merge the entries (these are real data findings, tests are right) |
| D-12 | MEDIUM | The committed generated registry artifacts were out of date: running `npm run registry` changed 9 tracked files (generatedAt, `designedMobileOwed` 1→2, mobile design count 171→170, 389 vs 390 files, master-registry/ledger docs) | `status-post-registry.txt`; `git diff --stat` 30 insertions / 26 deletions; CI's `registry` step would fail on drift | VERIFIED | Commit the regenerated files, or revert (my delta, section 8) |
| D-13 | MEDIUM | MVP scope ledger accounts for 462 of 464 registered screens | `mvp-scope-reconciliation.test.ts` ×3 | VERIFIED | Attribute the two screens |
| D-14 | MEDIUM | `route-smoke` credits 464 routes with `innerHTML.length > 0`; the registry's `e2eCovered 464`/`axeSwept`/`tabletVerified`/`arabicVerified` are route-membership counts, not results | `route-smoke.test.tsx:199`; `build-registry.mjs:1522,1668-1681,2343-2353` | VERIFIED | Record result-based status (pass counts with commit SHA) beside membership |
| D-15 | MEDIUM | Golden-path record has no commit stamp, 7 days old; `ci.yml:314` says 16 of 23 fail | `GOLDEN_PATHS.json` keys; `ci.yml:314` | VERIFIED | Re-run `npm run golden -- --ratchet` and stamp `releaseSha` |
| D-16 | LOW | `nav-contract` unit test cannot load: it no longer enforces that nav labels have Arabic | `nav-contract.test.ts:12-18` | VERIFIED | Use `await loadArOverrides()` as `ar-coverage.test.ts` does |
| D-17 | LOW | `e2e/keyboard.spec.ts:74` runtime-skips when the create control is absent; `e2e/states.spec.ts:39` never runs on fixtures | file lines | VERIFIED | Fail instead of skipping, or move the cases to the live lane |
| D-18 | LOW | Two near-duplicate component test files; `crm-gaps.test.ts` greps source text | 4.4 items 2, 3 | VERIFIED | Merge; replace with a behavior test |
| D-19 | MEDIUM | `DEMO_PASSWORD` remains exported from the contract and used as the live-lane credential after the demo logins were removed from the UI | `fixtures.ts:26,41,87`; `workshop-full-flow.spec.ts:39,84`; `verify-live-api.mjs:58`; `server/src/db/seed.ts` | VERIFIED (presence) | Out of my lane: security/server lanes decide whether the seeded password can ever exist outside test DBs |

---

## 6. Record versus code

| Record | Says | Code says |
|---|---|---|
| `audit-2026-11-10/04-testing-ci.md` | app suite 6,225/6,225 green, 345 files | 399 files, 98 failing now (section 2) |
| same | coverage 62.27% lines / 51.33% branches / 52.47% functions | 60.89 / 50.46 / 50.56 (with 98 failing tests; not comparable like-for-like) |
| same | "known red" `technician-jobs-redirect` does not reproduce | Fails intermittently under load (D-09) |
| `project-control/STATUS.json` | `e2eCovered 464, axeSwept 464, tabletVerified 464, arabicVerified 464, contentAsserted 461` | Static membership counts (`build-registry.mjs`); no run result backs them |
| `GOLDEN_PATHS.json` / `STATUS.json` | 23/23 passing | 2026-11-07 record, no commit; `ci.yml:314` says 16 of 23 fail |
| `TEST_STATUS.json` visual | "never written" | `e2e/visual.spec.ts` exists, opt-in, no baselines |
| `TEST_STATUS.json` | 390 vitest files under `app/tests` | 389 (fixed by my registry run) |
| `docs/TESTING.md` | `gates` = 6 checks; no tablet/RTL project; coverage unpublished | 13-check chain; tablet and RTL specs exist and are wired in CI; coverage measured above |
| `app/vitest.config.ts` comment | measured 28.4% lines / 81.8% branches / 65.2% functions | 60.89 / 50.46 / 50.56 |
| test headers, e.g. `workshop-inspection.test.tsx` | "heading is the board's own title" | Heading is `Multi-point inspection`, test looks for `Vehicle Inspection` |

---

## 7. Status of items the 2026-11-10 audit/position listed in this lane

| Item | Status | Evidence |
|---|---|---|
| App suite green (6,225/6,225) | **Changed — now red** | 98 failing |
| "Known red" `technician-jobs-redirect` | Open as an intermittent flake | D-09 |
| Coverage gate red and not in CI | **Open** (same direction) | D-05 |
| Arabic coverage test "cannot fail" | **Changed**: the ratchet and supplement tests now fail on real drift (F9) |
| Golden record unattributable (no `releaseSha`) | **Open** | D-15 |
| Visual regression 0 / msw integration 0 | **Open**: msw still unused; visual exists as an opt-in with no baselines | 4.6 |
| 313 of 439 screens had no component test | **Open**: 316 of 464 | 4.5 |
| Mobile/Playwright suites never run in that audit | Open: only `auth.spec.ts` run now | 4.7 |
| Release-gate / server-suite items | Not in my lane | — |

---

## 8. Tree state and files my commands created or modified

`status-before.txt` (37 lines) vs `status-after.txt`. Between them the owner committed `805b98d384`, which is why the 16 app/doc entries disappear from the "after" list; that is not my doing. Other agents in the same session created many junk untracked entries in the root (`?? e.screenId`, `?? SPA`, `?? 0`, `?? ${rel}` …, produced by shell redirections in their commands), which is why the untracked list grew; none is mine.

**Tracked files I modified** (by running `npm run registry` once, as instructed; no revert done):
`app/src/data/generated/master-registry.ts`, `docs/MASTER_GAP_REPORT.md`, `docs/MASTER_SCOPE_REGISTRY.md`, `docs/SALIS_AUTO_MASTER_MATRIX.md`, `project-control/BLOCKERS.json`, `project-control/MASTER_REGISTRY.json`, `project-control/STATUS.json`, `project-control/TEST_STATUS.json`, `project-control/tracker/tracker-data.json` (9 files, 30 insertions, 26 deletions; content: `generatedAt` 2026-11-12→2026-11-14, `designedMobileOwed` 1→2, a 171→170 mobile-design count, vitest file count 390→389, plus smaller matrix lines).
`expand-assertions`, `gen:headers` and every `check-*` gate changed **no** tracked file (status diffs: `status-post-expand.txt`, `status-post-genheaders.txt`).

**Git-ignored output created or refreshed**: `app/dist/` (build), `app/coverage/`, `app/test-results/` (Playwright failure artifacts; ignored by `app/.gitignore:10`), vite/vitest caches.
**My scratch files**: only under `audit-2026-11-14/_work/lane08/` plus this report.
`/tmp` helper scripts were copies of `analyze-tests.mjs` and `screen-test-import-scan.mjs`.

---

## 9. What remains (ordered)

1. **Fix the seven `react-router-dom` imports** and `nav-contract`'s `AR_OVERRIDES` import — S; unblocks 8 suites, including the login test guarding the demo removal.
2. **Move fixture seeding to `seedFixtureRows`** across the ~23–38 stale tests — M; restores the compliance/tools/vendor-bill/vehicle/parts/technician coverage.
3. **Re-baseline the design-port tests** (workshop inspection/estimate/delivery/stage, sidebar, stepper, kiosk, auth-chain, inventory search, money format, `Charts`) — M–L; blocks a green CI.
4. **Decide the coverage policy** (re-baseline with a recorded decision, or raise coverage) and wire `npm run coverage` into CI, or delete the gate — S to decide; blocks honesty of the 75/60 thresholds.
5. **Entry chunk back under 300 kB** and the `check-sw` CRLF regex — S–M each; blocks the CI build job (bundle) — D-06, D-07.
6. **Add the missing `Rows3` icon**, clean Arabic dictionaries (1,605 → ≤1,550; dead/duplicate keys), attribute the two unscoped screens in the MVP ledger — S each.
7. **Commit (or revert) the regenerated registry artifacts** — S; D-12.
8. **Run and stamp the Playwright suites against this commit** (`npm run golden -- --ratchet`, `smoke`, `audit-arabic`, a11y/tablet/RTL sweeps, the live lane with a database) and add result-based status beside the membership-based status — L; blocks any claim that `STATUS.json`'s 464/464 figures or 23/23 golden paths are true.
9. **Fix the racing `register link` e2e and the `technician-jobs-redirect` timing** — S.
10. **Component tests for the uncovered module families** (`ai`, `compliance`, `insurance`, `dashboard`, `bi`, `call-center`, `settings`, `fleet`) and the first MSW integration test — L.

---

## 10. Coverage statement

**Examined and executed**: contract typecheck and tests; app typecheck; full app vitest suite three times plus an isolated re-run of the 46 failing files; app coverage (second and third runs); production build (`SALIS_BUILD_KIND=test`); `check-bundle`, `check-sw`; 17 gate scripts individually; `registry`, `expand-assertions`, `gen:headers` once each; Playwright `e2e/auth.spec.ts` (desktop) and its failing case ×3. I read the briefing and the 2026-11-10 testing lane report in full, AGENTS.md, the sweeps agent definition, `docs/TESTING.md`, `TEST_STATUS.json`, `STATUS.json` totals, `GOLDEN_PATHS.json`, `BASELINE.json`, `vitest.config.ts`, `playwright.config.ts` and the registry code that computes the 464-counts.

**Examined by reading only**: 43 test files (first tests and assertions, not whole files), the 98 failure messages, `mock.ts`, `Money.tsx`, `Sidebar.tsx`, `WorkshopInspection.tsx`, `check-sw.mjs`, `build-sw.mjs`.

**Not examined / not run**:
- Playwright: 108 of 109 spec files (the rest of the fixture lane, the 40 quadrant specs, the 9 live specs, the store-screenshot config, visual sweep), `npm run smoke`, `golden`, `audit-arabic`, `verify:api` — preview server, hours of runtime, or a database (Docker is not running). Their results are NOT VERIFIED.
- `docs/MASTER_TEST_STRATEGY.md`, `.agents/skills/test-guard/SKILL.md` and `.claude/skills/salis-verify` were not read in full; `TEST_REGISTRY.json` (41k lines) was not walked, only its totals.
- Per-failure diagnosis for `inventory-search`, `sal-batch-1`, `templates`, `feature-definitions`, `jsx-props` and the eight F2b files is partial (F11, F10, F2b).
- Whether the 315.0 kB entry overage and the red tests exist on `HEAD~1` (before the demo-removal commit): not checked (no checkout/stash permitted).
- The server suite and all server-side test claims belong to another lane.
- Coverage numbers were measured while 98 tests were failing; they understate what a green suite would measure.
