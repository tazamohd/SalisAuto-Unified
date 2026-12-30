# Phase 1 Workshop MVP — Scope and Acceptance

| Field | Value |
|-------|-------|
| Document ID | SA-MVP-SCOPE-001 |
| Version | 0.1 (Draft — proposed) |
| Date | 2026-10-07 |
| Prepared by | DOC-03 documentation-repair task |
| Status | **PROPOSED — PENDING OWNER APPROVAL** |
| Supersedes | — |
| Based on | SA-REQ-PRD-001 v1.0 (Approved 2026-09-01), SA-REQ-SRS-001 v1.0 (Approved 2026-09-01), `project-control/REQUIREMENTS_BASELINE.json` (2026-10-03) |

> **This document is a proposed scope definition.** Every inclusion, exclusion
> and disposition below is a recommendation drawn from the Approved PRD/SRS
> and the imported requirements baseline. **No owner decision has been made.**
> Owner approval is recorded in §9 and remains **PENDING**. §2.4 and §2.5 add
> the three-journey manifest and the per-screen classification prepared by
> MVP-02; both are proposed, not accepted.

---

## 1. Purpose

This document reconciles the Approved PRD/SRS requirements baseline with what
is actually implemented, so that Phase 1 (Workshop MVP) scope can be explicitly
accepted or amended by the product owner. It addresses audit findings D03
(incomplete requirements/acceptance evidence), D08 (unreconciled MVP/provider/
channel scope) and D09 (unsupported commercial/legal/NFR claims).

Every claim of implementation is cited to a test file, a code path, or a dated
run. Absent evidence is labelled as such.

---

## 2. Phase 1 MVP definition (proposed)

Phase 1 is a **workshop-focused SaaS** covering the vehicle service lifecycle
from check-in through delivery and invoicing. It is the scope the Approved
PRD/SRS describes as in-scope, minus explicit Phase-1 exclusions (§5), with
provider substitutions and native-app scope recorded as pending owner decisions
(§6, §7).

### 2.1 Requirement units in Phase 1 scope

All 13 requirement units from `REQUIREMENTS_BASELINE.json` are **in Phase 1
scope**. Each traces to FR-SYS IDs, RBAC modules and test evidence.

| Unit | Domain | FR-SYS IDs | Disposition | Basis |
|------|--------|-----------|-------------|-------|
| BL-PRD-5.1-WORKSHOP | Workshop (Operations) | FR-SYS-001…010 | in_scope | Lifecycle, QC SOD, estimate ceilings implemented; tests exist |
| BL-PRD-5.2-REGISTRY | Registry (Customers & Vehicles) | FR-SYS-011…018 | in_scope | CRUD, Saudi plate/+966 validation, fleet; tests exist |
| BL-PRD-5.3-FINANCE | Finance (Invoicing, Payments, ZATCA) | FR-SYS-019…028 | in_scope | Invoice lifecycle, VAT, ZATCA XML/QR/hash-chain; tests exist |
| BL-PRD-5.4-ACCOUNTING | Accounting | FR-SYS-029…035 | in_scope | COA, double-entry, trial balance, VAT return; tests exist |
| BL-PRD-5.5-CRM | CRM & Marketing | FR-SYS-036…042 | in_scope | Lead pipeline, campaigns, segments, loyalty; tests exist |
| BL-PRD-5.6-ADMIN | Administration | FR-SYS-062…070 | in_scope | RBAC matrix (34 modules), audit log, org/branch setup; tests exist |
| BL-PRD-5.7-AUTH | Authentication | FR-SYS-071…078 | in_scope | JWT, Argon2id, OTP, lockout, refresh rotation; tests exist |
| BL-PRD-5.8-AI | AI Platform | FR-SYS-057…061 | in_scope | AI surfaces, knowledge base, agent registry; tests exist |
| BL-PRD-5.9-INVENTORY | Parts & Inventory Network | FR-SYS-043…050 | in_scope | Movement ledger, PO lifecycle with SOD, reorder; tests exist |
| BL-PRD-5.10-CALLCENTER | Call Center | FR-SYS-091…093 | in_scope | Queue, logging, disposition; tests exist |
| BL-PRD-5.11-REPORTS | Reports & Analytics | FR-SYS-086…090 | in_scope | Reporting domain, export guards; tests exist |
| BL-PRD-5.12-HR | Team & HR | FR-SYS-051…056 | in_scope | Technician profiles, payroll, redaction; tests exist |
| BL-PRD-5.13-PORTALS | Portals & Customer App | FR-SYS-079…085 | in_scope | Customer/Technician/Supplier portals, kiosk; tests exist |

