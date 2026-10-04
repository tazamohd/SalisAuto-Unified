# Requirements Baseline — Trace and Owner Sign-Off

**Document type:** Hand-authored certification package (not regenerated)
**Artefact:** `project-control/REQUIREMENTS_BASELINE.json`
**Prepared:** 2026-10-03 · agent-01 (Codex) on behalf of the RS5 sprint
**Owner decision required:** tazamohd (repository owner / RC decision maker)

## 1. What this package is

RS5 required an elicited requirements baseline that traces to stated business
need, with unimplemented requirements marked deferred, accepted or blocking,
and an owner countersignature.

This package imports the Approved PMO baseline that already exists in the
workspace, traces each requirement unit to implementation evidence, records
dispositions for RC scope, and presents the owner sign-off block. The
machine-readable counterpart is `project-control/REQUIREMENTS_BASELINE.json`;
PR-15 in `tools/docs/generators/release.mjs` decides from that artefact.

## 2. Baseline sources

| Document | ID | Status | Date | Author |
| --- | --- | --- | --- | --- |
| Product Requirements Document | SA-REQ-PRD-001 | **Approved** | 2026-09-01 | SALIS AUTO PMO |
| Software Requirements Specification | SA-REQ-SRS-001 | **Approved** | 2026-09-01 | SALIS AUTO PMO |
| Functional requirement narratives (8) | SA-REQ-F-001…008 | Draft | 2026-08-30 | SALIS AUTO |
| Non-functional narratives (8) | NFR-PRF/CMP/… | Authored | 2026-08-30 | SALIS AUTO |

The **approval gate is the PRD/SRS pair**, both marked Approved. The eight
functional documents under `docs/requirements/functional/` are domain
narratives with document IDs; they remain Draft and are not the elicitation
baseline. That distinction is recorded as known gap `BL-GAP-FR-DRAFT`.

This is **not** a claim that every FR narrative has been itemised to
acceptance-criteria depth. It is a claim that a stakeholder-approved baseline
exists, states the business need, and can be traced unit-by-unit into the
implementation and its evidence.

## 3. Business need (from PRD §1 / SRS §1)

Saudi automotive workshops run on paper job cards, WhatsApp coordination,
disconnected accounting and manual estimate approvals; over 50% are
non-compliant with ZATCA Phase 2, exposing them to SAR 5,000+ penalties per
non-compliant invoice. SALIS AUTO is the unified multi-tenant SaaS that
replaces that stack: full vehicle service lifecycle, ZATCA-native invoicing,
halala-precision SAR arithmetic, EN/AR RTL, RBAC with SAR ceilings and SOD.

Primary operational KPIs the baseline commits to: estimate approval 48h →
<4h; invoice processing 15 min → <2 min; technician throughput +25%; ZATCA
invoice success rate 100%.

## 4. Requirement units → evidence

Thirteen PRD §5 domain units, each traced to RBAC modules, capability domains,
golden paths and test suites. Full machine detail (endpoint counts, role
grants, open items) is in `REQUIREMENTS_BASELINE.json`.

| Unit | PRD §5 | Modules / capabilities | Golden paths | Disposition |
| --- | --- | --- | --- | --- |
| BL-PRD-5.1-WORKSHOP | Workshop operations | jobcards, appointments, estimates · CAP-WORKSHOP | Technician job completion; Customer estimate approval; New customer to paid invoice | implemented |
| BL-PRD-5.2-REGISTRY | Customers & vehicles | customers, vehicles · CAP-CUSTOMERS, CAP-VEHICLES | Fleet contract; Mobile customer booking | implemented |
| BL-PRD-5.3-FINANCE | Finance / ZATCA | invoices, payments · CAP-BILLING | New customer to paid invoice | implemented* |
| BL-PRD-5.4-ACCOUNTING | Accounting | accounting · CAP-ACCOUNTING | Accounting reconciliation | implemented |
| BL-PRD-5.5-CRM | CRM & marketing | crm, callcenter · CAP-CRM | CRM lead conversion; Call center | implemented* |
| BL-PRD-5.6-ADMIN | Administration | admin, settings, audit, approvals, superadmin · CAP-GOVERNANCE, CAP-PLATFORM | Org/branch setup; User invitation + RBAC | implemented |
| BL-PRD-5.7-AUTH | Authentication | auth · CAP-IDENTITY | User invitation + RBAC | implemented* |
| BL-PRD-5.8-AI | AI platform | ai, aiadmin · CAP-AI | (covered by suite evidence) | implemented |
| BL-PRD-5.9-INVENTORY | Parts & inventory | inventory, procurement · CAP-INVENTORY, CAP-PROCUREMENT | Parts procurement; Inventory receiving/consumption; Supplier order | implemented* |
| BL-PRD-5.10-CALLCENTER | Call center | callcenter · CAP-CRM | Call center | implemented* |
| BL-PRD-5.11-REPORTS | Reports & analytics | reports, execreports · CAP-REPORTING | Report generation | implemented |
| BL-PRD-5.12-HR | Team & HR | hr, technicians, performance, timeclock · CAP-HR | Employee onboarding | implemented* |
| BL-PRD-5.13-PORTALS | Portals & customer app | portalcustomer/tech/supplier/procure, kiosk · CAP-PORTALS, CAP-CUSTOMERAPP | Customer/Technician/Supplier portal; Kiosk; Estimate approval; Mobile booking | implemented* |

\* Implementation exists in this repository; external-party or credential
dependencies are listed as open items / deferred known gaps, not as missing
code.

