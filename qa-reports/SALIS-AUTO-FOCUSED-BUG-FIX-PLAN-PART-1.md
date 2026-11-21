# SALIS AUTO — Bug-Fix Plan Part 1: Runtime Failures, Conversion, and Write Integrity

## 1. Purpose, scope, and evidence

This is **Part 1 of 4** of the focused SALIS AUTO bug-fix and regression plan. It is a standalone implementation brief for **SAL-01, SAL-02, SAL-03, SAL-04, SAL-05, and SAL-06**.

It is a planning deliverable only: it does not authorize production writes, external-provider calls, or a deployment. The unchanged master plan is `qa-reports/SALIS-AUTO-FOCUSED-BUG-FIX-PLAN.md`.

Each finding has an observed result, a source-level hypothesis or parity note, implementation steps, an owner, dependencies, acceptance criteria, and at least one named regression. Root causes marked as hypotheses must be confirmed by reproduction before editing; audit evidence is not a substitute for a current-source stack trace.

### Evidence base

- `qa-reports/SALIS-AUTO-LIVE-QA-REPORT.md`
- `qa-reports/SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json`
- `qa-reports/SALIS-AUTO-LIVE-QA-TARGETED-RESULTS.json`
- `qa-reports/full-site-audit.mjs`
- `qa-reports/targeted-flow-audit.mjs`
- `qa-reports/build-qa-report.mjs`

The final audit covers 177 matrix entries, 418 generic button interactions, 72 dialog passes, 7 standalone form passes, 17 tab-state visits, and 17 targeted scenarios. Forty-five routes exposed API/no-data notices. The deployed site is a fixture/demo build without a writable API. **An explicit no-API refusal is an honest boundary, not proof of persistence.**

## 2. Release/source parity gate — complete before this batch

The deployed release and this branch are not always equivalent. Fixing the current tree without establishing parity could either miss the deployed defect or revert newer correct behavior.

Known differences and conflicts:

1. `app/src/data/repository/mock.ts` currently implements mutable, session-local create/update/delete operations and resets them on reload. In contrast, `app/src/data/http/repository.test.ts` expects mock create/update/delete to throw `RepositoryError`. Several screen comments also say fixture writes refuse. This is a current-tree contract conflict; no assumption is made that those tests currently pass.
2. Deployed lead conversion is a silent no-op, while current `app/src/screens/crm/LeadDetail.tsx` opens `app/src/screens/crm/ConvertLeadModal.tsx` and calls the conversion API.
3. Deployed `/` resolves to `/2030/`; current React routing in `app/src/routes/index.tsx` points `/` to `/public-portal/landing`, but `app/vercel.json` redirects `/` to `/2030/`. Root `vercel.json`, `netlify.toml`, and `nginx.conf` do not make the same decision. Hosting therefore changes the result.
4. Current `app/src/screens/workshop/JobDetail.tsx` and `app/src/screens/workshop/JobCards.tsx` do not contain all the deployed literals associated with SAL-22 and SAL-23. Those findings need release-SHA reproduction before choosing an edit.
5. Current navigation filtering in `app/src/data/rbac.ts` already calls the same `canScreen` predicate used by `app/src/routes/RequireAccess.tsx`; SAL-18 may consequently be deployed-only or configuration-specific.

For each batch:

1. Record the deployed release SHA, current branch SHA, build mode, API base configuration **without exposing secrets**, and hosting platform.
2. Reproduce the finding against the deployed artifact and the exact current branch. Capture browser console, `pageerror`, network refusal, and screenshot/trace where relevant.
3. Classify it as **current and deployed**, **deployed-only**, **current-only**, or **not reproducible pending configuration**.
4. Fix the still-valid root cause. For deployed-only findings, first determine whether the correct action is to deploy the newer intended SHA rather than write another code fix.
5. Put the release SHA in test metadata and the final verification report. Do not report a fix as live-verified while a different SHA is deployed.

## 3. Decisions that must be explicit

