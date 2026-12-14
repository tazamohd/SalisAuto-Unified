/** Finance statements: the ledger queries every period report is built from.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's scope) and returns raw
 *  rows. Sums come back from the driver as strings or numbers; turning them
 *  into figures on the natural side is the service's job
 *  (`finance-statements.service.ts`).
 */
import { sql, type SQL } from 'drizzle-orm'
import { YEAR_END_CLOSE_SOURCE } from '@salis/contract'
import { chartOfAccounts, journalEntries, journalLines } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** Runs a raw statement and returns its rows as `T`. */
export async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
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
 *  own queries — `ledgerSplits` in the BI reports and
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

/** One chart account with its posted sums, as the driver returns them. */
export interface LedgerSumsRow {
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
}

/** Every account in the chart with its posted sums before, inside and up to
 *  the period. One statement, grouped in SQL, over the caller's RLS scope. */
export async function ledgerSums(
  tx: Tx,
  period: { from: string | null; to: string | null },
): Promise<LedgerSumsRow[]> {
  const p = periodPredicates(period)
  return rows<LedgerSumsRow>(tx, sql`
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
}

/** For every posted entry in the period that touches one of the cash
 *  accounts, its other lines summed per counter account: a credit to a
 *  counter account is cash in, a debit is cash out. */
export async function cashCounterMovements(
  tx: Tx,
  period: { from: string | null; to: string | null },
  cashCodes: readonly string[],
): Promise<
  { code: string; name: string | null; type: string | null; inflow: number; outflow: number; entries: number }[]
> {
  const p = periodPredicates(period)
  const cashList = cashCodes.length
    ? sql.join(
        cashCodes.map((c) => sql`${c}`),
        sql`, `,
      )
    : sql`null`
  return rows(tx, sql`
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
}

/** Posted lines dated in the period on accounts of one class, in statement
 *  order, at most `limit` of them. */
export async function classActivityLines(
  tx: Tx,
  type: string,
  period: { from: string | null; to: string | null },
  limit: number,
): Promise<
  {
    account_code: string
    entry_code: string
    entry_date: string
    ref: string | null
    narration: string | null
    debit: number
    credit: number
  }[]
> {
  const p = periodPredicates(period)
  return rows(tx, sql`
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
    limit ${limit}
  `)
}
