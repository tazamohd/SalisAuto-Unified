/** The year-end close — finance F2-08.
 *
 *   - POST /accounting/year-end-close   close a fiscal year    accounting:a
 *   - GET  /accounting/year-end-closes  the close register     accounting:v
 *
 *  ── What the close is ───────────────────────────────────────────────────
 *
 *  At a year end revenue and expense stop being balances and become a result.
 *  The close entry debits every revenue account by its movement over the year,
 *  credits every expense account by its, and carries the net to
 *  `3100 Retained Earnings`. The year's trading then ends at zero in the P&L
 *  accounts and sits in equity, which is where the following year's accountant
 *  looks for it. Nothing new writes to `journal_lines`: this posts through
 *  `postJournalEntry` like an invoice does.
 *
 *  **The client sends a year and nothing else.** Every figure the close posts
 *  is the server's own arithmetic over the posted ledger, from the same
 *  `accountLedger` the statements and the Loss Account read (§A10). A route
 *  that accepted an amount would let a year be closed at a number the ledger
 *  does not hold, and the entry would still balance.
 *
 *  ── The lock, and the one hole in it ────────────────────────────────────
 *
 *  A year is closable only when every one of its twelve months is locked, and
 *  the close is dated the last day of the year — so the close is, by
 *  definition, a posting into a locked month. That contradiction was in the
 *  first draft of the plan and is resolved by the owner's decision of
 *  2026-11-07: the posting gateway admits `source = 'year_end_close'` into a
 *  locked month, gated on `accounting:a` and on every month being locked.
 *  The condition is stated and enforced in exactly one place —
 *  `accounting/periods.ts`, at `assertPeriodOpen` — and this route does not
 *  re-implement it, test it or work around it. If that exemption were removed,
 *  this route would start failing with the lock's own refusal, which is the
 *  correct way for it to fail.
 *
 *  The close writes one audit row (`action: 'close'`) naming the exemption, so
 *  the one posting that entered a locked year is answerable from the log.
 *
 *  ── One close per year, and no un-close ─────────────────────────────────
 *
 *  `year_end_closes_org_year_idx` (`drizzle/0158`) is the rule, and a second
 *  attempt is a 409 from the database with the posting it had already written
 *  rolled back. `assertNoOverlappingClose` below adds the rule the index
 *  cannot express — a month belongs to one closed year only — which matters
 *  because the fiscal-year boundary is a setting and can move. There is no reopen path in this phase, and reversing a close
 *  through `POST /accounting/journal-entries/:id/reverse` is refused with its
 *  reason in `routes/ledger.ts`: the mirror would be dated today — a different
 *  fiscal year — and `reversal` is not a source the reports exclude, so the
 *  undone year's revenue would reappear as *next* year's trading. Whether a
 *  closed year may be reopened at all is `drizzle/0157`'s open question for the
 *  tax adviser, and nothing here assumes an answer.
 *
 *  ── Why a closed year still reports its trading ─────────────────────────
 *
 *  Owner decision 2. Once the close posts, a report that summed ledger lines by
 *  year would show net income 0 for every closed year — arithmetically true and
 *  useless. So three call sites exclude `year_end_close` lines from a period's
 *  trading figures: `accountLedger`'s movement and period debit/credit (it
 *  stays in `closing`, or `unclosedEarnings` would double-count against
 *  retained earnings), `ledgerSplits` in `bi-reports.ts`, and
 *  `GET /accounting/reports/net-income-by-year`. Each carries the reason.
 *
 *  Gated `accounting:a`, the authority that locks a period — not `:c`, which is
 *  data entry. The owner holds `a` and not `c` (the matrix grants owner `vax`),
 *  which is the right way round here: closing a year is an act of ledger
 *  authority.
 */
import { and, desc, eq, gte, isNull, lte, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  RETAINED_EARNINGS_CODE,
  YEAR_END_CLOSE_SOURCE,
  formatSar,
  yearEndCloseCreate,
} from '@salis/contract'
import { fiscalYearBounds, fiscalYearOf, holdFiscalYearShut } from '../accounting/periods'
import { postJournalEntry } from '../accounting/posting'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { chartOfAccounts, fiscalPeriods, journalEntries, yearEndCloses } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { count } from '../present'
import { accountLedger, includesCarried, type AccountLedgerRow } from '../modules/finance/finance-statements.service'
import { readOrgDecision } from '../services/org-decisions'

