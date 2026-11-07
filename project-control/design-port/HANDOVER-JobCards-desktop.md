# Handover — JobCards, desktop half

Task-specific handover. Read this, then `project-control/design-port/WAVE-0.md` for the wave's
rails and conventions. You should not need the conversation that produced either.

- **Branch**: `claude/design-implementation-69zk0o` (PR #232). Start from its tip.
- **Board**: `project/workshop-flow/JobCards.dc.html` and `JobCards.Dark.dc.html`.
  **Not** `project/JobCards.dc.html` — that is the previous bundle under the same name, and
  building against it is the one mistake that looks like success.
- **Screen**: `app/src/screens/workshop/JobCards.tsx`, the `return` after the `if (isMobile)` block.
- **Done already**: the mobile half (`92e3c86`), green 16/16 in all four quadrants.

## Read this before you write anything

**Four of the board's ten table columns have no data behind them.** This is the same class of
problem as the bulk bar and it is the whole shape of this task — settle it before coding, not
halfway through.

The board's row renders `id, cust, phone, plate, veh, svc, st, tech, total, date`.
`RowOf<'jobs'>` is exactly `{ id, cust, veh, svc, st, pr }` plus `EntityMeta`
(`_id, _version, _createdAt, _updatedAt`). Verified by typecheck, not by reading:

```ts
// app/src/__probe_row.ts — write, run `npm run typecheck`, delete
import type { RowOf } from '@/data/useCollection'
export const probe: Array<keyof RowOf<'jobs'>> = ['stage', 'assignedTechId']
// → Type '"stage"' is not assignable to '"id" | "cust" | "veh" | "svc" | "st" | "pr" | keyof EntityMeta'
```

| Board column | Available? | Notes |
|---|---|---|
| job id | **yes** | `id`, mono, LTR |
| customer | **yes** | `cust` |
| vehicle | **yes** | `veh` |
| service | **yes** | `svc` — `ServiceBadge` |
| status | **yes** | `st` — `StatusBadge`, already the board's solid-tint + ink treatment |
| date | **probably** | `_createdAt` is when the card was opened. The board may mean the *promised* date. Confirm which before using it; a delivery date rendered from a creation timestamp is wrong data, not a cosmetic slip. |
| technician | **no** | The *contract's* `jobCardRow` has `assignedTechId`, but the app's `jobs` collection does not expose it, and an id would need a technician-name lookup anyway. |
| plate | **no** | Belongs to the vehicle, not the job. |
| phone | **no** | Belongs to the customer. |
| total | **no** | Belongs to an estimate or invoice. |

So you have a choice to put to the user, and it is theirs:

1. **Ship the six columns that have data**, and record the four as owed. Fastest, honest, and
   consistent with how the mobile half handled plate and total.
2. **Widen the `jobs` collection** so the row carries plate, phone, tech name and total. That is
   contract + route + repository + fixtures — server work, a task of its own, and it has a real
   design question in it (a job list joining vehicle, customer and invoice is a read model, not a
   wider table).

**Do not invent any of the four.** A plausible-looking plate or a total on a workshop's work queue
is fabricated data, `check-no-fake` cannot see it, and `salis-acceptance` rejects it.

**The bulk-actions bar is already descoped** — owner's decision, recorded in WAVE-0. The board draws
row selection, a navy bulk bar and "Assign technician"; nothing in `server/src/` creates an
assignment offer (`routes/job-assignment.ts` only reads one, lets the technician respond, and lets
the assigner answer). Leave selection and the bulk bar out entirely. Select-all goes with it, since
it exists only to feed the bulk bar.

## What the desktop board does specify that you can build

Read the board for the detail; this is the shape, so you know what you are looking at:

- **Header strip** — white, bottom hairline, `padding: 16px 40px`: a breadcrumb `nav`
  (Dashboard / Job cards), a spacer, and a 44px bordered notifications button.
- **Body** — `max-width: 1240px`, `padding: 32px 40px 48px`, `gap: 24px`.
  - **Title row** — `h1` 34px/40px display 700 over a 15px muted subtitle; right-aligned actions:
    a 44px bordered **Export** and a 44px orange **New job card**. Note the subtitle on the board
    reads "Job cards · 27 open, 142 this month" — both figures are fixture values and "open" is not
    one of the four statuses the data has, so treat them the way the mobile half did: the real
    counts live on the filter pills.
  - **Status filter rail** — `role="tablist"`, `flex-wrap` here rather than the phone's horizontal
    scroll. The mobile half already derives these pills from the statuses actually present; reuse
    that `statusPills` memo, it is in the same component.
  - **Table** — inside a white card, border, `radius: 12`. Plus a footer reading
    "Showing {shown} of 27". Check what `DataTable` already does about pagination before adding
    any: the existing desktop branch uses it and it may already handle this.

## Constraints that will bite you

- **Load the `salis-frontend` skill before touching `app/src`.** Then: only blue and orange hues,
  tokens not hex literals, logical CSS only (`ps-`/`pe-`, never `pl-`/`pr-`), every aria-label a
  translated string, no placeholders.
- **`check-tokens` reads comments.** A token's hex quoted in a doc comment counts against the
  inline-literal budget of 3. Name tokens in prose. This cost a debugging round once already.
- **Never raise a ratchet.** `project-control/BASELINE.json` is not to be edited at all.
  `project-control/design-port/COVERAGE.json` is lowered only by
  `npm run check-design-coverage -- --update`.
- **`npm run gates` rewrites four `project-control`/`docs` files** with ~161 lines of churn that
  reproduces on a clean checkout. Revert them before committing; they are a separate cleanup.
- **Verify with real output.** From `app/`:
  `npm run gates && npm run lint:css && npm run lint:a11y && npm run typecheck && npm test`.
  Paste what it printed. Report a failure as a failure.

## Finishing it

1. Reskin the desktop branch. Keep the mobile branch exactly as it is.
2. Extend `app/e2e/quadrants/JobCards.spec.ts` with the desktop viewport (1280×720). It currently
   covers the phone only, and says so in its own comment.
   - **Never query by a label.** Every aria-label here is translated, so `/open menu/i` matches in
     English and nothing in Arabic — that mistake passed in `light-en` and failed in both `-ar`
     quadrants on this file's first run. Use roles, structure, or a stable attribute like
     `data-shell-nav`.
   - **Do not count scrollers** to find a stray one: CSS computes the other axis of a non-visible
     overflow to `auto`, so a horizontal rail reads as a vertical scroller. Assert the specific
     element.
   - Run it: `PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test
     --project=light-en --project=dark-en --project=light-ar --project=dark-ar
     e2e/quadrants/JobCards.spec.ts`. The configs hardcode a Chromium that is not installed, so
     that env var is required.
3. Add `"JobCards"` to `screens` in `project-control/design-port/PORTED.json`. **Only now** — that
   is what points `designSource` at the workshop-flow board, and it claims both compositions, which
   is why the mobile-only commit deliberately left it out.
4. `npm run check-design-coverage -- --verbose` — JobCards' row should clear, the first of 72. Then
   `npm run check-design-coverage -- --update` to lower the ledger from 72 to 71.
5. Commit to `claude/design-implementation-69zk0o` and push. A PR (#232) already exists; do not open
   another. If `git commit` or `git push` is denied by the permission classifier, stop and say so
   rather than working around it.
6. Update `WAVE-0.md`: JobCards done, what the four missing columns ended up as, and anything the
   quadrant run found.

## Environment

- `npm install` in `app/` first — `node_modules` starts empty.
- A re-attached clone is shallow and single-branch, so `git status` shows no upstream and
  `git log @{u}..HEAD` fails. Verify a push with
  `git ls-remote origin claude/design-implementation-69zk0o` against `git rev-parse HEAD`, or fix it
  once: `git config --add remote.origin.fetch
  '+refs/heads/claude/design-implementation-69zk0o:refs/remotes/origin/claude/design-implementation-69zk0o'`
  then fetch.
- `npm run build` needs `SALIS_BUILD_KIND=demo` locally.
- The full `app` suite is 312 files / 6005 tests, about 5½ minutes; `gates` about 2. Budget ~8
  minutes per verification cycle and batch edits into one.
- **A Tailwind variant can compile to nothing silently.** This is Tailwind 4: `screens: { raw: … }`
  is v3 and emits invalid CSS, and `@custom-variant x (…)` without `@media` emits nothing. If you
  add one, verify it by building a probe class and grepping `dist/assets/*.css`. P3's `tablet:`
  variant shipped dead for exactly this reason and every gate stayed green over it.
