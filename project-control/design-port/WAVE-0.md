# Design port — Wave 0 (pre-wave), ledger

The handoff file for the workshop-flow design port. A session picks the work up from here; it
should not need the conversation that produced it.

- **Design canvas**: https://claude.ai/code/artifact/bfa35329-5e3f-4339-a267-fadac4cf0260
- **Branch**: `claude/design-implementation-69zk0o`
- **Already shipped**: PR #232 — the token set and 7 shared components.

> **The plan file is gone.** Earlier revisions of this file pointed at
> `/root/.claude/plans/pla-it-all-first-magical-parnas.md` and said to read it first. That path
> lived in a session container that has since been reclaimed, and the file was never committed, so
> it is unrecoverable. Everything the pre-wave needed was in *this* file, which is why it was
> written to stand alone — but the **21-stream breakdown and the five-tier structure went with the
> plan**. They need reconstructing before the fan-out, and the pilot is where the material to do
> that comes from. Do not go looking for the plan; it is not on disk anywhere.

## What this effort is

Port 75 designed screens: desktop + mobile compositions, light + dark, Arabic + English,
front + back. The pilot-then-fan-out shape still holds; the stream list does not survive (above).

**The 75 is now derived, not asserted.** `project/workshop-flow/canvas.json` holds 291 boards,
which collapse to 80 names once `.Dark`, `.Mobile` and `.Tablet` fold together. Five of those are
not screens — `States` and `SystemStates` specify primitives, `Sidebar` and `Stepper` are chrome,
`Main` is the frame — leaving exactly 75. `app/scripts/check-design-coverage.mjs` does this
arithmetic on every run and fails loudly if it stops coming to 75.

## Pre-wave: eight items. All eight done, P5 split. Plus the matrix, the gate and the agents.

### P1 — Import the artboards — **DONE** (earlier session)

`project/workshop-flow/` holds **291 `.dc.html` artboards**, `canvas.json` and
`ds/salis-auto/tokens.json`. 4.4 MB. Deliberately a **subdirectory**: `project/` already holds flat
`Customers.dc.html`, `Invoices.dc.html` etc. from the old bundle under the same names, and
flattening would have overwritten design sources that `app/scripts/port-design-data.mjs` and the
registry's `designSource` field still read. **This matters downstream**: a reviewer or builder
pointed at `project/<Screen>.dc.html` is looking at the *previous* design.

### P4 — Close the gate gap — **DONE** (earlier session)

`check-tokens.mjs` read hex and `rgb()` only, so a forbidden hue written as a Tailwind palette
class was invisible. Added `FORBIDDEN_CLASS`; findings land in the existing `forbiddenColours`
counter, so no `BASELINE.json` edit was needed. Found and fixed 5 live violations that had been
passing CI, two of which hand-grepping for `green-` had missed.

### P7 + the 2×2 sweep matrix — **DONE** — `eef5416`

One change, because the dark-mode gaps are only findable once something runs in dark mode.

`color-scheme` was read in `PreferencesProvider` and `test-setup` and declared nowhere, so it
computed to `normal` and native chrome — scrollbars, autofill, date pickers, select popups — was
painted from the OS preference while the page was painted from `.dark`.

**Deviation from this file's own earlier instruction, deliberately.** It said to put
`color-scheme: light dark` on `:root`. That is wrong: `initialTheme()` resolves a stored preference
to an explicit theme and `.dark` is the single switch that renders it, so `light dark` hands the
choice back to the OS and a forced-light session on a dark machine gets dark native controls inside
a light app. Declared `light` on `:root` and `dark` under `.dark`, keyed to the class.

`DESTRUCTIVE_BUTTON` hovered with `brightness-90` — one multiplier for a token that inverts between
themes, so it darkened correctly in light and, in dark, pulled a light fill toward the page and read
as disabled. Replaced with `--salis-orange-ink-hover`, which deepens in light and lightens in dark.
A background is also something `check-tokens` can see; a filter is not.

**The matrix is why that was invisible.** `default-storage-state.json` seeded `salis-lang` and never
`salis-theme`, so `initialTheme()` fell through to `prefers-color-scheme` — light, under Playwright
— and all ~250 blocks were light-English blocks whatever they were named. Nothing in `e2e/` wrote
`salis-theme` at all. Three of the four quadrants were **never loaded**, not merely under-tested.