All **23** golden paths in `project-control/GOLDEN_PATHS.json` are PASSING.
SRS functional requirements FR-SYS-001…093 are covered by these thirteen
units (see `REQUIREMENTS_BASELINE.json` → `traceSummary`).

## 5. Non-functional units

| Unit | Measured by | Disposition |
| --- | --- | --- |
| BL-NFR-SECURITY | authz-matrix, authz-sod, rbac-parity, isolation, rbac-lab, audit immutability migration | implemented |
| BL-NFR-MONEY | estimate-money, money-transitions, ledger-invariants, payment-idempotency | implemented |
| BL-NFR-RELIABILITY | RB-12 drill record (14/0/0 gates 2026-10-03), deploy-migrate, migrate-guard | implemented (RPO/RTO remain production-ops targets) |
| BL-NFR-I18N-A11Y | check-i18n, axe sweep, STATUS arabicVerified 430/430, rtlHazards 0 | implemented |
| BL-NFR-PERFORMANCE | bundle ratchet + golden-path timings in this environment | **accepted_gap** — no production telemetry |

## 6. Explicit exclusions (PRD §4.2) — all deferred

| ID | Exclusion | Rationale |
| --- | --- | --- |
| BL-EXCL-OFFLINE | Offline-first mobile | Phase 2 (v2.0.0); Phase 1 is web-responsive only |
| BL-EXCL-MULTICURRENCY | Multi-currency | SAR only in Phase 1 |
| BL-EXCL-HARDWARE | Custom hardware | APIs for third-party devices only |
| BL-EXCL-OEM-DMS | OEM dealer DMS integrations | Out of Phase-1 scope |
| BL-EXCL-PAYROLL-DISBURSE | Payroll disbursement | Data preparation only; bank transfer external |

## 7. Known gaps and their RC disposition

| ID | Gap | Disposition | RC impact |
| --- | --- | --- | --- |
| BL-GAP-PR12 | 618/1217 endpoints unmatched by path+method test linkage (over-reports) | accepted_gap | PR-12 unmet; write endpoints among unmatched are real exposure |
| BL-GAP-PR14 | 39/82 lifecycles declare legal transitions | accepted_gap | PR-14 unmet; illegal moves refused only where a handler checks |
| BL-GAP-PROVIDERS | ZATCA production, Stripe, SMS, WhatsApp, insurer/Najm/Taqdeer — no credentials/contracts | deferred | Code paths exist; live clearance/payments/notifications not certifiable from repo |
| BL-GAP-LEGAL | PDPL / ZATCA legal sufficiency | accepted_gap | Behaviour documented; legal conclusions out of engineering scope |
| BL-GAP-MARKET | Market/pricing figures unsourced | deferred | Must not be quoted as verified market data |
| BL-GAP-FR-DRAFT | Functional FR narratives remain Draft | accepted_gap | Approval gate is PRD/SRS, not the FR narratives |

**Blocking gaps:** none. `project-control/BLOCKERS.json` open = 0.

## 8. Evidence chain PR-15 checks

PR-15 criterion: *“A requirements baseline exists that traces to stated
business need.”* It is met when `REQUIREMENTS_BASELINE.json` exists, both PRD
and SRS sources are Approved, every requirement unit carries non-empty
capability/role/test traces and a disposition in the declared vocabulary, and
the sign-off block records the owner as pending or countersigned. The
generator refuses to mark PR-15 met when the artefact is missing or any unit
is untraced.

## 9. Owner sign-off

This section is the RS5 owner gate. **The agent cannot countersign on behalf
of the repository owner.** Values below are left PENDING until tazamohd
records a decision.

| Field | Value |
| --- | --- |
| Artefact reviewed | `project-control/REQUIREMENTS_BASELINE.json` |
| Baseline sources | SA-REQ-PRD-001 (Approved), SA-REQ-SRS-001 (Approved) |
| Requirement units | 13 traced · 0 untraced · 0 blocking |
| Deferred exclusions | 5 (PRD §4.2) |
| Accepted gaps | PR-12, PR-14, PDPL/legal, FR narratives Draft, production performance telemetry |
| Deferred external items | ZATCA production credentials, Stripe, SMS/WhatsApp gateways, insurer/Najm/Taqdeer integrations, market figures |
| Release gates (last full run) | 14 PASS · 0 FAIL · 0 UNCHECKABLE (RB-12 drill PASSED) |
| Prepared by | agent-01 (Codex) — 2026-10-03 |
| **Countersignature** | **PENDING — tazamohd** |
| **Decision** | **PENDING** — options: `ACCEPT_RC_SCOPE_WITH_NAMED_GAPS` · `REQUEST_CHANGES` · `REJECT` |
| Date | — |

### How the owner should record a decision

1. Open `project-control/REQUIREMENTS_BASELINE.json` → `signoff`.
2. Set `countersignature` to `COUNTERSIGNED`, `countersignedAt` to an ISO timestamp, and `decision` to one of the options above.
3. Mirror the same values in section 9 of this document.
4. Re-run `node tools/docs/generate.mjs` and `node project-control/release-gates.mjs` with server env loaded; commit the regenerated artefacts.

Until step 2–3 happen, engineering certification of PR-15 holds on the
traced baseline, but **RC scope acceptance is not claimed**.

## 10. What this package does not certify

- That the system is production-ready beyond the named PR criteria (see `PRODUCTION_READINESS.md`).
- That external provider integrations are live or contractually bound.
- That PDPL, ZATCA or any legal obligation is satisfied — that requires counsel.
- That market, pricing or revenue figures are true — they are unsourced (`RESEARCH_REQUIRED`).
- That the owner has accepted the RC scope — countersignature is PENDING.
