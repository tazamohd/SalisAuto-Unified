# SALIS AUTO — Bug-Fix Plan Part 4: Role-Aware Navigation, Honest Destinations, Empty States, and Arabic

## 1. Purpose, scope, and evidence

This is **Part 4 of 4** of the focused SALIS AUTO bug-fix and regression plan. It is a standalone implementation brief for **SAL-18, SAL-19, SAL-20, SAL-21, SAL-22, and SAL-23**.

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

## 3. Execution scope and ownership

| Batch | Findings | Primary owner | Required collaborators | Exit condition |
|---|---|---|---|---|
| 4 — Navigation and product polish | SAL-18–SAL-23 | Frontend engineer | RBAC owner, Content/Support/Commercial, Arabic reviewer, QA | Role-correct navigation, honest destinations/copy, contextual empty states, Arabic mobile parity |

Batch 4 navigation work is independent of Batch 3's `/2030/` campaign-routing decision.

## 4. Batch 4 — Role-aware navigation, honest destinations, empty states, and Arabic

### SAL-18 — Owner sees inaccessible admin destinations (Low)

- **Evidence/source:** Owner navigation exposes Organizations and Super Admin but direct routes deny access. Current `app/src/components/shell/Sidebar.tsx` consumes `useSession().nav`; `app/src/providers/SessionProvider.tsx` calls `navFor`; `app/src/data/rbac.ts` filters with `canScreen`, the same predicate used by `app/src/routes/RequireAccess.tsx`. This may already differ from the deployed build.
- **Fix:** Reproduce first. If current, correct the source-of-truth role/module/screen mapping so owner lacks those nav items and superadmin retains them. Preserve direct-route denial independently. Do not hand-edit `app/src/data/generated/nav.ts` or `app/src/data/generated/rbac.ts`; update their generation inputs and run `npm run registry` when those inputs change.
- **Files:** `app/src/components/shell/Sidebar.tsx`, `app/src/providers/SessionProvider.tsx`, `app/src/data/rbac.ts`, `app/src/routes/RequireAccess.tsx`, generated nav/RBAC sources, `app/scripts/build-registry.mjs`, `app/e2e/navigation.spec.ts`, `app/e2e/live/role-scope.spec.ts`.
- **Owner/dependencies:** RBAC/frontend engineer; Backend authorization owner.
- **Acceptance:** Owner sees neither destination and direct access remains denied; superadmin sees and opens them; tenant grant overrides behave consistently; no authorization decision relies on hiding alone.
- **Regression:** `SAL-18-owner-nav-excludes-platform-operator-destinations` and `SAL-18-direct-route-and-superadmin-access-remain-correct`.

### SAL-19 — Resource links do not lead to named resources (Low)

- **Evidence/source:** `app/src/screens/public/Resources.tsx` maps Documentation→FAQ, Webinars→Contact, Case Studies→About, API Reference→Integrations.
- **Fix:** Content chooses dedicated implemented destinations or renames/removes misleading cards. No fabricated documents, webinars, case studies, or API reference. Keep only honest available resources.
- **Files:** `app/src/screens/public/Resources.tsx`, localization catalogs, and the proposed Batch 4 spec.
- **Owner/dependencies:** Content owner; public-surface engineer.
- **Acceptance:** Each card’s label, href, and destination heading agree; removed resources do not leave dead links; Arabic labels remain accurate.
- **Regression:** `SAL-19-resource-card-label-href-and-destination-agree`.

### SAL-20 — Live Chat is only a Contact link (Low)

- **Evidence/source:** `app/src/screens/public/Support.tsx` labels Contact as real-time Live Chat.
- **Fix:** Until chat exists, rename it to Contact/Support request and remove real-time claims. If Product supplies a real implemented chat destination, link to that instead. Do not add a fake chat widget or send external messages in tests.
- **Files:** `app/src/screens/public/Support.tsx` and localization catalogs.
- **Owner/dependencies:** Support/Product content owner; public-surface engineer.
- **Acceptance:** No real-time/chat promise without chat; the remaining support action reaches the actual contact/request experience.
- **Regression:** `SAL-20-support-copy-matches-the-real-destination`.

### SAL-21 — Plan comparison points to nonexistent price figures (Low)

- **Evidence/source:** `app/src/screens/public/ComparePlans.tsx` says figures live on Pricing; `app/src/screens/public/Pricing.tsx` explicitly publishes no list prices. The Book a demo link uses `/public-portal/book-demo`, which is present in generated screens, so it is not automatically another defect.
- **Fix:** Keep qualitative comparison but replace price references/CTA with Talk to Sales/request quote unless Commercial supplies approved prices. Verify both demo routes intentionally resolve to their implemented experience; do not expand scope without a failure.
- **Files:** Both public screens, localization catalogs, `app/e2e/redirects.spec.ts` if CTA routing changes.
- **Owner/dependencies:** Commercial/Product content owner; public-surface engineer.
- **Acceptance:** No copy promises unpublished figures; CTA leads to quote/sales/demo action; any published prices come from Commercial rather than test fixtures.
- **Regression:** `SAL-21-comparison-never-promises-unpublished-prices` and `SAL-21-sales-cta-resolves-to-approved-destination`.