### D1 — Demo-write contract (Batch 1 gate)

**Recommended default: fixture writes refuse centrally and honestly.** The repository already has a test describing that contract, and it avoids success copy that implies durability.

- Implement one policy in `app/src/data/repository/mock.ts`; do not scatter special cases across screens.
- Fixture create/update/delete/bulk variants must follow the same policy.
- Success toasts, success panels, navigation, and row insertion occur only after an accepted write resolves.
- Rewrite existing fixture CRUD tests that currently expect temporary success. Do not add new refusal tests beside old success tests and leave the suite contradictory.
- If Product instead chooses temporary demo writes, every affected success toast and inserted row must say **“temporary demo session only”**, and reload disappearance must be an explicitly tested outcome. A temporary row must never produce “recorded”, “saved”, or equivalent durable-success wording. This alternative requires a deliberate, repository-wide change to `app/src/data/http/repository.test.ts`, not a silent test deletion.

The examples in §7 of this part assume the recommended refusal policy. Writable persistence assertions belong only in the live/staging lane.

## 4. Execution scope and ownership

| Batch | Findings | Primary owner | Required collaborators | Exit condition |
|---|---|---|---|---|
| 1 — Runtime and write integrity | SAL-01–SAL-06 | Frontend/data-layer engineer | QA, Product for D1, Backend for writable verification | No crash/no-op/false durable success; one coherent fixture policy; writable records persist |

Batch 1 establishes the write contract on which Batch 2 lifecycle tests depend. Do not merge Batches 1 and 2 into one large change.

## 5. Batch 1 — Runtime failures, conversion, and write integrity

### SAL-01 — Template creation crashes the screen (High)

**Observed.** A valid New template submission reaches “Cannot read properties of undefined (reading length)” and the global error boundary, reproduced twice on the deployed site.

**Current-source diagnosis.** `app/src/screens/admin/Templates.tsx` reads `r.placeholders.length`. `app/src/screens/admin/TemplateFormModal.tsx` submits the form fields but not a derived `placeholders` array. With the current mutable fixture repository, a newly created row can therefore lack `placeholders`; this strongly explains the crash. The same assumption must be checked at every row-normalization boundary, not patched only with an error boundary.

**Implementation.**

1. Reproduce with a template whose body has no placeholders and capture the stack.
2. Normalize repository/presenter rows so `placeholders` is always a valid array, or derive it through one shared function before the row reaches table/mobile rendering. Preserve server-provided values where authoritative.
3. Render defensively at the table boundary as secondary protection; do not hide the global error boundary or swallow exceptions.
4. Apply the D1 fixture policy. On fixture refusal, keep the dialog open with a localized refusal and no success toast. On a writable lane, create must return a complete row and survive reload.
5. Cover desktop and mobile render paths, including a created row with no derived fields.

**Files.** `app/src/screens/admin/Templates.tsx`, `app/src/screens/admin/TemplateFormModal.tsx`, `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts`; inspect the document-template API presenter in `server/src/routes` only if the reproduced stack shows the live response is also unnormalized.

**Acceptance.** No `pageerror` or error boundary; placeholder count/list is valid for seed, created, and edited rows; no false success in fixture mode; a live-created template is readable after reload and in a fresh session.

**Regression.** `SAL-01-created-template-without-derived-placeholders-renders` (unit), `SAL-01-fixture-create-is-honest-and-never-crashes` (fixture Playwright), and `SAL-01-live-template-create-reload` (writable Playwright).

### SAL-02 — Lead creation throws after a success toast (High)

**Observed.** A valid lead produces “Lead added” and then “Cannot read properties of undefined (reading replace)” with the global error boundary.

**Current-source hypothesis.** `app/src/screens/crm/LeadFormModal.tsx` awaits create, shows the toast, and closes; `app/src/screens/crm/pipeline.tsx` immediately renders the created row. `app/src/screens/crm/shared.tsx` calls `value.replace` in `Tone`, so a missing or invalid display value is a plausible crash point. The deployed stack was not captured, so this remains a hypothesis until reproduced.

