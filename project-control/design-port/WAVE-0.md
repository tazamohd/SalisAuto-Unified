# Design port — Wave 0 (pre-wave), ledger

The handoff file for the workshop-flow design port. A session picks the work up from here; it
should not need the conversation that produced it.

- **Plan**: `/root/.claude/plans/pla-it-all-first-magical-parnas.md` — read it first, in full.
- **Design canvas**: https://claude.ai/code/artifact/bfa35329-5e3f-4339-a267-fadac4cf0260
- **Branch**: `claude/design-implementation-69zk0o`
- **Already shipped**: PR #232 — the token set and 7 shared components.

## What this effort is

Port 75 designed screens: desktop + mobile compositions, light + dark, Arabic + English,
front + back. 21 work streams, five agent tiers, pilot-then-fan-out. The plan holds the full
breakdown; this file holds only what has happened and what is next.

## Pre-wave: eight items. 2 done, 6 open.

### P1 — Import the artboards — **DONE**

`project/workshop-flow/` now holds **291 `.dc.html` artboards**, `canvas.json` (291 boards, 85
notes) and `ds/salis-auto/tokens.json`. 4.4 MB. Verified: file count matches the board count,
`canvas.json` parses, spot-checked boards are non-empty and well-formed.

Deliberately a **subdirectory**: `project/` already holds flat `Customers.dc.html`,
`Invoices.dc.html`, `Inventory.dc.html` etc. from the old bundle, and the new canvas reuses those
names. Flattening into `project/` would have silently overwritten design sources that
`app/scripts/port-design-data.mjs` and the registry's `designSource` field still read.

### P4 — Close the gate gap — **DONE**

`app/scripts/check-tokens.mjs` read hex and `rgb()` literals only, so a forbidden hue written as a
Tailwind palette class was invisible to it. Added `FORBIDDEN_CLASS`, which matches
`(bg|text|border|ring|outline|divide|decoration|shadow|accent|caret|fill|stroke|placeholder|from|via|to)-`
× `(red|green|yellow|amber|lime|emerald|teal|cyan|purple|violet|fuchsia|pink|rose)` × `-\d{2,3}`
with an optional `/opacity`. Findings land in the existing `forbiddenColours` counter, so
**no `BASELINE.json` edit was needed** — AGENTS.md forbids touching it.

Scoped to families that carry *banned meaning*. Tailwind's own `blue-500` / `slate-400` is off-token
too, but that is drift rather than a brand violation, and `bg-black/50` scrims and `text-white` on a
blue fill are legitimate; folding those in would spike a ratchet held at zero for another reason.
19 cases unit-tested for both false positives and false negatives.

It found **5 live violations** that had been passing CI, all now fixed:

| File | Was | Now | Why |
|---|---|---|---|
| `ui/ExportCenter.tsx:180` | `text-red-600 dark:text-red-400` | `text-salis-orange-ink` | error = orange |
| `ui/ImportCenter.tsx:200` | `bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400` | `border border-orange-tint-border bg-orange-tint text-salis-orange-ink` | error = orange, matches the design's banner |
| `ui/ExportCenter.tsx:173` | `text-emerald-600 dark:text-emerald-400` | `text-salis-blue-ink` | success = blue |
| `ui/ImportCenter.tsx:164` | `text-emerald-500` | `text-salis-blue-ink` | success = blue |

The two `emerald` ones were **not** found by hand-grepping for `green-`; the gate found them. That
is the argument for extending the gate before porting 75 screens rather than after.

Also corrected the stale gate prose the reviewer tier reads:
`.claude/agents/salis-gate-keeper.md` and `.claude/skills/salis-verify/SKILL.md` both claimed
`gates` was "ten gates" including `lint:css`, `lint:a11y` and a non-existent
`check-registry-ratchet`. It is **twelve** links and excludes those three (CI runs `lint:css` and
`lint:a11y` as separate steps). Both files now say to read `app/package.json` rather than trust a
written-down count, including the one in those files.

Verified: `check-tokens` 0 forbidden / 0 drift / 3 inline · `lint:css` clean · `lint:a11y` clean ·
`typecheck` clean.