Added `light-en` / `dark-en` / `light-ar` / `dark-ar` projects, each seeding both the storage key the
app reads and the matching `colorScheme`. Scoped by `testMatch`, because four full runs would take
`a11y-inventory` from 882 checks to 3,528 and `tablet` from 3,497 to ~14,000. `desktop` and `mobile`
`testIgnore` the same list. `helpers.ts` gained `seedTheme` and `quadrant()` — the inventory sweeps
call `browser.newContext()` themselves and inherit no `storageState`, so they read the quadrant off
the project name and seed their own contexts. `e2e/theme-quadrant.spec.ts` asserts what actually
varies, including that the ink hover moves *away* from the page in whichever theme is rendered
(directional, not a hex, so a palette revision need not come back here).

### P2 — Mobile shell contract — **DONE** — `435357e`

`MobileTopHeader`, `MobileSubHeader`, `MobileTabBar`, `MobileActionBar`, plus a shared
`TwoLineTitle` that reads `tPair`. Read from `JobCards.Mobile` and `JobCardDetail.Mobile` and
cross-checked against `Receivables.Mobile` and `PartsQuotes.Mobile`.

Three things that are not transcription: the tab bar is **white with a top hairline**, not
`PortalShell`'s navy (that is the customer portal's treatment); the back chevron is **swapped by
name** (`ChevronRight` in Arabic) because `tailwind.config.js` defines no `rtl:` variant and a
`rtl:rotate-180` would have silently shipped an arrow pointing the wrong way; and none of the four
is `fixed` or `sticky`, because in the artboards they sit outside the scroll container.

> **OPEN DECISION — the pilot's first call.** The four parts are **not wired into `AppShell`**.
> `AppShell` renders `MobileHeader` unconditionally below 860px (`AppShell.tsx:116`), so a screen
> cannot own its top bar, and the design's root header **has no hamburger** — it reaches navigation
> through the tab bar's fourth item. `e2e/tablet.spec.ts` requires a visible button labelled
> "Open menu" on every `data-shell="app"` route at a mobile width, across 441 routes ratcheted at
> zero. Making the swap therefore means **changing that gate's contract**, which is adjacent to
> raising a ratchet and is not a call to make without a screen in hand. `MobileTabBar` takes
> `onOpenNav`, which renders the design's "More" as exactly such a button — that is the likely
> answer, but it needs deciding, not assuming.

### P8 — The primitives the `States` boards specify — **DONE** — `17de6bc`, `c5b39f6`, `3f34d95`, `c3b1580`

`States.dc.html` has eight sections and `SystemStates.dc.html` four pages; neither is a screen.
Done in four clusters:

**Loading / empty / error** (`17de6bc`). The skeleton pulse was already in the repo and wired to
nothing: `tokens/effects.css` carries `@keyframes salis-skeleton` — the artboard's exact curve — and
no rule referenced it, so every skeleton ran Tailwind's `animate-pulse` at 2s on a cubic-bezier
where the design says 1.6s ease-in-out. The empty and error discs were wrong three ways each: now
one shared `StateDisc` at 64px on the **solid** `--blue-tint` / `--orange-tint` rather than the 10 %
`--tint-*` overlays the error state reached for. `ErrorState` gained the `ref ERR-…` line, optional
and never invented — it renders only with a real reference off the failed response.

**Form validation and button states** (`c5b39f6`). The summary was a 1px 30 %-opacity border on a
6 % wash; it is now 2px `--salis-orange` on solid `--orange-tint` with ink text, and it gained a
**link per rejected field**. `Button` gained `loading`: the artboard's .8s spinner with the width
held by keeping the label in the layout invisible, and `aria-disabled`/`aria-busy` rather than
`disabled`, because a busy button keeps its orange fill and its place in the tab order.

**Toast, offline banner, toggle, tabs** (`3f34d95`). The toast is now the drawn thing — navy ground,
32px blue disc, the bright-blue Undo that was missing, 5s, pausing on hover and focus, bottom-start.
`OfflineBanner` is its own export and `role="status"`, not `role="alert"`, because a flapping
connection must not cut across a screen reader repeatedly. `Toggle` went from 44×24 (under the 44px
minimum in its short dimension) to the drawn 52×32. `Tab` got an explicit `h-10`.

