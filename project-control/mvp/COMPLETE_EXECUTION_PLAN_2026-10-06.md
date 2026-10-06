# SALIS MVP Complete Execution Plan

Date: 2026-10-06
Workspace: `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`
Branch observed: `feat/rbac-matrix`

This plan turns the downloaded MVP baseline/backlog into one executable delivery program, reconciled against current repository evidence under `project-control/mvp`. Attached documents are source inputs only; they do not override the user's request or current source truth.

## 1. Program Goal

Ship the approved SALIS MVP as a connected garage operating platform:

1. Individual to Garage: register, OTP, vehicle, garage discovery, booking/request, estimate, approval, tracking, invoice, payment, service history.
2. Complete Garage Cycle: appointment, check-in, inspection, diagnosis, estimate, approval, job card, technician, parts, repair, QC, invoice, payment, delivery.
3. Garage to Supplier: parts requirement, RFQ, quotation, comparison, PO/SO linkage, delivery, goods receipt, inventory, supplier bill, AP.

The MVP proves GMS as one specialized system inside SALIS, not as the whole platform.

## 2. Current Truth Reconciliation

### Downloaded Approved Baseline

- Total capabilities: 435.
- DONE: 112.
- NEEDS OWNERSHIP FIX: 110.
- MVP GAP: 19.
- EXTERNAL DEPENDENCY: 2.
- POST-MVP: 161.
- FUTURE: 31.
- Program tasks: S0-S9, 95 tasks.

### Current Repository Evidence

Current `project-control/mvp` artifacts supersede the downloaded counts for day-zero execution because they were regenerated later from the local repo:

- Total capabilities: 435.
- DONE: 157.
- NEEDS OWNERSHIP FIX: 214.
- MVP GAP: 5.
- EXTERNAL DEPENDENCY: 7.
- POST-MVP: 28.
- FUTURE: 24.
- Current release gates are not certifiable.
- Open current P0 blockers:
  - Dependency security gate red: `RB-09`.
  - Data-loss cascade gate red: `RB-11`.
  - Server-suite gates uncheckable locally: `RB-04`, `RB-05`, `RB-06`, `RB-07`, `RB-08`, `RB-14`.
  - Golden-path truth inconsistent: checked-in 23/23 conflicts with measured 19/23.
- Current known gap rows:
  - `/customer-app/profile` content-only customer profile.
  - `/native/android` content-only native Android capability.
  - `/native/i-os` content-only native iOS capability.
  - `/roles-permissions` content-only roles/permissions capability.
  - `/user-settings` content-only user settings capability.
- Current external rows:
  - ML fraud model service.
  - Vehicle/fleet tracking and telematics provider.
  - Computer-vision QC model service.
  - Stripe credentials.
  - SMS gateway credential.

Execution rule: use the downloaded files as the approved product baseline and current repo artifacts as the operational truth until a fresh regeneration proves otherwise.

## 3. Lane Boundaries

Do not duplicate active lanes.

Claude depth-first P0 lane owns:

- Critical shared-core fixes.
- P0 security/data-integrity defects.
- Payment/ZATCA blockers.
- Auth/OTP blockers.
- Shared schema/core-contract changes when required.

MiMo evidence/control lane owns:

- Repo truth and regenerated `project-control`.
- P0 blocker register.
- Validation reporting.
- Golden-path evidence audit.
- Integration readiness evidence.
- Observability/security/backup evidence.
- Execution dashboard and Claude handoff queue.

This plan owns:

- Program sequencing from now to finish.
- Non-P0 MVP gaps once lane conflicts are cleared.
- Ownership convergence and architecture cleanup.
- Customer, supplier, onboarding, operations, training, support, marketing, pilot, and certification choreography.
- Daily execution checklist and acceptance gates.

Before editing any file, inspect `git status -sb`, current owner notes in `project-control/mvp`, and touched-file overlap. Use separate worktrees for writers.

## 4. Approved Change Presets

Use these presets for all remaining execution. They are the default instructions for future agents.

### P0 Code Fix Preset

- Scope: release gate failure, security/data-integrity defect, broken golden path.
- Required before edit: current failing command, exact files, owner lane check.
- Required implementation: smallest source fix that preserves tenant/RLS/RBAC/audit behavior.
- Required evidence: focused regression, affected suite, release-gate update.
- Stop condition: if credentials, legal approval, vendor account, or branch decision is required, record external blocker instead of faking completion.

