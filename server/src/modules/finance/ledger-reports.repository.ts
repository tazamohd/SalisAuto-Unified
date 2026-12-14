/** Ledger reports: the queries behind the trial balance by period and the
 *  General Ledger (finance F1-09, F2).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's scope) and returns raw
 *  rows, or `undefined` when nothing matched. Both reports read posted journal
 *  items and sum in SQL in integer halalas; turning the sums into balances is
 *  the service's job (`ledger-reports.service.ts`).
 */
import { sql } from 'drizzle-orm'
import type { Tx } from '../../db/tenant'
import { rows } from './finance-statements.repository'

/** Posted items of live entries. The FROM/WHERE shared by both reports. */
const POSTED_ITEMS = sql`
  journal_lines jl
  join journal_entries je on je.org_id = jl.org_id and je.id = jl.journal_entry_id
  where je.status = 'posted' and je.deleted_at is null and jl.deleted_at is null
`

export interface PeriodAccountRow {
  id: string
  code: string
  name: string
  name_ar: string | null
  account_type: string
  type: string
  group_id: string | null
  balance: number
  all_net: number
  before_net: number
  period_debit: number
  period_credit: number
}

/** Every live account with its carried balance, its net over all posted
 *  items, its net before `from`, and its debits and credits inside the
 *  period. */
export function periodAccounts(
  tx: Tx,
  orgId: string,
  from: string | null,
  to: string | null,
): Promise<PeriodAccountRow[]> {
  return rows<PeriodAccountRow>(tx, sql`
    with items as (
      select jl.account_id, je.entry_date, jl.debit_halalas as d, jl.credit_halalas as c
      from ${POSTED_ITEMS}
    )
    select a.id, a.code, a.name, a.name_ar, a.account_type, a.type, a.group_id,
           a.balance_halalas::bigint as balance,
           coalesce(sum(i.d - i.c), 0)::bigint as all_net,
           coalesce(sum(i.d - i.c) filter (where ${from}::date is not null and i.entry_date < ${from}::date), 0)::bigint as before_net,
           coalesce(sum(i.d) filter (where (${from}::date is null or i.entry_date >= ${from}::date)
                                      and (${to}::date is null or i.entry_date <= ${to}::date)), 0)::bigint as period_debit,
           coalesce(sum(i.c) filter (where (${from}::date is null or i.entry_date >= ${from}::date)
                                      and (${to}::date is null or i.entry_date <= ${to}::date)), 0)::bigint as period_credit
    from chart_of_accounts a
    left join items i on i.account_id = a.id
    where a.deleted_at is null and a.org_id = ${orgId}
    group by a.id
    order by a.code, a.id
  `)
}

export interface AccountGroupRow {
  id: string
  parent_id: string | null
  code_prefix_start: string
  code_prefix_end: string
  name: string
  name_ar: string | null
}

/** Every live account group of the organization. */
export function accountGroups(tx: Tx, orgId: string): Promise<AccountGroupRow[]> {
  return rows<AccountGroupRow>(tx, sql`
    select id, parent_id, code_prefix_start, code_prefix_end, name, name_ar
    from account_groups
    where deleted_at is null and org_id = ${orgId}
    order by code_prefix_start, code_prefix_end, id
  `)
}

export interface LedgerAccountRow {
  id: string
  code: string
  name: string
  name_ar: string | null
  account_type: string
  type: string
  balance: number
}

/** One live account of the organization by id. */
export async function findAccount(tx: Tx, orgId: string, accountId: string): Promise<LedgerAccountRow | undefined> {
  const [account] = await rows<LedgerAccountRow>(tx, sql`
    select id, code, name, name_ar, account_type, type, balance_halalas::bigint as balance
    from chart_of_accounts
    where id = ${accountId} and deleted_at is null and org_id = ${orgId}
    limit 1
  `)
  return account
}

export interface AccountSumsRow {
  all_net: number
  before_net: number
  period_debit: number
  period_credit: number
  period_count: number
}

/** One account's net over all posted items, its net before `from`, and its
 *  debits, credits and item count inside the period. */
export async function accountSums(
  tx: Tx,
  accountId: string,
  from: string | null,
  to: string | null,
): Promise<AccountSumsRow | undefined> {
  const [sums] = await rows<AccountSumsRow>(tx, sql`
    select coalesce(sum(jl.debit_halalas - jl.credit_halalas), 0)::bigint as all_net,
           coalesce(sum(jl.debit_halalas - jl.credit_halalas)
             filter (where ${from}::date is not null and je.entry_date < ${from}::date), 0)::bigint as before_net,
           coalesce(sum(jl.debit_halalas) filter (where (${from}::date is null or je.entry_date >= ${from}::date)
             and (${to}::date is null or je.entry_date <= ${to}::date)), 0)::bigint as period_debit,
           coalesce(sum(jl.credit_halalas) filter (where (${from}::date is null or je.entry_date >= ${from}::date)
             and (${to}::date is null or je.entry_date <= ${to}::date)), 0)::bigint as period_credit,
           (count(*) filter (where (${from}::date is null or je.entry_date >= ${from}::date)
             and (${to}::date is null or je.entry_date <= ${to}::date)))::int as period_count
    from ${POSTED_ITEMS} and jl.account_id = ${accountId}
  `)
  return sums
}

export interface LedgerLineRow {
  line_id: string
  entry_id: string
  entry_code: string
  entry_date: string
  journal_code: string | null
  move_type: string
  ref: string | null
  label: string | null
  partner_id: string | null
  matching_number: string | null
  debit: number
  credit: number
  running: number
}

/** One account's posted items inside the period, in ledger order, at most
 *  `limit` of them. The running balance is a window over the whole period,
 *  so it is right on every row even when the result is cut at the limit. */
export function ledgerLines(
  tx: Tx,
  accountId: string,
  from: string | null,
  to: string | null,
  limit: number,
): Promise<LedgerLineRow[]> {
  return rows<LedgerLineRow>(tx, sql`
    select jl.id as line_id, je.id as entry_id, je.code as entry_code,
           to_char(je.entry_date, 'YYYY-MM-DD') as entry_date,
           aj.code as journal_code, je.move_type, je.ref,
           coalesce(jl.name, jl.narration, je.narration) as label,
           coalesce(jl.partner_id, je.partner_id) as partner_id,
           rs.matching_number,
           jl.debit_halalas::bigint as debit, jl.credit_halalas::bigint as credit,
           sum(jl.debit_halalas - jl.credit_halalas)
             over (order by je.entry_date, je.code, jl.sort, jl.id rows unbounded preceding)::bigint as running
    from journal_lines jl
    join journal_entries je on je.org_id = jl.org_id and je.id = jl.journal_entry_id
    left join account_journals aj on aj.org_id = je.org_id and aj.id = je.journal_id
    left join journal_line_reconcile_state rs on rs.journal_line_id = jl.id
    where je.status = 'posted' and je.deleted_at is null and jl.deleted_at is null
      and jl.account_id = ${accountId}
      and (${from}::date is null or je.entry_date >= ${from}::date)
      and (${to}::date is null or je.entry_date <= ${to}::date)
    order by je.entry_date, je.code, jl.sort, jl.id
    limit ${limit}
  `)
}
