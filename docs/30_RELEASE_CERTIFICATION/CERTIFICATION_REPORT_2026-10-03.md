# Certification report — 2026-10-03 (RS6)

**Status:** MEASUREMENT · **Generated from:** `project-control/release-gates.mjs` (2026-10-03T15:07:50Z) on commit `97c952142` · **Owner:** tazamohd (repository owner) · **Certifiable (gates):** **yes (14/14)** · **RC scope signed:** **no — owner countersignature PENDING**

This report is produced from measured gate and suite output, not from prose status. It states what passed, what did not, what remains human work, and what the owner has already decided. It never claims "certified" on the agent's own authority.

## 1. Gate result (2026-10-03, commit `97c952142`)

**14 PASS · 0 FAIL · 0 UNCHECKABLE** → `project-control/RELEASE_GATES.json` (snapshot: `evidence/2026-10-03/RELEASE_GATES.97c952142.json`)

| ID | Gate | Status | Evidence (summary) |
| --- | --- | --- | --- |
| RB-01 | No P0 defect open | **PASS** | No open item grades P0. `SEVERITY_MAPPING.json` ratified 2026-09-23. |
| RB-02 | No P1 defect open | **PASS** | No open item grades P1. |
| RB-03 | No critical golden-path failure | **PASS** | `GOLDEN_PATHS.json`: 23 golden paths PASSING. |
| RB-04 | No cross-tenant access in the RBAC lab | **PASS** | Mapped assertions passed; whole run under `salis_app` (`rolsuper=false`, `rolbypassrls=false`). |
| RB-05 | No unauthorized financial operation | **PASS** | Mapped authz/financial assertions passed under RLS. |
| RB-06 | No financial calculation corruption | **PASS** | Mapped money assertions passed (totals from lines, tax on discounted net, single rounding, payment ≤ balance, Idempotency-Key no double-billing). |
| RB-07 | No inventory corruption | **PASS** | Mapped inventory assertions passed under RLS. |
| RB-08 | No authentication bypass | **PASS** | Mapped auth/security assertions passed under RLS. |
| RB-09 | No critical security vulnerability | **PASS** | `npm audit --json` in app/server/packages/contract. App: 0 critical; 5 high all **dev-only** (`prod=false`: braces, chokidar, fast-glob, micromatch, tailwindcss). Registry connectivity was flaky this run (ECONNRESET on some workspaces); gate logic passes when at least one audit runs and no critical or production-high exists. |
| RB-10 | No exposed secret | **PASS** | Built-in prefix scan of working tree: 0 findings. Rotation of the three chat-exposed PATs recorded; no open blocker. |
| RB-11 | No major data loss path | **PASS** | Soft-delete/audit/delete-grant assertions passed. Schema scan: 64 migrations, 188 FKs, **0** ON DELETE CASCADE, 0 destructive statements, 250 `deleted_at` references. |
| RB-12 | Backup restore drill passed | **PASS** | `project-control/BACKUP_RESTORE_DRILL.json` — drill ran 2026-10-03 against `postgres@local…/salis_auto`; all checks true; journal 64/64. |
| RB-13 | No broken critical mobile workflow | **PASS** | All 6 phone/kiosk golden paths pass in the mobile Playwright project. |
| RB-14 | Invoice and payment workflows intact | **PASS** | Mapped invoice/payment assertions passed; 5 of 5 core invoice/payment screens `dataBacked` in `MASTER_REGISTRY.json`. |

**W5 gate criterion (14/14):** **met.** Gates decide blockers from checks that ran; they are not a product certification and do not substitute for the owner decision below.

## 2. Whole-suite honesty (not a gate, still material)

### Server suite (2026-10-03, same host, `server/` vitest)

| Measure | Value |
| --- | --- |
| Files | 136 |
| Passed / failed / skipped | **2515 / 21 / 0** |
| Duration | ~833s |
| Mapped gate assertions | All selectors for RB-04–RB-08, RB-11, RB-14 present and passed |
| Application role | `salis_app` — non-superuser, no BYPASSRLS (RLS in force) |

The 21 failures are **not** mapped to any release-gate selector. They cluster as follows and are the same environment/product clusters recorded on 2026-10-01 and 2026-10-03 morning runs — none insurance-related:

| Cluster | Files / tests | Note |
| --- | --- | --- |
| Media / storage upload-stream paths | `admin-remainder` (4), `delivery-signoff` (5), `inspection-findings` (3), `video-estimates` (2), `workshop-ops` (3) | Upload/stream assertions; storage/media behaviour on this host |
| Postgres tools | `deploy-migrate` (1) | Needs `pg_dump`/restore tooling on PATH |
| Document numbering | `document-numbering` (1) | `document_sequences` tenant isolation assertion |
| OpenSSL | `zatca-signing` (2) | OpenSSL CLI / mock CA on this host |

