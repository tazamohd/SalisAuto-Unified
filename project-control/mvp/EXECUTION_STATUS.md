# SALIS MVP — Execution Status

Updated 2026-10-07 · branch `feat/rbac-matrix`
Machine-readable twin: `EXECUTION_STATUS.json`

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
| **P0 open** | **3** |
| **P1 open** | **6** |

Nothing in this file is marked passed without a command output recorded in
`BASELINE_EVIDENCE.md`.

## Current critical path

```
RB-09  Dependency security gate — RESOLVED 2026-10-07 (T-RB09-01)
   ├── production Capacitor criticals upgraded to 8.5.2
   ├── audit JSON + gates rerun: RB-09 PASS (0 critical anywhere, no high reaching production)
   ├── decision: residual advisories retired via breaking-migration tasks T-RB09-02/03/04
   └── draft contingency governance exception prepared, NOT accepted (release-owner sign-off pending)

RB-11  Data-loss/cascade gate
   ├── schema scan clean: 0 ON DELETE CASCADE after migration 0084
   └── server-suite evidence blocked by unavailable valid local DB credentials

RB-03  Golden-path truth
   └── still failing/inconsistent until one quiet run regenerates all artifacts
```

This reorders the brief's own plan. Phase 2 (domain convergence) and Phase 3
(platform primitives) are both large, and neither can be *certified* while no
end-to-end journey can be measured. The runner is therefore the next task, and
it has an already-written diagnosis to follow
(`docs/90_SESSION_CONCLUSIONS/2026-10-05-chromium-crash-pr75.md`).

## Phase status

| Phase | State | Note |
| --- | --- | --- |
| 0 — Establish current truth | **MOSTLY DONE** | Gates run and recorded; inventory written. Step 1 (fetch main) impossible — `EXT-001`. Screen-level classification (435) still pending. |
| 1 — Freeze MVP | IN PROGRESS | `MVP_CAPABILITY_MATRIX` done at 18-capability granularity; freeze document not yet written, and three scope splits must land first (`GAP-005`, `GAP-006`, `GAP-007`). |
| 2 — Domain ownership convergence | PENDING | Not started. Deliberately deferred behind `BLK-M01`. |
| 3 — Minimum platform primitives | PENDING | Not started. `OrganizationVerification` depends on `EXT-006`; the provider interface itself does not. |
| 4 — Core product certification | **BLOCKED** | `BLK-M01`. GP-MVP-01/02/03 not written. |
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
| typecheck (app, server) | app **FAIL** (cross-stream) / server PASS — app red only on 18 untracked second-writer files (70 untracked paths; 0 tracked `app/src` files modified); tracked tree typechecks 0 errors with them excluded; server rechecked after migration/schema changes |
| app test | PASS — 5462/5462; focused slice under Vitest 5.0.3 (2026-10-07): 3 files 9/9 |
| server test | 2923/2931 — the 8 failures are `EXT-002`, not scored as passing |
| check-migrations | PASS — 85 migrations, tip snapshot `0084_snapshot.json` |
| registry generator | PASS, idempotent |
| check-no-fake / tokens / i18n / a11y / ux / headers / icons / native | PASS |
| check-store | PASS (was failing; `FIX-003`) |
| release gates | **FAIL** — 6 PASS / 1 FAIL / 7 UNCHECKABLE, regenerated 2026-10-07T14:56:19.789Z (RB-09 PASS; RB-10 recovered to PASS via T-SEC-01: 0 findings, 2 docs FPs allowlisted; only RB-03 remains FAIL) |
| RB-09 dependency security | **PASS** (2026-10-07 T-RB09-01) — 0 critical anywhere, no high reaching production; residual advisories queued as breaking migrations T-RB09-02/03/04; draft (unaccepted) contingency exception recorded |
| RB-11 data-loss/cascade | **UNCHECKABLE** — schema scan clean, server-suite evidence unavailable |
| golden paths / RB-03 | **FAIL** — inconsistent/failing evidence remains |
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
| GP-MVP-01 | Individual → Garage | NOT WRITTEN · blocked by `BLK-M01` |
| GP-MVP-02 | Full garage cycle | NOT WRITTEN · blocked by `BLK-M01` |
| GP-MVP-03 | Garage → Supplier | NOT WRITTEN · blocked by `BLK-M01` |

23 golden paths exist in the registry and are attributed across capabilities,
but none was measured in this session, and the three the brief specifies are
distinct journeys that have not been authored.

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