**The confirm dialog** needed nothing: `ConfirmDialog` already had the role, the layout and the
destructive treatment. But `Button`'s own `destructive` *variant* still hovered to the brighter
orange — wrong in both themes and flipping the label white→dark mid-hover. Fixed in `c3b1580`. It
has **no call sites**; `DESTRUCTIVE_BUTTON` is what the app uses.

### P6 — Arabic/English interface parity — **DONE** — `c3b1580`

`src/data/chrome-pairs.ts`, 139 pairs, read by `tPair` before its old behaviour. Every label in
`generated/nav.ts`, the six workshop stages, the CRM pipeline, and the recurring table headers.

**Every value was resolved from the existing Arabic dictionaries by script**, in the same precedence
`translate` uses — not retyped and not written fresh. A chrome label with no Arabic anywhere is
deliberately absent and keeps falling back to one line rather than being handed a guess. All 139
resolved, so nothing is missing.

**Cost, worth knowing before the next eager import.** It has to be eager — English needs the second
reading at first paint or every label pops from one line to two — and it moves the entry chunk
**285.0 → 290.4 kB against a 300 kB budget**. That leaves **9.6 kB of headroom where there were 15**.

### P3 — Tablet treatment — **DONE, after shipping broken** — `c3b1580`, fixed in `92e3c86`

A `tablet:` variant for `(pointer: coarse) and (min-width: 861px)`: `Inspection.Tablet` is 1180×820
landscape, so it is a desktop *layout* whose tablet-ness is target size, not width. Purely additive
— `MOBILE_QUERY` and its `desktop:` complement are untouched.

**It did not work as first shipped, and nothing caught it.** `screens: { tablet: { raw: … } }` is
Tailwind 3 syntax; this is Tailwind 4, where a `screens` value is a width. It compiled to
`max-width: (pointer: coarse) and (min-width: 861px)` — not a length — the build printed
"Unexpected token ParenthesisBlock" as a warning nothing reads, and **no `tablet:` rule was emitted
at all**. `lint:css` only checks logical properties, so every gate stayed green over a variant that
existed in name only.

Now an `@custom-variant` in `src/styles/index.css`, beside the `dark` one, which is where v4 puts a
variant of its own. It must be `(@media …)` and not a bare `(…)`: the parenthesised form also
compiles to nothing, silently. **Verify a variant by building a probe class and reading the output
CSS**, which is how this was confirmed:
`@media(pointer:coarse)and (min-width:861px){.tablet\:h-14{…}}`.

### P5 — Routes + RBAC for the 6 net-new screens — **SPLIT: gap list DONE, screens DEFERRED**

`DailyClose`, `GoodsReceipt`, `FleetInvoice`, `FleetPortal`, `PartDetail`, `WorkshopSetup` still do
not exist at any route.

**The routing half cannot be done in a pre-wave, and this is a finding rather than a shortfall.**
A PRODUCT screen registered with the `PLACEHOLDER` flag counts against `placeholderRoutes`, and
`uxRatchet` holds `screensWithoutRbacModule`, `loadingStateMissingOnDataBacked`,
`errorStateMissingOnDataBacked`, `emptyStateMissingOnDataBacked`, `successStateOwed`, `axeUnswept`,
`tabletUnverified` and `arabicUnverifiedProduct` all at **zero**. So adding a route for a new screen
requires an RBAC module, all four states, and axe/tablet/Arabic sweeps — i.e. a **fully built and
swept screen**. "Scaffold the route now, build the screen later" is not a state this repo permits,
by design. These six are therefore six of the 75 and belong to a wave, not to the shared layer.

Still true and still needed: each needs a component, a line in its `app/src/screens/domains/<domain>.ts`
barrel, **a line in `app/src/routes/index.tsx`** (each barrel's names are listed there a second
time; a barrel entry alone never routes — `AGENTS.md` is wrong about this), a route source, and an
RBAC module.

**The gap list half is DONE** — `24db47c`, published on `docs/gov-access/REGISTER.md` as AGENTS.md
requires, with two genuinely new rows:

- **G-17, inbound telephony.** `CallScreen` is titled "Incoming call"; nothing in the tree can make
  a phone ring. `call_logs` is hand-entered and there is no dialer, routing, call state or
  recording. Buildable as a log entry, not as a screen-pop. `docs/gov-access/telephony.md`.
