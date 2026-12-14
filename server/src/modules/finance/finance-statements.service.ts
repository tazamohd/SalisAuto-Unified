/** Finance statements: the rules behind the period financial statements,
 *  derived from the posted ledger (BLK-013 wave 2,
 *  pack AA — Assets, Liabilities, Capital, Loss Account, Partners' Current
 *  Account and Cash Flow Statement).
 *
 *  **One derivation, reused.** Every figure here comes from `accountLedger`
 *  below, which is the same arithmetic the existing reports use, extended by a
 *  period:
 *
 *  - It reads `journal_lines` joined to their `journal_entries` header and to
 *    the `chart_of_accounts` row by `(org_id, account_code)` — the join
 *    `GET /accounting/reports/net-income-by-year` makes — and counts only
 *    `status = 'posted'` entries, as that report and the trial balance do.
 *  - Each account's figure is placed on its natural side by its recorded
 *    `type`: Assets and Expense are debit-normal, Liabilities, Equity and
 *    Revenue credit-normal — the trial balance's CASE, and `DEBIT_POSITIVE` in
 *    `accounting/posting.ts`.
 *
 *  **Balances the ledger does not explain.** `chart_of_accounts.balance_halalas`
 *  is what the trial balance reports, and `postJournalEntry` moves it with
 *  every posting. It also carries whatever the account held before any line
 *  was posted — the seeded or imported opening balances, which no journal line
 *  records. That remainder is `carriedHalalas` = stored balance − the natural
 *  sum of every posted line, reported per account rather than hidden, and it is
 *  what lets a closing balance here equal the trial balance's figure exactly.
 *
 *  It is organization-level. A branch-scoped caller (a branch manager) sees
 *  only its own branch's journal lines under RLS, so adding an org-wide
 *  remainder to a branch's lines would produce a figure that is neither. For
 *  that caller the carried balances are left out and the response says so
 *  (`carriedBalancesIncluded: false`): the statements are then the branch's own
 *  posted activity.
 *
 *  **Periods.** `?from=&to=` (YYYY-MM-DD) or `?year=YYYY`. A year is a fiscal
 *  year when the organization has set `finance.fiscalYearStartMonth` (D-001)
 *  and a calendar year when it has not; the response's `period.basis` says
 *  which, so a screen can state it. No bound means all time.
 *
 *  The route checks `accounting:v`, like every other ledger report, before
 *  any of this runs. Queries live in `finance-statements.repository.ts`; this
 *  file turns their sums into figures and is also what the other ledger
 *  reports (BI, budgets, year-end close, sales targets) reuse.
 */
import type { Principal, Tx } from '../../db/tenant'
import { readRoleAccounts } from '../../accounting/accounts'
import { badRequest } from '../../http/errors'
import { readOrgDecision } from '../../services/org-decisions'
import * as repo from './finance-statements.repository'

export { EXCLUDES_CLOSE, rows } from './finance-statements.repository'

/* ------------------------------------------------------------------ helpers */

/** The driver returns bigint sums as strings and counts as numbers. */
export function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** The five classes the chart of accounts records in `type`. */
export const ACCOUNT_CLASSES = ['Assets', 'Liabilities', 'Equity', 'Revenue', 'Expense'] as const
export type AccountClass = (typeof ACCOUNT_CLASSES)[number]

const DEBIT_NORMAL = new Set<string>(['Assets', 'Expense'])

/** A net debit (debit − credit) placed on the account's natural side. */
export function natural(type: string, netDebit: number): number {
  return DEBIT_NORMAL.has(type) ? netDebit : -netDebit
}

/* ------------------------------------------------------------------ periods */

export type PeriodBasis = 'all' | 'range' | 'fiscal' | 'calendar'

