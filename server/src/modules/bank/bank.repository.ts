/** Bank reconciliation data access: the only file in this module that builds
 *  queries.
 *
 *  Every function takes the caller's transaction (`tx`), so row-level security
 *  and row locks are whatever the caller opened with `withTenant`. Nothing here
 *  decides anything; the rules (and why each query asks what it asks) live in
 *  `bank.service.ts`. */
import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { accountPayments, bankAccounts, bankStatements, journalEntries, receipts } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type StatementRow = typeof bankStatements.$inferSelect
export type StatementInsert = typeof bankStatements.$inferInsert

export type BankAccountRow = typeof bankAccounts.$inferSelect
export type BankAccountInsert = typeof bankAccounts.$inferInsert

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
  /** Null when the account has no statement line. */
  firstStatementDate: string | null
  lastStatementDate: string | null
  /** The balance side (FI6): all four present once an opening balance is
   *  recorded for the account, all four null until then. A reader who does
   *  not see every branch gets none of them, and `balanceWithheld`. */
  openingBalanceHalalas: number | null
  openingAsOf: string | null
  movementSinceOpeningHalalas: number | null
  balanceHalalas: number | null
  /** Present only where a balance exists and this reader may not have it. */
  balanceWithheld?: 'branch_scope'
}

/** The row as PostgreSQL returns it: every money figure is the text of a
 *  `bigint`, because the sums are `bigint` and the driver hands a `bigint`
 *  back as a string. */
type MoneyText = string | number

interface AccountSummaryRecord {
  account: string | null
  lineCount: number
  matchedCount: number
  unmatchedCount: number
  creditHalalas: MoneyText
  debitHalalas: MoneyText
  netMovementHalalas: MoneyText
  matchedNetMovementHalalas: MoneyText
  unmatchedNetMovementHalalas: MoneyText
  firstStatementDate: string | null
  lastStatementDate: string | null
  openingBalanceHalalas: MoneyText | null
  openingAsOf: string | null
  movementSinceOpeningHalalas: MoneyText | null
  balanceHalalas: MoneyText | null
  /** Whether an opening balance is recorded, whoever is reading. */
  opened: boolean
}

const whole = (value: MoneyText | null): number | null => (value === null ? null : Number(value))

/** Per bank account: line counts, signed movement and — where one is
 *  recorded — the opening balance and the balance, summed in SQL over every
 *  line the organization holds.
 *
 *  Every account is listed whether it has lines, an opening balance, or (for
 *  a new account) only the balance. The money sums are summed as `bigint` and
 *  returned as text: cast to `int4` they failed the whole summary for an
 *  account with more than SAR 21,474,836.47 of movement in one direction,
 *  which a busy account reaches in a few years. Nothing is rounded and
 *  nothing is divided.
 *
 *  The balance is the opening balance plus the movement of the lines dated
 *  after the opening day, added in the database as two `bigint`s.
 *
 *  `everyLine` says whether the caller's row-level security shows them every
 *  line of the organization. The opening balance belongs to the organization
 *  and the lines may belong to a branch, so for a reader confined to one the
 *  two do not add up to anything, and the organization's figure is not theirs:
 *  neither the opening balance and its day, the movement since, nor the
 *  balance is returned, and the row says it was withheld. It says so for
 *  every opened account alike, whether or not a line is hidden, so the answer
 *  tells nobody that one is.
 *
 *  Lines imported without an account label group under null. The joins are
 *  null-safe (`is not distinct from`), so that group keeps its figures — it
 *  is the one account that can never take an opening balance. */
