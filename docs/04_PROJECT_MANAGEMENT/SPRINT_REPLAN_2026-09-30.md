# SALIS AUTO — Sprint Replan 2026-09-30

**Status:** AUTHORED  
**Purpose:** Evidence-based recut of the sprint plan after the 2026-09-30 rescan.  
**Do not treat this as generated certification.** It reconciles the current sprint ledger with newer generated evidence so the next execution plan starts from the right place.

---

## Evidence Read

The canonical sprint ledger, `project-control/tracker/SPRINTS.json`, still says 3 of 46 tasks are done. That is too literal. Newer generated evidence shows several planned sprint outcomes are already covered:

- `project-control/RELEASE_GATES.json`, generated 2026-09-30, reports **13 of 14 release gates passing** and only **RB-12 backup restore drill** uncheckable.
- `docs/30_RELEASE_CERTIFICATION/PRODUCTION_READINESS.md` reports **14 of 15 readiness criteria met**.
- `project-control/STATUS.json` reports **435/435 rendering**, **435/435 content asserted**, **435/435 Arabic verified**, **435/435 tablet verified**, **23/23 golden paths passing**, and **115 no-backend capabilities**.
- `docs/00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md` reports **552/552 endpoints with a linked test**, **29/29 lifecycles with declared transition tables**, and **27 authenticated endpoints whose permission guard is not visible to the parser**.
- `project-control/BLOCKERS.json` still has one open blocker: **BLK-013 — 115 rendered capabilities have no backend collection yet**.

Therefore, the old sprint sequence should be compressed around what is truly left: `BLK-013`, state completion, backup/restore, staging, sign-off, and final certification.

---

## Covered Sprint Work

| Old sprint | Coverage status | Evidence |
| --- | --- | --- |
| S0 — Release evidence infrastructure | **Mostly covered** | Release gates improved from 4/14 pass to 13/14 pass. Server suite ran with non-superuser RLS role: 1287/1287 server tests passed. Severity mapping now decides RB-01/RB-02. Remaining gap is RB-12 backup restore drill. |
| S1-S3 — Backend fill / BLK-013 closure | **Not covered** | `STATUS.json` still reports `noBackend: 115`; `BLOCKERS.json` still has BLK-013 open. |
| S4 — Frontend wiring and state completion | **Not covered** | `dataBacked: 194/435`; loading/error/empty states remain 222/182/274 of 435. |
| S5 — Endpoint tests and Arabic closeout | **Covered** | Endpoint tests are 552/552 linked; Arabic is 435/435; RTL hazards 0. |
| S6 — Lifecycles and business rules | **Mostly covered** | 29/29 lifecycles declared and enforced. Release gates for financial, inventory, auth, tenant isolation, and invoice/payment integrity pass. Keep client-side presentation and future-regression ratchet in scope. |
| S7 — Hardening | **Partially covered** | RB-09/RB-10 security gates pass; secret scan over working tree has 0 findings. Strict ratchets, performance budgets, and accessibility/performance proof still need a clean current run. |
| S8 — Release operations | **Not covered** | No staging proof and no backup/restore drill. RB-12 remains uncheckable. |
| S9 — Certification | **Partially covered** | Requirements baseline exists and traces 20 needs; owner countersignature and generated final production certification remain open. |
| S10-S11 — Store release and consolidation | **Not covered** | No store submission, live integration cutover, or repo-consolidation disposition evidence. |

---

## Current BLK-013 Shape

The 115 `NO_BACKEND` capabilities break down as:

| Bucket | Count | Notes |
| --- | ---: | --- |
| Feature-map capabilities | 89 | Broad generated feature surface. Needs classification before implementation: real collection, bespoke endpoint, content-only, or external dependency. |
| Admin / settings / superadmin | 11 | Mostly operational control-plane pages. |
| AI / AI admin | 9 | Some require real telemetry/model/provider adapters; avoid fabricated metrics. |
| Customer app | 4 | Marketplace, notifications, orders, wallet. |
| Portals / call center | 2 | Call center and call logs. |