**Consequence:** gate evidence is valid (each blocker decided by its own mapped check under a non-superuser RLS role). A green suite outside the gate mappings still requires triage of these 21 failures. Insurance suites (`insurance-case`, `customer-app`, `customer-self-scope`, insurance-api/workspace/customer-app-insurance) passed in dedicated runs (82/82 server insurance-related; 44/44 app insurance-related).

### App suite (2026-10-03, `app/` vitest, forks pool)

| Measure | Value |
| --- | --- |
| Files | 238 |
| Passed / failed / skipped | **5012 / 11 / 0** |
| Duration | ~296–314s |

| Failure | Tests | Insurance-related? |
| --- | --- | --- |
| `src/data/ar-coverage.test.ts` | supplement keys not literal in source; orphaned overrides ratchet | **Partial** — insurance AR_SUPPLEMENT keys (`property damage`, `taqdeer`, `claim submitted`, role-authority strings, etc.) reach `t()` via `row.status.replace(/_/g,' ')` / API values, so the English literal is not a string literal at the call site. Keys were added during NS7 and are already present at RS4 (`42a8fa891`); they translate real runtime values. |
| `tests/i18n-supplement.test.ts` | supplement source/duplicate checks | Same class as above |
| `tests/unit/route-shells.test.ts` | `crm/Customer-LTV-Analysis`, `parts/Parts-Availability` declared but unrouted | No — pre-existing, non-insurance |
| `tests/finance-report-wiring.test.tsx` | CashFlowStatement activity classification gap | No |
| `tests/inventory-screen.test.tsx` | auto-reorder rule messaging | No |
| `tests/public-pages.test.tsx` | website domain barrel / registry names | No |
| `tests/public-seo.test.tsx` | public SEO | No |
| `tests/screen-seam-wiring.test.tsx` | SMS Integration connectors | No |

`check-i18n` still reports **5203/5203** (every literal `t()` key present in locale files). App typecheck is clean. The ar-coverage failures are a **literal-source ratchet** on keys that are intentionally translated from runtime values — not untranslated UI and not an insurance logic defect — but they are real red tests and must not be reported as green.

### Documentation and registries

| Check | Result |
| --- | --- |
| `node tools/docs/check.mjs` | **PASSED** — 552 documents, 3150 links, 37/37 required docs |
| `node tools/docs/generate.mjs` | Settled after regeneration: 145 files, doc certification **82/100**, readiness **13/15** |
| Registry | 430 screens, placeholder **0**, rtlHazards **0**, arabicVerified 430/430, goldenPaths 23/0 |
| Production readiness | **13/15** — PR-12 (618/1219 endpoints unmatched) and PR-14 (39/82 lifecycles with declared transitions) unmet |

## 3. Insurance integration scope (NS7) — tested

| Slice | Commit | Test evidence |
| --- | --- | --- |
| A — incident/policy foundation | `fb9e161d5` | migrations 0060–0063; server insurance suites |
| B — InsuranceClaims case layer | `d6eddcbe3` | workspace fixtures + live suites |
| C — repair authorization + supplements | `e4dedf342` | insurance-api + lifecycle tests |
| D — incident log + provider register tabs | `c600069bb` | workspace suites |
| E — incident→claim link at filing | `b79a0aea0` | contract `.strict()` without `customerId`; server stamps principal; event `customer` / `incident_recorded` |
| Portal overview | `13da66fd1` | customer-app insurance GET on self-scoped endpoint |
| Portal incident filing | `6ddce4697` | POST deny-by-default; `nextDocumentCode('INS-INC')`; RLS 0062/0063 |
| RTL hazard fix | `97c952142` | Insurance-Claims `border-s-2 ps-2.5`; rtlHazards restored to 0 |
| Requirements baseline + PR-15 | `97c952142` | `REQUIREMENTS_BASELINE.json`; PR-15 **yes**; sign-off package authored |

Seed data: Ahmed Al-Rashid → policy + incident + claim (submitted); Fatima → policy + claim (no incident); Omar → expired policy. Repair authorizations and claim supplements start empty by design.

External providers (insurers, Najm, Taqdeer, Moroor/Absher, Elm Ertah, Mojaz) remain **no credentials / no contracts** — MANUAL/HANDOFF + UNVERIFIED only. AI drafts never decide fault/coverage/rejection/payment.

## 4. Requirements baseline and owner sign-off