### Ownership Fix Preset

- Scope: `NEEDS OWNERSHIP FIX`.
- Required before edit: prove behavior already exists and identify owner metadata/docs/RBAC/API surfaces.
- Required implementation: reclassify ownership, aliases, docs, registry, and tests without rebuilding feature logic.
- Required evidence: regenerated registry/C4/API docs, route/API parity, no behavior regression.

### MVP Gap Preset

- Scope: content-only or incomplete MVP-relevant capability.
- Required before edit: route, data owner, persistence model, permissions, Arabic/RTL/mobile states.
- Required implementation: real persistence or honest unavailable state; no mock replacement.
- Required evidence: path-matched tests, API/server authorization, UI state tests, golden-path proof where relevant.

### External Dependency Preset

- Scope: provider, credential, account, legal, vendor, hardware, or sandbox dependency.
- Required before edit: provider interface and configuration state.
- Required implementation: unconfigured/mock/sandbox/live states, diagnostics, retry/idempotency/webhook verification where applicable.
- Required evidence: no live claim without credentials and successful provider evidence.

### Certification Preset

- Scope: release, pilot, or production sign-off.
- Required before claim: fresh source SHA, clean evidence, full gate outputs, provider register, backup/restore, security, Arabic/RTL/mobile/a11y, performance, and P0/P1 defect register.
- Forbidden claim: plans, generated ledgers, fixture tests, or component-only passes are not production certification.

## 5. Master Sequence

### Phase A: Stabilize Truth And Release Blockers

Goal: make the repo measurable and stop contradictory evidence.

Tasks:

1. Verify branch, HEAD, remote status, dirty files, and active lane ownership.
2. Resolve or route `RB-09` dependency security.
3. Resolve or route `RB-11` cascade policy.
4. Make server-suite gates measurable with deterministic environment/shards.
5. Re-run golden paths in a quiet environment; serially rerun resource-sensitive specs.
6. Regenerate `GOLDEN_PATHS.json`, `STATUS.json`, `RELEASE_GATES.json`, and MVP status from one run.
7. Freeze the MVP matrix after counts agree.

Exit:

- No contradictory golden-path records.
- Release gates no longer uncheckable due to local environment.
- Open blockers have owners, dates, and exact next action.

### Phase B: Ownership Convergence

Goal: keep working code, move ownership metadata to SALIS domains.

Tasks:

1. Batch ownership fixes by domain: SALIS platform, GMS, SALIS network, ERP finance, ERP billing, ERP procurement, ERP inventory, ERP treasury, ERP tax, spare parts, fleet, insurance, mechanics.
2. Update registry/source metadata, docs, RBAC mappings, C4/API outputs, and compatibility aliases.
3. Run parity tests after each batch.

Exit:

- `NEEDS OWNERSHIP FIX` count is reduced or each remaining row has a precise reason.
- No route/API/data behavior regression.

### Phase C: Platform Foundations

Goal: support multi-party SALIS without turning `ServiceJourney` into a data owner.

Tasks:

1. Organization type taxonomy.
2. Organization verification/trust model.
3. Person bridge linked to organization-owned customer records.
4. Customer and party relationships.
5. Service journey and cross-system references as correlation only.
6. Consent grants and visibility policy.
7. RLS-safe migrations and backward compatibility.
8. Business onboarding, customer profile linkage, settings, roles/permissions persistence.

Exit:

- Tenant-safe platform primitives exist.
- Customer/private CRM data does not leak across organizations.
- Roles and permission changes are authorized, audited, and tested.

### Phase D: Customer And Garage Certification

Goal: certify GP-MVP-01 and GP-MVP-02 with real data.

Tasks:

1. Account/customer registration, OTP, login, profile.
2. Vehicle ownership/claim and garage discovery.
3. Booking and appointment lifecycle.
4. Estimate and customer approval lifecycle.
5. Check-in, inspection, diagnosis.
6. Job card, technician assignment, repair execution.
7. QC, signature, delivery.
8. Customer tracking, communication, service history.
9. Full Individual to Garage golden path.
10. Full Garage Cycle golden path.

Exit:

- English/Arabic, RTL, mobile/tablet/desktop, retry/failure variants pass.
- No synthetic state is required to complete the journeys.

### Phase E: Supplier Network And ERP Certification

