/** Bank reconciliation data access: the only file in this module that builds
 *  queries.
 *
 *  Every function takes the caller's transaction (`tx`), so row-level security
 *  and row locks are whatever the caller opened with `withTenant`. Nothing here
 *  decides anything; the rules (and why each query asks what it asks) live in
 *  `bank.service.ts`. */
import { and, asc, desc, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm'
import { STORE_CREDIT_METHOD } from '@salis/contract'
import { accountPayments, bankStatements, journalEntries, receipts } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type StatementRow = typeof bankStatements.$inferSelect
export type StatementInsert = typeof bankStatements.$inferInsert

/* ---------------------------------------------------------------- summary */

export interface AccountSummaryRow {
  account: string | null
  lineCount: number
  matchedCount: number
  unmatchedCount: number
  creditHalalas: number
  debitHalalas: number
  netMovementHalalas: number
  matchedNetMovementHalalas: number
  unmatchedNetMovementHalalas: number
  lastStatementDate: string
}

/** Per bank account: line counts and signed movement, summed in SQL. */
export async function summariseAccounts(tx: Tx, orgId: string): Promise<AccountSummaryRow[]> {
  const grouped = await tx.execute<AccountSummaryRow & Record<string, unknown>>(sql`
    select
      bank_account as account,
      count(*)::int as "lineCount",
      count(*) filter (where matched)::int as "matchedCount",
      count(*) filter (where not matched)::int as "unmatchedCount",
      coalesce(sum(amount_halalas) filter (where direction = 'credit'), 0)::int as "creditHalalas",
      coalesce(sum(amount_halalas) filter (where direction = 'debit'), 0)::int as "debitHalalas",
      coalesce(sum(
        case when direction = 'credit' then amount_halalas else -amount_halalas end
      ), 0)::int as "netMovementHalalas",
      coalesce(sum(
        case when direction = 'credit' and matched then amount_halalas
             when direction = 'debit' and matched then -amount_halalas
             else 0 end
      ), 0)::int as "matchedNetMovementHalalas",
      coalesce(sum(
        case when direction = 'credit' and not matched then amount_halalas
             when direction = 'debit' and not matched then -amount_halalas
             else 0 end
      ), 0)::int as "unmatchedNetMovementHalalas",
      max(statement_date)::text as "lastStatementDate"
    from bank_statements
    where org_id = ${orgId} and deleted_at is null
    group by bank_account
    order by bank_account nulls first
  `)
  return [...grouped]
}

/* ----------------------------------------------------------------- import */

/** The duplicate-check columns of every live line on these dates
 *  (`bank_statements_dedupe_idx`, drizzle/0159). */
export async function listLinesOnDates(tx: Tx, dates: string[]) {
  if (dates.length === 0) return []
  return tx
    .select({
      bankAccount: bankStatements.bankAccount,
      statementDate: bankStatements.statementDate,
      amountHalalas: bankStatements.amountHalalas,
      direction: bankStatements.direction,
      reference: bankStatements.reference,
      description: bankStatements.description,
    })
    .from(bankStatements)
    .where(and(inArray(bankStatements.statementDate, dates), isNull(bankStatements.deletedAt)))
}

export async function insertLines(tx: Tx, values: StatementInsert[]): Promise<void> {
  await tx.insert(bankStatements).values(values)
}

/* ------------------------------------------------------------ match queue */

export interface QueueTotalsRow {
  open_count: number
  matched_count: number
  open_credit: string | number
  open_debit: string | number
}

/** Open and matched counts, and open money each way, over every live line. */
export async function queueTotals(tx: Tx): Promise<QueueTotalsRow | undefined> {
  const [row] = (await tx.execute(sql`
    select count(*) filter (where matched = false)::int                        as open_count,
           count(*) filter (where matched = true)::int                         as matched_count,
           coalesce(sum(amount_halalas) filter
             (where matched = false and direction = 'credit'), 0)::bigint      as open_credit,
           coalesce(sum(amount_halalas) filter
             (where matched = false and direction = 'debit'), 0)::bigint       as open_debit
      from bank_statements
     where deleted_at is null
  `)) as unknown as QueueTotalsRow[]
  return row
}

/** Unmatched lines, newest first (the `bankStatements` collection's order). */
export async function listOpenLines(tx: Tx, limit: number): Promise<StatementRow[]> {
  return tx
    .select()
    .from(bankStatements)
    .where(and(eq(bankStatements.matched, false), isNull(bankStatements.deletedAt)))
    .orderBy(desc(bankStatements.statementDate), desc(bankStatements.id))
    .limit(limit)
}

/** Live receipts no statement line is matched to, oldest first. One settled
 *  with store credit is left out: no money arrived for a bank to report. */
export async function listUnmatchedReceipts(tx: Tx, limit: number) {
  return tx
    .select({
      id: receipts.id,
      code: receipts.code,
      customerName: receipts.customerName,
      invoiceCode: receipts.invoiceCode,
      receiptDate: receipts.receiptDate,
      amountHalalas: receipts.amountHalalas,
    })
    .from(receipts)
    .where(
      and(
        isNull(receipts.deletedAt),
        ne(receipts.method, STORE_CREDIT_METHOD),
        sql`not exists (
          select 1 from bank_statements bs
           where bs.deleted_at is null
             and bs.matched_receipt_id = ${receipts.id}
        )`,
      ),
    )
    .orderBy(asc(receipts.receiptDate))
    .limit(limit)
}

export interface PaymentCandidateRow {
  id: string
  payment_type: string
  payment_date: string
  reference: string | null
  memo: string | null
  partner_name: string | null
  debit_halalas: string | number
  credit_halalas: string | number
}

/** Live payments in `states` whose posted entry has `asset_cash` legs, with
 *  those legs' debit and credit sums; neither the payment nor its entry is
 *  matched to a line yet. Oldest first. */
export async function listUnmatchedPayments(
  tx: Tx,
  states: readonly string[],
  limit: number,
): Promise<PaymentCandidateRow[]> {
  return (await tx.execute(sql`
    select p.id             as id,
           p.payment_type   as payment_type,
           p.payment_date   as payment_date,
           p.reference      as reference,
           p.memo           as memo,
           pa.name          as partner_name,
           coalesce(sum(jl.debit_halalas), 0)::bigint   as debit_halalas,
           coalesce(sum(jl.credit_halalas), 0)::bigint  as credit_halalas
      from account_payments p
      join journal_entries  je on je.org_id = p.org_id  and je.id = p.move_id
                              and je.deleted_at is null and je.status = 'posted'
      join journal_lines    jl on jl.org_id = je.org_id and jl.journal_entry_id = je.id
      join chart_of_accounts a on a.org_id  = jl.org_id and a.id = jl.account_id
                              and a.account_type = 'asset_cash'
      left join partners    pa on pa.org_id = p.org_id  and pa.id = p.partner_id
     where p.deleted_at is null
       and p.state in (${sql.join(
         states.map((state) => sql`${state}`),
         sql`, `,
       )})
       and not exists (
         select 1 from bank_statements bs
          where bs.deleted_at is null
            and (bs.matched_account_payment_id = p.id or bs.matched_journal_entry_id = p.move_id)
       )
     group by p.id, p.payment_type, p.payment_date, p.reference, p.memo, pa.name
     order by p.payment_date asc
     limit ${limit}
  `)) as unknown as PaymentCandidateRow[]
}

export interface EntryCandidateRow {
  id: string
  code: string
  entry_date: string
  ref: string | null
  narration: string
  debit_halalas: string | number
  credit_halalas: string | number
}

/** Posted journal entries with `asset_cash` legs and those legs' sums, that
 *  are no live payment's own posting and no line's match yet. Oldest first. */
export async function listUnmatchedCashEntries(tx: Tx, limit: number): Promise<EntryCandidateRow[]> {
  return (await tx.execute(sql`
    select je.id                                        as id,
           je.code                                      as code,
           je.entry_date                                as entry_date,
           je.ref                                       as ref,
           coalesce(je.narration, je.code)              as narration,
           coalesce(sum(jl.debit_halalas), 0)::bigint   as debit_halalas,
           coalesce(sum(jl.credit_halalas), 0)::bigint  as credit_halalas
      from journal_entries je
      join journal_lines      jl on jl.org_id = je.org_id and jl.journal_entry_id = je.id
      join chart_of_accounts  a  on a.org_id  = jl.org_id and a.id = jl.account_id
     where je.deleted_at is null
       and je.status = 'posted'
       and a.account_type = 'asset_cash'
       and not exists (
         select 1 from account_payments p
          where p.org_id = je.org_id and p.move_id = je.id and p.deleted_at is null
       )
       and not exists (
         select 1 from bank_statements bs
          where bs.deleted_at is null and bs.matched_journal_entry_id = je.id
       )
     group by je.id, je.code, je.entry_date, je.ref, je.narration
     order by je.entry_date asc
     limit ${limit}
  `)) as unknown as EntryCandidateRow[]
}

/* ------------------------------------------------------------------ match */

/** A live statement line; `forUpdate` locks it. `undefined` when absent. */
export async function findLine(tx: Tx, id: string, forUpdate = false): Promise<StatementRow | undefined> {
  const base = tx
    .select()
    .from(bankStatements)
    .where(and(eq(bankStatements.id, id), isNull(bankStatements.deletedAt)))
    .limit(1)
  const rows = forUpdate ? await base.for('update') : await base
  return rows[0]
}

export async function findReceipt(tx: Tx, id: string): Promise<{ method: string } | undefined> {
  const [row] = await tx
    .select({ method: receipts.method })
    .from(receipts)
    .where(and(eq(receipts.id, id), isNull(receipts.deletedAt)))
    .limit(1)
  return row
}

export async function findPayment(
  tx: Tx,
  id: string,
): Promise<{ id: string; state: string; moveId: string | null } | undefined> {
  const [row] = await tx
    .select({ id: accountPayments.id, state: accountPayments.state, moveId: accountPayments.moveId })
    .from(accountPayments)
    .where(and(eq(accountPayments.id, id), isNull(accountPayments.deletedAt)))
    .limit(1)
  return row
}

/** Net (debit minus credit) of a payment's posted `asset_cash` legs. */
export async function paymentCashNet(tx: Tx, paymentId: string): Promise<number> {
  const [cash] = (await tx.execute(sql`
    select coalesce(sum(jl.debit_halalas), 0)::bigint  as debit_halalas,
           coalesce(sum(jl.credit_halalas), 0)::bigint as credit_halalas
      from account_payments p
      join journal_entries  je on je.org_id = p.org_id  and je.id = p.move_id
                              and je.deleted_at is null and je.status = 'posted'
      join journal_lines    jl on jl.org_id = je.org_id and jl.journal_entry_id = je.id
      join chart_of_accounts a on a.org_id  = jl.org_id and a.id = jl.account_id
                              and a.account_type = 'asset_cash'
     where p.id = ${paymentId} and p.deleted_at is null
  `)) as unknown as { debit_halalas: string | number; credit_halalas: string | number }[]
  return Number(cash?.debit_halalas ?? 0) - Number(cash?.credit_halalas ?? 0)
}

export async function findJournalEntry(tx: Tx, id: string): Promise<{ id: string; status: string } | undefined> {
  const [row] = await tx
    .select({ id: journalEntries.id, status: journalEntries.status })
    .from(journalEntries)
    .where(and(eq(journalEntries.id, id), isNull(journalEntries.deletedAt)))
    .limit(1)
  return row
}

/** Whether a live payment names this entry as its own posting (`move_id`). */
export async function isPaymentPosting(tx: Tx, journalEntryId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: accountPayments.id })
    .from(accountPayments)
    .where(and(eq(accountPayments.moveId, journalEntryId), isNull(accountPayments.deletedAt)))
    .limit(1)
  return row !== undefined
}

