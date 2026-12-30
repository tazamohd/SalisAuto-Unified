/** The year-end close (finance F2-08): closing a fiscal year into retained
 *  earnings, and the register of closes with the years ready to close next.
 *
 *  Every figure a close posts is computed here from the posted ledger through
 *  `accountLedger` — the client sends a year and nothing else — and posted
 *  through `postJournalEntry` like any other document. The lock exemption that
 *  lets the close into a locked year lives in `accounting/periods.ts`, not
 *  here. Queries live in `year-end-close.repository.ts`; the grants
 *  (`accounting:a` to close, `accounting:v` to read) are checked by the route.
 */
import { ulid } from 'ulid'
import { RETAINED_EARNINGS_CODE, YEAR_END_CLOSE_SOURCE, formatSar, type YearEndCloseCreate } from '@salis/contract'
import { fiscalYearBounds, fiscalYearOf, holdFiscalYearShut } from '../../accounting/periods'
import { postJournalEntry } from '../../accounting/posting'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, ruleViolated } from '../../http/errors'
import { count } from '../../present'
import { accountLedger, includesCarried, type AccountLedgerRow } from '../finance/finance-statements.service'
import { readOrgDecision } from '../../services/org-decisions'
import * as repo from './year-end-close.repository'
import type { CloseRow } from './year-end-close.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/* ─────────────────────────────────────────────────────────── presenting */

/** The close as a screen reads it. Money is the server's integer halalas with
 *  its formatted twin beside it, the shape every other finance row uses. */
export function presentClose(row: CloseRow, entryCode: string | null) {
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

/* ─────────────────────────────────────────────────────────────── reads */

/** The register, newest year first, with each close's entry code joined in. */
async function readRegister(tx: Tx) {
  const rows = await repo.listCloses(tx)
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
  const row = await repo.findRetainedEarningsAccount(tx)
  return {
    accountCode: RETAINED_EARNINGS_CODE,
    exists: row !== undefined,
    name: row?.name ?? null,
    balanceHalalas: row ? count(row.balanceHalalas) : null,
    balance: row ? formatSar(count(row.balanceHalalas)) : null,
  }
}

/** Which fiscal years are ready to close, newest first.
 *
 *  A year qualifies when the ledger has a posted entry dated inside it, every
 *  one of its months is locked, and it has no close row. The lock condition is
 *  read here and *enforced* in `accounting/periods.ts`: this is the screen's
 *  question ("what can I close?"), not the rule, and the two cannot drift
 *  because the attempt is still refused by the gateway if they ever did. */
async function closableYears(tx: Tx, startMonth: number | null): Promise<number[]> {
  const entryMonths = await repo.listEntryMonths(tx)
  if (entryMonths.length === 0) return []

  const closed = new Set((await repo.listClosedYears(tx)).map((row) => row.fiscalYear))

  const lockedRows = await repo.listPeriodStatuses(tx)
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

/** `GET /accounting/year-end-closes`: the register, the retained-earnings
 *  account, and the years that can be closed next. */
export async function register(tx: Tx, principal: Principal) {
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
}

/* ─────────────────────────────────────────────────────────────── rules */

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
  const overlap = await repo.findOverlappingClose(tx, bounds.from, bounds.to)
  if (!overlap) return
  throw conflict(
    `FY${bounds.year} (${bounds.from} to ${bounds.to}) overlaps FY${overlap.fiscalYear}, which is already closed (${overlap.from} to ${overlap.to}). A month belongs to one closed year only.`,
  )
}

/* ─────────────────────────────────────────────────────────── the close */

/** `POST /accounting/year-end-close`: post the closing entry for one fiscal
 *  year, record the close row, and audit it. */
export async function closeYear(
  tx: Tx,
  principal: Principal,
  input: YearEndCloseCreate,
  meta: AuditMeta = {},
) {
  assertOrgWide(principal)

  const startMonth = await readOrgDecision(tx, principal.orgId, 'finance.fiscalYearStartMonth')
  const bounds = fiscalYearBounds(startMonth, input.year)
  await assertNoOverlappingClose(tx, bounds)

  /* The year's gates **before** the ledger is read, not only inside the
   * posting below. `postJournalEntry` takes them on its way through the
   * lock exemption, which is too late to protect the sum this function is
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
   * them would only populate `opening`/`closing`, which this function does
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
  const row = await repo.insertClose(tx, {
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
  if (!row) throw ruleViolated('The year-end close could not be recorded.')

  const entry = await repo.findEntryCode(tx, entryId)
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
    ...meta,
  })

  /* `retained` was read after the posting and before this insert, which
   * touches no account, so it is already this close's answer. */
  return { close: presented, retainedEarnings: retained }
}
