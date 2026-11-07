# HANDOVER — T9 (Reviews done in the tree, Campaigns not started)

State on 2026-11-03. **Nothing is committed or pushed**: the permission classifier denied git commit/push, and the orchestrator said to leave changes in the working tree. The claim commit (a line under *Next action* in WAVE-0.md) was therefore never made.

## Reviews — done in the working tree, verified
Changed files:
- `app/src/screens/crm/CustomerReviews.tsx` (rewritten to the board; same data hooks)
- `app/src/components/shell/mobile-chrome.tsx` (`/customer-reviews-ratings` in `OWNS_MOBILE_CHROME`)
- `app/scripts/check-design-coverage.mjs` (`Reviews` → `Customer-Reviews-Ratings`), `app/scripts/build-registry.mjs` (reverse pair, plus feature-map entries now take the board when `isPorted`)
- `app/src/data/ar-overrides-2.ts` (3 keys), `app/src/data/ar-supplement.ts` (dropped now-unused "Customer reviews"), `app/src/data/generated/{master-registry,i18n-coverage}.ts`
- `app/tests/component/customer-reviews.test.tsx` (3 matchers updated to the new markup)
- `app/e2e/quadrants/Reviews.spec.ts` (new)
- `project-control/design-port/{PORTED.json,COVERAGE.json}` (ledger 68 → 67), `project-control/MASTER_REGISTRY.json` (designSource/designMobileSource only), `WAVE-0.md` (Reviews section with gap list)

Verified: `npm run gates` exit 0 (ledger 67); lint:css, lint:a11y clean; `npm run typecheck` clean; `npm test` re-run only for the 2 failing files after fixes (9 pass; full run before fixes was 4 failed / 6002 passed, all four in those files) — full `npm test` re-run: 311 of 312 files passed; the one failure (stale generated i18n-coverage.ts after dropping a supplement key) was fixed with `node scripts/refresh-i18n-coverage.mjs` and its file now passes; `SALIS_BUILD_KIND=demo npm run build` ok, new utilities present in built CSS; `Reviews.spec.ts` 8/8 across four quadrants; `tablet.spec.ts --grep customer-reviews-ratings` 16/16.
Not run: server and contract suites (no server file changed), Postgres not started.

## Campaigns — done in the working tree, verified
Changed/new files: `app/src/screens/crm/campaigns-board.tsx` (new), `app/src/screens/crm/campaigns.tsx` (renders the board when no `channel`), `app/src/components/shell/mobile-chrome.tsx` (`/campaigns`), `app/src/data/ar-overrides-2.ts` (13 keys), `app/src/data/generated/{master-registry,i18n-coverage}.ts`, `app/tests/component/campaigns-board-consent.test.tsx` (new), `app/e2e/quadrants/Campaigns.spec.ts` (new), `project-control/{MASTER_REGISTRY.json,design-port/PORTED.json,COVERAGE.json,WAVE-0.md}`, `docs/gov-access/REGISTER.md` (G-18 cell + a "T9 checked" note covering G-07 and G-18). `project-control/TEST_STATUS.json` churn was reverted.
Verified: gates exit 0 (ledger 66); lint:css, lint:a11y, typecheck clean; full `npm test` 313 files / 6009 tests pass; demo build ok; `check-bundle` OK (entry 294.7 of 300 kB); Campaigns.spec + Reviews.spec 16/16 over four quadrants; tablet sweeps for both routes pass. Not run: server/contract suites (untouched), design-review/sweeps/acceptance agents.

## To land
Commit per screen (Reviews first), `git fetch origin claude/design-implementation-69zk0o && git rebase …` before pushing; keep both sides on conflicts in WAVE-0, PORTED.json, COVERAGE.json, the alias maps, REGISTER.md.