### P2 — Mobile shell contract — **OPEN**

Extend `app/src/components/shell/MobileShell.tsx` with four parts. The contract is confirmed from
`JobCards.Mobile`, `Receivables.Mobile` and `PartsQuotes.Mobile` — mobile chrome has exactly two
variants:

| | Root screen | Detail screen |
|---|---|---|
| Header | navy, title + primary CTA + search | navy, 44px back link + two-line title (17px/700 over 12px `on-navy-muted`) |
| Below | horizontal-scroll filter pills, `role="tablist"` | optional progress/status strip |
| Body | card list, never a table | scrolling sections |
| Bottom | bottom tab bar, 4 items, 52px targets | sticky action bar — white, top hairline, 52px orange CTA |

→ `MobileTopHeader`, `MobileTabBar`, `MobileSubHeader`, `MobileActionBar`. Follow
`PortalShell.tsx`, which already swaps sidebar for bottom tab bar at the `desktop:` line.

### P3 — Tablet treatment — **OPEN**

Add a `@media (pointer: coarse) and (min-width: 861px)` variant to `app/tailwind.config.js`. Do
**not** move `MOBILE_QUERY` (860px) — it is read by `useIsMobile()`, the `desktop:` screen and
`e2e/tablet.spec.ts`'s shell assertions for all 441 routes, currently ratcheted at zero.
`Inspection.Tablet` is 1180×820 landscape, already above 861, so it is a desktop-width layout whose
tablet-ness is target size (56px back, 64px choice/photo/CTA), not width.

### P5 — Routes + RBAC for the 6 net-new screens — **OPEN**

`DailyClose`, `GoodsReceipt`, `FleetInvoice`, `FleetPortal`, `PartDetail`, `WorkshopSetup` do not
exist at any route. Each needs: component, a line in its `app/src/screens/domains/<domain>.ts`
barrel, **a line in `app/src/routes/index.tsx`** (each barrel's names are listed there a second
time; a barrel entry alone never routes — `AGENTS.md` is wrong about this), a route source in
generated `screens.ts` or a `FLOOR_ROUTES`-style entry, and an RBAC module.

Also publish the backend gap list so no builder fakes a result: Claims → Najm/Taqdeer/Moroor
(G-09/10/11, no port, no adapter); Inbox → no telephony port; CustomerPay → Moyasar built but
unconfigured + G-16 `online-payment.ts` has no provider. All must surface as
`GovAccessNotConfigured` → 503 with bilingual `error.messages.{en,ar}`.

### P6 — Arabic/English interface parity — **OPEN**

`tPair()` gives bilingual pairs in Arabic mode only: in English `translate()` returns the source
unchanged, so `secondary` is omitted and the label collapses to one line. The user explicitly
requires the same interface in both languages.

Do **not** load the Arabic dictionary into English sessions — ~14,500 keys over four lazy chunks,
and it would blow `check-bundle.mjs`'s 760 kB allowance. Ship a small static bilingual map for
**chrome labels only** (~60 strings: 20 nav items, 3 group headings, 6 workshop stages, 4 parts
stages, recurring table headers). `tPair` reads it first, falls back to current behaviour.

### P7 — Dark-mode shared-layer gaps — **OPEN**

1. `color-scheme` is **never declared** in `src/` or `index.html` — only read, in
   `PreferencesProvider.tsx:53` and `test-setup.ts`. Add `light dark` on `:root` and `dark` under
   `.dark` in `app/src/styles/tokens/base.css`, or native controls, scrollbars, autofill and date
   pickers render light-on-dark.
2. Hover direction inverts in the design: `filter:brightness(.96)` light, `1.12` dark. Prefer
   replacing `filter` with a token-driven background change, which `check-tokens` can then see.
3. Seed `salis-theme` in a second Playwright storage state (see the 2×2 matrix below).

### P8 — The primitives the `States` boards specify — **OPEN**