export interface YearEndCloseDeps {
  db: Database
}

const MODULE = 'accounting'

type CloseRow = typeof yearEndCloses.$inferSelect

/** The close as a screen reads it. Money is the server's integer halalas with
 *  its formatted twin beside it, the shape every other finance row uses. */
function presentClose(row: CloseRow, entryCode: string | null) {
  return {
    _id: row.id,
    fiscalYear: row.fiscalYear,
    basis: row.basis,
    periodFrom: row.periodFrom,
    periodTo: row.periodTo,
    revenueHalalas: count(row.revenueHalalas),
    expenseHalalas: count(row.expenseHalalas),
    netIncomeHalalas: count(row.netIncomeHalalas),
    netIncome: formatSar(count(row.netIncomeHalalas)),
    retainedEarningsCode: row.retainedEarningsCode,
    retainedEarningsAfterHalalas: count(row.retainedEarningsAfterHalalas),
    retainedEarningsAfter: formatSar(count(row.retainedEarningsAfterHalalas)),
    journalEntryId: row.journalEntryId,
    journalEntryCode: entryCode,
    closedAt: row.closedAt.toISOString(),
    closedBy: row.closedBy,
    note: row.note ?? null,
  }
}

/** The register, newest year first, with each close's entry code joined in. */
async function readRegister(tx: Tx) {
  const rows = await tx
    .select({ close: yearEndCloses, entryCode: journalEntries.code })
    .from(yearEndCloses)
    .leftJoin(
      journalEntries,
      and(
        eq(journalEntries.id, yearEndCloses.journalEntryId),
        eq(journalEntries.orgId, yearEndCloses.orgId),
      ),
    )
    .where(isNull(yearEndCloses.deletedAt))
    .orderBy(desc(yearEndCloses.fiscalYear))
  return rows.map((row) => presentClose(row.close, row.entryCode ?? null))
}

/** The retained-earnings account as it stands now, or its absence said out
 *  loud. `3100` is in the seeded chart, so `exists: false` means a chart that
 *  was imported without it — and "no account" and "a zero balance" are
 *  different facts a screen must not read as one. Nothing here creates the
 *  account: a close is the wrong moment to be inventing an equity account, and
 *  the posting below will refuse with the gateway's own "no such account"
 *  rather than closing a year into a row conjured a second earlier. */
async function readRetainedEarnings(tx: Tx) {
  const [row] = await tx
    .select({ code: chartOfAccounts.code, name: chartOfAccounts.name, balanceHalalas: chartOfAccounts.balanceHalalas })
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.code, RETAINED_EARNINGS_CODE), isNull(chartOfAccounts.deletedAt)))
    .limit(1)
  return {
    accountCode: RETAINED_EARNINGS_CODE,
    exists: row !== undefined,
    name: row?.name ?? null,
    balanceHalalas: row ? count(row.balanceHalalas) : null,
    balance: row ? formatSar(count(row.balanceHalalas)) : null,
  }
}

/** The lines that zero one year's revenue and expense.
 *
 *  Each account is closed by its **movement over the year on its own natural
 *  side**, which is what `accountLedger` computes: a revenue account's
 *  credits-less-debits, an expense account's debits-less-credits. So the
 *  closing line is that movement on the opposite side, and a negative movement
 *  — a year whose credit notes exceeded its sales, or whose expense refunds
 *  exceeded its spending — closes on the same side it accumulated, which is
 *  the only way the account actually reaches zero.
 *
 *  Carried balances are deliberately not closed. A balance no journal line
 *  explains (`carriedHalalas`, the seeded or imported opening figure) has no
 *  date, so it belongs to no fiscal year; closing it into one year would be
 *  choosing a year for it at random. The Loss Account already names those
 *  balances separately, for the same reason. */