### 2.2 External dependencies (in Phase 1 but blocked on third parties)

These capabilities have code paths in the repository but depend on external
provider credentials, contracts or live connectivity not present here. They
are **in scope** but **not certifiable as live** from repository evidence
alone.

| Dependency | PRD/SRS ref | Current state | Impact if absent |
|-----------|------------|---------------|-----------------|
| ZATCA Fatoora production API | PRD §7, SRS §4.3 | Client code exists (Basic CSID auth); no production credentials | Live invoice clearance/reporting unavailable |
| Payment gateway (Stripe per PRD / Moyasar per implementation) | PRD §5.3, SRS §2.6 | Moyasar adapter implemented; no live credentials | Live payment processing unavailable |
| SMS gateway (Twilio per PRD / Unifonic per implementation) | PRD §5.2, SRS §2.6 | Unifonic adapter implemented; no live credentials | OTP delivery and SMS campaigns unavailable |
| WhatsApp Business API | PRD §5.5 | Integration surface exists; no credentials | WhatsApp campaigns unavailable |
| VIN decoder external API | PRD §5.2 | Adapter exists; no live credentials | VIN auto-fill unavailable |
| Insurer integrations (Najm/Taqdeer/Moroor) | PRD §5.9 | Partial code paths; no contracts | Insurance case workflows unavailable |
| Email SMTP | SRS §4.3 | SMTP transport configured | Transactional email unavailable without SMTP config |

### 2.3 Native apps

The Approved PRD §4.2 excludes native iOS/Android apps from Phase 1. **On 26 December 2026 the owner
decided otherwise: the iPhone and Android apps are both in the stores at launch** (22 February 2027).
The owner opens the store accounts. The PRD carries a dated note; its formal new version is still to be
issued. Offline use was not part of that decision.

| Feature | Evidence in repo | PRD §4.2 says | Proposed Phase 1 status | Owner decision |
|---------|-----------------|---------------|------------------------|----------------|
| Native iOS app | Capacitor config, iOS project, store metadata | Excluded (Phase 2) | **IN Phase 1** | In the MVP (26 Dec 2026) |
| Native Android app | Capacitor config, Android project | Excluded (Phase 2) | **IN Phase 1** | In the MVP (26 Dec 2026) |
| App Store / Play Store distribution | Store listing drafts, metadata | Excluded (Phase 2) | **IN Phase 1** | In the MVP (26 Dec 2026) |
| Offline-first mobile | Mock repository for demo mode | Excluded (Phase 2) | **EXCLUDED from Phase 1** (proposed) | **PENDING** |

> **Note:** the formal record in §9 is the owner's to fill in, so it is unchanged and still
> reads PENDING. The decision itself is recorded in `project-control/MVP_PROGRESS.md`.

### 2.4 The three frozen journeys (MVP-02)

The MVP is defended by three journeys rather than by a capability list. Each is
written out step by step in `project-control/mvp/MVP_JOURNEY_MANIFEST.md`
(machine-readable twin `MVP_JOURNEY_MANIFEST.json`): every step names the
screens that perform it, the calls it cannot be completed without, the roles
that may perform it, the tables it writes, the failure states a user can meet,
the tests that already assert part of it, and the provider boundary it stops at.

| Journey | Steps | Screens named by a step | Named calls | Capabilities |
|---|---:|---:|---:|---|
| GP-MVP-01 Individual to garage | 8 | 19 | 30 | 7 |
| GP-MVP-02 Full garage cycle | 14 | 29 | 46 | 7 |
| GP-MVP-03 Garage to supplier | 11 | 13 | 29 | 7 |

The manifest is generated from `project-control/mvp/lib/journeys.mjs` and
refuses to be written when a screen id, endpoint, permission module, table, test
file or golden path does not exist. It records no pass: acceptance evidence for
each step is the checked-in test file that asserts part of it, and the end-to-end
run is a separate, dated record.

