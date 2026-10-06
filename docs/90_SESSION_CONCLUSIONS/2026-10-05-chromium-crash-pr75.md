---
session: Fix Chromium crash in Arabic audit CI step
session_id: local_0320acf4-8078-4876-8e69-bb9a4320b455
date: 2026-10-05
project: SalisAuto-Unified
status: retro-concluded
---
# Fix Chromium crash in Arabic audit CI step — Conclusion

## Where we were (before)
Arabic audit E2E was crashing with SIGILL (illegal instruction) in the browser process, killing the entire audit pipeline. launchBrowser() used legacy headless mode without proper recovery. Mobile and fidelity audits bypassed launchBrowser() entirely, leaving them exposed to the same crash class.

## What it achieved
- Fixed SIGILL crash by upgrading launchBrowser() to full Chromium new-headless mode
- Added worker recovery logic: context reopens and retries on crash
- Implemented browser-level relaunch for hard failures
- Local validation: 435 routes clean, mobile audit clean, targeted crash test passed
- Merged as PR #75 (commit 37fd2ad0d)

## Where we are (after)
Fix is in place but was never validated by CI (billing block era prevented CI runs at time of merge). Local main had 4 unpushed commits at the time of merge. Mobile-audit.mjs and fidelity-audit.mjs still bypass launchBrowser() and remain vulnerable.

## Value to the project
The crash fix closes the SIGILL failure that was killing critical audit workflows. Recovery logic prevents single-route crashes from failing the entire audit. However, the fix was not CI-proven and sibling audits remain at risk.

## Recommended next steps
- [P1] Re-run the Arabic audit on current main now that billing is fixed — the fix was merged but never CI-validated — value: confirms fix works in actual CI environment, eliminates crash risk for production runs
- [P2] Migrate mobile-audit.mjs and fidelity-audit.mjs to launchBrowser() — same crash class is latent there — value: prevents crashes in those audit paths, ensures consistent recovery behavior across all audits
- [P3] Reconcile any stale local main copies in worktrees — 4 commits were unpushed at merge time — value: ensures all worktrees are on latest, prevents accidental loss of history
