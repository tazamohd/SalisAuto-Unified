# SALIS MVP — Execution Status

Updated 2026-10-05 · baseline HEAD `accebabd9` (`feat/rbac-matrix`)
Machine-readable twin: `EXECUTION_STATUS.json`

Sequencing chosen by the project owner: **depth-first on P0 code, in order.**
Documentation deliverables come last and describe only what actually passed.

## Totals

| State | Count |
| --- | --- |
| Passed (implemented + verified) | 4 |
| In progress | 1 |
| Pending | 11 |
| Blocked (external) | 6 |
| Rejected | 0 |
| **P0 open** | **3** |
| **P1 open** | **4** |

Nothing in this file is marked passed without a command output recorded in
`BASELINE_EVIDENCE.md`.

## Current critical path

```
BLK-M01  Playwright runner produces no report
   └── blocks Phase 4  GP-MVP-01 / GP-MVP-02 / GP-MVP-03
          └── blocks Phases 5-13, whose evidence is an end-to-end run
                 └── blocks FINAL RELEASE GATE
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
| typecheck (app, server) | PASS |
| app test | PASS — 5462/5462 |
| server test | 2923/2931 — the 8 failures are `EXT-002`, not scored as passing |
| check-migrations | PASS — 84 migrations |
| registry generator | PASS, idempotent |
| check-no-fake / tokens / i18n / a11y / ux / headers / icons / native | PASS |
| check-store | PASS (was failing; `FIX-003`) |
| golden paths | **NOT MEASURABLE** — `BLK-M01` |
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

Net: server suite went from 6 failing files / 15 failing tests to 2 / 8, and
the 8 that remain are one missing local binary.

## Next tasks, in order

1. **`BLK-M01`** — make the Playwright runner produce a report. P0, critical path, unblocks Phases 4–13.
2. **`GAP-006` / `GAP-007` / `GAP-005`** — draw the three scope splits, then write the Phase 1 freeze document. P1, cheap, and Phase 1 cannot honestly close without them.
3. **GP-MVP-01/02/03** — author the three journeys once the runner reports. P0.
4. **Phase 5 integration register** — read the six provider implementations and record real code status. P1, needs no credentials.
5. **`GAP-003` / `GAP-004`** — the two open security-class findings. P2.

## Standing risks

- **`BLK-M03`** — a second writer stashed this worktree mid-session. Until that process is confirmed stopped, work here can be swept again. `stash@{0}` must be kept until the AH1 stream is committed.
- **Nothing is committed.** Every change from this session is in the working tree only, on top of a tree that was already dirty with 185 modified files when the session began.
- **`server/d.key`** — untracked, key-shaped name, origin unknown to this session. Inspect before committing anything near it.
- **Windows-developed, Linux-gated.** Three of the four defects fixed here were invisible on Linux and would never have surfaced in CI. Expect more of this class until CI gains a Windows job or the dev loop moves into the container.