export function closingLines(accounts: readonly AccountLedgerRow[]): {
  lines: { accountCode: string; debitHalalas?: number; creditHalalas?: number }[]
  revenueHalalas: number
  expenseHalalas: number
} {
  const lines: { accountCode: string; debitHalalas?: number; creditHalalas?: number }[] = []
  let revenueHalalas = 0
  let expenseHalalas = 0

  for (const account of accounts) {
    if (account.movementHalalas === 0) continue
    const movement = account.movementHalalas
    if (account.type === 'Revenue') {
      revenueHalalas += movement
      lines.push(
        movement > 0
          ? { accountCode: account.code, debitHalalas: movement }
          : { accountCode: account.code, creditHalalas: -movement },
      )
    } else if (account.type === 'Expense') {
      expenseHalalas += movement
      lines.push(
        movement > 0
          ? { accountCode: account.code, creditHalalas: movement }
          : { accountCode: account.code, debitHalalas: -movement },
      )
    }
  }
  return { lines, revenueHalalas, expenseHalalas }
}

/** Closing a year is an act over the whole organization's books.
 *
 *  A branch-scoped login sees only its own branch's journal lines under RLS,
 *  so the movement it would close is its branch's share — and the entry would
 *  post against the organization's chart of accounts anyway. The result would
 *  be a close that is neither the branch's nor the organization's. Refused
 *  rather than silently scoped, with the reason.
 *
 *  `includesCarried` is the existing expression of "this login sees the whole
 *  organization" (it decides whether the undated carried balances may be added
 *  to a figure). Reused rather than re-listing the scopes, so a scope added
 *  later cannot mean one thing to the statements and another to the close. */
function assertOrgWide(principal: Principal): void {
  if (includesCarried(principal)) return
  throw ruleViolated(
    'A year-end close covers the whole organization, and this login sees one branch of the ledger. Close the year from an organization-wide login.',
  )
}

/** Refuses a close whose months are already inside a closed year.
 *
 *  The unique index on `(org_id, fiscal_year)` stops the same *label* being
 *  closed twice, and that is enough while the fiscal-year boundary never
 *  moves. It can move: `finance.fiscalYearStartMonth` (D-001) is an
 *  organization setting. Close FY2027 as a calendar year (Jan–Dec 2027), then
 *  switch the organization to an April start, and FY2026 becomes
 *  April 2026 – March 2027 — a different label covering three months that are
 *  already closed. Closing it would carry January to March 2027's trading to
 *  retained earnings a second time, and both closes would look correct in the
 *  register.
 *
 *  So the rule is the one that actually matters: a month belongs to at most
 *  one close. Checked against the bounds each close *recorded* (which is why
 *  `drizzle/0158` stores them) rather than recomputed from today's setting. */
async function assertNoOverlappingClose(
  tx: Tx,
  bounds: { year: number; from: string; to: string },
): Promise<void> {
  const [overlap] = await tx
    .select({ fiscalYear: yearEndCloses.fiscalYear, from: yearEndCloses.periodFrom, to: yearEndCloses.periodTo })
    .from(yearEndCloses)
    .where(
      and(
        isNull(yearEndCloses.deletedAt),
        lte(yearEndCloses.periodFrom, bounds.to),
        gte(yearEndCloses.periodTo, bounds.from),
      ),
    )
    .limit(1)
  if (!overlap) return
  throw conflict(
    `FY${bounds.year} (${bounds.from} to ${bounds.to}) overlaps FY${overlap.fiscalYear}, which is already closed (${overlap.from} to ${overlap.to}). A month belongs to one closed year only.`,
  )
}

