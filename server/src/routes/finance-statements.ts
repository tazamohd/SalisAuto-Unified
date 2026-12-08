/** Period financial statements, derived from the posted ledger (BLK-013 wave 2,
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
 *  Gated on `accounting:v`, like every other ledger report.
 */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { YEAR_END_CLOSE_SOURCE } from '@salis/contract'
import { readRoleAccounts } from '../accounting/accounts'
import type { Database } from '../db/client'
import { chartOfAccounts, journalEntries, journalLines } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { readOrgDecision } from '../services/org-decisions'

export interface FinanceStatementDeps {
  db: Database
}

/* ------------------------------------------------------------------ helpers */

export async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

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
  request: FastifyRequest,
): Promise<Period> {
  const query = (request.query ?? {}) as Record<string, unknown>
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

/** The year-end close, excluded from a period's *trading* figures and kept in
 *  its balances — owner decision 2, 2026-11-07 (finance F2-08).
 *
 *  Once FY2025 is closed, its revenue and expense accounts have been zeroed by
 *  a single entry dated 31 December 2025. A report that summed the lines dated
 *  in 2025 would therefore report revenue 0, expense 0, net income 0 — true of
 *  the ledger and useless to the reader, who asked what the business did in
 *  2025.
 *
 *  So `movementHalalas` and the period's `debitHalalas`/`creditHalalas` leave
 *  the close out, and `openingHalalas`/`closingHalalas` keep it in. That split
 *  is not a convenience, it is required in both directions:
 *
 *   - **out of movement**, or a closed year reports no trading, and
 *     `movementCheck` on `GET …/statements` (assets against liabilities,
 *     equity and net income) would see an equity movement with no matching
 *     net income and report an imbalance that is not one;
 *   - **into closing**, or `unclosedEarnings` on the balance sheet
 *     (closing revenue − closing expense) would still carry the closed year's
 *     result *and* retained earnings would carry it too — the same profit
 *     counted twice on the claims side.
 *
 *  Equity's movement excludes it for the same reason as revenue's: the close's
 *  credit to retained earnings is not equity the period raised. With both
 *  sides of the close out of `movement`, `movementCheck` stays zero.
 *
 *  Exported because two other reports must make the same exclusion over their
 *  own queries — `ledgerSplits` in `bi-reports.ts` and
 *  `GET /accounting/reports/net-income-by-year` — and a second spelling of the
 *  predicate is a third report that quietly disagrees with these two. Every
 *  user joins `journal_entries`, which is the only thing this fragment needs
 *  of its query.
 */
export const EXCLUDES_CLOSE = sql`${journalEntries.source} is distinct from ${YEAR_END_CLOSE_SOURCE}`

/** Posted-line date predicates for a period, as SQL booleans over `entry_date`. */
function periodPredicates(period: { from: string | null; to: string | null }) {
  const d = sql`${journalEntries.entryDate}`
  const before = period.from ? sql`${d} < ${period.from}` : sql`false`
  const upTo = period.to ? sql`${d} <= ${period.to}` : sql`true`
  const inside = sql.join(
    [period.from ? sql`${d} >= ${period.from}` : sql`true`, period.to ? sql`${d} <= ${period.to}` : sql`true`],
    sql` and `,
  )
  return { before, upTo, inside }
}

/** Every account in the chart with its opening, movement and closing for the
 *  period. One statement, grouped in SQL, over the caller's RLS scope. */
export async function accountLedger(
  tx: Tx,
  period: { from: string | null; to: string | null },
  withCarried: boolean,
): Promise<AccountLedgerRow[]> {
  const p = periodPredicates(period)
  const raw = await rows<{
    code: string
    name: string
    type: string
    stored: number
    all_net: number
    before_net: number
    period_debit: number
    period_credit: number
    period_debit_all: number
    period_credit_all: number
    period_net: number
  }>(tx, sql`
    with posted as (
      select ${journalLines.orgId} as org_id,
             ${journalLines.accountCode} as account_code,
             ${journalLines.debitHalalas} as debit,
             ${journalLines.creditHalalas} as credit,
             ${p.before} as is_before,
             ${p.upTo} as is_up_to,
             ${p.inside} as is_inside,
             ${EXCLUDES_CLOSE} as is_trading
        from ${journalLines}
        join ${journalEntries}
          on ${journalEntries.id} = ${journalLines.journalEntryId}
         and ${journalEntries.orgId} = ${journalLines.orgId}
       where ${journalLines.deletedAt} is null
         and ${journalEntries.deletedAt} is null
         and ${journalEntries.status} = 'posted'
    )
    select
      ${chartOfAccounts.code}              as code,
      ${chartOfAccounts.name}              as name,
      ${chartOfAccounts.type}              as type,
      ${chartOfAccounts.balanceHalalas}    as stored,
      coalesce(sum(posted.debit - posted.credit), 0)::bigint                                   as all_net,
      coalesce(sum(posted.debit - posted.credit) filter (where posted.is_before), 0)::bigint   as before_net,
      -- is_trading excludes the year-end close; see EXCLUDES_CLOSE above.
      -- all_net and before_net deliberately include it, because they are
      -- balances and the close is part of the balance.
      coalesce(sum(posted.debit)  filter (where posted.is_inside and posted.is_trading), 0)::bigint  as period_debit,
      coalesce(sum(posted.credit) filter (where posted.is_inside and posted.is_trading), 0)::bigint  as period_credit,
      -- The same two with the close kept in, for the reports that list it.
      coalesce(sum(posted.debit)  filter (where posted.is_inside), 0)::bigint                        as period_debit_all,
      coalesce(sum(posted.credit) filter (where posted.is_inside), 0)::bigint                        as period_credit_all,
      -- The period's net movement with the close INCLUDED, which is what
      -- closingHalalas is built from: a closing balance is a balance, and
      -- after a year is closed its revenue accounts really do stand at zero.
      coalesce(sum(posted.debit - posted.credit) filter (where posted.is_inside), 0)::bigint         as period_net
    from ${chartOfAccounts}
    left join posted
      on posted.org_id = ${chartOfAccounts.orgId}
     and posted.account_code = ${chartOfAccounts.code}
    where ${chartOfAccounts.deletedAt} is null
    group by ${chartOfAccounts.id}, ${chartOfAccounts.code}, ${chartOfAccounts.name},
             ${chartOfAccounts.type}, ${chartOfAccounts.balanceHalalas}
    order by ${chartOfAccounts.code}
  `)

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

/* ----------------------------------------------------------------- routes */

export function registerFinanceStatementRoutes(
  app: FastifyInstance,
  deps: FinanceStatementDeps,
): void {
  /* ------------------------------------- GET /accounting/reports/statements
   * The period trial balance and the two statements that fall out of it: the
   * balance sheet as at `to` and the profit-and-loss account for the period.
   * Assets, Liabilities, Capital and the Loss Account screens all read this.
   *
   * Two checks are reported, computed rather than asserted:
   *  - `balanceSheet`: assets against liabilities + equity + unclosed earnings
   *    (closing revenue − closing expense; nothing in this system closes a
   *    period to equity). Its difference is the trial balance's own
   *    `totals.differenceHalalas` — the seeded ledger's imbalance, reported,
   *    not smoothed.
   *  - `movementCheck`: over the period, the change in assets against the
   *    change in liabilities and equity plus the period's net income. Every
   *    posted entry balances, so this is zero whenever the ledger is sound. */
  app.get('/accounting/reports/statements', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const period = await resolvePeriod(tx, principal, request)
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
    })
  })

  /* ------------------------------------ GET /accounting/reports/cash-flow
   * A direct-method cash-flow statement. The cash accounts are the ones the
   * posting rules move money through: the `cash`, `bank` and `madaClearing`
   * roles of the organization's default accounts (finance F1-03, Odoo's
   * liquidity accounts). An organization with none mapped reports no flow.
   * For every posted entry in the period that touches a cash account, each of
   * its *other* lines is a counter-movement: a credit to a counter account is
   * cash in, a debit is cash out. Because every entry balances, the counter
   * lines of an entry sum to exactly its cash movement — no allocation, no
   * rounding — so the statement is grouped by counter account and by its
   * recorded class.
   *
   * What it does not do: split flows into operating, investing and financing.
   * The chart records a class per account and nothing that marks an asset as
   * non-current or a liability as financing, so that split would be a guess;
   * `activityClassificationTracked: false` says so.
   *
   * The reconciliation is computed: opening and closing cash from the same
   * `accountLedger` the statements use, whose change must equal the net flow. */
  app.get('/accounting/reports/cash-flow', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const period = await resolvePeriod(tx, principal, request)
      const withCarried = includesCarried(principal)
      const roleAccounts = await readRoleAccounts(tx, principal.orgId)
      const cashCodes: string[] = [
        ...new Set([roleAccounts.cash, roleAccounts.bank, roleAccounts.madaClearing].flatMap((a) => (a ? [a.code] : []))),
      ]
      const p = periodPredicates(period)
      const cashList = cashCodes.length
        ? sql.join(
            cashCodes.map((c) => sql`${c}`),
            sql`, `,
          )
        : sql`null`

      const counter = await rows<{
        code: string
        name: string | null
        type: string | null
        inflow: number
        outflow: number
        entries: number
      }>(tx, sql`
        with cash_entries as (
          select distinct ${journalEntries.id} as entry_id, ${journalEntries.orgId} as org_id
            from ${journalEntries}
            join ${journalLines}
              on ${journalLines.journalEntryId} = ${journalEntries.id}
             and ${journalLines.orgId} = ${journalEntries.orgId}
           where ${journalEntries.deletedAt} is null
             and ${journalLines.deletedAt} is null
             and ${journalEntries.status} = 'posted'
             and ${p.inside}
             and ${journalLines.accountCode} in (${cashList})
        )
        select
          ${journalLines.accountCode}   as code,
          max(${chartOfAccounts.name})  as name,
          max(${chartOfAccounts.type})  as type,
          coalesce(sum(greatest(${journalLines.creditHalalas} - ${journalLines.debitHalalas}, 0)), 0)::bigint as inflow,
          coalesce(sum(greatest(${journalLines.debitHalalas} - ${journalLines.creditHalalas}, 0)), 0)::bigint as outflow,
          count(distinct cash_entries.entry_id)::int as entries
        from cash_entries
        join ${journalLines}
          on ${journalLines.journalEntryId} = cash_entries.entry_id
         and ${journalLines.orgId} = cash_entries.org_id
        left join ${chartOfAccounts}
          on ${chartOfAccounts.code} = ${journalLines.accountCode}
         and ${chartOfAccounts.orgId} = ${journalLines.orgId}
         and ${chartOfAccounts.deletedAt} is null
        where ${journalLines.deletedAt} is null
          and ${journalLines.accountCode} not in (${cashList})
        group by ${journalLines.accountCode}
        order by ${journalLines.accountCode}
      `)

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
    })
  })

  /* ------------------------------ GET /accounting/reports/account-activity
   * The statement of account for every account of one class: its opening
   * balance, each posted line dated in the period with a running balance, and
   * its closing balance. Partners' Current Account reads it for `Equity`.
   *
   * `partnerAccountsTracked: false` — the chart records one `type` per account
   * and nothing that marks an equity account as one partner's current or
   * drawing account, so a per-partner split is not derivable; the statement is
   * of the equity accounts the chart does have. */
  app.get('/accounting/reports/account-activity', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    const query = (request.query ?? {}) as Record<string, unknown>
    const type = query.type
    if (typeof type !== 'string' || !(ACCOUNT_CLASSES as readonly string[]).includes(type)) {
      throw badRequest(`"type" must be one of ${ACCOUNT_CLASSES.join(', ')}.`, 'type')
    }

    return withTenant(deps.db, principal, async (tx) => {
      const period = await resolvePeriod(tx, principal, request)
      const withCarried = includesCarried(principal)
      const ledger = (await accountLedger(tx, period, withCarried)).filter((a) => a.type === type)
      const p = periodPredicates(period)
      const LIMIT = 500

      const lines = await rows<{
        account_code: string
        entry_code: string
        entry_date: string
        ref: string | null
        narration: string | null
        debit: number
        credit: number
      }>(tx, sql`
        select
          ${journalLines.accountCode}            as account_code,
          ${journalEntries.code}                 as entry_code,
          ${journalEntries.entryDate}::text      as entry_date,
          ${journalEntries.ref}                  as ref,
          coalesce(${journalLines.narration}, ${journalEntries.narration}) as narration,
          ${journalLines.debitHalalas}           as debit,
          ${journalLines.creditHalalas}          as credit
        from ${journalLines}
        join ${journalEntries}
          on ${journalEntries.id} = ${journalLines.journalEntryId}
         and ${journalEntries.orgId} = ${journalLines.orgId}
        join ${chartOfAccounts}
          on ${chartOfAccounts.code} = ${journalLines.accountCode}
         and ${chartOfAccounts.orgId} = ${journalLines.orgId}
        where ${journalLines.deletedAt} is null
          and ${journalEntries.deletedAt} is null
          and ${chartOfAccounts.deletedAt} is null
          and ${journalEntries.status} = 'posted'
          and ${chartOfAccounts.type} = ${type}
          and ${p.inside}
        order by ${journalLines.accountCode}, ${journalEntries.entryDate}, ${journalEntries.code}, ${journalLines.sort}
        limit ${LIMIT + 1}
      `)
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
    })
  })
}