Goal: certify GP-MVP-03 and financial/inventory integrity.

Tasks:

1. Supplier organization and membership onboarding.
2. Part requirement to RFQ.
3. Supplier quotation and comparison.
4. Acceptance to garage PO and supplier SO.
5. Delivery, goods receipt, inventory movement.
6. Supplier bill and AP posting.
7. Customer invoice, receipt, refund accounting.
8. VAT/ZATCA sandbox/mock behavior.
9. Full Garage to Supplier golden path across two tenants.
10. Finance/inventory integrity suite.

Exit:

- Buyer and seller records remain separately owned.
- No orphan stock/financial rows, duplicate movements, unbalanced journals, or ownership leakage.

### Phase F: Integrations

Goal: make every provider status honest and diagnosable.

Tasks:

1. Canonical integration status register.
2. Wathq business verification provider.
3. ZATCA sandbox/onboarding.
4. Moyasar payment configuration.
5. Unifonic SMS OTP.
6. Unifonic WhatsApp operational messaging.
7. SMTP/SES email.
8. S3/R2 media storage.
9. Map provider decision for Find Garage.
10. External blocker classification for missing credentials/approvals.

Exit:

- No provider marked live without proof.
- Unconfigured states are clear, safe, and testable.

### Phase G: Operations, Security, Compliance, Business Readiness

Goal: prepare the production operating system around the product.

Tasks:

1. Observability, logs, uptime, alert destination, build identity.
2. Request/DB/integration metrics.
3. Backup and clean restore drill.
4. Tenant/security red-team suite.
5. Webhook, OTP, reset, file, payment replay hardening.
6. PDPL operational controls.
7. Legal/commercial documents for qualified Saudi legal review.
8. Garage onboarding workflow.
9. Supplier onboarding workflow.
10. CSV/import certification.
11. Support severity/escalation model.
12. Role-based training.
13. Launch website MVP positioning.
14. Product/marketing analytics event baseline.
15. Sales demo, pilot offer, CRM attribution.

Exit:

- Pilot can be supported by operations, not only code.
- Legal/regulatory items are clearly marked as review-required where appropriate.

### Phase H: Staging, Pilot, Production Decision

Goal: prove the MVP with a controlled real-world launch path.

Tasks:

1. Production-like staging with immutable build identity.
2. Full MVP regression on staging.
3. Arabic/English/RTL/mobile/accessibility certification.
4. Performance/load certification.
5. Failure/chaos scenarios.
6. Close P0/P1 defects.
7. Pilot readiness package.
8. Go/No-Go for controlled pilot.
9. Onboard 3-5 garages and 2-5 suppliers.
10. Run real customer and garage-to-supplier journeys.
11. Operate support/incident/feedback loop.
12. Close pilot blockers.
13. Rerun production certification.
14. Verify live providers and external action register.
15. Verify commercial/support/legal launch controls.
16. Issue final MVP production go/no-go.
17. Freeze launch release and open post-MVP backlog.

Exit:

- Evidence supports controlled production decision.
- POST-MVP and FUTURE remain excluded unless explicitly reapproved.

## 6. Day-By-Day Execution Plan

The plan assumes one coordinated delivery team with parallel non-overlapping workstreams. If fewer people are available, preserve order and stretch dates rather than skipping gates.

### Day 1 - 2026-10-06

- Confirm repo state, active lanes, branch, HEAD, dirty files, and untracked sensitive files.
- Freeze this plan as the execution-control document.
- Assign owners for `RB-09`, `RB-11`, server-suite uncheckable gates, and golden-path contradiction.
- Open/refresh blocker ledger with owner, expected command, and next evidence.
- Do not edit feature code until lane ownership is clear.

### Day 2 - 2026-10-07

- Run dependency audit and classify production vs dev advisories.
- Draft dependency remediation plan for Capacitor and Vitest/Tinypool chain.
- Inspect `server/drizzle/0071_device_tokens_push.sql` and matching schema cascade policy.
- Decide migration policy: add forward migration rather than rewrite history unless explicitly approved.
- Prepare focused tests for device token and notification preference deletion behavior.

### Day 3 - 2026-10-08

- Implement approved `RB-09` remediation or record external/deferred advisory exception with policy approval.
- Implement approved `RB-11` migration/schema fix.
- Run app typecheck/tests and migration check.
- Regenerate release gates.
- Update P0 blocker evidence with command outputs.