export interface Period {
  from: string | null
  to: string | null
  basis: PeriodBasis
  /** The year a `?year=` request named, labelled by the year it starts in. */
  year: number | null
  /** D-001. Null when the organization has not set it. */
  fiscalYearStartMonth: number | null
  fiscalYearDecision: 'D-001'
  /** The year (fiscal when configured, calendar otherwise) today falls in, so
   *  a screen can offer "this year" without computing a boundary itself. */
  currentYear: number
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const YEAR = /^\d{4}$/

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** The day before `YYYY-MM-01`, as YYYY-MM-DD. */
function dayBefore(year: number, month: number): string {
  const d = new Date(Date.UTC(year, month - 1, 1) - 86_400_000)
  return d.toISOString().slice(0, 10)
}

/** Resolves `?from=&to=` or `?year=` against the organization's fiscal-year
 *  setting. Bad input is a 400, never a silently-ignored filter. */
export async function resolvePeriod(
  tx: Tx,
  principal: Principal,
  rawQuery: unknown,
): Promise<Period> {
  const query = (rawQuery ?? {}) as Record<string, unknown>
  const read = (key: string, pattern: RegExp, hint: string): string | null => {
    const value = query[key]
    if (value === undefined || value === '') return null
    if (typeof value !== 'string' || !pattern.test(value)) {
      throw badRequest(`"${key}" must be ${hint}.`, key)
    }
    return value
  }
  const from = read('from', ISO_DATE, 'a YYYY-MM-DD date')
  const to = read('to', ISO_DATE, 'a YYYY-MM-DD date')
  const yearRaw = read('year', YEAR, 'a four-digit year')

  const startMonth = await readOrgDecision(tx, principal.orgId, 'finance.fiscalYearStartMonth')
  const today = new Date()
  const thisYear = today.getUTCFullYear()
  const currentYear =
    startMonth !== null && today.getUTCMonth() + 1 < startMonth ? thisYear - 1 : thisYear

  const base = { fiscalYearStartMonth: startMonth, fiscalYearDecision: 'D-001' as const, currentYear }

  if (yearRaw !== null) {
    if (from !== null || to !== null) {
      throw badRequest('Ask for either a year or a from/to range, not both.', 'year')
    }
    const year = Number(yearRaw)
    if (startMonth !== null) {
      return {
        ...base,
        basis: 'fiscal',
        year,
        from: `${year}-${pad2(startMonth)}-01`,
        to: dayBefore(year + 1, startMonth),
      }
    }
    return { ...base, basis: 'calendar', year, from: `${year}-01-01`, to: `${year}-12-31` }
  }

  if (from !== null && to !== null && from > to) {
    throw badRequest('"from" must be on or before "to".', 'from')
  }
  return { ...base, basis: from === null && to === null ? 'all' : 'range', year: null, from, to }
}

/* ------------------------------------------------------------ the ledger */

export interface AccountLedgerRow {
  code: string
  name: string
  type: string
  /** Stored balance the posted lines do not explain (seeded/imported opening
   *  balances). Zero when carried balances are not included. */
  carriedHalalas: number
  /** Balance as at the day before `from` (natural side). */
  openingHalalas: number
  /** Posted debits and credits dated inside the period, **excluding the
   *  year-end close** (see `EXCLUDES_CLOSE`) — the trading pair that goes
   *  with `movementHalalas`. A trial balance shows these, because a closing
   *  entry is not something the business did. */
  debitHalalas: number
  creditHalalas: number
  /** The same two with the close **included**: every posted line dated inside
   *  the period, which is what a statement of account lists line by line.
   *
   *  Both pairs exist because the two questions are different and a report
   *  that answers one with the other does not add up. `opening + debits -
   *  credits = closing` holds for this pair and fails for the trading pair in
   *  any period that contains a close, because `closingHalalas` keeps the
   *  close in. `GET /accounting/reports/account-activity` lists the close
   *  among its lines, so it totals these; the trial balance and the period
   *  statements want the trading pair. */
  postedDebitHalalas: number
  postedCreditHalalas: number
  /** Natural-side movement over the period, **excluding the year-end close**
   *  (see `EXCLUDES_CLOSE`): what the business traded, not what the close did
   *  to the account afterwards. */
  movementHalalas: number
  /** Balance as at `to` (natural side), **including the year-end close** — so
   *  this is `opening + movement` only in a period with no close in it. */
  closingHalalas: number
}

/** Carried balances are organization-level; see the module docstring. */
export function includesCarried(principal: Principal): boolean {
  return principal.scope === 'all' || principal.scope === 'org' || principal.scope === 'platform'
}

/** Every account in the chart with its opening, movement and closing for the
 *  period, over the caller's RLS scope. */
export async function accountLedger(
  tx: Tx,
  period: { from: string | null; to: string | null },
  withCarried: boolean,
): Promise<AccountLedgerRow[]> {
  const raw = await repo.ledgerSums(tx, period)
  return raw.map((r) => {
    const carried = withCarried ? num(r.stored) - natural(r.type, num(r.all_net)) : 0
    const opening = carried + natural(r.type, num(r.before_net))
    const debit = num(r.period_debit)
    const credit = num(r.period_credit)
    /* Trading only — the close is out of these three (EXCLUDES_CLOSE). */
    const movement = natural(r.type, debit - credit)
    /* Balances keep it in, so `closing` is the account's actual position at
     * `to` and not its position with one entry wished away. The two differ by
     * exactly the close, which is why `opening + movement` is deliberately
     * NOT how `closing` is computed. */
    const closing = opening + natural(r.type, num(r.period_net))
    return {
      code: r.code,
      name: r.name,
      type: r.type,
      carriedHalalas: carried,
      openingHalalas: opening,
      debitHalalas: debit,
      creditHalalas: credit,
      postedDebitHalalas: num(r.period_debit_all),
      postedCreditHalalas: num(r.period_credit_all),
      movementHalalas: movement,
      closingHalalas: closing,
    }
  })
}

export interface ClassTotals {
  /** The part of the class's balances no posted line explains. */
  carriedHalalas: number
  openingHalalas: number
  movementHalalas: number
  closingHalalas: number
}

export function classTotals(accounts: readonly AccountLedgerRow[]): Record<AccountClass, ClassTotals> {
  const out = Object.fromEntries(
    ACCOUNT_CLASSES.map((c) => [c, { carriedHalalas: 0, openingHalalas: 0, movementHalalas: 0, closingHalalas: 0 }]),
  ) as Record<AccountClass, ClassTotals>
  for (const a of accounts) {
    const bucket = out[a.type as AccountClass]
    if (!bucket) continue
    bucket.carriedHalalas += a.carriedHalalas
    bucket.openingHalalas += a.openingHalalas
    bucket.movementHalalas += a.movementHalalas
    bucket.closingHalalas += a.closingHalalas
  }
  return out
}

/* ------------------------------------------------------------ the reports */

/** The period trial balance and the two statements that fall out of it: the
 *  balance sheet as at `to` and the profit-and-loss account for the period.
 *
 *  Two checks are reported, computed rather than asserted:
 *   - `balanceSheet`: assets against liabilities + equity + unclosed earnings.
 *     Its difference is the trial balance's own imbalance, reported, not
 *     smoothed.
 *   - `movementCheck`: over the period, the change in assets against the
 *     change in liabilities and equity plus the period's net income. Every
 *     posted entry balances, so this is zero whenever the ledger is sound. */
export async function financialStatements(tx: Tx, principal: Principal, query: unknown) {
  const period = await resolvePeriod(tx, principal, query)
  const withCarried = includesCarried(principal)
  const accounts = await accountLedger(tx, period, withCarried)
  const classes = classTotals(accounts)

  const assets = classes.Assets.closingHalalas
  const liabilities = classes.Liabilities.closingHalalas
  const equity = classes.Equity.closingHalalas
  const unclosedEarnings = classes.Revenue.closingHalalas - classes.Expense.closingHalalas
  const claims = liabilities + equity + unclosedEarnings

  const revenue = classes.Revenue.movementHalalas
  const expense = classes.Expense.movementHalalas
  const netIncome = revenue - expense
  const movementDifference =
    classes.Assets.movementHalalas -
    (classes.Liabilities.movementHalalas + classes.Equity.movementHalalas + netIncome)

  return {
    period,
    carriedBalancesIncluded: withCarried,
    carriedHalalas: accounts.reduce((sum, a) => sum + a.carriedHalalas, 0),
    accounts,
    classes,
    /* Accounts whose `type` is none of the five classes. Listed, and left
     * out of every statement total, rather than guessed into one. */
    unclassified: accounts
      .filter((a) => !(ACCOUNT_CLASSES as readonly string[]).includes(a.type))
      .map((a) => a.code),
    balanceSheet: {
      asOf: period.to,
      assetsHalalas: assets,
      liabilitiesHalalas: liabilities,
      equityHalalas: equity,
      unclosedEarningsHalalas: unclosedEarnings,
      liabilitiesEquityAndEarningsHalalas: claims,
      differenceHalalas: assets - claims,
      balanced: assets === claims,
    },
    profitAndLoss: {
      revenueHalalas: revenue,
      expenseHalalas: expense,
      netIncomeHalalas: netIncome,
    },
    movementCheck: {
      assetsHalalas: classes.Assets.movementHalalas,
      liabilitiesHalalas: classes.Liabilities.movementHalalas,
      equityHalalas: classes.Equity.movementHalalas,
      netIncomeHalalas: netIncome,
      differenceHalalas: movementDifference,
      balanced: movementDifference === 0,
    },
    /* True since finance F2-08: `year_end_closes` records a closed fiscal
     * year and `3100 Retained Earnings` carries its result, so earnings
     * that are still shown as "unclosed" beside equity are genuinely
     * unclosed rather than unrecordable. A closed year's result has left
     * `unclosedEarnings` and sits in `classes.Equity` — which is only
     * true because `closingHalalas` keeps the close in while
     * `movementHalalas` leaves it out (see `EXCLUDES_CLOSE`).
     * Dividends remain unmodelled; nothing here claims otherwise. */
    periodClosesTracked: true,
  }
}

/** A direct-method cash-flow statement over the `cash`, `bank` and
 *  `madaClearing` role accounts. Every entry balances, so the counter lines of
 *  an entry sum to exactly its cash movement — no allocation, no rounding.
 *  Operating/investing/financing is not split: nothing in the chart marks an
 *  account for it (`activityClassificationTracked: false`). The
 *  reconciliation is computed from the same `accountLedger`. */
export async function cashFlowStatement(tx: Tx, principal: Principal, query: unknown) {
  const period = await resolvePeriod(tx, principal, query)
  const withCarried = includesCarried(principal)
  const roleAccounts = await readRoleAccounts(tx, principal.orgId)
  const cashCodes: string[] = [
    ...new Set([roleAccounts.cash, roleAccounts.bank, roleAccounts.madaClearing].flatMap((a) => (a ? [a.code] : []))),
  ]
  const counter = await repo.cashCounterMovements(tx, period, cashCodes)

  const byAccount = counter.map((r) => {
    const inflow = num(r.inflow)
    const outflow = num(r.outflow)
    return {
      code: r.code,
      name: r.name ?? r.code,
      type: r.type ?? 'Unclassified',
      inflowHalalas: inflow,
      outflowHalalas: outflow,
      netHalalas: inflow - outflow,
      entryCount: num(r.entries),
    }
  })

  const byClassMap = new Map<string, { inflowHalalas: number; outflowHalalas: number; netHalalas: number }>()
  for (const row of byAccount) {
    const bucket = byClassMap.get(row.type) ?? { inflowHalalas: 0, outflowHalalas: 0, netHalalas: 0 }
    bucket.inflowHalalas += row.inflowHalalas
    bucket.outflowHalalas += row.outflowHalalas
    bucket.netHalalas += row.netHalalas
    byClassMap.set(row.type, bucket)
  }
  const byClass = [...byClassMap.entries()].map(([type, v]) => ({ type, ...v }))

  const ledger = await accountLedger(tx, period, withCarried)
  const cashAccounts = ledger.filter((a) => cashCodes.includes(a.code))
  const opening = cashAccounts.reduce((s, a) => s + a.openingHalalas, 0)
  const closing = cashAccounts.reduce((s, a) => s + a.closingHalalas, 0)
  const inflow = byAccount.reduce((s, a) => s + a.inflowHalalas, 0)
  const outflow = byAccount.reduce((s, a) => s + a.outflowHalalas, 0)
  const net = inflow - outflow

  return {
    period,
    method: 'direct',
    carriedBalancesIncluded: withCarried,
    cashAccounts: cashAccounts.map((a) => ({ code: a.code, name: a.name })),
    byClass,
    byAccount,
    totals: { inflowHalalas: inflow, outflowHalalas: outflow, netHalalas: net },
    reconciliation: {
      openingCashHalalas: opening,
      closingCashHalalas: closing,
      changeHalalas: closing - opening,
      netFlowHalalas: net,
      differenceHalalas: closing - opening - net,
      reconciled: closing - opening === net,
    },
    activityClassificationTracked: false,
  }
}

/** The statement of account for every account of one class: its opening
 *  balance, each posted line dated in the period with a running balance, and
 *  its closing balance. No per-partner split: nothing in the chart marks an
 *  equity account as one partner's (`partnerAccountsTracked: false`). */
export async function accountActivity(
  tx: Tx,
  principal: Principal,
  type: AccountClass,
  query: unknown,
) {
  const period = await resolvePeriod(tx, principal, query)
  const withCarried = includesCarried(principal)
  const ledger = (await accountLedger(tx, period, withCarried)).filter((a) => a.type === type)
  const LIMIT = 500

  const lines = await repo.classActivityLines(tx, type, period, LIMIT + 1)
  const truncated = lines.length > LIMIT
  const kept = truncated ? lines.slice(0, LIMIT) : lines

  const running = new Map(ledger.map((a) => [a.code, a.openingHalalas]))
  const activity = kept.map((l) => {
    const debit = num(l.debit)
    const credit = num(l.credit)
    const amount = natural(type, debit - credit)
    const balance = (running.get(l.account_code) ?? 0) + amount
    running.set(l.account_code, balance)
    return {
      accountCode: l.account_code,
      entryCode: l.entry_code,
      entryDate: l.entry_date,
      ref: l.ref,
      narration: l.narration,
      debitHalalas: debit,
      creditHalalas: credit,
      balanceHalalas: balance,
    }
  })

  return {
    period,
    type,
    carriedBalancesIncluded: withCarried,
    accounts: ledger,
    /* The class's totals, summed here over every account of the type so
     * the screen displays them rather than adding its rows up.
     *
     * The close-inclusive debit/credit pair, because `lines` below lists
     * every posted line dated in the period — the closing entry among
     * them — and its running balance ends at `closingHalalas`. With the
     * trading pair here, closing a profitable year would put a credit to
     * retained earnings in the Equity table while the Credits total left
     * it out, so opening plus net credits would not reach the closing
     * balance printed underneath. See `AccountLedgerRow`. */
    totals: {
      openingHalalas: ledger.reduce((sum, a) => sum + a.openingHalalas, 0),
      debitHalalas: ledger.reduce((sum, a) => sum + a.postedDebitHalalas, 0),
      creditHalalas: ledger.reduce((sum, a) => sum + a.postedCreditHalalas, 0),
      closingHalalas: ledger.reduce((sum, a) => sum + a.closingHalalas, 0),
    },
    lines: activity,
    truncated,
    lineLimit: LIMIT,
    partnerAccountsTracked: false,
  }
}
