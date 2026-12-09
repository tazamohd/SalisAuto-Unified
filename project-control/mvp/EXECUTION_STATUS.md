# SALIS MVP — Execution Status

Updated 2026-10-23 · branch `main` @ `c1f70b849`
Machine-readable twin: `EXECUTION_STATUS.json`

Reconciled 2026-10-23 against `RELEASE_GATES.json` (2026-10-13T17:42:46.156Z, **14 PASS / 0 FAIL / 0 UNCHECKABLE**, certifiable true) and `GOLDEN_PATHS.json` (2026-10-07T18:49:47.305Z, **23/23 passing**), plus fresh commands run in this worktree on 2026-10-23.

Sequencing rule now in force: **loop-driven P0 execution.** Every completed
step must update this dashboard and queue the next runnable task before the
lane is allowed to sit idle.

Loop packet: `TARGET / CHANGE / TEST / RESULT / NEXT`.

## Totals

| State | Count |
| --- | --- |
| Passed (implemented + verified) | 5 |
| In progress | 0 |
| Pending | 14 |
| Blocked (external) | 6 |
| Rejected | 0 |
| **P0 open** | **0** |
| **P1 open** | **6** |

Nothing in this file is marked passed without a command output recorded in
`BASELINE_EVIDENCE.md`. The server suite now runs clean: **3100/3100, 0 failed,
exit 0** (2026-10-13 release-gates run) — the three 2026-10-07 environmental
failures no longer occur, so the old `4940/4943` disposition is retired.

## Current critical path

```
All four P0 blockers RESOLVED (2026-10-08). Release gates certifiable: 14/14.
   ├── RB-09  Dependency security — PASS (0 critical, no high reaching production)
   ├── RB-11  Data-loss/cascade — PASS (0 CASCADE, 0 destructive, RLS enforced)
   ├── RB-03  Golden paths — PASS (23/23), RB-13 mobile — PASS (6/6 phone paths)
   └── Remaining: P1 breaking-migrations T-RB09-02/03/04 (MVP freeze written: MVP_FREEZE.md)
```

Phase 2 (domain convergence) and Phase 3 (platform primitives) are both large.
The golden-path runner now produces a report (23/23), so end-to-end journeys are
measurable and the certification floor is no longer blocked on a broken runner.

## Phase status

| Phase | State | Note |
| --- | --- | --- |
| 0 — Establish current truth | **DONE** | Gates run and recorded; release gates certifiable (14/14). Step 1 (fetch main) impossible — `EXT-001`. Screen-level classification done via tablet sweep (435/435). |
| 1 — Freeze MVP | **DONE** | Scope splits landed (`GAP-005`, `GAP-006`, `GAP-007` closed) and `MVP_FREEZE.md` written 2026-10-23: frozen capability set, evidence and OUT list for GP-MVP-01/02/03. A scope freeze only; owner approval of SA-MVP-SCOPE-001 is still PENDING and no release or pilot readiness is claimed. |
| 2 — Domain ownership convergence | PENDING | Not started. Deliberately deferred behind `BLK-M01`. |
| 3 — Minimum platform primitives | PENDING | Not started. `OrganizationVerification` depends on `EXT-006`; the provider interface itself does not. |
| 4 — Core product certification | IN PROGRESS | Golden-path runner produces a report (23/23 passing); `RB-03`/`RB-13` PASS. Freeze of GP-MVP-01/02/03 written (`MVP_FREEZE.md`). Sprint 6 (2026-12-09): GP-MVP-01/02 real-data live runs pass on a local live stack (`SPRINT_6_GP_MVP_CERTIFICATION.md`); GP-MVP-03, two-tenant and staging runs still pending. |
| 5 — External integrations | BLOCKED | `EXT-003`…`EXT-006`. No provider implementation was audited this session; the integration register is unwritten rather than empty. |
| 6 — Security | PARTIAL | Two security-class findings closed (`GAP-001`, `GAP-002`); `GAP-003`, `GAP-004` open. The brief's red-team suites not run. |
| 7 — Production operations | PENDING | Not started. |
| 8 — Backup / restore / failure | BLOCKED | `EXT-002`. Code verified sound and CI-covered; the drill cannot execute on this host. |
| 9 — Privacy / compliance | PENDING | Not started. |
| 10 — Business onboarding | PENDING | Not started. |
| 11 — Training & support | PENDING | Not started. |
| 12 — Sales / marketing readiness | PENDING | Not started. |
| 13 — Pilot readiness | PENDING | Not started. |

## Gate status

