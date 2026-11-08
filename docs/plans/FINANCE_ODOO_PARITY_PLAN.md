# Finance & Accounting — Odoo parity, SALIS touch

Plan only. No code in this document's change. Status of every claim below was read
from the working tree on 2026-11-01 (migrations through `0145`).

## 1. The two halves of the goal

**Inherit the functionality.** An accountant who closes a month in Odoo must be able
to close a month here: post a manual entry, lock a period, age the receivables, see a
partner ledger, reconcile a bank line, file VAT with input tax in it.

**Do not inherit the interface.** Odoo Accounting is roughly forty menu items, a
journal picker on every form, and a reconciliation widget that assumes a desktop and a
trained bookkeeper. SALIS gets **five screens and one report drawer**, mobile-first,
bilingual, blue/orange. The rule for every decision below: *the accountant's intent is
the screen; the ledger mechanics are the server's problem.*

## 2. What already exists (do not rebuild)

| Capability | Where |
|---|---|
| Double-entry posting gateway, balance rule, one-post-per-event | `server/src/accounting/posting.ts` |
| Chart of accounts + balances, journal entries + lines | `chart_of_accounts`, `journal_entries`, `journal_lines` |
| Invoices, issue, hash chain, ZATCA Phase 2, credit & debit notes | `routes/invoices.ts`, `routes/debit-notes.ts`, `src/zatca/` |
| Payments, gateway payments, card refunds, receipts | `routes/payments.ts` |
| Supplier bills + payments + post + void, payables summary | `routes/payables.ts` |
| Expenses approve/pay, budgets with transitions | `routes/expenses.ts`, `routes/budgets.ts` |
| Trial balance, balance sheet, P&L, direct cash flow, net income by year, account activity | `routes/finance-reports.ts`, `routes/finance-statements.ts` |
| Output-VAT return, fiscal-year basis (`finance.fiscalYearStartMonth`, D-001) | `routes/finance-reports.ts`, `routes/finance-statements.ts` |
| Payroll run posting, commission statements | `routes/payroll.ts`, `routes/commissions.ts` |
| Bank statement lines + 1:1 match to a receipt | `bank_statements`, `routes/bank.ts` |
| ~35 accounting screens, already gated, already bilingual | `app/src/screens/accounting/` |

The frontend is further ahead than the server. Most of those screens are honest
`ReportGap` states naming the endpoint they want (`app/src/screens/accounting/reporting.ts`
`AGGREGATE_GAP`). **This plan is mostly server work that lights up screens that already exist.**

## 3. Odoo feature map — take / shrink / drop

| Odoo | Decision | SALIS form |
|---|---|---|
| Chart of accounts | **Take** | Make `accounting/coa` writable; guard code/type/parent, refuse delete once posted to |
| Journals (sales, purchase, bank, cash, misc) | **Shrink** | `journal_entries.journal` becomes an enum column set by the posting gateway. Never a user-facing picker. |
| Manual journal entries, draft → posted, reverse | **Take** | One modal, already drawn (`JournalEntryFormModal.tsx`). Post and reverse; no edit after post. |
| Lock dates, fiscal year close, retained earnings | **Take** | `fiscal_periods` with a lock date; one year-end close entry; retained-earnings account provisioned |
| Payment terms, due dates, follow-up levels | **Shrink** | Three stock terms (on receipt / 15 / 30 days) on the invoice, one due date, one reminder ladder. No per-partner follow-up editor. |
| AR / AP aging, partner ledger, customer statement | **Take** | Server-computed buckets (0/30/60/90+) and one partner ledger endpoint serving both sides |
| Payment registration, partial & multi-invoice allocation, outstanding payments | **Take** | A payment may settle several invoices; unallocated balance is visible and allocatable |
| Internal transfers between cash/bank | **Take** (small) | One posting type, one form |
| Bank statement import + reconciliation workbench | **Shrink** | CSV import behind a port, then a one-screen match queue: suggestion, accept, or pick. No reconciliation-model rule builder. |
| Taxes: VAT, input tax, tax report | **Take** | Close `inputVatModelled: false` — input VAT already posts from supplier bills (account `1400`) |
| Tax grids, multiple tax groups | **Drop** | One VAT rate from one source of truth; ZATCA governs the document |
| Analytic accounting, analytic plans & distributions | **Shrink** | A single optional cost-centre (`departments`) reference on a journal line. No distribution percentages. |
| Fixed assets + depreciation schedules | **Take** (phase 4) | Asset register, straight-line only, monthly depreciation posting |
| Deferred revenue / expense | **Drop** | Not a workshop problem; revisit if a fleet contract demands it |
| Recurring entries | **Drop for now** | `maintenance_schedules` proves the pattern exists; no accounting need yet |
| Multi-currency | **Drop** | SAR only. `money()` is integer halalas throughout; introducing currency touches every money column. State this as a product limit, not an oversight. |
| Budgets | **Have it** | `routes/budgets.ts` already does Odoo's budget + variance |
| Accounting Overview dashboard (per journal) | **Shrink** | One "Close the month" screen, below |
| Audit trail / inalterability | **Have it** | Hash chain on invoices, `writeAudit` on every route, posting is one gateway |