export function registerYearEndCloseRoutes(app: FastifyInstance, deps: YearEndCloseDeps): void {
  /* --------------------------------------------------------- close a year */
  app.post('/accounting/year-end-close', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const parsed = yearEndCloseCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid year-end close.', issue?.path.join('.') || undefined)
    }
    const input = parsed.data

    const body = await withTenant(deps.db, principal, async (tx) => {
      assertOrgWide(principal)

      const startMonth = await readOrgDecision(tx, principal.orgId, 'finance.fiscalYearStartMonth')
      const bounds = fiscalYearBounds(startMonth, input.year)
      await assertNoOverlappingClose(tx, bounds)

      /* The year's gates **before** the ledger is read, not only inside the
       * posting below. `postJournalEntry` takes them on its way through the
       * lock exemption, which is too late to protect the sum this route is
       * about to compute: a posting into the year's last open month that
       * locked that month and committed in between would be outside the
       * snapshot read here, while the gateway's check still finds twelve
       * locked months and accepts. The entry would balance and the register
       * would record a result the ledger no longer holds. These gates are
       * `_xact_` locks, so taking them here holds them through the posting,
       * and the gateway's own call then re-takes locks this transaction
       * already owns. It also gives the "lock every month first" refusal
       * before any work. */
      await holdFiscalYearShut(tx, bounds)

      /* `withCarried: false` on purpose. The close moves what the year's
       * postings put into the P&L accounts, and `movementHalalas` is exactly
       * that figure whether carried balances are included or not — including
       * them would only populate `opening`/`closing`, which this route does
       * not read, and would invite the misreading that the close zeroes an
       * undated balance too. See `closingLines`. */
      const ledger = await accountLedger(tx, { from: bounds.from, to: bounds.to }, false)
      const { lines, revenueHalalas, expenseHalalas } = closingLines(ledger)
      const netIncomeHalalas = revenueHalalas - expenseHalalas

      if (lines.length === 0) {
        throw ruleViolated(
          `FY${input.year} (${bounds.from} to ${bounds.to}) has no revenue or expense posted in it, so there is nothing to close.`,
          'year',
        )
      }

      /* The result line. Omitted when the year broke down to exactly zero —
       * the revenue and expense lines already balance each other then, and a
       * zero line is dropped by the posting gateway anyway. */
      if (netIncomeHalalas !== 0) {
        lines.push(
          netIncomeHalalas > 0
            ? { accountCode: RETAINED_EARNINGS_CODE, creditHalalas: netIncomeHalalas }
            : { accountCode: RETAINED_EARNINGS_CODE, debitHalalas: -netIncomeHalalas },
        )
      }

      /* The close row's id is minted first so it can be the posting's
       * `source_id`, which is the discipline every other posting follows:
       * `source_id` names the document that caused the entry. */
      const closeId = ulid()
      const entryId = await postJournalEntry(tx, principal, {
        /* The misc book, where a manual entry and a reversal are also filed
         * (finance F1-03): the close is not a sale, a purchase or a bank
         * movement, and inventing a seventh journal for one entry a year
         * would be a book nobody opens. */
        journal: 'MISC',
        /* The last day of the fiscal year — where an accountant expects to
         * find it, and the date the lock exemption requires. */
        entryDate: bounds.to,
        ref: `FY${input.year}`,
        narration: `Year-end close FY${input.year} (${bounds.from} to ${bounds.to})`,
        source: YEAR_END_CLOSE_SOURCE,
        sourceId: closeId,
        /* The organization's entry, not a branch's: `lines` was summed over
         * every branch's ledger (`assertOrgWide` above is what makes that
         * sum the caller's to take), so a NULL `branch_id` is the only
         * attribution that is true of it — the same reasoning the close row
         * below and `fiscal_periods` both state. With the closer's branch on
         * it, a branch-scoped reader would see that one branch carrying the
         * whole organization's close and every other branch's revenue
         * standing unclosed. */
        orgWide: true,
        lines,
      })

      const retained = await readRetainedEarnings(tx)

      /* A second close of the same year fails here on
       * `year_end_closes_org_year_idx`, and the posting above rolls back with
       * it. `app.ts` turns the unique violation into a 409. */
      const [row] = await tx
        .insert(yearEndCloses)
        .values({
          id: closeId,
          orgId: principal.orgId,
          /* Null: a year is closed for the books, and the books are the
           * organization's. A NULL-branch row is visible to every branch. */
          branchId: null,
          fiscalYear: input.year,
          basis: bounds.basis,
          periodFrom: bounds.from,
          periodTo: bounds.to,
          revenueHalalas,
          expenseHalalas,
          netIncomeHalalas,
          retainedEarningsCode: RETAINED_EARNINGS_CODE,
          retainedEarningsAfterHalalas: retained.balanceHalalas ?? 0,
          journalEntryId: entryId,
          closedAt: new Date(),
          closedBy: principal.userId,
          note: input.note ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw ruleViolated('The year-end close could not be recorded.')

      const [entry] = await tx
        .select({ code: journalEntries.code })
        .from(journalEntries)
        .where(eq(journalEntries.id, entryId))
        .limit(1)
      const presented = presentClose(row, entry?.code ?? null)

      await writeAudit(tx, {
        actor: principal,
        action: 'close',
        entity: 'year_end_close',
        entityId: closeId,
        after: {
          ...presented,
          /* Said in the audit row, not only in the code: this posting entered
           * months that were already locked, under the one exemption the lock
           * has (`accounting/periods.ts`). */
          lockExemption: YEAR_END_CLOSE_SOURCE,
          monthsLocked: bounds.months,
        },
        ...metaOf(request),
      })

      /* `retained` was read after the posting and before this insert, which
       * touches no account, so it is already this close's answer. */
      return { close: presented, retainedEarnings: retained }
    })
    reply.code(201)
    return body
  })

  /* ------------------------------------------------------- the register */
  app.get('/accounting/year-end-closes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const startMonth = await readOrgDecision(tx, principal.orgId, 'finance.fiscalYearStartMonth')
      return {
        rows: await readRegister(tx),
        retainedEarnings: await readRetainedEarnings(tx),
        /* So a screen can name the year it is about to close without
         * computing a fiscal-year boundary itself (D-001). */
        fiscalYearStartMonth: startMonth,
        fiscalYearDecision: 'D-001' as const,
        /* The years that can be closed next, newest first: a year with
         * postings, every month of it locked, and no close yet. Computed here
         * because the three conditions are the server's (the lock, the
         * ledger and the register), and a screen that guessed them would
         * offer a button that 422s. */
        closable: await closableYears(tx, startMonth),
      }
    })
  })
}