| Gate | Result |
| --- | --- |
| typecheck (app, server) | app **PASS** / server PASS — fresh 2026-10-20 commands: `tsc --noEmit` → exit 0; the second-writer cross-stream files have landed, so tracked and working trees typecheck identically |
| app test | PASS — 287 files, 5849 passed + 1 expected fail (5850), exit 0, 260.61s (fresh 2026-10-23, Vitest 5.0.4) |
| server test | **PASS** — 3100/3100, 0 failed, 0 skipped, exit 0, 200 files, 1116.1s (2026-10-13 release-gates run, non-superuser role `salis_app`) |
| check-migrations | PASS — 107 tracked migrations, 107 journal entries, tip snapshot `0106_snapshot.json` (fresh 2026-10-20 on the committed tree) |
| registry generator | PASS, idempotent |
| check-no-fake / tokens / i18n / a11y / ux / headers / icons / native | PASS |
| check-store | PASS (was failing; `FIX-003`) |
| release gates | **PASS** — 14 PASS / 0 FAIL / 0 UNCHECKABLE, certifiable true, regenerated 2026-10-13T17:42:46.156Z |
| RB-09 dependency security | **PASS** — 0 critical anywhere, no high reaching production; residual advisories queued as breaking migrations T-RB09-02/03/04; draft (unaccepted) contingency exception recorded |
| RB-11 data-loss/cascade | **PASS** — schema scan clean (0 CASCADE, 0 destructive, 284 deleted_at), server-suite evidence provided, RLS enforced |
| golden paths / RB-03 | **PASS** — 23/23 passing, 0 failing, 0 unwritten (GOLDEN_PATHS.json 2026-10-07T18:49:47.305Z); runner now defaults `--workers=1` |
| build, smoke, e2e:live, rbac-lab, schema-parity, audit-arabic, bundle, sw, lint:css, lint:a11y | NOT RUN — unscored |

## Integration status

Every provider is `NOT_ASSESSED`. This session audited none of them, so the
canonical register the brief's Phase 5 asks for is **unwritten, not empty** —
recording code status for ZATCA, Moyasar, Unifonic, email, storage or Wathq
without reading the implementations would be manufactured evidence.

| Provider | Code status | Credentials | Live |
| --- | --- | --- | --- |
| ZATCA | not assessed | absent (`EXT-003`) | no |
| Moyasar | not assessed | absent (`EXT-004`) | no |
| Unifonic | not assessed | absent (`EXT-005`) | no |
| Email (SMTP/SES) | not assessed | unknown | no |
| Storage (S3-compatible) | not assessed | unknown | no |
| Wathq | does not exist | absent (`EXT-006`) | no |

## Golden-path status

| ID | Journey | State |
| --- | --- | --- |
| GP-MVP-01 | Individual → Garage | MEASURED · real-data live run passes (`e2e/live/gp-mvp-01-customer.spec.ts`, local live stack, desktop + phone Arabic; `SPRINT_6_GP_MVP_CERTIFICATION.md`) · staging not claimed |
| GP-MVP-02 | Full garage cycle | MEASURED · real-data live run passes (`e2e/live/gp-mvp-02-floor.spec.ts` + `workshop-full-flow.spec.ts`, local live stack, desktop + phone Arabic; `SPRINT_6_GP_MVP_CERTIFICATION.md`) · staging not claimed |
| GP-MVP-03 | Garage → Supplier | MEASURED (23/23 passing) · scope FROZEN in `MVP_FREEZE.md` |

All 23 golden paths are now measured and passing (GOLDEN_PATHS.json
2026-10-07T18:49:47.305Z, projects `desktop` + `mobile`). The three MVP-freeze
journeys above are distinct from the 23 measured paths; `GOLDEN_PATHS.json` does
not tag them, so the spec-to-journey mapping is the one written in `MVP_FREEZE.md`
section 4. Their scope is frozen; certification with real data is not claimed.

## Closed this session