**Implementation.**

1. Capture the exact undefined field and determine whether it is omitted by the form, mock repository, or API presenter.
2. Normalize lead stage/status/source values at the repository boundary using the contract vocabulary. Keep display components defensive as secondary protection, with an intentional fallback rather than an exception.
3. Make success contingent on a completed accepted write. Under D1 refusal, show no “Lead added” toast and insert no row.
4. Verify English/Arabic and desktop/mobile pipeline rendering. Add live create/reload/fresh-session coverage.

**Files.** `app/src/screens/crm/LeadFormModal.tsx`, `app/src/screens/crm/pipeline.tsx`, `app/src/screens/crm/shared.tsx`, `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts`, and the lead presenter/route reached through `app/src/data/repository` if live normalization is implicated.

**Acceptance.** A complete valid lead either returns an honest fixture refusal or renders as a coherent row; success and runtime failure never coexist; all rendered enum values are known and localized; live creation persists.

**Regression.** `SAL-02-created-lead-row-has-normalized-display-values` (unit), `SAL-02-lead-create-never-combines-success-and-pageerror` (fixture), and `SAL-02-live-lead-create-reload` (writable).

### SAL-03 — Convert to Opportunity is a silent no-op (High)

**Observed.** On Tariq Al-Dosari’s lead, conversion leaves stage, content, and URL unchanged and provides no status or error.

**Parity note and source direction.** Current `app/src/screens/crm/LeadDetail.tsx` opens `app/src/screens/crm/ConvertLeadModal.tsx`; `app/src/screens/crm/api.ts` posts `crm/leads/:id/convert` and refuses fixture mode. The modal invalidates lead/opportunity queries, shows success, and navigates only after the request resolves. This differs from the deployed no-op and may already be newer correct behavior.

**Implementation.**

1. Reproduce against the release SHA and current branch. If current behavior already opens a modal and reports fixture refusal, treat deployment parity as the first fix rather than replacing the modal.
2. Keep the action unavailable on converted leads. While pending, prevent duplicate submission and expose progress.
3. Fixture acceptance is an explicit localized refusal, unchanged lead stage, no success toast, and no opportunities navigation.
4. Writable acceptance is one transaction: one opportunity, converted lead, query refresh, and navigation to the new opportunity/list. Repeating the request or double-clicking must not create a duplicate.
5. Confirm the server’s idempotency behavior with an API regression; do not infer it solely from a toast.

**Files.** `app/src/screens/crm/LeadDetail.tsx`, `app/src/screens/crm/ConvertLeadModal.tsx`, `app/src/screens/crm/api.ts`, the CRM conversion route and its existing server tests (locate from the `crm/leads/:id/convert` registration during reproduction), and `app/e2e/crm-lead-conversion.spec.ts`.

**Acceptance.** Every click produces an observable result. Fixture mode refuses honestly; writable mode creates exactly one opportunity and persists the converted lead after reload/fresh session; repeat conversion is idempotent or returns the existing result without duplication.

**Regression.** `SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change`, `SAL-03-live-conversion-creates-one-opportunity-and-persists`, and `SAL-03-conversion-repeat-does-not-duplicate` (server/writable).

### SAL-04 — Feedback claims recording but resets after reload (High)

**Observed.** A five-star submission shows “Your rating has been recorded” although reload restores an empty form and there is no writable API.

**Current-source diagnosis.** `app/src/screens/registry/CustomerFeedback.tsx` sets `submitted` only after `useCreate('feedback')` resolves. The mutable fixture repository currently resolves locally, so the durable-success copy is misleading. The screen comment says fixture submission refuses, demonstrating the same contract drift as D1.

**Implementation.**