- **G-18, inbound messaging.** `Inbox` draws two-way threads;
  `server/src/integrations/messaging.ts` is **outbound only** with no webhook path and says so
  itself. A thread of fixture replies would be a fabricated record of what a customer said.
  `docs/gov-access/inbound-messaging.md`.

Already registered, with the design-port consumers now recorded: Claims → **G-09/10/11**
(Najm/Taqdeer/Moroor; no ports written, blocked on GV-01); CustomerPay → **G-16** (port built, no
provider; Moyasar built but unconfigured). All must surface `GovAccessNotConfigured` → **503** with
bilingual `error.messages.{en,ar}`.

### The completion gate — **DONE** — `24db47c`

`app/scripts/check-design-coverage.mjs`, the **13th link in `gates`**. Per screen: a registry entry
whose `designSource` and `designMobileSource` point at a **workshop-flow** board (every screen
already has *a* `designSource`, so "has one" would have read as finished on day one), no
`PLACEHOLDER`, an RBAC module, a non-empty `dataSource`, all four states, and all four quadrants.

Quadrant sweeps are mechanical: a screen counts as swept when **`app/e2e/quadrants/<Screen>.spec.ts`
exists**, and the quadrant projects now run that directory. The gate reads `playwright.config.ts` to
confirm they still do, and reports everything as unswept rather than quietly passing if that wiring
is removed.

It ratchets in **its own ledger**, `project-control/design-port/COVERAGE.json` — not
`BASELINE.json`, which `AGENTS.md` forbids editing. The count may fall and never rise, which is what
lets it sit in `gates` from the start. **Currently 0 of 75 ported, ledger 75.** Both directions were
tested: lowering the ledger makes it exit 1 and name the regressed screen.

Lower it with `npm run check-design-coverage -- --update`. `--verbose` lists every screen's gaps.

### The three agent definitions — **DONE** — `24db47c`

`salis-design-review` (read-only; carries the hex→token table, because a reviewer who reports
`var(--salis-orange)` as a mismatch for `#F97316` generates pure noise, and is told which `project/`
directory is the *old* bundle), `salis-sweeps` (run-only; told the Chromium path the configs get
wrong, and that moving a ratchet to make a sweep pass is the one forbidden act), `salis-acceptance`
(read-only; accepts only against pasted evidence, may not accept conditionally, treats a
hand-edited ratchet as an automatic reject). `salis`, `salis-gate-keeper` and `salis-db-guard` are
reused as-is — `salis-gate-keeper.md` was corrected from "twelve links" to thirteen.

## Found on the way, not fixed — each is its own small task

- **`app/src/screens/admin/Profile.tsx` sets `aria-invalid` on its password field with no
  `aria-describedby`**, so the server's refusal is not programmatically associated with the input. It
  renders its own control instead of using `Field`, which does wire this. Found by a test assertion;
  out of scope for P8.
- **`project-control` generated drift.** `npm run registry` rewrites `MASTER_REGISTRY.json`,
  `STATUS.json`, `TEST_STATUS.json` and `docs/MASTER_SCOPE_REGISTRY.md` with ~161 lines of churn
  that reproduces on a clean checkout. Every commit on this branch reverted it deliberately. It is
  a separate cleanup and it will keep reappearing in `git status` after any `npm run gates`.
- **`Button`'s `destructive` variant has no call sites** while `DESTRUCTIVE_BUTTON` does the work.
  Two mechanisms for one treatment; both now correct, but one should probably go.

## Environment notes worth not rediscovering

- **A fresh session container starts empty.** This session's began with no repo and no
  `~/.claude/`; the repo had to be re-attached and cloned. Anything not committed is gone — which is
  how the plan was lost.