| Artefact | Location | State |
| --- | --- | --- |
| Machine baseline | `project-control/REQUIREMENTS_BASELINE.json` | PRD `SA-REQ-PRD-001` **Approved**, SRS `SA-REQ-SRS-001` **Approved**; 13 requirement units traced; dispositions `implemented` / `deferred` / `accepted_gap`; 0 blocking |
| Human sign-off package | `docs/30_RELEASE_CERTIFICATION/REQUIREMENTS_BASELINE_SIGNOFF.md` | Mapping tables, exclusions, known gaps, PR-15 evidence chain |
| PR-15 decision | `tools/docs/generators/release.mjs` `decidePr15()` | Decided from the artefact (Approved sources, all units traced, countersignature string present as PENDING) |
| **Owner countersignature** | both artefacts above | **PENDING** — agent cannot fabricate |

## 5. What this package does not certify

- **Not a legal or compliance certification.** PDPL/counsel, pen test and UAT remain open; ZATCA/privacy material is `LEGAL_REVIEW_REQUIRED`.
- **Not a production release.** CI runners (OA-10) are down; no production host has been exercised.
- **Not external provider certification.** No insurer/Najm/Taqdeer/Moor/Absher/Elm/Mojaz contract or sandbox evidence exists in this repository.
- **Not a green app suite.** 11 app tests and 21 server tests remain red (clusters in §2). Gate mappings pass; whole-suite red is real and recorded.
- **Not an endpoint-coverage certification.** PR-12 stands at 618/1219 unmatched by normalised path; golden paths and mapped suites do not close that gap.

## 6. Residual risks (owner-visible)

| # | Risk | Consequence | Evidence |
| --- | --- | --- | --- |
| R1 | Owner countersignature not yet recorded | RC scope acceptance cannot be claimed; PR-15's human half is open | `REQUIREMENTS_BASELINE.json` `signoff.countersignature = "PENDING"` |
| R2 | 618/1219 endpoints without path-matched tests | Write endpoints among them are real exposure | PR-12 / `docs:check` warning |
| R3 | 39/82 lifecycles without declared transitions | Illegal status moves refused only where a handler checks | PR-14 / L-03 |
| R4 | 21 server + 11 app test failures | Suite not trustworthy outside gate mappings until triaged | §2 |
| R5 | Insurance AR keys are runtime-variable translations | Arabic works for API values; literal-source ratchet stays red until label maps land in source | `ar-coverage` / `ar-supplement.ts` |
| R6 | External providers unverified | No live insurer/Najm/Taqdeer path | provider register MANUAL |
| R7 | Doc certification 82/100 | Market/ops material unsourced; pre-existing tree not fully migrated | `DOCUMENTATION_CERTIFICATION.md` |
| R8 | Registers stale warnings | BASELINE 31d, FINDINGS 12d, DEPENDENCIES 9d, GOLDEN_PATHS 7d, RISK_REGISTER 3d | `docs:check` |

## 7. Owner decision (required)

| Decision | Owner (tazamohd) | Date | Notes |
| --- | --- | --- | --- |
| Countersign `REQUIREMENTS_BASELINE.json` (`signoff.countersignature`, `decision`) | ☐ COUNTERSIGNED / ☐ REQUEST_CHANGES / ☐ REJECT | ____-__-__ | Mirror in `REQUIREMENTS_BASELINE_SIGNOFF.md` |
| Accept residual risks R1–R8 for RC scope | ☐ ACCEPT / ☐ DEFER | ____-__-__ | Named gaps: PR-12, PR-14, provider MANUAL, env test reds |
| Proceed to W5 production certification after countersignature | ☐ YES / ☐ NO | ____-__-__ | Gates already 14/14 on this commit |

**Agent position:** gates are 14/14 on `97c952142`; baseline artefact and sign-off package are authored and consistent; owner countersignature is the remaining human gate. Agents do not mark human sign-offs done.

## 8. Evidence index

| Artefact | Path |
| --- | --- |
| Release gates (live) | `project-control/RELEASE_GATES.json` |
| Release gates (snapshot) | `docs/30_RELEASE_CERTIFICATION/evidence/2026-10-03/RELEASE_GATES.97c952142.json` |
| Requirements baseline | `project-control/REQUIREMENTS_BASELINE.json` |
| Sign-off package | `docs/30_RELEASE_CERTIFICATION/REQUIREMENTS_BASELINE_SIGNOFF.md` |
| Production readiness | `docs/30_RELEASE_CERTIFICATION/PRODUCTION_READINESS.md` |
| Known limitations | `docs/30_RELEASE_CERTIFICATION/KNOWN_LIMITATIONS.md` |
| Documentation certification | `docs/30_RELEASE_CERTIFICATION/DOCUMENTATION_CERTIFICATION.md` |
| Backup restore drill | `project-control/BACKUP_RESTORE_DRILL.json` |
| Screen/status registry | `project-control/STATUS.json` / `MASTER_REGISTRY.json` |
| Golden paths | `project-control/GOLDEN_PATHS.json` |
| Prior certification report | `docs/30_RELEASE_CERTIFICATION/CERTIFICATION_REPORT_2026-10-01.md` |
