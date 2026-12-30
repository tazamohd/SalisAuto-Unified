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

## 6. Whole-Business Coverage Matrix

This section exists so the MVP plan is not only frontend/backend/database work. Every row must have an owner, due date, evidence link, and status: `NOT_STARTED`, `IN_PROGRESS`, `READY`, `BLOCKED_EXTERNAL`, or `DONE`.

### Product And Scope

- MVP definition: freeze GP-MVP-01, GP-MVP-02, GP-MVP-03 and explicitly exclude POST-MVP/FUTURE.
- Capability matrix: every capability has classification, owner domain, delivery sprint, and acceptance evidence.
- Change control: no new vertical, provider, legal promise, or customer commitment enters the launch path without written approval.
- Pilot scope: define pilot garages, suppliers, regions, supported workflows, support hours, and emergency rollback path.
- Success metrics: first booking, first approval, first completed job, first invoice, first payment, first RFQ, first PO/SO, first goods receipt, first supplier bill, first repeat transaction.

### Engineering

- Frontend: route persistence, state handling, customer/staff/supplier roles, Arabic/RTL, mobile/tablet/desktop, accessibility, loading/error/empty/success states.
- Backend: APIs, validation, authorization, audit, idempotency, rate limits, webhooks, background jobs, and integration boundaries.
- Database: migrations, RLS, tenant scoping, seed/test data, rollback policy, backup/restore, data-retention policy.
- Contracts: shared Zod/API contracts, RBAC matrix, event schemas, analytics schemas, import/export schemas.
- QA: unit, integration, API, E2E, golden paths, security negatives, performance, failure/chaos, staging certification.
- Generated evidence: registry, release gates, status, blockers, golden paths, docs, API registry, permission registry, test status.

### Infrastructure And Cloud

- Cloud account: choose and document production cloud owner, billing owner, emergency contact, region, budget alerts, and support plan.
- Environments: local, CI, staging, pilot, production, and disaster-recovery restore target.
- Compute: app/server hosting, worker/background jobs, cron/scheduler, autoscaling or capacity rule.
- Database: managed Postgres plan, extensions, backups, encryption, access roles, migration runner, connection pooling.
- Storage: S3/R2-compatible bucket, signed URL policy, CORS, lifecycle, malware/content-type checks, tenant path isolation.
- Networking: DNS, SSL/TLS, CDN/WAF if used, reverse proxy, trusted headers, CORS, webhook endpoints, static asset caching.
- Secrets: secret manager, rotation schedule, break-glass procedure, `.env` inventory, CI/staging/prod separation.
- Monitoring: uptime, logs, errors, traces/metrics where available, alert routing, on-call/escalation.
- Release: immutable build identity, artifact retention, rollback, feature flags, migration release ordering.
- Cost control: monthly cloud budget, provider usage limits, SMS/payment/storage guardrails, pilot usage forecast.

### Accounts, Subscriptions, APIs, Plugins

- Authentication/identity: production auth settings, OTP transport, password reset, invite flow, session policy.
- SMS: Unifonic account, sender registration, Arabic/English templates, delivery report access, test numbers, rate limits.
- WhatsApp: business account, template approvals, opt-in/consent, operational-message policy.
- Email: SES/SMTP provider, domain verification, SPF/DKIM/DMARC, bounce/complaint handling, receipt/reset/invite templates.
- Payments: Moyasar account, live/sandbox keys, webhook secret, refund support, reconciliation exports, payout account.
- ZATCA: sandbox/onboarding path, CSR/CSID, e-invoice settings, clearance/reporting, credit/debit note testing.
- Wathq/business verification: account/access, API terms, CR/UNN/VAT data mapping, fallback pending state.
- Maps/location: out of the MVP by owner decision, 2026-12-22 (`docs/gov-access/maps-geocoding-routing.md` §2). After the MVP: provider, terms, production key, quota/cost, geocoding, fallback and privacy rules.
- Storage/media: production bucket/account, media size/type policy, retention, signed URLs, wrong-tenant tests.
- Analytics: product analytics provider or first-party events, consent handling, event dictionary, dashboard ownership.
- Error/support tooling: error tracker, support mailbox/helpdesk, incident channel, status page if used.
- CI/CD/GitHub: repository permissions, branch protection, CI secrets, artifact retention, release tags.
- Mobile/native: Apple Developer and Google Play accounts only if native apps are in pilot; otherwise mark native screens as MVP gap or excluded with change control.
- AI/ML/external models: fraud/computer-vision/AI services remain external/post-MVP unless approved and evidenced.
- Gemini/API review: import useful API notes, provider decisions, subscription data, and risk findings from the GPT review session into the external setup register before implementing.
- Gemini model access: record Google/Gemini account owner, billing/project, API key storage location, quota, allowed use, data/privacy setting, and fallback.

### Government, Regulatory, Legal

This is not legal advice; qualified Saudi legal/accounting review is required before launch claims.

- Business registration: verify operating entity, CR, national address, VAT registration, bank account, authorized signatories.
- Commercial compliance: confirm activities cover SaaS/platform, automotive services facilitation, marketplace/network transactions where applicable.
- ZATCA/e-invoicing: confirm legal invoice issuer, VAT treatment, simplified vs tax invoice rules, QR/XML/reporting obligations.
- PDPL/privacy: privacy notice, processing inventory, consent/purpose, retention, access/correction/deletion, breach response.
- Terms and policies: customer terms, garage terms, supplier terms, marketplace/network terms, privacy policy, cookie policy, acceptable use, refund/cancellation, service-level terms.
- Contracts: pilot agreement, garage subscription/service agreement, supplier participation agreement, data-processing addendum, support SLA, payment/refund terms, training/onboarding statement of work.
- Insurance/risk: check professional liability/cyber coverage need, data breach process, incident responsibility matrix.
- Employment/contractor access: NDAs, admin access policy, support access approval, audit of privileged actions.
- Government/vendor portals: assign owner for any Saudi government or vendor portal registration, credentials, renewal dates, and approval status.