Net: server suite went from 6 failing files / 15 failing tests to 2 / 8, and
the 8 that remain are one missing local binary.

## Next tasks, in order

1. **`T-RB11-01` / `A03-RB11-db`** — recover valid PostgreSQL owner/app credentials or provision an isolated DB, then rerun focused account-deletion and server-suite evidence. Models: `gpt-6-luna` or Ruflo `haiku` for env inventory; `gpt-6.1-sol` or Ruflo `sonnet` for RLS/schema review.
2. **`T-RB03-01` / `A05-RB03-qa`** — rerun golden paths in a quiet environment and regenerate `GOLDEN_PATHS.json`, `STATUS.json`, and release docs from one run. Models: `gpt-6-luna` or Ruflo `haiku` for artifact audit; `gpt-6.1-sol` or `gpt-6-astra` for runner repair.
3. **`T-OBS-01` / `A00-observer`** — keep dashboard queue/status synchronized after every worker completion. Models: `gpt-6-luna` or Ruflo `haiku` for sync; `gpt-6.1-sol` for consistency review.
4. **`T-MS-01` / `A11 API/Subscription/Provider Intake`** — verify the Microsoft subscription and map OneDrive/SharePoint/Outlook/Teams/Azure/Copilot into the SALIS delivery workflow. Models: `gpt-6-luna` or Ruflo `haiku` for plan capture; `gpt-6.1-sol` for integration mapping.
5. **Phase 5 integration register** — read the six provider implementations and record real code status. Models: `gpt-6-luna` for first pass; `gpt-6.1-sol` for implementation handoff.
6. **`T-RB09-02` / `A02-RB09-security`** — breaking migration Tailwind 3.4.19 → 4.x; retires the 5 dev-high advisories (braces GHSA-vfj7-8cjw-p6xm, postcss-selector-parser GHSA-rj75-hqrm-r3gf, chokidar/micromatch/fast-glob chain). Acceptance: CSS parity + visual/UX gates green. Models: `gpt-6.1-sol` or Ruflo `sonnet`.
7. **`T-RB09-03` / `A02-RB09-security`** — breaking migration React Router 6.30.6 → 7.18.x; retires the 2 production moderates (GHSA-wrjc-x8rr-h8h6 open redirect, GHSA-337j-9hxr-rhxg SSR deserializeErrors — confirm CSR-only app never exercises it). Acceptance: nav-journey/route tests green, no user-controlled string flows into navigate/Link targets. Models: `gpt-6.1-sol` or Ruflo `sonnet`.
8. **`T-RB09-04` / `A02-RB09-security`** — Capacitor CLI xcode→uuid path (GHSA-w5hq-g745-h8pq, uuid <11.1.1 v3/v5/v6-buf API; xcode CLI path generates v4 UUIDs). Watch upstream for an xcode/uuid bump; evaluate an `overrides` pin after an API-compat check. **Do not** take npm's suggested `@capacitor/cli` 8.4.3 downgrade (below the 8.5.1 security line, off the aligned 8.5.2 toolchain). Models: `gpt-6-luna` or Ruflo `haiku`.

## Standing risks

- **`BLK-M03`** — a second writer stashed this worktree mid-session. Until that process is confirmed stopped, work here can be swept again. `stash@{0}` must be kept until the AH1 stream is committed.
- **Untracked second-writer `app/src` sources (70 paths)** — they typecheck red and keep the `typecheck-app` gate FAIL; the tracked tree is clean. They must land or be withdrawn by their owning stream; not remediable from the dependency lane.
- **RB-10 doc-example false positives (2026-10-07)** — ~~scan FAILs on docs examples; needs disposition~~ **Resolved (T-SEC-01):** both findings verified as docs false positives and allowlisted in the scanner (exact rule+line+path, reasons in source); RB-10 PASS with 0 findings. Nothing was committed; rotation stands recorded (BLK-003 closed, R-03 mitigated).
- **Nothing is committed.** Every change from this session is in the working tree only, on top of a tree that was already dirty with 185 modified files when the session began.
- **`server/d.key`** — ~~untracked, key-shaped name, origin unknown~~ **Resolved 2026-10-07 (Sprint 0):** file verified absent from disk and from `git status`; risk retired.
- **Windows-developed, Linux-gated.** Three of the four defects fixed here were invisible on Linux and would never have surfaced in CI. Expect more of this class until CI gains a Windows job or the dev loop moves into the container.