- **A re-attached clone has no remote-tracking ref for this branch, and `git status` lies about it.**
  `git clone --depth 1` leaves a single-branch refspec, `+refs/heads/main:refs/remotes/origin/main`.
  Checking this branch out of `FETCH_HEAD` therefore creates no `refs/remotes/origin/claude/…`, and
  `git push -u` writes the upstream *config* but cannot store the tracking *ref* — so `git status -sb`
  prints a bare branch name with no ahead/behind, `git log @{u}..HEAD` fails outright with
  "not stored as a remote-tracking branch", and anything reading those (a stop hook, a status line)
  reports unpushed commits that are already on the remote. It cost one false alarm here: the hook
  counted the branch's 10 commits ahead of `main` and called them unpushed while `git ls-remote`
  showed the remote branch at exactly local `HEAD`.
  Fix it once per clone, before trusting any push status:
  ```
  git config --add remote.origin.fetch \
    '+refs/heads/claude/design-implementation-69zk0o:refs/remotes/origin/claude/design-implementation-69zk0o'
  git fetch origin claude/design-implementation-69zk0o
  ```
  **Verify a push against `git ls-remote origin <branch>` rather than `git status`** in a clone that
  has not had this done — `ls-remote` asks the remote and is the only answer that means anything.
- **`npm install` is needed** in `app/`, `server/` and `packages/contract/`.
- **Playwright configs point at the wrong Chromium.** All three hardcode `chromium-1194`;
  `/opt/pw-browsers/chromium` is what exists. `smoke` and `audit-arabic` resolve it themselves, but
  any `npx playwright test` run needs `PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium`.
- **`npm run build` refuses without `SALIS_BUILD_KIND`.** Use `SALIS_BUILD_KIND=demo npm run build`
  locally; `check-bundle` needs a build first.
- **PostgreSQL 16** is installed; `pg_ctlcluster 16 main start` makes the 294 server specs runnable.
- **The full `app` suite is 312 files / 6005 tests, ~5½ minutes.** `gates` is ~2 minutes. Budget
  about 8 minutes per verification cycle and batch related edits into one.
- **`check-tokens` reads comments.** A token's hex quoted in a doc comment counts as an inline
  literal against a budget of 3. Name tokens in prose instead; this cost one debugging round.

## Verified state of the branch

From `app/`, at `24db47c`: `gates` exit 0 — thirteen links, `check-tokens` 0 forbidden / 0 drift /
3 inline (baseline untouched), i18n 6688 of 6688, `check-design-coverage` 0 of 75 ported against a
ledger of 75 · `lint:css` clean · `lint:a11y` clean · `typecheck` clean · `check-bundle` OK at
290.4 kB of 300 kB · **312 test files, 6005 tests passed**, 1 expected fail.

No ratchet in `BASELINE.json` was raised, and the file was not edited.

## Wave 1 — the Workshop flow pilot, started

### The pilot set is the canvas's own first section, not a guess

`canvas.json` carries 85 `title1` notes that label vertical sections, and the
boards' `y` places each one. The first section is literally **"سطح المكتب ·
Desktop — Workshop flow"**, and the screen is identified by its `x` column,
consistent across the Desktop, Mobile and both Dark sections. The pilot is
those **8 columns**, in order:

| x | Screen | Boards |
|---|---|---|
| 0 | **Main** (the Dashboard) | `Main{,.Dark}` + `Dashboard.Mobile{,.Dark}` |
| 1520 | **JobCards** | `JobCards{,.Dark,.Mobile,.Mobile.Dark}` |
| 3040 | **JobCardDetail** | same four |
| 4560 | **CheckIn** — stage 1 | same four |
| 6080 | **Inspection** — stage 2 | same four, plus `Inspection.Tablet{,.Dark}` |
| 7600 | **Estimate** — stage 3 | same four |
| 9120 | **QualityCheck** — stage 5 | same four |
| 10640 | **Delivery** — stage 6 | same four |

**Stage 4, Repair, is not in this section.** The rail is six stages
(`WORKSHOP_STAGES`) but the canvas draws five of them here; `RepairGuide` sits
in "Inspections & repair guides" instead. So the pilot covers the flow with a
gap at Repair, which is the canvas's choice and not an omission to fix.

### Done this wave so far

- **The denominator was wrong, and is now 72** — see P-gate below and `e78a1a7`.
- **P2's open decision is settled** — `e78a1a7`. `AppShell` hands a ported route
  the whole mobile column via `src/components/shell/mobile-chrome.tsx`, and the
  tablet gate's contract is **met as written, not changed**: the artboards reach
  navigation through the tab bar's "More", and `MobileTabBar`'s `onOpenNav`
  renders that as the `button[aria-label="Open menu"]` the gate looks for. The
  opt-in set ships empty; each screen adds its route in its own commit.