### 2.5 Screen classification (PENDING OWNER DECISION)

Every registered screen in the [screen registry](../20_UI_UX_EXPERIENCE/SCREEN_REGISTRY.md) carries one of three words in
`project-control/mvp/MVP_SCREEN_CLASSIFICATION.json`, plus an accountable
business domain and the agent that owns the work:

| Scope class | Meaning | Screens |
|---|---|---:|
| MVP | a step of a frozen journey, or a supporting screen of a frozen capability | 277 (branch) / 275 (`main`) |
| FULL | in the product but not this MVP (POST_MVP, NOT_FROZEN, FUTURE, EXTERNAL DEPENDENCY) | 136 |
| REFERENCE | reference-only design-system and specification surfaces | 28 |

The classes reconcile with the registries by construction: 277 + 136 + 28 = 441 on the branch; 275 + 136 + 28 = 439 on `main`
screens, and every capability is either reached by a journey, named in an
explicit exclusion, or reference-only. The exclusions stay visible in the full
backlog with their disposition; none is deleted.

---

## 3. NO_BACKEND screen dispositions (PENDING OWNER DECISION)

Four screens in `MASTER_REGISTRY.json` are flagged `noBackend: true`. These are
**not** missing implementations of core workshop flows; they are additional
feature screens whose backend support is absent. Whether they belong in the
Phase 1 MVP is a product decision.

| Screen ID | Name | Proposed Phase 1 status | Owner decision |
|-----------|------|------------------------|----------------|
| F-202 | Emerging-Technologies | **PENDING** — proposed: EXCLUDE from Phase 1 (R&D/advanced feature) | **PENDING** |
| F-203 | NextGen-Technologies | **PENDING** — proposed: EXCLUDE from Phase 1 (R&D/advanced feature) | **PENDING** |
| F-045 | Quality-Control (standalone screen) | **PENDING** — proposed: EXCLUDE from Phase 1 (separate from implemented workshop QC workflow) | **PENDING** |
| D-WorkflowBuilder | Workflow Builder | **PENDING** — proposed: EXCLUDE from Phase 1 (advanced automation feature) | **PENDING** |

> **Important:** F-045 is a **separate screen** from the workshop QC workflow
> (FR-SYS-007) which is fully implemented. The `noBackend` flag on F-045 must
> not be generalized into a claim that workshop quality control is absent.

> **BLK-013** (`project-control/BLOCKERS.json`) tracks these four screens as a
> single open HIGH blocker. The owner must decide: include (and implement
> backends), defer to Phase 2, or drop from scope.

---

## 4. Provider and channel scope reconciliation (PENDING OWNER DECISION)

The Approved PRD names specific providers. The implementation uses different
adapters. This is a controlled change that requires owner approval.

| Concern | Approved PRD says | Implementation has | Proposed disposition | Owner decision |
|---------|------------------|--------------------|--------------------|----------------|
| Payment provider | Stripe (PRD §5.3) | Moyasar adapter (`server/src/adapters/`) | **AMEND PRD to Moyasar** — or implement Stripe if owner retains requirement | Card payment is in the MVP (26 Dec 2026). Provider: **Moyasar**, one or more accounts per workshop, chosen by the invoice's branch (28 Dec 2026); full balance only; off until the workshop's owner connects a VAT-registered, approved account and links the branch (`docs/gov-access/online-payment.md`). Not yet run against a Moyasar sandbox |
| SMS provider | Twilio (PRD §5.2) | Msegat, Unifonic and Twilio adapters, chosen by `MESSAGING_TRANSPORT` | **AMEND PRD to Msegat** | **Msegat** (26 Dec 2026); its adapter is built and not yet used with a real account |
| ZATCA auth | OAuth2 (PRD §7) | Basic CSID (token/secret from Fatoora) | **AMEND PRD/SRS to Basic CSID** — reflects actual Fatoora API contract | **PENDING** |
| Runtime/database | Node 20+, PGlite dev fallback (SRS §2.4–2.5) | Node 22 (`.nvmrc`), PostgreSQL 16 required (`db/client.ts` uses postgres-js, no PGlite) | **AMEND SRS to Node 22 / PostgreSQL required** | **PENDING** |
| Refresh token transport | httpOnly cookies (ADR-005) | Access: bearer/in-memory; Refresh: body/localStorage default, optional httpOnly cookie | **AMEND SRS auth section** to reflect actual transports | **PENDING** |

