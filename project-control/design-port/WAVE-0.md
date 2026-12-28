# Design port — Wave 0 (pre-wave), ledger

The handoff file for the workshop-flow design port. A session picks the work up from here; it
should not need the conversation that produced it.

- **Design canvas**: https://claude.ai/code/artifact/bfa35329-5e3f-4339-a267-fadac4cf0260
- **Branch**: `claude/design-implementation-69zk0o`
- **Already shipped**: PR #232 — the token set and 7 shared components.
- **The plan for what is left**: **`PLAN.md`**, beside this file. This file is the ledger — what
  happened. That one is the plan — what remains, how the 69 break down, in what order, and what
  will bite. Read this first for context, then that one before picking up work.

> **The original plan file is gone, and the replacement is committed.** Earlier revisions of this
> file pointed at `/root/.claude/plans/pla-it-all-first-magical-parnas.md`. That path lived in a
> session container that has since been reclaimed and the file was never committed, so it is
> unrecoverable — do not go looking for it.
>
> **Its two lost pieces have since been recovered rather than reconstructed**, in `PLAN.md`: the
> **21-stream breakdown** turns out to be derivable, because the canvas's own 85 `title1` notes
> collapse to **20 sections covering all 72 screens**; and the **five-tier structure** is superseded
> by the four readiness classes that the first three ported screens exposed. Nothing is still owed
> to the lost file.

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
Both of these were lost in the later re-palette and nothing noticed, because no CI job ran the spec.
Restored 2026-12-25: in dark the button is the bright orange fill with on-orange text (MASTER §2), and
`theme-quadrant.spec.ts` now runs in CI.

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
- **`DemoBadge` fails colour contrast on every route of every demo build**, serious impact, found by
  the axe inventory while sweeping Inspection. `e2e/a11y-inventory.spec.ts` reports it on
  `/workshop-inspection` (as `.py-1`) and on `/job-cards` (as `.bg-tint-orange`) — axe names the same
  element by whichever selector is unique on that page — and it is on all 441, because every shell
  mounts the badge once.

  **Not the failure its own comment anticipated,** which is why it survived. That comment reasons
  about `text-salis-orange-ink on bg-tint-orange`, the brand pairing `e2e/a11y.spec.ts` already
  documents as failing, and picks `text-heading` to avoid it. The actual failure is the *placement*:
  `bg-tint-orange` is `rgba(249,115,22,.1)` — translucent — and the badge mounts inside the **navy**
  sidebar and top bar, so the composited background is navy and `text-heading` (`#0B1F3B`) is navy
  on navy. Measured on `/workshop-inspection`: colour `rgb(11,31,59)`, background
  `rgba(249,115,22,0.1)`, parent background `rgb(11,31,59)`.

  So swapping the text token does not fix it — the background is the problem, and it changes with
  wherever the badge is mounted. The fix is to give the badge an **opaque** fill of its own so its
  contrast is placement-independent, which is a shell change affecting every route and owes its own
  four-quadrant sweep. Deliberately not done while porting a screen. **Pre-existing: it is not a
  regression from any ported screen, and `/job-cards` — ported and accepted earlier — fails it
  identically.** Note that `a11y-inventory.spec.ts` is not one of the 13 links in `npm run gates`,
  which is how a serious-impact violation on 441 routes stayed quiet.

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

## Verified state of the branch at the end of the pre-wave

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
- **The first screen is ported and the gate has moved** — `JobCards`, both
  compositions, `39cf86d` / `48d8054` / `648edb8`. The ledger is 71 and
  `PORTED.json` is no longer empty, so the recipe below is proven rather than
  proposed.
- **The second screen is ported** — `JobCardDetail`, both compositions.
- **The third screen is ported, and the gate was fixed to see it** — `CheckIn`.
- **The fourth screen is ported, and P3's `tablet:` variant is now proved** —
  `Inspection`, all three compositions. It is the only screen in the port with
  tablet boards, so it is the one that could prove the variant; it is measured
  in the built CSS *and* on a rendered box.
- **The fifth screen is ported** — `Estimate`, both compositions. The money
  screen, and the one that needed the least new machinery: every seam it wanted
  already existed. **Five of 72 done, 3 of the pilot's 8 to go** —
  `QualityCheck` (T1, claimed), `Delivery` (T2, free) and `Main` (T3, claimed).

### Screens

**JobCards — DONE, both compositions.** Mobile `92e3c86`, desktop `39cf86d`, sweep `48d8054`,
ledger `648edb8`. `e2e/quadrants/JobCards.spec.ts` is green **32/32** across all four quadrants
(was 16/16), `/job-cards` is in `OWNS_MOBILE_CHROME`, and JobCards is in `PORTED.json` — **the
first of 72 to clear the coverage gate**, which now reads 1 of 72 against a ledger of 71.

Three things the mobile board draws that are deliberately absent, because the data does not exist:
the **plate** and the **total** on each card (`RowOf<'jobs'>` is `{id, cust, veh, svc, st, pr}` —
no plate, no money), and the header's **"· 27 open"** ("open" is not one of the four statuses the
data has, so the figure would encode a definition nobody agreed). The filter-pill counts are real,
derived from the statuses actually present rather than the board's five fixture labels.

#### The desktop board has seven columns, not ten — and five things are owed

The handover rounded this and the rounding mattered. `JobCards.dc.html`'s `colDefs` is **seven**
columns, and three of the fields that read as missing columns are **sub-lines inside cells**: the
date under the job number, the phone under the customer, the plate under the vehicle. So the
unbacked set is two whole columns and two sub-lines, not four columns.

Re-verified by typecheck, not by reading. A probe asking for six keys returned one error each:
`RowOf<'jobs'>` is exactly `"id" | "cust" | "veh" | "svc" | "st" | "pr" | keyof EntityMeta`, so
`stage`, `assignedTechId`, `plate`, `phone`, `total` and `promisedAt` are **all** absent.

| Board field | Where it sits | Shipped? |
|---|---|---|
| job id | column | **yes** — mono, LTR |
| date | sub-line under the id | **yes**, as `_createdAt` labelled "Opened" — see below |
| customer | column | **yes** |
| phone | sub-line under the customer | **no** — belongs to the customer |
| vehicle | column | **yes** |
| plate | chip under the vehicle | **no** — belongs to the vehicle |
| service | column | **yes** — `ServiceBadge`, deliberately not the board's plain text |
| status | column | **yes** — `StatusBadge` |
| technician | column | **no** — not on the row, and an id would need a name lookup |
| total | column | **no** — belongs to an estimate or invoice |

**Two deliberate deviations from the board, both confirmed by the owner — do not "fix" either.**
A design reviewer diffing the screen against `JobCards.dc.html` will find both, so they are
recorded here rather than rediscovered each time:

- **Service renders as a `ServiceBadge`; the board renders it as plain text** (`<td>{{ j.svc }}</td>`,
  no chip style — only `st` is chipped there). The handover's own column table specified
  `ServiceBadge`, the mobile half and the pre-port desktop both used it, and dropping it would have
  been a visual regression for no gain. Owner confirmed 2026-11-02: keep it.
- **Priority is a column; the board has none** — see below.

**Owner's decision, 2026-11-02: ship what has data, record the rest as owed.** Nothing was
invented. Five items are owed, and the fifth was found on the way:

1. **technician column** — needs `assignedTechId` on the app's `jobs` row *and* a technician-name
   lookup. The contract already has the id (below).
2. ~~**total column** — needs an estimate or invoice join.~~ **Built, FIX-009 (2026-12-19)**:
   `GET /job-totals` serves each job's live invoices net of credit, else its latest approved
   estimate, to roles that may read those documents; the list draws it as a Total column.
3. ~~**phone sub-line** — needs a customer join.~~ **Built, BOARD-006 (2026-12-23)**: read from the
   customer register for the page on screen, behind that register's own permission.
4. ~~**plate sub-line** — needs a vehicle join.~~ **Built, BOARD-006 (2026-12-23)**: `plate` on the job row.
5. **the Export button** — the board draws it and `GET /jobs/export` **already exists** on the
   server (`routes/collections.ts`, generic per collection, gated on `jobcards:x`, audited). What
   is missing is on the app side: `Collection` in `app/src/data/repository/types.ts` has no
   `export` method, so there is nothing to call. Shipping the button would have been a control that
   does nothing — which is what `screens/finance/Invoices.tsx` does today
   (`onExport={async () => { /* server-side export */ }}`), and that pattern was deliberately not
   copied.

**The widening task is smaller than it looks for two of those, and bigger for the rest.** The
contract's `jobCardRow` is *already* much wider than the app's type admits — it carries `stage`,
`assignedTechId`, `vehicleBrand/Series/Model/Year`, `odometerKm`, `expectedMinutes`, `etaAt` and
more. The app's `jobs` collection is typed off the **fixture** shape
(`WithMeta<(typeof T.JOBS)[number]>` in `repository/collections.ts`), not off the contract, so
`stage` and `assignedTechId` are a *typing* gap on the client, not missing server work. Plate,
phone and total are genuinely absent even from the contract and need the joins. A job list joining
vehicle, customer and invoice is a **read model**, not a wider table — that design question is
still open and still belongs to its own task.

**The date is `_createdAt` and the screen says so.** Owner's call, and the board's own fixtures
settle the semantics: they run *backwards* against progress — `Ready` on 23 Oct, `Checked in` on
24 Oct — which is a check-in date, not a delivery promise. It renders as "Opened ⟨date⟩" through
`formatDate`, so neither reading is left to the reader. Two things to know: `EntityMeta` makes
`_createdAt` **optional**, and the mock repository stamps meta on **create only** (`applyMeta` has
two call sites, both creates) — so the five seeded demo rows carry none and the line is correctly
absent in a demo build. Against the server it is real, because the contract's `jobCardRow` is
`appRow(…)`, which merges `entityMeta`.

**Priority is shipped and is not on the board.** The board spent that slot on technician and
total. `pr` is real data the screen already showed, so matching the board exactly would have
dropped a working column to gain two that cannot be filled. Six columns ship, not five.

#### What the shell already owned, so the screen did not draw it

Only the **breadcrumb** was added. `AppShell` renders `Topbar` above every desktop route and it
already carries the 44px notifications button the board draws; page padding, the max width and the
backdrop are the shell's too. Drawing the board's header strip would have put a second header
inside a padded one. The breadcrumb had no equivalent anywhere in the app — it is the first one.

**Pagination needed no new component.** `DataTable` already takes a `pagination` prop and
`Pagination` renders a real "from–to of total" with translated controls, so the board's footer was
slicing, not building. The board's "of 27" is a fixture; the total is `filtered.length`. Narrowing
resets to page 1 **and** the page is clamped, because `filtered` can shrink without anyone
narrowing it.

**`DataTable` gained a `toolbar` slot** — the board puts search and the filter trigger in a padded
strip with a bottom hairline *inside* the table's own card, not in a card above it, and the
remaining list boards draw the same strip. The board's two pickers next to the search ("Technician",
"This week") were not built: one needs technician data the row lacks, the other a date filter. The
screen keeps its real `AdvancedFilters` panel instead.

**Still descoped, unchanged:** row selection, the navy bulk bar, select-all. The desktop spec
asserts there is no checkbox in the table, so the descope is pinned rather than remembered.

#### What the quadrant run found

- **`nav [aria-current="page"]` matches two elements, not one.** The sidebar's active link carries
  it as well — correctly — so the breadcrumb's trailing crumb has to be located as
  `nav span[aria-current="page"]`. It is a `span` and not a link precisely because it is the page
  you are already on. This failed strict mode in **all four** quadrants, so it was not a
  language-specific bug like the first run's `/open menu/i`; it is simply a loose locator, and the
  desktop's extra `nav` is what exposed it.
- **`check-a11y` reads comments, exactly as `check-tokens` does.** Quoting the board's own labelled
  breadcrumb nav inside a comment in `ar-supplement.ts` failed `lint:a11y` as a literal
  `aria-label`. WAVE-0 already warned about a hex in prose; the same applies to an attribute in
  prose. Name it in words.
- The anti-fabrication assertions pass in both scripts: the table's text matches neither a currency
  nor a Saudi plate pattern. That is the gate for the one class of error no static check can see.

#### Added to the Arabic catalog (JobCards)

One key, `"Breadcrumb"` → `"مسار التنقل"`, in `ar-supplement.ts`. Taken from the artboard, which
labels that landmark in both scripts — the design's own word, not a fresh translation.
`ar-coverage.test.ts` holds `AR_SUPPLEMENT`'s orphans at **zero** (a stricter rule than the
`ar-overrides-*` ratchet), so the key is used by the source that asked for it.

#### A Tailwind utility was compiling to nothing, and one was mine

`bg-salis-blue-bright` on JobCards' active filter pill **emitted no CSS at all** — fixed in
`25fad69`. `tailwind.config.js` nests the token as `colors.salis.bright`, so the utility is
`bg-salis-bright`; the longer name matches no key and Tailwind says nothing about it. The count
chip had no background from `39cf86d` until the fix.

**This is P3's failure mode in utility form, and it is worth a standing habit.** `check-tokens`
cannot see it — the name holds no hex and no forbidden hue, it is simply not a class — and no other
gate reads emitted CSS. The only check that works is the one P3's entry already prescribes: build
and grep `dist/assets/*.css` for the class name.

**Nine more dead call sites remain, all pre-existing and all outside the two ported screens:**

| File | Dead utility |
|---|---|
| `components/shell/Sidebar.tsx:49` | `text-salis-blue-bright` |
| `components/shell/Sidebar.tsx:67,92,134,156` | `outline-salis-blue-bright` |
| `components/ui/Toast.tsx:138` | `text-salis-blue-bright`, `outline-salis-blue-bright` |
| `components/ui/Toast.tsx:147` | `ring-salis-blue-bright` |
| `components/shell/MobileShell.tsx:324` | `ring-salis-blue-bright` |

Two of those are not cosmetic, and one **contradicts this file**: P8's entry records "the
bright-blue Undo that was missing" as shipped in `3f34d95`. It was never emitted — `Toast`'s Undo
is not bright blue. The Sidebar wordmark's "AUTO" is not either. Correct the P8 claim when the call
sites are fixed; it is a one-token change each (`salis-blue-bright` → `salis-bright`) and its own
commit.

### Screens — JobCardDetail

**JobCardDetail — DONE, both compositions.** The pilot's second screen, against
`JobCardDetail.dc.html` and `JobCardDetail.Mobile.dc.html`.

**The data situation was far better than JobCards', and most of the board is real.** What looked
like the hard parts turned out to exist:

- **Work items** — `GET /jobs/:id/work-lines` has an app-side client already
  (`screens/workshop/api.ts`, `fetchWorkLines`), used by `TechnicianRepairPanel`. So the board's
  list, and its "N of M done", are the live state of the card's approved estimate lines. Read-only
  here; the technician's repair panel owns the toggle.
- **The "Suggestion only" callout** — `inspectionFindings` carries `jobCardId`, `item`/`itemAr`,
  `severity` and `estimateLineId`. A finding whose `estimateLineId` is null is on nobody's
  estimate, which is exactly what the board's wording claims: proposed, not approved. Real.
- **The activity timeline** — `history.job(jobRef)` is a server computation over the audit log
  carrying action, actor, role, time and reason. `JobDetail` already rendered it; the verbs moved
  to `stages.ts` as `AUDIT_ACTION` so one audit row cannot read as two different events depending
  on which screen opened it.
- **Plate, VIN, odometer, technician, the customer's phone, the estimate-approval chip and
  subtotal/VAT/total** were all already resolved by the pre-port screen.

**What the boards draw that the data cannot fill** — nothing invented, all owed:

| Board element | Why not |
|---|---|
| **Bay** (the hero's "Tech · Bay") | No column on `job_cards`. The cell carries the technician's specialty instead, which the record holds. |
| **A promised delivery time** | There is no `promisedAt`. See the decision below. |
| **Hours per work item** ("1.0 h") | `jobWorkLine` carries no duration. `expectedMinutes` is one figure for the whole card. |
| **A third work-item state** | The board chips Done / In progress / Not started; `done` is a boolean, so two states ship. |
| **The parts/labour split** in totals | `invoices` exposes subtotal, tax and total. Splitting in the browser is a frontend financial calculation, which Part 5b forbids outright. Work lines carry `kind` but no prices, so grouping them yields no money either. |
| **The free-form technician note** (the board's write box) | No `job_notes` table and no endpoint anywhere. See the decision below. |
| **"via WhatsApp 11:42 AM"** under the approval | Inbound messaging does not exist (G-18), so neither the channel nor the time of a customer's reply is recorded. |
| **"Request parts"** | `PartsRequest` is one of the 72 and has no route; `/technician-portal-parts` is the technician portal's own screen, not a shop-side destination. |
| **"Update customer" / "Message customer"** | No app-side messaging client. Both would be controls that do nothing. |
| **The mobile header's "More" overflow** | No record menu behind it — and the route needs a navigation opener. See below. |

**Update, BOARD-007 (2026-12-23).** The table above is the state at the port. Since then these are
real: the bay (from the bay board), the promised time, the parts/labour split (`GET /job-totals/:id`,
computed by the server), the approval's time and channel (from the recorded signature), "Request
parts" (for the technician), "Update customer" (opens the conversation) and the phone's More menu.
Still not drawn, for the reason given: hours per item, a third item state, and the free-form note,
which needs a table. The callout's Dismiss is not drawn because ruling a finding out is the
supervisor's decision with a written reason (GL-06). `OWNS_MOBILE_CHROME`, named below, no longer
exists: the shell draws the one navy bar. Evidence: `docs/tasks/07-workshop-jobs-and-approvals.md`.

**Three decisions taken by the owner, 2026-11-02:**

1. **The "Promised" cell renders CC-08's `etaAt`, labelled "Expected done".** `etaAt` is a finish
   estimate the job-timer routes derive from `expectedMinutes` — real, already rendered by
   `FloorBoard` and the client portal under that same label, which is why no new Arabic was needed.
   It is *not* a commitment given to a customer, so it is not called "Promised": that would be the
   same error as JobCards' creation-date-as-delivery-date. `etaPaused` reads as paused rather than
   showing a stale time, and a row with no `etaAt` reads "No estimate yet".
2. **The technician-notes card shows the per-line notes that exist, read-only.** A technician
   records a note against a work line as they complete it — `note`, `doneBy`, `doneAt` — which is a
   real note with a real author and a real time. The board's write box is absent rather than wired
   to nothing. The free-form card-level note is owed.
3. **The activity timeline is composed from real stamps.** In practice it renders the audit trail;
   that seam is **live-only and deliberately has no fixture** (the repository's own comment says a
   mocked history would be the fake-completion it refuses), so in a demo build `history` is `null`
   and the card falls back to the stamps the record itself carries — card created, estimate
   approved, each line completed. Both paths are events the server wrote. Neither is synthesised
   from the row's current stage, which is what `VehicleDetail` does for its "service history" and
   what this deliberately does not.

**Kept though the boards do not draw them**, by the Priority precedent — dropping working features
to match an artboard loses data to gain nothing: the service chip in the hero, `AssignmentOfferPanel`
(CC-03), `PartWarrantyPanel`, the billed-parts list and `CloseJobCardButton`.

#### The mobile half now owns its chrome, and the tablet gate's contract still holds

`/job-card-detail` joins `OWNS_MOBILE_CHROME`. Before this the shell's `MobileHeader` and the
screen's own navy bar were **both** on screen at a phone width — the exact defect that opt-in
exists to remove.

It is a *detail* screen, so its chrome is `MobileSubHeader` (back chevron + the code) and
`MobileActionBar`, not `MobileTopHeader` and `MobileTabBar`. That matters for the tablet gate:
there is no tab bar, so the "Open menu" button the gate requires on all 441 `data-shell="app"`
routes comes from **the header's own "More" control**, which the board draws and which has no
record menu behind it. Same reasoning as `MobileTabBar`'s "More" on the root screens — the
design's overflow affordance is the navigation entry point, named for what it opens. The gate's
contract is met as written, not changed.

#### JobCards' rows pointed at the wrong screen

**Found while porting this, and fixed on the owner's call.** Both of JobCards' compositions
navigated to `/job-detail` — screen `JobDetail`, which has **no workshop-flow board**, is **not one
of the 72**, and comes from the older flat bundle. `JobCards.dc.html` links its row to
`JobCardDetail.dc.html`. So the designed detail screen was unreachable from the list designed to
open it, and the port would have shipped behind a door nobody opens.

Both call sites now go through one `JOB_CARD_ROUTE` helper in `JobCards.tsx`. No test depended on
the old destination; the component tests render `JobDetail` directly at its own route, which still
answers.

**Still owed: two screens render one job card.** `JobDetail` (366 lines) and `JobCardDetail` both
show a job card, with different features — `JobDetail` has inspection evidence, attachments and
delete, which the ported screen does not. Which one survives is undecided and is its own cleanup;
this only fixed which one the board's row points at.

#### Structural changes the reskin forced

- **The screen is two files now.** `check-ux-ratchet` holds `sourceFilesOver1000Loc` at **zero**
  and the two compositions plus their panels came to **1,097 lines**. The screen keeps the data
  resolution and the two layouts (409 lines); `job-card-detail-parts.tsx` holds everything either
  layout renders (737). The ratchet was not raised — this is what it is for, and
  `towing-shared.tsx` is the existing precedent for a sibling parts module.
- **Three tests were updated**, each because the reskin intentionally changed structure and each
  keeping the test's stated intent:
  - `tests/workshop-next-step.test.tsx` asserted the literal text "Next step". The stage action is
    the board's primary CTA now and sits in the hero (and in the phone's action bar), so the test
    asserts the button and the navigation — which is what its own docstring says it is about.
  - `workshop-job-card-detail.test.tsx` asserted the Arabic panel titles "العميل والمركبة" and
    "التعيين والجدول". Those were the pre-port screen's own headings; the board puts the vehicle's
    identifiers in the hero's `dl` and has no assignment panel, so neither exists. It now asserts
    "بنود العمل", "العميل" and "النشاط".
  - The same file asserted the mobile stage strip as `ol.overflow-x-auto` with six `li`. The board
    draws six `aria-hidden` bars with the stage named beside them in words, which is the better
    arrangement — six coloured bars are nothing to a screen reader — so the test asserts the
    sentence and that the bars are six and decorative.

#### Two more silent-nothing traps, both caught by existing guards

- **`Icon name="Ellipsis"` renders nothing.** The generated registry exposes lucide's `Ellipsis`
  under the key `MoreHorizontal` (`MoreHorizontal: Ellipsis`), and the board's vertical variant is
  not in the registry at all. `src/components/ui/icon-registry.test.ts` catches this by name and
  did — worth knowing because the failure is invisible in the browser.
- **An uncovered `t()` key fails `check-i18n`,** so an empty state's description cannot be written
  freely. The work-items empty state ships with its covered title alone rather than a description
  translated by guess.

#### Added to the Arabic catalog (JobCardDetail)

Six keys in `ar-supplement.ts`, every one lifted from the artboards, which write both scripts side
by side: `Work items` → بنود العمل · `Suggestion only` → اقتراح فقط · `Add to estimate` →
إضافة لعرض السعر · `Technician notes` → ملاحظات الفني · `Not started` → لم يبدأ ·
`Vehicle received` → تم استلام المركبة.

Nothing was translated by guess. Where the board's Arabic and the app's established term differ —
the board writes Activity as "السجل" and Totals as "الملخص المالي", the dictionaries say "النشاط"
and "الإجماليات" — **the dictionary wins**, which is P6's rule: a chrome label is resolved from the
existing Arabic rather than retyped from an artboard, so one term does not read two ways across the
app.

### Screens — CheckIn

**CheckIn — DONE, both compositions.** Stage 1, against `CheckIn.dc.html` and
`CheckIn.Mobile.dc.html`. The screen is registered as **`WorkshopCheckIn`**, which is why the
coverage gate had to be fixed first.

#### The gate could not resolve six of the pilot's eight screens

**Found here and fixed in `d25aa8c`.** The gate matches a board to a registry entry by name, and
only `JobCards` and `JobCardDetail` have names that match. It reported the other six as
`no registry entry`, which reads as "not built yet" and was not that at all:

| Canvas board | Registry entry |
|---|---|
| `CheckIn` | `WorkshopCheckIn` |
| `Inspection` | `WorkshopInspection` |
| `Estimate` | `WorkshopEstimate` |
| `QualityCheck` | `WorkshopQC` |
| `Delivery` | `WorkshopDelivery` |
| `RepairGuide` | `TechnicianKB` at `/technician-kb` (confirmed under BOARD-044) |

`STEM_ALIAS` could not express this. It folds two *canvas stems* into one screen and doubles as a
registry lookup only because the Dashboard's second stem (`Dashboard`) happens to also be its
registry name — a coincidence that does not generalise, and using it here would have meant
declaring a stem no board is named after. So each script now carries an explicit map in the
direction it asks about: `REGISTRY_ALIAS` in `check-design-coverage.mjs` ("which registry entry is
this board's?") and an entry in `build-registry.mjs`'s existing `CANVAS_NAME` ("which board is this
entry's?"). Both are seeded with `CheckIn → WorkshopCheckIn` only, and an entry is added as the
port reaches each screen.

**Deliberately explicit rather than a `Workshop` prefix rule**: `KioskCheckIn` is also a check-in
screen and is not this one. It maps names and nothing else — the screen still has to earn its row.
The denominator is untouched at 72, because the alias is read when a registry entry is looked up
and not when the canvas is collapsed.

**The thing to carry forward: this gate had only ever been exercised on the two screens whose names
line up.** Expect to add an alias entry with each of the next five, and `PORTED.json` keeps the
canvas's name (`CheckIn`, not `WorkshopCheckIn`).

#### Most of the form was already real

The walkaround photos through `inspectionFindings`/`inspectionMedia`, the garage's own
`requirePhoto` / `conditionLog` policy blocking completion, the policy-gated add-on packages from
`cannedJobs`, and the transition itself were all already there. The reskin is the board's layout
plus two additions.

**Completing check-in now writes the two fields that have columns.** `odometerKm` and `complaint`
are on the contract's `jobCardRow` and `jobCardUpdate`, and the screen was collecting both and
putting them only into the transition's audit reason — free text capped at 500 characters. They are
PATCHed onto the card now, which is what the board's fields imply and what `JobCardDetail`'s hero
and the odometer-rollback check already read. Owner's call. An empty or non-numeric reading sends
nothing rather than `0`, and a failed PATCH aborts before the transition rather than advancing the
stage with the record unwritten. Fuel, belongings and accepted add-ons have no columns anywhere and
still travel in the reason.

**The technician picker is real, and it corrects this file** — see the Decisions correction below.
`POST /jobs/:id/assign` sets `assignedTechId` *and* files the offer. Only technicians the server can
address by id are offered: the collection is typed off a fixture whose rows are
`{name, specialty, jobs, rating}` with **no id**, so the id is the row's `_id` — present on a live
read, absent on a seeded demo row. A row without one is not offered rather than offered and refused,
which is why the Assignment panel shows its empty state in a demo build.

> **Corrected 2026-12-23 (BOARD-005).** The table below is the record of the first port. Since then:
> **bay** is stored (`job_cards.bay_id`, FIX-004) and chosen here; **fuel, belongings and add-ons**
> have columns (0173) and travel as the structured intake; **visible damage** is stored as zone,
> kind and note in `vehicle_walkarounds.damage` and has its panel; **Save Draft** writes to this
> device, not to the server. Promised time, the arrival signature, named photo angles and an
> editable plate still have no store or no decision. See `docs/tasks/07`, BOARD-005.

#### What the boards draw that the data cannot hold

| Board element | Why not |
|---|---|
| **Bay** | No column. Same as the detail board. |
| **Promised time** | No `promisedAt` — and here it is an *input*, so shipping it would accept a time and drop it. |
| **"Save draft" / "Save"** | Nothing persists a partial check-in; the only write is completing it. |
| **"Customer signed the arrival condition"** | No check-in signature is stored anywhere; `deliverySignoff` is the handover at the other end of the flow. |
| **Six named photo tiles + "4 of 6 required"** | `inspectionMedia` carries no angle, so a photo cannot claim to be the dash rather than the interior. The walkaround strip is the real record and the policy is still enforced against it. |
| **The visible-damage diagram** | Nothing stores diagram coordinates. `inspectionMedia.annotations` marks up a *photo*, which `InspectionEvidence` already draws inside the walkaround strip, so damage is recorded there. |
| **An editable plate** | The board makes it the one editable identity field; the plate belongs to the vehicle record and nothing here writes one. |
| **Any way to reach navigation on the phone** | The board draws none at all — see below. |

#### Two deliberate improvements on the boards

- **The fuel gauge is a radiogroup of five**, not the board's row of `aria-pressed` buttons. It is
  one choice of five, which is what `role="radio"` says and what a screen reader navigates with
  arrows. The ends read `Empty` / `Full` rather than the board's `E` / `F`: those are glyphs on a
  dial, and a bare "E" on an Arabic page says nothing. Both words were already in the dictionaries.
- **The subtitle is the card's own `_createdAt`,** not the clock. A check-in screen reopened
  tomorrow must not relabel yesterday's arrival as today's.

#### The phone board draws no nav opener, so one was added

`/workshop-check-in` joins `OWNS_MOBILE_CHROME` with `MobileSubHeader` over one scroller over
`MobileActionBar`. Unlike `JobCardDetail.Mobile`, whose "More" control could be repurposed, **this
board draws no overflow control at all** — so the navigation opener in its header is an addition
rather than a reskin of something drawn. `e2e/tablet.spec.ts` requires a visible "Open menu" button
on every `data-shell="app"` route at a mobile width, 441 routes ratcheted at zero, and a stage
screen is one of them. The artboards simply do not show how this screen reaches navigation; the
shell's drawer is the answer the rest of the app already uses. Verified: 66 tablet-gate tests pass
across the three ported routes on every portrait and landscape viewport.

`StageSegments` moved to `stage-chrome.tsx` now that a second board asks for it — `JobCardDetail`
puts the bar inside a card, `CheckIn` in a strip of its own, so only the bar is shared. Always
`aria-hidden`; both boards name the stage in words beside it.

#### Added to the Arabic catalog (CheckIn)

Four keys, all lifted from the boards: `Vehicle & customer` → المركبة والعميل ·
`Condition on arrival` → حالة المركبة عند الاستلام · `Auto-filled from vehicle history` →
عُبّئت تلقائياً من سجل المركبة · `Last recorded` → آخر قراءة مسجلة.

Everything else was already covered and is reused rather than retyped (P6) — including
`Vehicle Check-In`, whose stored Arabic (استلام المركبة) is already the desktop board's own h1.

### Screens — Inspection

> **2026-12-24.** The port described below was overwritten by the older screen in #260 and is rebuilt
> under BOARD-008 on the current code. What is owed below about readings and unlisted findings is now
> built; see `docs/tasks/07-workshop-jobs-and-approvals.md`, BOARD-008, for what differs from the board.

**Inspection — DONE, all three compositions.** Stage 2, against `Inspection.dc.html`,
`Inspection.Mobile.dc.html` and `Inspection.Tablet.dc.html`. Registered as
**`WorkshopInspection`** at `/workshop-inspection`; `Inspection ↔ WorkshopInspection` added to
both alias maps in the same change. Six boards — the **only** screen in the port with tablet
ones.

#### P3's `tablet:` variant is now proved, not assumed

**It works, and it is measured in two places.** The variant had shipped compiling to nothing once
(`screens: { tablet: { raw: … } }` is Tailwind 3; this is Tailwind 4) with every gate green over
it, so "does the tablet treatment render" was treated as a claim to prove:

1. **In the built CSS.** A probe class was built and grepped before any of the screen was written,
   then the screen's own utilities were checked the same way after it. The shipped
   `dist/assets/index-*.css` carries
   `@media(pointer:coarse)and (min-width:861px){.tablet\:h-10{…}.tablet\:h-16{…}.tablet\:min-h-14{…}.tablet\:w-16{…}.tablet\:gap-2{…}.tablet\:rounded-xl{…}.tablet\:text-label{…}.tablet\:text-copy{…}}`
   — real rules inside the right query. **A `grep` of `src/` would have proved nothing**, which is
   the whole lesson of the first failure.
2. **On a rendered box.** `e2e/quadrants/Inspection.spec.ts` emulates a touch device at the tablet
   board's own 1180×820, asserts
   `matchMedia('(pointer: coarse) and (min-width: 861px)').matches` is true **first** — without
   that the height check would pass for the wrong reason, since a 44px target is correct on a
   mouse — and then measures a row's choice button at ≥60px against the desktop's 44.

**The tablet board is one composition, not a third layout, and `src/styles/index.css` already said
so.** Its own comment reads "tablet-ness is target size rather than width: 56px back, 64px choice,
photo and CTA". The board is 1180×820 *landscape* — a desktop layout — so the desktop tree carries
the variant and the targets grow. What the tablet board draws and this does not: its own navy
header (the shell owns the header above every desktop route) and its 260px
one-section-at-a-time rail (the desktop grid already shows all six categories at once, so the rail
would be a second way to reach the same rows).

#### The row control: three buttons over five stored rungs

The ladder is `ok | monitor | attention | urgent | unsafe`. All six boards draw **three** buttons —
سليم · OK, متابعة · Monitor, يحتاج إصلاح · Needs repair. Shipped so the third button records the
first repair rung and opens the escalation chips, which keeps `urgent` and `unsafe` recordable
instead of dropping two rungs to match a button count.

**The old local-only `N/A` mark is gone.** The boards draw no fourth button, and the pre-port
screen's own comment conceded it "clears if the page reloads" — a state the server has no record of
either way. Completion now means every point has a finding.

#### The checklist is deliberately NOT the boards'

The boards draw **four** categories over **fifteen** points; the screen keeps the app's **six** over
**twenty-two**. Two reasons, and the first is data integrity rather than taste:

- **A finding joins its checklist point by its `category` and `item` strings** — that is what
  `findingByKey` matches on. Renaming a point orphans every finding already recorded against the
  old name, and the screen would then present work a technician had already done as still owed.
  The boards split the brake pads front/rear, which is exactly such a rename.
- The boards drop the shock absorbers, the fluids and the body walk entirely. Adopting that narrows
  what an inspection covers, which is a product decision and not a reskin — the same reasoning as
  JobCards' priority column.

Consequence worth recording: a finding whose `category`/`item` is not in `CATEGORIES` is invisible
on this screen. That was already true before the port and is **owed**.

#### What the boards draw that the data cannot hold

| Board element | Why not |
|---|---|
| **The result panel's measurement list** — front pads 2 mm, rear pads 3 mm, tread 5.5 mm, battery 12.5 V · 82% | `inspectionFindingRow` carries **no reading and no unit**. Confirmed against the contract, not inferred: the row is category/item/severity/notes/`estimateLineId`/review-gate columns and nothing numeric. A figure on a workshop's own record of a customer's brakes is the one class of error no static gate catches. |
| **The "OBD codes · None" line** | `ObdReadingRow` is `{deviceId, deviceCode, dtc, desc, severity, source, cleared, at, mock}` — **keyed by device, with no link to a job card or a vehicle**. So "no fault codes" would be an assertion about a customer's car made from nothing. |
| **The card-level add-photo tiles** (desktop aside, phone action bar, 52px) | A photo is uploaded against a finding — `POST /inspection-findings/:id/media` — so neither tile has one in hand. The per-row control opens the panel that does, which is also what the tablet board's per-row photo target becomes. |
| **The tablet board's "Saved automatically" / "Next section" footer** | The first is true and unremarkable (each verdict is a request); the second navigates a rail this composition does not have. |

#### Two things the boards asked for that turned out to be real

- **The plate**, in the desktop header beside the vehicle. Read off the `vehicles` row the card's
  customer and vehicle resolve to — `make === job.veh && owner === job.cust`, the same lookup
  `JobCardDetail` uses — and simply absent when it does not answer.
- **The technician's name**, in the subtitle. `useEntity('technicians', job.assignedTechId)`. Absent
  on a demo build, where no card is assigned, which is the honest reading rather than a gap.

> **A quadrant assertion was wrong, not the screen, and the difference matters.** The spec first
> forbade a Saudi-plate pattern anywhere in `main`, copying `JobCards.spec.ts`. It failed in all
> four quadrants — because `VEHICLES[0]` genuinely carries `RUH 4821` for this card's customer and
> vehicle, so the plate on screen is data that answered. JobCards' rule is right *there* (its
> `RowOf<'jobs'>` has no plate at all and the list draws no vehicle record) and wrong here.
> Forbidding it would have pinned the screen to showing less than it holds. The spec now pins the
> plate to the header's own structure instead, and the anti-fabrication test checks for a
> measurement, a voltage, a percentage and a currency — the things that really cannot exist.

#### `categoryAr` / `itemAr` are left unwritten, on purpose

`inspectionFindingCreateBody` accepts both, and the boards supply Arabic for fifteen of the
twenty-two points — so writing them looks free. It is not: there is no client-side accessor that
returns the Arabic reading regardless of session language. `translate()` returns the source
unchanged in an English session and `tPair` falls back to `CHROME_PAIRS`, so the screen would stamp
Arabic on a finding recorded in an Arabic session and leave it null for the same point recorded in
English. **A bilingual checklist template belongs in the contract or the server, not resolved per
session in a browser.** Owed.

Related, and the reason no new pairs were added: the two-line item labels render through `tPair`, so
an Arabic session gets both scripts and an English session gets one line for any point not in
`CHROME_PAIRS`. Adding ~28 pairs would fix that and is **not free** — `CHROME_PAIRS` is eager, and
the entry bundle has 5.4 kB of headroom (PLAN §8). That is a budget decision, not a typo.

#### Added to the Arabic catalog (Inspection)

**One key**, lifted from `Inspection.dc.html`, which writes it in both scripts:
`Photos are shared with the customer in the estimate` → تُرسل الصور للعميل مع عرض السعر.

Everything else the screen needs was **already covered and is reused rather than retyped** (P6) —
the three verdicts, `Result`, `Evidence`, `Multi-point inspection`, `Build estimate`, `Technician`,
`Repair`, `Severity`, `No photos yet`. `check-i18n` named exactly three gaps on the first run and
two of them were closed by reaching for the dictionary's wording instead of the board's: the empty
photo line became the existing `No photos yet`, and the thumbnail needed no alt string at all once
it followed `InspectionEvidence`'s shape.

**One existing supplement string was reworded**, which the orphan test caught immediately:
`Mark each check below. A Pass or Fail is saved as soon as you choose it.` no longer describes a
three-way control. The two verdict words came out of both scripts and the frame around them is
unchanged — «ناجح» أو «فاشل» removed, النتيجة kept, which is the board's own word for Result. No new
vocabulary.

#### Two traps this screen hit that are not in the list above

- **A media `url` is a server endpoint, not a file.** The evidence thumbnails first rendered
  `<img src={row.url}>`, which is a broken image: the row's `url` is
  `GET /inspection-media/:id/file` and needs the session's bearer token.
  `useAuthenticatedMediaUrl` is what `InspectionEvidence` already uses, and the fix was to follow
  it. Nothing static catches this — it typechecks, and in a demo build there is no media to notice.
- **A count assembled from several spans is not findable as one string.**
  `getByText('0/22 checks recorded')` passed before the port and cannot now, because the result
  panel wraps the two numbers in `dir="ltr"` mono spans. The test reads the panel's `textContent`
  instead, which keeps its intent and survives the next layout change.

#### The phone board, again, draws no nav opener

`/workshop-inspection` joins `OWNS_MOBILE_CHROME` with `MobileSubHeader` over one scroller over
`MobileActionBar`. Like `CheckIn.Mobile` and unlike `JobCardDetail.Mobile`, **this board draws no
overflow control at all**, so the menu button in its header is an addition the tablet gate requires
rather than a reskin of something drawn. 16 tablet-gate tests pass for the route on every portrait
and landscape viewport.

The phone board's three counters sit in the stage strip, so the Result panel is not repeated there;
the Evidence panel is, because the card's photos are worth the same line they get on the desktop
board.

### Screens — Estimate

> **Reworked 2026-12-24 (BOARD-010). Where the text below differs, this note is right.**
>
> - **Shown.** The newest estimate that was not rejected; the card's others are linked. A rejected
>   or signed estimate is read-only, and the changed quote or extra work is a new estimate.
> - **Parts and Labour** are drawn with their subtotals, summed for display from the lines read;
>   subtotal, VAT and total stay the server's. A total that was not read is a dash, never zero.
> - **"+ Add line"** is built, in one draft editor rather than one per group. A finding is put on
>   the estimate there (`findingId` on the line). `FindingReviewModal` is not on this screen.
> - **No "Incl." box and no "Required" tag.** The customer may leave out any line on the approval
>   page, so the choice is theirs and "Required" would be untrue.
> - **Validity** is shown and can be edited. A lapsed quote is not sent until it has a new date.
> - **Send** is the orange action, in the phone's bottom bar with an icon-only PDF button beside
>   it. The shop's Approve is outlined until the customer has signed. The shell draws the phone
>   header, so `MobileSubHeader` and `MobileActionBar` are not used here.
> - **WhatsApp and SMS** are the two channel choices. Print is the Preview PDF button.
> - **"Grand Total"** is kept over the board's "Total": the wording is pinned by
>   `tests/unit/derivations.test.ts`. The approval panel keeps the title "Customer approval".
> - **Smaller than the board:** the page title and group headings follow the other stage screens.
>   On a phone a line is a card, not a divided row. The status chip and summary rows are in the
>   reader's language only. The labour rate has no "/hr"; its column is "Hourly rate".
>   Validity, the channels, Preview PDF and "Customer optional" are also in one language.
>   The Grand Total is 20px on a desk too: at the board's 24px it wraps in the side column.
>   The owner accepted this on 2026-12-24, with no "Incl." box, no "Required" tag, no labour-warranty note, "Grand Total" for "Total", and Print as a button.
> - **Shared components as they are:** the channel choice is the app's pill `Chip`, and each line
>   table keeps `DataTable`'s own border inside its panel. Send is worded "Send approval link" on
>   every channel, because a link is what goes out.
> - **A card that could not be read** shows no total, no findings and no "no estimate" claim.

**Estimate — DONE, both compositions.** Stage 3, against `Estimate.dc.html` and
`Estimate.Mobile.dc.html`. Registered as **`WorkshopEstimate`** at `/workshop-estimate`, module
`estimates` rather than `jobcards`; `Estimate ↔ WorkshopEstimate` added to both alias maps in the
same change. Four boards, so two compositions — `Inspection` was the only screen in the port with
tablet ones.

#### The rule that shaped this screen is that the browser decides no money

Subtotal, VAT and total are the server's own figures off the `estimates` row —
`subtotalHalalas`, `taxHalalas`, `totalHalalas`, whose contract comment says they are "summed from
the lines by the server so a screen shows a split it never computed". A per-row amount in the
tables is a display-only `qty × unit`, which is what every other line-item table in the app shows
and is not a money decision.

**The boards compute everything in the browser**, which is what made reading them carefully
necessary rather than optional: `renderVals` sums the parts, sums the labour, multiplies the VAT at
15 % and totals it. Three of those four figures are reachable from the row; the fourth is not, and
that is the omission below.

#### The third group turned out to be real, and better than expected

`موصى به من الفحص · Recommended from inspection` is **this card's findings with no
`estimateLineId`** — proposed, on nobody's estimate, which is exactly what the board's "customer
optional" tag claims. It is the same concept as `JobCardDetail`'s "Suggestion only" callout.

**And pricing one onto the estimate is a single atomic server action.**
`POST /inspection-findings/:id/advisor-release` takes the advisor's wording, kind and price,
appends the line to the estimate **and** sets the finding's `estimateLineId`, in one route. So the
group's control opens **`FindingReviewModal`**, which already exists, is already tested, and already
scopes its estimate picker to `finding.jobCardId` and to open statuses. No new write path, nothing
non-atomic, and no client two-step that could leave a priced line unlinked or a finding pointing at
nothing.

**The group shows no amount, though, and the boards do.** A finding has no price until the advisor
sets one, and setting it *is* the release — so a figure beside an unreleased finding would be
invented. Nor can the boards' quantity and rate be shown even after release: the release records
one price, not a quantity times a rate.

> **Worth the habit it reinforces: read the sibling screens before declaring anything missing.**
> The release route, `FindingReviewModal`, `fetchEstimateLines`, `replaceEstimateLines`,
> `EstimateCustomerPanel`, `CreateEstimatePanel` and `/estimate-print` all already existed. The
> screen that looked like it needed the most new machinery needed none.

#### What the boards draw that the data cannot hold

| Board element | Why not |
|---|---|
| **The per-line "Incl." checkbox** — the boards' whole interaction model | `estimateLine` carries **no included flag**, and `PATCH /estimates/:id` **replaces the whole set**. So unticking could only mean deleting the line, losing its description, quantity and price — which is not what a box you can tick again promises. The accepted-subset shape that does exist, `approvalLinkSign.acceptedLineIds`, belongs to the **customer's** approval, not the advisor's draft. And the totals are the server's, so an unticked line could not move them anyway. |
| **"+ Add line"**, per group | No per-line create route. The two write paths that do exist both ship: a canned job's lines through the full-replace PATCH, and a finding priced and released by the server. |
| **The summary's Parts and Labour subtotals** | The row carries `subtotal`, `tax`, `discount` and `total` and **no per-kind split**, so producing one means summing line amounts by `kind` in the browser — a frontend financial calculation, forbidden outright. **Same finding as the job-card board's parts/labour split**, now hit twice. |
| ~~**"Valid until 31 Oct 2026"** and its Hijri reading~~ | ~~`validUntil` is accepted on `estimateCreate` but is **not a field on `estimateRow`**, so it cannot be read back — and a validity date is exactly the figure not to guess on a priced document.~~ **Built, FIX-010 (2026-12-19)**: the row did carry it; the contract now declares it and the board renders it. |
| **"Includes 6-month labour warranty"** | No warranty term is recorded against an estimate. A screen is not the place to promise one. |
| **The three-channel radiogroup** (WhatsApp / SMS / Print) | Two are real and `EstimateCustomerPanel` already owns them, with the provider's own refusals surfaced in words. **Print is not a messaging channel** but the print view, so it ships as the boards' own separate preview control rather than a third radio that would send nothing. |

#### A decision deferred to the repository rather than overturned

With no estimate linked the summary reads **zero**. An earlier version of this screen showed a
sentence instead, on the reasoning that a zero total is a claim about a document that does not
exist. `tests/unit/derivations.test.ts` had already settled it the other way, in a docstring that
argues the case: *"the honest, reachable behaviour here is the empty state and a zero total — not
fabricated numbers."* Zero is the sum of no lines. **The recorded decision won and the change was
reverted** — worth knowing because the test reads as a pin on the old screen's arithmetic and is
actually a decision about honesty.

The board's label for that row is "Total". The screen keeps **"Grand Total"**; see the BOARD-010
note above.

#### Kept though neither board draws them

By the Priority precedent — dropping working features to match an artboard loses data to gain
nothing: the **canned-job picker** (the one working path that adds priced lines to an estimate), the
shop's own **Approve** with its role ceiling and its "where this will actually take you" notice, and
**`CreateEstimatePanel`**.

#### The phone board's primary is "Send", and the send did not move

`/workshop-estimate` joins `OWNS_MOBILE_CHROME` with `MobileSubHeader` over one scroller over
`MobileActionBar`, and the header's menu button is the same addition the check-in and inspection
boards needed. The board's action-bar primary is **"Send via WhatsApp"**. The send stays in
`EstimateCustomerPanel` in the scroller, because that is where the channel choice and the provider's
refusals already live and a second send button would be two mechanisms for one act. The primary is
the **shop's approval** — a real control with a role ceiling that neither board draws — and the
board's own **PDF** control is the secondary beside it.

#### Added to the Arabic catalog (Estimate)

**One key**, lifted from `Estimate.dc.html`, which writes it in both scripts and keeps the format's
name in Latin: `Preview PDF` → معاينة PDF.

**Three other gaps closed by reaching for the dictionary instead**, which is the cheaper habit and
the one P6 asks for:

- the line-load failure reuses the existing `Couldn't load this` rather than a new sentence;
- the hidden-contact line follows `JobCardDetail` exactly — the dash, with the reason in a `title`
  attribute whose wording is already covered — rather than spelling out a sentence;
- the new empty state ships its **covered title alone** (`No findings`), the precedent the
  work-items empty state set, rather than a description translated by guess.

The table captions keep `Parts line items` and `Labour line items`, which the dictionary already
carries and which say what the table is; the orphan test caught it the moment the reskin dropped
them for the bare group names.

#### A gap in the i18n gate, found here

**`check-i18n`'s text-prop scan only sees the FIRST scanned prop on a tag.** `scanTextProps`'
regex is non-greedy over `(?:[^<>]|=>)*?` and `matchAll` resumes after the whole match, so on

```
<EmptyState icon="…" title="…" description="…" />
```

`title` is checked and `description` is **not** — even though `description` is in the gate's own
prop list. An untranslated description therefore ships English into an Arabic session with every
gate green. Found because a description written here passed while its sibling title failed.
Narrowing it is its own small task; until then, treat a second text prop on a tag as unchecked.
### Screens — People & HR (T8: LeaveRequests, Staff, PayrollPrep)

**LeaveRequests — DONE** (`Leave-Requests`, `/leave-requests`; boards `LeaveRequests{,.Mobile}.dc.html`,
"Leave & timesheets"). Mapping confirmed by route and component. Both compositions ported
(desktop breadcrumb + title + request section; phone `MobileSubHeader` over one scroller,
`/leave-requests` in `OWNS_MOBILE_CHROME` in the same commit). Approve moved onto the card
(one tap); Reject opens the sheet because the server needs a reason. Spec green 4x, tablet
gate green for the route.

Two build-script edits were needed and are shared: the alias pair
(`LeaveRequests`/`Leave-Requests`) in both maps, and `build-registry.mjs`'s feature-map branch,
which hardcoded `designSource: null` and so could never record a port for any feature-map screen
(it now uses the same `isPorted`/`flowBoard` the design branch does).

What the board draws and the data cannot hold (omitted, never stubbed):
- **The week's timesheets panel and "Approve all".** `useCollection('timesheets')` is one page of
  rows (25 by default) and the only aggregate, `/hr/reports/timesheet-summary`, is all-time with no
  date range — a weekly per-technician total would be summed from a partial page or mislabelled.
  Needs a dated server aggregate and a bulk approve: server work, not a reskin. **Owner decision.**
- **The overtime column** (here and on PayrollPrep): no stored overtime figure and no rule for one.
- **"Coverage Sunday 4 of 6 technicians"**: nothing joins a leave request to a roster.
- **"Medical report attached"**: a leave request holds no attachment.
- **The hourly "permission" type**: `leaveRequests.type` is annual / sick / unpaid / other, in days.

Verification limit, stated plainly: the e2e build is the demo build, the HR fixtures are empty on
purpose (a leave request names an employee), so the quadrant spec measures the chrome and the
"no data source" state, not rows. Row rendering and the decision are pinned by
`tests/hr-leave-requests.test.tsx`, which supplies rows (adapted: the decision is now on the card).

**PayrollPrep — DONE** (`Payroll-Management`, `/payroll-management`; boards `PayrollPrep{,.Mobile}.dc.html`,
"Payroll prep"). Mapping confirmed by route and component; alias pair `PayrollPrep`/`Payroll-Management` in
both maps. Ported as a **reskin** (the orchestrator's layout decision, for the owner to confirm or reverse):
the runs list stays; opening a run lays its lines table and a totals panel out **inline**, as the board
draws one run, instead of the old modal; create run, add line, post ("Approve payroll" on the board is
Post run) and the commission rules / statement all stay reachable. Phone: `MobileSubHeader` over one
scroller, `/payroll-management` in `OWNS_MOBILE_CHROME` in the same commit. Money is the server's
(`Pay`), never summed in the client. A draft run has no totals (frozen at post), so the panel says so
rather than drawing zeros. Spec green 4x, tablet gate green for the route.

What the board draws and the data cannot hold (omitted, never stubbed):
- **WPS file export** — a labour-system output; G-04 gap, no port yet (`server/src/gov/ports/labour-systems.ts`, PLANNED).
- **GOSI footnote** — needs each employee's scheme and a nationality column `employees` lacks; G-04 gap.
- **Overtime column** and the **"timesheet not yet approved" blocker + Approve** — no stored overtime figure, and a payroll line does not link to a timesheet.
- **Hijri period and payout date** — a run holds a Gregorian `YYYY-MM` only.
- **"+ N other employees" roll-up** — every line is listed; the board's 6-row cut is fixture shape.

Owner decisions open: the layout (inline, above) to confirm or reverse; WPS export in scope before the port exists.
Verification limit: the e2e build is the demo build with no API, so the spec measures chrome and the
"no data source" state; run, line, totals and post behaviour are pinned by `tests/hr-payroll-management.test.tsx`.

### Screens — Main (the dashboard), the last of section 1

**Ported 2026-11-03 (T3)**, both compositions: `Main.dc.html` → the desktop, `Dashboard.Mobile.dc.html`
→ the phone. Registry entry `Dashboard`, route `/dashboard`. `Main → Dashboard` added to
`REGISTRY_ALIAS`; the reverse was already in `CANVAS_NAME`. `PLAN.md` §2's `Main → Dashboard-Main`
row was wrong and is corrected there.

**Which dashboard.** `/dashboard` dispatches on role. The board is the owner's ("here is the
workshop today"), so it replaces `OperationalDashboard` — the branch owner, superadmin and test
reach — which is deleted. The ten other role dashboards keep their content and have no board.
Because `/dashboard` is now in `OWNS_MOBILE_CHROME` for every role, those ten render on a phone
inside `RoleMobileFrame` (`Dashboard.tsx`): the same navy header, one scroller and the workshop tab
bar, with the Cards / Check-in tabs shown only to a role holding `jobcards:v` / `jobcards:c`.

**Every count is a server aggregate**, never the 25-row page `useCollection('jobs')` returns:
open / in repair / ready and the six pipeline steps from `GET /reports/workshop` `jobs.byStage`;
awaiting approval from `GET /estimates?status=sent` `page.total`; today's revenue from
`GET /invoices/summary` (`invoicedHalalas`, VAT-inclusive); bays from `GET /workshop/bays/board`.
In a build with no API those read as a dash and one note says why (asserted in `Main.spec.ts`).
The active job-card list and today's appointments are lists, read from `jobs` and
`appointments?scheduledDate=<today>&sort=startMinute`.

**What the boards draw that the data cannot hold — omitted, not stubbed. Owner questions:**
1. **Daily revenue target** and its progress bar ("84% of 22,000 SAR") — nothing stores a target.
   Should a garage set one (an org decision), or does the tile stay a plain figure?
2. **"Oldest 3 h ago"** under awaiting approval — an estimate carries no sent-at time.
3. **"4 customers notified"** under ready for delivery — no read joins a job card to the
   notifications sent about it.
4. **Plate** in the active list — a job row has none (same gap JobCards recorded).
5. **The suggestion card** — "3 vehicles left with no next service booked" + a WhatsApp reminder.
   No read serves that list; sending would go through the outbound `MessagingTransport`. Wanted?
6. **The Hijri date** beside the Gregorian — the app prints Gregorian only (`dateLocale`,
   docs/I18N_RTL.md). Is a Hijri line wanted on this one screen?
7. **The branch name** in the phone header ("Olaya branch") — the session has a `branchId`, not a
   name the header can read without another request; the header says "Dashboard" instead.

**Additions the gates need, not drawn:** the phone header's search opens the shell's
`GlobalSearchPalette` and its bell goes to `/notification-center` (both drawn as icons, both
wired to what the desktop `Topbar` already does); the tab bar's "More" is the nav opener.
~~Demo fixtures carry no `stage`, so every active row reads "Check-In" in a demo build — the rail's
honest reading of a card with no stage, as `railLabelFor` documents.~~ **Changed 2026-12-24 (SAL-08)**:
an active row whose card records no stage shows its board status, in the words the job queue uses
("In Progress"), because "Check-In" under Status contradicted the queue about the same card. A card
from the server always records a stage, so its chip still names the stage, as the board draws it.

**`Dashboard-Main` (`/dashboard-main`) is a duplicate.** It is `DashboardMain.tsx`, self-described
as an "alternate dashboard view", with no board, and it sums revenue from the page of jobs it holds
(`parseSar(job.total)`) — the client-side total §A10 forbids. Recommendation: retire it (redirect to
`/dashboard`). **Not deleted** — that is the owner's call.

**Verified:** `Main.spec.ts` 24/24 across `light-en`, `dark-en`, `light-ar`, `dark-ar`;
`tablet.spec.ts --grep /dashboard` 64/64; every new utility grepped in the built CSS — which caught
`bg-surface`, a name no config key matches, replaced by `bg-inset` / `bg-row-hover`.

### Screens — QualityCheck

`WorkshopQC` at `/workshop-qc`, both compositions, against
`project/workshop-flow/QualityCheck{,.Dark,.Mobile,.Mobile.Dark}.dc.html` — **not** the older
`project/QualityCheck.dc.html`. The two dark boards differ from their light pair only in colour, so
two compositions cover four boards. `QualityCheck ↔ WorkshopQC` is in both alias maps.

First ported on 2026-11-03, replaced by the Flow Screens restyle later that month, and ported again
on 2026-12-25 (BOARD-045). This section describes the screen as it stands now.

#### Owner decisions, 2026-12-25

- **The road test is recorded.** `quality_control.road_test_m` and `odometer_after_km` (migration
  0205), both optional. The board draws two read-only tiles; here they are the two fields the figures
  are typed in. The server refuses an odometer below the card's check-in reading, and the screen says
  so before anything is sent. The figure stays on the check: `odometer_readings` and the vehicle's
  mileage are still written by check-in, the walkaround and delivery alone.
- **A tick box per point**, as drawn, replacing OK / Monitor / Needs repair. The record holds passed
  or not passed, so the screen now shows exactly what is saved.
- **The board's seven points** are the standard list (`DEFAULT_QC_CHECKLIST`) for a workshop that has
  not set `workshop.qcChecklist`. Results already recorded keep the points they were recorded with.

#### Differences from the boards

The owner accepted these, and what is kept below, on 2026-12-25.

- **The reviewer's job title** («مشرف الورشة») is the signed-in user's role, which is who
  `POST /jobs/:id/qc-result` records as `inspectedBy`. Once a pass is on file the line names whoever
  recorded it. On the phone it is under the page title, not in the navy bar.
- **The phone also takes the two road-test figures**, which its board leaves to the notes.
- **The return button is off until the notes hold a reason**; the server refuses a return without one.
  The board draws one notes box for both decisions, and so does the screen.
- **The rail has six steps**, not the desktop board's five, as on every stage screen.
- **The page keeps the name `Quality Check`**, the stepper's own word.

#### Kept although the boards do not draw them

The segregation-of-duties notices, the server-computed audit trail, the work summary, the assigned
technician and the recorded result. They are real controls and real reads on the QC step; dropping
them to match a board would lose the only client-side surface of the SOD rule. The `repair → qc`
hand-over button also stays (the boards draw only the `qc` stage's two moves).

A failed checklist read shows `ErrorState` with a retry on a live build, never the standard seven: a
garage with its own list would tick points the server then refuses.

#### Found on the way

- **`text-title` compiles to nothing.** The font-size scale has `title-xl`, `title-md` and
  `title-sm` but no bare `title`, and the built CSS has no `.text-title` rule. Three sites use it,
  all in `inspection-parts.tsx`: two `h2`, which the base `h2` rule rescues, and one `span` in
  the Result counters, which it does not. **Fixed in a follow-up:** the headings now use `text-title-md` and the counter `text-[24px] leading-8`, the board's 24px, both checked in the built CSS. `estimate-parts.tsx` used it four more times and is fixed the same way (three headings to `text-title-md`; the summary total to the board's 24px). No `text-title` remains in `src/`. This screen uses
  `text-title-md`. A fifth instance of the silent-utility trap.
- `build-registry`'s state detector reads each screen file on its own, so moving every
  `EmptyState` into a `*-parts.tsx` file reads as `emptyStateMissingOnDataBacked` rising to 1. The
  work-summary panel, which owns the screen's reachable empty state, stays in `WorkshopQC.tsx`.

#### Added to the Arabic catalog (QualityCheck)

Lifted from `QualityCheck.dc.html`, which writes them in both scripts — `Road test`, `QC progress` →
تقدم فحص الجودة and `Items remaining` → بنود متبقية — and one hint, `Required to return the car to
repair.` → مطلوبة لإعادة السيارة إلى الإصلاح. Everything else was reused (P6): the title is the
existing `Quality Check` → فحص الجودة, which is also the stepper's word, rather than `Quality
check` → ضبط الجودة, so the screen uses one term for itself.

**Staff — DONE** (`Staff-Directory`, `/staff-directory`, also `/hr-management`; boards `Staff{,.Mobile}.dc.html`).
**Mapping corrected from the brief:** `Staff` is **not** `Staff-Scheduling`. The board draws a directory — a
person, a role, a nationality chip, a document line — and no roster, shift or schedule anywhere; the
screen that serves a directory is `StaffDirectory`, which is registered under both `Staff-Directory`
and `HR-Management`. The alias pair is `Staff`/`Staff-Directory`. `Staff-Scheduling` remains
unported and has no board. Because one component serves both routes, `/hr-management` is in
`OWNS_MOBILE_CHROME` too, or it would render two headers on a phone. The list no longer draws the
salary column (the board does not); the detail sheet still does, with the locked placeholder for a
redacted role. The header stat cards ("this page" counts) went with the redesign — they were
page-of-25 counts under a name that read as totals.

What the board draws and the data cannot hold (omitted, never stubbed), all of it **G-04 / GV-03**:
- **Nationality chip, the Saudization panel, its Qiwa range, "GOSI: 19 registered".** `EmployeeRow` has
  no nationality, and the rest is a statement from a labour system. Port `PLANNED` at
  `server/src/gov/ports/labour-systems.ts`. Nothing rendered, approximated or stubbed.
- **Per-person document line, the "documents expiring in 45 days" panel, "Create renewal tasks".** No
  iqama or work-permit record exists (GV-03 would add the iqama).
- **Branch** in "role · branch": employees carry a department, shown instead.
- **The "suggestion only" hiring note**: it is computed from Saudization.

### Screens — BankRecon (T7, section 13)

`BankRecon{,.Mobile}.dc.html` → `BankReconciliation` at `/bank-reconciliation`. Mapping confirmed
by reading: the screen already served `bankStatements` lines and the one reconciling write
(`POST /bank-statements/:id/match`), which is the board's "Needs your decision" list. Alias pair in
both maps; `/bank-reconciliation` joined `OWNS_MOBILE_CHROME`; parts split into
`bank-recon-parts.tsx`; spec `e2e/quadrants/BankRecon.spec.ts` green 24/24 across the four
quadrants; `tablet.spec.ts --grep bank-reconciliation` 16/16. Ledger 68 → 67.

What the board draws that the data cannot hold — omitted, not stubbed:
- **The "unmatched difference" total.** A sum of the open lines' money; the server returns no such
  figure, and adding halalas up in the browser to fill the box is what the money rule forbids.
- **The per-line hint** ("matches yesterday's mada collection?") and the **suggestion card**. No
  server source proposes a match; drawing one would be an invented assertion about money.
- **Split, other income, create a fee expense, ignore.** The server holds one write — match a line
  to a receipt or to none. That is the one decision offered (receipt picker + Reconcile).
- **"Matched automatically".** The server records that a line is matched, not by whom or what, so
  the count reads "Matched".
- **"Imported 7:00 AM" and the masked account number.** A statement line carries an `account`
  string and a date, no import stamp and no mask; the card shows the account string and the
  min–max date of its lines, one card per account the lines name.
- **"Ready to close the period".** No period-close exists; the card says every line is matched and
  claims nothing further.

Kept although the boards do not draw it: the book side (receipts, its three counts, the date
filter, export and print) — the receipt picker draws from it, and two e2e specs pin it. On the
phone, export and print sit in a `MobileActionBar` the board does not draw, so a phone loses
nothing the old screen had.

Pre-existing, not from this screen: `e2e/a11y.spec.ts` on `/bank-reconciliation` fails one
serious colour-contrast node, `.border-salis-orange` — the DemoBadge defect recorded in
`ebfd1fd`. Measured identical with this change stashed.

### Screens — Expenses (T7, section 13)

`Expenses{,.Mobile}.dc.html` → `Expenses` at `/expenses` (the `Expenses` export of
`screens/accounting/Accounting.tsx`). Same name in the registry, so no alias pair. Mapping
confirmed by reading: the screen lists the `expenses` collection and opens the expense form.
`/expenses` joined `OWNS_MOBILE_CHROME`; spec `e2e/quadrants/Expenses.spec.ts` green 24/24 as the
accountant (the role holding `accounting:c`); tablet grep 16/16; `accounting.spec.ts`,
`accounting-reconciliation.spec.ts` and `navigation.spec.ts` 112/112. Ledger 67 → 66.

What the board draws that the data cannot hold — omitted, not stubbed:
- **The inline form's cost centre, reclaimable-VAT switch, supplier VAT number and receipt photo.**
  An expense row holds code, date, category, vendor, amount and status (`server/src/db/schema.ts`)
  and nothing else; `routes/expenses.ts` says outright an expense carries one gross figure and no
  VAT.
- **The VAT amount under the switch.** The board derives it in the browser from the gross
  (`amount / 1.15 × 0.15`). That is a money computation the client must not make.
- **"Last month by category" and its 212,230.00 total.** No server source sums expenses by
  category; adding the rows up in the browser is forbidden.
- **The success line with a new expense code** (`EXP-26-0418`). The existing form toasts instead.
- **The board's inline form itself.** "New expense" is a card that opens the existing
  `ExpenseFormModal`, which records the columns an expense does hold.

Found on the way, **not fixed** (pre-existing, outside this task): **the server has no create route
for expenses.** `routes/expenses.ts` builds approve and pay only ("Creating expenses and rejecting
them are not built here"), and the generic router keeps the collection read-only. So the existing
form's `useCreate('expenses')` can only succeed on the fixtures; on a live build it has nowhere to
write. The card is drawn for `accounting:c` exactly as the old header button was. Building the
create route is its own task: a contract entity, a route and an RLS-checked write.

### Screens — ProfitLoss (T7, section 13)

`ProfitLoss{,.Mobile}.dc.html` → `Profit-Analysis` at `/profit-analysis`
(`screens/bi/ProfitAnalysis.tsx`, `GET /bi/reports/profit`). **The owner settled the mapping on
2026-11-04**, after this section had recorded three candidates (`Profit-Analysis`, `Loss-Account`,
`Income-Statement`); the other two keep their own screens and are untouched. Alias pair in both
maps; `/profit-analysis` joined `OWNS_MOBILE_CHROME`; spec `e2e/quadrants/ProfitLoss.spec.ts`
green 24/24; tablet grep 16/16. Ledger lowered by one. Section 13 reads 3 of 3.

Drawn from the report, every figure the server's: the key-figures row (revenue, expense, net
profit, net margin from `marginBps`), and the income statement — revenue accounts, the report's
`revenueHalalas`, expense accounts in brackets, the report's `expenseHalalas`, then
`netIncomeHalalas`. Nothing is summed in the browser. Kept below them, though the boards do not draw
them: by month, by branch, share of revenue, revenue by service type. Export writes the accounts as
the server returned them. The demo build has no BI API, so there the screen names the endpoint and
shows no money; the live composition is covered by `tests/component/pack-aa-bi.test.tsx`.

What the board draws that the data cannot hold — omitted, not stubbed:
- **Gross margin, COGS and gross profit.** The report has revenue and expense classes only, with
  no cost-of-sales subtotal. The expense total stands in the key-figures slot the board gives
  gross margin.
- **Labour revenue / parts revenue, and the parts margin.** The split exists only as whatever
  revenue accounts the chart holds; the statement lists those accounts as they are.
- **"+N% on last month".** That would be a ratio computed in the browser from two months'
  figures.
- **The month switcher.** The endpoint filters by year, so the existing year picker stays.
- **The branch in the subtitle.** The report is organisation-wide, with a by-branch table below.
- **The suggestion card**, which has no source.

### Screens — Delivery

`Delivery{,.Mobile}.dc.html` → `WorkshopDelivery` at `/workshop-delivery`, both compositions (T2,
2026-11-03). Alias pair added to both maps. The screen's panels moved to `delivery-parts.tsx`; the
screen file holds the state, the save path and the two compositions. The money path is unchanged:
`DeliveryBilling` still raises and issues through `POST /estimates/:id/invoice` and
`POST /invoices/:id/issue` and records through `POST /invoices/:id/payments` (G-06, G-16 rows
updated).

#### What the boards draw that the data cannot hold

- **Apple Pay** in the payment-method row. Not a `paymentMethod` value. The row renders the three
  the board names that are (Mada, Cash, Bank transfer) and only when an issued invoice has a
  balance and the role may record a payment; the choice pre-fills `RecordPaymentModal`'s method.
  *Owner question: should Apple Pay at the terminal be recorded as Mada/Visa, or become a method?*
- **Four of the six handover checks.** *Answered 2026-12-24 (BOARD-009):* the board's six replace the
  stored set. The checklist is JSON, so there is no migration; the four older keys stay readable on
  records that have them.
- **"WhatsApp reminder 2 weeks before"** toggle. No scheduler exists and a reminder is only sent
  by its send route when someone acts, so a timed-message promise would be false. Omitted.
- **"E-invoice with QR"** line. The invoice row exposes no clearance fact to the desk and G-06
  forbids a new invoice field. Omitted.
- **Signature pad in place.** *Built 2026-12-24 (BOARD-009):* the customer signs on the delivery
  screen. `/workshop-signature` stays for existing links and shares the same pieces
  (`HandoverSignature.tsx`).
- **"Take payment & close"** as one control. Payment is recorded in the invoice card; the primary
  is **Complete Delivery** (save checklist + reading on the signed sign-off, move the card on),
  named for what it does. Not an online charge (G-16 has no provider).
- **Hijri "Ramadan 1448" next-service date.** The date is shown through `formatDate`, which is
  Hijri in Arabic only where the platform's locale makes it so.

#### What turned out to be real

- **Next service.** `GET /service-reminders?vehicleId=` already existed with no app reader. Added
  `fetchServiceReminders` in `delivery-api.ts`; the card shows the first `due`, else `pending`,
  reminder's km and date. Live API only, `vehicles:v` only, once the vehicle record resolves (the
  `WorkshopEstimate` customer-name lookup, which adds `vehicles` to the screen's collections in
  `MASTER_REGISTRY.json`). The fixture build has no such route, so the card is not rendered there.
- **Kept, not on either board:** the odometer-out reading with its rollback override (CC-04) and
  the QR gate pass (MM-09), in the aside under the signature.

#### Since then (BOARD-009, 2026-12-24)

The finance build (#243) replaced `delivery-parts.tsx` with `DeliveryBilling.tsx` and dropped the
next-service card. The card is back in `NextServicePanel.tsx`; the checks are in
`HandoverChecklist.tsx` and each invoice in `DeliveryInvoice.tsx`. The evidence is under BOARD-009 in
`docs/tasks/07-workshop-jobs-and-approvals.md`.

#### Added to the Arabic catalog (Delivery)

Eight keys in `ar-supplement.ts`, Arabic from the board where it writes one: amount due incl.
VAT, handover checklist, next service, "or by", and the next-service card's loading, error and
empty copy.
What the board draws that the data cannot hold — omitted, not stubbed:
- **Gross margin, COGS and gross profit.** The report has revenue and expense classes only, with
  no cost-of-sales subtotal. The expense total stands in the key-figures slot the board gives
  gross margin.
- **Labour revenue / parts revenue, and the parts margin.** The split exists only as whatever
  revenue accounts the chart holds; the statement lists those accounts as they are.
- **"+N% on last month".** That would be a ratio computed in the browser from two months'
  figures.
- **The month switcher.** The endpoint filters by year, so the existing year picker stays.
- **The branch in the subtitle.** The report is organisation-wide, with a by-branch table below.
- **The suggestion card**, which has no source.

### Decisions taken

- **JobCards' bulk-actions bar is descoped** — owner's call, 2026-11-01. The board draws row
  selection, a navy bulk bar and "إسناد فني · Assign technician". **Shipped that way**, and
  `e2e/quadrants/JobCards.spec.ts` asserts no checkbox exists in the table, so the descope is
  enforced rather than remembered.

  > **CORRECTION, 2026-11-02 — the reason recorded here was wrong.** This entry said "nothing
  > creates an assignment offer — no insert of `jobAssignments` anywhere in `server/src/`". It
  > does. `POST /jobs/:id/assign` (`routes/workshop.ts`) requires `jobcards:e`, sets the card's
  > `assignedTechId`, and calls `offerAssignment()` in `routes/job-assignment.ts`, which inserts
  > the offer — superseding any live one through the partial unique index on
  > `(org_id, job_card_id) where superseded_at is null`. `job-assignment.ts` says so in its own
  > header; only the three routes it *defines* are read-only, and the entry read that file's route
  > list as the whole story.
  >
  > Found while porting CheckIn, whose board has a technician picker — which is now built on that
  > endpoint and works. **The descope stands as the owner's decision**, but it no longer rests on a
  > missing endpoint, and "an offer-creating endpoint is a separate task" has come off the owed
  > list. Anyone revisiting the bulk bar needs a per-row loop over an endpoint that exists, plus a
  > decision about what bulk-superseding several offers at once should mean.

- **JobCards' desktop columns: ship what has data** — owner's call, 2026-11-02. Of the board's
  seven columns and three cell sub-lines, the two unbacked columns (technician, total) and the two
  unbacked sub-lines (phone, plate) are **omitted and recorded as owed**, rather than widening the
  `jobs` collection first. The date sub-line ships as `_createdAt` labelled "Opened". **Priority
  ships although the board has no column for it**, because `pr` is real and the screen already
  showed it. Full table and the five owed items under *Screens* above.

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

## Verified state of the branch, with five screens in

Measured from `app/` at `58a83e6`: `gates` exit 0 — thirteen links, `check-tokens` 0 forbidden /
0 drift / 3 inline (baseline untouched), `check-ux-ratchet` OK with `sourceFilesOver1000Loc` still
**0**, i18n **6,698 of 6,698**, `check-design-coverage` **5 of 72 ported against a ledger of 67** ·
`lint:css` clean · `lint:a11y` clean · `typecheck` clean · **312 test files, 6,006 tests passed,
0 failed** · `check-bundle` OK, entry **294.7 kB of 300 kB** (Estimate added 0.1 kB).

> **This branch now has several sessions pushing to it.** `Estimate` was rebased twice before it
> landed — once onto an icon-registry fix and two doc commits, once onto four task claims. Both
> rebases were clean and the full pass was re-run on the new base rather than assumed, which is the
> point: **verify after a rebase, because the base is not what you measured against.** Push with
> `git push` and rebase on rejection; never force.

> **The suite no longer carries an expected failure.** Earlier revisions of this section recorded
> "6005 passed, 1 expected fail"; the marker was the stale RBAC-actions constant PLAN §9.4 fixed,
> and the count is now a clean 6,006 of 6,006. Do not reintroduce the phrase.

Sweeps, run with `PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium`:

- `e2e/quadrants/` — **156 passed** across all four quadrants: JobCards 32, JobCardDetail 28,
  CheckIn 28, Inspection 40, **Estimate 28**.
- `e2e/tablet.spec.ts`, filtered to the five routes this wave changed — **98 passed**:
  `/job-cards`, `/job-card-detail`, `/workshop-check-in`, `/workshop-inspection` and
  `/workshop-estimate` on every portrait and landscape tablet viewport, plus the rotation and
  shell-width tests.

**On running the tablet gate.** The whole sweep is **7,090 tests** and does not finish in a
reasonable time; two attempts here ran past twenty minutes without completing. Each route is its own
test (`${domain} ${path} fits the viewport and lays out for its width`), so
`--grep "<route>"` runs exactly the routes a change can affect, which is the proportionate check.
Also worth knowing: the Playwright config serves `dist/` through `vite preview`, so **a stale build
is silently tested** — rebuild with `SALIS_BUILD_KIND=demo npm run build` before any e2e run that is
meant to verify a source change. The first tablet attempt here was testing a build that predated the
screen it was supposed to verify.

No ratchet was raised. `BASELINE.json` was not edited. The ledger was lowered only by
`check-design-coverage -- --update`.

## Screens — Reviews (T9)

Ported onto the existing `CustomerReviews` (`/customer-reviews-ratings`, a feature-map entry, so `Customer-Reviews-Ratings` ↔ `Reviews` went into both alias maps and `build-registry.mjs` now gives a ported feature-map entry its board). Phone composition: `MobileSubHeader` + one scroller, in `OWNS_MOBILE_CHROME`; the board draws no action bar, so none was added.

**The board draws, and nothing can serve (omitted, not stubbed):**
- Suggested reply with Send / Edit, and the "Replied" mark — no reply is stored (`repliesTracked: false`); a reply path would need a table, a route and an outbound channel (G-18 is the inbound side).
- "Assign call" on the low-rating card and its "assigned to branch manager" status — no task links to a review. The card shows the newest low review among the loaded rows instead, with no promise of routing.
- "72 % of customers rated" and "last 90 days" — no source. The overall figure is all-time, from the server summary.
- The "Suggestion only" card ("waiting mentioned in 7 of 10") — an analysis nobody runs.
- The "Needs reply" filter (and its count) — follows from the reply gap; filters are All and Low (≤3).
- Vehicle name beside the job card id — the row holds `jobCardId` only.

## Screens — Campaigns (T9)

`/campaigns` only: the new `campaigns-board.tsx` renders when `Campaigns` has no `channel`; the email, SMS and WhatsApp wrappers keep their tables (they have boards of their own). Name matches the registry, so no alias pair. Phone: `MobileSubHeader` + one scroller in `OWNS_MOBILE_CHROME`; the board's one action lives inside the composer, so no action bar.

**Consent.** The composer reads, per saved segment and per channel, the server's consented count (`GET /crm/customer-segments/:id` → `live.reachable`, the one rule in `server/src/crm/segments.ts`). Send is offered only with a segment whose count on the campaign's own channel is above zero; otherwise the button is `aria-disabled` and the reason is written beside it. A build with no API shows no count and no send. "Handled by the provider" is not offered from here. Nothing on the screen writes the consent log. Pinned in `tests/component/campaigns-board-consent.test.tsx`.

**The board draws, and nothing can serve (omitted, not stubbed):**
- Scheduling ("Sunday 9 am", "custom") — `POST /crm/campaigns/:id/send` only sends now.
- Revenue, opt-in rate and opt-out tiles, and per-campaign revenue — no column holds revenue and no consent aggregate exists. Tiles are reach, open rate, click rate, conversions instead.
- On/off switches on "automated campaigns" — a campaign row has no automation flag. The list shows status, reach, conversions and spend.
- Multi-select audience pills ("service due", "Toyota owners"…) with a made-up overlap formula — an audience is one saved segment, whose count is the server's.
- Template link (SettingsTemplates) and the SMS cost estimate — no template reference on a campaign; no price.
- Anything about replies — G-18, no inbound path.

**Design review and sweeps, 2026-11-04 (Reviews and Campaigns).** Omissions the first lists missed:
- Campaigns: the board's blue "done" confirmation banner ("scheduled for N customers") — the send reports through the existing toast instead.
- Campaigns: the WhatsApp / SMS channel tabs — the channel is inferred from the chosen campaign (email campaigns are not sendable from here).
- Campaigns: the PDPL notice line naming the law — the reason line states the behaviour ("only customers who agreed…") without citing it; what the notice must say is counsel's.
- Both, phone: an "Open menu" button in the sub-header that the boards do not draw — added because the tablet gate requires one on every app-shell route.

Sweep findings that are **not** these screens' defects:
- axe `color-contrast` at 1280 on both routes (`.bg-tint-orange` on `/campaigns`, `.border-salis-orange` on `/customer-reviews-ratings`) is the shell's `DemoBadge`, the defect recorded under *DemoBadge fails colour contrast* above and in `ebfd1fd`; axe names the same element by whichever selector is unique on the page. Phone width passes. Not fixed here — it belongs to the shell, on all 441 routes.
- `audit-arabic` reports 110 English strings on both routes, identical to `/job-cards` (an earlier port). They are the sidebar's deliberate Arabic-over-English pairs (`tPair` in `app/src/components/shell/Sidebar.tsx`, "Every item carries both readings of its label"): the audit counts the secondary English line as untranslated. Affects every route, no screen content is in the list, and the untranslated `t()` key count is 0. Not fixed — either the audit should ignore the sidebar's secondary line or the pairing should change, and that is a shell decision.
- Design review: a blocked Send on Campaigns looked live (fixed: it now takes the board's grey while blocked and not sending); remaining cosmetic differences (desktop column ratio, KPI sizing, headings not written as Arabic/English pairs, no loading state on the Reviews summary or the Campaigns KPIs) are open.

## Next action

**T4 (entry-bundle attribution) — done 2026-11-03.** Entry was 290.4 kB at `24db47c`, 294.7 kB at tip `272d759`
(+4.3 kB, not 4.2), now **292.8 kB of 300** (79.8 kB gzip) after making `PendingScreen` lazy in `routes/index.tsx`
(-1.9 kB; the build's dynamic-import warning is gone). Attribution by module list of the entry chunk (sourcemap builds
at both commits): the drift is the **mobile shell** — new `components/shell/mobile-chrome.tsx` (+5.2 kB source),
`MobileShell.tsx` (+2.1 kB), `AppShell.tsx` (+1.6 kB), `icon-registry.ts` (+26 B) = +8.9 kB source ≈ +4.3 kB minified,
from the JobCards/JobCardDetail/CheckIn/Inspection/Estimate ports. `PendingScreen` was NOT part of the drift (same size
at both commits); it was only a separate 1.9 kB that the double import pinned in. The mobile chrome is first-paint
code (`MobileNavProvider` wraps every shell), so it is not safely lazy. **`check-bundle` is already run by CI**
(`.github/workflows/ci.yml`, "Bundle budgets") — it is only absent from local `npm run gates`. Gate placement is put to
the owner in the T4 report (three costed options); not decided here. Remaining large entry modules if more room is
needed: `data/generated/rbac.ts` 62 kB source, `SessionProvider.tsx` 41 kB, `generated/spec-screens.ts` 38 kB.

**T3 (`Main` → `Dashboard`) is done;** see *Screens — Main* above. Section 1 reads 8 of 8 once the sibling ports of `QualityCheck` and `Delivery` are also in (`Estimate` landed first; ledger 66 with both in).

**T1 done 2026-11-03: `QualityCheck` → `WorkshopQC` is ported, both compositions** — see *Screens — QualityCheck* above for the owner's decisions of 2026-12-25 and what was kept. The ledger dropped by one with it.
**T2 done 2026-11-03: `Delivery` → `WorkshopDelivery` is ported, both compositions** — see *Screens — Delivery* above for the two owner questions (Apple Pay as a payment method; the stored handover checklist versus the board's six) and what was omitted. The ledger dropped by one with it.
> **T8 claimed (2026-11-03):** a session has taken `LeaveRequests` (`/leave-requests`), `Staff` (`/staff-scheduling`) and, last, `PayrollPrep` (`/payroll-management`) — section 14, People & HR. Do not start them.
> **T8 PayrollPrep claimed (2026-11-04):** a follow-on session has taken `PayrollPrep` (`/payroll-management`), as a reskin (runs list, create run, add line, post and commissions stay reachable). Do not start it.

**Claimed 2026-11-03: T5 (settle class C's fifteen screen identities, decision table only) is taken by a session on this branch.**

**T6 done 2026-11-03 (outcome needs_human): the decision pack for the sixteen net-new screens is `NET-NEW-SCREENS-DECISION.md`; the question is with the owner and class D is not to be started until it is answered.**

**T5 done 2026-11-03 — class C settled by reading, see `PLAN.md` §2 *Class C — resolved*.** Of the
fifteen: 4 are reskins (`Approvals → ApprovalInbox`, `FleetAccount → FleetContract`,
`Receivables → Accounts-Receivable`, `TechBoard → Service-Bay-Dashboard`, all four now in both alias
maps — inert in `build-registry.mjs` until ported); 5 are carve-outs of an existing modal or drawer
into their own route, counted in class B (`BookAppointment`, `ClaimDetail`, `ClaimSubmit`,
`NewCustomer`, `RecordPayment`); 3 are net-new, class D (`FleetPlan`, `NotificationSettings`,
`ReportExport`); 3 need the owner (`CustomerPay`, `InspectionTemplates`, `SettingsRoles`). **The
class A row `Inbox → ApprovalInbox` was wrong**: `Inbox` draws WhatsApp/app/call/email
conversations and no approval at all; it is now the fourth owner question (reskin `Chat` with
platform threads only, or hold for G-18). Re-reconciled: 5 ported + 35 A + 9 B + 4 C + 19 D = 72,
owed 67 = ledger 67. **T6 should take the three new class D names.** Ported nothing; the coverage
ledger did not move (`Approvals` now reports its design sources owed instead of "no registry
entry").

**T5 addendum: class D re-read for T6's nine flagged boards** (*Class D re-read* in `PLAN.md` §2). Seven are
not net-new. A, with alias pairs now in both maps: `CustomerJob → CustomerApp.ServiceTracking`,
`PartsQuotes → PartsNetwork.Quotations`, `RevenueReport → SalesReports`, `ShiftRoster → Staff-Scheduling`,
`SupplierBills → Accounts-Payable`. B: `Arrivals → Reception-Queue` and `CustomerEstimate → EstimateApproval`
(both routed but **missing from `MASTER_REGISTRY.json`**), `VerifyCode → OTPVerification`,
`WorkshopSetup → Onboarding`. **A second class A row was wrong:** `Staff` is the employee directory, so it is
now `Staff → Staff-Directory`, and `Staff-Scheduling` belongs to `ShiftRoster`. Final split: 5 ported + 40 A +
13 B + 4 C + 10 D = 72. **`NET-NEW-SCREENS-DECISION.md` (T6) still lists sixteen and should be cut to these
ten** by whoever acts on it. This session did not edit T6's file.

**Claimed 2026-11-03: T6 (decision pack for the sixteen net-new screens, documents only) is taken by a session on this branch.**

**Claimed 2026-11-03: T10 (section 9 — `SettingsHome` → `Settings`, `SettingsTemplates` → `Templates`, `SettingsZatca` → `ZATCA-Settings`; plus the PLAN.md §4.5 section-18 correction) is taken by a session on this branch. `SettingsRoles` is left for T5.**

**Claimed 2026-11-03: T7 (section 13, Mini ERP — `BankRecon` → `BankReconciliation`, `Expenses`, `ProfitLoss` → `Profit-Analysis`) is taken by a session on this branch.**

**The plan for everything below is `PLAN.md`.** It was written 2026-11-03 from a review of this
branch, and it supersedes this section's sequencing: the 69 are not one kind of work (≈34 are
reskin-only, 4 need a gap filled, 15 need an identity decision, ≈16 do not exist at all), the
streams are the canvas's own 20 sections, and the sharpest risk is the entry bundle at 292.8 kB of
300 kB (after T4) with `check-bundle` outside the local gate chain (CI does run it).

**JobCards, JobCardDetail, CheckIn, Inspection and Estimate are done** — five of the 72, ledger 67.
`Inspection` carries three compositions; the other four carry two each.

**Of the pilot's eight, three remain**: `QualityCheck` (T1) and `Main` (T3) are claimed above;
~~**`Delivery` (T2) is free**~~ — done, see *Screens — Delivery*. `BRIEFS-next-10.md` carries its
brief.

**`Estimate` is next** — the canvas's `x = 7600` column and stage 3, class A, confirmed by route as
`WorkshopEstimate`. Expect to add `Estimate ↔ WorkshopEstimate` to both alias maps before its row
can clear. **Read `HANDOVER-Estimate.md`**, beside this file, which is the standalone handover for
it.

**P3's variant is settled and needs no further proof.** `Inspection` was the only screen in the port
with tablet boards, so no later screen can exercise `tablet:` from its own design — if one wants
bigger touch targets it is now adding them to a variant known to compile, not testing the variant.
The two measurements are recorded under *Screens — Inspection* above.

**The historical handover below is kept for the RLS and server-suite findings, which are still
live.** Its "next screen" is done.

**`HANDOVER-Inspection.md` — still worth reading for §1–3.** It is the standalone handover for the next session and it
leads with the two things this section cannot tell you: the **two owner decisions** left open by
`server/drizzle/0146` (a technician who declines a job can take it straight back, and `updated_by`
not being scope-stamped), and the RLS finding behind it — including that MVP-10 §10.2's recommended
per-command-policy fix is a **measured dead end**, so nobody rebuilds it. It also carries the two
server-suite traps that each read as a code regression: a superuser `DATABASE_URL` silently bypasses
RLS and surfaces as ~41 isolation failures, and the harness's fixed database name means two suite
runs tear each other down.

~~**`Inspection` is next**~~ — **done**, see *Screens — Inspection* above. It was the only screen in
the port with tablet boards, and P3's `tablet:` variant is now proved in the built CSS and on a
rendered box rather than assumed.

### What the first two screens teach, for the next six

**On reading the design:**

- **Read the board's own render block and its `renderVals`, not a summary of it.** JobCards'
  handover described ten columns; the board has seven plus three cell sub-lines, and the difference
  changed what "ship the columns that have data" meant. JobCardDetail's board turned out to be
  *mostly* buildable where the summary implied otherwise.
- **The board's fixtures carry evidence about semantics.** JobCards' dates run backwards against
  progress, which is what settled them as check-in dates rather than delivery promises. Read the
  fixture values, not just the labels.

**On finding the data before declaring it missing:**

- **Check the contract, then the repository, then `screens/<domain>/api.ts`.** Three near-misses so
  far: `jobCardRow` is far wider than `RowOf<'jobs'>` (the collection is typed off the *fixture*
  shape); `fetchWorkLines` already existed in `screens/workshop/api.ts` when the collections map
  showed nothing; and `history.job()` was found only by reading a sibling screen. A field absent
  from `useCollection` is not a field absent from the app.
- **A seam may be live-only by design.** The audit trail has no fixture deliberately. Check for that
  before treating an empty demo as a bug.

**On the two silent-nothing traps — neither has a gate:**

- **A Tailwind utility that matches no config key emits nothing**, with no warning. Verify an
  unfamiliar colour or variant name by building and grepping `dist/assets/*.css`. This has now bitten
  twice: P3's `tablet:` variant and `bg-salis-blue-bright`.
- **An icon name the generated registry does not key renders nothing.**
  `src/components/ui/icon-registry.test.ts` is the only thing that catches it; lucide's own names are
  not always the registry's (`Ellipsis` is keyed `MoreHorizontal`).

**On the gates themselves:**

- **`check-ux-ratchet` holds `sourceFilesOver1000Loc` at zero.** A screen with two full compositions
  will reach it; split the panels into a sibling `*-parts.tsx` rather than raising anything.
- **`check-a11y` and `check-tokens` both read comments.** A quoted `aria-label` or hex in prose
  fails them.
- **An uncovered `t()` key fails `check-i18n`,** so new copy needs real Arabic. Take it from the
  artboard, which writes both scripts — but where the app's dictionary already has a term, the
  dictionary wins (P6).
- **`e2e/tablet.spec.ts` seeds English and matches `/^open menu$/i`;** a quadrant spec must never
  match a label at all. Both are true at once and they pull in opposite directions.

**Owed across the port** (each its own task, none blocking a screen):

- The jobs read model behind plate / phone on the list. (Technician now travels on the card; the
  total is served by `GET /job-totals`, FIX-009, 2026-12-19.)
- An `export` method on the repository's `Collection` interface (the server route exists).
- A `job_notes` table, route and collection, for the detail board's free-form note.
- `PartsRequest` has no route, so "Request parts" has no destination.
- The nine dead `salis-blue-bright` call sites, and the P8 claim they falsify.
- **Two screens render one job card** — `JobDetail` and `JobCardDetail`. Which survives is undecided.
- **A per-angle label on `inspectionMedia`**, for the check-in board's six named photo tiles.
- ~~**A damage-mark store**, for the check-in board's visible-damage panel.~~ **It existed**
  (`vehicle_walkarounds.damage`, by zone rather than coordinates) and the panel uses it since
  2026-12-23 (BOARD-005).
- **No store for**: a promised delivery time, a check-in signature, or a draft check-in on the
  server. Bay has one since FIX-004.
- ~~**A per-item measurement on `inspectionFindings`** — a numeric reading and its unit, for the
  inspection board's pad thickness, tread depth and battery voltage. Three boards draw them and no
  column holds one.~~ **Built, FIX-008 (2026-12-18)**: migration 0197 adds `measurements` (a list
  of `{ key, hundredths }`, the key fixing the unit), and the inspection checklist shows and records
  pad thickness, tread depth, battery voltage and state of charge. The result panel's
  measurement *list* is still not drawn; the figures sit on their own points.
- **A job-card or vehicle link on OBD readings.** `ObdReadingRow` is keyed by `deviceId`, so no
  screen can say whether *this car* has fault codes. The inspection board's "OBD codes" line is
  absent for that reason.
- **A bilingual checklist template**, so `categoryAr`/`itemAr` can be written on a finding. The
  fields exist and the boards supply the Arabic; what is missing is a source the *client* can read
  regardless of session language — see *Screens — Inspection* for why doing it in the browser would
  stamp Arabic on some findings and not others.
- **Findings outside the checklist are invisible.** The inspection screen matches a finding to a
  point by `category`+`item`, so a row recorded under any other name does not render anywhere. True
  before the port; now written down.
- **~28 `CHROME_PAIRS` entries** for the inspection checklist's categories and items, which would
  give an English session the two-line labels the boards draw. Blocked on the entry bundle's 5.3 kB
  of headroom, not on the words.
- **A per-kind money split on `estimates`**, for the estimate board's Parts and Labour subtotals.
  The row carries subtotal, tax, discount and total only, and summing by `kind` in the browser is
  the frontend financial calculation Part 5b forbids. **Two boards now want this** — the job-card
  board's totals panel and the estimate board's summary — so it is one server-side figure that
  would close both.
- ~~**`validUntil` on `estimateRow`.** It is accepted on `estimateCreate` and cannot be read back, so
  the estimate board's validity line cannot be shown at all. One field.~~ **Built, FIX-010
  (2026-12-19).** The claim was half wrong: the registry already served `validUntil` on every
  estimate row; only the contract did not declare it. The board now shows the date in both
  calendars (Riyadh time), says when a quote has lapsed, and says when none was set. See
  `docs/tasks/07-workshop-jobs-and-approvals.md#fix-010`.
- **An included flag on `estimateLine`**, for the estimate board's per-line "Incl." checkbox, which
  is that board's whole interaction model. Needs the flag *and* a patch shape narrower than the
  current full-replace, so a line can be excluded without being destroyed.
- **No store for** a warranty term on an estimate, which its board states in words.
- **`check-i18n`'s text-prop scan sees only the first scanned prop on a tag**, so a `description`
  after a `title` is unchecked and can ship English into an Arabic session with every gate green.
  A gate defect, not a screen one; found while porting Estimate.

~~An offer-creating endpoint, before any bulk-assign bar.~~ **Not owed** — `POST /jobs/:id/assign`
does this and always did. See the correction under *Decisions taken*.

**A standing lesson from three screens: this ledger's own claims need re-checking before they are
built on.** Two have now proved wrong — "nothing creates an assignment offer" (it does) and P8's
bright-blue Undo (never emitted). Both were written in good faith from a partial read, and both
would have sent the next session down a wrong path. Re-verify a blocking claim against the code
before accepting it, the way the handover's typecheck probe was meant to be re-run rather than
quoted.

The exit artefact is still the calibrated stream brief for the remaining streams, and it matters
more than usual: the 21-stream breakdown died with the plan file and has to be rebuilt from what
these 8 teach.

---

## Section 9, Settings & admin — T10 reading, before any reskin (2026-11-03)

**State: read and inventoried; no screen reskinned yet.** This session's commit and push were
refused by the environment's permission layer, so the claim above could not be published and
the port was stopped before code, to avoid a duplicate nobody could see. Everything below is from
reading the boards (markup and `renderVals`) against the code.

**Where the three screens live.** `Settings` → `app/src/screens/admin/Settings.tsx` (408 lines,
`lazyNamed` in `routes/index.tsx`); `Templates` → `app/src/screens/admin/Templates.tsx` (237,
`admin` barrel); `ZATCA-Settings` → `app/src/screens/compliance/ZATCASettings.tsx` (189,
`compliance` barrel; registry `designSource: null`). None is in either alias map yet; each needs
`SettingsHome↔Settings`, `SettingsTemplates↔Templates`, `SettingsZatca↔ZATCA-Settings` in
`REGISTRY_ALIAS` and `CANVAS_NAME`.

### `SettingsTemplates → Templates` — mapping confirmed, with a narrower board — **PORTED**
Ported both compositions (ledger 66). The gaps below are omitted from the screen, not stubbed.
The board is a WhatsApp/SMS message-template editor: template list, per-language text, required
variables, a phone-bubble preview, "Submit for approval". `Templates` is the only screen in the
app holding SMS/WhatsApp templates with placeholders (`documentTemplates`,
`packages/contract/src/entities/document-template.ts`) and a preview, so the identity holds; the
board is the message-kind subset of it (the screen also carries estimate/invoice/job-card
documents, which the board does not draw and the reskin must keep). Board draws, data cannot hold:
- **WhatsApp template approval** — "Submit for approval", `معتمد` / `بانتظار الاعتماد` chips, "sent
  for WhatsApp approval, usually within an hour". Our status is `draft | active | archived`; no
  provider-side template approval exists (`server/src/integrations/messaging.ts` is send-only).
  Omit; a third-party port question, not invented.
- **One template = an AR/EN pair.** Ours is one locale per row; the board's language tabs would
  have to switch between two rows linked by nothing. Omit the pairing or ask the owner.
- **"Required variables"** — the board treats every placeholder in the default text as
  required. We have a per-kind *allowlist* (`TEMPLATE_PLACEHOLDERS`), not a required set. Omit.
- **1,024-character counter** — a WhatsApp limit; ours is `TEMPLATE_BODY_MAX = 20_000`. Omit.
- **Placeholder syntax** — board `{customer_name}`, ours `{{customer.name}}`; render ours.
- **Preview fixtures** (`أحمد`, `كامري RUH 4821`) — use the contract's labelled
  `TEMPLATE_SAMPLE_VALUES` instead.
- **Opt-in line** ("sent only to opted-in customers") — true only if dispatch reads
  `server/src/notify/customer-preferences.ts`; verify before showing.

### `SettingsHome → Settings` — the board is a hub, the screen is a form — **PORTED**
Ported both compositions as a hub over the unchanged form (ledger lowered by one). Cards live in
`app/src/screens/admin/settings-hub.tsx`; every line on them is read, and where a role cannot
read the source the card still links but states no figure. Served: **Branches & bays** (page
totals of `branches` and `serviceBays`), **E-invoicing** (`GET /zatca/status` mode and whether a
unit exists, `admin:v` only), **Message templates** (`documentTemplates` total), **Tax** (the VAT
rate from `organizationApi.taxProfile()`, else the contract constant). Aside, read-only, each
linking to its owning screen: **Integrations** (integration-center entries that have an adapter,
with their real status badge), **Subscription** (`subscriptionApi` plan name — moved here from
the workshop-profile card), **Audit log** (`GET /audit-log?limit=3`). Omitted, not stubbed:
- **Users & roles card** — its target `SettingsRoles` is class C, unsettled by T5.
- **Price list & labour rates card** — half served since 2026-12-25: *Services & prices*
  (`/booking-services`, migration 0204) lists what a booking can pick and its price. Labour rates
  still have no source.
- **Per-card status chips** (مكتمل / دعوات / تجديد قريب / محدّث / نشطة) — no field holds them.
- **Currency and Hijri/Gregorian line** on the tax card — not a recorded setting.
- **Pending-invitations count, "1 awaiting WhatsApp approval", certificate-days on the card.**
- **Integration toggles**, the TecDoc licence-key flow and usage lines ("4,180 messages this
  month", "T+1 settlement", "last import 7:00") — status only, from integration-center.
- **Subscription price, monthly/yearly −15% tabs, seat count, renewal date, "Invoices",
  "Upgrade"** — the board itself prints price placeholders; pricing is an owner question.
- **Audit log wording** — rows show the stored actor, `action entity` verbatim and date, not the
  board's prose sentences.
- The sub-header's subtitle is the organization's name; the board's "3 branches" count sits on
  the Branches card instead.
The board draws a settings hub: six category cards with status lines, an integrations list with
toggles, a subscription card, an audit-log list. `Settings.tsx` today is the general form
(contact phone, odometer tolerance, notifications, workshop profile, business registration). A
reskin is a hub *above* the existing form, not a restyle of it. Inventory:
- Cards: Branches (`Branches` screen; bay count needs checking), Users & roles (links to
  `SettingsRoles`, class C — link to the existing roles screen only once T5 settles it), ZATCA
  (from `GET /zatca/status`, below), Price list & labour rates (no source located yet — omit until
  found), Message templates (count from `documentTemplates`; "1 awaiting WhatsApp approval" has
  no source), Tax & currency (`organizationApi.taxProfile()`).
- Integrations: `packages/contract/src/entities/integration-center.ts` +
  `server/src/routes/integration-center.ts` carry a real `not_connected | needs_credentials |
  sandbox | live` status — show that, read-only. The board's toggles (and its TecDoc licence-key
  flow) are not ours to fake; counts like "4,180 messages this month" need a source or go.
- Subscription: `subscriptionApi` exists. The board itself prints `[السعر الشهري]` /
  `[السعر السنوي]` placeholders, so no price is drawn to copy; the monthly/yearly −15% tabs and
  "Upgrade" need an owner answer on pricing.
- Audit log: `GET /audit-log` (`server/src/routes/audit-log.ts`) exists.

### `SettingsZatca → ZATCA-Settings` — touches G-06; read-only only — **PORTED**
Ported both compositions, read-only (ledger lowered by one). Contract entity `zatca-admin.ts` first, then the
client `app/src/data/repository/apis-zatca.ts` (two GETs, not re-exported into the entry chunk),
then the screen; the stale header comment is rewritten. No server code changed. Omitted and not
stubbed: "Renew now", "Send sandbox test", the seller "Edit" button (a link to `/settings` for
`admin:e` stands in, since the organization row is edited there), the ICV counter, the fifth
"automatic submission" step (no stored field says submission is running; the queue counts are
shown instead), the "Suggestion only" retry advisory and its 24-hour sentence (a pending row
shows its attempts and its stored `deadlineAt` instead), the board's invoice numbers (the
submissions response carries `documentId`, not the document code — shown as is; a code would
need a server join), and any expiry warning threshold (only an expired certificate is flagged;
otherwise the days left are stated). Finished rows read "Clearance done" / "Reporting done"
(`اكتمل التخليص` / `اكتمل الإبلاغ`), never `معتمد`. An accountant (the screen's `accounting`
gate) without `admin:v` sees a named refusal for the status; a branch-scoped role sees one for
the queue.
The board draws an onboarding stepper (CSR → compliance CSID → compliance checks 6/6 →
production CSID with expiry → automatic submission), "Renew now", latest submissions with
clearance/reporting status, "Send sandbox test", seller details, an ICV counter and a retry
advisory. Findings:
- **`ZATCASettings.tsx`'s header comment is stale against the server.** It says "there is no
  ZATCA integration in this deployment"; `server/src/routes/zatca.ts` serves
  `GET /zatca/status` (`admin:v`: `mode`, `configured`, `missing`, the EGS unit's `status`,
  `environment`, compliance checks, CSID presence, certificate `expiresAt`, queue counts) and
  `GET /zatca/submissions` (`invoices:v`, org-wide only). **No app client calls either.** A
  read-only stepper and submissions list can be built from these after a contract entity for the
  response is added (contract first, per AGENTS.md).
- **Omit "Renew now" and "Send sandbox test".** Both drive `POST /zatca/onboarding/*`, which
  talks to Fatoora and changes onboarding/submission state; T10 forbids changing submission
  behaviour from this screen.
- **Status wording.** Show the stored per-document status and the `mode`/`environment` exactly;
  never a certification, approval or compliance claim (VERIFIED_CLAIMS.md §5). The board's
  `مُعتمدة (Clearance)` must not be rendered next to "ZATCA" in a way
  `check-verified-claims.mjs`'s `/معتمد[^\n]{0,20}ZATCA/` would ban if the string reached a
  public dictionary; prefer the stored status name ("cleared", "reported").
- **The retry advisory** ("simplified invoices must be reported within 24 hours") is a regulatory
  statement; render only `deadlineAt` from the submission row, not the sentence.
- **ICV counter** — not located in what was read; omit until a source is found.

## Screens — insurance claims (Claims, ClaimDetail, ClaimSubmit, ClaimSettlement), 2026-11-12

Ported in one change by the design-port agent for the insurance-claims group. Not committed
here; the orchestrator commits. Desktop and phone compositions for all four; each phone screen
is `MobileSubHeader` over one scroller (in `OWNS_MOBILE_CHROME`), the menu opener being the
tablet gate's addition. Shared bits are in `app/src/screens/insurance/claims-shared.tsx`.

- **Claims → `Insurance-Claims`** (`/insurance-claims`, class A, alias pair in both maps). The
  list is the board: open claims (count and value), approved of claimed, due from insurers
  (links to settlements), a stage rail that filters, Open / All, and one row per claim with the
  policy's holder and insurer and the server's `nextAction`. The other five workspace sections
  stay behind the section rail. **Gaps:** «Avg insurer reply» and «Approved ÷ requested, last
  90 days» (no reply date on a claim; the summary is all-time); the «Draft» stage (the server
  creates a claim `submitted`); survey / decision / repair / invoicing as separate stages (the
  lifecycle is submitted → under review → approved → paid, or rejected); «overdue» on the
  due tile (no due date).
- **ClaimDetail** (`/claims/detail?id=`, class B′, carved from the drawer). Same lifecycle
  (approve up to the claim, reject with a reason, pay), NS7 case answers, timeline, repair
  authorization and supplements, now on a page; read by id or claim number, a miss is "not
  found", never page 1. **Gaps:** per-line requested vs approved and per-line disputes (one
  claimed and one approved figure, no lines); the VAT split and «insurer pays = approved −
  deductible» (VAT inclusion is not recorded; the stored customer contribution is shown);
  «two invoices are issued»; the «Suggestion only» card (no source); a single «Accept and
  start repair» (the repair starts under a repair authorization, its own form).
- **ClaimSubmit** (`/claims/new`, class B′, carved from the «File a claim» modal). Same
  `POST /insurance-claims`; adds the Najm report number, typed and shape-checked only (G-09,
  REGISTER.md). **«Submit to insurer» stops at our own record:** the success panel says the
  claim is recorded and that electronic submission to the insurer is not connected — never
  that it was sent. **Gaps:** «Save draft» (no draft claim); the eight mandatory photo angles
  (a claim holds no media); estimate lines with VAT and «Edit lines» (one claimed figure, no
  estimate joined); a pre-issued claim number (assigned by the server on create). The Najm
  number is optional, as the server has it; the board marks it required.
- **ClaimSettlement → `Claim-Settlement`** (`/claims/settlements`, alias pair in both maps).
  Reskinned around the existing record-settlement flow, plus «Due by insurer» (approved,
  unpaid claims grouped by their policy's insurer). **Gaps — the board is remittance
  matching and no remittance exists in the data model:** the remittance and its bank arrival,
  invoiced-vs-paid per claim, the short-payment resolution (dispute / write off) and «Post
  remittance»; the 0–30 / 31–60 / 61–90 aging and the overdue card with «Send reminder».

**Coverage, measured in a scratch copy of the tree after `build-registry`:** `Claims` clears
(✓). **`ClaimDetail`, `ClaimSubmit` and `ClaimSettlement` still read "no registry entry"**:
a screen routed only through `routes/index.tsx` (`FLEET_INSURANCE_ROUTES`) gets no
`MASTER_REGISTRY.json` entry — the open routed-only-screens decision in
`HANDOVER-ORCHESTRATION.md` (`registry-routed-screens.patch`, owner to choose). They are in
`PORTED.json` and carry everything else the gate checks for (both compositions, the
`insurance` module in `SCREEN_MODULE`, loading / empty / error / success handling in the
source, a quadrant spec), so they should count the day that decision lands — not measured,
since without an entry there is nothing for the gate to read. The ledger was not lowered here.


## Screens — appointments (AppointmentsCalendar, BookAppointment, Arrivals, CallScreen), 2026-11-12

Ported in one change by the design-port agent for the appointments group. Not committed here;
the orchestrator commits. Desktop and phone compositions for all four; each phone screen draws
its own header (`/appointment-calendar`, `/book-appointment`, `/reception-queue` and
`/call-center` are in `OWNS_MOBILE_CHROME`), the menu opener being the tablet gate's addition.

- **AppointmentsCalendar → `AppointmentCalendar`** (`/appointment-calendar`, alias pair in both
  maps). Day view with a column per bay or per technician, the orange now-line and the board's
  block tones; week view kept; the old agenda mode removed. A selected booking opens in the
  side panel (Confirm booking for an awaiting live row, Open booking, Remind → reminders
  screen, Reschedule). «Book appointment» is a link to the new booking page, shown only with
  `appointments:c`. **Gaps:** the open-slot count in the header (no working hours to count
  against); the phone number on a booking (an appointment carries none); the «Suggestion
  only» card (no source). The «blocked» bay was listed here as having no bay-closure record;
  `service_bays` has carried `status`, `blocked_reason` and `blocked_since` since migration
  0042, so BOARD-004 (2026-12-22) draws it: the column dashed across the whole window with
  its reason, since the record has no end time.
  - **BOARD-004 follow-up (2026-12-22).** A fresh design review against the desktop, dark,
    mobile and States boards closed, with existing data: hour lines on `--chip`; the dark
    column head on the page colour; bay heads from `nameAr`; the week's count in the week
    view; the board's load-error and empty-state copy and action; «No bookings on this bay»
    under a bay filter; controls on the title row and «Today's arrivals» at the end of the
    trail; the chrome labels as Arabic · English pairs in both languages (`tPair`, with the
    calendar's pairs added to `chrome-pairs.ts` from the dictionaries); the phone card's
    Confirm solid blue, so the Book bar is the only orange. Still open, by decision or data:
    the segmented group-by control (no such component; `Tabs` pill kept), the block's third
    line, the legend's clock time and the mobile size nits. Decided by the product
    owner on 2026-12-22 and built: solid blue reads «Completed»; the panel's action follows the
    booking's stage (confirm → check in → open job card); the calendar opens with the day's
    next booking selected. The «`OWNS_MOBILE_CHROME`»
    note above is stale: that symbol no longer exists; the phone screens sit under the
    shell's app bar.
- **BookAppointment** (`/book-appointment`, class B′, the edit modal's `AppointmentForm` in a
  `page` layout, so both share one schema and the server's bay rule). Numbered sections, a
  7-day strip and a half-hour time grid that marks a time taken only when the picked bay holds
  an overlapping booking, a summary aside, and a «Booking made» confirmation shown only after
  the server answers. Prefill from `?customerId&customerName&plate` (the call centre uses it).
  The gaps first listed here were reviewed on 2026-12-25; see *Screens — BookAppointment*.
- **Arrivals → `Reception-Queue`** (`/reception-queue`, alias pair in both maps). Reskinned as
  «Today's arrivals»: the KPI row kept, one time-ordered list of tickets and still-expected
  bookings (table on desktop, cards on the phone), the queue moves, Start check-in, Open job
  card and Mark arrived, phones as `tel:` links (device dialer only). **Why the registry had
  skipped it:** it is routed only in `FLOOR_ROUTES`, and registry entries came only from the
  generated screen tables; the routed-screens builder patch now applied in this tree gives it
  an entry. The bespoke-API parser in `build-registry.mjs` was also extended to arrow-property
  methods, so it (and `Blocked-Work`, `Floor-Board`, `WaitingRoomBoard`) now report the data
  source they really read. The gaps first listed here
  were built on 2026-12-25; see *Screens — Arrivals*.
- **CallScreen → `CallCenter`** (`/call-center`, alias pair in both maps). Reskinned: navy
  caller card (the number typed and the customer linked, with today's booking, vehicles and
  last job), quick actions (Book appointment pre-filled, Open profile or New customer, New Job
  Card, View call logs), the KPIs as a «Your desk» card; the call is still recorded through
  `POST /call-logs`. **Gaps:** ringing, Answer / Decline / End call and the running timer (no
  telephony integration; G-17, REGISTER.md); the outcome tags are the existing disposition and
  outcome selects rather than chips; the «Suggestion only» card (no source).

**Coverage, measured in this tree after `npm run registry`:** check-design-coverage OK — 34 of
72 ported and swept, 38 owed; all four boards ✓. The ledger was not lowered here
(`--update` not run).

## Screens — NewCustomer, 2026-11-12

Ported by the design-port agent for NewCustomer, in the same working tree as the Customers,
Vehicles and VehicleProfile ports. Not committed here; the orchestrator commits.

- **NewCustomer** (`/customers/new`, class B′, carved out of `registry/CustomerForm.tsx` and
  `registry/VehicleForm.tsx`; RBAC module `customers`, a `crm` barrel screen routed in
  `FLEET_INSURANCE_ROUTES` beside `FleetPlan`/`FleetInvoice`). Both modals are unchanged and
  still open where they did. The page writes the customer and then the vehicle through the same
  collections and the same contract schemas (`customerCreate`, `vehicleCreate`); a vehicle
  refused after its customer was created keeps the customer, and a retry creates only the
  vehicle. Desktop in a `max-w-[1240px]` column with the board's 880px form; phone is
  `MobileSubHeader` over one scroller over `MobileActionBar` (in `OWNS_MOBILE_CHROME`), the
  menu opener being the tablet gate's addition. Files: `app/src/screens/registry/NewCustomer.tsx`,
  `app/src/screens/registry/new-customer-parts.tsx`, `app/e2e/quadrants/NewCustomer.spec.ts`.
- **What is real.** The duplicate-mobile check is a server search (`?q=` over name, phone,
  email) by the number's last four digits at the page-size ceiling, narrowed to the same national
  number once spacing, `+966` and a leading `0` are stripped. The VIN decode is the contract's
  offline `decodeVin` (make, manufacturer, country, model year, «probable» when the year is
  inferred); pressing Decode fills an empty Make & Model with the decoded make.
- **Gaps — drawn on the board, not built, because nothing can serve them:**
  - **«Different person sharing the number».** A mobile is unique per garage
    (`customers_org_phone_idx`), so a second customer with it cannot be saved. The only
    resolution offered is «Same person — add this vehicle to their profile», or correcting the
    number.
  - **«Check in now».** The check-in stage (`/workshop-check-in`) opens an existing job card
    (`useJobStage`) and accepts no customer or vehicle, so there is nothing to hand the new
    records to. The success panel offers Open profile and All customers.
  - **Company VAT number** (the «Corporate» type's field): no customer column holds one.
  - **«Corporate» as a type**: the contract's types are `individual` and `fleet`; the picker
    shows the registry's own words, Individual and Fleet Account.
  - **Decoded model and engine**: positions 4–8 of a VIN are each maker's private coding; the
    offline decoder does not read them, so the advisor types the model.
  - **Visit count on the duplicate card**: not on the customer row; the card shows the derived
    vehicle count instead.
- **Differs from the board, deliberately.** The VIN is optional (as the contract has it and as
  the board's own «don't know the VIN?» link implies), so Decode is not a precondition of
  saving; a Make & Model field is always shown because `vehicleCreate` requires it. The plate
  takes one to three letters and one to four digits (the board's hint says exactly three and
  four; real Saudi plates have fewer).
- **Limit of the duplicate check, recorded rather than hidden:** a phone stored with its last
  four digits split by a space (`… 44 71`) would not be found by the `?q=` term. Rows the app
  writes, and the fixtures, keep them together (`+966 55 210 4471`).
- **Not changed:** the Customers list's «New customer» action still opens the modal. The
  Customers list belongs to the agent porting it in parallel; pointing that action at
  `/customers/new` is a one-line change left to that port or the orchestrator.

## Screens — VehicleProfile, 2026-11-12

`VehicleProfile{,.Mobile}.dc.html` → `VehicleDetail` at `/vehicle-detail`, both compositions. Alias
pair added to both maps (`REGISTRY_ALIAS` board → entry, `CANVAS_NAME` entry → board); the route
is in `OWNS_MOBILE_CHROME`. The screen moved off `DetailPage` onto the `CustomerDetail` pattern:
desktop in a `max-w-[1240px]` column (breadcrumb Vehicles / owner / car with Edit and Delete; the
identity card with Book appointment and the one orange «بطاقة عمل · New job card»; main column
beside the aside), phone as `MobileSubHeader` (make; plate · owner) over one scroller over
`MobileActionBar`. Panels live in `screens/registry/vehicle-detail-parts.tsx`.

#### What turned out to be real

- **Deferred work.** `declinedJobs` (the decline route's rows) still open for follow-up
  (`declined`, `follow_up_scheduled`, `contacted`, `reconsidering`), joined on the vehicle label as
  job cards are; shown only to a role with `estimates:v`, and absent when nothing is deferred.
  Value in halalas, declined date and the advisor's follow-up date where set.
- **Service history.** The job cards raised for the car, newest first, as the board's disclosure
  rows: service, code, opened date, check-in odometer (`odometerKm`, presented by `GET /jobs` but
  untyped on the row until now), status. Opening a row reads `GET /jobs/:id/work-lines` (live
  builds only; the fixture build serves no lines, so there the row offers only the link) and links
  to `/job-card-detail`. The amount is the sum of the card's **issued** invoices
  (`invoices.jobCardId`, read through the owner's `customerId`, `invoices:v` only); a card with
  none shows no amount rather than an estimate presented as a bill.
- **Documents & expiry.** `VehicleExpiryPanel` (MM-02): the server's own days-left count per
  paper, recorded by hand. Live only; the fixture build shows its own "recorded by the server"
  note.
- **Specs.** The label parts the vehicle row holds (`vehicleBrand`, `vehicleSeries`,
  `vehicleModel`, `vehicleYear`, presented by `GET /vehicles` since 0052) and the odometer.
- **Odometer.** `odometerReadings` (CC-04), unchanged, re-laid as the board's list.

#### What the boards draw that the data cannot hold — omitted, not stubbed

- **Transfer owner.** No transfer action exists. The owner changes through Edit (the owner
  picker) or as a dated `legal_owner` party role (V5-05). *Owner question: is a transfer its own
  action — ending the old owner's role and starting the new one in one step — or is Edit enough?*
- **The deferred item's "Auto-reminder at 49,200 km or in 30 days".** Nothing schedules a
  reminder from a declined line; the advisor's `followUpDate` is shown where it is set.
- **«تذكير العميل · Remind customer» on a document.** No route sends a customer a
  document-expiry reminder; MM-02's alerts are staff notifications. Omitted (G-03 / G-12 rows
  unchanged — no authority is asked either way).
- **Engine, gearbox, colour, fuel, oil, tyres** and "decoded from VIN". No column holds them,
  and the offline VIN decoder deliberately names no model or engine from the VDS.
- **«اقتراح فقط · Suggestion only» mileage forecast.** No source for km-per-month or a
  next-service date projection; the server's **Next service due** panel (MM-03,
  `VehicleMaintenance`, live builds only) stands in that slot.
- **Hijri dates.** Dates go through `formatDate`, Hijri in Arabic only where the platform locale
  makes it so.

#### Kept although the boards do not draw them

Book appointment, Edit, Delete, the estimates panel (desktop), party roles, part warranties
(GL-07), document verification (G-03) and the filed documents. Dropped from the old screen: the
summary stat strip and the activity feed and "Notes" comments, which were both job cards
restated under other names — the service history now carries them.

#### Found on the way

- **`text-on-navy` compiles to nothing.** No Tailwind key or CSS class defines it, yet 28 call
  sites use it (counted in this working tree, 2026-11-12; found by searching the
  Tailwind config and every stylesheet — not yet confirmed by grepping a built `dist/assets/*.css`) (including `CustomerDetail`'s menu opener). Trap §6 again. This screen uses
  `text-white`, as `MobileShell`'s own `NAVY_ICON_BUTTON` does; the others were left alone (out of
  scope).
- The old screen linked history rows to `/job-detail`; the board links to the job card, so the
  rows now go to `/job-card-detail?id=<code>`.
- `e2e/customers.spec.ts` and `e2e/existing-customer-service.spec.ts` asserted the old panel
  title "Latest Job Cards"; both now assert «Service history».

#### Added to the Arabic catalog (VehicleProfile)

Seven keys in `ar-overrides-3.ts`, Arabic from the board where it writes one: Vehicle not found,
Deferred work, Documents & expiry, Specs, Trim, and the work-lines error and empty copy.

## Screens — Customers, 2026-11-12

Ported by the design-port agent for the staff customer list. Not committed here; the
orchestrator commits. Class A, a reskin. The board's name and the registry's are the same
(`Customers`, `/customers`), so neither `CANVAS_NAME` nor `REGISTRY_ALIAS` needed a pair.

- **Where it lives now.** `app/src/screens/registry/Customers.tsx` (the route loads it from
  there); `Registries.tsx` re-exports it so the two suites that import it from that file
  (`crm-customers`, `deep-record-resolution`) are unchanged. `/customers` is in
  `OWNS_MOBILE_CHROME`.
- **Desktop.** `max-w-[1240px]` column: breadcrumb (Dashboard / Customers) with the link across
  to Vehicles, the title «العملاء والمركبات · Customers & vehicles» with Import and the one
  orange action, two figures, the search with its «n of N shown» count, the type filter
  (All / Individuals / Corporate, each with the server's count), then one row per customer:
  avatar (round for a person, square navy for a company, as drawn), name linking to the profile
  and the mobile number under it, vehicle count, last visit, lifetime spend, tags, and Call /
  Open plus Edit / Delete.
- **Phone.** `MobileSubHeader` (back to the dashboard, «Customers · N», the menu opener the
  tablet gate requires) over one scroller (search, filter, count, cards, pager) over
  `MobileActionBar` with the new customer.
- **Data.** Searched, filtered and paged on the server: `q` (name, mobile, email) and
  `filter[type]` (`individual` / `fleet`, a filterable column already). The figures and the
  filter counts are one-row reads of the server's `page.total`, shown with «+» when that total
  is a lower bound. Nothing is computed from the page on screen.

**Later (2026-12-28, BOARD-011).** `GET /customer-register` now serves most of what this section
lists as omitted: the four figures, the due and balance views, the balance column, the car by
name and plate, plate search, and the In shop, Service due and loyalty tier tags. The orange
action opens `/customers/new`; «Add Customer» stays beside it. What still differs is on the
BOARD-011 card in `docs/tasks/08-customers-vehicles-and-crm.md`.

**Omitted, because nothing can serve them:**

- «نشطون 90 يوماً · Active 90 days» figure — the customer row carries `last` as a display label;
  `last_visit_at` exists in the table but is neither presented nor filterable, so nothing counts
  customers by visit date.
- «صيانة مستحقة · Service due» figure, the matching filter chip and the «Due» tag, and «Send
  reminders» — no service-interval source (the same gap CustomerProfile recorded).
- «+64 هذا الشهر · this month» under the total — no created-at filter on the customer list.
  (`GET /bi/reports/overview` does carry `customers.addedInPeriod`, but under the BI module's
  grant; reading a BI report from the registry was not done here — an owner decision.)
- «412 مركبة · vehicles» under Corporate — would need every corporate row summed.
- «عليهم رصيد · Balance» filter and the «الرصيد · Balance SAR» column — a customer row has no
  balance; computing it means one invoice read per row. The slot shows the lifetime spend
  (`totalSpentHalalas`) under its own header, «Total Spent», which the screen showed before.
- «في الورشة · In shop» and «مميز · VIP» tags — no open-job count and no loyalty tier on the row.
  The only tag drawn is «شركة · Corporate customer», from `type`.
- The car names in the vehicles column («كامري · RUH 4821 +1») and the plate in the search hint —
  the row knows only a count, and the server's customer search does not reach plates. The hint
  says «Name, mobile or email», which is what the search does.
- The branch name under the title — the session holds only a branch id.
- A corporate row opening the fleet account (the board's `FleetAccount` link) — the customer row
  carries `fleetId`, and `/fleet-contract` is keyed by fleet name; every row opens the profile.

**Deliberate differences:**

- The orange action is still the existing «Add Customer» modal (`CustomerFormModal`), not a link
  to the NewCustomer page: `crm-customers.test.tsx`, `e2e/crud-flow.spec.ts` and
  `e2e/responsive.spec.ts` drive that modal from this screen. Pointing it at `/customers/new` once
  NewCustomer lands is an orchestrator decision and would move those tests with it.
- «استيراد Excel · Import» is a link to `/data-import-export` (CSV, dry run first,
  all-or-nothing, audited), shown only on a live build to a role holding `customers:c` and
  `admin:c` — the import screen's own rule. The old in-page Import and Export panels were
  removed: the import returned a fixed zero result and the export did nothing, so neither was a
  capability. Export remains on the data import screen (`customers:x`).
- Edit and Delete stay on each row and each phone card (kept from before; the board draws only
  Open).

**Verified here:** `npm run registry`; `check-design-coverage --verbose` shows `✓ Customers`;
typecheck, check-no-fake, check-tokens, check-i18n, check-a11y, lint:css, lint:a11y and the
remaining gate links green; `check-ux-ratchet` OK on the final run (an earlier run in this
shared tree failed on `emptyStateMissingOnDataBacked` 0 → 1 from `Vehicles`, mid-port). Vitest:
`customers-port` (new, 7), `crm-customers`, `deep-record-resolution`, route-smoke, ux-states,
i18n, app-shell — 333 passed. **Not run:** Playwright (`e2e/quadrants/Customers.spec.ts` is
written, unexecuted), the full `npm test`, and the build (so the new utilities were not grepped
in `dist/` CSS; all are names other screens already use, plus arbitrary values).

#### Added to the Arabic catalog (Customers)

Seven keys in `ar-overrides-3.ts`, Arabic from the board where it writes one: Customers &
vehicles, Individuals, Corporate, Corporate customer, Tags, Name, mobile or email, shown.

## Screens — Vehicles, 2026-11-12

**Later (2026-12-28, BOARD-013).** `GET /vehicle-register` now serves most of what this section
lists as omitted: the fleet split, the bays and waiting split, the waiting-for-parts tag, the Due
and Docs expiring views over every row, and the count of rows shown. `vehicles-api.ts` is gone. The
current state is on the BOARD-013 card in `docs/tasks/08-customers-vehicles-and-crm.md`.

`Vehicles{,.Mobile}.dc.html` → `Vehicles` at `/vehicles`, both compositions. The names match, so
neither alias map changed; the route is in `OWNS_MOBILE_CHROME`. The screen moved out of
`Registries.tsx` into `screens/registry/Vehicles.tsx` (with `vehicles-parts.tsx` and
`vehicles-api.ts`), and `Registries.tsx` re-exports it, so the route table and the tests that
import it from there are unchanged. Desktop in a `max-w-[1240px]` column: breadcrumb Dashboard /
Vehicles with the board's Customers link, the title with «New vehicle», the figures, the search
with the status chips, then the table. Phone: `MobileSubHeader` (back, title, total; the menu
opener is the tablet gate's) over one scroller (search, chips, cards) over `MobileActionBar`.

#### What turned out to be real

- **Total and in-service figures, and the chip counts.** The server's own `page.total` for a
  one-row page of `vehicles`, unfiltered and per status (`filter[status]`), so they count the
  whole register, not the page. A total the server reports as a floor shows `+`.
- **Status chips.** All, In Service, Active, Inactive — `filter[status]` on the server (DEF-008),
  so a chip narrows every row. The board's «In shop» is the app's existing «In Service» term (the
  dictionary wins, P6).
- **Service due figure and Next service column.** `GET /service-reminders` without a `vehicleId`
  (the route the delivery desk reads per car): `summary.due` for the figure; per row, the first
  `due` reminder else the first `pending` one, at km and/or date, orange once due, with a
  «Service due» tag. Live only. Reading the route also runs the server's date half of the
  reminder rule (no scheduler exists) — the server's documented behaviour for any reader.
- **Docs expiring figure and tag.** `GET /document-expiries` (MM-02), the same query key as the
  dashboard's expiry card: distinct vehicles with an outstanding alert whose paper ends within
  30 days (lapsed papers included), a driver's alert excluded. `+` when the alert list was
  truncated. Live only.
- **Scan VIN.** The existing native `ScanButton` (the vehicle form's VIN scanner), feeding the
  search, which matches VIN on the server. Off native it renders nothing; the search box is the
  fallback.
- **Owner link.** To `/customer-detail?id=` when the row carries a `customerId`; plain text
  otherwise.

#### What the boards draw that the data cannot hold — omitted, not stubbed

- **Individuals / fleet split under the total, the «Fleet» chip and the «أسطول» tag.** A vehicle
  row carries no account type, and the list filters only on `status` and `customerId`, so a fleet
  filter would mean reading every owner. *Owner question: should `GET /vehicles` filter on the
  owner's account type (a join on `customers.type`), or is the fleet register the place for it?*
  The total's context line shows the active / inactive split instead, which the server can count.
- **«6 bays · 3 waiting» under in-shop, and the «بانتظار قطع · Waiting for parts» tag.** No
  vehicle-level read of bay occupancy or of parts holds; both live on job cards.
- **«Due» and «Docs expiring» chips** (and the docs tile acting as that filter). The server
  cannot filter vehicles by a reminder or an alert; filtering the page in the browser would hide
  matches on other pages, which is the failure DEF-008 removed. The tile is a figure, not a
  button.
- **The «N of M shown» count beside the search.** The pager already states the range and total
  when there is more than one page.
- **Next service on a fixture build.** No reminders route; the column and the figure are not
  drawn rather than showing an invented "none".

#### Kept although the boards do not draw them

Edit and delete per row (`vehicles:e`, `vehicles:d`), the Active and Inactive chips, and the
existing «Add New Vehicle» label and modal (the board links to NewCustomer; the app's add-vehicle
path is the vehicle form). Dropped: the make filter, which narrowed only the page on screen; the
search already matches make and model on the server.

#### Found on the way

- `tests/component/server-search-registries.test.tsx` opened the old Filters panel to pick the
  `service` status; it now clicks the «In Service» chip. Its assertions (the `filter[status]`
  request, the off-page match) are unchanged.
- The registry's empty-state detector reads the screen's own file, so the empty state is drawn
  inline with `EmptyState` rather than through `registry-shared`'s `NoMatches`; same copy.
- The service-reminders list is capped at 200 rows, `due` first, so on a register with more
  pending reminders than that a row may show no next service although one exists. The figure
  (`summary.due`) is uncapped.

#### Added to the Arabic catalog (Vehicles)

Nine keys in `ar-overrides-2.ts`, Arabic from the board where it writes one: the subtitle, the
search placeholder, Total vehicles, Vehicles in the workshop now, By kilometres or date, Docs
expiring (and its 30-day form), the papers line and the alerts error.

## Screens — PartsQuotes, 2026-11-12

`PartsQuotes{,.Mobile}.dc.html` → `PartsNetwork.Quotations` at `/parts-network/quotations`, both
compositions. The alias pair already existed in both maps; the route is in `OWNS_MOBILE_CHROME`.
**Identity, checked first:** the route renders `PartsNetworkQuotations` (lazily from
`PartsNetwork.tsx`), not `screens/network/PartsQuotes.tsx` — that file is the `Parts-Quotes`
record screen at `/parts-quotes/:requestId`, the same comparison inside the parts flow, built
earlier and left untouched. The board compares one request's quotes; this route lists the quotes
for every request. So the quotes are grouped by request and a «Parts request» picker chooses one
(kept in `?request=`, which takes the code or the id; requests with an open quote first), and the
board's comparison is drawn for it. The screen moved out of `parts-network/trading.tsx` into
`parts-network/quotations.tsx` (with `quotations-parts.tsx`), and `trading.tsx` re-exports it, so
the `PartsNetwork` barrel, the route table and the tests' imports are unchanged.

Desktop in a `max-w-[1240px]` column: breadcrumb Parts Network / Quotations with the request code
(linking to `/parts-quotes/:code`), the title with the request's part × qty and the reply count,
the picker, then the sort rail and the quote cards beside «Selected». Phone: `MobileSubHeader`
(back to `/parts-network`, title, part × qty; the menu opener is the tablet gate's) over the
picker and count, one scroller of the compact cards, and `MobileActionBar` with the order total
and Accept & Order (Reject beside it for `network:e`).

#### What turned out to be real

- **Supplier, city and rating.** `memberName` on the quote; city and rating from the quoting
  member (`partsNetworkMembers`, via `memberId`). An unrated or unlinked member shows a dash.
- **Total and unit × qty.** `unitPriceHalalas × request.qty` — exactly the `totalHalalas` the
  accept route computes for the network order. *Superseded by the part-lines line below.*
- **Several part lines, priced per line — done, 2026-11-12.** Migration 0155 adds
  `parts_network_quotation_lines` (one price per request line, unique per quotation and line) and
  `parts_network_order_lines`. Each card carries a per-line table (part, requested, unit price,
  available, line total when there is more than one line) with «Short of request» or «Not quoted»
  per line, on desktop and phone. The total is the contract's rule
  (`partsNetworkQuotationCoverage`): Σ over the priced lines of min(requested, available) × unit
  price — what accepting orders by default. «Lowest price» and the preselected quote go to quotes
  that price every line in full, so a quote is never cheapest for leaving parts out. No
  counter-offer (owner: "no counter offers"). `/parts-quotes/:requestId` shows the same total and
  a coverage column, and lists the chosen quote's lines in «Selected».
- **Arrives.** `leadTimeDays` («Same day» at 0), blue when it lands by the request's `neededBy`
  counted from today, orange with a clock and «Misses the needed-by date» when it does not, plain
  when either date is unknown.
- **Condition and warranty.** The quote's `condition` badge and `warrantyMonths` («None stated»
  when null).
- **Available.** Not drawn on the board; added in the brand slot because the accept route refuses
  an order above it — with «Short of request» when it is under the quantity.
- **Sort rail.** Best for deadline (in time first, then by lead time, then price), Price, Rating
  (unrated last). Decided quotes sort after open ones under every order.
- **«Fastest» and «Lowest price» tags.** Among open quotes, only when there are two or more.
- **Reply count.** «Quotes received: n · Pending: m» from the request's quotes.
- **Create PO.** The existing Accept & Order (`POST /parts-network/quotations/:id/accept`,
  `network:a`, live-only — absent on the fixtures with the existing notice). The label stays
  Accept & Order: it raises a network order (NOR), not a procurement PO.

#### What the boards draw that the data cannot hold — omitted, not stubbed

- **Counter-offer.** No route, no field and no quotation status for a counter; the quote's only
  edits are reject and withdraw. *Owner question: is a counter-offer a new quotation status plus a
  counter price on the row, or a message to the member (which would need a messaging channel the
  network does not have)?* Reject (`network:e`), kept from the screen before the port, sits where
  the board draws it.
- **Brand and origin.** Not on the quotation (PLAN §2 names origin as a comparison axis). *Owner
  question: add `brand` and `origin` to `partsNetworkQuotationCreate`?*
- **«3 of 5 replied», «closes 1:30 PM» and the «2 suppliers haven't replied yet» row.** A request
  records no invited members and no closing time; the count shown is quotes received and pending.
- **The suggestion panel («Suggestion only»).** No recommendation source; the sort rail is the
  honest version.
- **VAT 15% and the VAT-inclusive total.** A network order carries no VAT line (`totalHalalas` is
  the sum of its lines' `qty × unitPriceHalalas`, migration 0155), so «Selected» shows the line
  prices and the order total only.
- **«Customer margin (280.00)».** The selling price of the part on the job is not read here.
- **Stepper (stage 2 of the parts flow).** It belongs to the per-request flow at
  `/parts-quotes/:requestId`, which the request code links to; this route is not a flow stage.
- **Sort rail on the phone.** The phone board draws none, so none is drawn.

#### Kept although the boards do not draw them

Reject per quote (`network:e`), the two read-only notices (live connection; approval authority),
the request link to `/parts-quotes/:code`, and «Available».

#### Found on the way

- `screens/network/PartsQuotes.tsx` (`/parts-quotes/:requestId`) says «VAT 15% is added by the
  server when the order is raised». The accept route raises the network order with
  `totalHalalas = qty × unitPriceHalalas` and no VAT line, so the sentence is not true of what the
  route does. Not changed here (out of scope); a small task for that screen's owner.
- `tests/component/parts-network.test.tsx`: the three Quotations cases now open their own request
  in the picker and look for the quote card rather than a table row; their assertions (request
  resolved, price, condition, reject is a real write, no Accept on the fixtures, manager may
  reject but not order) are unchanged in meaning. The price assertion now reads the formatted
  total (`480.00 SAR`) rather than the fixture's `unitPrice` string. Two cases were added (the
  three orders, tags, the needed-by colouring, default selection and its total; the `?request=`
  link), plus `parts-network-quotations-mobile.test.tsx` for the phone composition.
- `scripts/smoke.mjs`: the route's expected text is now «Supplier quotes», the board's title.

#### Added to the Arabic catalog (PartsQuotes)

Six keys in `ar-overrides-3.ts`, Arabic from the board where it writes one: Best for deadline,
Choose a quote, Fastest, Arrives, Misses the needed-by date, Order total. Supplier quotes, Lowest
price, Selected, Choose quotation and the rest were already in the dictionary, which wins (P6).

## Screens — PartsRequest, 2026-11-12

`PartsRequest{,.Mobile}.dc.html` → `PartsNetwork.SendRequest` at `/parts-network/send-request`,
both compositions. Identity confirmed by reading the board against the screen: both are stage one
of the parts flow, a part asked of the network for quotes, and the board's CTA leads to
`PartsQuotes` exactly as the screen's requests lead to `/parts-quotes/:code`. The names differ, so
the pair is in both maps (`CANVAS_NAME` and `REGISTRY_ALIAS`, beside the PartsQuotes pair). The
route is in `OWNS_MOBILE_CHROME`. The screen moved out of `parts-network/requests.tsx` into
`parts-network/send-request.tsx`, and `requests.tsx` re-exports it, so the `PartsNetwork.tsx`
barrel, the route table and the tests that import it are unchanged. RBAC module `network`
(create to see the form; anything less gets the read-only notice).

Desktop in a `max-w-[1240px]` column: trail Parts Network / Parts request, the title, the
four-step parts `WorkflowStepper` at its first step, then the board's two columns: the requested
part (left) and the network request with the confirm (right). Phone: `MobileSubHeader` (back to the
network, «1 of 4»; the menu opener is the tablet gate's), the four-segment `StageProgressBar`, one
scroller, the confirm in `MobileActionBar`. Files: `app/src/screens/network/parts-network/send-request.tsx`,
`app/e2e/quadrants/PartsRequest.spec.ts`; `requests.tsx` and `bits.tsx` trimmed.

#### What turned out to be real

- **The form**: part name, part number, our SKU, quantity, vehicle, job card code, send to (the
  tenant's own member directory or the whole network), urgency, needed by, notes. All of it is
  `partsNetworkRequestCreate`, written through the existing `useRequestForm`.
- **The availability chip.** Once «Our SKU» is typed, the workshop's own `parts` collection is
  searched (`?q=` over name and SKU, at the page-size ceiling) and narrowed to that exact SKU:
  «In stock · n» or, at zero available, the orange «Out of stock · 0», with the part's zone when it
  has one; «Not in our inventory» when no part has the SKU. Available is on hand less reserved.
  Shown only to a role with `inventory:v` (so not to `supplier`, which may request but sees no
  stock).

- **Several part lines per request and «Add part» — done, 2026-11-12** (owner: "yes multiple part
  lines"). Migration 0155 adds `parts_network_request_lines` (header plus line table); the request
  header columns stay as a summary (line 1's part, `qty` summed across lines). The page edits
  lines with «Add part» and a remove control on each line while more than one remains (at most
  `PARTS_NETWORK_MAX_LINES`, 50), and each line has its own «Our SKU» stock chip. A request's lines
  are frozen once a quotation has arrived.

#### What the boards draw that the data cannot hold — omitted, not stubbed

- **The per-line source choice** (reserve from stock, transfer from another branch, take from a
  purchase order, get network quotes). This page can only record a network request; reserving
  and transferring belong to inventory (`job_part_requests` and branch stock), and nothing
  relates a network request to a purchase order line. The stock chip is shown; the decision is not.
- **Accepted brands and Regions.** No request column holds either. Members carry a `city`, but a
  request is addressed to one member or to the whole network, not to a region.
- **The request code in the header** (`PR-26-00318`). Codes are assigned by the server on save;
  nothing is drawn before then.
- **The job's vehicle, plate and «requested by» in the subtitle.** The page is not opened from a
  job card (nothing links here with a job), so the job code and vehicle are fields to fill in.
- **«In-stock lines are reserved to the job immediately».** Nothing here reserves stock.

#### Differs from the board, deliberately

- **«Confirm request», not «Confirm & send».** `server/drizzle/0024_parts_network.sql` sets out
  that no transport to another organization exists: the request is this workshop's own record.
  The page says so under the confirm (SALIS has no connection to members' systems and does not
  send the request to them), and the success toast reads «Parts request recorded», replacing the
  former «Request sent to the network». Nothing third-party is called or faked.
- **Urgency and Send to** are kept although the board does not draw them; both are request fields
  the screen already had.

#### Found on the way

- `RequestFields` in `bits.tsx` had only this screen as its consumer; it is removed and
  `URGENCY_OPTIONS` is exported for the page instead. The comment that said the form was shared
  with a «New Request» action on the requests list was wrong (that action navigates here) and is
  corrected.
- Two Arabic overrides lost their only consumer with the old screen («Part Details», «Request
  sent to the network»); both are UI copy, never an API value, and are removed so the
  orphaned-overrides ratchet does not rise.
- `scripts/smoke.mjs` expects «Requested part & availability» on the route now (override appended
  in the shadowing block).

#### Added to the Arabic catalog (PartsRequest)

Fourteen keys in `ar-overrides-2.ts`, Arabic from the board where it writes one: Requested part &
availability, Request quotes from the network, Notes to supplier, the notes placeholder, Confirm
request, Parts request recorded, the members-loading and empty-directory lines, the
recorded-not-sent line, Stock here, the SKU prompt, Checking stock, Stock could not be checked, Not
in our inventory. Parts request, Send To, Needed By, Urgency, In stock, Out of stock and Zone were
already in the dictionary, which wins (P6).

## Screens — Inventory, 2026-11-12

`Inventory{,.Mobile}.dc.html` → `Inventory` at `/inventory`, both compositions. Class A, a reskin.
The board's name and the registry's are the same, so neither `CANVAS_NAME` nor `REGISTRY_ALIAS`
changed; the route is in `OWNS_MOBILE_CHROME`. The screen stays at
`app/src/screens/feature/Inventory.tsx`; the board's pieces (figures, level filter, level chip,
available-against-reorder bar, phone card, open-orders and on-order reads) are in the new sibling
`inventory/stock-list.tsx`. Desktop in a `max-w-[1240px]` column: breadcrumb Dashboard / Inventory
with the session's branch scope opposite, the title «المخزون وقطع الغيار» (the dictionary's
`Inventory & Parts`, which is the board's own Arabic) with the SKU count, «Receive goods», «Add part»
and the one orange action «Reorder low stock», the four figures, the view tabs, then the stock table
with the search, scan, location and level filter in its toolbar. Phone: `MobileSubHeader` (back,
title, low and out counts) over one scroller (view tabs, search, filter, cards) over
`MobileActionBar` (Receive goods, Add part).

#### What turned out to be real

- **Every part, not the first 25.** The screen read `useCollection('parts')` with no page size, so it
  showed the API's default first page (25 rows), and its «Total Parts», low-stock and value figures
  were sums over those 25. It now reads every page (`useWholeCollection`), so the figures, the
  filter counts and the in-browser search cover the whole stock. The SKU count under the title is
  the server's own `page.total` (a one-row page, as Customers and Vehicles count), with «+» when the
  server reports a floor.
- **Stock value.** At cost («بسعر التكلفة · at cost», as drawn) only when every part carries a
  cost the role may see; otherwise at sell price, said so in the context line; otherwise, for a role
  that may see neither, units on hand. The fixtures carry no cost, so a demo build shows sell price.
- **Below reorder point and Out of stock.** Counts over every part, drawn as the board's two orange
  tiles and, as on the board, buttons that set the level filter (`aria-pressed`).
- **Open purchase orders.** The server's own count of orders that are `approved`, `sent` or
  `receiving` (one `filter[status]` read each, the statuses the availability report already treats
  as inbound), with their value when the role may see purchase prices and every open order arrived
  in the one page — never a partial sum — and the units reserved for jobs (`parts.reserved`).
  Shown to a role with `procurement:v`; any other role gets the old «Reserved Units» figure instead.
- **Level filter.** All / Low / Out of stock, each with its count; «Low» includes out, as the
  board's filter does. Low and Out list the worst shortfall first, which is the order the old Alerts
  tab used.
- **«On order».** `GET /inventory/reports/availability` already sums the unreceived quantity of open
  order lines per SKU (`onOrderQty`). Read page by page, it gives the board's «On order» filter and
  its count, and an «On order · n» chip drawn beside the level chip rather than instead of it (a
  part on order can still be out today). A part already on order is not offered «Reorder», as on the
  board. Live only, and only for a role the server tells `onOrderTracked`; otherwise none is drawn.
- **Bin and Location.** The part's `zoneCode` (BLK-004) is the bin column, and the board's Location
  dropdown filters on it, with «Not put away» for parts that have no zone.
- **Available / reorder point with the bar.** `available` (on hand less reserved) over the reorder
  level, the reserved count beside it when there is one, and the bar full at twice the reorder point
  (the board's own arithmetic), blue with headroom and orange once low.
- **Scan.** The existing native `ScanButton` (kind `part`) feeding the search. Off native it renders
  nothing; the search box is the fallback.
- **Actions.** «Receive goods» → `/purchase-orders`, where goods are received against an order
  (the board's GoodsReceipt is per order, `/goods-receipt/:poId`, so it needs an order first).
  «Reorder low stock» → `/parts-auto-reorder`, which evaluates the reorder rules and drafts the
  requisitions. Row «Reorder» → `/parts-network/send-request`, as the board sends it. Each is shown
  only to a role whose `canScreen` admits the target.

#### What the boards draw that the data cannot hold — omitted, not stubbed

- **Category column and filter.** A part has no category.
- **OEM-number and vehicle search** (the placeholder «Part, SKU, OEM #, vehicle»). No field holds an
  OEM number or a fitment; the search matches name and SKU and its hint says so.
- **Arabic and English names per part** (the board's two-line name). A part has one `name`.
- **«3 needed by open jobs»** under Out of stock. Reservations are counted, but nothing joins an
  out-of-stock part to the open jobs waiting on it.
- **«last count 17 Oct»** under the title. No stock-count date is recorded; a count shows up only as
  an `adjust` movement in one part's ledger.
- **The store's name** («مستودع العليا الرئيسي · Olaya main store»). The session holds only a branch
  id, and nothing lists branches by name; the existing branch-scope line is shown there instead.
- **The «Suggestion only» strip** (brake pads run out every 9 days). Nothing computes a consumption
  rate per part on this screen; `Smart-Inventory-Forecasting` is a separate screen and was not read
  into this one.
- **The part-detail link on the name.** `PartDetail` exists (`/parts/:id`), but the row's click is
  the stock ledger, which the whole movement flow and its tests hang on; the ledger's header links
  on to `/parts/:id`. Linking the name would have taken the row's main target away from it.

#### Kept although the boards do not draw them, and removed

Kept as view tabs beside the board's list: By Branch, Transfers, Pricing and Audit — each its own
content (branch shelves, the transfer ledger, price and margin, the reconciling audit). The board
draws none of them and replaces none of them. Removed: the Alerts tab (it is now the «Low» filter,
same rows, same order) and the Auto-Reorder tab (it only pointed at Parts Auto-Reorder, which
«Reorder low stock» now opens). The eight Arabic entries only those two tabs used were pruned
(`ar-supplement.ts` 1, `ar-overrides-1.ts` 4, `-2` 1, `-3` 2); the orphan ratchet would otherwise
have risen by two and the supplement rule failed on one.

#### Found on the way

- **`useWholeCollection` is invisible to the registry's data-source detector.** `SEAM_CALL` in
  `build-registry.mjs` does not list it, so a screen that reads only through it reports no
  `dataSource`. Adding it was tried and reverted: it correctly credits `Odoo-Import` and
  `ChartOfAccounts` too, and `Odoo-Import` then fails `loadingStateMissingOnDataBacked` (0 → 1) —
  rightly: it dry-runs an uploaded chart against `chart.data ?? []` with no loading or error state,
  so a dry run started before the chart arrives compares against an empty chart. Not fixed here
  (out of scope). This screen's `dataSource` comes from its one-row `usePagedCollection('parts')`
  count, which is a real read, not a marker.
- **`AppShell` no longer gives a screen its own phone chrome.** On this tree
  `components/shell/AppShell.tsx` always draws its own `MobileHeader` and no longer reads
  `ownsMobileChrome` or provides `useMobileNav`, so every ported screen's phone view shows the
  shell's header above its own `MobileSubHeader`, without the sub-header's menu opener. The
  quadrant test «owns its chrome» fails identically for `Vehicles` (3 header buttons where 1 is
  expected), so this is the shell, not this port.
- **The entry chunk is over budget.** `check-bundle` (not a `gates` link; CI runs it) reports the
  entry at 313.7 kB against 300 kB on this tree. This port adds only the `'/inventory'` member of
  `OWNS_MOBILE_CHROME` to the entry; the screen and its Arabic are in lazy chunks.

#### Tests

- `tests/inventory-screen.test.tsx` — six tests rewritten where the board changed the layout: the
  Overview columns are now «Available / reorder point» and «Bin»; the Alerts test is the «Low»
  filter with the same assertions (every low part, no healthy part) plus the worst-first order; the
  Auto-Reorder pointer test is «Reorder low stock» linking to `/parts-auto-reorder`; the tab-panel
  test uses Pricing; the Arabic test reads the new heading and the Pricing tab; the 390 px
  shortfall test is the card's available / reorder text and bar. Added: the figures count and filter,
  and Reorder shown only on a low part. No assertion was weakened; 42 pass.
- `tests/inventory-port.test.tsx` (new, 8) — on order absent without a reader and when the server
  says untracked; every availability page read, the chip, the filter and Reorder withheld for a
  part on order; the location filter; the value figure's at-sell-price and units-on-hand cases;
  breadcrumb and title; the phone header's counts.
- `app/e2e/quadrants/Inventory.spec.ts` (new).

**Verified here:** `npm run registry`; `check-design-coverage --verbose` shows `✓ Inventory`;
`npm run gates` exit 0 (ux-ratchet OK, i18n 7,328 of 7,328, tokens 0 forbidden / 3 inline);
`lint:css` and `lint:a11y` clean; `npm run typecheck` clean; vitest on the six inventory suites,
route-smoke, the i18n and Arabic-coverage suites, ux-states, app-shell, icon-registry,
read-empty-states and route-shells — 443 passed; `SALIS_BUILD_KIND=demo npm run build` exit 0 and
the new arbitrary utilities grepped present in `dist/assets/*.css`. Quadrant run: 24 of 28 passed;
the 4 failures are «owns its chrome» in each quadrant, the shell finding above. (The installed
Playwright browser is `chromium_headless_shell-1243` and this Playwright asks for `-1234`; the run
used a symlink `/opt/pw-browsers/chromium_headless_shell-1234` → `-1243`, left in place.) **Not run:** the full
`npm test`.

#### Added to the Arabic catalog (Inventory)

Seventeen keys in `ar-overrides-3.ts`, Arabic from the board where it writes one: Below reorder
point, Show list, At cost, reserved for jobs, Committed to open jobs, Purchase orders could not be
loaded, Reorder, available, Filter by stock level, Not put away, Part name or SKU, Receive goods,
Reorder low stock, Request from network, Bin, Available / reorder point, and the no-match hint.
Inventory & Parts, Stock Value, Low, Out of stock, In stock, On order, Location, All locations,
Open purchase orders and SKUs were already in the dictionary, which wins (P6).

## Screens — PurchaseOrder, 2026-11-12

`PurchaseOrder{,.Mobile}.dc.html` → `PurchaseOrder` at `/purchase-order`, both compositions. Class
A, a reskin. **Identity, checked first:** the registry entry `PurchaseOrder` (module
`procurement`) is declared by the `procurement` barrel (`screens/domains/procurement.ts`) as
`network/ProcurementPurchaseOrder.tsx`'s `PurchaseOrder`, and `routes/index.tsx` loads it from that
barrel. The board's name and the registry's are the same, so neither `CANVAS_NAME` nor
`REGISTRY_ALIAS` changed. The route is in `OWNS_MOBILE_CHROME` (inert while `AppShell` keeps its
phone header; added for consistency with the earlier ports). The screen stays in
`ProcurementPurchaseOrder.tsx`; the board's pieces (section shell, qty stepper, lines table and
phone rows, summary rows, ceiling note, stock alert) are in the new sibling
`purchase-order/board.tsx`. The supplier's facts are the shared `parts/supplier-facts.tsx`.

Desktop in a `max-w-[1240px]` column: breadcrumb Inventory / Purchase Orders, the title «أمر شراء ·
Purchase order» with the below-reorder chip, the line that the number arrives on save, the parts
`WorkflowStepper` at stage three, then the board's two columns: supplier and dates, «البنود · Order
lines» and the stock alert (left); «Summary», the ceiling note, Raise Order (the one orange
action) and Save Draft (right). «Approval & Receiving» (the existing `OrdersPanel`) runs full width
below. Phone: `MobileSubHeader` (back to Inventory, «3 of 4»; the menu opener is the tablet gate's),
the four-segment `StageProgressBar`, one scroller (supplier card, lines with the 44 px stepper, VAT
and total, ceiling note, stock alert, approvals), `MobileActionBar` with Raise Order and Save Draft.

#### What turned out to be real

- **The qty stepper.** − / qty / + on every line, on desktop and phone (`aria-live` on the
  quantity, translated `Decrease quantity · <part>` / `Increase quantity · <part>` names). The
  quantity stops at one: an unwanted line is removed, not ordered at zero. Amount and the totals
  move with it.
- **On hand.** The part's stock when the line was added (`DraftLine.stock`), orange at or under its
  reorder point.
- **Subtotal, VAT 15 %, Total.** `poTotals` over the lines in integer halalas, labelled a preview:
  the server sums the order from its lines on save (`purchaseOrderTotals`).
- **«Needs approval».** The board's orange note, for the threshold the app has: the raiser's own
  approval ceiling (`approvalLimit(role)`), which the server re-checks on approve. The board's fixed
  «Above SAR 1,000 → branch manager» is not a rule anywhere in the code.
- **Supplier block.** The supplier picker (with «Add», `SupplierModal`), and under it the chosen
  supplier's contact, phone and e-mail (the supplier row) and its VAT number, district and city
  (its partner, `GET /partners/:id`, readable on `procurement:v`) and, for a role with
  `accounting:v`, its payment term by name (`paymentTerms`). Shown only when recorded.
- **Expected.** The order's `expectedDate`, a required date field as before; the order date is today.
- **`?supplier=<id>` preselects the supplier** — new, so that the Suppliers board's «New PO» lands
  with its supplier chosen.
- **Suggestion strip.** Drawn as the stock alert: parts at or under reorder, each with «Order»
  adding a line at the shortfall. That is the real basis of the board's suggestion; the sentence
  itself (same supplier, one delivery run) is not, see below.

#### What the boards draw that the data cannot hold — omitted, not stubbed

- **The order code, «Draft» chip, «from RFQ-…» and «for JC-…» in the header.** This screen builds a
  new order; codes are assigned by the server on save (`nextCode('PO')`). A purchase order has a
  `requisitionId` but no quotation or job-card reference, so neither link can be drawn even for a
  saved one. The board is a saved draft; the app's draft is edited only through
  `PATCH /procurement/purchase-orders/:id`, which no screen opens yet. *Owner question: should
  `/purchase-order?id=` open a saved draft for editing (the route exists server-side)?*
- **«Deliver to» (Olaya main store / Malaz branch).** An order is raised into the caller's branch
  (`branchId: principal.branchId`); the create body has no destination and nothing lists branches
  by name to a client.
- **«Terms: Net 30» as an order field.** The order carries no term; the supplier's partner term is
  shown under the supplier instead, to a role that may read it.
- **The per-line «1 for JC-26-04181» chip.** An order line has no job reference.
- **The suggestion sentence** (front pads and plugs, same supplier, one trip). Nothing relates a
  part to a supplier's catalogue.
- **Print.** Nothing exists to print before the order is saved, and the branded document engine
  (`server/src/branding/assemble.ts`) has no purchase-order kind.
- **«Send to supplier» / «Send for approval».** Nothing transmits an order to a supplier;
  `place: true` only stamps `orderedAt` and the order stays a draft until approved. The CTA keeps
  the screen's «Raise Order».

#### Kept although the boards do not draw them

Edit and Remove per line, the line modal («Add Item»), «Add» supplier, the order date, the
segregation-of-duties note, the read-only and no-API notices, and «Approval & Receiving» (approve
within the ceiling, receive by line id) — the screen's existing lifecycle.

#### Found on the way

- The registry's empty-state detector reads the screen's own file, so the lines' empty state is
  built in `ProcurementPurchaseOrder.tsx` and passed into `LinesTable` / `LineRows`.
- `tests/procurement-screens.test.tsx`: the two «Order» clicks now name the part
  (`Order · <part>`), the stock-alert buttons' new accessible names; assertions unchanged.
- `scripts/smoke.mjs`: `/purchase-order` expects «Purchase order» (override in the shadowing
  block); the generated «PurchaseOrder» only matched by accident inside «Purchase Orders».

#### Added to the Arabic catalog (PurchaseOrder)

Three keys in `ar-overrides-3.ts`: Order lines («البنود», the board's), Decrease quantity, Increase
quantity. Purchase order, Purchase Orders, Summary, Subtotal, VAT (15%), Total and the rest were
already in the dictionary, which wins (P6).

## Screens — Suppliers, 2026-11-12

`Suppliers{,.Mobile}.dc.html` → `Suppliers` at `/suppliers`, both compositions. Class A, a reskin.
**Identity, checked first — and the brief's premise was half right.** `/suppliers` has a generic
definition (`feature/definitions/operations.ts`, id `068`), but the route does not render it: the
`parts` barrel declares `Suppliers: SuppliersList` (`screens/parts/SuppliersList.tsx`), and the
feature-map route loop renders an owned component ahead of the kit (`routes/index.tsx`, «a domain
that has built the real screen outranks both the kit and the placeholder»). So the screen reskinned
is `SuppliersList`, and the definition is left in place, as Staff, Reviews, Leave and Payroll left
theirs. The names match, so neither alias map changed; `designSource` comes from `PORTED.json`
through the feature-map branch of `build-registry.mjs`, as for Reviews. The route is in
`OWNS_MOBILE_CHROME`. The board's pieces (figures, scorecard row, detail panel, the two report
reads, «New supplier») are in the new sibling `parts/suppliers-board.tsx`.

Desktop in a `max-w-[1240px]` column: breadcrumb Inventory / Suppliers, the title with «Supplier
bills» and the one orange action «New supplier», the figures, the search, then the scorecard
(left) and the selected supplier (right). Phone: `MobileSubHeader` (back to Inventory, «n Active»;
the menu opener is the tablet gate's) over one scroller (figures 2-up, search, the name-and-status
scorecard, the selected supplier) and `MobileActionBar` with «New supplier» for a role that may add
one (the board draws no action bar; the desktop's orange action needs a home on the phone).

#### What turned out to be real

- **The directory.** `GET /procurement/suppliers`, searched on the server (`q` over code, name,
  Arabic name, contact) at the page-size ceiling, sorted by name — not filtered in the browser over
  the first page, which is what the screen did before. «n of N shown» when the server holds more.
- **Active, and «+ n inactive».** The server's `page.total` for one-row pages, unfiltered and
  `filter[status]=active`; the inactive count is their difference, shown only when neither total is
  a lower bound.
- **Payables and Overdue bills** (the orange tile). `GET /accounting/payables/summary`:
  `outstandingHalalas` with the open-bill count, and `overdueHalalas` with the count of bills in
  the past-due buckets. Live only, `accounting:v` only; the query key is Accounts Payable's, so a
  payment there refreshes it here.
- **Avg lead time.** `GET /procurement/reports/summary?from=<1 Jan>`: `leadTime.avgMinutes`
  (ordered → received on orders received this year), as days to one decimal. Live, staff-scoped
  (`procurement:v`; the server refuses a supplier or customer session, and the screen does not ask).
- **Scorecard: lead time, orders, purchases this year.** The same report's `bySupplier` (committed
  orders from approval onwards, VAT-inclusive) and `leadTime.bySupplier`, matched on the supplier's
  ULID. A supplier with nothing on the report shows a dash. Spend is hidden from a role with
  `Supplier purchase price` redacted. Without the report the scorecard draws only the name and
  status columns.
- **The selected supplier.** Both names, the code (to the partner form, `?supplier=<code>`),
  status, contact, phone, e-mail, the partner's VAT number, district and city, its payment term
  (`accounting:v`), and four tiles: lead time, orders, purchases, and «Received this year» (the
  lead-time sample, so the average is never read without its size).
- **«New PO».** To `/purchase-order?supplier=<id>`, which now preselects it; shown to a role with
  `procurement:c` that may open the screen, for any supplier (the server raises an order against an
  inactive one too, so the board's tiers are not turned into a rule here). **«Bills»** to
  `/accounts-payable` for a role that may open it. **«New supplier»** is the purchase order
  screen's `SupplierModal` (`POST /procurement/suppliers`), live only.

#### What the boards draw that the data cannot hold — omitted, not stubbed

- **On-time delivery % and «Below target 3 months running».** An order has `expectedAt` and
  `receivedAt`, so on-time is derivable, but no route aggregates it; computing it in the browser
  would mean reading every order. *Owner question: add an on-time share per supplier to
  `GET /procurement/reports/summary` (`received_at <= expected_at + 1 day`)?*
- **Price index (100 = market).** No market reference price is recorded; the report says
  `savingsTracked: false` for the same reason.
- **Returns rate.** No return to a supplier is recorded: the stock ledger's `return` movement is a
  customer return (`packages/contract/src/entities/part.ts`) and carries no supplier.
- **Preferred / Watch tiers.** A supplier is `active` or `inactive`; the chip shows that.
- **Categories** («Toyota · Hyundai · Brakes»). No column; the row shows the code instead.
- **«المتحدة · 3 أيام» under Overdue bills** (the worst supplier and days late). The payables
  summary is not grouped by supplier; the count of past-due bills is shown.
- **«Last 6 months».** The window is the calendar year, the one range the scorecard's «this year»
  columns and the lead-time figure share.
- **The suggestion strip.** No recommendation source.
- **«Bills» filtered to the supplier.** `Accounts-Payable` takes no supplier parameter; the link
  opens the whole bill list.

#### Kept although the boards do not draw them, and removed

Kept: the search, the code link to the partner form, and «Accounting» (the partner card in a
drawer), now a button in the detail panel rather than a row click. Removed: the «Total Suppliers»
tile (the Active tile carries both counts) and the five-column table, replaced by the scorecard.

#### Found on the way

- `build-registry.mjs` credits `requisitions` and `purchaseOrders` to any file that calls
  `procurementApi()`. «New supplier» needs it only to create a supplier, so the call lives in
  `suppliers-board.tsx` (`useNewSupplier`), and the registry's `dataSource` stays `suppliers`.
- `useRecord` with no ref reads the list's first row; `SupplierFacts` mounts its partner and term
  reads only with an id, so a supplier without a partner never shows someone else's VAT number.
- The demo build's supplier fixture is empty, so the quadrant sweep sees the empty state; the
  scorecard and the panel are proved by `tests/component/suppliers-port.test.tsx`.
- **`text-on-navy` emits nothing** (PLAN §6, the first trap). No colour key is named `on-navy`, so
  the class is silent in the built CSS, and a menu opener carrying it inherits the page's text
  colour on the navy sub-header: dark on navy in the light theme. Both ports use `text-white`, as
  `Inventory` and `PartsQuotes` do. The same class sits on 24 other screens' phone menu openers
  (Templates, Settings, the claims, fleet and customer boards among them); not changed here, out
  of scope, and reported.

#### Tests

- `tests/component/suppliers-port.test.tsx` (new, 12): breadcrumb and title; active and inactive
  from the server's totals; payables, overdue and lead time from the two summaries; the scorecard
  row's figures and dashes; the panel's partner VAT number and address and «New PO» href; selection;
  server search and no-match; loading (the directory read held open); empty; error with retry; a
  supplier session reads no report; phone.
- `tests/purchase-order-port.test.tsx` (new, 8): title and stepper; empty lines; the qty stepper
  moving amount and total and stopping at one; `?supplier=` preselect with contact; loading and a
  failed parts read with retry (`repository.parts.list` held open, then rejected); a role without
  `procurement:c`; phone stage bar and action bar.
- `tests/component/vendor-bill-view.test.tsx` (the `?supplier=` partner form) passes unchanged.
- `app/e2e/quadrants/PurchaseOrder.spec.ts` and `Suppliers.spec.ts` (new).

#### Added to the Arabic catalog (Suppliers)

Fifteen keys in `ar-overrides-3.ts`, Arabic from the board where it writes one: New supplier,
Scorecard («الأداء»), Payment terms, Overdue bills, Purchases this year, New PO, Orders this year,
Received this year, open bills, bills past due, the lead-time context line, the two read-failure
lines, and the two empty-state descriptions. Suppliers, Active Suppliers, Avg Lead Time, Payables,
Supplier bills, No suppliers found and No suppliers added yet were already in the dictionary, which
wins (P6).

## Screens — InspectionTemplates, 2026-11-21

`InspectionTemplates{,.Mobile}.dc.html` → the new screen `InspectionTemplates` at
`/inspection-templates`, both compositions. Class B, a screen that did not exist: nothing rendered
these boards and no `SCREEN_MAP.md` row names them, so the registration is a hand-add — `screens.ts`
(route, purpose, `hasMobile: false`) and `rbac.ts` (`SCREEN_MODULE` → `jobcards`), each with the
header note `port-design-data.mjs` refuses to regenerate over, plus the `workshop` arm of
`SURFACE_RULES` in `build-registry.mjs` so the row is owned by 08 and not the `admin` default.
`hasMobile` is **false** although the Mobile board exists: the flag means
`project/<name>.Mobile.dc.html` is in the handoff bundle, and `build-registry.mjs` writes that path
verbatim into `designMobileSource`, so a true here would have claimed a file that is not there.
Canvas boards reach the registry through `PORTED.json` instead, which is the line added here.
Barrel (`screens/domains/workshop.ts`), `lazyBarrel()` (`routes/index.tsx`) and the
`EXPECTED_TEXT` row in `smoke.mjs` complete the chain; the registry-wide axe sweep needed no edit.

Desktop: the trail Dashboard / Inspection templates, the title with its English reading and the
line «فحص 60 نقطة · {{ count }} بنود معروضة», one white header action («Repair guides»), then the
sections column — a card per section, the point's label with its key under it, a photo-required
switch on each — the add-item card with the section select, the 48px field and the page's single
orange «حفظ القالب · Save», and the Templates rail with the selected row in blue tint behind a 2px
blue line and «+ قالب جديد · New» under it. Phone: `MobilePageHeader` over the same column, with no
header action — the Mobile board's header is a back link and the two-line title, nothing else.

**No new server surface.** `checklist-templates` was already a writable generic collection
(`server/src/registry-workshop-ops.ts`) gated on `jobcards`, with `itemCount` computed by the writer
and a CHECK in 0042 refusing a row where the count and the array disagree; the contract already
carried `checklistTemplateCreate` / `checklistTemplateUpdate`, key uniqueness and the 60-point cap.

#### What turned out to be real

- **The templates.** `GET /workshop/checklist-templates` through `usePagedCollection` at the
  page-size ceiling, so the rail is the whole set and not a first page. The demo build serves it
  empty (the tables are new in 0042 and no fixture rows were invented), so the empty composition is
  what a fresh tenant sees and what the quadrants sweep.
- **The photo-required switch.** A new optional `photoRequired` on the item, in the contract
  (`packages/contract/src/entities/workshop-ops.ts`) and the row (`rows-blk013.ts`). No migration:
  `items` is jsonb and its only CHECK constrains the array and its length, never an element's keys.
  Absent means not required, so templates written before the field keep their meaning.
- **The grouping.** `section` / `sectionAr` on the item, the same way — a label the author types,
  not a key. Points with none collect under one named group («بدون مجموعة · Ungrouped»), which is
  every template written before the field existed, and first appearance fixes the order so the
  author's own sequence survives a round trip.
- **One save over the whole template.** The board draws a single orange action, so a flipped switch
  and an added point are both pending until it is pressed; the edit buffer is null until something
  is touched, which is what makes the disabled state honest. `itemCount` is left to the writer.
- **Create.** The board draws a bare «+ New», but `checklistItems` refuses an array shorter than one
  («a checklist needs at least one point») and 0042 ties `item_count` to its length, so the button
  opens the smallest form the server will accept: the name and the first point together. It is in
  the empty state as well as the rail, or the first template could never be made.
- **The saved line.** «✓ حُفظ القالب · يسري على الفحوص الجديدة فقط» — not a flourish: a checklist
  copies the template's points when it starts, so a template edited now changes nothing already
  walked. Drawn through `SuccessState`, the product's own polite live region and the surface
  `build-registry.mjs` reads, in a `blue` tinted card — the board's `#E3EEFD` / `#C4D9F8` / `#0A4FB8`
  is exactly `blue-tint` / `blue-tint-border` / `blue-ink`, in both themes.
- **Who may change it.** `jobcards` `e` for the switches, the add-item form and save; `c` for a new
  template. A role with view only (qc, parts, accountant, call centre) reads the points and is told
  so once, by `ReadOnlyNotice`, instead of discovering it at a dead control.
- **Reachability.** `VehicleChecklist` gains the inbound link, so the screen is not a route only a
  typed URL finds. `LINK_BUTTON` moved from `ServiceTemplates` into `OpsKit` and is shared rather
  than copied.

#### What the boards draw that the data cannot hold — omitted, not stubbed

- **The per-item blank rate** that closes the right rail: «بند "سماكة الفحمات الخلفية" يُترك فارغاً
  في 22% من الفحوص». That is one point's unanswered share across every checklist ever walked.
  `GET /workshop/checklists/summary` returns org-wide totals only, and `tallyChecklist` counts a
  whole checklist's unanswered points, not one point's across many; computing it means grouping the
  `answers` jsonb of `vehicle_checklists` by key, which is an analytics endpoint and not this
  screen. Nothing on the page states a percentage, and a test asserts that. *Owner question: add a
  per-key blank share to the checklists summary?*
- **The descriptor under each label** («{{ i.kind }}»). A point has no kind and there is nothing for
  one to vary over — `checklistResult` is `pass | fail | na` for every point alike. The slot carries
  the point's `key`, which is real, is what a recorded answer is matched to, and is the thing an
  author needs to see before renaming a label.

#### Declined, with the reason recorded

- **Composing the bilingual chrome pairs through `tPair`.** `CHROME_PAIRS`
  (`app/src/data/chrome-pairs.ts`) is documented as chrome-only — nav, stage names, recurring table
  headers — and 5 screens of some three hundred use `tPair`. The board's pairs here are a page
  title, section headings and field labels; they go through `t()` and the Arabic catalog like every
  other screen's, and the English reading under the title is `PageHeader`'s own `titleEn` slot.
- **Field-level validation messages on the create form.** There is no rule beyond non-empty — the
  contract's own constraint — and the disabled button already expresses it. The failure message that
  does exist is the server's refusal, in `role="alert"` and orange ink.
- **The `Toggle` knob's white fill in dark mode.** Real, but not this screen's: it is the shared
  component's, on all 27 screens that import it, so a fix here would have been a one-screen override
  of a system control. Raised with the owner, who took it, and it is a separate commit against the
  component rather than against this board. The first fix was a guess — `--text-heading` under
  `.dark` — made before anyone had read the boards' own style kit. **The kit settles it:** every
  artboard carries the same `knobS`, and its value is `--surface-card` in whichever theme the board
  is drawn in (white on the light boards, the dark card surface on all 143 `.Dark` ones). The knob is
  `bg-card` now, which is that rule in one class and is the design rather than an inference.
  *Owner question: the design's dark knob is about 1.5:1 against the off track and 2.8:1 against the
  blue on track, both under the 3:1 WCAG 1.4.11 asks of a control's state. Taken as drawn, because a
  brighter knob is a design-system decision and not a screen's to make — should the dark knob or the
  dark off track be lightened?*

#### Tests

- `tests/component/workshop-inspection-templates.test.tsx` (new, 8): the empty state still offering
  the first template; a role without `c` seeing no create action; the points grouped into their
  sections with the key under each label and one switch each; no percentage anywhere on the page;
  save dead until a switch moves; a typed point keyed from its label (`handbrake-travel`) into the
  chosen section; a view-only role reading with every switch disabled and no form; and an Arabic
  session drawing the author's own `nameAr` / `labelAr` while a point they never translated keeps
  its single label.
- `app/e2e/quadrants/InspectionTemplates.spec.ts` (new): both compositions in all four theme ×
  direction quadrants — the trail, one h1 and the board's one header action; that action reaching
  `/ar-repair-guide`; the empty composition's control count with no switches, no rail and no
  percentage; the create form opening at two fields and refusing an empty submit; no sideways
  overflow at 1280 or on a 390×844 phone; the desktop header absent at phone width; theme and
  direction mirroring from the seeded session.
- The whole app suite passes with the new screen and the `VehicleChecklist` link in place.

The port was read back against both boards before this entry was written, and fourteen differences
were corrected first: three utility classes that do not exist in `tailwind.config.js`
(`bg-salis-blue-tint`, `text-danger`, `bg-surface`), five cards with no padding (`Card` pads only
through `padded` / `dense`), the rail's solid navy selection where the board tints, `breadcrumbs`
where the board draws the plain `breadcrumb` trail, the missing `titleEn`, the phone's extra header
action, two busy labels that were not dictionary keys («Saving» / «Creating» for «Saving...» /
«Creating...»), a 44px field where the board draws 48, a hand-rolled `<select>` beside a product
`Input`, and a save button carrying a glyph the board's does not.

`InspectionTemplates.Dark.dc.html` and `InspectionTemplates.Mobile.Dark.dc.html` were then read as
well, and they are the same composition: strip the inline styles and the dark board differs from the
light one only in its title, its sibling hrefs and whitespace. So the dark quadrants need no separate
region, and the CSS variables are the whole mechanism. Their style kit also confirms, value for
value, two of the fixes above — the selected rail row (`radioS` on dark: the dark blue tint, the dark
blue ink, a 2px blue line; off: the card fill, heading ink, a 1px border) and the switch track
(`togS`: the brand blue on, `--border-default` off, in both themes).

#### Added to the Arabic catalog (InspectionTemplates)

21 keys in `ar-overrides-3.ts`. The board writes most of them itself, Arabic first, and those are
taken verbatim: «قوالب الفحص», «صورة إلزامية», «حفظ القالب», «حُفظ القالب», «يسري على الفحوص
الجديدة فقط», «بنود معروضة», «إضافة بند», «اسم البند», and the «مثال: صوت عند الفرملة» placeholder.
Composed here in the same register: Ungrouped («بدون مجموعة»), Add item to, Template name, First
point, the other placeholder, the empty state and its description, the loading and error lines, and
the two save failures — these are the ones worth a native read. `Item`, `Section`, `Templates`,
`Template`, `Add`, `Cancel`, `New template`, `Dashboard` and `Repair guides` were already in the
dictionary, which wins (P6). `checklist points` is its own key («بنود», the board's count word, the
same word as the «البند · Item» column it heads) rather than the shared `points`, which carries
«نقاط» for the loyalty screens and must not move.

## Screens — SettingsRoles, 2026-11-21

`SettingsRoles{,.Mobile}.dc.html` → the existing screen `RolesPermissions` at `/roles-permissions`,
both compositions. Class C, two boards over one screen: the registry already pointed at
`project/RolesPermissions.dc.html`, and the owner settled on 2026-11-21
(`NET-NEW-SCREENS-DECISION.md` §S) that this screen carries the workshop board rather than
`settings/RoleManagement.tsx`, which is a roles table and where building the matrix a second time
would have been duplication. The `RolesPermissions ↔ SettingsRoles` pair was already declared in
both directions — `CANVAS_NAME` in `build-registry.mjs` and `REGISTRY_ALIAS` in
`check-design-coverage.mjs` — and inert until `PORTED.json` named the screen. This commit names it,
so the row's `designSource` and `designMobileSource` now point at the two workshop boards.

What the board changes about the screen: the chip row that selected a role is gone and the board's
right rail takes its place — a `radiogroup` of roles, each row carrying the current language's name
over the other, the selected one in the blue tint behind a 2px blue line — and the page becomes the
board's two columns, the stats, matrix and hidden-field cards on the left and the rail on the
right, under the trail «الإعدادات / الصلاحيات». The chips were a toolbar; the board draws a list,
which is also the control a screen reader moves through with the arrow keys.

The rail carries the whole compiled role set, fifteen, where the board draws seven. The board says
as much itself in its subtitle — «14 دوراً متاحاً في النظام، 7 مستخدمة هنا» — so the seven are the
ones it had staff for, not the ones that exist. The split it implies is a staff count, and it is
omitted for the same reason as the rail's «N مستخدم»: see below.

#### What turned out to be real

- **The matrix.** `PERMS`, 38 enforced modules × 6 actions, read for the selected role. It is
  compiled from `packages/contract/src/rbac.ts` and the server re-checks the identical rules on
  every request, which is why `build-registry.mjs` classifies this screen as `staticMatrixContent`
  rather than data-backed. That classification is the reason several regions below are omitted.
- **The role's own facts.** Data scope, the approval ceiling in SAR (`ROLES[].limit`, with
  «Unlimited» and «No approval rights» for the null and zero cases) and the field rules hidden from
  the role, all from the same compiled table.
- **The tenant's own policy, above the matrix.** `AccessPolicyPanel` is server-backed —
  `GET/PUT /admin/access-policy`, the per-user grants and the staff list — and is where a tenant
  actually changes what a person may do. It renders disabled with a stated reason on the fixture
  build. `AdminIpAllowlistPanel` sits beside it. Those four endpoints are this row's `dataSource`.

#### What the boards draw that the data cannot hold — omitted, not stubbed

Each is a control over something this product decides at build time, so drawing it would be an
authorization control that changes nothing — worse than absent, because an administrator would
believe it had taken effect.

- **The matrix's editable cells and «حفظ التغييرات · Save»** (the board's cells are `aria-pressed`
  buttons over a dirty buffer, with a «✓ {{ doneLine }}» banner on save). Role grants are not
  runtime data: changing what the matrix shows is a contract change and a regeneration. What a
  tenant can change per person is the panel above. The matrix stays a reader, and a test asserts
  the table holds no buttons and nothing `aria-pressed`.
- **«حد الخصم بدون موافقة · Discount limit»** — the board's radio row of percentage ceilings with
  «لا يوجد» for none, saved with the matrix. Nothing in the contract, the server or the app records
  a per-role discount authority, and nothing enforces one: estimates and invoices carry
  `discountHalalas` with no role ceiling anywhere in their write path. The role table's own `limit`
  is a different quantity — an approval ceiling in SAR, static, and read on this page under
  «Approval limit». A saved percentage no write path consults would tell an administrator discounts
  are capped when they are not. *Owner question: add a per-role discount ceiling, with its
  enforcement point, or drop the region from the board?*
- **«+ دور جديد · New role».** The role set is compiled too; a role created at runtime is one no
  server check knows about.
- **The «اقتراح فقط · Suggestion only» card** — «مستشاران يطلبان اعتماد خصومات 7-8% يومياً تقريباً.
  رفع الحد إلى 10% يوفّر 11 طلب موافقة أسبوعياً.» It advises on the ceiling that does not exist, and
  the numbers behind it are per-role approval-request analytics no endpoint computes. Both halves
  would have had to be invented.
- **The rail's user count («N مستخدم») and the subtitle's «7 مستخدمة هنا».** The staff rows that
  would answer either are read on a live build by `AccessPolicyPanel`, not here; reading them here
  would make this screen data-backed and overturn the registry's reasoning above. The rail carries
  each role's two names and no number.

#### Declined because this product contradicts it

- **«المالك يملك كل الصلاحيات ولا يمكن تقييده · The owner always has full access.»** In `PERMS` the
  owner is not a superset of the other roles: the accountant holds create, edit and delete on
  `accounting`, the call-centre agent the same on `callcenter`, and the receptionist create, edit
  and export on `kiosk`, none of which the owner has. Printing the board's reassurance would state a
  guarantee the matrix underneath it denies, and the matrix is what the server enforces.
  *Owner question: is the owner's missing write on accounting, callcenter and kiosk deliberate
  separation of duties, or a gap?*

#### Deviations from the board, recorded rather than silently taken

- **The h1 stays "Roles & Permissions"** where the board writes «المستخدمون والصلاحيات · Users &
  roles». The nav label (`src/data/generated/nav.ts`) and the smoke suite's `EXPECTED_TEXT` row for
  `/roles-permissions` both say Roles & Permissions, and renaming the page would split the screen's
  name from the thing a user clicks to reach it. The board's own wording is a heading, not a route.
- **The phone composition keeps the shared `PageHeader`,** trail included, where the Mobile board
  draws a back link and the two-line title alone. Every sibling admin screen renders the same
  header in both compositions, and the mobile app bar already supplies the back affordance; a
  one-screen exception would be inconsistency, not fidelity.
- **Six action columns where the board draws four** (view, create, edit, approve). Six — delete and
  export as well — is what `PERMS` enforces, and this screen's whole job is to answer who can do
  what. The board sampled the columns; the page cannot.

#### Tests

- `tests/component/settings-roles-board.test.tsx` (new, 6): the rail as a radiogroup of all fifteen
  compiled roles with the advisor selected first and both names on the row; the matrix subhead and
  the stats following the rail; the table holding no buttons and nothing `aria-pressed`; no
  discount text and no new-role control, with the real SAR ceiling still read; the Arabic session
  leading with the Arabic name; and the Settings trail with one link and one `aria-current` crumb.
- `app/e2e/quadrants/SettingsRoles.spec.ts` (new, 7): both compositions in all four theme ×
  direction quadrants — the trail, the h1 and the rail; one role checked at a time with the table's
  height unchanged as the role moves; the read-only matrix; the five omitted regions absent in both
  languages and no percentage ceiling anywhere; no sideways overflow at 1280; and on a 390×844
  phone the table replaced by the per-module rows with the same rail below it and the same regions
  absent.
- `tsc`, the gates, both lints, and the screen's existing suites (`route-smoke`,
  `platform-admin-identity`, `rbac`, `access-policy-panel`) pass with the new composition: 355
  cases.

#### Arabic

No new dictionary keys. The rail's heading and label go through `t('Roles')` and `t('Role')`, both
already in the catalog, and `check-i18n` covers 8,887 of 8,887 literals. The role names themselves
come from the compiled table's own `ar` field, which is what the board draws.

The design-port ledger falls 25 → 24: 48 of 72 screens ported and swept.

## Screens — Inbox, 2026-11-21

`Inbox{,.Mobile}.dc.html` → the existing screen `Inbox` at `/inbox`, both compositions. This is the
review the owner's note asked for rather than a build (`NET-NEW-SCREENS-DECISION.md` §S: the screen
is already built and belongs in the review queue). It carried both `// Design:` headers already,
but was never named in `PORTED.json`, so its registry row still had `designSource: null` and the
coverage gate counted it owed. The read-back below was done against all four boards; what it found
is in this commit, and the row now points at the two workshop boards.

#### What the boards draw and the screen already had

The trail «لوحة التحكم / المحادثات»; the title over its one-line summary; the thread with inbound
and outbound bubbles and their times; a composer whose send is dead while the draft is empty, as
the board draws it; the context card — the customer with their phone, «اتصال» as a real `tel:`
link, the job-card chip through to `JobCardDetail`, the vehicles with their plate tags; and the
conversation column with a filter above rows of name · time · channel · preview. Three stores back
it, each gated: `chat_threads` / `chat_messages` on `callcenter`, the portal thread
(`GET/POST /crm/portal-messages`) on `crm`, and `callLogs` with the follow-up queue. A call is a
record, not a thread, so it has no composer; a channel the role cannot read is left out rather than
shown failing, and one the server refuses says so.

#### What the read-back changed

- **Email is named among the channels that cannot be received.** The boards draw five
  conversations and one of them is email — «بريد · أمر الشراء لعرض الفحمات مرفق». The screen's
  notice named WhatsApp and SMS only, and email is in exactly the same position:
  `integrations/email.ts` is transactional SMTP going out, with no mailbox read back, so an emailed
  purchase order would never appear here. Saying two of the three was an omission that read as a
  complete answer. The notice and its Arabic now name all three.
- **The context card answers the board's one-line «who is this» question with facts it already
  has.** The board writes «11 زيارة · رصيد 1,546.75 · يفضّل واتساب»; the card now carries the last
  visit and the lifetime spend, both already on the customer row it fetches, so the line costs
  nothing. The other three facts are below.

#### What the boards draw that the data cannot hold — omitted, not stubbed

- **The unread count on each row** («{{ c.un }}»). Nothing stores a per-staff read state: a chat
  thread carries `status` and `lastMessageAt`, a portal message carries `authorKind`, and neither
  says whether this user has seen it. A badge counting messages would read as "unread" and mean
  "exists". The row carries the status chip instead — «Awaiting reply» when the customer spoke
  last — which answers the same question from data that exists, and a test asserts no bare number
  on the row.
- **The «مميز» tag** beside the customer's name. There is no tier, grade or VIP flag on a customer;
  `type` is individual / company / fleet, a different fact, and promoting it to a badge would
  invent a loyalty scheme.
- **The balance and the preferred channel** in the context line. A customer balance exists only as
  the aging report (`GET /accounting/reports/aging`), gated on `accounting:v` — which owner,
  manager, accountant and superadmin hold and the call-centre agent, advisor and receptionist do
  not, so on this screen it would be a 403 for most of its audience. The preferred channel lives in
  the customer's own notification preferences, whose routes refuse staff outright (403 by design,
  documented in `routes/customer-notification-preferences.ts`, because RLS alone would hand one
  person the whole tenant's switches). The visit count is not a field anywhere.
- **«إرسال رابط الدفع · Pay link» and «إرسال صور الفحص · Photos».** No payment-link path exists
  anywhere in the contract, the server or the integrations, and nothing sends inspection photos to a
  customer. Both would be buttons that do nothing at the moment an advisor has just promised a
  customer something.
- **The three quick replies** that fill the draft. They are literals on the board, and there is no
  message-template store to read them from — `/templates` is document templates (invoice and quote
  layouts), gated on `admin`, which this screen's roles do not hold. Hard-coding them would ship
  three unverifiable promises as one-tap buttons, one of which («سأرسل رابط الدفع الآن») names the
  pay link that does not exist. *Owner question: add a tenant-editable, bilingual reply-template
  store for the inbox?*

#### Deviations from the boards, recorded rather than silently taken

- **The filter is by channel, not by state.** The boards draw «مفتوحة (5) / لي (3) / مغلقة» —
  open, mine, closed. "Mine" has no source: no conversation of any kind carries an assignee. "Open"
  and "closed" mean different things per channel — a chat thread has a status, a portal message has
  none, a call has its own — so one open/closed filter across the three would group rows by a field
  two of them do not have. The port filters by channel, with each channel's own count, and shows
  the state per row instead. *Owner question: give chat threads an assignee, so an agent can filter
  to their own?*
- **The subtitle names what this inbox really holds.** The board writes «واتساب والتطبيق والمكالمات
  والبريد في مكان واحد» — WhatsApp, the app, calls and email. Two of those four cannot be received,
  so the line would promise what the notice beneath it withdraws; the port names chat, the customer
  portal and calls, with the conversation count and how many are waiting on us.

#### Tests

- `tests/inbox.test.tsx` gains an eighth case: no bare unread number on a row (and the status chip
  in its place), no pay-link or photo control, no tier badge, and a composer whose only control is
  the send — the four omitted regions, asserted where a later contributor would add them.
- `app/e2e/quadrants/Inbox.spec.ts` grows from one case to three per composition: the heading,
  direction and overflow it already checked, plus the board's trail, channel radio group and
  conversation heading, plus the omitted regions absent in both languages. Six cases over the two
  compositions, each in all four theme × direction quadrants.

#### Arabic

No new keys. The inbound notice's existing key was reworded in place, in both languages, to name
email alongside WhatsApp and SMS; `Last visit` and `Lifetime` were already in the catalog.

The design-port ledger falls 24 → 23: 49 of 72 screens ported and swept.

## Screens — TechMyJobs, 2026-12-24 (BOARD-015)

`TechMyJobs{,.Dark,.Mobile,.Mobile.Dark}.dc.html` is `Technician-Portal-My-Jobs` at
`/technician-portal-my-jobs`. Region order, sizes and states follow the boards. What differs:

- **Shell.** The screen sits in the technician portal's own shell, with its header and rail, not under
  a navy app bar. On a phone the send bar covers the portal's tabs while a repair is in hand, as it
  does on the job page, and there is no back arrow. The menu entry keeps its older Arabic name.
- **More than one job.** The board draws one. The job the timer is on is in hand; the others are under
  "Up next", and "Waiting" lists the ones with the customer or quality control. The totals of the two
  retired job lists stay as a line at the end. After sending, "Go to the next job" opens the next one,
  so its send button does not appear under the same thumb.
- **Nobody is notified.** Neither an assignment nor a hand-over sends a notification, so "you'll be
  notified" and "Majed was notified" are not said.
- **Pause reasons** are the garage's own list, as buttons and not radios: one tap pauses. A reason the
  garage wants explained opens a note first. A pause awaiting approval says it counts as work.
- **Sending stops the timer,** and the bar says so, because the server refuses a card with a live one.
- **Tasks** are native checkboxes. The second line is the kind and quantity: a line has no spec field.
- **Declined work is not a task.** Declining a line takes it off the estimate and lowers the total, so
  the checklist asks only for approved work and the card says "do not fit" for the rest (2026-12-25; a
  declined line used to stay on and could become a task).
- **Added:** the customer and service, "Open the job", "Open the job timer", why a job is paused, "Start
  timer on this job", the "Also in hand" chip, and the vehicle and card number on the sent card. The
  delivery chip gives the date when it is not today, and on a phone then wraps under the vehicle.
- **Page and send button.** The page behind the cards is the portal's own tint, not the board's lighter
  one, so on a desk the blocked button takes the card's fill. In English its note can sit above it.
- **Removed:** the six-stage progress bar the earlier port had. The board has none.
- **One language per control.** Headings are paired; buttons, chips, the timer state, the declined-work
  warning, the pause prompt and the "items left" note are not.
  "Running" keeps the app's Arabic wording, and corners, chips and headings are the shared components'.
- **Dates.** Hijri in Arabic, Gregorian in English; a phone shows the name only, as its board does.
- **Dark timer.** Both dark boards write the running time in navy on navy. It uses the text token.
- **Owner decision (2026-12-25).** Accepted, all of the above. Declined lines were then fixed at
  the owner's request, as above.

## Screens — BookAppointment, 2026-12-25 (BOARD-042)

`BookAppointment{,.Dark,.Mobile,.Mobile.Dark}.dc.html` is the page at `/book-appointment`, not the
`/appointments` list. It was ported on 2026-11-12. This round built what existing data can fill: the
workshop's opening hours, a customer's saved vehicles, a suggested bay and technician, the two
reminders, service tiles and the board's confirmation. What still differs:

- **Built the same day, with migration 0204.** Notes, several services on one booking, their duration
  and price, and a booking number. This entry used to list them as needing a database change.
  - A workshop enters each service's time and price on a new screen, *Services & prices*
    (`/booking-services`, opened from Settings). No board draws that screen.
  - A service with no price is not guessed: the total says "from", and with no price at all it says so.
    Prices are before VAT and the page says so; the board prints no VAT wording.
  - Only new bookings are numbered (`APT-26-00001`, per workshop per year). Older ones show no number.
  - A repeating booking makes several, so its confirmation shows no single number.
- **Duration** adds up from the services and can still be changed, as a visit may need longer.
- **Hours.** Closed days and times outside the hours are not offered. With no hours set, 7:00 AM to
  9:00 PM is. The server itself still checks only that the bay is free.
- **Times.** Without a bay, a time is taken when every bay is. A time that has passed, or whose visit
  would end after closing, says so. Phone tiles keep the word and are taller than the board's.
- **Seven days,** as drawn. A single booking further ahead is made on `/appointments`.
- **Suggestion.** It claims only that the bay and technician are free for the whole visit, and fills
  them in when tapped. The two fields stay, so a person can choose others.
- **Reminders go on the workshop's reminder list.** Nothing sends them by itself, and the page says
  staff do. They need a customer on record, and are not offered for a repeating booking.
- **No confirmation is sent to the customer.** The board's last screen says one was sent, by WhatsApp
  on the phone. Booking sends nothing, so the page says only that the booking is made.
- **Customer on a phone.** The board shows a short row with "Change". The page keeps the search field,
  with the customer's card under it.
- **Confirm stays enabled.** Pressed too early it names and focuses the first gap; the board greys it.
- **Day and time** are one section on a phone, and the bay and technician sit in it. Phone day tiles
  are wider than the board's to fit both calendars.
- **Service tiles** become a list when a workshop has more than twelve services.
- **Added:** the repeat controls, and "Book another" on the confirmation.
- **Arabic for "bay"** is «مسار الخدمة», the app's word, not the board's «منصة».
- **One language** for field labels, the words on the time tiles, and hints.
- **Owner decision (2026-12-25).** Accepted, as the list stood before migration 0204. The same day the
  owner chose where prices are kept (the services list), migration 0204, and numbers for new bookings only.

## Screens — Arrivals, 2026-12-25 (BOARD-066)

`Arrivals{,.Dark,.Mobile,.Mobile.Dark}.dc.html` is `Reception-Queue` at `/reception-queue`. The November
port had the list but not the online requests, the late and no-show states, or the board's figures.

**What each figure counts.** Today is the workshop's own day, for the reader's branch and bookings with
no branch. Cancelled bookings are left out.

- **Booked** is the sum of the next three figures. Walk-ins are not in it.
- **Arrived:** the booking has a queue ticket, or is completed.
- **Expected:** its time has not come.
- **Late / no-show:** its time has passed with no arrival / the desk marked it a no-show. Late starts at
  the booked minute; there is no grace period.
- **Online requests:** bookings a customer made in their own account, from today on, that nobody has
  confirmed. One due today is also counted in *Booked*, and shows as unconfirmed in the list.

**What differs from the board.**

- **"Change time" replaces "Suggest time".** It opens the booking and moves it. The customer has no way
  to answer a suggestion.
- **Accepting sends the customer nothing.** The request leaves the list and staff see a confirmation;
  the board leaves a "Confirmed" chip on the card.
- **No "slot open / bays full" line.** A customer's booking goes in the reception bay and is refused at
  booking time if that is taken, so a request on the list always fits.
- **Every request says "Customer app".** Nothing records WhatsApp or fleet bookings as requests.
- **"Mark arrived" replaces "Check in".** It gives the visitor a queue ticket, and check-in starts from it.
- **Late rows** offer Mark arrived, Reschedule and No-show, not Remind: the server refuses a reminder once
  the time has passed. **Remind** is on unconfirmed bookings still to come, and opens the reminder list.
- **"Book again" replaces "Reschedule" on a no-show,** because a no-show is final.
- **Phone figures** are two by two in the page, not four across in the navy bar.
- **One language** on tabs, buttons, chips and the breadcrumb.
- **The "Action" heading** is visible; the board gives it to screen readers only.
- **Added:** the no-show action, which asks first; the customer's note on a request; ticket numbers and
  queue moves; the waiting line; the walk-in form; the displays panel; plates.
- **Owner decision (2026-12-25).** Accepted, as listed here.

## Correction — main's parallel port won, 2026-11-22

The three entries above (InspectionTemplates, SettingsRoles and Inbox, all dated 2026-11-21) were
written on `feat/eight-lane-verification-2026-11-16` while this branch was finishing the same port
on its own. Main's port landed first — #292 on 2026-11-17 — and assigns those three boards to
different screens; the branch was then merged main-wins (#286), so the entries describe screens and
compositions that are not what ships. The read-backs in them are still true about the data, which is
why they are kept rather than deleted. What holds now, read from this tree:

- **InspectionTemplates** → `Vehicle-Checklist` at `/vehicle-checklist`, PRODUCTION_READY, carrying
  `InspectionTemplates.dc.html`. The screen the branch built at `/inspection-templates` is gone with
  the merge, along with its route and its registration; there is no `InspectionTemplates` row.
- **SettingsRoles** → `RolesPermissions` at `/roles-permissions`, PRODUCTION_READY, carrying
  `SettingsRoles.dc.html`. `RolesPermissions.tsx` is main's file, so the rail-and-matrix composition
  described above is not what ships and the component test that asserted it is gone. Both findings
  that entry recorded are unaffected and still want an owner's answer: no per-role discount authority
  exists anywhere in the discount write path, and `PERMS` does not make the owner a superset of the
  other roles — 77 grants are held by other roles and not by the owner, among them the accountant's
  create, edit and delete on `accounting`, the call-centre agent's on `callcenter`, and the
  receptionist's create, edit and export on `kiosk`. The boards' «المالك يملك كل الصلاحيات» line
  stays declined for that reason.
- **Inbox** → `Chat` at `/chat`, DATA_BACKED, carrying both `Inbox.dc.html` and
  `Inbox.Mobile.dc.html`, and that is the row `PORTED.json`'s `Inbox` credits. The call-centre inbox
  (`screens/call-center/Inbox.tsx`) still ships and is still routed, at `/inbox` and
  `/inbox/:conversation` through `INBOX_ROUTES`; what survives from the entry above is the content
  its read-back fixed — the inbound notice now naming email alongside WhatsApp and SMS in both
  languages, and the context card carrying the last visit and the lifetime spend. *Owner question:
  that screen carries no registry row of its own — no entry has a `/inbox` route — so nothing in the
  registry describes, counts or sweeps it. Register it, or fold it into `Chat`?*

The ledger line closing those three entries (24 → 23, 49 of 72) was true of the branch before the
merge and is not true here: `COVERAGE.json` is at 72 of 72 with nothing owed, and the port is
finished.

## Screens — TechBoard, 2026-12-25 (BOARD-049)

`ServiceBayDashboard` at `/service-bay-dashboard`, both compositions, against
`project/workshop-flow/TechBoard{,.Dark,.Mobile,.Mobile.Dark}.dc.html`.

### What each figure counts

The definitions are in `packages/contract/src/entities/technician-board.ts` and are worked out on the
server (`server/src/modules/technician-board/`).

- **On shift**: technicians with an open punch, out of all technicians. A punch or timer left open
  longer than the workshop's longest shift is not counted; the row says the clock-out is missing.
- **Utilisation today**: minutes on job timers ÷ minutes clocked, since midnight in the workshop's
  time zone, breaks and pauses taken off.
- **Billed ÷ clocked**: this week, the expected minutes of the jobs first invoiced this week ÷ the
  minutes clocked. An invoice line holds money and no hours, so the job's expected duration stands in.
  Billed jobs with no expected duration are counted beside the figure.
- **Efficiency**: expected ÷ timed minutes over the technician's jobs finished this week.
- **Late**: past the booked start or the promised time, whichever is earlier.

A ratio with nothing to divide by prints a dash.

### Differences from the boards

The owner accepted all of these on 2026-12-25.

- **No 85% target** beside billed ÷ clocked: no such target is stored.
- **No suggestions**: nothing produces any, so the card says so.
- **A free technician has no "free since"**, and a car no time in the bay: neither moment is recorded.
  The time on a bay card is work timed on the job, and is labelled as that.
- **Assigning opens the job card's own form** (search, technician, expected duration) in place of the
  board's radio list, so the role rule, the duration advice and the refusals are the same in both
  places. Each name carries what that technician is doing.
- **Move car into bay, Add bay, Take car out, Take out of service and, on a phone, Shift rota stay**,
  though not drawn.
- **The vehicle is its label and the job code, not the plate**: the board reads the job card, which
  keeps the label. Also not shown, because nothing holds or sends them here: a technician against a
  free bay, the order and arrival date behind a parts hold, and when a break ends.
- **Added**: the bay and job codes, and the words "Over the expected duration" with an orange bar.
- **Arabic uses the app's existing words** for bays (مسارات الخدمة), on shift, occupied, free and
  unassigned, which are shared with other screens and differ from the board's. The page title keeps
  the board's منصات.
- **The phone keeps the panel headings** under its tabs, and the note that time in bay is not measured.
- **A role without attendance rights** sees bays, free and out of service in place of the three
  figures that rest on attendance, and no one's state.


## Screens — Approvals, 2026-12-25 (BOARD-028)

`Approvals{,.Dark,.Mobile,.Mobile.Dark}.dc.html` is `ApprovalInbox` at `/approval-inbox`. An earlier port
had the queue for estimates, requisitions, purchase orders and insurance claims.

**What the queue holds.** Those four, plus submitted leave requests and fleet contract revisions nobody has
decided. The last two appear only for someone who may decide them, because a leave reason is personal.

**What differs from the board.**

- **No discount, stock-adjustment or refund rows.** Those take effect at once today; there is no approval
  step to wait on. The per-workshop limits in the rules card (5 %, 10,000) are not stored either, and the
  card says so. It shows the reader's own limit instead.
- **The reason for approval is the general rule** ("Every purchase order needs approval"), because no
  threshold exists to name. A requisition on an approval chain names its step.
- **A contract change shows the new contract value,** with "from … to …" beside it. The board shows only
  the increase.
- **A leave row does not say how cover is affected.** Nothing works that out.
- **A decided row says "Approved" or "Rejected" with the reason,** not that the requester was told. Nothing
  is sent to them. The row stays until the screen is left.
- **A purchase order has no Reject.** The server has no way to reject one.
- **No suggestion card.** It has no source, and the page says so.
- **A row is titled by who it concerns,** with the kind beside it. The board titles it by what is asked
  ("Tyre purchase order"); no source stores such a title.
- **The Arabic words for "approve" and "approvals" are the app's own** (اعتماد, الاعتمادات), not the board's
  (موافقة, الموافقات). They are shared with other screens.
- **The count is what the reader can decide.** A row they raised, or one above their limit, is listed with
  its reason and not counted, which matches the badge in the header.
- **Kept beyond the board:** "Above my limit" and "You raised this" marks, a filter for the first while
  something is above the limit, and the sentence on segregation of duties.
- **Removed:** the three figures and the warning banner above the queue. The count is in the heading, and
  the limit and the rule are in the rules card.

**Seen, not changed.** Whoever holds leave approval can approve a request of their own; the endpoint checks
only the permission. Expenses also have an approval step and are not in this queue; the board does not draw
them.

## Screens — CustomerEstimate, 2026-12-26 (BOARD-038)

`CustomerEstimate{,.Dark}.dc.html` is `EstimateApproval` at `/estimate-approval`. The board draws a phone
only; a wide screen centres the same column.

**What a line shows.** A line released from an inspection shows its urgency, its photos one at a time, any
reading taken, and the advisor's words. A line nobody inspected shows none of these.

**What differs from the board.**

- **No gauge under the reading.** The new and minimum thickness it needs are not stored. The reading itself
  is shown.
- **The quoted remark names nobody.** The board credits a technician; the words the customer is shown are
  written by the advisor.
- **No extra time or new ready-by.** No estimate line records how long it takes. The promised time is left
  out too, because it does not include the extra work.
- **The navy total is the selected work,** not the expected invoice for the whole job. It is what is being
  signed for.
- **The chip reads Critical, Due now or Advisory,** from the worst finding behind the line. The board's one
  example reads "Recommended".
- **Several lines, not one.** An estimate can hold more than one, so each has a tick box, and "Critical only"
  appears when it would keep some work and defer some.
- **The title and labels are in the reader's language only.** The board pairs Arabic with English.
- **Arrows an inspector drew on a photo are not shown.** They can carry staff wording.
- **Kept beyond the board:** the vehicle, advisor, version and link expiry; "Request changes"; and the
  signature and one-time code, which approval requires.

## Screens — InspectionTemplates, 2026-12-26 (BOARD-043)

Boards: `InspectionTemplates{,.Dark,.Mobile,.Mobile.Dark}.dc.html`. Screen: `Vehicle-Checklist` at `/vehicle-checklist`.

Now as drawn: a card per section, the answer type under each item, the "Photo required" switch, Add item with a section and an answer type, Save template with "applies to new checklists only", the templates list with use counts, and the "Suggestion only" card.

Differences from the board, accepted by the owner on 2026-12-26:

| Board | Screen | Why |
|---|---|---|
| The templates are the job card's inspection | They drive the vehicle checklists on the same page | The job-card inspection has a fixed 22-point list that findings, estimates and approvals are built on |
| The suggestion counts points left blank | It counts points marked "not applicable", and only once a template has 10 completed in the last 12 months and the point was set aside in at least 20% | A completed checklist has no blank points, so that figure would always be zero |
| Pass, attention, fail | The same, plus "not applicable" | Not every point exists on every car |
| A reading in mm stands alone | The technician gives a verdict beside it | The template holds no limits to judge a reading by, and the screen does not invent one |
| No way to correct an item | An edit button per item: name, Arabic name, section, answer type | Sections and types are new, so templates written before them need a way in |
| No way to remove an item | A saved item cannot be removed, only one not saved yet | A saved point is never dropped silently |
| Only the editor | The checklists walked from the templates are listed below | The screen already held them and nothing else does |

## Screens — RepairGuide, 2026-12-26 (BOARD-044)

Boards: `RepairGuide{,.Dark,.Mobile,.Mobile.Dark}.dc.html`. Screen: `TechnicianKB` at `/technician-kb`.

Now as drawn: the guide's name and car, who is using it on which job card, the safety warning, the steps with a tick on each, "Values and tools" above the library, and the library's search. A tick is saved on the job card, and the job card lists the guides followed on it with how far each got.

Differences from the board, accepted by the owner on 2026-12-26:

| Board | Screen | Why |
|---|---|---|
| Steps and figures are already there | A guide has them once a manager or service advisor writes them; the seeded guides hold a step count only | Torque and thickness figures belong to the manufacturer and the exact car. None is invented |
| No way to write a guide | "New guide" and "Edit guide" for managers and service advisors | The steps have to come from somewhere. A guide cannot be deleted yet |
| The guide is always on one job card | Opened from the library, it asks for the job card first | A tick has to belong to a car |
| A done step stays done | A step reworded since it was ticked asks to be done again, and a tick on a removed step is still listed | A tick stands for the words the technician read |
| Ticks can always change | They close once the car is ready for delivery | The card is then the record of a finished repair |
| The guide's name is the page's main title | "Repair guide" is, and the guide's name is the title under it | Every screen names itself in the same place |
| The phone shows the guide and the library | It shows one or the other, with "Back to the library" | With a real library the guide would sit under a long list |
| Headings and labels in Arabic and English side by side | In the reader's own language; the guide's own words show in both | As on every other screen |
| Standard time in hours | In minutes, as the library stores it | A rounded hour hides the difference between 70 and 75 minutes |
| Not drawn | Category filters, the guide's category and code, the service bulletin mark, torque in words, a step count, the search icon | The library already held them |
| Not drawn | Who ticked each step and when | It is what makes the tick a record |

## Screens — TechnicianProfile, 2026-12-26 (BOARD-050)

Boards: `TechnicianProfile{,.Dark,.Mobile,.Mobile.Dark}.dc.html`. Screen: `Technician-Management` at `/technician-management?tech=<id>`.

Now as drawn: the status chip, job title, bay and shift under the name; the four figures; the daily hours with "This week" and "Last week"; today's time log with pauses and whether they count; the skills and certificates card, with the days left on a certificate about to expire; the "Suggestion only" card; and "Their jobs" at the bottom edge of the phone.

Differences from the board, accepted by the owner on 2026-12-26:

| Board | Screen | Why |
|---|---|---|
| Five skills, some with a level | The recorded list, each with its level when assessed; the specialty joins it | Built after the owner's decision of 2026-12-26 (migration 0215) |
| "Target 85%" under efficiency | The workshop's own target when it has set one, then "Billed ÷ clocked", over days with no open shift | The owner decided on one target per workshop, blank until set. An open shift has no hours until its clock-out while invoices already count, so its days are left out of both sides. The words also tell this figure from the leaderboard's efficiency, which divides expected time by time worked |
| Comebacks "of 19 jobs" under "This week" | Comebacks over every completed job | Work rarely comes back in the week it was done, and this matches the leaderboard |
| Today's hours grow during the day | Today's bar is added at clock-out; a line gives the open shift so far | The hours tables count a shift once it is closed |
| Hours as 8.5 | Hours as 8:30 | The rest of the page and the time clock use hours and minutes |
| Six days and "Friday off" | Seven days | The weekly day off is not stored for a technician |
| "Saturday to Thursday, 8:00 to 6:00" | Today's published shift | The rota is stored day by day |
| "Fingerprint reader, entrance" on the clock-in | The time only | No reader or door is recorded |
| The suggestion compares brake jobs with a standard | It compares one kind of service with its expected time, and only after 10 jobs in 12 months that nobody else timed, at least 10% faster | Job cards record a service, not brakes, and a smaller sample would mislead |
| The phone has no suggestion | The phone shows it too | The same facts for the same reader |
| Name, status and job line in one card with the photo initials | The name is the page header, and the card under it holds the initials, status and job line | Every record page names its record in the page header |
| "Rota" and "His jobs" in the header | Also "Technician Schedule" and "Edit Technician" | The screen already had both actions |
| Small tiles: 22px figures, 14px padding | The shared tile, 34px figures on a desktop | One tile size across the screens |
| The week choice as a joined two-part switch | The shared pill tabs | One tab style across the screens |
| The log names the next technician | It does not | A timer records its own technician only |
| A finished break is a line in the log | Only a break still going on is a line | A shift stores the minutes of its finished breaks, not when each began |
| "His jobs" opens "My jobs" | It goes to the job cards assigned to this technician, further down | "My jobs" is the signed-in technician's own list |
| Professional accreditation, valid to a Hijri year | Listed with the other certificates when HR records it, with a Gregorian date | Certificates are stored with one calendar |
| Only the week | Active jobs, rating, open and completed cards, the assigned job cards and hours by week are below | The screen already held them |

## Screens — CustomerJob, 2026-12-26 (BOARD-067)

Boards: `CustomerJob{,.Dark}.dc.html`. Screen: `CustomerApp.ServiceTracking` at `/customer-app/service-tracking`. There is no Mobile board because the board draws a phone; a wide screen centres the same column.

Now as drawn: the car card with plate, branch, bay and expected time; the timeline with the time of each finished stage, a blue ring on the stage under way and an orange mark on the item waiting; the photo strip; the advisor with call and message; the pinned orange action.

Differences from the board, accepted by the owner on 2026-12-26:

| Board | Screen | Why |
|---|---|---|
| Names who received the car | Not named | The owner's decision, 2026-12-26: the technician is named on the repair, and the advisor looks after the job |
| "No critical remarks" under the inspection | Counts of the photos and findings released, and how many are urgent | A finding still with the workshop is not shown, so the screen cannot say there is nothing critical |
| 12 photos of the car | Photos of released findings only | The other photos were never released to the customer |
| Call goes to the advisor | It goes to the branch's phone, and is hidden when the branch has none | No work phone is recorded for an advisor, and a private one must not be shown |
| "We will send you a WhatsApp" | "We send you a notification here" | The in-app notification is always filed; WhatsApp depends on the customer's choice and on a provider being connected |
| Approved amount "+ VAT" | One amount, VAT included | It is the total the customer agreed to |
| "3 mm" beside the added item | The item's name and its amount | The reading is on the estimate page the action opens |
| Fuel as ½ | 4/8 | It is stored in eighths |
| Always a time of day | The date too, when it is not today | A job can take more than a day |
| Each label in Arabic and English | The reader's language only, apart from the timeline's heading | As on the other customer screens |
| Its own title bar and no tabs | The customer app's header and four tabs stay | They are on every customer screen |
| No heading on the timeline | "Progress" and how many stages are complete | Kept from the screen as it was |
| One job | The customer's other cars in the workshop are listed below | Otherwise a second car could not be followed |
| Quality check: "road test and final check" | "A final check before the car is handed back" | Not every job has a road test, so the note does not promise one |
| No empty state is drawn | "No active service", with no button | Kept as it was; accepted with the rest |
| Two initials in the advisor's picture | One | The shared avatar draws one everywhere |
| English "Inspection", "Estimate approved", "Needs your approval" (added item), "ETA" | "Multi-point check", "Estimate approval", "Added item needs your approval", "Ready around" | The Arabic is the board's; the shared English keys carry other Arabic elsewhere in the app |
| Title at 17px | 18px | The title size of every customer screen |

## Screens — CustomerBooking, 2026-12-26 (BOARD-063)

`CustomerBooking{,.Dark}.dc.html` is `CustomerPortal.Booking` at `/customer-portal/booking`. The board draws a
phone only, so there is no Mobile variant to compare; a wide screen shows the same cards at up to 720px.

Now as drawn: cars two up, services as tick rows with a time and a price, the branch name beside "Date & Time",
the day strip, times three across with the taken ones struck out, the note, and a foot bar with the chosen
time and the estimate.

Differences from the board, accepted by the owner on 2026-12-26:

| Board | Screen | Why |
|---|---|---|
| Prices with no mention of VAT | Prices include VAT, and the heading says so | The workshop records prices before VAT; a customer pays the price with it |
| Every service has a price and a time | A service without a price reads "No price set"; one without a time counts as an hour | Both are optional in the workshop's list |
| Nine times at uneven intervals | Every half hour in the workshop's opening hours, and only times that let the visit end by closing | The times come from recorded hours. With none recorded it offers 08:00 to 18:00 and says the workshop will confirm |
| No limit is drawn | One customer holds 3 visits to come at most, and is told so | The owner's decision, 2026-12-26: one person must not fill the workshop's week |
| Closed days are left out | They show as "Closed" and cannot be picked | A missing Friday reads as a mistake |
| Confirming promises a confirmation message within the hour | "The workshop will confirm your booking." | No message is sent, and no reply time is recorded |
| Confirm is greyed until everything is chosen | It stays active and goes to the first step missing | A greyed button cannot say what is missing |
| Arabic and English side by side | The reader's language; a service also shows its name in the other | Matches the other ported screens |
| Its own header | The customer portal's header and tabs | The screen sits in the portal |
| A 17px title in a navy header | The portal's phone title, 24px with an icon | Every phone portal screen uses the same title; changing it changes them all |
| Page ground #F3F6FA | The portal's page ground, a step darker | It belongs to the portal shell, not this screen |
| The end panel sits in the middle of the screen | It sits at the top | It holds more than the board's, and stays readable on a short phone |
| The end panel shows the number and the time | It adds the services, the car and "Book another" | The customer can check what was sent |