| ID | What | Verified by |
| --- | --- | --- |
| `FIX-001` / `GAP-001` | `r_external` added to 5 RLS tables; `rbac_matrix` given the read-permitted/write-denied shape | `portal-supplier` 15/15, `rbac-matrix-enforcement` 25/25, `check-migrations` OK |
| `FIX-002` / `GAP-002` | Document upload containment check made platform-correct | `admin-remainder` 32/32 (was 28/32) |
| `FIX-003` | `check-store` CRLF false positive | gate exits 0 |
| `FIX-004` | `writers-coverage` assertion narrowed to the invariant it protects, plus a new non-vacuous assertion | `writers-coverage` 5/5 |
| `FIX-005` / `RB-11` | Push notification user FKs changed from cascade to restrict via migration `0084`; release-gates scanner now evaluates final FK state | server typecheck PASS; check-migrations PASS; release gates show 0 cascades |
| `FIX-006` / `RB-09` | `@capacitor/android` and `@capacitor/ios` upgraded to `8.5.2`; `source-map-js` to `1.2.2` | app typecheck PASS; audit fix summary shows remaining advisories are breaking-change set |
| `FIX-007` | Sprint 0 conductor sync: `activeLoop.nextTask` id aligned with queue top item `T-RB09-01`; `server/d.key` risk retired after verifying the file is absent; single-writer confirmed via stash/status inventory | `EXECUTION_STATUS.json` parses (`node JSON.parse` ok); next task matches queue top item |
| `FIX-008` / `T-RB09-01` | Audit JSON captured (app 0c/5h/7m, server 0c/1h/6m, contract clean; highs dev-only); `npm install` synced stale `app/node_modules` to vitest 5.0.3 (old tinypool/mocker chain was still installed after the lockfile-only fix); gates regenerated and RB-09 PASS; decision recorded: breaking-migration tasks T-RB09-02/03/04 queued, `@capacitor/cli` 8.4.3 downgrade rejected, draft unaccepted contingency exception in `P0_BLOCKERS.md` | `npm audit --json` ×3 workspaces; `npm audit --omit=dev` (0 high); `node project-control/release-gates.mjs` (RB-09 PASS, generatedAt 2026-10-07T13:22:44.554Z); focused vitest slice 9/9 under Vitest 5.0.3; tracked-tree typecheck 0 errors excluding untracked cross-stream paths |
| `FIX-009` / `RB-10` | `T-SEC-01`: both secret-scan findings classified as docs false positives (verified against line content); reviewed allowlist added to the release-gates scanner (exact rule+line+path, fails safe on drift); PAT-rotation recorded (BLK-003 closed, R-03 mitigated) | `node project-control/release-gates.mjs` → RB-10 **PASS**, 0 findings; totals 6 PASS / 1 FAIL / 7 UNCHECKABLE |
| `T-SYNC-01` | A00 Evidence/control: reconciled `EXECUTION_STATUS.*`, `P0_BLOCKERS.*` and `MVP_GAPS.json` against `RELEASE_GATES.json` (14 PASS / 0 FAIL / 0 UNCHECKABLE, certifiable true) and `GOLDEN_PATHS.json` (23/23); all four P0 blockers RESOLVED; GAP-008 closed; server-suite disposition preserved at 4940/4943 | `RELEASE_GATES.json` generatedAt 2026-10-08T01:39:08.704Z; `GOLDEN_PATHS.json` generatedAt 2026-10-07T18:49:47.305Z |
| `T-FREEZE-01` | A00 Evidence/control: TARGET Phase 1 freeze. CHANGE `GAP-005/006/007` closed through explicit capability scope slices in `build-capability-matrix.mjs` (matrix recounted at 441 screens: CAP-CUSTOMERAPP 11 screens / 16 endpoints, CAP-WEBSITE 40 / 2, CAP-PLATFORM core 48 + 28 reference + 6 external, CAP-HR 12 mechanics / 3 payroll / 5 admin / 2 external); `MVP_FREEZE.md` written. RESULT done. NEXT owner approval of the scope; real-data journey runs. | `node project-control/mvp/scripts/build-capability-matrix.mjs` run twice, identical output; `npm run registry` (app/) 13 unchanged; `node tools/docs/generate.mjs` settled, 441/441 screens and 1226/1226 endpoints mapped; `npm run gates` (app/) exit 0 |
| `T-SYNC-03` | A00 Evidence/control: re-verified the reconciliation against the tree that actually ships now, after the document-expiry / fuel-logs / vehicle-costs lane landed (HEAD `c1f70b849`, tree clean, `origin/main` in sync). App-test record updated from the pre-merge numbers (276 files / 5604+1 under Vitest 5.0.3) to the current ones (287 files / 5849+1 under 5.0.4); server/d.key standing risk retired — present untracked on 2026-10-20, gone as of 2026-10-23. No gate status changed; no release or pilot readiness claimed | `tsc --noEmit` (app) → exit 0; `npm run typecheck` (server/) → exit 0; `npm test` → 287 files, 5849 passed + 1 expected fail (5850), exit 0, 260.61s |
| `T-SYNC-02` | A00 Evidence/control: re-reconciled `EXECUTION_STATUS.*` against `RELEASE_GATES.json` 2026-10-13T17:42:46.156Z (14 PASS / 0 FAIL / 0 UNCHECKABLE) and fresh 2026-10-20 commands. `typecheck-app` FAIL → PASS; `server-test` FAIL_ENVIRONMENT → PASS (the 2026-10-13 run is 3100/3100, 0 failed, exit 0 — the three 2026-10-07 environmental failures are gone); resolved `RB-09-TYPECHECK-CROSS-STREAM` blocker removed; app-test and check-migrations details refreshed | `tsc --noEmit` → exit 0; `npm test` → 276 files, 5604 passed + 1 expected fail, exit 0, 167.92s; `npm run check-migrations` (server/) → exit 0 on the committed tree, 107 migrations / 107 journal entries, tip `0106_snapshot.json` |

