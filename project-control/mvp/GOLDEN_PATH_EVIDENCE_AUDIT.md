# Golden path evidence audit

Date: 2026-10-06

## Current contradiction

Checked-in release evidence still reports:

- 23 golden paths
- 23 passing
- 0 failing
- 0 unwritten

MVP gap evidence records a fresh measured run after fixing the Windows Playwright spawn issue:

- 306 Playwright tests
- 301 passed
- 19 of 23 golden paths passing
- 4 desktop golden-path failures
- Mobile passed all 23

## Recorded failures from `MVP_GAPS.json`

1. Customer portal
   - Spec: `e2e/customer-portal.spec.ts:123`
   - Failure: expected content to include `Book Appointment`
   - MVP relevance: critical customer booking channel.

2. Inventory consumption
   - Spec: `e2e/inventory-consumption.spec.ts:32`
   - Failure: expected content to include `Work Summary`

3. Insurance claim
   - Spec: `e2e/insurance-claim.spec.ts:46`
   - Failure: timeout
   - MVP relevance: outside approved MVP unless insurance is pulled into current scope.

4. Inventory receiving
   - Spec: `e2e/inventory-receiving.spec.ts`
   - Failure: resource exhaustion / browser context crash
   - MVP relevance: must be re-run serially before classifying as product defect.

## Required next evidence

- Re-run golden paths in a quiet environment.
- Re-run resource-sensitive specs with `--workers=1`.
- Regenerate `GOLDEN_PATHS.json`, `STATUS.json`, and release docs from the same run.
- Do not claim 23/23 until checked-in artifacts and current command output agree.
