# SALIS AUTO — Bug-Fix Plan Part 3: Public Claims, Deployment Routing, Landmarks, and Legal Links

## 1. Purpose, scope, and evidence

This is **Part 3 of 4** of the focused SALIS AUTO bug-fix and regression plan. It is a standalone implementation brief for **SAL-13, SAL-14, SAL-15, SAL-16, SAL-17, and SAL-24**.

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

### D4 — Public claims and campaign routing (Batch 3 gate)

Product/Marketing/Security must approve capability, audit, resource, support, and pricing wording against verified capabilities. Release must decide whether `/2030/` is an intentional campaign root or whether `/` must open the normal product landing page. Encode the chosen behavior consistently for each supported hosting target.

## 4. Execution scope and ownership

| Batch | Findings | Primary owner | Required collaborators | Exit condition |
|---|---|---|---|---|
| 3 — Public truth, routing, and access | SAL-13–SAL-17, SAL-24 | Frontend/public-surface engineer | Release, Product/Marketing, Security, Accessibility | Approved copy/routing, valid landmarks and legal links, no broken internal destination |

Batch 3's `/2030/` decision is independent of Batch 4 navigation work. SAL-24 belongs here because it is a routing-integrity fix, although its source link is in Templates.

## 5. Batch 3 — Public claims, deployment routing, landmarks, and legal links

### SAL-13 — Public capability claims exceed deployed experience (Medium)

- **Evidence/source:** `app/src/screens/public/Features.tsx` promotes AI Diagnostics, Real-time Dashboard, and native Mobile Apps while corresponding deployed experiences are unavailable or API-blocked.
- **Fix:** Product/Marketing must compare each statement with the verified release capability matrix. Qualify planned/in-testing capabilities or gate them by verified availability; do not invent technical limitations or fake native downloads. Add Arabic and English copy together.
- **Files:** `app/src/screens/public/Features.tsx`, the relevant Arabic override/catalog sources, and existing public-claim/native gates.
- **Owner/dependencies:** Public-surface engineer; Product/Marketing and native capability owner sign-off.
- **Acceptance:** Every public claim maps to an approved verified capability or is explicitly qualified; claim/native/content gates pass.
- **Regression:** `SAL-13-feature-claims-match-approved-capability-wording`.

### SAL-14 — Audit-trail claims conflict (Medium)

- **Evidence/source:** `app/src/screens/public/Faq.tsx` says every change/refusal is audited; `app/src/screens/public/Security.tsx` says cross-module coverage is still in progress.
- **Fix:** Security/Product approve one precise statement based on the audit matrix. Align FAQ, Security, and repeated claims elsewhere; preserve distinctions between implemented controls, tested coverage, and API-unavailable fixture display.
- **Files:** Both public screens and relevant localization catalogs.
- **Owner/dependencies:** Security content owner; public-surface engineer.
- **Acceptance:** No absolute “every change” claim unless verified; FAQ and Security use consistent scope/limitations in both languages.
- **Regression:** `SAL-14-faq-and-security-audit-scope-agree`.

### SAL-15 — Bare domain opens the future-concept page (Medium)

- **Evidence/source:** Deployed `/` redirects to `/2030/`; the audit records illustrative figures as explicitly labelled invented. Campaign intent remains unresolved. `app/vercel.json` has the redirect; React routing, root `vercel.json`, `netlify.toml`, and `nginx.conf` do not encode one consistent policy. Static assets exist under `app/public/2030/`.
- **Fix:** Release decides campaign versus normal landing. Change the owning hosting config and React fallback together only as needed; do not delete the campaign assets to repair a redirect. Verify direct `/2030/` access, English/Arabic campaign pages, normal landing, and SPA deep links on every supported host.
- **Files:** `app/vercel.json`, `vercel.json`, `netlify.toml`, `nginx.conf`, `app/src/routes/index.tsx`, `app/public/2030/index.html`, `app/public/2030/ar/index.html`, `app/e2e/redirects.spec.ts`.
- **Owner/dependencies:** Release engineer; Product/Marketing decision; frontend only for React fallback.
- **Acceptance:** `/` has one approved destination per host; no redirect loop or stale service-worker route; concept figures remain explicitly illustrative/invented and never become actual product metrics.
- **Regression:** `SAL-15-root-resolves-to-approved-destination` and `SAL-15-concept-and-product-metrics-remain-distinct`.

### SAL-16 — Find a Garage duplicates main landmarks and IDs (Medium)