### Day 4 - 2026-10-09

- Stabilize server test environment.
- Split full server suite into deterministic shards if the monolithic run times out.
- Isolate `deploy-migrate.test.ts` and `backup-restore-drill.test.ts`.
- Fix environment/config defects or classify host-only limitations with clean CI alternative.
- Update server-suite gate evidence.

### Day 5 - 2026-10-10

- Re-run golden paths in quiet mode.
- Re-run customer portal, inventory consumption, inventory receiving, and insurance claim specs serially.
- Classify insurance claim as outside MVP unless explicit change control pulls it in.
- Fix true MVP failures only.
- Regenerate golden-path artifacts from the same run.

### Day 6 - 2026-10-11

- Regenerate `project-control` and docs from source.
- Compare downloaded baseline vs current matrix.
- Freeze MVP scope and change-control rule.
- Produce final day-zero evidence pack: SHA, gates, matrix counts, blockers, external dependencies.

### Day 7 - 2026-10-12

- Start ownership convergence batch 1: ERP finance, billing, treasury, tax, costing.
- Inspect routes, registry mappings, RBAC modules, API docs, and generated architecture.
- Make metadata/docs/alias changes only.
- Run parity checks.

### Day 8 - 2026-10-13

- Ownership convergence batch 2: procurement, inventory, spare parts, SALIS network.
- Preserve route/API behavior.
- Regenerate registry/docs.
- Run parity checks and targeted tests for supplier/inventory workflows.

### Day 9 - 2026-10-14

- Ownership convergence batch 3: fleet, insurance, mechanics, customer/supporting domains.
- Classify out-of-MVP insurance/fleet work explicitly.
- Add ADRs for owner vs consumer boundaries.
- Run route/API/RBAC parity.

### Day 10 - 2026-10-15

- Platform foundation design checkpoint.
- Inspect current schema/entities for organizations, users, customers, branches, verification, audit, permissions.
- Write migration plan for OrganizationType, OrganizationVerification, Person, CustomerRelationship, PartyRelationship, ServiceJourney, CrossSystemReference, ConsentGrant.
- No schema edit until RLS/backward compatibility is reviewed.

### Day 11 - 2026-10-16

- Implement OrganizationType and OrganizationVerification.
- Add tenant-safe migrations and audit fields.
- Add tests for unsupported/future organization types.
- Add unconfigured Wathq provider boundary if needed.

### Day 12 - 2026-10-17

- Implement Person bridge without replacing current customer records.
- Link organization-owned customer relationships.
- Add tenant/privacy negative tests.
- Preserve existing customer app behavior.

### Day 13 - 2026-10-18

- Implement CustomerRelationship and PartyRelationship.
- Add scoped visibility and audit coverage.
- Prove CUSTOMER_OF, SUPPLIER_OF, SERVICE_PROVIDER_OF, EMPLOYED_BY.
- Verify no cross-organization CRM leakage.

### Day 14 - 2026-10-19

- Implement lightweight ServiceJourney and CrossSystemReference.
- Confirm journey correlates but never owns source-domain records.
- Add tests linking appointment, estimate, job card, invoice, RFQ, PO, receipt.

### Day 15 - 2026-10-20

- Implement ConsentGrant and visibility policy.
- Add PUBLIC/PRIVATE/INTERNAL/PARTICIPANT/COUNTERPARTY/CONSENTED checks.
- Run RLS and RBAC negative tests.

### Day 16 - 2026-10-21

- Complete business onboarding flow: type, verification, organization, branch, users, roles.
- Add honest pending state for verification/vendor waits.
- Test Arabic/English/mobile states.

### Day 17 - 2026-10-22

- Complete customer profile and user settings persistence.
- Close current MVP gaps for `/customer-app/profile` and `/user-settings`.
- Add path-matched tests and privacy checks.

### Day 18 - 2026-10-23

- Complete roles/permissions persistence and admin evidence.
- Close current MVP gap for `/roles-permissions`.
- Run RBAC parity and mutation negative tests.

### Day 19 - 2026-10-24

- Certify account/customer registration, OTP, login, and profile.
- Validate email/SMS unconfigured behavior.
- Record failures as integration blockers, not product passes.

### Day 20 - 2026-10-25

- Certify vehicle ownership/claim and garage discovery.
- Validate location/privacy and map-provider fallback.
- Add mobile/RTL checks.