### Business Operations

- Pricing: pilot offer, subscription tiers, transaction fees, payment fees, SMS fees, supplier/network fee policy.
- Billing operations: invoice schedule, failed payment handling, refunds, credits, taxes, collections, accounting export.
- Garage onboarding: verification, branch setup, users/roles, services/rates, inventory import, job templates, payment setup, ZATCA setup, training.
- Supplier onboarding: verification, users/roles, catalog/import, quotation process, order fulfillment, invoicing, delivery proof.
- Customer onboarding: registration, OTP, vehicle setup, consent, communication preferences, support contact.
- Support: P0-P3 definitions, response targets, escalation, knowledge base, incident templates, customer communication templates.
- Training: owner/admin, service advisor, technician, cashier/accounting, supplier sales, supplier fulfillment, support agent.
- Data migration/import: customer, vehicle, inventory, supplier, service catalog templates; validation, preview, rollback, audit.
- Pilot operations: daily standup, defect triage, customer success check-ins, issue severity, feedback capture, readiness review.

### Marketing, Sales, Launch Assets

- Positioning: connected garage operating platform, not generic garage-only software and not future vertical promise.
- Brand assets: logo, colors, typography, screenshots, product story, bilingual Arabic/English launch copy.
- Website/landing: MVP value proposition, pilot CTA, garage/supplier/customer story, demo request, privacy/terms links.
- Sales assets: pitch deck, one-pager, demo script, objection handling, pricing sheet, pilot proposal, ROI calculator if useful.
- Onboarding assets: quick-start PDFs, videos/GIFs/screenshots, role checklists, support contact card.
- Product media: approved screenshots, Arabic/RTL screenshots, mobile/tablet views, golden-path walkthrough clips.
- CRM and attribution: lead sources, campaign tags, demo pipeline, pilot status, follow-up dates, owner.
- Communications: pilot invitation, welcome email, training invite, go-live message, incident notice, release notes, supplier onboarding message.
- PR/public launch: keep controlled pilot private unless explicitly approved; no public “certified/live” claim before evidence.

### Documentation And Knowledge Base

- Technical docs: architecture, API registry, schema, migrations, integrations, deployment, rollback, observability, backup/restore.
- Product docs: workflows, roles, permissions, settings, onboarding, finance, supplier network, customer portal.
- Runbooks: incident, deploy, rollback, provider outage, payment webhook issue, OTP outage, storage issue, DB restore.
- Internal SOPs: support triage, onboarding checklist, release checklist, legal review checklist, pilot daily review.
- Customer-facing help: booking, approval, invoice/payment, service tracking, supplier quotation/order flow.
- Evidence archive: command outputs, screenshots, staging URLs, provider mode, test reports, sign-off decisions.

### Governance, Communication, Follow-Up

- Daily execution board: every task has owner, files/systems, due date, dependency, acceptance, evidence.
- Weekly governance: scope, risk, budget, external blockers, legal/compliance, pilot/customer readiness.
- Decision log: branch baseline, provider choices, pricing, legal terms, MVP exclusions, launch readiness.
- External blocker register: vendor/government/account owner, requested action, submitted date, expected date, fallback.
- Stakeholder cadence: engineering daily, business/legal twice weekly, pilot/customer success daily during pilot, go/no-go review.
- Completion rule: a task is not done until evidence is attached and the next operational owner can run it without the builder.

## 7. Approved Testing Program

Testing is an approved first-class workstream. It is not a final-day activity and it is not satisfied by a single green command.

### Test Layers

- Static checks: typecheck, lint/style where applicable, dependency audit, migration check, generated-artifact consistency.
- Unit tests: pure rules, contract validation, permissions, calculations, invoice/tax totals, state machines.
- API tests: request validation, auth/RBAC, RLS, audit, idempotency, error handling, pagination/filtering, tenant/branch scope.
- Integration tests: database transactions, migrations, background jobs, webhooks, providers in unconfigured/mock/sandbox/live modes.
- UI/component tests: route rendering, role visibility, forms, loading/error/empty/success states, accessibility, Arabic/RTL.
- E2E golden paths: GP-MVP-01, GP-MVP-02, GP-MVP-03 on desktop, tablet/mobile where applicable, Arabic and English.
- Data integrity tests: no orphan rows, no duplicate movements, balanced journals, stock consistency, payment/invoice reconciliation.
- Failure tests: provider timeout, duplicate webhook, invalid signature, DB interruption, retry/idempotency, upload failure, OTP failure.
- Performance tests: agreed pilot concurrency, response latency, DB pool pressure, slow queries, browser performance on target devices.
- Restore tests: backup creation, clean restore, post-restore app startup, critical data verification.
- Pilot acceptance tests: real garage, real supplier, real customer journey evidence with support feedback loop.

### Test Evidence Rules

- Every code task must name its focused test before editing.
- Every endpoint or permission change requires path-matched negative coverage.
- Every migration requires migration check plus at least one rollback/forward compatibility decision.
- Every integration must test unconfigured state before sandbox/live state.
- Every release claim requires current command output, date, SHA, environment, and artifact path.
- A fixture/component pass is useful evidence but cannot certify a production journey alone.
- A generated ledger is not certification unless backed by the current command output that generated it.