## 4. The five screens

Everything else in `app/src/screens/accounting/` becomes a view inside one of these,
or a row in the report drawer. No screen gets a second navigation level.

1. **Money In** — invoices, their payments, aging buckets, the reminder ladder. One list, one filter row, one detail drawer.
2. **Money Out** — supplier bills, expenses, payroll and commission runs, AP aging. Same shape as Money In, mirrored.
3. **Bank** — statement lines in a match queue plus internal transfers. A line is matched in one tap when the server suggests, two when it does not.
4. **Ledger** — chart of accounts, journal entries, manual entry, reverse. The only screen that speaks debit/credit.
5. **Close the month** — the one screen with no Odoo equivalent and the reason to build this: *period → what is unposted, what is unreconciled, what is unpaid, VAT due → lock*. A checklist, not a dashboard.

**Report drawer** (not a screen): trial balance, balance sheet, P&L, cash flow, partner ledger, aging, VAT return, budget variance. Each is a server aggregate rendered in the same table component with the same period picker (`PeriodControls.tsx`) and the same CSV export (`reporting.ts` `toCsv`).

Interaction budget, enforced in review: **a number is never typed twice**, **a screen asks at most four questions**, **every money figure on screen came from the server** (§A10, already the house rule).

## 5. Phases

Contract entity → migration → route → screen, in that order, per `AGENTS.md`.
Migration numbers reserved: **0149–0163** (0147 went to F1-01's `0147_coa_odoo_fields` and 0148 to `0148_daily_closes`, both already applied on `main`, so every number below shifted up by two). Each phase ends with the full gate run and is independently shippable.

### Phase 1 — The ledger becomes writable (0149–0151) — **DONE, 2026-11-06**
- `accounting/coa` writable, with a retire guard for an account carrying a balance, children or ledger lines (`drizzle/0148`). The `code`/`type` freeze this phase shipped was **superseded by F1-01** (`drizzle/0147_coa_odoo_fields`, merged from `main`): `type` is no longer an input at all — it is derived from `accountType` by the `chart_of_accounts_sync_class()` trigger — and a re-code is refused only once journal lines exist, not on every path. `AccountFormModal` and `coa-writers.ts` are F1-01's; this phase's cycle check, `children_count` upkeep and three retire refusals were folded into them.
- `POST /accounting/journal-entries` and `POST /accounting/journal-entries/:id/reverse`, both through `postJournalEntry` — still the only writer to `journal_lines`.
- `journal_entries.journal` column, backfilled from `source` by the contract's one map.
- `fiscal_periods` + `assertPeriodOpen` inside the posting gateway, so a locked month stops an invoice and a payment as well as an accrual.
- Lights up: `JournalEntryFormModal` (rewritten — it previously pointed at a collection that is not writable and could never save), `AccountFormModal` (rewritten — it previously sent five account classes the server has never had), and a new `PeriodLock` panel.

**Three decisions taken during the build, each of which removes a screen:**

1. **A manual entry is posted on creation. There is no draft journal entry.** Keeping one means a second write path into `journal_lines`, which is the one thing the posting gateway exists to prevent and the one thing `drizzle/0106` makes the database refuse once an entry is posted. A manual entry is one form submitted in one go. Reversible later if a real need appears; nothing in the schema forbids drafts.
2. **No new permissions.** The RBAC matrix is generated from the design bundle and asserted identical by `rbac-parity.test.ts`, so a new module id is a cross-repository change. Posting is `accounting:c`, reversing and locking are `accounting:a` — which already gives segregation of duties between data entry and ledger authority without inventing a cell.
3. **One lock date, not Odoo's two.** A second "advisors may still post" date answers a question the permission matrix answers already, and two dates that disagree are a support call.

Open question this phase could not answer, for the tax adviser: **may a filed period be reopened at all, and how long may one stay open?** The build neither assumes nor enforces an answer — reopening is an authorised action that records who did it and why.

**Open decision left by the F1-01 merge, for the owner: which account-code rule should the chart enforce?** Two now coexist in the contract and neither is applied twice to the same field, so nothing is broken either way:

| rule | where | accepts |
| --- | --- | --- |
| `accountCode` in `entities/ledger.ts` (Phase 1) | a journal line's `accountCode`, and pinned by `app/tests/ledger-balance.test.ts` against `ACCOUNT_CODE_RE` in `ledger-api.ts` | 2–24 chars, must start alphanumeric, digits/letters/dots/hyphens, **no underscore** |
| `accountCode` in `entities/account.ts` (F1-01) | the chart itself, via `accountCreate` — what the Add/Edit Account modal validates | 1–24 chars, digits/letters/dots/hyphens/**underscores**, any leading character |

The consequence is user-visible: under F1-01's rule a tenant can open an account `_1100` or `.x` that a journal line referencing it by code would then be refused for. Picking one rule is a one-line change in whichever file loses; picking F1-01's also means retiring `ACCOUNT_CODE_RE` and its pinning test.

### Phase 2 — Receivables and payables as an accountant sees them (0152–0154)
- Payment terms + `invoices.due_date`; `GET /accounting/reports/aging` (both sides, server buckets); `GET /accounting/reports/partner-ledger`.
- Payment allocation across invoices; unallocated balance; internal transfers.
- Reminder ladder on overdue invoices, reusing the notification stack.
- Lights up: `AccountsReceivable`, `AccountsPayable`, `PartnersCurrentAccount`, Money In / Money Out.

### Phase 3 — Bank and tax finish (0155 — one migration shipped, not three)
- CSV statement import behind `server/src/gov/ports/` style port (no bank API guessed, no endpoint invented); match queue with server-side suggestions; match to a payment or a journal entry, not only a receipt.
- Input VAT into the return; `inputVatModelled` becomes true; VAT return gains its net payable.
- Lights up: `BankReconciliation`, `BankAccountManagement`, `TaxManagement`.

### Phase 4 — Close and assets (numbers assigned at dispatch, contiguous from the then-current tip)
- Year-end close entry, retained-earnings account, `RetainedEarnings` and `LossAccount` screens become real (currently blocked by their own documented absence).
- Asset register, straight-line depreciation posting. `AssetsManagement` stops being a view of asset *accounts*.
- **Close the month** screen. Two of its panels — "what is unpaid" and "what is unreconciled" — depend on Phase 2's aging endpoint and Phase 3's match queue, so it must run after both.

**Owner decisions, settled 2026-11-07. Build to these; do not re-litigate them.**

1. **The year-end close gets a narrow exemption from the fiscal period lock.**
   The design in the first draft of this plan was self-contradictory: it required
   every month of the year to be locked *and* the close to be dated inside that
   year, which `assertPeriodOpen` — added in Phase 1, inside the posting gateway —
   refuses. The close entry is therefore the one posting a locked year must still
   accept. `postJournalEntry` gains an exemption for `source = 'year_end_close'`
   only, gated on `accounting:a` **and** on every month of that fiscal year
   already being locked, stated in one place and audited. The close is dated the
   last day of the fiscal year, where an accountant expects to find it.
   The alternative — dating the close into the following year to dodge the lock —
   was rejected: a closing entry that does not sit in the year it closes misleads
   whoever audits the ledger later, and the workaround would be invisible in
   review. This is a deliberate, documented hole in the lock, not an oversight;
   whoever implements it should say so in the code at the exemption.

2. **A closed year keeps reporting the trading it actually did.**
   Once the close entry posts, it zeroes revenue and expense for that year, so a
   report that sums ledger lines by entry year would show net income 0 for every
   closed year. That is arithmetically true of the ledger and useless to the
   reader. `GET /accounting/reports/net-income-by-year` must therefore exclude
   `source = 'year_end_close'` lines, and so must `bi-reports.ts`, which claims
   parity with it. In `finance-statements.ts`, `accountLedger` excludes the close
   from `movement` and from the period debit/credit but **keeps** it in `closing`,
   or `unclosedEarnings` double-counts against retained earnings on the balance
   sheet; equity movement excludes it too, so `movementCheck` stays zero.
   Four existing assertions that `periodClosesTracked` is false will need
   updating: `server/tests/finance-statements.test.ts:115`,
   `server/tests/net-income-by-year.test.ts:116`,
   `app/tests/component/retained-earnings.test.tsx` and
   `app/tests/component/pack-aa-finance.test.tsx`.

**Phase 4A built, 2026-11-07 (migration 0156).** The year-end close, the
retained-earnings account and both report exclusions. What a reader should know
without opening the diff:

- The close is `POST /accounting/year-end-close` (`accounting:a`), and the
  register is `GET /accounting/year-end-closes`. The client sends a **year and
  nothing else**: every figure posted is `accountLedger`'s own arithmetic over
  the year, so a year cannot be closed at a number the ledger does not hold.
- `3100 Retained Earnings` is **provisioned on first use** like `1400` and
  `2200`, not seeded — an organization that has never closed a year does not
  carry it, and the screen says "no account yet" rather than showing a zero.
  `PROVISIONED_ACCOUNTS` gained its first `Equity` entry.
- The exemption lives in **one** place, `assertPeriodOpen` in
  `server/src/accounting/periods.ts`, with the comment this plan asked for: it
  is a deliberate documented hole, gated on the source, on `accounting:a`, and
  on every month of the year being locked, and the close is audited as
  `action: 'close'` naming the exemption it used.
- `year_end_closes` exists because two facts cannot be re-derived from the
  entry: the twelve months the close covered (`finance.fiscalYearStartMonth` can
  change afterwards) and where retained earnings stood immediately after it (the
  next posting to `3100` moves it). `year_end_closes_org_year_idx` is the
  one-close-per-year rule; `journal_entries_source_uniq` is not, because the
  close's `source_id` is the register row's id. One rule the index cannot
  express was added with it: a month belongs to **one** closed year, checked
  against the bounds each close recorded. Without it, closing a calendar FY2027
  and then switching the organization to an April start makes FY2026 (April
  2026 – March 2027) closable and carries January–March 2027 to retained
  earnings twice, with both closes looking correct in the register.
- The exclusion is **one** predicate, `EXCLUDES_CLOSE`, declared with its
  argument in `finance-statements.ts` and imported by the other two call sites
  (`ledgerSplits` in `bi-reports.ts`, `net-income-by-year`). One correction to
  the design in this section: excluding the close from
  `movement` is not enough on its own, because `closing` was computed as
  `opening + movement`. `accountLedger` now carries a second period aggregate
  (`period_net`, close included) that `closingHalalas` is built from, which is
  what actually keeps the close out of trading and in the balance.
- **There is no un-close.** Reversing the close through
  `POST /accounting/journal-entries/:id/reverse` is refused with its reason: the
  mirror would be dated in a later fiscal year and `reversal` is not an excluded
  source, so the undone year's revenue would reappear as next year's trading.
  Whether a closed year may be reopened at all is still 0151's open question.
- All four `periodClosesTracked` assertions named below were where this section
  said they were. Two more moved with them and are recorded here because this
  section did not predict them: `retainedEarningsTracked` at
  `server/tests/net-income-by-year.test.ts:115` (an account now exists, so the
  flag could not stay false), and the copy on `RetainedEarnings.tsx` that said
  the chart has no retained-earnings account and the ledger records no period
  closes — both of which had Arabic in `ar-overrides-2.ts` and were pruned.

Still open for the owner, and not assumed by Phase 2's build: whether unapplied
customer money should post to `2400 Customer Advances` as built, or stay off the
ledger until it is applied.

### Phase 5 — Consolidate the surface — **DO NOT BUILD AS WRITTEN**
See `docs/plans/FINANCE_PHASE5_CONSOLIDATION.md`: there are **49** finance and
accounting screens, not the "~35" §4 assumed; every endpoint named in
`AGGREGATE_GAP` is already served, so "retire the screens that only name a gap"
retires nothing; 15 of the 49 have no home in five screens because they are not
reports (a budget lifecycle, a report *builder*, an HR directory, a print
document); the contents span six permission modules, and `advisor`/`frontdesk`
hold `invoices` and `payments` with no `accounting` cell at all, so one module per
screen would lock the front desk out of invoicing; and no phase was ever assigned
to *create* Money In, Money Out, Bank or Ledger. §4 needs rework or Phase 5 needs
shrinking to the genuinely duplicated screens. 20 questions are listed there.

### Phase 5 (original text, superseded above)
- Fold the ~35 screens into the five; retire the ones that only existed to name a gap; `npm run registry`.
- Cost-centre reference on journal lines; `CostCenters` becomes real rather than a department directory.

## 6. Things to settle before Phase 1 starts

1. **SAR only — confirmed?** Multi-currency is the one decision that is expensive to reverse later.
2. **Who may post?** New permissions are needed (`accounting.journal.post`, `accounting.period.lock`, `accounting.coa.write`). Segregation of duties: may the person who posts also lock?
3. **Lock semantics.** Odoo has two lock dates (all users / advisors). One is simpler; is one enough for an auditor?
4. **Reminder ladder.** How many steps, on what days, over which channel — this one touches customers, so it needs the owner's answer, not a default.
5. **Bank feeds.** CSV import only in Phase 3. A live bank API is a third-party dependency and gets a port, a doc of open questions, and an explicit `GovAccessNotConfigured`-style refusal — never a guessed endpoint.

## 7. Boundaries honoured

- ZATCA XML, hash chain and QR are **not touched** by any phase (G-06 in `docs/gov-access/REGISTER.md`).
- Bank and payment-provider access stays behind a port with an explicit unconfigured error (G-16 precedent).
- Every new tenant table gets RLS in the style of `0085`/`0086`, every route gets `requirePermission`, every read goes through `withTenant()`.
- Every new money figure on a screen is a server aggregate. No client-side summing.
