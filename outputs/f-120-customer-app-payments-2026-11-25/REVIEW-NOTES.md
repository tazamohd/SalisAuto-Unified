# F-120 — Customer App Payments: review notes

| | |
|---|---|
| Patch | `f-120-customer-app-payments.on-97a5dbb055.patch` — a plain `git diff`, no commit message |
| Size | 11 files, +499 −40, 775 lines, 39,817 bytes |
| SHA-256 | `f1d08b8b034a94be289b586d1ad89ffff446ad7b9940afe0d141acad611410c2` |
| Base commit | `97a5dbb05554b412613de468190ab20ed7790c70` on `fix/phase-5-6-polish-retest` |
| Base tree | `069e2e52b00306ea83d65c9b7073941d655cb420` |
| Tree after the patch | `b0dccb7d5b235ae2188abbc55f561b8fcb3f5e65` |

## Applying

```
git apply --check outputs/f-120-customer-app-payments-2026-11-25/f-120-customer-app-payments.on-97a5dbb055.patch
git apply      outputs/f-120-customer-app-payments-2026-11-25/f-120-customer-app-payments.on-97a5dbb055.patch
```

`git apply --3way` also works: every pre-image blob named in the patch is the base commit's own.

Applied to the base commit with nothing else in the tree, `git write-tree` gives the tree above.
One detail for a Windows checkout: `packages/contract/src/entities/portal.ts` is stored with CRLF
line endings in this repository, so the lines of that one file's hunk end in a carriage return, as
`git diff` writes them. Every other file in the patch is LF.

## What it contains

- **Contract:** `packages/contract/src/entities/portal.ts` — `portalCustomerSummaryCounts`, with the
  three new fields `invoicesTotal`, `invoicesSettled` and `paidHalalas`.
- **Server:** `server/src/routes/portal.ts` — three aggregates added to `GET /portal/customer/summary`,
  the response checked against the contract type. `server/tests/portal-customer.test.ts` — three cases:
  60 invoices past the first page of the list, another customer's four excluded in both directions, and
  real zeros for a customer with none.
- **App source:** `CustomerAppPayments.tsx` (the four tiles read the summary), `apis-finance-portal.ts`
  (`CustomerSummary` type), `ar-overrides-2.ts` (two strings).
- **App tests:** `customer-app-payments-live.test.tsx` (the three acceptance cases unchanged, plus six
  more), `portal-seam-wiring.test.tsx` (one assertion moved from `/invoices/summary` to
  `/portal/customer/summary`, which is what the screen now reads).
- **Register:** `docs/gov-access/REGISTER.md` — this task's one "checked, none found" paragraph.
- **Generated, F-120's part only:** `app/src/data/generated/i18n-coverage.ts` and the `dataSource` of
  the F-120 entry in `project-control/MASTER_REGISTRY.json`.

## Left out on purpose

The worktree this was exported from carries other tasks' uncommitted work in some of the same files:

- three other paragraphs in `REGISTER.md`;
- `equipment-warranties/summary` in `MASTER_REGISTRY.json`, which belongs to another screen;
- one extra dictionary key in the coverage counts. The coverage file in the shared tree says
  `overrides: 12201, total: 18155`; with F-120 alone it is `12200` and `18154`, which is what the patch has.

Also left out:

- `project-control/TEST_STATUS.json`: nothing in it is F-120's. Its differences are the date and a
  test-file count that comes from other tasks.
- The `generatedAt` date in `MASTER_REGISTRY.json`, left at the base value. Any run of the generator
  moves it.

## How the coverage file was derived

Not by arithmetic. `scripts/lib/i18n-coverage.mjs` (the generator behind `npm run registry`) was run
over the base commit's `app/src` with this patch's three app source files overlaid. The same method
reproduces two known results exactly: the coverage file committed at the base, and a fresh measurement
of the shared tree.

## Verified on "base + patch" alone

An isolated copy of the base commit with only this patch applied, dependencies linked, not copied:

- `git apply --check` and `git apply --3way --check` against the base tree: clean. Applying to a
  throwaway clone's index and to extracted base files gave byte-identical results for all 11 files.
- App: `tsc --noEmit` clean; `check-i18n` 9,816 of 9,816 strings covered; 35 tests passed in 4 files —
  the 9 F-120 cases, 20 in `portal-seam-wiring`, and the two coverage suites, one of which checks the
  generated coverage file against a fresh measurement of the source.
- Contract: `tsc --noEmit` clean, 269 tests passed.
- Server: `tsc --noEmit` clean, which includes `tests/`.

## Not verified at export time

- **Server tests in isolation.** The database container was down when this was exported. The same
  server source passed earlier on the harness's disposable database: `portal-customer` 30 of 30 and
  the two `feature-gate` files, 45 in total.
- **Pixel layout.** Arabic labels and left-to-right figures were checked in the rendered DOM, not a browser.

## Decision to confirm in review

The implementation counts `credited` invoices as **Settled** and keeps credit notes out of **Total Paid**.

- **Total Paid** is `invoices.paid_halalas` summed over every invoice: money actually collected.
- **Settled** is status `paid` or `credited`: closed, nothing left to pay.
- **Outstanding** reuses the existing count: `unpaid`, `partial` or `overdue`.
- Drafts, a document awaiting or refused by ZATCA, and cancelled drafts count in `invoicesTotal` only.

That is consistent if "Total Paid" means money collected. One consequence to weigh: it is a gross
figure. An invoice can be part-paid and later fully credited (see `applyCreditToInvoice` in
`packages/contract/src/rules/money.ts`); it then counts as Settled, its payment stays in Total Paid,
and the matching amount becomes refundable on the credit note. If Total Paid should instead be net of
credits, that is a different figure and is not what this patch computes.
