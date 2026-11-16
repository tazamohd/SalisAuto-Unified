# 13 — Public content, legal & compliance

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Public claims/resources/support/pricing, hosting-root policy, government identity and legal/privacy approvals.

**13 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [REM-T22](13-public-content-legal-and-compliance.md#rem-t22) | P1 | Complete legal, government, payment, and commercial human review |
| [UNF-004](13-public-content-legal-and-compliance.md#unf-004) | P0 | Identify TAM and reconcile commercial-registry service identities |
| [UNF-005](13-public-content-legal-and-compliance.md#unf-005) | P1 | Reconcile government-access register and GV-01 requirement |
| [UNF-006](13-public-content-legal-and-compliance.md#unf-006) | P0 | Resolve payment/ZATCA and PDPL counsel questions |
| [UNF-009](13-public-content-legal-and-compliance.md#unf-009) | P1 | Align public privacy, DPA, hosting and font claims |
| [SAL-D4](13-public-content-legal-and-compliance.md#sal-d4) | P1 | Approve public claims and hosting root policy |
| [SAL-13](13-public-content-legal-and-compliance.md#sal-13) | P2 | Public capability claims exceed deployed experience (Medium) |
| [SAL-14](13-public-content-legal-and-compliance.md#sal-14) | P2 | Audit-trail claims conflict (Medium) |
| [SAL-15](13-public-content-legal-and-compliance.md#sal-15) | P2 | Bare domain opens the future-concept page (Medium) |
| [SAL-16](13-public-content-legal-and-compliance.md#sal-16) | P2 | Find a Garage duplicates main landmarks and IDs (Medium) |
| [SAL-19](13-public-content-legal-and-compliance.md#sal-19) | P3 | Resource links do not lead to named resources (Low) |
| [SAL-20](13-public-content-legal-and-compliance.md#sal-20) | P3 | Live Chat is only a Contact link (Low) |
| [SAL-21](13-public-content-legal-and-compliance.md#sal-21) | P3 | Plan comparison points to nonexistent price figures (Low) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](03-database-migrations-and-contracts.md#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T18](06-data-provenance-and-demo-policy.md#rem-t18) | 06 — Data provenance & demo-write policy |
| [REM-T19](14-qa-operations-documentation-and-release.md#rem-t19) | 14 — QA, operations, documentation & release |
| [SAL-PARITY](14-qa-operations-documentation-and-release.md#sal-parity) | 14 — QA, operations, documentation & release |

## Full original task cards

### REM-T22

**Complete legal, government, payment, and commercial human review**

- Priority / suggested owner: P1 / Product + legal + compliance
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T19
- Source: REM-A / REM-B §T22; REPO findings (see coverage map); UNFINISHED §1.7

Source owner is a role, not an assigned person. Yes

Acceptance: every regulated/commercial claim is approved or explicitly unresolved; no code-generated document claims legal/provider certification. Revalidate and disposition the additional historical detail in UNFINISHED §1.7.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 Human — product, legal, compliance, finance, and integration owners.
- **Depends on:** T19.
- **Primary scope:** `LEGAL_REVIEW_REQUIRED.md`, `docs/gov-access/`, legal/privacy/ZATCA/VAT docs, market/commercial/financial docs, public verified-claims register.

**Context brief:** Code tests cannot certify legal compliance, provider approval, market sizing, pricing, or financial projections. No live government/payment endpoint may be called without explicit authorization and approved configuration.

**Tasks**

- [ ] Review legal/privacy/ZATCA/VAT statements with qualified reviewers and record decisions.
- [ ] Reconcile every government dependency and open question in `docs/gov-access/REGISTER.md`.
- [ ] Verify payment/provider readiness separately from local mocks and explicit not-configured behavior.
- [ ] Source or label market, competitor, pricing, and financial claims requiring research.
- [ ] Update public claims only after evidence approval; retain `LEGAL_REVIEW_REQUIRED`/`RESEARCH_REQUIRED` where unresolved.

**Verification:** signed/dated review records; `npm run check-claims`; docs checks; government register completeness review.

**Exit criteria:** every regulated/commercial claim is approved or explicitly unresolved; no code-generated document claims legal/provider certification.

**Rollback:** withdraw or qualify unsupported public claims; disable unapproved integration access through configuration, never fabricated success.

</details>

### UNF-004

**Identify TAM and reconcile commercial-registry service identities**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T18
- Source: UNFINISHED §2.3, 3.1 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Resolve G-13 TAM using authoritative owner/provider evidence; distinguish Elm Ertah and Wathq identifiers. Record unknowns without guessing provider existence, and update the register with verified identities.

- [ ] Evidence and closure disposition recorded.

### UNF-005

**Reconcile government-access register and GV-01 requirement**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T02
- Source: UNFINISHED §2.2, 2.4, 2.5 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Re-read current applicable AGENTS.md and schemas before inferring a table mandate. Resolve missing/planned docs and unregistered entries; decide whether GV-01/gov_integrations is required, already implemented or superseded. If required, create scoped contract/schema/migration/test tasks using allocated migration lineage.

- [ ] Evidence and closure disposition recorded.

### UNF-006

**Resolve payment/ZATCA and PDPL counsel questions**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T22
- Source: UNFINISHED §2.6, 2.7 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Track each current open legal question with qualified reviewer and disposition, including payment acceptance, tax mode/discount treatment, retention, attendance/location, floor privacy and marketing consent. Record SDAIA filing evidence if applicable; keep unresolved claims explicitly unapproved.

- [ ] Evidence and closure disposition recorded.

### UNF-009

**Align public privacy, DPA, hosting and font claims**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T22
- Source: UNFINISHED §2.10 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Reconcile Stripe/HyperPay/Moyasar names with actual scope and subprocessors; remove unsupported KSA-hosting assertions and internal-review-file directions from public copy. Verify current font hosting rather than assuming the older observation remains true; record qualified privacy approval.

- [ ] Evidence and closure disposition recorded.

### SAL-D4

**Approve public claims and hosting root policy**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Decision / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-D4

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions.

Acceptance: Product/Marketing/Security approve capability/audit/resource/support/pricing wording using verified evidence; Release chooses campaign /2030/ versus ordinary landing per supported host. Record approvers/date and required legal/commercial follow-up.

- [ ] Evidence and closure disposition recorded.

### SAL-13

**Public capability claims exceed deployed experience (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-13

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 3. Source severity: Medium.

Acceptance: Every public claim maps to an approved verified capability or is explicitly qualified; claim/native/content gates pass.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/public/Features.tsx` promotes AI Diagnostics, Real-time Dashboard, and native Mobile Apps while corresponding deployed experiences are unavailable or API-blocked.
- **Fix:** Product/Marketing must compare each statement with the verified release capability matrix. Qualify planned/in-testing capabilities or gate them by verified availability; do not invent technical limitations or fake native downloads. Add Arabic and English copy together.
- **Files:** `app/src/screens/public/Features.tsx`, the relevant Arabic override/catalog sources, and existing public-claim/native gates.
- **Owner/dependencies:** Public-surface engineer; Product/Marketing and native capability owner sign-off.
- **Acceptance:** Every public claim maps to an approved verified capability or is explicitly qualified; claim/native/content gates pass.
- **Regression:** `SAL-13-feature-claims-match-approved-capability-wording`.

Regression lane mapping from source §9:

| SAL-13 | `SAL-13-feature-claims-match-approved-capability-wording` | Yes | Content smoke after deploy | Existing claim/native gates |

</details>

### SAL-14

**Audit-trail claims conflict (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-14

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 3. Source severity: Medium.

Acceptance: No absolute “every change” claim unless verified; FAQ and Security use consistent scope/limitations in both languages.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/public/Faq.tsx` says every change/refusal is audited; `app/src/screens/public/Security.tsx` says cross-module coverage is still in progress.
- **Fix:** Security/Product approve one precise statement based on the audit matrix. Align FAQ, Security, and repeated claims elsewhere; preserve distinctions between implemented controls, tested coverage, and API-unavailable fixture display.
- **Files:** Both public screens and relevant localization catalogs.
- **Owner/dependencies:** Security content owner; public-surface engineer.
- **Acceptance:** No absolute “every change” claim unless verified; FAQ and Security use consistent scope/limitations in both languages.
- **Regression:** `SAL-14-faq-and-security-audit-scope-agree`.

Regression lane mapping from source §9:

| SAL-14 | `SAL-14-faq-and-security-audit-scope-agree` | Yes | Content smoke after deploy | Approved-copy unit/content check |

</details>

### SAL-15

**Bare domain opens the future-concept page (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-15

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 3. Source severity: Medium.

Acceptance: `/` has one approved destination per host; no redirect loop or stale service-worker route; concept figures remain explicitly illustrative/invented and never become actual product metrics.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** Deployed `/` redirects to `/2030/`; the audit records illustrative figures as explicitly labelled invented. Campaign intent remains unresolved. `app/vercel.json` has the redirect; React routing, root `vercel.json`, `netlify.toml`, and `nginx.conf` do not encode one consistent policy. Static assets exist under `app/public/2030/`.
- **Fix:** Release decides campaign versus normal landing. Change the owning hosting config and React fallback together only as needed; do not delete the campaign assets to repair a redirect. Verify direct `/2030/` access, English/Arabic campaign pages, normal landing, and SPA deep links on every supported host.
- **Files:** `app/vercel.json`, `vercel.json`, `netlify.toml`, `nginx.conf`, `app/src/routes/index.tsx`, `app/public/2030/index.html`, `app/public/2030/ar/index.html`, `app/e2e/redirects.spec.ts`.
- **Owner/dependencies:** Release engineer; Product/Marketing decision; frontend only for React fallback.
- **Acceptance:** `/` has one approved destination per host; no redirect loop or stale service-worker route; concept figures remain explicitly illustrative/invented and never become actual product metrics.
- **Regression:** `SAL-15-root-resolves-to-approved-destination` and `SAL-15-concept-and-product-metrics-remain-distinct`.

Regression lane mapping from source §9:

| SAL-15 | `SAL-15-root-resolves-to-approved-destination`; `SAL-15-concept-and-product-metrics-remain-distinct` | Host-specific | Deploy smoke required | Redirect/config test per host |

</details>

### SAL-16

**Find a Garage duplicates main landmarks and IDs (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-16

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 3. Source severity: Medium.

Acceptance: Exactly one `main`, exactly one `main-content` ID, skip link focuses the shell main, no visual/RTL regression, no new axe violation.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/components/shell/PublicShell.tsx` owns `<main id="main-content">`; `app/src/screens/public/FindGarage.tsx` renders another. This root cause is confirmed.
- **Fix:** Change the inner element to a non-main container while preserving layout. Keep one shell-owned main and one unique skip-link target. Verify skip-link focus, keyboard navigation, mobile layout, and axe.
- **Files:** Both source files, `app/e2e/find-a-garage-tiles.spec.ts`, `app/e2e/a11y.spec.ts`, `app/e2e/axe.spec.ts`.
- **Owner/dependencies:** Accessibility/frontend engineer; no product decision.
- **Acceptance:** Exactly one `main`, exactly one `main-content` ID, skip link focuses the shell main, no visual/RTL regression, no new axe violation.
- **Regression:** `SAL-16-find-garage-has-one-main-and-unique-skip-target`.

Regression lane mapping from source §9:

| SAL-16 | `SAL-16-find-garage-has-one-main-and-unique-skip-target` | Yes | Deploy smoke | Existing axe/a11y suites |

</details>

### SAL-19

**Resource links do not lead to named resources (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-19

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 4. Source severity: Low.

Acceptance: Each card’s label, href, and destination heading agree; removed resources do not leave dead links; Arabic labels remain accurate.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/public/Resources.tsx` maps Documentation→FAQ, Webinars→Contact, Case Studies→About, API Reference→Integrations.
- **Fix:** Content chooses dedicated implemented destinations or renames/removes misleading cards. No fabricated documents, webinars, case studies, or API reference. Keep only honest available resources.
- **Files:** `app/src/screens/public/Resources.tsx`, localization catalogs, and the proposed Batch 4 spec.
- **Owner/dependencies:** Content owner; public-surface engineer.
- **Acceptance:** Each card’s label, href, and destination heading agree; removed resources do not leave dead links; Arabic labels remain accurate.
- **Regression:** `SAL-19-resource-card-label-href-and-destination-agree`.

Regression lane mapping from source §9:

| SAL-19 | `SAL-19-resource-card-label-href-and-destination-agree` | Yes | Deploy smoke | Approved resource-map content check |

</details>

### SAL-20

**Live Chat is only a Contact link (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-20

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 4. Source severity: Low.

Acceptance: No real-time/chat promise without chat; the remaining support action reaches the actual contact/request experience.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/public/Support.tsx` labels Contact as real-time Live Chat.
- **Fix:** Until chat exists, rename it to Contact/Support request and remove real-time claims. If Product supplies a real implemented chat destination, link to that instead. Do not add a fake chat widget or send external messages in tests.
- **Files:** `app/src/screens/public/Support.tsx` and localization catalogs.
- **Owner/dependencies:** Support/Product content owner; public-surface engineer.
- **Acceptance:** No real-time/chat promise without chat; the remaining support action reaches the actual contact/request experience.
- **Regression:** `SAL-20-support-copy-matches-the-real-destination`.

Regression lane mapping from source §9:

| SAL-20 | `SAL-20-support-copy-matches-the-real-destination` | Yes | Deploy smoke | Content check |

</details>

### SAL-21

**Plan comparison points to nonexistent price figures (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-21

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 4. Source severity: Low.

Acceptance: No copy promises unpublished figures; CTA leads to quote/sales/demo action; any published prices come from Commercial rather than test fixtures.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/public/ComparePlans.tsx` says figures live on Pricing; `app/src/screens/public/Pricing.tsx` explicitly publishes no list prices. The Book a demo link uses `/public-portal/book-demo`, which is present in generated screens, so it is not automatically another defect.
- **Fix:** Keep qualitative comparison but replace price references/CTA with Talk to Sales/request quote unless Commercial supplies approved prices. Verify both demo routes intentionally resolve to their implemented experience; do not expand scope without a failure.
- **Files:** Both public screens, localization catalogs, `app/e2e/redirects.spec.ts` if CTA routing changes.
- **Owner/dependencies:** Commercial/Product content owner; public-surface engineer.
- **Acceptance:** No copy promises unpublished figures; CTA leads to quote/sales/demo action; any published prices come from Commercial rather than test fixtures.
- **Regression:** `SAL-21-comparison-never-promises-unpublished-prices` and `SAL-21-sales-cta-resolves-to-approved-destination`.

Regression lane mapping from source §9:

| SAL-21 | `SAL-21-comparison-never-promises-unpublished-prices`; `SAL-21-sales-cta-resolves-to-approved-destination` | Yes | Deploy smoke | Content check |

</details>