---

## 5. Explicit Phase 1 exclusions (from PRD §4.2)

These are **confirmed exclusions** carried forward from the Approved PRD. No
owner decision needed to keep them excluded; a decision is needed only to
change them.

| ID | Exclusion | Rationale |
|----|-----------|-----------|
| BL-EXCL-OFFLINE | Offline-first mobile | Phase 2 (v2.0.0); Phase 1 is web-responsive only |
| BL-EXCL-MULTICURRENCY | Multi-currency | SAR only in Phase 1 |
| BL-EXCL-HARDWARE | Custom hardware (OBD, printers, scanners) | Integration APIs only |
| BL-EXCL-OEM-DMS | OEM dealer DMS integrations | Out of Phase-1 scope |
| BL-EXCL-PAYROLL-DISBURSE | Payroll disbursement | Data preparation only; bank transfer external |

---

## 6. Commercial and NFR claims — evidence status (finding D09)

The following claims appear in the PRD or baseline but **lack primary evidence**
in the repository. They are labelled `RESEARCH_REQUIRED` and must not be quoted
as verified facts.

| Claim | Source | Evidence status | Label |
|-------|--------|----------------|-------|
| Market size SAR 85–95B / workshop segment SAR 35–40B | PRD §1 | No source citation in repo | `RESEARCH_REQUIRED` |
| 25,000–30,000 independent workshops | PRD §1 | No source citation | `RESEARCH_REQUIRED` |
| Over 50% ZATCA non-compliance rate | PRD §1 | No source citation | `RESEARCH_REQUIRED` |
| SAR 5,000+ penalty per non-compliant invoice | PRD §1 | No legal source in repo | `RESEARCH_REQUIRED` |
| TAM/SAM/SOM figures (§2.4) | PRD §2.4 | Derived from unsourced counts | `RESEARCH_REQUIRED` |
| KPI targets (48h→<4h, 15min→<2min, +25% throughput, 100% ZATCA) | PRD §2.2 | Targets, not observed outcomes | `PROJECTED_TARGET` |
| NFR-030/031 availability SLOs (99.9%/99.95%) | SRS §5.4 | No production telemetry | `PROJECTED_TARGET` |
| NFR-032/033 RPO/RTO targets | SRS §5.4 | No production ops evidence | `PROJECTED_TARGET` |
| NFR-038/039 usability targets (95% completion, NPS>40) | SRS §5.5 | No user research evidence | `PROJECTED_TARGET` |
| Data retention enforcement (§6.2) | SRS §6.2 | Targets stated; enforcement not fully verified | `TARGET_NOT_VERIFIED` |

---

## 7. Current blockers relevant to MVP acceptance

| ID | Severity | Description | Impact on MVP |
|----|----------|-------------|---------------|
| BLK-013 | HIGH | Four NO_BACKEND screens (F-202, F-203, F-045, D-WorkflowBuilder) lack backend implementations | Owner must decide include/defer/drop (§3) |
| BL-GAP-PR12 | accepted_gap | Endpoint-to-test matching incomplete (618/1217 unmatched) | Write endpoints among unmatched are real exposure |
| BL-GAP-PR14 | accepted_gap | 39/82 lifecycle machines declare legal transitions | Illegal moves refused only where handler checks |
| BL-GAP-PROVIDERS | deferred | External providers unverified (no credentials/contracts) | Live integrations not certifiable (§2.2) |
| BL-GAP-LEGAL | accepted_gap | PDPL/ZATCA legal sufficiency | Requires counsel; out of engineering scope |
| BL-GAP-MARKET | deferred | Market/pricing figures unsourced | Must not be quoted as verified (§6) |

---

## 8. Acceptance criteria for Phase 1 MVP

Phase 1 is accepted when:

1. Each FR-SYS-001…093 has a recorded disposition and valid acceptance evidence
   (see `docs/09_SYSTEM_ANALYSIS/MVP_ACCEPTANCE_MATRIX.md`).
