# Current repo truth - MVP P0 lane

Date: 2026-10-06
Workspace: `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`
Branch context: `feat/rbac-matrix` per previous local status. Git commands have been unreliable in this lane, so this report is bound to file evidence and command logs, not a remote freshness claim.

## Executive state

The repository is not release-certifiable.

Current release gates in `project-control/RELEASE_GATES.json`:

- PASS: 6
- FAIL: 2
- UNCHECKABLE: 6
- `certifiable`: false

Hard failures:

- `RB-09` FAIL: npm audit reports production critical advisories in `app/@capacitor/android` and `app/@capacitor/ios`, plus dev criticals in the Vitest chain.
- `RB-11` FAIL: `server/drizzle/0071_device_tokens_push.sql` contains two `ON DELETE cascade` FKs from user-owned push tables to `users.id`.

Uncheckable gates:

- `RB-04`, `RB-05`, `RB-06`, `RB-07`, `RB-08`, `RB-14` are uncheckable in the checked-in gate artifact because the gate run did not execute the server suite with usable env.
- A direct server test attempt against Docker Postgres did start but timed out at 600s after showing failures in `deploy-migrate.test.ts` and `backup-restore-drill.test.ts`; see `project-control/mvp/server-test-run.log`.

## Source truth

Regenerated control artifacts currently show:

- `MASTER_REGISTRY.json`: 435 capabilities, 435 rendered, 0 placeholders, 0 mock-only, 0 no-backend, 306 data-backed, 25 production-ready.
- `STATUS.json`: 435/435 content asserted, 435/435 tablet verified, 435/435 Arabic verified, 0 RTL hazards.
- `BLOCKERS.json`: open 0.
- `DEFECTS.json`: no open P0/P1 defects observed in the release-gate evidence.
- `MVP_CAPABILITY_MATRIX_COUNTS.json`: DONE 157, NEEDS OWNERSHIP FIX 214, MVP GAP 5, POST-MVP 28, EXTERNAL DEPENDENCY 7, FUTURE 24.

## Validation truth

Green in this lane:

- App typecheck: PASS.
- App Vitest: PASS, 257 files / 5462 tests / 0 failed.
- Server typecheck: PASS.
- Server migration check: PASS, 84 migrations, journal and files in step, tip snapshot `0083_snapshot.json` present.
- App gates: `check-no-fake`, `check-tokens`, `check-i18n`, `check-a11y`, `check-headers`, `check-ux`, `check-icons`, `check-native`, `check-store`, `check-bundle`: PASS.
- App build: PASS, service worker written.

Red or blocked in this lane:

- `check-sw`: FAIL after build; `dist/sw.js` uses CRLF and `check-sw.mjs` fails to read the `PRECACHE` list.
- Docs check: timed out in the active work-state report; earlier deterministic run passed, so treat as environment-sensitive until re-run cleanly.
- Server full suite: timed out at 600s with restore/deploy failures visible.
- Release gates: 6 PASS / 2 FAIL / 6 UNCHECKABLE.

## Dirty-worktree safety note

There is concurrent/parallel work in this tree. Do not commit blindly. The lane evidence records `server/d.key` as an untracked 0-byte key-shaped file requiring explicit disposition before release or commit.