export async function summariseAccounts(
  tx: Tx,
  orgId: string,
  { everyLine }: { everyLine: boolean },
): Promise<AccountSummaryRow[]> {
  const records = await tx.execute<AccountSummaryRecord & Record<string, unknown>>(sql`
    with movement as (
      select
        s.bank_account as account,
        count(*)::int as "lineCount",
        count(*) filter (where s.matched)::int as "matchedCount",
        count(*) filter (where not s.matched)::int as "unmatchedCount",
        coalesce(sum(s.amount_halalas) filter (where s.direction = 'credit'), 0)::text as "creditHalalas",
        coalesce(sum(s.amount_halalas) filter (where s.direction = 'debit'), 0)::text as "debitHalalas",
        coalesce(sum(
          case when s.direction = 'credit' then s.amount_halalas else -s.amount_halalas end
        ), 0)::text as "netMovementHalalas",
        coalesce(sum(
          case when s.direction = 'credit' and s.matched then s.amount_halalas
               when s.direction = 'debit' and s.matched then -s.amount_halalas
               else 0 end
        ), 0)::text as "matchedNetMovementHalalas",
        coalesce(sum(
          case when s.direction = 'credit' and not s.matched then s.amount_halalas
               when s.direction = 'debit' and not s.matched then -s.amount_halalas
               else 0 end
        ), 0)::text as "unmatchedNetMovementHalalas",
        min(s.statement_date)::text as "firstStatementDate",
        max(s.statement_date)::text as "lastStatementDate",
        /* The movement since the opening balance: the lines dated **after**
         * the as-of day.
         *
         * opening_as_of is the day the balance holds **at the close of**, so
         * that day's own lines are already inside the balance. Counting them
         * again -- with >= -- counted the opening day twice: once in the
         * balance the accountant entered and once in the movement added to it.
         * The line has to be strictly after the as-of day.
         *
         * defaultOpeningAsOf still gives the day **before** the first
         * statement line, so every line is after it and the balance is the
         * opening balance plus everything ever imported. */
        coalesce(sum(
          case when s.direction = 'credit' then s.amount_halalas else -s.amount_halalas end
        ) filter (where o.account is not null and s.statement_date > o.opening_as_of), 0)::text as "movementSinceOpeningHalalas"
      from bank_statements s
      left join bank_accounts o
        on o.org_id = s.org_id and o.account = s.bank_account and o.deleted_at is null
      where s.org_id = ${orgId} and s.deleted_at is null
      group by s.bank_account
    ),
    opening as (
      select o.account,
             o.opening_balance_halalas::text as "openingBalanceHalalas",
             o.opening_as_of::text as "openingAsOf"
      from bank_accounts o
      where o.org_id = ${orgId} and o.deleted_at is null
    ),
    names as (
      select account from movement
      union
      select account from opening
    )
    select
      n.account,
      coalesce(m."lineCount", 0)::int as "lineCount",
      coalesce(m."matchedCount", 0)::int as "matchedCount",
      coalesce(m."unmatchedCount", 0)::int as "unmatchedCount",
      coalesce(m."creditHalalas", '0') as "creditHalalas",
      coalesce(m."debitHalalas", '0') as "debitHalalas",
      coalesce(m."netMovementHalalas", '0') as "netMovementHalalas",
      coalesce(m."matchedNetMovementHalalas", '0') as "matchedNetMovementHalalas",
      coalesce(m."unmatchedNetMovementHalalas", '0') as "unmatchedNetMovementHalalas",
      m."firstStatementDate",
      m."lastStatementDate",
      case when ${everyLine}::boolean then o."openingBalanceHalalas" end as "openingBalanceHalalas",
      case when ${everyLine}::boolean then o."openingAsOf" end as "openingAsOf",
      (o.account is not null) as "opened",
      case when o.account is null or not ${everyLine}::boolean then null
           else coalesce(m."movementSinceOpeningHalalas", '0') end as "movementSinceOpeningHalalas",
      case when o.account is null or not ${everyLine}::boolean then null
           else (o."openingBalanceHalalas"::bigint
                 + coalesce(m."movementSinceOpeningHalalas", '0')::bigint)::text end as "balanceHalalas"
    from names n
    left join movement m on m.account is not distinct from n.account
    left join opening o on o.account is not distinct from n.account
    order by n.account nulls first
  `)
  return records.map((row) => ({
    account: row.account,
    lineCount: row.lineCount,
    matchedCount: row.matchedCount,
    unmatchedCount: row.unmatchedCount,
    creditHalalas: Number(row.creditHalalas),
    debitHalalas: Number(row.debitHalalas),
    netMovementHalalas: Number(row.netMovementHalalas),
    matchedNetMovementHalalas: Number(row.matchedNetMovementHalalas),
    unmatchedNetMovementHalalas: Number(row.unmatchedNetMovementHalalas),
    firstStatementDate: row.firstStatementDate,
    lastStatementDate: row.lastStatementDate,
    openingBalanceHalalas: whole(row.openingBalanceHalalas),
    openingAsOf: row.openingAsOf,
    movementSinceOpeningHalalas: whole(row.movementSinceOpeningHalalas),
    balanceHalalas: whole(row.balanceHalalas),
    ...(row.opened && !everyLine ? { balanceWithheld: 'branch_scope' as const } : {}),
  }))
}

/* ------------------------------------------------------- the opening balance */

/** The organization's row for one account label, live rows only. */
export async function findBankAccount(tx: Tx, orgId: string, account: string): Promise<BankAccountRow | undefined> {
  const [row] = await tx
    .select()
    .from(bankAccounts)
    .where(and(eq(bankAccounts.orgId, orgId), eq(bankAccounts.account, account), isNull(bankAccounts.deletedAt)))
    .limit(1)
  return row
}

/** Transaction-scoped advisory lock on one account label's opening balance,
 *  per organization. An advisory lock and not a row lock, because the first
 *  recording has no row to lock. */
export async function lockOpeningBalance(tx: Tx, orgId: string, account: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`bank-opening-balance:${orgId}:${account}`}, 0))`,
  )
}

/** Records an account's opening balance, or replaces the one it holds.
 *
 *  The caller holds `lockOpeningBalance`, so nobody else is writing this
 *  account's row; `created` says which happened, read
 *  off `xmax = 0` the way `auth/devices.ts` reads it — a row this statement
 *  inserted has no updating transaction stamped on it, an updated one has.
 *  The database bumps the version and stamps the update on the update path
 *  (`bank_accounts_bump_version`). */
export async function upsertOpeningBalance(
  tx: Tx,
  values: Required<
    Pick<BankAccountInsert, 'id' | 'orgId' | 'account' | 'openingBalanceHalalas' | 'openingAsOf' | 'createdBy' | 'updatedBy'>
  >,
): Promise<{ id: string; created: boolean } | undefined> {
  const rows = (await tx.execute(sql`
    insert into bank_accounts
      (id, org_id, branch_id, created_by, updated_by, account, opening_balance_halalas, opening_as_of)
    values
      (${values.id}, ${values.orgId}, null, ${values.createdBy}, ${values.updatedBy},
       ${values.account}, ${values.openingBalanceHalalas}, ${values.openingAsOf})
    on conflict (org_id, account) do update set
      opening_balance_halalas = excluded.opening_balance_halalas,
      opening_as_of = excluded.opening_as_of,
      updated_by = excluded.updated_by
    returning id, (xmax = 0) as created
  `)) as unknown as { id: string; created: boolean }[]
  return rows[0]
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

/** Live receipts no statement line is matched to, oldest first. */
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

export async function receiptExists(tx: Tx, id: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: receipts.id })
    .from(receipts)
    .where(and(eq(receipts.id, id), isNull(receipts.deletedAt)))
    .limit(1)
  return row !== undefined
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