1. Apply D1 centrally. Under the recommended policy, `useCreate('feedback')` rejects and the existing error path displays the localized no-API refusal.
2. Do not set `submitted` on refusal. Never show “recorded” for a temporary/local-only mutation.
3. If Product selects the temporary alternative, replace the success panel with explicit temporary-session wording and do not call it recorded; the recommended policy remains refusal.
4. In the writable lane, create isolated feedback tied to a generated completed job/customer where required, then prove it through an authorized readback after reload/fresh session. Do not contact a customer or send a message.

**Files.** `app/src/screens/registry/CustomerFeedback.tsx`, `app/src/screens/registry/writes.tsx`, `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts`, `app/e2e/crm-lead-conversion.spec.ts`, and the feedback route/tests if writable readback exposes a contract gap.

**Acceptance.** Fixture mode shows an error, retains a non-success state, and never claims recording. Live success appears only after the API accepts the write and the record can be read back after reload/fresh session. Category ratings and comments retain the documented serialization.

**Regression.** `SAL-04-fixture-feedback-refusal-never-claims-recorded` and `SAL-04-live-feedback-success-requires-reload-persistence`.

### SAL-05 — Seeded customer and vehicle edits fail with missing IDs (Medium)

**Observed.** Saving unchanged Ahmed Al-Rashid and vehicle RUH 4821 records produces “This record has no id, so it cannot be saved”.

**Current-source diagnosis.** `app/src/screens/registry/CustomerForm.tsx` and `app/src/screens/registry/VehicleForm.tsx` require `rowId`; generated rows in `app/src/data/generated/tables.ts` lack usable persistence IDs. This is an honest low-level guard surfacing in the wrong vocabulary.

**Implementation.** Apply D1 before the row-ID guard leaks: disable/refuse fixture edit with “demo data; saving needs the API”, not “record has no id”. Keep the low-level guard as defence in depth. Do not invent production ULIDs for generated fixtures merely to simulate persistence. Live edit must use the server `_id`/ULID and verify version conflicts still refuse safely.

**Files.** The two forms above, `app/src/screens/registry/writes.tsx`, `app/src/data/generated/tables.ts` (read-only evidence; do not hand-edit generated output), `app/src/data/repository/mock.ts`, and existing customer/vehicle E2E specs.

**Owner/dependencies.** Frontend/data engineer; D1; Backend only for live edit/readback issues.

**Acceptance.** Fixture users see a product-level demo refusal/disabled explanation; no implementation-only ID error. Live unchanged and changed edits succeed with a valid server ID, persist after reload, and stale versions are rejected without overwriting newer data.

**Regression.** `SAL-05-seeded-fixture-edit-uses-demo-boundary-copy` and `SAL-05-live-customer-vehicle-edit-persists-by-server-id`.

### SAL-06 — Customer and vehicle create success is temporary (Medium)

**Observed.** Add Customer and Add Vehicle show success and insert rows, but both disappear after reload.

**Current-source diagnosis.** This is the direct consequence of session-local writes in `app/src/data/repository/mock.ts` combined with generic “added” success in the registry forms. The dialogs disclose demo mode, but the outcome wording still implies persistence.

**Implementation.** Implement D1 once, then update customer/vehicle forms and all generic CRUD call sites to follow it. Rewrite the temporary in-memory create/edit/delete assertions in `app/e2e/crud-flow.spec.ts` and related specs. Replace fixed `waitForTimeout(500)` calls with observable expectations. Extend the existing live customer persistence pattern to vehicle and ensure fresh-session readback.

**Files.** `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts`, `app/src/screens/registry/CustomerForm.tsx`, `app/src/screens/registry/VehicleForm.tsx`, `app/e2e/crud-flow.spec.ts`, `app/e2e/customers.spec.ts`, `app/e2e/live/customer-persistence.spec.ts`, and the proposed live write-integrity spec listed in §6.

**Owner/dependencies.** Frontend/data engineer and QA; D1; writable staging API for persistence proof.

**Acceptance.** One repository-wide policy; no contradictory tests; no unqualified temporary success; live customer and vehicle creates persist after reload and fresh session.

