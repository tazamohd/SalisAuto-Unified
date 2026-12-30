/** Budgets: every query behind the budget report and the budget lifecycle —
 *  the budget rows, the chart-of-accounts lookup, and the actuals summed from
 *  posted journal lines.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's organization and scope)
 *  and returns rows, or `undefined` when nothing matched. Turning a net debit
 *  into a figure on the account's natural side is the service's job.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { budgets, chartOfAccounts, journalEntries, journalLines } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { rows } from '../finance/finance-statements.repository'

export type BudgetRow = typeof budgets.$inferSelect
export type BudgetInsert = typeof budgets.$inferInsert
export type BudgetChanges = Partial<BudgetInsert>

/** The database clock, for the lifecycle stamps (submittedAt, approvedAt,
 *  closedAt): every timestamp is derived by the server, never sent. */
export function now(): Date {
  return sql`now()` as unknown as Date
}

export interface AccountRef {
  id: string
  code: string
  name: string
  type: string
}

export async function findAccount(tx: Tx, code: string): Promise<AccountRef | undefined> {
  const [account] = await tx
    .select({
      id: chartOfAccounts.id,
      code: chartOfAccounts.code,
      name: chartOfAccounts.name,
      type: chartOfAccounts.type,
    })
    .from(chartOfAccounts)
    .where(and(eq(chartOfAccounts.code, code), isNull(chartOfAccounts.deletedAt)))
    .limit(1)
  return account
}

/** A budget by its ULID or its BUD- code. With `forUpdate` the row is locked
 *  for the edit or the transition that follows. */
export async function findBudget(tx: Tx, ref: string, forUpdate = false): Promise<BudgetRow | undefined> {
  const base = tx
    .select()
    .from(budgets)
    .where(and(isNull(budgets.deletedAt), sql`(${budgets.id} = ${ref} or ${budgets.code} = ${ref})`))
    .limit(1)
  const found = forUpdate ? await base.for('update') : await base
  return found[0]
}

/** Another live budget for the same account and the same dates, if any. */
export async function findTwin(
  tx: Tx,
  accountCode: string,
  periodStart: string,
  periodEnd: string,
  exceptId: string | null,
): Promise<{ id: string; code: string } | undefined> {
  const [twin] = await tx
    .select({ id: budgets.id, code: budgets.code })
    .from(budgets)
    .where(
      and(
        isNull(budgets.deletedAt),
        eq(budgets.accountCode, accountCode),
        eq(budgets.periodStart, periodStart),
        eq(budgets.periodEnd, periodEnd),
        exceptId ? sql`${budgets.id} <> ${exceptId}` : sql`true`,
      ),
    )
    .limit(1)
  return twin
}

export async function insertBudget(tx: Tx, values: BudgetInsert): Promise<BudgetRow | undefined> {
  const [row] = await tx.insert(budgets).values(values).returning()
  return row
}

/** Updates the budget only at the version that was read; `undefined` when
 *  another write got there first. */
export async function updateBudgetAtVersion(
  tx: Tx,
  id: string,
  version: number,
  changes: BudgetChanges,
): Promise<BudgetRow | undefined> {
  const [after] = await tx
    .update(budgets)
    .set(changes)
    .where(and(eq(budgets.id, id), eq(budgets.version, version)))
    .returning()
  return after
}

/* ───────────────────────────────────────────────────────────── the report */

/** Budgets whose period overlaps `from`–`to` (either end may be open). */
function overlapping(from: string | null, to: string | null): SQL {
  const overlap: SQL[] = []
  if (to) overlap.push(sql`${budgets.periodStart} <= ${to}`)
  if (from) overlap.push(sql`${budgets.periodEnd} >= ${from}`)
  return overlap.length ? sql.join(overlap, sql` and `) : sql`true`
}

export interface BudgetActualRow {
  id: string
  actual_net_debit: number
  account_name: string | null
  account_type: string | null
}

/** Each overlapping budget's account name and type, and the net debit of its
 *  account over the budget's own dates, from posted journal lines. */
export function budgetActuals(tx: Tx, from: string | null, to: string | null): Promise<BudgetActualRow[]> {
  return rows<BudgetActualRow>(tx, sql`
    select
      ${budgets.id} as id,
      max(${chartOfAccounts.name}) as account_name,
      max(${chartOfAccounts.type}) as account_type,
      coalesce(sum(${journalLines.debitHalalas} - ${journalLines.creditHalalas})
        filter (where ${journalEntries.id} is not null), 0)::bigint as actual_net_debit
    from ${budgets}
    left join ${chartOfAccounts}
      on ${chartOfAccounts.code} = ${budgets.accountCode}
     and ${chartOfAccounts.orgId} = ${budgets.orgId}
     and ${chartOfAccounts.deletedAt} is null
    left join ${journalLines}
      on ${journalLines.accountCode} = ${budgets.accountCode}
     and ${journalLines.orgId} = ${budgets.orgId}
     and ${journalLines.deletedAt} is null
    left join ${journalEntries}
      on ${journalEntries.id} = ${journalLines.journalEntryId}
     and ${journalEntries.orgId} = ${journalLines.orgId}
     and ${journalEntries.deletedAt} is null
     and ${journalEntries.status} = 'posted'
     and ${journalEntries.entryDate} between ${budgets.periodStart} and ${budgets.periodEnd}
    where ${budgets.deletedAt} is null and ${overlapping(from, to)}
    group by ${budgets.id}
  `)
}

/** The overlapping budgets themselves, by period then account. */
export function listBudgets(tx: Tx, from: string | null, to: string | null): Promise<BudgetRow[]> {
  return tx
    .select()
    .from(budgets)
    .where(and(isNull(budgets.deletedAt), overlapping(from, to)))
    .orderBy(budgets.periodStart, budgets.accountCode)
}
