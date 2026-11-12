# 14 — QA, operations, documentation & release

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Cross-product verification, build provenance, staging, native/operational evidence, governance and final certification.

**20 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [REM-T19](14-qa-operations-documentation-and-release.md#rem-t19) | P2 | Regenerate canonical documentation and governance registers |
| [REM-T20](14-qa-operations-documentation-and-release.md#rem-t20) | P1 | Run browser, golden-path, responsive, accessibility, and RTL evidence |
| [REM-T21](14-qa-operations-documentation-and-release.md#rem-t21) | P1 | Validate native claims and operational recovery evidence |
| [REM-T26](14-qa-operations-documentation-and-release.md#rem-t26) | P0 | Regenerate release gates and make the final certification decision |
| [API-026](14-qa-operations-documentation-and-release.md#api-026) | P2 | Backup and restore evidence display |
| [QA-001](14-qa-operations-documentation-and-release.md#qa-001) | P1 | Complete route inventory and settled revisits |
| [QA-002](14-qa-operations-documentation-and-release.md#qa-002) | P1 | Exercise enabled forms, tabs and navigation |
| [QA-003](14-qa-operations-documentation-and-release.md#qa-003) | P1 | Verify durable workshop golden path |
| [QA-004](14-qa-operations-documentation-and-release.md#qa-004) | P1 | Verify true role and tenant boundaries |
| [QA-005](14-qa-operations-documentation-and-release.md#qa-005) | P1 | Complete multilingual responsive and output checks |
| [QA-006](14-qa-operations-documentation-and-release.md#qa-006) | P1 | Map deployed demo to repository release provenance |
| [UNF-001](14-qa-operations-documentation-and-release.md#unf-001) | P0 | Release cutover prerequisites and operating ownership |
| [UNF-002](14-qa-operations-documentation-and-release.md#unf-002) | P0 | Configure API origin and CSP for the release build |
| [UNF-003](14-qa-operations-documentation-and-release.md#unf-003) | P0 | Reconcile outstanding owner actions and sign-offs |
| [UNF-013](14-qa-operations-documentation-and-release.md#unf-013) | P1 | Restore staging test connectivity and account configuration |
| [UNF-014](14-qa-operations-documentation-and-release.md#unf-014) | P1 | Verify operational telemetry and on-call alert delivery |
| [UNF-015](14-qa-operations-documentation-and-release.md#unf-015) | P1 | Expand backup assurance beyond a local drill |
| [UNF-027](14-qa-operations-documentation-and-release.md#unf-027) | P1 | Reconcile legacy sprint, phase, risk and defect ledgers |
| [SAL-PARITY](14-qa-operations-documentation-and-release.md#sal-parity) | P0 | Establish release/source parity before each focused batch |
| [SAL-REGRESSION](14-qa-operations-documentation-and-release.md#sal-regression) | P1 | Execute focused regression lanes and batch closeout |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T01](02-engineering-ci-and-test-foundations.md#rem-t01) | 02 — Engineering, CI & test foundations |
| [REM-T02](03-database-migrations-and-contracts.md#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T06](02-engineering-ci-and-test-foundations.md#rem-t06) | 02 — Engineering, CI & test foundations |
| [REM-T07](02-engineering-ci-and-test-foundations.md#rem-t07) | 02 — Engineering, CI & test foundations |
| [REM-T08](04-security-permissions-and-isolation.md#rem-t08) | 04 — Security, permissions & isolation |
| [REM-T09](04-security-permissions-and-isolation.md#rem-t09) | 04 — Security, permissions & isolation |
| [REM-T11](04-security-permissions-and-isolation.md#rem-t11) | 04 — Security, permissions & isolation |
| [REM-T12](04-security-permissions-and-isolation.md#rem-t12) | 04 — Security, permissions & isolation |
| [REM-T13](05-design-system-navigation-and-localization.md#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](05-design-system-navigation-and-localization.md#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T15](03-database-migrations-and-contracts.md#rem-t15) | 03 — Database, migrations & contracts |
| [REM-T16](03-database-migrations-and-contracts.md#rem-t16) | 03 — Database, migrations & contracts |
| [REM-T17](02-engineering-ci-and-test-foundations.md#rem-t17) | 02 — Engineering, CI & test foundations |
| [REM-T18](06-data-provenance-and-demo-policy.md#rem-t18) | 06 — Data provenance & demo-write policy |
| [REM-T22](13-public-content-legal-and-compliance.md#rem-t22) | 13 — Public content, legal & compliance |
| [REM-T25](01-repository-baseline-and-recovery.md#rem-t25) | 01 — Repository baseline & recovery |
| [LIVE-D01](10-finance-dashboards-and-reporting.md#live-d01) | 10 — Finance, dashboards & reporting |
| [LIVE-D05](12-ai-automation-and-integrations.md#live-d05) | 12 — AI, automation & integrations |
| [API-005](08-customers-vehicles-and-crm.md#api-005) | 08 — Customers, vehicles & CRM |
| [SAL-01](11-administration-hr-and-templates.md#sal-01) | 11 — Administration, HR & templates |
| [SAL-02](08-customers-vehicles-and-crm.md#sal-02) | 08 — Customers, vehicles & CRM |
| [SAL-03](08-customers-vehicles-and-crm.md#sal-03) | 08 — Customers, vehicles & CRM |
| [SAL-05](08-customers-vehicles-and-crm.md#sal-05) | 08 — Customers, vehicles & CRM |
| [SAL-07](10-finance-dashboards-and-reporting.md#sal-07) | 10 — Finance, dashboards & reporting |
| [SAL-08](07-workshop-jobs-and-approvals.md#sal-08) | 07 — Workshop, jobs & approvals |
| [SAL-11](07-workshop-jobs-and-approvals.md#sal-11) | 07 — Workshop, jobs & approvals |
| [SAL-12](07-workshop-jobs-and-approvals.md#sal-12) | 07 — Workshop, jobs & approvals |
| [SAL-13](13-public-content-legal-and-compliance.md#sal-13) | 13 — Public content, legal & compliance |
| [SAL-14](13-public-content-legal-and-compliance.md#sal-14) | 13 — Public content, legal & compliance |
| [SAL-15](13-public-content-legal-and-compliance.md#sal-15) | 13 — Public content, legal & compliance |
| [SAL-16](13-public-content-legal-and-compliance.md#sal-16) | 13 — Public content, legal & compliance |
| [SAL-17](08-customers-vehicles-and-crm.md#sal-17) | 08 — Customers, vehicles & CRM |
| [SAL-24](11-administration-hr-and-templates.md#sal-24) | 11 — Administration, HR & templates |
| [SAL-18](05-design-system-navigation-and-localization.md#sal-18) | 05 — Design system, navigation & localization |
| [SAL-19](13-public-content-legal-and-compliance.md#sal-19) | 13 — Public content, legal & compliance |
| [SAL-20](13-public-content-legal-and-compliance.md#sal-20) | 13 — Public content, legal & compliance |
| [SAL-21](13-public-content-legal-and-compliance.md#sal-21) | 13 — Public content, legal & compliance |
| [SAL-22](07-workshop-jobs-and-approvals.md#sal-22) | 07 — Workshop, jobs & approvals |
| [SAL-23](07-workshop-jobs-and-approvals.md#sal-23) | 07 — Workshop, jobs & approvals |

## Full original task cards

### REM-T19

**Regenerate canonical documentation and governance registers**

- Priority / suggested owner: P2 / Documentation lead
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T01; REM-T15; REM-T16; REM-T17; REM-T18
- Source: REM-A / REM-B §T19; REPO findings (see coverage map); UNFINISHED §1.3; UNFINISHED §1.9; UNFINISHED §1.10

Source owner is a role, not an assigned person. Yes

Acceptance: docs checks pass; current registers agree or name their differences; generated/authored/archive ownership is explicit; verification claims have evidence. Revalidate and disposition the additional historical detail in UNFINISHED §1.3. Revalidate and disposition the additional historical detail in UNFINISHED §1.9. Revalidate and disposition the additional historical detail in UNFINISHED §1.10.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P2 — documentation lead.
- **Depends on:** T01, T15, T16, T17, T18.
- **Primary scope:** `tools/docs/`, `docs/`, `project-control/` generated registers; exclude `project-control/BASELINE.json`.

**Context brief:** Historical registers were generated at different times; no document was marked VERIFIED. Generated derivation is useful but is not human/test verification.

**Tasks**

- [ ] Define canonical generated, authored, historical, and archive locations and generator inputs.
- [ ] Regenerate all current registers from one named commit and record generation timestamps/provenance.
- [ ] Reconcile cross-register status and identify stale source claims instead of editing generated outputs by hand.
- [ ] Establish a human/test verification record for documents that require it; do not mass-mark generated docs VERIFIED.
- [ ] Preserve the audit’s historical figures as historical, not current measurements.

**Verification:** `node tools/docs/generate.mjs`; `node tools/docs/check.mjs`; rerun generation and confirm no unintended diff; validate register provenance.

**Exit criteria:** docs checks pass; current registers agree or name their differences; generated/authored/archive ownership is explicit; verification claims have evidence.

**Rollback:** regenerate from the last known-good source set; do not manually patch generated JSON/Markdown to conceal drift.

</details>

### REM-T20

**Run browser, golden-path, responsive, accessibility, and RTL evidence**

- Priority / suggested owner: P1 / QA lead
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T08; REM-T09; REM-T11; REM-T12; REM-T13; REM-T14; QA-001; QA-002; QA-003; QA-004; QA-005; QA-006
- Source: REM-A / REM-B §T20; REPO findings (see coverage map); UNFINISHED §1.4

Source owner is a role, not an assigned person. Yes

Acceptance: required browser lanes complete with current-commit evidence; no unexplained golden/ratchet regression; live persistence and role assertions pass. Revalidate and disposition the additional historical detail in UNFINISHED §1.4.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 — QA lead.
- **Depends on:** T08, T09, T11, T12, T13, T14.
- **Primary scope:** `app/e2e/`, Playwright reports, smoke/golden/Arabic/a11y/tablet/RTL/live-E2E evidence, `project-control/GOLDEN_PATHS.json`.

**Context brief:** Static checks do not prove rendered Arabic, responsive geometry, browser accessibility, persistence, or golden workflows. Evidence must belong to the release commit and lane.

**Tasks**

- [ ] Run route smoke and behavior checks on desktop/mobile.
- [ ] Run rendered Arabic desktop/mobile and RTL layout sweeps; feed localization defects back to T13.
- [ ] Run axe shell and inventory sweeps, tablet viewports, and capture fallbacks.
- [ ] Run golden paths and verify record provenance.
- [ ] Run live-API E2E against migrated PostgreSQL with persistence and role assertions; never substitute mock-lane success for live persistence.
- [ ] Stop all temporary servers after local validation and retain reports.

**Verification:** from `app/`: `npm run smoke`; `npm run audit-arabic`; `npm run audit-arabic -- --mobile`; `npm run golden -- --ratchet`; Playwright a11y/tablet/RTL/live commands defined in `.github/workflows/ci.yml`; journey-evidence verification commands.

**Exit criteria:** required browser lanes complete with current-commit evidence; no unexplained golden/ratchet regression; live persistence and role assertions pass.

**Rollback:** fix and rerun the failed lane; never reuse an older green record for a new commit.

</details>

### REM-T21

**Validate native claims and operational recovery evidence**

- Priority / suggested owner: P1 / Mobile + operations leads
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T02; REM-T06; REM-T07
- Source: REM-A / REM-B §T21; REPO findings (see coverage map); UNFINISHED §1.1; UNFINISHED §1.2; UNFINISHED §1.8

Source owner is a role, not an assigned person. Yes

Acceptance: native claims match tested capability; recovery/deploy/alert records are current; residual device/production limits are explicit. Revalidate and disposition the additional historical detail in UNFINISHED §1.1. Revalidate and disposition the additional historical detail in UNFINISHED §1.2. Revalidate and disposition the additional historical detail in UNFINISHED §1.8.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 Human + engineering — mobile and operations leads.
- **Depends on:** T02, T06, T07.
- **Primary scope:** `app/android/`, `app/ios/`, Capacitor configuration, `server/scripts/`, backup/restore/deploy/load/alert drill records.

**Context brief:** Static native/store checks pass but four capabilities remain uninstalled. No device, load, deployment, or production recovery validation was performed in the audit.

**Tasks**

- [ ] Review the four native gaps and implement only explicitly approved capabilities; otherwise keep public claims honestly absent.
- [ ] Run available Android/iOS build and device workflows without adding dependencies silently.
- [ ] Execute backup/restore drill on an isolated database and distinguish drill success from production restorability.
- [ ] Run deployment rehearsal, alert drill, and approved load test only against test infrastructure.
- [ ] Record environment, commit, runtime, durations, failures, and human follow-up.

**Verification:** from `app/`: `npm run check-native`; `npm run check-store`; native build commands supported by the projects; from `server/`: `npm run ops:restore-drill`, `npm run ops:deploy-rehearsal`, `npm run ops:alert-drill`, and approved `npm run ops:load-test` in test environments only.

**Exit criteria:** native claims match tested capability; recovery/deploy/alert records are current; residual device/production limits are explicit.

**Rollback:** use the tested operational recovery procedure; never rehearse destructive recovery against production data.

</details>

### REM-T26

**Regenerate release gates and make the final certification decision**

- Priority / suggested owner: P0 / Release owner
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T25
- Source: REM-A / REM-B §T26; REPO findings (see coverage map); UNFINISHED §1.1; UNFINISHED §1.11; UNFINISHED §1.3; UNFINISHED §1.4

Source owner is a role, not an assigned person. Yes

Acceptance: all release-blocking gates PASS with current provenance; any UNCHECKABLE/FAIL produces NO-GO; final decision is signed by the authorized release owner. Reconcile all authorized board/capability tasks and confirmed live findings: close required work or record explicit approved disposition; unapproved 75-board scope and optional providers are not automatic release requirements. Revalidate and disposition the additional historical detail in UNFINISHED §1.1. Revalidate and disposition the additional historical detail in UNFINISHED §1.11. Revalidate and disposition the additional historical detail in UNFINISHED §1.3. Revalidate and disposition the additional historical detail in UNFINISHED §1.4. Review UNF-001–UNF-028: all reproduced release blockers need closure and all other items need explicit scope/risk disposition before a GO; retain documented historical-only/not-reproduced results. Disposition all FOCUSED SAL IDs and decisions; in-scope focused fixes require SAL-REGRESSION evidence. Do not equate local passing checks with deployed-SHA verification.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P0 Human + engineering — release owner.
- **Depends on:** T00–T22 and T25. T23/T24 may remain open only as explicitly non-blocking P2 work.
- **Primary scope:** all release evidence, `project-control/RELEASE_GATES.json`, final release decision record.

**Context brief:** The 2026-10-27 gate record was already `certifiable: false`. No old PASS may certify a changed tree.

**Tasks**

- [ ] Confirm one clean named release commit and intended inclusion of every change.
- [ ] Run all app/server/contract typechecks, complete tests, migration checks, docs checks, static gates, and CI.
- [ ] Confirm security decisions, secret rotation/history evidence, dependency dispositions, RLS behavior, and suspension tests.
- [ ] Confirm browser/native/operations evidence and backup/restore provenance.
- [ ] Confirm human legal/government/payment/commercial dispositions.
- [ ] Regenerate release gates and review every FAIL/UNCHECKABLE without converting it into a pass by prose.
- [ ] Record GO or NO-GO with commit, evidence set, approvers, residual risks, and next review date.

**Verification:** from `app/`: `npm run gates && npm run typecheck && npm test && npm run build`; from `server/`: `npm run typecheck && npm test && npm run check-migrations && npm run audit:rls-coverage`; from `packages/contract/`: `npm run typecheck && npm test`; root docs/CI/release-gate commands.

**Exit criteria:** all release-blocking gates PASS with current provenance; any UNCHECKABLE/FAIL produces NO-GO; final decision is signed by the authorized release owner.

**Rollback:** withdraw the release candidate and reopen the owning task; never edit generated evidence to reverse a failing decision.

---

</details>

### API-026

**Backup and restore evidence display**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /backup. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### QA-001

**Complete route inventory and settled revisits**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T00
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: Inspect all 14 discovered subpage URLs, including screenshot-only staff directory. Revisit /floor-board, /parts-supply-network, /parts-network, /payments, /smscampaigns, /conversation-history and book-side bank rows after loading settles. Preserve a per-route result and follow deeper links; timeouts remain inconclusive.

- [ ] Evidence and closure disposition recorded.

### QA-002

**Exercise enabled forms, tabs and navigation**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T07; REM-T18
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: In an isolated designated test environment, open all enabled create/edit entry points, validate required fields, exercise inventory tabs, search/filter/sort, calendars and sidebar click handlers. Include profile Save Changes, campaign Send Now/Send, duplicate parts-request controls and opportunities count wording. Create child findings for reproduced failures; do not infer failure from untested controls.

- [ ] Evidence and closure disposition recorded.

### QA-003

**Verify durable workshop golden path**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T07; REM-T18
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: In the API-backed test lane, verify customer → vehicle → job → inspection → estimate → customer approval → repair → QC → invoice/payment → delivery. Reload durable state, test failure recovery and preserve wrong-stage/read-only protections; record exact build and role.

- [ ] Evidence and closure disposition recorded.

### QA-004

**Verify true role and tenant boundaries**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T07; REM-T18
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: Use actual customer, technician, advisor, accountant and platform-operator accounts in isolated test tenants. Assert permitted and denied reads/writes, customer self-scope and cross-tenant denial. Owner-session demo visibility is not evidence of customer leakage; operator restrictions are expected.

- [ ] Evidence and closure disposition recorded.

### QA-005

**Complete multilingual responsive and output checks**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T07; REM-T18
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: Exercise Arabic/English desktop/mobile/tablet, keyboard and accessibility checks; inspect export contents and print output. Capture evidence by route/build/role; link newly found localization issues to REM-T13 and LIVE-D08.

- [ ] Evidence and closure disposition recorded.

### QA-006

**Map deployed demo to repository release provenance**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T00
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: Record deployed build/commit, environment configuration and API/provider mode separately from repository baseline. Reconcile repository capability claims against actual runtime; distinguish mock-preview, API-backed and provider-dependent lanes.

- [ ] Evidence and closure disposition recorded.

### UNF-001

**Release cutover prerequisites and operating ownership**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T21; REM-T22
- Source: UNFINISHED §1.1, 1.2, 1.11 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Revalidate all G-1–G-9 and E-01–E-05 against the selected release. Name host/region, operators and on-call rota; close required runbook rows, T-2d rehearsal and actual alert delivery. Record countersignatures and load-test disposition; no automatic GO from stale records.

- [ ] Evidence and closure disposition recorded.

### UNF-002

**Configure API origin and CSP for the release build**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T01
- Source: UNFINISHED §1.2 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Review actual build configuration: API URL and CSP connect-src permit only intended origins. Test the built artifact reaching the API, rejecting unintended origins and failing honestly on missing configuration; keep fixture mode explicit and separate.

- [ ] Evidence and closure disposition recorded.

### UNF-003

**Reconcile outstanding owner actions and sign-offs**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00
- Source: UNFINISHED §2.1, 1.7 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Re-read OA-08/OA-10–OA-33 and related decisions; create owned child tasks for still-open host/region, counsel, DPO, subprocessors, entity/VAT, domains, runners and protection decisions. Record decision makers and dates; do not mark externally dependent actions complete by code alone.

- [ ] Evidence and closure disposition recorded.

### UNF-013

**Restore staging test connectivity and account configuration**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00
- Source: UNFINISHED §4.3 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Credential owner validates complete DB/admin/app connection settings and UAT account through approved secret storage without printing values; disposition stray secret name NEW. Verify least-privileged staging connections and rehearsal readiness in a designated test environment.

- [ ] Evidence and closure disposition recorded.

### UNF-014

**Verify operational telemetry and on-call alert delivery**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T21
- Source: UNFINISHED §4.4 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Disposition Sentry/error tracking, metrics, alert rules, RUM, synthetics and log retention/dashboard requirements. In test infrastructure verify telemetry and an alert reaches the named on-call; record provider/source, retention and failure behavior.

- [ ] Evidence and closure disposition recorded.

### UNF-015

**Expand backup assurance beyond a local drill**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T02; REM-T21
- Source: UNFINISHED §1.2, 4.5 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Record scheduled backup owner/host and safe configuration; rehearse staging RC topology with source, target, roles, operator and commit provenance. Include deliberately broken restore detection; name the certified database and never infer production restorability from a local drill.

- [ ] Evidence and closure disposition recorded.

### UNF-027

**Reconcile legacy sprint, phase, risk and defect ledgers**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T19
- Source: UNFINISHED §1.5, 1.6, 7.9, 7.10, 7.12, 7.13 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Map still-open sprint tasks, phase claims, risks and document open-work markers to this backlog. Retain existing IDs/history, mark satisfied items with evidence, and create scoped children for genuinely missing work. Fix contradictory pending/completed counts; do not blindly recreate all 43 legacy tasks.

- [ ] Evidence and closure disposition recorded.

### SAL-PARITY

**Establish release/source parity before each focused batch**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Verification / Focused four-batch remediation
- Dependencies: REM-T00; QA-006
- Source: FOCUSED SAL-PARITY

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions.

Acceptance: For each batch record deployed/current SHA, hosting target, fixture/API mode and safe configuration metadata. Reproduce in both builds with console/pageerror/network/trace evidence; classify current+deployed, deployed-only, current-only or configuration-blocked. Confirm actual source stack before edits; deployed-only may require release alignment rather than another code change. No deployment is authorized by this task.

- [ ] Evidence and closure disposition recorded.

### SAL-REGRESSION

**Execute focused regression lanes and batch closeout**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Verification / Focused four-batch remediation
- Dependencies: SAL-01; SAL-02; SAL-03; API-005; SAL-05; REM-T05; SAL-07; SAL-08; LIVE-D01; LIVE-D05; SAL-11; SAL-12; SAL-13; SAL-14; SAL-15; SAL-16; SAL-17; SAL-24; SAL-18; SAL-19; SAL-20; SAL-21; SAL-22; SAL-23; REM-T07; REM-T20
- Source: FOCUSED SAL-REGRESSION

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions.

Acceptance: Map every SAL-01–SAL-24 to named regression results and exact commit/lane. Separate fixture refusal/rendering checks from authorized isolated writable API/Postgres tests; fresh-session readback and direct state/count checks prove persistence/idempotency. Retain adjacent auth, SoD, invoice/PO arithmetic, search, validation, Arabic mobile, dark mode and OTP/signature golden behavior. Review proposed test examples against actual helpers/localization, run relevant checks and five repetitions per changed regression, retain failure traces/screenshots and report blocked lanes honestly. Live-deployment closure requires intended-SHA verification after a separately authorized deployment.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

## 9. Consolidated regression matrix

Proposed new specs (these paths do not exist yet and must not be treated as inspected source):

- `app/e2e/sal-batch-1.spec.ts` — proposed fixture regressions for SAL-01–SAL-06.
- `app/e2e/sal-batch-2.spec.ts` — proposed fixture regressions for SAL-07–SAL-12.
- `app/e2e/sal-batch-3.spec.ts` — proposed public/routing/accessibility regressions for SAL-13–SAL-17 and SAL-24.
- `app/e2e/sal-batch-4.spec.ts` — proposed navigation/content/empty-state/localization regressions for SAL-18–SAL-23.
- `app/e2e/live/sal-write-integrity.spec.ts` — proposed writable-only persistence/idempotency cases; never included in fixture CI.
- `app/src/screens/admin/Templates.test.tsx` — proposed row-normalization/render unit tests.
- `app/src/components/ui/Charts.test.tsx` — proposed Donut formatter unit tests.

| ID | Named regression mapping | Fixture PR lane | Writable staging/live lane | Server/unit complement |
|---|---|---|---|---|
| SAL-01 | `SAL-01-created-template-without-derived-placeholders-renders`; `SAL-01-fixture-create-is-honest-and-never-crashes`; `SAL-01-live-template-create-reload` | Yes | Yes | Template normalization unit |
| SAL-02 | `SAL-02-created-lead-row-has-normalized-display-values`; `SAL-02-lead-create-never-combines-success-and-pageerror`; `SAL-02-live-lead-create-reload` | Yes | Yes | Lead row normalization unit |
| SAL-03 | `SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change`; `SAL-03-live-conversion-creates-one-opportunity-and-persists`; `SAL-03-conversion-repeat-does-not-duplicate` | Yes | Yes | Conversion transaction/idempotency API test |
| SAL-04 | `SAL-04-fixture-feedback-refusal-never-claims-recorded`; `SAL-04-live-feedback-success-requires-reload-persistence` | Yes | Yes | Feedback API readback if needed |
| SAL-05 | `SAL-05-seeded-fixture-edit-uses-demo-boundary-copy`; `SAL-05-live-customer-vehicle-edit-persists-by-server-id` | Yes | Yes | Optimistic-version edit coverage |
| SAL-06 | `SAL-06-fixture-create-policy-is-consistent-for-customer-and-vehicle`; `SAL-06-live-vehicle-create-reload-fresh-session` | Yes | Yes | Mock repository contract tests |
| SAL-07 | `SAL-07-paid-invoice-has-no-pay-or-cancel-action`; `SAL-07-paid-invoice-direct-cancel-and-payment-are-refused` | Yes | Extend `invoice-paid` | Direct API state/payment-count assertions |
| SAL-08 | `SAL-08-same-job-status-matches-dashboard-list-and-detail`; `SAL-08-live-stage-transition-updates-all-views` | Yes | Yes | Shared selector/stage unit tests |
| SAL-09 | `SAL-09-service-donut-formats-counts-not-money` | Yes | Not required | Donut count and currency unit cases |
| SAL-10 | `SAL-10-licensed-is-not-connected`; `SAL-10-integration-health-uses-one-runtime-source` | Yes | Health evidence only | Status selector unit tests |
| SAL-11 | `SAL-11-draft-estimate-is-not-actionable-in-inbox-or-detail`; `SAL-11-sent-estimate-is-actionable`; `SAL-11-direct-draft-approval-is-refused-without-state-change` | Yes | Eligible transition only | Contract + direct API lifecycle tests |
| SAL-12 | `SAL-12-missing-estimate-renders-only-missing-link-state`; `SAL-12-valid-estimate-preview-remains-intact` | Yes | Valid link only | Estimate lookup/error unit cases |
| SAL-13 | `SAL-13-feature-claims-match-approved-capability-wording` | Yes | Content smoke after deploy | Existing claim/native gates |
| SAL-14 | `SAL-14-faq-and-security-audit-scope-agree` | Yes | Content smoke after deploy | Approved-copy unit/content check |
| SAL-15 | `SAL-15-root-resolves-to-approved-destination`; `SAL-15-concept-and-product-metrics-remain-distinct` | Host-specific | Deploy smoke required | Redirect/config test per host |
| SAL-16 | `SAL-16-find-garage-has-one-main-and-unique-skip-target` | Yes | Deploy smoke | Existing axe/a11y suites |
| SAL-17 | `SAL-17-staff-and-customer-registration-expose-working-legal-links` | Yes | Deploy smoke | Validation/keyboard unit if present |
| SAL-18 | `SAL-18-owner-nav-excludes-platform-operator-destinations`; `SAL-18-direct-route-and-superadmin-access-remain-correct` | Yes | Extend `role-scope` | `navFor`/`canScreen` unit matrix |
| SAL-19 | `SAL-19-resource-card-label-href-and-destination-agree` | Yes | Deploy smoke | Approved resource-map content check |
| SAL-20 | `SAL-20-support-copy-matches-the-real-destination` | Yes | Deploy smoke | Content check |
| SAL-21 | `SAL-21-comparison-never-promises-unpublished-prices`; `SAL-21-sales-cta-resolves-to-approved-destination` | Yes | Deploy smoke | Content check |
| SAL-22 | `SAL-22-unfiltered-job-detail-empty-copy-names-the-resource`; `SAL-22-filtered-empty-copy-remains-filter-specific` | Yes | Optional detail smoke | Comments/EmptyState unit tests |
| SAL-23 | `SAL-23-arabic-mobile-job-search-placeholder-label-and-layout` | Desktop + mobile projects | Arabic deploy smoke | Translation catalog gates |
| SAL-24 | `SAL-24-templates-brand-action-never-resolves-to-404` | Yes | Deploy smoke | Route registry check if route added |

## 10. Copy-ready Playwright examples for the four High findings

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

## 11. Test-lane and CI policy

### Fixture PR lane

- Runs the proposed Batch 1–4 specs in the existing desktop and mobile projects where applicable.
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

## 12. Must-not-regress golden behavior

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

## 13. Batch definition of done and reporting

A finding is done only when:

1. Release/current parity is recorded and the failure has been reproduced or explicitly classified as deployed-only.
2. The root cause is confirmed; hypotheses have been replaced with observed evidence.
3. The named regression fails before the fix where practical and passes afterward; all 24 IDs remain mapped.
4. English and Arabic copy, token-based blue/orange styling, logical CSS, accessibility, and screen-registry rules are preserved.
5. For `app/` changes, real output is reported for `npm run gates && npm run typecheck && npm test`. For `server/` and `packages/contract/` changes, report `npm run typecheck && npm test`. Server tests require reachable Postgres; if unavailable, report them as not run/blocked, never passed.
6. Registry generation is run when registry inputs change. No dependencies, git mutations, secrets, unrelated files, or `project-control/BASELINE.json` edits are introduced.
7. Adjacent golden paths and the new stability repetitions pass with trace/screenshot artifacts on failure.
8. The intended SHA is deployed, then targeted live QA is rerun against that SHA. A local/unit pass is not a live-deployment pass.
9. The closeout lists files changed, commands and actual results, unverified items, remaining product decisions, and links to before/after evidence.

No application tests or package gates were run for this Markdown-only planning deliverable, and no production fixes or test files have been applied by this plan.


</details>