**Regression.** `SAL-06-fixture-create-policy-is-consistent-for-customer-and-vehicle`, `SAL-06-live-vehicle-create-reload-fresh-session`, and the existing live customer persistence scenario retained as a must-pass adjacent test.

## 6. Regression matrix

Proposed new specs (these paths do not exist yet and must not be treated as inspected source):

- `app/e2e/sal-batch-1.spec.ts` — proposed fixture regressions for SAL-01–SAL-06.
- `app/e2e/live/sal-write-integrity.spec.ts` — proposed writable-only persistence/idempotency cases; never included in fixture CI.
- `app/src/screens/admin/Templates.test.tsx` — proposed row-normalization/render unit tests.

| ID | Named regression mapping | Fixture PR lane | Writable staging/live lane | Server/unit complement |
|---|---|---|---|---|
| SAL-01 | `SAL-01-created-template-without-derived-placeholders-renders`; `SAL-01-fixture-create-is-honest-and-never-crashes`; `SAL-01-live-template-create-reload` | Yes | Yes | Template normalization unit |
| SAL-02 | `SAL-02-created-lead-row-has-normalized-display-values`; `SAL-02-lead-create-never-combines-success-and-pageerror`; `SAL-02-live-lead-create-reload` | Yes | Yes | Lead row normalization unit |
| SAL-03 | `SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change`; `SAL-03-live-conversion-creates-one-opportunity-and-persists`; `SAL-03-conversion-repeat-does-not-duplicate` | Yes | Yes | Conversion transaction/idempotency API test |
| SAL-04 | `SAL-04-fixture-feedback-refusal-never-claims-recorded`; `SAL-04-live-feedback-success-requires-reload-persistence` | Yes | Yes | Feedback API readback if needed |
| SAL-05 | `SAL-05-seeded-fixture-edit-uses-demo-boundary-copy`; `SAL-05-live-customer-vehicle-edit-persists-by-server-id` | Yes | Yes | Optimistic-version edit coverage |
| SAL-06 | `SAL-06-fixture-create-policy-is-consistent-for-customer-and-vehicle`; `SAL-06-live-vehicle-create-reload-fresh-session` | Yes | Yes | Mock repository contract tests |

## 7. Copy-ready Playwright examples for the four High findings

These examples target the **fixture lane** and assume D1’s recommended refusal policy. They are starting implementations for the proposed `app/e2e/sal-batch-1.spec.ts`; final assertions should use the exact approved localized refusal copy. They intentionally do not expect durable fixture success. The writable companions in the matrix belong in `app/e2e/live/sal-write-integrity.spec.ts` and must use the existing live fixtures/sign-in helpers.

