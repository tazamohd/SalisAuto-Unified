# Sprint 9 — pilot readiness and go/no-go

**Last reviewed:** 2026-12-09
**Branch:** `claude/affectionate-clarke-2xajhj`
**Scope:** Sprint 9 of `SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md`. This file gathers the evidence for:

- support, onboarding and training;
- legal and commercial;
- pricing and marketing;
- analytics;
- staging, defects and release.

It then gives an evidence-based go/no-go. The loop-back queue is in `PILOT_DEFECT_QUEUE.json`.

**This is not a release authorization.** An agent assembled it. Release authority is the repository owner (`docs/30_RELEASE_CERTIFICATION/CUTOVER_EXECUTION_PACK.md`). Legal and tax items stay review-required whatever their documents say.

## Decision

| Question | Answer | Why |
| --- | --- | --- |
| Production go-live | **NO-GO** | Four reasons, each enough on its own: no production environment exists; no provider has sandbox or live evidence (0 of 48); the owner has given no release authorization; and 2 of 15 production-readiness criteria fail. |
| Customer pilot | **NO-GO, conditional** | The product journeys are proven on a local stack (Sprints 6–8). The pilot cannot start until the items marked **pilot gate** in the queue close: staging sign-in, signed pilot terms, counsel review, ratified SLOs, and an owner decision on the open P1. |
| Next step | Loop back | Per the plan's NEXT clause: the defects go into `PILOT_DEFECT_QUEUE.json`, and the work returns to Sprint 0 for the items an engineer can close. |

## Pilot readiness checklist

The statuses used below:

- **READY**: evidence exists and is current.
- **REVIEW_REQUIRED**: a draft exists, but a human with authority has not reviewed it.
- **BLOCKED**: cannot proceed without an owner or external action.
- **GAP**: missing, or out of date in the repository.