### SAL-22 — Empty job-card sections use filter copy (Low)

- **Evidence/source:** Deployed Work items and Technician notes say “Nothing matches the current filters” with no filter active. `app/src/components/ui/States.tsx` uses that as EmptyState’s default. Current `app/src/screens/workshop/JobDetail.tsx` instead has Parts Used copy and passes demo comments to `app/src/components/ui/Comments.tsx`; therefore the exact deployed component must be located before editing.
- **Fix:** Pass explicit no-filter copy for each empty section, e.g. no work items and no technician notes. Add an optional localized empty state to Comments only if the current component needs it. Retain filter-specific copy only when filters are active; do not change the shared default blindly for every screen.
- **Files:** `app/src/screens/workshop/JobDetail.tsx`, `app/src/components/ui/Comments.tsx`, `app/src/components/ui/States.tsx`, and the exact release-SHA component found during reproduction.
- **Owner/dependencies:** Workshop frontend engineer; Arabic reviewer.
- **Acceptance:** Empty detail sections explain the actual empty resource; filtered lists still use filter copy; no invented notes/work items are introduced to make the state disappear.
- **Regression:** `SAL-22-unfiltered-job-detail-empty-copy-names-the-resource` and `SAL-22-filtered-empty-copy-remains-filter-specific`.

### SAL-23 — Arabic mobile Job Cards placeholder remains English (Low)

- **Evidence/source:** At 390 × 844 Arabic/RTL, deployed placeholder is “Card number, plate or customer”. Current `app/src/screens/workshop/JobCards.tsx` uses `t('Search job cards...')`, and `app/src/data/ar-overrides-2.ts` contains its Arabic translation. The deployed literal was not found in current `app`; this may be deployed-only or come from another release component.
- **Fix:** Reproduce against release/current and update the actual owner of the literal. Reuse the translated current key if behavior is equivalent; otherwise add both English and Arabic strings through the normal catalog. Do not translate only placeholder text while leaving its accessible label English.
- **Files:** `app/src/screens/workshop/JobCards.tsx`, `app/src/data/ar-overrides-2.ts`, generated Arabic catalogs only through their source process, `app/e2e/rtl.spec.ts`, `app/e2e/rtl-layout.spec.ts`.
- **Owner/dependencies:** Frontend localization engineer; Arabic reviewer; release parity check.
- **Acceptance:** Arabic placeholder and accessible name are Arabic; `lang=ar`, `dir=rtl`, document width remains 390 px with no horizontal overflow; drawer opens; search still filters.
- **Regression:** `SAL-23-arabic-mobile-job-search-placeholder-label-and-layout`.

## 5. Regression matrix

Proposed new specs (these paths do not exist yet and must not be treated as inspected source):

- `app/e2e/sal-batch-4.spec.ts` — proposed navigation/content/empty-state/localization regressions for SAL-18–SAL-23.

| ID | Named regression mapping | Fixture PR lane | Writable staging/live lane | Server/unit complement |
|---|---|---|---|---|
| SAL-18 | `SAL-18-owner-nav-excludes-platform-operator-destinations`; `SAL-18-direct-route-and-superadmin-access-remain-correct` | Yes | Extend `role-scope` | `navFor`/`canScreen` unit matrix |
| SAL-19 | `SAL-19-resource-card-label-href-and-destination-agree` | Yes | Deploy smoke | Approved resource-map content check |
| SAL-20 | `SAL-20-support-copy-matches-the-real-destination` | Yes | Deploy smoke | Content check |
| SAL-21 | `SAL-21-comparison-never-promises-unpublished-prices`; `SAL-21-sales-cta-resolves-to-approved-destination` | Yes | Deploy smoke | Content check |
| SAL-22 | `SAL-22-unfiltered-job-detail-empty-copy-names-the-resource`; `SAL-22-filtered-empty-copy-remains-filter-specific` | Yes | Optional detail smoke | Comments/EmptyState unit tests |
| SAL-23 | `SAL-23-arabic-mobile-job-search-placeholder-label-and-layout` | Desktop + mobile projects | Arabic deploy smoke | Translation catalog gates |

## 6. Test-lane and CI policy

### Fixture PR lane

- Runs this part's proposed Batch 4 spec in the existing desktop and mobile projects where applicable.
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

## 7. Must-not-regress golden behavior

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

## 8. Batch definition of done and reporting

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