```ts
import { test, expect, type Locator, type Page } from '@playwright/test'
import { gotoReady, seedRole } from './helpers'

const demoRefusal = /Saving needs the API|demo data|VITE_API_URL/i

async function expectVisibleDemoRefusal(scope: Locator) {
  await expect(scope.getByRole('alert')).toContainText(demoRefusal)
}

async function openTemplateDialog(page: Page) {
  await gotoReady(page, '/templates')
  await page.getByRole('button', { name: 'New template' }).click()
  return page.getByRole('dialog', { name: 'New template' })
}

test.describe('SAL Batch 1 — fixture write integrity', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-01-fixture-create-is-honest-and-never-crashes', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    const dialog = await openTemplateDialog(page)
    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('QA template without placeholders')
    await dialog.getByRole('textbox', { name: 'Template text' }).fill('Plain template body')
    await dialog.getByRole('button', { name: 'Create template', exact: true }).click()

    await expectVisibleDemoRefusal(dialog)
    await expect(page.getByText('Template created', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Templates' })).toBeVisible()
    expect(pageErrors).toEqual([])
  })

  test('SAL-02-lead-create-never-combines-success-and-pageerror', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    await gotoReady(page, '/lead-pipeline')
    await page.getByRole('button', { name: 'New Lead' }).click()
    const dialog = page.getByRole('dialog', { name: 'New Lead' })
    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('QA Lead')
    await dialog.getByRole('textbox', { name: 'Company' }).fill('QA Motors')
    await dialog.getByRole('button', { name: 'Add Lead', exact: true }).click()

    await expectVisibleDemoRefusal(dialog)
    await expect(page.getByText('Lead added', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Lead Pipeline' })).toBeVisible()
    expect(pageErrors).toEqual([])
  })

  test('SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change', async ({ page }) => {
    await gotoReady(page, '/lead-detail?name=Tariq%20Al-Dosari')
    await expect(page.getByRole('heading', { name: 'Tariq Al-Dosari' })).toBeVisible()
    await page.getByRole('button', { name: 'Convert to Opportunity' }).click()

    const dialog = page.getByRole('dialog', { name: 'Convert to Opportunity' })
    await dialog.getByRole('button', { name: 'Convert', exact: true }).click()

    await expectVisibleDemoRefusal(dialog)
    await expect(page).toHaveURL(/\/lead-detail\?name=Tariq/)
    await expect(page.getByText('Lead converted', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Convert to Opportunity' })).toBeVisible()
  })

  test('SAL-04-fixture-feedback-refusal-never-claims-recorded', async ({ page }) => {
    await gotoReady(page, '/customer-feedback')
    const rating = page
      .getByRole('radiogroup', { name: 'Overall rating' })
      .getByRole('radio', { name: '5 stars' })
    await rating.click()
    await page.getByRole('button', { name: 'Submit Feedback' }).click()

    await expectVisibleDemoRefusal(page.getByRole('main'))
    await expect(page.getByText('Thank you for your feedback', { exact: true })).toHaveCount(0)
    await expect(page.getByText(/Your rating has been recorded/)).toHaveCount(0)

    await page.reload()
    await expect(
      page.getByRole('radiogroup', { name: 'Overall rating' }).getByRole('radio', { name: '5 stars' }),
    ).toHaveAttribute('aria-checked', 'false')
  })
})
```

Additional requirements for these examples:

- Add a live SAL-01 test that actually creates a template and asserts the returned/reloaded row, because a fixture refusal alone cannot prove the missing-`placeholders` fix. Keep the unit test with a deliberately absent derived array as the narrow crash reproducer.
- Live SAL-02/SAL-03/SAL-04 tests must use generated unique records and server/API readback. A toast or row on the current page is insufficient.
- If D1 chooses labeled temporary writes instead, rewrite these examples as a coherent set; do not retain refusal assertions. Include temporary-label and expected reload-disappearance assertions, plus the writable persistence lane.
- Use role/name locators and `expect` auto-waiting. Do not add fixed sleeps or quarantine these tests.

## 8. Test-lane and CI policy

### Fixture PR lane

- Runs this part's proposed Batch 1 spec in the existing desktop and mobile projects where applicable.
- Uses the fixture repository and proves navigation, rendering, action eligibility, validation, localized copy, accessibility, and explicit demo refusal/temporary labeling.
- Never asserts server persistence, external delivery, real runtime integration health, or payment/government success.
- Update `app/e2e/crud-flow.spec.ts`, `app/e2e/customers.spec.ts`, `app/e2e/invoices.spec.ts`, `app/e2e/estimates.spec.ts`, `app/e2e/customer-estimate-approval.spec.ts`, and other existing tests whose old expectations conflict with the approved policy.
- Remove fixed waits while touching these tests; wait for a visible control, request result, URL, or stored/read-back state.

### Writable staging/live lane

- Keep writable specs under `app/e2e/live/`; run with the existing `SALIS_E2E_LIVE=1` lane and a real test API/Postgres. Do not point them at the current no-API deployment.
- Use isolated generated customers, vehicles, leads, templates, jobs, estimates, invoices, and feedback. Use unique values per test run and clean up through authorized test APIs where supported.
- Prove persistence after reload and a fresh browser context. For financial/workflow writes, also read server state and counts directly.
- Never call real government, payment, SMS, WhatsApp, email, or messaging endpoints. The existing estimate OTP live spec’s log transport is the permitted pattern: it proves challenge handling without claiming SMS delivery.
- Do not enable writable tests against production without explicit environment authorization and isolation.