2. Each NFR has a recorded evidence status (measured, target, or gap).
3. The four NO_BACKEND screens have a **recorded owner disposition**
   (include, defer, or drop).
4. Provider substitutions (Moyasar/Unifonic vs Stripe/Twilio, Fatoora Basic
   CSID vs OAuth2, runtime changes) are **recorded as owner-approved or
   rejected** via versioned PRD/SRS amendments.
5. The owner countersignature in `REQUIREMENTS_BASELINE.json` and the sign-off
   package is **recorded** (currently PENDING).
6. No claim of zero blockers exists while BLK-013 is open.
7. The three MVP journeys are recorded in `project-control/mvp/MVP_JOURNEY_MANIFEST.md`
   with their screens, calls, roles, data, failure states and acceptance checks,
   and the owner has accepted or amended that manifest (§9).

---

## 9. Owner decision record

> **All values below are PENDING.** No agent may fill these in.

| Decision | Status | Notes |
|----------|--------|-------|
| Phase 1 MVP scope as defined in §2 | **PENDING** | Options: ACCEPT / REQUEST_CHANGES / REJECT |
| Three-journey scope manifest (§2.4, `project-control/mvp/MVP_JOURNEY_MANIFEST.md`) | **PENDING** | Options: ACCEPT_MANIFEST / REQUEST_CHANGES. Records 3 journeys, 33 steps, 51 screens named by a step, 105 named calls, 226 supporting MVP screens and 9 explicit exclusions. |
| Screen scope classes (§2.5, `project-control/mvp/MVP_SCREEN_CLASSIFICATION.json`) | **PENDING** | Options: ACCEPT_CLASSIFICATION / REQUEST_CHANGES. 441 screens on the branch (439 on `main`): 277 MVP on the branch (275 on `main`), 136 FULL, 28 REFERENCE, each with an accountable domain and owner. |
| NO_BACKEND screens (F-202, F-203, F-045, D-WorkflowBuilder) | **PENDING** | Options per screen: INCLUDE / DEFER_TO_PHASE2 / DROP |
| Provider substitution (Moyasar/Unifonic) | **PENDING** | Options: ACCEPT_SUBSTITUTION / RETAIN_ORIGINAL_PROVIDERS |
| Fatoora auth (Basic CSID vs OAuth2) | **PENDING** | Options: ACCEPT_BASIC_CSID / RETAIN_OAUTH2_REQUIREMENT |
| Runtime amendment (Node 22 / PostgreSQL) | **PENDING** | Options: ACCEPT_AMENDMENT / RETAIN_ORIGINAL_SPEC |
| Native app exclusion (§2.3) | **PENDING** | Options: CONFIRM_EXCLUSION / INCLUDE_IN_PHASE1 |
| Commercial claims (§6) | **PENDING** | Options: LABEL_AS_RESEARCH_REQUIRED / SUPPLY_SOURCES / REMOVE |
| Overall RC scope | **PENDING** | See sign-off package §9 |

| Field | Value |
|-------|-------|
| Owner | tazamohd (repository owner / RC decision maker) |
| Countersignature | **PENDING** |
| Date | — |

---

## 10. Sources and evidence citations

| Source | Path | Status |
|--------|------|--------|
| Approved PRD | `docs/requirements/prd.md` (SA-REQ-PRD-001 v1.0) | Approved 2026-09-01 |
| Approved SRS | `docs/requirements/srs.md` (SA-REQ-SRS-001 v1.0) | Approved 2026-09-01 |
| Requirements baseline | `project-control/REQUIREMENTS_BASELINE.json` | 2026-10-03 |
| Sign-off package | `docs/30_RELEASE_CERTIFICATION/REQUIREMENTS_BASELINE_SIGNOFF.md` | 2026-10-03 |
| Blocker register | `project-control/BLOCKERS.json` | Current |
| Screen registry | `project-control/MASTER_REGISTRY.json` | Generated |
| Capability registry | `project-control/CAPABILITY_REGISTRY.json` | Generated |
| Audit report | `project-control/audit/AUDIT_REPORT.md` | 2026-10-06 |
| Test evidence (dated) | `server/tests/`, `app/e2e/` (see acceptance matrix) | 2026-10-03…2026-10-06 |