### Day 21 - 2026-10-26

- Certify booking and appointment lifecycle.
- Ensure customer request creates/links authoritative GMS appointment.
- Add status reconciliation tests.

### Day 22 - 2026-10-27

- Certify estimate and customer approval lifecycle.
- Verify server-computed totals, expiry, OTP, signature, audit, and partial approvals.
- Run approval bypass regressions.

### Day 23 - 2026-10-28

- Certify check-in, inspection, diagnosis.
- Validate media/data persistence and error recovery.
- Verify customer/vehicle/job-card links.

### Day 24 - 2026-10-29

- Certify job card, technician assignment, repair execution.
- Verify permissions, audit, technician actions, and mechanics ownership.

### Day 25 - 2026-10-30

- Certify QC, signature, and delivery.
- Confirm QC cannot be bypassed.
- Validate service history generation.

### Day 26 - 2026-10-31

- Run GP-MVP-01 Individual to Garage end to end.
- Run GP-MVP-02 Complete Garage Cycle end to end.
- Capture English/Arabic/RTL/mobile/failure evidence.

### Day 27 - 2026-11-01

- Certify supplier organization/membership onboarding.
- Validate supplier tenant isolation and branch/member roles.

### Day 28 - 2026-11-02

- Certify parts requirement to RFQ creation.
- Link RFQ to work/service journey without changing domain ownership.

### Day 29 - 2026-11-03

- Certify supplier quotation and comparison.
- Ensure supplier sees only allowed requests.
- Preserve immutable quote evidence.

### Day 30 - 2026-11-04

- Certify accepted quote to garage PO and supplier SO linkage.
- Verify buyer/seller records remain separately owned.

### Day 31 - 2026-11-05

- Certify delivery, goods receipt, and inventory movement.
- Test no double receive and correct stock movement.

### Day 32 - 2026-11-06

- Certify supplier bill and AP posting.
- Verify PO/receipt/bill reconciliation and balanced ledger entries.

### Day 33 - 2026-11-07

- Certify customer invoice, receipt, refunds.
- Validate payment idempotency and ledger balance.

### Day 34 - 2026-11-08

- Certify VAT/ZATCA sandbox/mock behavior.
- Verify XML/status/retry/credit-note/debit-note behavior without live claims.

### Day 35 - 2026-11-09

- Run GP-MVP-03 Garage to Supplier across two tenants.
- Run finance/inventory integrity suite.
- Fix any ownership leakage, orphan rows, duplicates, or unbalanced journals.

### Day 36 - 2026-11-10

- Build canonical integration status register.
- Inspect Wathq, ZATCA, Moyasar, Unifonic, email, storage, map provider implementations.
- Record code/account/sandbox/credential/webhook/live state.

### Day 37 - 2026-11-11

- Implement/validate Wathq provider boundary and diagnostics.
- Implement/validate SMS/email/storage unconfigured/sandbox paths.
- Add provider health diagnostics and operator-facing error states.

### Day 38 - 2026-11-12

- Validate Moyasar/ZATCA readiness in sandbox where credentials exist.
- Harden webhooks, replay defenses, idempotency, and reconciliation.
- Record missing credentials as external blockers.

### Day 39 - 2026-11-13

- Implement minimal observability: uptime, error aggregation, logs, build version, alert destination.
- Add request/DB/integration metrics.
- Confirm dashboards/alerts are operable.

### Day 40 - 2026-11-14

- Execute backup and clean restore drill.
- Validate restored app startup and critical data.
- Record RPO/RTO and any environment blocker.

### Day 41 - 2026-11-15

- Run focused tenant/security red-team suite.
- Fix P0/P1 findings.
- Harden OTP/reset/files/payment replay.

### Day 42 - 2026-11-16

- Finalize PDPL operational controls.
- Prepare launch legal/commercial document set for qualified Saudi legal review.
- Keep review-required items clearly marked.

### Day 43 - 2026-11-17

- Productionize garage onboarding workflow.
- Productionize supplier onboarding workflow.
- Certify CSV/import path for customers, vehicles, inventory, suppliers.

### Day 44 - 2026-11-18

- Create support severity/escalation model.
- Complete role-based training package.
- Prepare sales demo, pilot offer, CRM attribution.

### Day 45 - 2026-11-19

