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

## Not started
- **SettingsZatca → ZATCA-Settings** (`app/src/screens/compliance/ZATCASettings.tsx`). Orchestrator
  direction: read-only reskin presenting `GET /zatca/status` and `GET /zatca/submissions`; add the
  smallest client (contract entity first, per AGENTS.md); omit "Renew now" and "Send sandbox test";
  every label inside `check-verified-claims.mjs` and VERIFIED_CLAIMS.md §5; fix the stale header
  comment. Aliases `SettingsZatca ↔ ZATCA-Settings` in both maps.
- **SettingsHome → Settings** (`app/src/screens/admin/Settings.tsx`). Orchestrator direction:
  reskin what the form can honestly show as hub cards; omit integrations, subscription, audit log
  unless an existing collection serves them (`integration-center`, `subscriptionApi`,
  `/audit-log` do exist — see WAVE-0), recording each. Aliases `SettingsHome ↔ Settings`.
- Not run anywhere yet: Postgres / server suite (no server code changed so far).