Net: the full server suite now runs to completion at **3100/3100, 0 failed,
exit 0** (2026-10-13 release-gates run) under the non-superuser app role
`salis_app`. The three 2026-10-07 environmental failures no longer occur, so the
`4940/4943` disposition is retired rather than carried forward. Release gates
are certifiable at 14/14.

## Next tasks, in order

1. **`T-OBS-01` / `A00-observer`** — keep dashboard queue/status synchronized after every worker completion. Models: `gpt-6-luna` or Ruflo `haiku` for sync; `gpt-6.1-sol` for consistency review.
2. **`T-MS-01` / `A11 API/Subscription/Provider Intake`** — verify the Microsoft subscription and map OneDrive/SharePoint/Outlook/Teams/Azure/Copilot into the SALIS delivery workflow. Models: `gpt-6-luna` or Ruflo `haiku` for plan capture; `gpt-6.1-sol` for integration mapping.
3. **Phase 5 integration register** — read the six provider implementations and record real code status. Models: `gpt-6-luna` for first pass; `gpt-6.1-sol` for implementation handoff.
4. **`T-RB09-02` / `A02-RB09-security`** — breaking migration Tailwind 3.4.19 → 4.x; retires the 5 dev-high advisories (braces GHSA-vfj7-8cjw-p6xm, postcss-selector-parser GHSA-rj75-hqrm-r3gf, chokidar/micromatch/fast-glob chain). Acceptance: CSS parity + visual/UX gates green. Models: `gpt-6.1-sol` or Ruflo `sonnet`.
5. **`T-RB09-03` / `A02-RB09-security`** — breaking migration React Router 6.30.6 → 7.18.x; retires the 2 production moderates (GHSA-wrjc-x8rr-h8h6 open redirect, GHSA-337j-9hxr-rhxg SSR deserializeErrors — confirm CSR-only app never exercises it). Acceptance: nav-journey/route tests green, no user-controlled string flows into navigate/Link targets. Models: `gpt-6.1-sol` or Ruflo `sonnet`.
6. **`T-RB09-04` / `A02-RB09-security`** — Capacitor CLI xcode→uuid path (GHSA-w5hq-g745-h8pq, uuid <11.1.1 v3/v5/v6-buf API; xcode CLI path generates v4 UUIDs). Watch upstream for an xcode/uuid bump; evaluate an `overrides` pin after an API-compat check. **Do not** take npm's suggested `@capacitor/cli` 8.4.3 downgrade (below the 8.5.1 security line, off the aligned 8.5.2 toolchain). Models: `gpt-6-luna` or Ruflo `haiku`.

## Standing risks

- **`BLK-M03`** — a second writer stashed this worktree mid-session. Until that process is confirmed stopped, work here can be swept again. `stash@{0}` must be kept until the AH1 stream is committed.
- **Second-writer `app/src` cross-stream files have landed** — the `typecheck-app` gate is clean (fresh 2026-10-23: `tsc --noEmit` exit 0, re-verified after the document-expiry / fuel-logs / vehicle-costs lane landed). The 2026-10-07 blocker is retired.
- **The working tree is clean** as of 2026-10-23 at `c1f70b849`; the concurrent lane's work is committed and pushed, and none of it is part of this reconciliation.
- **`server/d.key`** — was present as an untracked file again on 2026-10-20; **no longer present as of 2026-10-23** and the tree is clean. Risk retired.
- **Windows-developed, Linux-gated.** Three of the four defects fixed here were invisible on Linux and would never have surfaced in CI. Expect more of this class until CI gains a Windows job or the dev loop moves into the container.
- **Backup-restore drill is 8 days old** (ran 2026-10-05 against `salis@localhost:5445/salis_drill_scale`). A drill of a local drill database proves the procedure, not production restorability.
- **No release or pilot readiness is claimed here.** `build`, `smoke`, `e2e-live`, `rbac-lab`, `schema-parity` and `audit-arabic` remain NOT RUN, the provider register is unwritten, and GAP-003 and GAP-004 remain open.