### Configuration and stability

- `app/playwright.config.ts` already separates fixture port 4173 from live port 4273, blocks live service workers, retries CI once, and retains traces on failure.
- Add `screenshot: 'only-on-failure'` at the shared `use` level; retain fixture `trace: 'on-first-retry'` and live `trace: 'retain-on-failure'`.
- Keep release SHA/lane metadata. Run new/changed regressions with `--repeat-each=5` before closing a batch; investigate every intermittent failure. Do not quarantine or skip the new regression to obtain green CI.
- Run a new test against the pre-fix code where practical and record the expected failure, then run it against the fix. For deployed-only issues, test the exact release artifact/SHA and record parity rather than adding a permanently failing test to CI.

## 9. Must-not-regress golden behavior

Preserve and rerun these verified positives after the relevant batch:

1. Anonymous `/dashboard` redirects to `/login`; authenticated wrong-role routes still deny rather than looping to login.
2. Technician QC approval remains disabled with the segregation-of-duties explanation.
3. Invoice arithmetic remains **SAR 1,840.00 subtotal + SAR 276.00 VAT = SAR 2,116.00 total**; fixture save/send remain explicit refusals.
4. Purchase-order arithmetic remains **SAR 100.00 subtotal + SAR 15.00 VAT = SAR 115.00 total**.
5. No-API payment, cancellation, estimate, invoice, job-card, kiosk, and call-log writes never report durable success.
6. Arabic mobile Job Cards remains `lang=ar`, `dir=rtl`, 390 × 844 without horizontal document overflow, and the drawer opens.
7. ROI recalculation, global search, job-card search, registration/demo-request validation, accessible Arabic error summaries, and dark mode continue to work.
8. Existing live customer reload/fresh-session persistence, paid-invoice server state, workshop-stage transition, session reload, role scope, and estimate OTP/signature behavior remain green.
9. The customer estimate OTP test must continue to prove that customer signature is separate from staff approval and that no real SMS is sent.

After Batch 2 and the availability of a writable staging API, rerun the complete golden path: customer/vehicle → job card → Check-In → Inspection → Estimate → QC → Signature → Delivery → invoice → payment/gate pass. Also rerun CRM conversion, inventory receiving/consumption, procurement, kiosk, feedback, and call logging. Do not mark any step passed from fixture rendering alone.

## 10. Batch definition of done and reporting

A finding is done only when:

1. Release/current parity is recorded and the failure has been reproduced or explicitly classified as deployed-only.
2. The root cause is confirmed; hypotheses have been replaced with observed evidence.
3. The named regression fails before the fix where practical and passes afterward; every ID in this part remains mapped; together the four parts retain all 24 IDs.
4. English and Arabic copy, token-based blue/orange styling, logical CSS, accessibility, and screen-registry rules are preserved.
5. For `app/` changes, real output is reported for `npm run gates && npm run typecheck && npm test`. For `server/` and `packages/contract/` changes, report `npm run typecheck && npm test`. Server tests require reachable Postgres; if unavailable, report them as not run/blocked, never passed.
6. Registry generation is run when registry inputs change. No dependencies, git mutations, secrets, unrelated files, or `project-control/BASELINE.json` edits are introduced.
7. Adjacent golden paths and the new stability repetitions pass with trace/screenshot artifacts on failure.
8. The intended SHA is deployed, then targeted live QA is rerun against that SHA. A local/unit pass is not a live-deployment pass.
9. The closeout lists files changed, commands and actual results, unverified items, remaining product decisions, and links to before/after evidence.

No application tests or package gates were run for this Markdown-only planning deliverable, and no production fixes or test files have been applied by this plan.
