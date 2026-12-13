# W00 Reconciliation — supplied programme vs. actual repository state

Date: 2026-12-06
Baseline commit: `aa15b18d2720109e0c386b1cb6bb924c5ef9666f` (branch `otpcode`)
Reconciled by: Claude Code session in the main checkout. No source code, deployment or production data was modified; this import created only files under `project-control/autonomous-audit/`.

## 1. The package's premise, corrected

The SALIS Master Programme V2 package was authored outside this repository (ChatGPT consolidation of four source sessions, Dec 5–6) and assumed `project-control/autonomous-audit` would be the first durable record. That premise is wrong in one important way: **this repository already runs a mature project-control ledger** at `project-control/` — registries, DEFECTS.json, RELEASE_GATES.json, STATUS.json, SECRET_ROTATION_LOG.json, MVP capability matrix, and a Mission Control workstream. The autonomous-audit directory therefore **supplements** the existing ledger; where the two disagree, the repository's own records plus fresh evidence win, not the imported snapshot.

## 2. Verified baseline facts (this session, 2026-12-06)

| Fact | Evidence |
|---|---|
| HEAD = `aa15b18d27`, branch `otpcode` | `git rev-parse HEAD` |
| Working tree has 76 uncommitted/untracked paths; PR #377 is open to consolidate the otpcode checkout | `git status`, `gh pr list` |
| 22 open PRs, including #376 (Mission Control Phase 0 design package, branch `phase-2/mission-control`), #356 (MVP plan reconciliation docs), #359 (gates re-run, draft), #367/#368 (claims figure, transfer ledger order) | `gh pr list` |
| Repo defect register `project-control/DEFECTS.json`: 18 DEF items, mostly `closed` with evidence | read this session |
| Release gates `project-control/RELEASE_GATES.json`: 14 gates, 12 PASS / 2 FAIL | read this session |
| Secret rotations confirmed through **2026-11-21** (BLK-003 PATs, ROT-001 GMS session secret) | `SECRET_ROTATION_LOG.json` |
| STATUS.json (generated 2026-12-01) matches the package's metrics: 471 screens, 357 data-backed, 321 production-ready, 23/23 golden paths passing | read this session |
| Staging API is live at api.salisauto.app (Hostinger VPS) | session memory; not re-verified today |

## 3. Disposition of the package's premise items

| Package claim | Reconciled disposition |
|---|---|
| "No project-control records exist; create them" | **Superseded.** Existing ledger is authoritative; autonomous-audit holds only the imported audit queue and its evidence. |
| "Mission Control: start with durable records and a local collector" | **Already started** — PR #376 carries the Phase 0 design package on `phase-2/mission-control`. Do not duplicate it here. |
| "Reconcile Dec-1 snapshot against current SHA" | STATUS.json in-repo *is* the Dec-1 snapshot; current SHA recorded above. A gates re-run is already drafted as PR #359. |
| "Install delegate-skills / review-skills (npx skills add …)" | **Not done — owner decision required.** These are third-party repositories; the package itself says to review source and pin revisions first. Blocked in BLOCKED_TASKS.md. |
| "Discover and configure GLM / Kimi / MiniMax / Hermes / Codex lanes" | **Not done.** No provider lanes were validated this session. Blocked pending owner decision on skills installation and provider accounts. |
| 27-item task register (BUG-001…BUG-026, SEC-001) | Imported as MASTER_TASK_REGISTER.csv. All stay `PENDING_VERIFICATION` except as annotated below. |

## 4. Item-level reconciliation notes (initial pass, not closures)

These are cross-references, **not** verified closures. Every item still needs the CHECK → REPRODUCE cycle before any status change.

- **SEC-001 (exposed credential, P0):** The existing rotation log covers exposures only through 2026-11-21. The credential exposed in the Dec-5 audit conversation is **not** in the log → genuinely open. Rotation must be confirmed by a human at the provider; recorded as OWNER_DECISION_REQUIRED in BLOCKED_TASKS.md. Related: commit `7d75ae6684` already removed a QA transcript embedding live API credentials from the repo, but repo removal is not rotation.
- **BUG-001 (backend deployment behind main):** Staging deploy identity must be read from the VPS against origin/main. PR #359 (gates re-run) is the natural vehicle. Unverified today.
- **BUG-021 / BUG-006 / BUG-022 (invoice integrity):** The repo's DEF-007 (invoice gate bypass via estimate path) is recorded **closed** with evidence; the imported items may overlap it but were reported against production on Dec 5, so they still need a retest against the deployed release before any are marked duplicates.
- **BUG-024/025/026 (role coverage, approval ceilings, password reset):** These are verification programmes, not code defects. They map onto the existing test registry and the scenario register imported here (223 scenarios).
- **NI-001…NI-005 (production side effects):** Owner-controlled production corrections; none attempted this session.

## 5. What W00 still owes before W01 can start

1. Owner decision: install/pin the two external skill repositories, or run delegation with built-in agents only.
2. Owner confirmation: SEC-001 rotation performed at the provider (then log it in `SECRET_ROTATION_LOG.json`).
3. Deployment identity check (BUG-001) against the live VPS — read the deployed SHA, compare to origin/main.
4. Decide where audit work branches from: `main` after PR #377 consolidation, not the dirty otpcode tree.