By owner in the registry:

| Owner | Count |
| --- | ---: |
| `08-17` shared product owners | 89 |
| Unassigned / admin | 11 |
| `15` AI | 9 |
| `16` portal/customer app | 6 |

This is the real production blocker. Release gates can become nearly green while the product still cannot persist these capabilities.

---

## New Sprint List

### NS0 — Register Reconciliation And Gate Cleanup

**Goal:** make the registers agree with the latest evidence and stop planning from stale counts.

**Scope:**

- Update or regenerate stale control registers after the 2026-09-30 gate run.
- Reconcile `SPRINTS.json`, `SPRINT_PLAN.md`, `PROJECT_DASHBOARD.md`, `RELEASE_GATES.json`, `STATUS.json`, and `DOCUMENTATION_GAP_REPORT.md`.
- Mark old sprint work as covered where generated evidence proves it.
- Preserve RB-12 as the only uncheckable gate unless new evidence changes it.

**Exit:**

- The dashboard and sprint ledger no longer say S0/S5/S6 are broadly pending when their evidence is already present.
- Current blocker list still shows BLK-013 unless closed by later sprints.

### NS1 — BLK-013 Triage And Backend Design

**Goal:** turn “115 no-backend capabilities” into implementation tickets that do not invent fake backend concepts.

**Scope:**

- Review all 115 `NO_BACKEND` entries from `MASTER_REGISTRY.json`.
- Classify each as one of:
  - collection-backed
  - bespoke endpoint
  - existing endpoint wiring only
  - content-only / no backend required
  - external dependency
  - out-of-scope/reference
- Produce tranche manifests for NS2-NS4 with exact screen IDs, routes, owners, tables/endpoints, and tests.

**Exit:**

- Every BLK-013 capability has a disposition and owner.
- No screen gets a fabricated API just to reduce the count.

### NS2 — Backend Fill A: Admin, AI, Customer-App, Call-Center

**Goal:** close the smaller owned buckets before the large feature-map tranche.

**Scope:**

- Admin/settings/superadmin: 11 capabilities.
- AI/AI-admin: 9 capabilities.
- Customer app: 4 capabilities.
- Call center/portal reads: 2 capabilities.

**Expected count:** about 26 capabilities.

**Exit:**

- These capabilities either become data-backed or are reclassified with evidence.
- Tests cover new endpoints and permission boundaries.
- No hardcoded AI or marketplace metrics are presented as real.

### NS3 — Backend Fill B: Operational Feature-Map Core

**Goal:** close the feature-map capabilities closest to daily workshop operations.

**Scope:**

- Customer loyalty/referrals/LTV.
- Appointment reminders/scheduling/assignment/routing.
- Vehicle checklist, health, storage, VIN, tires, loaners, towing.
- Diagnostics, predictive maintenance, service templates, bay dashboard, service tracking, QC, video estimates.
- Parts availability, auto-reorder, parts recommender, inventory forecasting, marketplace/dynamic pricing.
- Purchase-agent and technician/customer portal feature-map entries that clearly map to operational records.

**Expected count:** roughly 45 capabilities after NS1 classification.

**Exit:**

- Core operations can persist and read through real endpoints or honest external dependency states.
- Registry `noBackend` count drops materially.

### NS4 — Backend Fill C: Business, Finance, Compliance, Documents, Tools

**Goal:** close remaining feature-map backend gaps that are not daily-workshop core.

**Scope:**

- BI dashboards, heatmaps, profit analysis, KPI dashboard.
- Staff scheduling and performance review.
- Cash flow, accounts payable, budget/capital/assets/liabilities/loss/partner accounts.
- Contract management.
- Marketing automation and chat.
- Compliance, safety, environmental, ISO, calibration, franchise/globalization.
- Document management, import/export, backup, tools, sales guide.

**Expected count:** roughly 44 capabilities after NS1 classification.

**Exit:**