/** Transaction-scoped advisory lock on one match target, per organization. */
export async function lockMatchTarget(tx: Tx, targetId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(app_org() || ':bank-match:' || ${targetId}))`)
}

/** Whether some live line is already matched to this book entry. For a
 *  payment, its posting (`moveId`) counts as the same entry. */
export async function isTargetMatched(
  tx: Tx,
  target: { receiptId: string } | { accountPaymentId: string; moveId: string | null } | { journalEntryId: string },
): Promise<boolean> {
  const condition =
    'receiptId' in target
      ? eq(bankStatements.matchedReceiptId, target.receiptId)
      : 'accountPaymentId' in target
        ? target.moveId
          ? or(
              eq(bankStatements.matchedAccountPaymentId, target.accountPaymentId),
              eq(bankStatements.matchedJournalEntryId, target.moveId),
            )
          : eq(bankStatements.matchedAccountPaymentId, target.accountPaymentId)
        : eq(bankStatements.matchedJournalEntryId, target.journalEntryId)
  const [clash] = await tx
    .select({ id: bankStatements.id })
    .from(bankStatements)
    .where(and(isNull(bankStatements.deletedAt), condition))
    .limit(1)
  return clash !== undefined
}

/** Stamps the match on the line at `version`; `undefined` when the line moved. */
export async function markMatched(
  tx: Tx,
  id: string,
  version: number,
  match: {
    matchedReceiptId: string | null
    matchedAccountPaymentId: string | null
    matchedJournalEntryId: string | null
    updatedBy: string
  },
): Promise<StatementRow | undefined> {
  const [row] = await tx
    .update(bankStatements)
    .set({ matched: true, ...match, matchedAt: sql`now()` })
    .where(and(eq(bankStatements.id, id), eq(bankStatements.version, version)))
    .returning()
  return row
}
