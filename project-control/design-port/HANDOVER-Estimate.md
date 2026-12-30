# Handover — Estimate, and the state of the pilot

> **Superseded.** This is the brief written before `Estimate` was ported. The screen as it stands is
> described in `WAVE-0.md`, *Screens — Estimate* (reworked 2026-12-24, BOARD-010).

Task-specific handover. Read this, then `PLAN.md` (the live plan) and `WAVE-0.md` (the ledger and
the wave's rails). You should not need the conversation that produced any of them.

- **Branch**: `claude/design-implementation-69zk0o` (PR #232). Start from its tip, **`f4a7db5`** —
  if you see that commit you have the right tree.
- **Next screen**: `Estimate`, canvas `x = 7600`, stage 3.
- **Ledger**: 4 of 72 ported and swept, **68 owed**. `COVERAGE.json` agrees; do not hand-edit it.

---

## 1. Two owner decisions are still open, and neither is yours

Carried forward from `HANDOVER-Inspection.md` §1 **unchanged** — the Inspection port did not touch
either, and nothing it did bears on them. They are recorded with the narrowest fix named for each
and deliberately not implemented, waiting on the owner:

**(a) A technician who declines a job can take it straight back.** `drizzle/0146` makes a released
card visible to its releaser, which is the mechanism the clearing write needs, so
`POST /jobs/:id/assign` reaches it — *reject with a reason → assign to self → accept own offer* with
no manager involved. Same question MVP-10 §5.4 already has open for
`POST /jobs/:id/assignment/answer`; one decision closes both routes.

**(b) `updated_by` is not scope-stamped**, so `0146`'s closure argument holds per scope rather than
per user. Closure independent of scope history needs the release to own a `released_by` column —
a second migration, and nobody is blocked on it.

Full detail, including the narrowest shape of each fix, is in `HANDOVER-Inspection.md` §1 and in
`project-control/completion/evidence/MVP-10.md` §5.4 / §10.3. **Do not implement either. Do not
re-derive them.** If your work touches them, note it and carry them forward again.

## 2. The RLS finding behind them — read `HANDOVER-Inspection.md` §2 if you go near `job_cards`

It is still the most expensive thing anyone on this branch has worked out, and two of its
conclusions contradict what the repository previously recorded. The headline, so you do not rebuild
a dead end: **MVP-10 §10.2's recommended per-command-policy fix is measured and wrong** — an UPDATE
needs read access to the row it writes, so a SELECT policy that hides the new row refuses it. No
arrangement of per-command policies lets a narrow-scope caller produce a row its own read policy
hides. §10.2 has been corrected in place.

## 3. Two server-suite traps that each read as a code regression

Also unchanged, and still the first thing to suspect:

- **A superuser `DATABASE_URL` silently bypasses RLS** and surfaces as ~41 cross-tenant isolation
  assertions getting 200 where they expect 404. `DATABASE_URL` must be the non-superuser app role;
  the superuser belongs only in `DATABASE_ADMIN_URL`. Any suite named `isolation`, `tenant` or
  `scope` failing wholesale is this. The exact invocation is in `HANDOVER-Inspection.md` §3.
- **The harness uses a fixed database name**, so two suite runs destroy each other. Never run a
  targeted file against the same Postgres while a full run is in flight.

The full server suite is ~80 minutes (294 files, serial). **The `app` suite is ~4.5 minutes** and is
all `Estimate` needs.

---

## 4. Where the design port is

**Done, swept, and in `PORTED.json`**: `JobCards`, `JobCardDetail`, `CheckIn`, **`Inspection`**.
Coverage 4 of 72, ledger 68.

The pilot's remaining four, all class A, all confirmed by route:

| Screen | Canvas name → registry | Notes |
|---|---|---|
| **Estimate** | `Estimate` → `WorkshopEstimate` | **Take this first.** Stage 3, `x = 7600`. |
| QualityCheck | `QualityCheck` → `WorkshopQC` | Stage 5. |
| Delivery | `Delivery` → `WorkshopDelivery` | Stage 6. |
| Main / Dashboard | `Main` + `Dashboard.Mobile` → `Dashboard` | The alias is already in both maps. |

**`Inspection` was the only screen in the port with tablet boards.** `Estimate` has the usual four
(`Estimate{,.Dark,.Mobile,.Mobile.Dark}`), so two compositions, not three. **P3's `tablet:` variant
is settled** — proved in the shipped CSS and on a rendered box (WAVE-0, *Screens — Inspection*), so
if `Estimate` wants bigger touch targets you are extending a variant known to compile, not testing
one.

### Register `Estimate` in both alias maps before you start

Or the coverage gate will not resolve it and will report the screen as unported after you have
ported it. The canvas says `Estimate`; the app registers `WorkshopEstimate`.

- `app/scripts/check-design-coverage.mjs` → `REGISTRY_ALIAS`, **canvas name → registry name**
- `app/scripts/build-registry.mjs` → `CANVAS_NAME`, **registry name → canvas name**

Both now carry `CheckIn ↔ WorkshopCheckIn`, `Dashboard ↔ Main` and `Inspection ↔ WorkshopInspection`
— copy that shape. Then `npm run registry`.

**Confirm the registry entry before trusting the mapping.** `WorkshopInspection` turned out to have
its RBAC module, a `dataSource` and all four states already resolved, which is what made it class A;
read `project-control/MASTER_REGISTRY.json` for `WorkshopEstimate` and check the same before
assuming it.

---

## 5. Setup, which costs a round if you get it wrong

Your container starts **empty** — no repo checked out.

1. `add_repo` with owner `tazamohd`, repo `SalisAuto-Unified`, access `push`.
2. **Clone once**, with a generous timeout (~10 min). Cloning the work branch directly saves a
   round trip: `git clone --depth 1 --branch claude/design-implementation-69zk0o <url> <path>`.
   `git index-pack` looks stalled while it unpacks — do not interrupt or re-run it.
3. `register_repo_root` so the repo's CLAUDE.md, skills and agents load.
4. Confirm `git rev-parse HEAD` is **`f4a7db5`** (or later).
5. `npm install` in `app/`. Load the **`salis-frontend`** skill before writing any `app/src` code.
   `server/` and `packages/contract/` need their own installs only if you touch them — with
   `packages/contract/node_modules` missing, the server typecheck reports **756 phantom errors**.

**That shallow clone is single-branch**, so `git status` shows no upstream and `git log @{u}..HEAD`
fails outright. **Verify a push with `git ls-remote origin claude/design-implementation-69zk0o`
against `git rev-parse HEAD`** — never `git status`.

**Playwright**: `PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium` is required; the configs
hardcode a Chromium that is not installed.

**Builds**: `SALIS_BUILD_KIND=demo npm run build`. The e2e suite serves `dist/` through
`vite preview`, so **rebuild before any e2e run meant to verify a source change** or it silently
tests the old build.

---

## 6. The per-screen recipe, as performed four times

`PLAN.md` §5 is the canonical version. What the fourth screen added to it:

1. **Settle the name**, both maps, and confirm the registry entry's module/`dataSource`/states.
2. **Read all the boards in full** — markup *and* the `renderVals` block. Diff the `.Dark` boards
   against the light ones with the hex stripped; for Inspection they were pure palette swaps plus
   link retargeting, which the token system already handles, so they cost nothing.
3. **Inventory what the data can fill**, in order: contract entity → repository collection →
   `screens/<domain>/api.ts` → a sibling screen. **Read the contract row, not the collection type** —
   `inspectionFindingRow` settled three omissions in one read.
4. **Omit and record what nothing holds.** Every screen so far has had two to four. Never invent.
5. **Reskin both compositions.** Desktop in a `max-w-[1240px]` column; the phone through
   `OWNS_MOBILE_CHROME` + `MobileSubHeader`/`MobileTopHeader` + one scroller + `MobileActionBar`.
   Add the route to `OWNS_MOBILE_CHROME` in the same commit that gives it its chrome.
6. **Add `app/e2e/quadrants/<CanvasName>.spec.ts`** — named for the canvas, because that is the name
   the gate looks for.
7. **Verify** (§7), revert any churn, commit, push.
8. **Add the canvas name to `PORTED.json` last**, then `npm run registry`.
9. **`npm run check-design-coverage -- --verbose`** (watch the row clear), then `-- --update`.
10. **Update `PLAN.md` and `WAVE-0.md`.**

### Four traps that cost a round on Inspection, generalised

- **A media row's `url` is a server endpoint, not a file.** `inspectionMedia.url` is
  `GET /inspection-media/:id/file` and needs the session's bearer token —
  `useAuthenticatedMediaUrl` is the hook. A bare `src` typechecks, passes every gate, and renders a
  broken image. Check how a sibling renders the same kind of row.
- **A number assembled from several spans is not findable as one string.** A `getByText('0/22 …')`
  assertion cannot survive wrapping the digits in `dir="ltr"` mono spans. Read the container's
  `textContent`.
- **Reach for the dictionary before writing Arabic.** `check-i18n` named three gaps on Inspection;
  **two closed by using the wording the dictionary already had** (`No photos yet`) or by dropping
  the string entirely once the sibling's shape was followed. Only one new key was needed, and the
  board wrote both scripts for it. **And watch the orphan test**: rewording an existing key breaks
  `ar-coverage.test.ts` and `i18n-supplement.test.ts` immediately, which is the behaviour you want.
- **Do not copy an anti-fabrication assertion between screens without checking the data.** The
  Inspection spec first forbade a plate pattern, copying `JobCards.spec.ts`, and failed in all four
  quadrants — because `VEHICLES[0]` genuinely carries that plate for the card, and this screen reads
  the vehicle record where JobCards does not. **The assertion was wrong, not the screen.** Forbid
  what cannot exist, not what you did not expect.

### Two standing structural rules

- **`check-ux-ratchet` holds `sourceFilesOver1000Loc` at 0.** Two compositions plus their panels
  reach it. Split into a sibling `*-parts.tsx` — `job-card-detail-parts.tsx` and
  `inspection-parts.tsx` are the precedents. Never raise it.
- **A quadrant spec must never query by a label.** Every aria-label here is translated, so an
  English name matches in `light-en` and nothing in Arabic. Use roles, structure, or a stable
  attribute. `e2e/tablet.spec.ts` *can* match `Open menu` because it seeds English — both are true
  at once and they pull in opposite directions.

---

## 7. Before you finish anything

From `app/`:

```
npm run gates && npm run lint:css && npm run lint:a11y && npm run typecheck && npm test
```

Then `SALIS_BUILD_KIND=demo npm run build`, `npm run check-bundle`, and the quadrant run in all four
projects plus `e2e/tablet.spec.ts --grep "<your route>"`.

**Paste what it printed. Report a failure as a failure, never a summary.**

**Never raise a ratchet.** `project-control/BASELINE.json` is not to be edited at all.
`COVERAGE.json` moves only via `npm run check-design-coverage -- --update`.

**`npm run gates` can rewrite four `project-control`/`docs` files** with pre-existing churn —
`MASTER_REGISTRY.json`, `STATUS.json`, `TEST_STATUS.json`, `docs/MASTER_SCOPE_REGISTRY.md`. Revert
them before committing. On the Inspection change only `MASTER_REGISTRY.json` moved and its diff was
entirely real (the `designSource` repoint plus the new `dataSource` entries), so **check the diff
rather than reverting reflexively** — and if `registry` writes a real change into a churning file,
revert the file and re-apply those lines alone.

**PR #232 is already open; do not open another.** If a commit or push is denied by the permission
classifier, stop and tell the user.

---

## 8. The sharpest risk is still the entry bundle

**294.6 kB of 300 kB. Inspection moved it not at all**, because its strings are lazy-chunked and its
one new supplement key lives in the `ar-*` chunks. But `check-bundle` is **not** one of the thirteen
gate links — it needs a build first — so the budget drifts silently between manual checks, and 68
screens remain.

`PLAN.md` §8 asks for this before the fan-out: attribute the 4.2 kB that went unexplained between
`24db47c` and `0d06fe2`, recover what is recoverable, and decide whether `check-bundle` joins
`gates` or a pre-push hook. **Inspection surfaced a concrete thing that wants that headroom**: ~28
`CHROME_PAIRS` entries would give an English session the two-line checklist labels the boards draw.
`CHROME_PAIRS` is eager, so that is a budget decision, not a typo.

---

## 9. The 40% rule

**Hand off at about 40% of your context window, not at the end.** Check `used_tokens` against
`max_tokens`, finish and commit what is in hand, update `PLAN.md` and `WAVE-0.md`, push, verify the
push with `git ls-remote`, write the next handover, and stop.

This exists because the effort has already lost work that way: the original plan died uncommitted in
a reclaimed container, and the session before Inspection ran to autocompaction and had to re-derive
reasoning it already had. A screen is roughly 45 minutes of machine time and two or three
verification passes.