### Release-Blocking Test Gates

- App typecheck/tests/build/gates.
- Server typecheck/tests/migration check.
- Release gates with zero P0/P1 failures and zero unexplained `UNCHECKABLE`.
- Golden paths with no contradictory checked-in evidence.
- RBAC/RLS negative suite.
- Arabic/RTL/mobile/accessibility critical path suite.
- Finance/inventory integrity suite.
- Backup/restore drill.
- Security red-team suite.
- Staging full regression.
- Pilot defect closure.

### Test Ownership

- QA owner owns matrix, runs, evidence, and defect severity.
- App/server owners own fixes for failed tests in their surface.
- Security owner owns auth/RBAC/RLS/webhook/replay/tenant negative tests.
- DevOps owner owns staging, backup/restore, performance, monitoring, and failure drills.
- Business operations owner owns pilot acceptance scripts and real-world workflow sign-off.

## 8. Approved Security Program

Security is approved as a release-blocking track. No feature, demo, integration, or deadline can bypass it.

### Security Domains

- Identity: registration, login, OTP, password reset, invites, session expiry, account lockout, role changes.
- Authorization: route guards, API guards, RBAC parity, admin actions, staff/customer/supplier boundaries.
- Tenant isolation: organization, branch, customer, vehicle, supplier, RFQ, PO/SO, invoice, payment, document, media, audit data.
- RLS: all tenant-owned tables use enforced scoped access; public flows switch into scoped principals before tenant data access.
- Audit: security-relevant mutations record actor, org/branch scope, before/after or event payload, timestamp, source.
- Payments: webhook signatures, idempotency, duplicate callback defense, refund authorization, reconciliation.
- OTP/messaging: rate limits, replay prevention, template/locale correctness, delivery status, abuse guard.
- Files/media: signed URL scope, content type/size, wrong-tenant denial, delete/read/write permissions, retention.
- Integrations: credential isolation, webhook verification, retries, circuit breakers, sandbox/live distinction.
- Secrets: no credentials in Git, env separation, secret manager, rotation, break-glass owner.
- Dependencies: no production high/critical vulnerabilities unless accepted by explicit governance with mitigation.
- Infrastructure: TLS, DNS, WAF/CDN if used, trusted proxy headers, CORS, backups, monitoring, access logs.
- Privacy/PDPL: consent/purpose, data minimization, retention, access/correction/deletion procedures.

### Security Release Gates

- `RB-09` dependency security is PASS or formally accepted with mitigation.
- `RB-11` data-loss/cascade policy is PASS or formally accepted with explicit data-retention decision.
- Server-backed release gates are measurable, not `UNCHECKABLE`.
- No known cross-tenant read/write path remains open.
- No terminal approval/payment/job/invoice state can be client-forced through a generic update route.
- No provider is marked live without credential, webhook, sandbox/live, and reconciliation evidence.
- No support/admin workflow can access tenant-private data without audit and approval boundary.
- No sensitive file, key, token, or `.env` leak is staged or committed.

### Security Work Products

- Threat model for GP-MVP-01, GP-MVP-02, GP-MVP-03.
- RBAC/RLS coverage matrix.
- Public approval/OTP/payment abuse test list.
- Integration credential and webhook security checklist.
- Admin/support access policy.
- Incident response runbook.
- Secret inventory and rotation schedule.
- Security evidence pack for go/no-go.

### Security Stop Rules

- Stop if a fix weakens RBAC/RLS/audit to satisfy tests.
- Stop if a public route touches tenant data without a scoped principal.
- Stop if test data or fixture state hides a real authorization or persistence defect.
- Stop if live-provider, legal, or government status is unknown but the product claim depends on it.
- Stop if an untracked key-shaped or credential-shaped file appears in the worktree.

## 9. External Setup Register

Create and maintain an external setup register before Day 6. Minimum columns:

```text
ID:
AREA:
SERVICE / PORTAL:
PURPOSE:
OWNER:
ACCOUNT HOLDER:
STATUS:
SANDBOX AVAILABLE:
LIVE AVAILABLE:
CREDENTIAL LOCATION:
COST / PLAN:
RENEWAL / EXPIRY:
LEGAL OR GOVERNMENT REVIEW NEEDED:
BLOCKER:
NEXT ACTION:
EVIDENCE LINK:
```

Minimum entries:

- Cloud hosting account and billing.
- Managed database.
- Object storage/CDN.
- DNS/domain/SSL.
- Error monitoring/logging/uptime.
- Email provider and sending domain.
- SMS provider and sender name.
- WhatsApp Business if used.
- Payment provider.
- ZATCA/e-invoicing.
- Wathq/business verification.
- Maps/geocoding.
- Apple Developer and Google Play if native pilot is in scope.
- Analytics/CRM/helpdesk/status-page tools.
- Company legal/government portals and renewals.
- OpenAI/Codex subscription and model limits.
- Claude subscription/API/workbench access if used for depth-first lanes.
- Gemini/Google AI Studio or Vertex AI access.
- Hermes/LM Studio local provider status.

### API Key And Subscription Intake Protocol

Use this protocol when the user provides subscriptions, API keys, provider accounts, or notes from yesterday's GPT review.

Never paste raw secrets into this markdown file, project-control JSON, Git commits, screenshots, or issue descriptions.

Required intake packet:

```text
PROVIDER:
PURPOSE:
ACCOUNT OWNER:
BILLING OWNER:
ENVIRONMENT: sandbox | staging | production
SECRET NAME:
WHERE STORED: secret manager | local .env | CI secret | provider vault
KEY PROVIDED: yes/no, but never the raw value in docs
QUOTA / PLAN:
WEBHOOK URL:
WEBHOOK SECRET NAME:
CALLBACK URLS:
ALLOWED DOMAINS / IPS:
RENEWAL / EXPIRY:
TERMS / COMPLIANCE NOTES:
TEST COMMAND:
LIVE CLAIM ALLOWED: yes/no
EVIDENCE LINK:
```

Handling rules:

- Raw keys go only into the approved secret location.
- Local `.env` files stay ignored and are never committed.
- Each key gets a stable secret name, for example `MOYASAR_SECRET_KEY_SANDBOX`, not a pasted value in tracker text.
- Each provider must have unconfigured, sandbox, and live behavior documented separately.
- Rotate any key that was pasted into chat, committed, logged, or screenshotted.
- Before switching a provider live, run a smoke test and record command output, environment, timestamp, and owner.
- If yesterday's GPT review contains useful API notes, first convert them into this packet format, then verify against current repo/provider docs before implementation.

## 10. Contract And Legal Workpack

Prepare a workpack for qualified legal/accounting review. Do not present it as final legal certification until reviewed.

Required drafts:

- Customer terms of service.
- Garage/business subscription agreement.
- Supplier network participation agreement.
- Pilot agreement.
- Privacy policy and PDPL notices.
- Data processing agreement.
- Acceptable use policy.
- Refund/cancellation/payment policy.
- Support SLA.
- Onboarding/training statement of work.
- Marketplace/network transaction terms.
- E-invoicing/VAT responsibility note.
- Admin/support access and audit policy.

Each draft must include owner, status, reviewer, open questions, and launch impact.

## 11. Marketing And Sales Asset Workpack

Prepare assets in Arabic and English.

Required assets:

- Launch positioning one-pager.
- Garage pitch deck.
- Supplier pitch deck or one-pager.
- Demo script for GP-MVP-01/02/03.
- Pilot offer and qualification checklist.
- Pricing sheet.
- FAQ and objection handling.
- Website copy and CTA flow.
- Product screenshots and walkthrough clips.
- Onboarding emails and WhatsApp/SMS templates.
- Release notes and pilot welcome pack.
- Case-study template for pilot results.

Every asset must be checked against MVP scope so it does not promise future verticals or unevidenced integrations.

## 12. Day-By-Day Execution Plan

The plan assumes one coordinated delivery team with parallel non-overlapping workstreams. If fewer people are available, preserve order and stretch dates rather than skipping gates.

### Local Device Baseline - HP/Windows Workstation

Start execution from this device reality before assigning work:

- Workspace root: `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`.
- Current branch observed in this session: `feat/rbac-matrix`.
- Disk baseline observed on 2026-10-06: `C:\` about 371 GB used and 114 GB free; `M:\` about 401 GB used and 135 GB free; `G:\` mounted but size was not reported by PowerShell.
- `Get-ComputerInfo` did not return manufacturer/model/CPU/RAM in this shell, so hardware detail must be rechecked with HP Support Assistant, Windows Settings, or an elevated inventory command before load/performance commitments.
- This HP device is the local command/control station, not production infrastructure.
- Do not run destructive cleanup on this workstation without explicit approval. Current unrelated dirty files exist outside this plan file and must not be swept into commits.

### Agent Knowledge Baseline

Use `project-control/AGENTS_LIVE.json` as historical agent knowledge, not live truth. It records prior agents and ownership, including:

- Integration & Release: `.github/workflows/**`, `project-control/**`.
- UI Foundation: `app/src/components/ui/**`, shell, styles.
- Backend & Data: `server/**`, `packages/contract/**`, repository/data hooks.
- Test Infrastructure: app Vitest/tests/smoke.
- Auth & Security: auth, session provider, route access, auth screens.
- Workshop/GMS, Customers/CRM, Parts/Inventory, Accounting/Finance, Procurement, Portals, Public Website.
- Hardening agents: Performance, Security/RBAC Lab, i18n/Arabic, Accessibility/Responsive, Export/Data Egress.

Rule: every new agent must read this baseline and then verify current source before acting. The old ledger is useful context, but stale records are dangerous; when an agent lands or stops, update the active tracker the same day.

### Recommended Model Routing

Use stronger models where ambiguity, security, architecture, or cross-domain reasoning matters.

- `gpt-6-astra`: architecture, security, threat modeling, data/RLS, legal/compliance synthesis, final go/no-go review.
- `gpt-6.1-sol`: implementation, tests, integration work, release gates, normal code review, documentation packs.
- `gpt-6-luna`: quick status summarization, formatting, checklist expansion, low-risk documentation polish.
- `gpt-6-sol`: fallback implementation model if latest workhorse is unavailable.
- Hermes/local model lane: always-on local follow-up, log watching, tracker summarization, low-risk classification, queue preparation, repeated status checks, and drafting prompts for stronger models. Hermes must not be the sole approver for security, legal, RLS/RBAC, payment, ZATCA, production, or destructive Git/filesystem decisions.
- Gemini lane: API/provider research, alternative design review, long-context review of subscription/provider notes, docs comparison, marketing/content variants, and second-opinion checks on integration plans. Gemini must not be the sole approver for security, legal, RLS/RBAC, payment, ZATCA, production, or destructive Git/filesystem decisions.

Default: conductor, security, and architecture use `gpt-6-astra`; code owners use `gpt-6.1-sol`; status/reporting helpers use `gpt-6-luna`.

Hermes remembered provider note: a previous local validation used LM Studio at `http://127.0.0.1:5050/v1` with model `google/gemma-4-e4b` and long context. Revalidate `/v1/models` and a smoke chat before relying on it in the current session.

### Model-Based Task Division

Use models by risk and required reasoning depth, not by convenience.

| Model lane | Best use | May execute | Must escalate |
|---|---|---|---|
| `gpt-6-astra` | Architecture, security, privacy, contracts, go/no-go, complex cross-domain decisions | Reviews, plans, risk decisions, final approvals, threat models | Routine formatting and repetitive tracker updates |
| `gpt-6.1-sol` | Main implementation and verification | Backend, frontend, DB, tests, docs, integration diagnostics | Legal certification, final security acceptance, irreversible operations |
| `gpt-6-luna` | Fast helper work | Summaries, checklists, asset variants, translation drafts, board hygiene | Source changes, security decisions, production claims |
| Hermes/local | 24h watch loop and queue preparation | Read logs, summarize status, draft prompts, detect stalled tasks, update non-authoritative scratch notes | Code edits, commits, pushes, security/RLS/RBAC approvals, legal/tax decisions, credential handling |
| Gemini | Provider/API research and second-opinion review | Compare API docs, review GPT notes, summarize subscription constraints, draft integration checklists, content variants | Final security/legal/production approval, raw secret handling, destructive actions |
| Claude depth-first lane | Existing P0 code/security/integrity lane when assigned | Deep P0 implementation in isolated ownership | Evidence-control truth unless handed off |
| MiMo/evidence lane | Existing control/evidence lane when assigned | Regeneration, dashboard, evidence reporting | Product/code changes unless handed off |

Rule: a higher-risk model can always take a lower-risk task; a lower-risk model can prepare, summarize, and queue higher-risk work but cannot sign it off.

### 24-Hour Control Loop

Both devices may remain on 24 hours, but exactly one controller owns the active follow-up loop at any moment.

Default controller:

- Codex controls the master plan, tracker, daily board, automations, and cross-agent routing.
- Claude may control a specific depth-first code lane only when explicitly assigned.
- Hermes may run the local watch/helper lane continuously, but it reports to the active controller.
- Gemini may run research/review lanes continuously when API/provider questions are queued, but it reports to the active controller and outputs verifiable source/evidence tasks.

Controller duties:

1. Keep a live queue of running tasks, blocked tasks, and next prompts.
2. Check active sessions, logs, builds, tests, and PR/worktree status on a fixed cadence.
3. Wake or route work when a task finishes, stalls, fails, or needs user approval.
4. Prevent duplicate writers in the same files.
5. Update `project-control/AGENTS_LIVE.json` or the current tracker when a task starts, lands, blocks, or stops.
6. Escalate only meaningful events to the user: approvals, failures, blockers, completed milestones, conflicts, or schedule drift.
7. Keep Hermes/local and Gemini summaries as support evidence, not final truth, until verified by Codex/Claude command output or authoritative provider docs.

Cadence for near-zero delay:

- Every 30 minutes: Hermes/local watch check if available.
- Every 2 hours: Codex controller checkpoint.
- Every 6 hours: evidence/control checkpoint.
- Every 12 hours: security/testing blocker checkpoint.
- Every 24 hours: full daily board refresh.

Handoff rule:

```text
ACTIVE CONTROLLER:
TIME WINDOW:
RUNNING TASKS:
BLOCKED TASKS:
NEXT TASK TO START:
FILES LOCKED:
AGENTS ACTIVE:
MODEL LANES ACTIVE:
USER APPROVAL NEEDED:
EVIDENCE UPDATED:
NEXT CHECK TIME:
```

### Tracking Tools

Primary tracking stack:

- `project-control/mvp/COMPLETE_EXECUTION_PLAN_2026-10-06.md`: master operating plan.
- `project-control/mvp/P0_BLOCKERS.md`: release-blocking engineering/security truth.
- `project-control/mvp/MVP_BLOCKERS.json`: machine-readable blocker register.
- `project-control/mvp/EXECUTION_STATUS.json`: phase/gate status.
- `project-control/AGENTS_LIVE.json`: historical and active agent ownership ledger.
- `project-control/RELEASE_GATES.json`: certifiability rail.
- `project-control/GOLDEN_PATHS.json`: journey evidence.
- `project-control/mvp/EXTERNAL_DEPENDENCIES.json`: provider/vendor/account dependencies.
- `project-control/tracker/deck.html`: visual deck when regenerated.

Recommended task board:

- Linear for sprint/task ownership if available.
- GitHub issues/PRs for code-bound work.
- The markdown/json project-control files remain source of truth even if Linear/GitHub mirrors them.

Required packet in every tracker item:

```text
TASK ID:
OWNER:
MODEL:
AGENT:
FILES / SYSTEMS:
PROMPT:
DEPENDENCIES:
STEPS:
TEST / EVIDENCE:
SECURITY CHECK:
BUSINESS / OPS CHECK:
BLOCKED BY:
NEXT:
```

### Agent Roster And Prompts

#### A00 - Program Conductor

- Model: `gpt-6-astra`.
- Owns: schedule, lane conflict control, daily decisions, blocker routing, agent prompts, final go/no-go pack.
- Tools: project-control plan, blocker register, release gates, Linear/GitHub board, Codex automations.
- Prompt:

```text
You are A00 Program Conductor for SALIS MVP. Read project-control/mvp/COMPLETE_EXECUTION_PLAN_2026-10-06.md, project-control/mvp/P0_BLOCKERS.md, project-control/mvp/EXECUTION_STATUS.json, project-control/AGENTS_LIVE.json, and git status. Build today's execution board. Assign only non-overlapping work. Do not let agents touch files owned by another active lane. Every task must include owner, files, model, steps, tests, evidence, blockers, and next action. Update the tracker before ending.
```

Steps:

1. Start day with repo status and active blocker review.
2. Map work to agents.
3. Confirm file ownership boundaries.
4. Check progress twice daily.
5. End day by updating status, blockers, and next prompts.

#### A01 - Evidence And Release Control

- Model: `gpt-6.1-sol`.
- Owns: `project-control/**`, release gates, generated docs, current truth reconciliation.
- Prompt:

```text
You are A01 Evidence and Release Control. Regenerate and verify project-control evidence from source. Do not hand-edit generator-owned artifacts except through documented sources. Reconcile downloaded MVP baseline with current repo truth. Report contradictions, command outputs, SHA, environment, and exact artifact paths. Never convert a generated green count into production certification without matching command evidence.
```

Steps:

1. Run/verify registry, docs generation, release gates.
2. Compare artifacts for contradictions.
3. Update evidence report.
4. Hand off failures to owning agent.

#### A02 - Security And Privacy Lead

- Model: `gpt-6-astra`.
- Owns: security program, RBAC/RLS, tenant isolation, threat model, privacy/PDPL controls.
- Prompt:

```text
You are A02 Security and Privacy Lead. Treat security as release-blocking. Inspect RBAC/RLS/auth/public flows/payment/OTP/files/integrations before approving any related task. Every endpoint or permission change needs negative tests. Never weaken security to satisfy a test. Produce threat models for GP-MVP-01, GP-MVP-02, GP-MVP-03 and maintain the security evidence pack.
```

Steps:

1. Own `RB-09`, `RB-11`, server-backed gate disposition with A03/A04.
2. Create/maintain security matrix.
3. Review public/customer/supplier/admin flows.
4. Run/follow red-team suite.
5. Sign or block go/no-go.

#### A03 - Backend, Data, And Integrations

- Model: `gpt-6.1-sol`; use `gpt-6-astra` for RLS/schema design review.
- Owns: `server/**`, `packages/contract/**`, migrations, APIs, providers, webhooks.
- Prompt:

```text
You are A03 Backend/Data/Integration owner. Implement only approved MVP backend, schema, contract, and provider-boundary work. Preserve RLS, tenant scope, audit, idempotency, and migration compatibility. For every change, name the endpoint/table/contract, add path-matched tests, and record unconfigured/mock/sandbox/live provider state honestly.
```

Steps:

1. Inspect existing schema/routes/contracts first.
2. Write minimal migration/API/contract change.
3. Add authorization and negative tests.
4. Run server typecheck, focused tests, migration check.
5. Hand evidence to A01/A02.

#### A04 - Frontend, UX, Arabic, Accessibility

- Model: `gpt-6.1-sol`.
- Owns: `app/src/**`, UI persistence, role views, Arabic/RTL, mobile/accessibility.
- Prompt:

```text
You are A04 Frontend/UX owner. Complete approved MVP UI work with real persistence and honest unavailable states. Preserve Arabic/RTL/mobile/accessibility. Do not hide backend defects with fixture state. Every screen must have loading, error, empty, success, permission-denied, and mobile states where relevant.
```

Steps:

1. Inspect screen route/data source.
2. Wire real API/repository state.
3. Add Arabic/RTL and responsive checks.
4. Run focused component/E2E tests.
5. Hand evidence to A05.

#### A05 - QA And Test Automation

- Model: `gpt-6.1-sol`.
- Owns: test matrix, golden paths, staging regression, failure testing.
- Prompt:

```text
You are A05 QA/Test Automation owner. Build and run the approved testing program. No task is done without evidence. Separate fixture/component evidence from production-like journey evidence. Keep golden-path artifacts consistent with current command output. Open defects with severity, owner, repro, expected behavior, actual behavior, and blocking status.
```

Steps:

1. Build S0-S9 test matrix.
2. Run focused tests per change.
3. Run golden paths after blockers clear.
4. Maintain defect register.
5. Approve/reject staging and pilot evidence.

#### A06 - DevOps, Cloud, And Device Setup

- Model: `gpt-6.1-sol`; use `gpt-6-astra` for production architecture review.
- Owns: HP local baseline, cloud accounts, staging/prod infra, CI/CD, secrets, observability, backup/restore.
- Prompt:

```text
You are A06 DevOps/Cloud owner. Start from the HP local workstation baseline, then prepare staging and production infrastructure. Track cloud account, billing, DNS, SSL, database, storage, secrets, monitoring, CI/CD, backup/restore, and rollback. Do not treat the HP device as production. Record every subscription/account with owner, cost, renewal, credential location, and evidence.
```

Steps:

1. Complete HP hardware/toolchain inventory.
2. Create external setup register.
3. Prepare staging/prod architecture.
4. Configure monitoring/logs/alerts.
5. Execute backup/restore and rollback drills.

#### A07 - Legal, Compliance, Government, Contracts

- Model: `gpt-6-astra`.
- Owns: legal workpack, government/service registration checklist, contracts, PDPL, ZATCA responsibility.
- Prompt:

```text
You are A07 Legal/Compliance coordinator. Prepare review-ready business/legal workpacks, not final legal advice. Track company registration, CR, VAT, national address, authorized signatories, bank/payment settlement, government/vendor portals, privacy/PDPL, contracts, pilot agreements, supplier/garage/customer terms, and support SLA. Mark everything requiring qualified Saudi legal/accounting review.
```

Steps:

1. Build government/legal setup checklist.
2. Draft contract/policy workpack.
3. Flag required external reviewers.
4. Track review status and launch impact.

#### A08 - Business Ops, Support, Training, Pilot

- Model: `gpt-6.1-sol`.
- Owns: onboarding, support, training, pilot operations, feedback loop.
- Prompt:

```text
You are A08 Business Operations owner. Prepare the non-code operating system for pilot: garage onboarding, supplier onboarding, support severities, escalation, training, CSV imports, customer success cadence, pilot feedback, and daily pilot review. Every workflow must be repeatable by a non-builder.
```

Steps:

1. Build onboarding checklists.
2. Build training role packs.
3. Build support runbooks.
4. Run pilot readiness rehearsals.
5. Track pilot feedback/defects.

#### A09 - Marketing, Sales, Communications

- Model: `gpt-6.1-sol`; use `gpt-6-luna` for repetitive asset variants.
- Owns: bilingual marketing/sales assets, website copy, launch communications, CRM attribution.
- Prompt:

```text
You are A09 Marketing/Sales/Communications owner. Prepare Arabic/English launch and pilot assets that match the frozen MVP only. Do not promise future verticals, unverified live providers, legal certification, or unsupported integrations. Produce website copy, pitch deck, one-pager, demo script, pilot offer, onboarding messages, release notes, screenshots/walkthrough requirements, FAQ, and objection handling.
```

Steps:

1. Extract frozen MVP positioning.
2. Draft bilingual assets.
3. Validate every claim against evidence.
4. Prepare CRM and follow-up cadence.
5. Hand off to pilot owner.

#### A10 - Finance And Commercial Operations

- Model: `gpt-6-astra` for policy; `gpt-6.1-sol` for implementation tracking.
- Owns: pricing, billing operations, payment settlement, accounting handoff, VAT/ZATCA commercial responsibility.
- Prompt:

```text
You are A10 Finance/Commercial owner. Define pilot pricing, subscription, fees, refunds, payment settlement, billing operations, VAT/ZATCA responsibility, accounting exports, and commercial controls. Coordinate with A03 on invoice/payment behavior and A07 on legal/accounting review. Do not certify tax/legal compliance without qualified review.
```

Steps:

1. Draft pricing and pilot offer.
2. Map billing and refund operations.
3. Verify payment settlement and reconciliation.
4. Coordinate VAT/ZATCA review.
5. Sign commercial launch readiness.

#### A11 - API, Subscription, And Provider Intake

- Model: Gemini for provider/API research and long-context review; `gpt-6.1-sol` for implementation handoff; `gpt-6-astra` for security/compliance review.
- Owns: API/subscription inventory, GPT review import, provider setup packets, key intake protocol, integration readiness handoff.
- Tools: external setup register, integration readiness docs, provider dashboards, secret manager/CI secrets, current repo env/config.
- Prompt:

```text
You are A11 API/Subscription/Provider Intake owner. Convert all user-provided subscriptions, API keys, and yesterday's GPT review notes into structured provider packets. Never store raw keys in docs, Git, screenshots, or issue text. For each provider, record purpose, account owner, billing owner, environment, secret names, storage location, quota/plan, webhook/callback URLs, compliance notes, test command, live-claim status, and evidence. Use Gemini for provider-doc comparison and long-context review, then hand verified implementation tasks to A03/A06/A02.
```

Steps:

1. Import yesterday's GPT review notes into provider packets.
2. Identify missing account/subscription/API credentials.
3. Assign secret names and storage targets.
4. Verify provider docs and current repo adapters.
5. Hand implementation tasks to A03/A06 with security review from A02.
6. Mark unverified provider claims as blocked, not live.

### Swarm Topology

Use hierarchical topology:

- A00 is conductor.
- A01/A02/A05 are control gates and can block release.
- A03/A04/A06 implement technical work.
- A07/A08/A09/A10 implement business readiness.
- A11 owns API/subscription/provider intake and hands implementation to A03/A06.
- Hermes/local helper is an always-on watcher and prompt-preparer beneath A00, not an independent release approver.
- Gemini helper is a provider/API research and second-opinion lane beneath A00/A11, not an independent release approver.
- Cross-agent changes require conductor approval.

Do not run two writers in the same file family. If parallel code work is needed, create separate worktrees and merge through review.

### Scheduling Cadence

- Daily 09:00 Riyadh: conductor creates/updates execution board.
- Every 2 hours: controller follow-up checkpoint for running/stalled tasks.
- Every 30 minutes when Hermes/local is available: watch logs, sessions, and queues; report only meaningful changes.
- Daily 13:00 Riyadh: blocker and file-conflict check.
- Daily 18:00 Riyadh: evidence closeout, tracker update, next-day prompts.
- Sunday and Wednesday 17:00 Riyadh: business/legal/vendor/government review.
- Thursday 16:00 Riyadh: weekly go/no-go risk review.
- During pilot: daily pilot standup plus same-day P0/P1 triage.

### Day 1 - 2026-10-06

- Confirm repo state, active lanes, branch, HEAD, dirty files, and untracked sensitive files.
- Freeze this plan as the execution-control document.
- Create whole-business owner map: engineering, DevOps, legal, finance, operations, marketing, sales, support, pilot.
- Approve testing and security as release-blocking workstreams with named owners.
- Assign owners for `RB-09`, `RB-11`, server-suite uncheckable gates, and golden-path contradiction.
- Start external setup register and contract/legal workpack.
- Open/refresh blocker ledger with owner, expected command, and next evidence.
- Do not edit feature code until lane ownership is clear.

### Day 2 - 2026-10-07

- Run dependency audit and classify production vs dev advisories.
- Draft dependency remediation plan for Capacitor and Vitest/Tinypool chain.
- Create test matrix for S0-S9: unit, API, integration, UI, E2E, security, performance, restore, pilot acceptance.
- Create security matrix for identity, RBAC, RLS, audit, tenant isolation, payments, OTP, files, integrations, secrets.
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
- Freeze whole-business coverage matrix and external setup register.
- Identify which accounts/subscriptions can be opened now and which need company/legal owner.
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
- Reconcile integration status with account/subscription register and legal/government setup register.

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
- Assemble security evidence pack and incident-response runbook draft.

### Day 42 - 2026-11-16

- Finalize PDPL operational controls.
- Prepare launch legal/commercial document set for qualified Saudi legal review.
- Validate company/government/vendor registration checklist with business owner.
- Keep review-required items clearly marked.

### Day 43 - 2026-11-17

- Productionize garage onboarding workflow.
- Productionize supplier onboarding workflow.
- Certify CSV/import path for customers, vehicles, inventory, suppliers.

### Day 44 - 2026-11-18

- Create support severity/escalation model.
- Complete role-based training package.
- Prepare sales demo, pilot offer, CRM attribution.
- Complete bilingual marketing/sales asset drafts and pilot communication templates.

### Day 45 - 2026-11-19

- Align launch website to frozen MVP positioning.
- Implement consent-aware product/marketing analytics baseline.
- Verify CTA/demo/onboarding tracking.
- Confirm no public asset promises a future capability, unsupported government integration, or live provider without evidence.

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

## 13. Daily Operating Checklist

Every working day starts with:

1. `git status -sb`.
2. Check active lane ownership and touched files.
3. Read latest `project-control/mvp/P0_BLOCKERS.md`.
4. Confirm the task's preset: P0 Code Fix, Ownership Fix, MVP Gap, External Dependency, or Certification.
5. State exact files and expected tests before editing.
6. Check external setup, legal, marketing, support, and pilot blockers for impact on the day's work.

Every working day ends with:

1. Focused tests for changed behavior.
2. Regeneration if generated evidence is affected.
3. Update blocker/status evidence.
4. Record unverified, blocked, or external work honestly.
5. Leave post-MVP/future scope out of the critical path.
6. Update owner/date/next-action fields for business, legal, vendor, and government tasks.

## 14. Workstream Owners

- Program conductor: sequence, lane conflict control, daily status, go/no-go pack.
- Evidence/control owner: generated artifacts, release gates, golden paths, blocker register.
- App owner: UI persistence, Arabic/RTL/mobile/a11y, customer and role screens.
- Server owner: APIs, schema, RLS, RBAC, audit, migrations, integration boundaries.
- QA owner: path-matched regression, golden paths, staging, failure scenarios.
- DevOps/SRE owner: observability, backup/restore, staging, release identity.
- Security/privacy owner: tenant isolation, webhook/replay/OTP/reset/files/payment hardening, PDPL controls.
- Business operations owner: onboarding, training, support, sales demo, pilot readiness.
- Legal/compliance owner: government registrations, contracts, policies, PDPL/legal review coordination.
- Finance/commercial owner: pricing, billing operations, VAT/ZATCA/accounting responsibilities, payment settlement.
- Marketing/sales owner: launch assets, website positioning, CRM attribution, pilot communications.
- Vendor/account owner: cloud/provider subscriptions, credentials, renewals, support plans, external blockers.

## 15. Reporting Packet

Use this compact packet for each day and each agent handoff:

```text
OWNER:
FILES:
SYSTEMS / ACCOUNTS:
CHANGE:
TEST:
BUSINESS / LEGAL / OPS IMPACT:
BLOCKED:
NEXT:
EVIDENCE:
```

## 16. Final Definition Of Done

SALIS MVP is done only when all are true:

- Current source and generated control artifacts agree.
- All P0/P1 release blockers are closed or explicitly accepted by governance.
- Approved testing program is complete across static, unit, API, integration, UI, E2E, security, performance, failure, restore, staging, and pilot acceptance layers.
- Approved security program is complete across identity, authorization, RLS, tenant isolation, audit, payments, OTP, files, integrations, secrets, infra, and privacy.
- GP-MVP-01, GP-MVP-02, and GP-MVP-03 pass on production-like staging.
- Arabic/English/RTL/mobile/accessibility certification passes on critical paths.
- Tenant/RLS/RBAC/audit negative tests pass.
- Payments, OTP, ZATCA, Wathq, email, storage, and maps are each live with evidence or blocked externally with owner/action/date.
- Backup/restore drill passes.
- Observability and support escalation are operable.
- Legal/commercial/privacy documents are complete and marked for qualified review where required.
- Required accounts/subscriptions/API credentials are live with owner, plan, renewal, credential location, and fallback, or explicitly external-blocked.
- Cloud, DNS, SSL, database, storage, CI/CD, secrets, monitoring, logs, alerts, and rollback are configured and evidenced.
- Government/business registration, VAT/ZATCA responsibilities, signatories, bank/payment settlement, and commercial authority are verified by the business/legal owner.
- Contracts, policies, pilot agreements, support SLA, and onboarding/training workpacks are ready for pilot use and queued for qualified review where needed.
- Marketing/sales assets are bilingual, scope-accurate, and do not promise future or unevidenced live integrations.
- Pilot readiness package is complete.
- Controlled pilot completes with no open P0/P1 or mandatory P2 defects.
- Production certification rerun passes and go/no-go decision is evidence-based.
- POST-MVP and FUTURE work is isolated from the launch path.