/** Which fiscal years are ready to close, newest first.
 *
 *  A year qualifies when the ledger has a posted entry dated inside it, every
 *  one of its months is locked, and it has no close row. The lock condition is
 *  read here and *enforced* in `accounting/periods.ts`: this is the screen's
 *  question ("what can I close?"), not the rule, and the two cannot drift
 *  because the attempt is still refused by the gateway if they ever did. */
async function closableYears(tx: Tx, startMonth: number | null): Promise<number[]> {
  const entryMonths = (await tx.execute(sql`
    select distinct to_char(${journalEntries.entryDate}, 'YYYY-MM') as month
      from ${journalEntries}
     where ${journalEntries.deletedAt} is null
       and ${journalEntries.status} = 'posted'
       and ${journalEntries.source} is distinct from ${YEAR_END_CLOSE_SOURCE}
  `)) as unknown as { month: string }[]
  if (entryMonths.length === 0) return []

  const closed = new Set(
    (
      await tx
        .select({ fiscalYear: yearEndCloses.fiscalYear })
        .from(yearEndCloses)
        .where(isNull(yearEndCloses.deletedAt))
    ).map((row) => row.fiscalYear),
  )

  const lockedRows = await tx
    .select({ period: fiscalPeriods.period, status: fiscalPeriods.status })
    .from(fiscalPeriods)
    .where(isNull(fiscalPeriods.deletedAt))
  const locked = new Set(
    lockedRows.filter((row) => row.status === 'locked').map((row) => row.period),
  )

  /* `fiscalYearOf` rather than the same comparison written again: which year a
   * month belongs to is one rule, and a second copy of it here would offer a
   * year the close itself computes differently. */
  const years = new Set(entryMonths.map(({ month }) => fiscalYearOf(startMonth, `${month}-01`)))

  return [...years]
    .filter((year) => !closed.has(year))
    .filter((year) => fiscalYearBounds(startMonth, year).months.every((month) => locked.has(month)))
    .sort((a, b) => b - a)
}