- BLK-013 reaches zero or remaining entries are explicitly external/content/reference.
- `project-control/BLOCKERS.json` can regenerate with `open: 0`.

### NS5 — Frontend Wiring And State Completion

**Goal:** make the new backend coverage visible and reliable in the app.

**Scope:**

- Wire NS2-NS4 endpoints into repository/client code.
- Complete loading states from 222/435 to 435/435.
- Complete error states from 182/435 to 435/435.
- Complete empty states from 274/435 to 435/435.
- Promote the 7 capabilities one rung below `PRODUCTION_READY`.
- Run behavior-diff checks for mock-to-API swaps.

**Exit:**

- `noBackend: 0`.
- Loading/error/empty state coverage is 435/435.
- No product path silently reads fixtures in live mode.

### NS6 — Guard, Integrity, FK Policy, And Strict Ratchets

**Goal:** close the structural risks that are not raw feature work.

**Scope:**

- Resolve the 27 parser-flagged authenticated endpoints with no visible permission guard.
- Decide the foreign-key policy for 141 convention-only relationships: add constraints, add orphan checks, or write an ADR.
- Preserve lifecycle transition enforcement for any new lifecycle.
- Convert fake/token gates and performance/a11y checks into strict ratchets.
- Re-run release gates after the BLK-013 closure.

**Exit:**

- Guard findings are either parser limitations with docs-extractor fixes or code defects fixed.
- FK policy is explicit and tested.
- Release gates stay at 13/14 or improve.

### NS7 — Release Operations And Restore Drill

**Goal:** close the only current uncheckable release gate: RB-12.

**Scope:**

- Provision or identify staging infrastructure.
- Establish backup procedure and retention.
- Restore production-shaped data into a clean instance.
- Compare row counts/checksums and record restore time.
- Save evidence in `project-control/BACKUP_RESTORE_DRILL.json` or the gate-approved equivalent.

**Exit:**

- `RELEASE_GATES.json` reports 14/14 pass.
- RB-12 has dated restore evidence.

### NS8 — Final Certification And Owner Sign-Off

**Goal:** move from “green technical evidence” to a signed release decision.

**Scope:**

- Get product-owner countersignature on `project-control/REQUIREMENTS_BASELINE.json`.
- Run final sweep for TODOs, placeholders, console logs, dead CTAs, forbidden hues, unexplained disabled states.
- Generate `docs/SALIS_AUTO_FINAL_PRODUCTION_CERTIFICATION.md`.
- Confirm 15/15 readiness criteria and required certification categories.

**Exit:**

- Production ready is evidence-backed, not just generated from partial proof.

### NS9 — Store, Live Integrations, And Consolidation

**Goal:** finish what sits beyond production readiness.

**Scope:**

- Submit iOS and Android store packages.
- Move integrations live as credentials arrive.
- Record external dependency status for unprovisioned vendors.
- Decide `apps-v2/`, `legacy/`, archives, and repo sanitization.
- Push every retained capability to `PRODUCTION_READY` or explicit external dependency.

**Exit:**

- “Completely done” is backed by store, integration, and repository-disposition evidence.

---

## Recommended Execution Order

1. **NS0** first. The registers must stop arguing with newer evidence.
2. **NS1** immediately after. Do not start coding 115 backend gaps without classification.
3. Run **NS2-NS4** as parallel backend tranches only after NS1 assigns exact ownership and shared-file rules.
4. Run **NS5** after each tranche lands, not after all backend work waits at the end.
5. Run **NS6** alongside NS2-NS5, but keep independent QA ownership.
6. Run **NS7** once staging infrastructure exists.
7. Run **NS8-NS9** only after release gates and BLK-013 are closed.

---

## Short Answer

Covered: S5, most of S6, most of S0, and part of S7/S9.

Not covered: S1-S4, S8, S10-S11, and the final certification part of S9.

New plan: NS0 through NS9 above, centered on **BLK-013**, **state completion**, **RB-12 restore drill**, **owner sign-off**, and **final certification**.