- **Evidence/source:** `app/src/components/shell/PublicShell.tsx` owns `<main id="main-content">`; `app/src/screens/public/FindGarage.tsx` renders another. This root cause is confirmed.
- **Fix:** Change the inner element to a non-main container while preserving layout. Keep one shell-owned main and one unique skip-link target. Verify skip-link focus, keyboard navigation, mobile layout, and axe.
- **Files:** Both source files, `app/e2e/find-a-garage-tiles.spec.ts`, `app/e2e/a11y.spec.ts`, `app/e2e/axe.spec.ts`.
- **Owner/dependencies:** Accessibility/frontend engineer; no product decision.
- **Acceptance:** Exactly one `main`, exactly one `main-content` ID, skip link focuses the shell main, no visual/RTL regression, no new axe violation.
- **Regression:** `SAL-16-find-garage-has-one-main-and-unique-skip-target`.

### SAL-17 — Registration consent has no legal links (Medium)

- **Evidence/source:** `app/src/screens/auth/Register.tsx` uses a single checkbox/button label containing “I agree to the Terms & Privacy Policy” without links; `app/src/screens/auth/CustomerRegister.tsx` has the same pattern.
- **Fix:** Separate the checkbox control and its accessible label from real links to `/terms-conditions` and `/privacy-policy`. Link activation must not toggle consent. Preserve required validation, keyboard order, Arabic/RTL, and both registration flows where applicable.
- **Files:** Both registration screens, localization catalogs, `app/e2e/auth.spec.ts`, and the proposed Batch 3 regression spec.
- **Owner/dependencies:** Auth/accessibility engineer; Legal only if wording changes beyond adding links.
- **Acceptance:** Both legal links are keyboard accessible and navigate to the named documents; consent remains required; clicking a link does not check the box; no nested interactive control.
- **Regression:** `SAL-17-staff-and-customer-registration-expose-working-legal-links`.

### SAL-24 — Brand Identity link resolves to 404 (Low)

- **Evidence/source:** `app/src/screens/admin/Templates.tsx` links `/brand-identity`; no corresponding route was found in `app/src/routes/index.tsx` or generated screens.
- **Fix:** Link to an existing brand-settings destination only if it actually contains brand controls. Otherwise remove the link and retain the explanatory template text. Register a new screen only if a real implemented screen exists; do not create a placeholder route.
- **Files:** `app/src/screens/admin/Templates.tsx`, `app/src/routes/index.tsx` and registry sources only if a real destination is selected, `app/e2e/navigation.spec.ts`.
- **Owner/dependencies:** Admin/frontend engineer; Product only for destination choice.
- **Acceptance:** Templates contains no dead brand link; any retained destination has the promised brand functionality and never renders 404; Arabic copy remains complete.
- **Regression:** `SAL-24-templates-brand-action-never-resolves-to-404`.

## 6. Regression matrix

Proposed new specs (these paths do not exist yet and must not be treated as inspected source):

- `app/e2e/sal-batch-3.spec.ts` — proposed public/routing/accessibility regressions for SAL-13–SAL-17 and SAL-24.

| ID | Named regression mapping | Fixture PR lane | Writable staging/live lane | Server/unit complement |
|---|---|---|---|---|
| SAL-13 | `SAL-13-feature-claims-match-approved-capability-wording` | Yes | Content smoke after deploy | Existing claim/native gates |
| SAL-14 | `SAL-14-faq-and-security-audit-scope-agree` | Yes | Content smoke after deploy | Approved-copy unit/content check |
| SAL-15 | `SAL-15-root-resolves-to-approved-destination`; `SAL-15-concept-and-product-metrics-remain-distinct` | Host-specific | Deploy smoke required | Redirect/config test per host |
| SAL-16 | `SAL-16-find-garage-has-one-main-and-unique-skip-target` | Yes | Deploy smoke | Existing axe/a11y suites |
| SAL-17 | `SAL-17-staff-and-customer-registration-expose-working-legal-links` | Yes | Deploy smoke | Validation/keyboard unit if present |
| SAL-24 | `SAL-24-templates-brand-action-never-resolves-to-404` | Yes | Deploy smoke | Route registry check if route added |

## 7. Test-lane and CI policy

### Fixture PR lane

- Runs this part's proposed Batch 3 spec in the existing desktop and mobile projects where applicable.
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

## 8. Must-not-regress golden behavior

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

## 9. Batch definition of done and reporting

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