| # | Area | Status | Evidence | What is missing |
| --- | --- | --- | --- | --- |
| 1 | Golden-path journeys GP-MVP-01/02/03 | READY (local) | `SPRINT_6_GP_MVP_CERTIFICATION.md`, `SPRINT_7_GP_MVP_03_CERTIFICATION.md`; live-lane specs `app/e2e/live/gp-mvp-0{1,2,3}-*.spec.ts` | A run against staging (row 9) |
| 2 | Tenant isolation, RBAC, segregation of duties, audit | READY | `docs/30_RELEASE_CERTIFICATION/PRODUCTION_READINESS.md` PR-05 to PR-08; `SECURITY_EVIDENCE_GAPS.md` | RB-11 cascade decision (row 12) |
| 3 | Support model and staff training | REVIEW_REQUIRED | `docs/training/support-staff-course.md` (SA-TRN-008, 2026-08-31, PMO "Approved"); `docs/user-documentation/guides/support-staff-guide.md`; `docs/28_ITIL_SERVICE_MANAGEMENT/SERVICE_CATALOG.md` (designed, not an operating service) | A named support owner and on-call rota (`docs/29_OPERATIONS_DEVOPS/ON_CALL.md`); training not yet delivered to pilot staff |
| 4 | Garage onboarding | GAP (documentation) | The code exists: `server/src/routes/registration.ts` (`garage_applications`, migration 0114) | `docs/user-documentation/workflows/onboarding-flows.md` still marks the garage path "Planned". It needs updating against the built route before the pilot onboarding material is issued |
| 5 | Legal: terms, privacy, EULA, acceptable use, cookies | REVIEW_REQUIRED | `docs/legal/*.md`, v1.0, 2026-09-02, marked "Approved" by the PMO and **not by counsel** | Counsel review under PDPL; the Arabic versions; in-app links to the terms and privacy pages at sign-up |
| 6 | Legal: DPA and sub-processors | REVIEW_REQUIRED | `docs/legal/data-processing-agreement.md` v1.2 Draft; counsel handoffs dated 2026-10-15 (Moyasar) and 2026-11-12 (sub-processors and residency) | Both handoffs are pending counsel |
| 7 | Pilot agreement | REVIEW_REQUIRED | `project/salisauto_POC_Commercial_Bundle7/02_pilot_agreement_outline.md` (Draft v1.0, an outline, not an agreement) | A drafted and signed pilot agreement |
| 8 | Pricing and commercial offer | REVIEW_REQUIRED | `outputs/marketing-department-build-2026-10-24/03-positioning-pricing-offer.md`: candidate SAR 499/999/2,499 tiers, "not approved for publication, quotation, invoicing, or plan configuration". In-app, `server/src/routes/subscription.ts` shows the organization's real plan and holds plan prices back | Owner, finance and legal approval; VAT treatment on the price card; `KNOWN_LIMITATIONS.md` L-07 (figures unsourced) |
| 9 | Staging | BLOCKED | `project-control/completion/evidence/STAGING_ACCEPTANCE_4018cb962f.json`: verdict BLOCKED (no account can sign in; no tenant data); `deploy/staging/SEEDING_RUNBOOK.md` | The owner unblocks GitHub Actions and runs the three seeding dispatches; then the GP-MVP journeys rerun against staging |
| 10 | Providers (payments, SMS/OTP, email, ZATCA) | BLOCKED | `INTEGRATION_READINESS.md`: 48 surfaces, sandbox or live evidence 0; `EXTERNAL_DEPENDENCIES.json` EXT-003 to EXT-006 | Credentials and sandbox accounts. A pilot can run with payments and ZATCA Phase 2 off, but OTP sign-in needs a real SMS or email transport, because production refuses the log transport (Sprint 8) |
| 11 | Pilot SLOs | REVIEW_REQUIRED | `docs/30_RELEASE_CERTIFICATION/PILOT_SLO_PROPOSAL.md`, `project-control/PILOT_SLO_BUDGETS.json`: "PROPOSED — not ratified" | Owner ratification |
| 12 | Defects and blockers | GAP | `project-control/DEFECTS.json`: P0/P1 all closed (3 P2 and P3 open). `MVP_BLOCKERS.json`: **BLK-M02 P1 OPEN** (main and `feat/rbac-matrix` diverged; integration is a human decision); BLK-M03 P1 mitigated, not closed. RB-11 fails (5 cascades) | The test "no open P0/P1" **does not pass** until BLK-M02 is decided |
| 13 | Analytics and pilot KPIs | GAP | In-app reports exist: `server/src/routes/*-reports.ts` (workshop, finance, CRM, support and others). The `GET /metrics` Prometheus endpoint exists. No product-usage analytics, and no Sentry or OpenTelemetry (`OBSERVABILITY_GAP.md`) | A pilot KPI sheet that names the in-app reports to use, and an error-tracking decision |
| 14 | Marketing assets | REVIEW_REQUIRED | `outputs/marketing-department-build-2026-10-24/` (positioning and onboarding/retention drafts, "Internal working recommendation") | Owner and Arabic-language review before any external use |
| 15 | Backup and restore | READY (local) | `BACKUP_RESTORE_READINESS.md`: restore drill PASSED on 2026-12-09 | An off-host bucket and a drill against the staging database |
| 16 | Production readiness criteria | GAP | `PRODUCTION_READINESS.md`: 13 of 15 met. PR-12 fails (195 endpoints have no matched test); PR-14 fails (60 of 106 lifecycles declare their transitions) | Engineering work, already in the queue |
| 17 | Requirements baseline sign-off | BLOCKED | `PRODUCTION_READINESS.md` PR-15: PRD and SRS Approved, owner countersignature PENDING | Owner countersignature |
| 18 | Cutover and hyper-care | BLOCKED | `docs/30_RELEASE_CERTIFICATION/CUTOVER_EXECUTION_PACK.md`: UNEXECUTED; no production environment (OA-14 OPEN) | A production environment and owner authorization |
| 19 | Release gates | GAP | `project-control/RELEASE_GATES.json`: 13 PASS, 1 FAIL (RB-11), 0 UNCHECKABLE | RB-11 (PQ-10, owner decision) |

## Commands and results

Recorded on 2026-12-09.

| Command | Result |
| --- | --- |
| `node project-control/release-gates.mjs` (CI database env; local Postgres `salis_test`; app role without BYPASSRLS; finished 15:54Z, after the golden re-measure) | **13 PASS, 1 FAIL (RB-11), 0 UNCHECKABLE.** Server suite: 386 files, 5,892 of 5,893 passed, 0 failed, 1 skipped (24 min). **Not certifiable**: certification needs 14 PASS, and RB-11 is waiting on the owner (PQ-10). An earlier run at 15:15Z had RB-03 UNCHECKABLE (the golden record was for another commit) |
| `npm run gates --prefix app` | exit 0 |
| `npm run typecheck --prefix app` | clean |
| `npm run typecheck --prefix server` | clean |
| `npm run golden -- --ratchet` (app, fixture lane, commit `f4b4f02b`) | **23 of 23 golden paths PASSING**: 308 tests on desktop and mobile, 10.1 min. Two earlier attempts were discarded. In the first, I committed during the run, and the runner refused to attribute the record. In the second, Playwright looked for a Chromium build this container does not have, so every test failed to launch; it was rerun with `PLAYWRIGHT_CHROMIUM_PATH` set |
| `node tools/docs/generate.mjs` / `check.mjs` | PASSED |

## What an agent may not do here

None of the following was done by an agent, and none may be:

- sign the pilot agreement;
- ratify the SLOs;
- countersign the requirements baseline;
- authorize a release;
- mark a legal document as counsel-reviewed;
- configure prices;
- call a provider.

Each of these appears in the queue with `owner: "human"`.
