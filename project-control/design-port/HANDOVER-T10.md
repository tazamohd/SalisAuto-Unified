# HANDOVER — T10, section 9 Settings & admin

Written 2026-11-03 by the T10 session when its context budget ran out. Read `BRIEFS-next-10.md`
§0 and T10, then *Section 9 — T10 reading* at the end of `WAVE-0.md` (the gap lists for all
three screens). Commit and push from this session were refused by the permission layer; the
owner approves them separately.

## Pushed already — `37246d6`
- `WAVE-0.md`: T10 claim line; *Section 9 — T10 reading* gap list.
- `PLAN.md`: §4 item 5 corrected (section 18 is 2×A by reskin, 2× blocked by data, G-17/G-18;
  section 9 replaces it); §3 table row 18.
- `docs/gov-access/REGISTER.md`: G-06 consumers extended with T10's read-only boundary.

## Done — SettingsTemplates → Templates (the screen commit after `37246d6`)
Both compositions reskinned in `app/src/screens/admin/Templates.tsx`. The commit also covers
`/templates` in `OWNS_MOBILE_CHROME`, the alias pair in both maps, six Arabic strings,
`e2e/quadrants/SettingsTemplates.spec.ts`, `tests/component/templates.test.tsx` updated to the
list + pane layout, `PORTED.json`, and the ledger at 66.
Verified: `npm run gates` OK; `lint:css` and `lint:a11y` clean; `typecheck` clean. `npm test`: the
first run had 1 failure (`templates.test.tsx`, the old single-name/joined-placeholders
assertion), which was rewritten for the new layout and rerun on its own: 4/4. The full suite was
**not** rerun after that edit. Quadrant spec 20/20 across the four projects; tablet gate
`--grep "/templates\b"` 16/16.

## Done locally, NOT pushed — SettingsZatca → ZATCA-Settings (`9375b75`)
Second T10 session, 2026-11-03. Committed on top of `c3e2439` (QualityCheck). `git push` was
refused by the permission layer and was not retried another way, so **`9375b75` exists only in
that session's container**. The owner pushes it, or a fresh session redoes it from this note.
Contents: contract `packages/contract/src/entities/zatca-admin.ts` (+ index line, + test); client
`app/src/data/repository/apis-zatca.ts` (two GETs, not re-exported); `ZATCASettings.tsx` reskinned
read-only, both compositions, header comment rewritten; `/zatca-settings` in `OWNS_MOBILE_CHROME`;
alias pair in both maps; `build-registry.mjs` feature-map branch now takes `flowBoard` when
ported (without it a feature-map screen can never leave the ledger); 39 Arabic strings; 9 orphaned
overrides of the old copy removed (ar-coverage ratchet); `tests/compliance-tax-screens.test.tsx`
updated; `e2e/quadrants/SettingsZatca.spec.ts`; G-06 row and WAVE-0 gap list; PORTED.json last;
ledger 64 → 63. No server code changed, so Postgres was not started and the server suite not run.
Verified on the final rebased tree: `gates`, `lint:css`, `lint:a11y`, `typecheck` all 0; `npm test`
6008/6008; contract typecheck 0 and 40/40; server typecheck 0; `check-verified-claims` 0
violations. Quadrant spec 20/20 and tablet `--grep "/zatca-settings\b"` 16/16 were run on the
tree before the two rebases (screen unchanged by them).

## Done locally, NOT pushed — SettingsHome → Settings (`349afd1`)
Same session, on the orchestrator's instruction to continue while the push waits for the owner.
Hub over the unchanged form: cards and aside in `app/src/screens/admin/settings-hub.tsx`;
`Settings.tsx` frames the form with breadcrumb, header and hub on desktop, and a sub-header plus
one scroller on the phone; the plan line moved from the profile card to the aside. `/settings` is
in `OWNS_MOBILE_CHROME`, the alias pair is in both maps, plus 14 Arabic strings,
`tests/component/settings.test.tsx` (one assertion adjusted, one hub test added) and
`e2e/quadrants/SettingsHome.spec.ts`. Also the WAVE-0 gap list, the G-06 consumer note,
PORTED.json last, and the ledger at 62. The generated read count (`STATUS.json`,
`MASTER_SCOPE_REGISTRY.md`) moved 224 → 225.
Verified: `gates`, `lint:css`, `lint:a11y` and `typecheck` all 0; `npm test` 6009/6009;
`check-verified-claims` 0 violations; contract typecheck 0 and 40/40; quadrant spec 16/16 across
the four projects; tablet `--grep "/settings\b"` 16/16. No server code changed, so the server suite was not run.

**To publish:** push `9375b75`, `4d36232`, `349afd1` and this note's commit, in that order (one
`git push`), then compare `git ls-remote` with `git rev-parse HEAD`.

## Not started
- Not run anywhere yet: Postgres / server suite (no server code changed so far).
