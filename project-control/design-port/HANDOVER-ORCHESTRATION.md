# Design port wave: orchestration record and open items

Branch: claude/design-implementation-69zk0o. Remote tip at time of writing: b0204b0 (ledger 55, 17 screens ported).
Each commit lives only in the named session's container. Push order below avoids conflicts; rebase each onto the current remote tip first and re-run `npm run check-design-coverage -- --update` so the ledger is recomputed, not copied.

| # | Session title | Local commits | Based on | Push? | Notes |
|---|---|---|---|---|---|
| 1 | Design port T2 — Delivery | c6ab749 (claim), 9280da3 (Delivery port), 0e528f1 (handover) | b0204b0 | yes | Closes section 1 at 8 of 8. Verified: gates, typecheck, 267 targeted tests. |
| 2 | Design port T7 — Mini ERP | 81e558f (ProfitLoss → Profit-Analysis), 0ade072 (handover) | 4eb944e | yes, rebase needed | Owner chose Profit-Analysis. Section 13 becomes 3 of 3. Verified: gates, typecheck, 6009/6009, quadrant 24/24, tablet 16/16. |
| 3 | Design port T1 — QualityCheck | 94b410f (text-title fix in estimate-parts.tsx) | 41ad6ee | yes, rebase needed | Canonical fix. Verified: built CSS, gates, typecheck, vitest, Estimate quadrant 28/28. |
| 4 | T10 continuation — SettingsZatca and SettingsHome | 28a3ee9 (HANDOVER-DEPLOY.md) | 86b6efc | yes, rebase needed | Document only. |
| 5 | Design port T9 — Reviews & campaigns | sweep follow-up: campaigns-board.tsx blocked Send styling, consent test, WAVE-0 notes (verified; commit pending in session) | a9cad9c | yes once committed | axe nodes are the pre-existing DemoBadge, not T9; Arabic audit counts the sidebar bilingual pairs, 0 untranslated keys. |
| – | Design port T8 — People & HR | 0b5c22d (second PayrollPrep port) | 7814d94 | NO | Duplicate of aaa98e8 already on the branch. Patch saved in that session. Carries a four-row frozen totals block the landed version lacks; cherry-pick by hand only if wanted. |
| – | Design port follow-up — text-title | a1676ad | b0204b0 | NO | Superseded by T1's 94b410f. Patch saved in that session. |

Expected ledger after pushes 1 to 3: 52 of 72 owed, 20 screens ported.

Open items not in any commit:
- PR #232 conflicts with main in 8 files (6 generated, REGISTER.md, JobCardDetail.tsx). Needs a merge of main and an owner decision on JobCardDetail.tsx.
- Reception-Queue and EstimateApproval are routed but absent from MASTER_REGISTRY.json (T5 finding); the coverage gate cannot see them.
- The two axe contrast failures at 1280px on every route are the shell DemoBadge (ebfd1fd), pre-existing.
- 12 server tests fail 21:00–24:00 UTC (UTC dates in tests vs Riyadh day in routes). Unfixed.
- Arabic audit: the 110 "English strings" on every ported route are the sidebar's deliberate Arabic-over-English pairs (shell/Sidebar.tsx, tPair); 0 untranslated keys. Audit tooling counts the English line; a tooling question, not a translation gap.
- Owner decisions still open: T5's four identities, T6 scope option (recommended: own wave), T4 gate placement, T3's OperationalDashboard deletion and Dashboard-Main retirement, per-screen gap questions in WAVE-0.md.

## Session state after the close-out round (2026-11-05 02:20 UTC)

Archived (nothing unpushed, or work denied as duplicate): T3, T4, T5, T6, T8 (duplicate PayrollPrep 0b5c22d dropped), T8b, T10 original, text-title follow-up (a1676ad dropped).
Kept alive because they hold the only copy of unpushed commits: T2 (c6ab749, 9280da3, 0e528f1), T7 (81e558f, 0ade072), T1 (94b410f), T10 continuation (28a3ee9), T9 (follow-up commit pending).
GitHub credential service has returned 503 to every container in this environment since 2026-11-04 17:39 UTC. No session can fetch or push until that clears; the owner pushes from these sessions, or by applying `git format-patch` output from each, once it does.

## Final (2026-11-07 04:17 UTC): everything landed, all wave sessions archived

Branch tip 0bc1a0d. Ledger 53 of 72; 19 screens ported (JobCards, JobCardDetail, CheckIn, Inspection, Estimate, SettingsTemplates, Main, QualityCheck, SettingsZatca, SettingsHome, LeaveRequests, Staff, BankRecon, Expenses, Reviews, Campaigns, PayrollPrep, Delivery, ProfitLoss).
Landed after GitHub recovered: Delivery 9280da3 + 0e528f1; T9 sweep follow-up f82f9bc; estimate-parts text-title fix 9d977df; deploy handover a9bf216; ProfitLoss 213392e + 0bc1a0d. Also cf16aac (tracker, owner's).
Dropped as duplicates with their archived sessions: 0b5c22d (second PayrollPrep), a1676ad (second text-title fix).
Sections complete: 1 (8/8), 9 (3/3 of the 4; SettingsRoles awaits T5 answer), 13 (3/3), 14 (3/3), 17 (2/2).
Open items unchanged: PR #232 conflicts with main (8 files incl. JobCardDetail.tsx); Reception-Queue and EstimateApproval absent from the registry; Riyadh-midnight server tests; owner decisions (T5 identities, T6 scope, T4 gate, T3 deletions, WAVE-0 gaps); deploy blocked on a live Railway domain and Vercel variables.

## Post-merge verification of main 719c33c (2026-11-07 19:48 UTC): all green
app: gates 0 (19/72 ported, 53 owed); typecheck 0; vitest 319 files / 6042 tests; demo build 0; bundle 293.4 kB of 300 (80.0 gz), 191 lazy chunks OK.
contract: typecheck 0; 41/41. server: typecheck 0; 297 files, 4887 passed, 1 skipped, 0 failed (run 19:08–19:48 UTC, outside the Riyadh-midnight window).
Playwright: 19 quadrant specs × 4 projects 452/452; tablet gate on the 22 routes of the 19 ported screens 176/176.
Not run: smoke, golden --ratchet against a live preview, axe sweep, live-API lane, lockfile check. GitHub Actions itself is not executing jobs (owner to check Actions/billing).
Registry gap: hand-written builder patch saved at scratchpad/registry-routed-screens.patch; 7 routed-only screens exposed; owner to choose option 1/2/3 before it lands.

## Riyadh-midnight server tests: already fixed on main (checked 2026-11-07 20:06 UTC)
The three affected test files derive dates through calendarDay(DEFAULT_ORG_TIMEZONE) from src/routes/maintenance-schedules.ts, introduced by 482e641 (#227). The wave's branch predated that commit until main was merged in at d0db4ee. Proof: 45/45 at the real clock and 45/45 under libfaketime 22:30 UTC; full suite 4887 passed, 1 skipped. No change made. Open item closed.