- Align launch website to frozen MVP positioning.
- Implement consent-aware product/marketing analytics baseline.
- Verify CTA/demo/onboarding tracking.

### Day 46 - 2026-11-20

- Deploy production-like staging with immutable build identity.
- Run full MVP regression on staging.
- Record build, env, provider mode, database, storage, and commit identity.

### Day 47 - 2026-11-21

- Run Arabic/English/RTL/mobile/accessibility certification.
- Run performance/load budget certification.
- Fix blocking defects.

### Day 48 - 2026-11-22

- Run failure/chaos scenarios.
- Validate provider timeout, duplicate callback, DB interruption, retry behavior.
- Close P0/P1 defects.

### Day 49 - 2026-11-23

- Assemble pilot readiness package.
- Conduct Go/No-Go for controlled pilot.
- If no-go, return to the defect queue with owners and dates.

### Day 50 - 2026-11-24

- Onboard first pilot garage.
- Complete configuration, training, first appointment, first job workflow.
- Capture support and onboarding evidence.

### Day 51 - 2026-11-25

- Onboard remaining pilot garages.
- Run repeated customer service journeys.
- Capture defects and training gaps.

### Day 52 - 2026-11-26

- Onboard pilot suppliers.
- Run RFQ, quote, order, delivery, receipt, bill flow.
- Capture supplier onboarding evidence.

### Day 53 - 2026-11-27

- Operate support/incident/feedback loop.
- Categorize pilot feedback into P0/P1/P2/P3.
- Fix P0/P1 and mandatory P2 defects.

### Day 54 - 2026-11-28

- Rerun complete production certification suite.
- Verify provider/external-action register.
- Verify support, legal, privacy, onboarding, billing controls.

### Day 55 - 2026-11-29

- Issue MVP production certification go/no-go package.
- Freeze launch release/tag if go.
- Open separate post-MVP backlog for excluded capabilities.

## 7. Daily Operating Checklist

Every working day starts with:

1. `git status -sb`.
2. Check active lane ownership and touched files.
3. Read latest `project-control/mvp/P0_BLOCKERS.md`.
4. Confirm the task's preset: P0 Code Fix, Ownership Fix, MVP Gap, External Dependency, or Certification.
5. State exact files and expected tests before editing.

Every working day ends with:

1. Focused tests for changed behavior.
2. Regeneration if generated evidence is affected.
3. Update blocker/status evidence.
4. Record unverified, blocked, or external work honestly.
5. Leave post-MVP/future scope out of the critical path.

## 8. Workstream Owners

- Program conductor: sequence, lane conflict control, daily status, go/no-go pack.
- Evidence/control owner: generated artifacts, release gates, golden paths, blocker register.
- App owner: UI persistence, Arabic/RTL/mobile/a11y, customer and role screens.
- Server owner: APIs, schema, RLS, RBAC, audit, migrations, integration boundaries.
- QA owner: path-matched regression, golden paths, staging, failure scenarios.
- DevOps/SRE owner: observability, backup/restore, staging, release identity.
- Security/privacy owner: tenant isolation, webhook/replay/OTP/reset/files/payment hardening, PDPL controls.
- Business operations owner: onboarding, training, support, sales demo, pilot readiness.

## 9. Reporting Packet

Use this compact packet for each day and each agent handoff:

```text
OWNER:
FILES:
CHANGE:
TEST:
BLOCKED:
NEXT:
EVIDENCE:
```

## 10. Final Definition Of Done

SALIS MVP is done only when all are true:

- Current source and generated control artifacts agree.
- All P0/P1 release blockers are closed or explicitly accepted by governance.
- GP-MVP-01, GP-MVP-02, and GP-MVP-03 pass on production-like staging.
- Arabic/English/RTL/mobile/accessibility certification passes on critical paths.
- Tenant/RLS/RBAC/audit negative tests pass.
- Payments, OTP, ZATCA, Wathq, email, storage, and maps are each live with evidence or blocked externally with owner/action/date.
- Backup/restore drill passes.
- Observability and support escalation are operable.
- Legal/commercial/privacy documents are complete and marked for qualified review where required.
- Pilot readiness package is complete.
- Controlled pilot completes with no open P0/P1 or mandatory P2 defects.
- Production certification rerun passes and go/no-go decision is evidence-based.
- POST-MVP and FUTURE work is isolated from the launch path.