`States.dc.html` and `SystemStates.dc.html` are **not screens**; they specify primitives all 75
screens use. Skipping this means 21 streams each inventing their own error state. Each has an
existing component: `ui/States.tsx` (skeleton `pulse 1.6s`, never a spinner; empty state 64px
`blue-tint` disc; error state 64px `orange-tint` disc with a monospace `ref ERR-…`),
`ui/Form.tsx` + `ui/Input.tsx` (validation summary `role="alert"` on 2px orange linking to each
field, inline field errors, and a *valid* state on 1px blue), `ui/Button.tsx` (loading state,
fixed width), `ui/Toast.tsx` (navy ground, 32px blue check disc, bright-blue Undo, 5s, pauses on
hover), `ui/Alert.tsx` (offline banner), `ui/Modal.tsx` (confirm dialog, destructive on
`orange-ink`), `ui/Toggle.tsx` + `ui/Tabs.tsx` (52×32 toggle, 20px radio, 24px checkbox, 40px tabs
and pills).

`SystemStates`' four pages map onto existing routes — `auth/StatusScreens.tsx`,
`auth/Maintenance.tsx`, `auth/Error404.tsx` — so that stream reskins rather than adds routes.

### Also open, before the pilot

- **The 2×2 sweep matrix.** Three of four light/dark × ar/en quadrants are unswept today:
  `e2e/default-storage-state.json` seeds only `salis-lang: en` and never `salis-theme`, so
  `initialTheme()` falls through to `prefers-color-scheme`, which Playwright defaults to light.
  Grepping `app/e2e/` for `colorScheme`, `'dark'` or `STORAGE_KEYS.theme` returns zero hits. Add
  `light-en` / `dark-en` / `light-ar` / `dark-ar` projects to `app/playwright.config.ts`, with the
  three new quadrants scoped to the 75 ported screens (otherwise `a11y-inventory` goes 882 → 3,528
  and `tablet` 3,497 → ~14,000).
- **The completion gate.** `app/scripts/check-design-coverage.mjs` as a 13th `gates` link: walk
  `project/workshop-flow/canvas.json`, and for each of the 75 assert a registry entry with both
  `designSource` and `designMobileSource`, not `PLACEHOLDER`, an RBAC module, a non-empty
  `dataSource`, all four of loading/empty/error/success, and all four quadrants swept. Starts red
  at 75, ends at 0. This is what makes "finished" a command with an exit code.
- **Three new agent definitions**: `salis-design-review` (read-only, diffs a built screen against
  its artboard), `salis-sweeps` (run-only, the tester tier), `salis-acceptance` (read-only, accept
  or reject with a reason). `salis`, `salis-gate-keeper` and `salis-db-guard` already exist and are
  reused as-is.

## Environment notes worth not rediscovering

- **PostgreSQL 16 is installed**; cluster `16/main` on 5432, status `down`. `pg_ctlcluster 16 main
  start` makes the 294 server specs runnable locally, with RLS in force.
- **Playwright configs point at the wrong Chromium.** All three hardcode `chromium-1194`;
  `chromium-1243` is what is installed. `app/scripts/lib/browser.mjs` resolves
  `/opt/pw-browsers/chromium` correctly, so `smoke` and `audit-arabic` are fine, but any
  `npx playwright test` run needs `PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium`.
- **`npm install` is needed** in `app/`, `server/` and `packages/contract/` — `node_modules` starts
  empty. Installed TypeScript is 6.0.2 against a `^5.7.2` pin, so `npm run typecheck` prints one
  pre-existing `TS5101 baseUrl is deprecated` diagnostic on a clean `main`. Ignore it; it is not
  yours.
- **Pre-existing generated drift**: `npm run registry` rewrites four `project-control`/`docs` files
  with ~161 lines of churn that reproduces on a clean `main` checkout. Keep it out of design-port
  commits; it is a separate cleanup.
- **`git push` and `git commit` may need explicit user permission** in this environment — the auto
  mode classifier has denied both at least once. Ask rather than working around it.

## Next action

P2, P3, P6, P7, P8, the 2×2 matrix, the completion gate and the three agent definitions — all
architect-owned shared-layer work, all independent of each other except that P7(3) and the matrix
are the same change. Then P5, then the Workshop flow pilot (8 screens) through all five tiers,
whose exit artefact is the calibrated stream brief for the remaining 20 streams.
