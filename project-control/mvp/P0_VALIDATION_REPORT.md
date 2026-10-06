# P0 validation report

Date: 2026-10-06

## Passed

- App typecheck: PASS.
- App Vitest: PASS, 257 files, 5462 tests, 0 failed.
- App build: PASS.
- App gates: no-fake, tokens, i18n, a11y, headers, UX, icons, native, store, bundle all PASS.
- Server typecheck: PASS.
- Server migration check: PASS, 84 migrations, journal and files in step, tip snapshot `0083_snapshot.json` present.
- MVP capability matrix generation: PASS.
- `RB-01`: PASS.
- `RB-02`: PASS.
- `RB-10`: PASS, working-tree secret prefix scan found 0 findings.
- `RB-12`: PASS from backup restore drill record.

## Failed

- `RB-09`: FAIL from npm audit critical advisories.
- `RB-11`: FAIL from two `ON DELETE cascade` FKs in `0071_device_tokens_push.sql`.
- `check-sw`: FAIL because `dist/sw.js` contains a `PRECACHE` list with CRLF line endings that the checker does not parse.

## Uncheckable / incomplete

- Full server suite did not complete within the 600s lane timeout. It did start and showed restore/deploy failures before timeout.
- `RB-04`, `RB-05`, `RB-06`, `RB-07`, `RB-08`, `RB-14` remain uncheckable in the gate artifact.
- Docs check timed out in the active lane state; re-run before certification.
- Playwright golden path evidence conflicts between checked-in green artifacts and fresh MVP gap evidence.

## Certification call

No release readiness claim is allowed from this state. The correct status is:

`NOT CERTIFIABLE - 2 release gates FAIL, 6 release gates UNCHECKABLE, and golden-path truth requires reconciliation.`
