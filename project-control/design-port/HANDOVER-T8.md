# Handover — T8, People & HR

State at hand-off (2026-11-03). Two commits are **local only**: the push was denied by the
auto-mode classifier twice (the same push succeeded earlier for the claim commit). They are
rebased onto `origin/claude/design-implementation-69zk0o` as of the last fetch; the next session with
push rights should `git fetch`, `git rebase`, resolve shared files by keeping both sides, then push.

## Done (green locally)
- **LeaveRequests** (`/leave-requests`) — both compositions, spec 24/24 over four quadrants, tablet gate
  green, `tests/hr-leave-requests.test.tsx` adapted (decision now on the card).
- **Staff** — maps to **`Staff-Directory`** (`/staff-directory`, also `/hr-management`), not
  `Staff-Scheduling` (that one is `ShiftRoster`'s, settled by T5). Spec 24/24, tablet gate green for
  all three routes, `tests/hr-staff-directory.test.tsx` adapted (list no longer draws salary).
- Verified: `npm run gates` exit 0, `lint:css`, `lint:a11y`, `typecheck` clean; full `npm test` 6004/6006
  before two orphaned dictionary keys were removed, then the two failing files re-run green (9/9).
  Not re-run in full after that fix.

## Not started — PayrollPrep (`/payroll-management`, `Payroll-Management`)
Not blocked by G-04: the board's labour-system parts (WPS file export, GOSI-share footnote) are separable
and are simply omitted. It is **not a reskin**, though. The board is one run's prep page (lines table,
totals, "Approve payroll") and the existing `PayrollManagement.tsx` is wider: runs list, create run,
add line, post, `CommissionRulesCard`. Porting must keep all of that reachable. Also omitted for lack of
data: the overtime column, the "timesheet not yet approved" blocker, the Hijri period and payout date.
Suggested shape: keep the runs list, open a run into the board's inline table + totals panel (not a
modal), keep commissions below. Needs a decision on that layout before coding.

## Open owner decisions (also in WAVE-0, *Screens — People & HR*)
1. The weekly timesheets panel with "Approve all" needs a dated server aggregate and a bulk approve.
2. Saudization / GOSI / Qiwa: read from a labour system (build G-04) or entered by hand (needs a
   nationality column and a counsel question)?
3. PayrollPrep layout as above, and whether a WPS export is in scope before the port exists.

## Changed files per screen (committed locally; push awaits the owner)
### feat(ui): port LeaveRequests to the workshop-flow boards, both compositions
- app/e2e/quadrants/LeaveRequests.spec.ts
- app/scripts/build-registry.mjs
- app/scripts/check-design-coverage.mjs
- app/src/components/shell/mobile-chrome.tsx
- app/src/data/ar-supplement.ts
- app/src/data/generated/i18n-coverage.ts
- app/src/data/generated/master-registry.ts
- app/src/screens/hr/LeaveRequests.tsx
- app/src/screens/hr/leave-detail.tsx
- app/tests/hr-leave-requests.test.tsx
- project-control/MASTER_REGISTRY.json
- project-control/design-port/COVERAGE.json
- project-control/design-port/PORTED.json
- project-control/design-port/WAVE-0.md
### feat(ui): port Staff to the workshop-flow boards, both compositions
- app/e2e/quadrants/Staff.spec.ts
- app/scripts/build-registry.mjs
- app/scripts/check-design-coverage.mjs
- app/src/components/shell/mobile-chrome.tsx
- app/src/data/ar-supplement.ts
- app/src/data/generated/i18n-coverage.ts
- app/src/data/generated/master-registry.ts
- app/src/screens/hr/StaffDirectory.tsx
- app/src/screens/hr/staff-modals.tsx
- app/tests/hr-staff-directory.test.tsx
- docs/gov-access/REGISTER.md
- project-control/MASTER_REGISTRY.json
- project-control/design-port/COVERAGE.json
- project-control/design-port/PORTED.json
- project-control/design-port/WAVE-0.md

Staff correction confirmed: T5 (1dd989c, PLAN.md §2) reached the same reading independently — Staff → Staff-Directory; ShiftRoster owns Staff-Scheduling.