- **The registry can now say which design a screen was built from** —
  `515f9f8`. `project-control/design-port/PORTED.json`, read by
  `build-registry.mjs`. Deliberately a list and not a filesystem check: P1
  imported all 291 boards at once, so "a board exists" is true everywhere and
  would have marked the port finished on day one.

### Screens

**JobCards — mobile DONE** (`92e3c86`), desktop owed.
`e2e/quadrants/JobCards.spec.ts` is green 16/16 across all four quadrants, and `/job-cards` is in
`OWNS_MOBILE_CHROME`. It is **not** in `PORTED.json` and the coverage gate still owes it, correctly:
`designSource` would then claim the desktop board too, and the desktop half is unported.

Three things the board draws that are deliberately absent, because the data does not exist:
the **plate** and the **total** on each card (`RowOf<'jobs'>` is `{id, cust, veh, svc, st, pr}` —
no plate, no money), and the header's **"· 27 open"** ("open" is not one of the four statuses the
data has, so the figure would encode a definition nobody agreed). The filter-pill counts are real,
derived from the statuses actually present rather than the board's five fixture labels.

### Decisions taken

- **JobCards' bulk-actions bar is descoped** — owner's call, 2026-11-01. The board draws row
  selection, a navy bulk bar and "إسناد فني · Assign technician", and
  `server/src/routes/job-assignment.ts` exposes only `GET /jobs/:id/assignment`,
  `POST …/respond` (the *technician* answers) and `POST …/answer` (the assigner replies).
  **Nothing creates an assignment offer** — no insert of `jobAssignments` anywhere in `server/src/`.
  So the desktop reskin ships without the bulk bar, and an offer-creating endpoint is a separate
  task with the offer/accept workflow's own rules. Select-all and pagination are unaffected.

### Findings that change the work
- **`Inspection` has tablet boards** (`Inspection.Tablet{,.Dark}`) and is the
  only screen in the port that does. That is what P3's `tablet:` variant exists
  for, and it makes Inspection the screen that proves it.
- **A quadrant spec must never query by a label.** Every aria-label in this app
  is a translated string, so `/open menu/i` and `/clear filters/i` passed in
  `light-en` and failed in both `-ar` quadrants on the matrix's first run —
  exactly the class of bug three unswept quadrants were hiding. Locate things
  by role, by structure, or by a stable attribute like `data-shell-nav`.
  `e2e/tablet.spec.ts` can match English labels only because it seeds English.
- **Do not count scrollers to find a stray one.** CSS computes the other axis
  of a non-visible overflow to `auto`, so the deliberately `overflow-x-auto`
  filter rail reads as a vertical scroller. Assert the specific thing — that
  `main` does not scroll.

### The per-screen recipe, now that the rails exist

For each of the 8: reskin both compositions against the four boards · add the
route to `OWNS_MOBILE_CHROME` in the same commit that gives it its mobile chrome
· add `app/e2e/quadrants/<Screen>.spec.ts` · add the screen to `PORTED.json` ·
run `npm run check-design-coverage -- --verbose` and watch its row clear · lower
the ledger with `--update`. `salis-design-review`, `salis-sweeps` and
`salis-acceptance` are the tiers that then sign it off.

## Next action

The pilot's rails are in: the denominator is right, the mobile shell question is settled, and the
registry can record which design a screen was built from. **No screen is reskinned yet** — the
coverage gate reads 0 of 72, honestly.

**JobCards' desktop half** is next, and it is unblocked: the bulk bar is descoped (see Decisions
taken), so it is breadcrumb, the 34px title and subtitle, the status filter rail, the table and
pagination. When it lands, add `JobCards` to `PORTED.json`, extend
`e2e/quadrants/JobCards.spec.ts` with the desktop viewport, and the coverage gate should clear its
row — the first of 72.

Then the remaining 6, in the canvas's order. `Inspection` is worth doing early: it is the only
screen with tablet boards, so it is what proves P3's `tablet:` variant now that the variant actually
compiles.

The exit artefact is still the calibrated stream brief for the remaining streams, and it matters
more than usual: the 21-stream breakdown died with the plan file and has to be rebuilt from what
these 8 teach.
