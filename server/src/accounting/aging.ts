/** Aging, for both sides of the ledger, from one SQL CASE (finance F2-09).
 *
 *  Before this module the five-bucket CASE existed once, inline in
 *  `routes/payables.ts`, and the receivables screens had no aging at all. A
 *  second copy for the customer side is the thing to avoid: two CASEs drift,
 *  and then "over 90 days" means one thing on the Accounts Payable screen and
 *  another on Accounts Receivable. So the boundaries live here, in
 *  `agingBucketCase`, the payables summary reads them from here, and
 *  `apAgingBucket` in `@salis/contract/rules` remains the one rule all three
 *  agree with — `server/tests/supplier-bills.test.ts` holds the SQL and the
 *  rule to the same fixtures.
 *
 *  **Document-based, deliberately.** Aging asks how late a *document* is, and
 *  only a document carries a due date: an invoice and a supplier bill each
 *  have their own `due_date` and their own balance. The journal lines behind
 *  them do not — `journal_lines.date_maturity` is set on a payable or
 *  receivable line, but a payment allocated across three invoices is one line
 *  with no single term. The partner ledger (`partnerLedger` below) is the
 *  line-based view, and the two are not substitutes for each other. */
import { sql, type SQL } from 'drizzle-orm'
import { AP_AGING_BUCKETS, type AgingBucket, type AgingPartnerRow, type AgingSide } from '@salis/contract'
import type { Tx } from '../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The driver returns bigint sums as strings and `::int` counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** The bucket a document due on `dueDate` falls in, as of `asOf`, as SQL.
 *
 *  Days past due is `asOf − due_date`: zero or fewer (not yet due, or due
 *  today) is `current`, then 1–30, 31–60, 61–90, and over 90. The same
 *  boundaries as `apAgingBucket`, which is why that function's doc comment and
 *  this one say the same thing — if you change one, the fixture test fails
 *  until you change the other. */
export function agingBucketCase(asOf: string, dueDate: SQL): SQL {
  return sql`case
               when (${asOf}::date - ${dueDate}) <= 0  then 'current'
               when (${asOf}::date - ${dueDate}) <= 30 then 'd1_30'
               when (${asOf}::date - ${dueDate}) <= 60 then 'd31_60'
               when (${asOf}::date - ${dueDate}) <= 90 then 'd61_90'
               else 'd90_plus'
             end`
}

/** What each side of the ledger calls its document, its counterparty and its
 *  balance. Everything else about the two reports is identical, which is the
 *  point of having one function rather than two. */
interface SideShape {
  table: SQL
  /** Only documents that still owe money. Each side says below why the
   *  statuses it leaves out are not a receivable or a payable. */
  open: SQL
  balance: SQL
  dueDate: SQL
  partnerId: SQL
  partnerName: SQL
}

const SIDES: Readonly<Record<AgingSide, SideShape>> = {
  /* An invoice owes money while it is unpaid, part-paid, or past its due date.
   * `draft` is not owed yet — nobody has been billed. `pending_clearance` and
   * `rejected` are not yet valid tax documents (the same reading as
   * `notAwaitingClearance` in `modules/finance/finance-reports.repository.ts`), so chasing them
   * would be chasing a document the authority may never accept. `paid`,
   * `cancelled` and `credited` carry no balance to age. */
  receivable: {
    table: sql`invoices`,
    open: sql`deleted_at is null and status in ('unpaid', 'partial', 'overdue')`,
    balance: sql`total_halalas - paid_halalas - credit_applied_halalas`,
    dueDate: sql`due_date`,
    partnerId: sql`customer_id`,
    partnerName: sql`customer_name`,
  },
  /* The same two statuses the payables summary has always called open: a
   * posted bill, and one partly paid. A draft bill has not been accepted, and
   * `paid` and `void` owe nothing. */
  payable: {
    table: sql`supplier_bills`,
    open: sql`deleted_at is null and status in ('posted', 'partially_paid')`,
    balance: sql`gross_halalas - paid_halalas`,
    dueDate: sql`due_date`,
    partnerId: sql`supplier_id`,
    partnerName: sql`supplier_name`,
  },
}

interface BucketRow {
  bucket: AgingBucket
  n: number
  balance: string | number
}

interface PartnerBucketRow extends BucketRow {
  partner_id: string | null
  partner_name: string
}

export interface AgingTotals {
  totalHalalas: number
  openCount: number
  buckets: { bucket: AgingBucket; count: number; balanceHalalas: number }[]
  partners: AgingPartnerRow[]
}

function emptyBuckets(): { bucket: AgingBucket; count: number; balanceHalalas: number }[] {
  return AP_AGING_BUCKETS.map((bucket) => ({ bucket, count: 0, balanceHalalas: 0 }))
}

/** Both reports, from one query shape. Read inside `withTenant`, so row-level
 *  security scopes every row to the caller's organization and branch without
 *  this function naming either. */
export async function aging(tx: Tx, side: AgingSide, asOf: string): Promise<AgingTotals> {
  const shape = SIDES[side]
  const bucket = agingBucketCase(asOf, shape.dueDate)

  const overall = await rows<BucketRow>(
    tx,
    sql`select ${bucket}                                          as bucket,
               count(*)::int                                      as n,
               coalesce(sum(${shape.balance}), 0)::bigint          as balance
          from ${shape.table}
         where ${shape.open}
         group by 1`,
  )
  const byBucket = new Map(overall.map((row) => [row.bucket, row]))

  /* Grouped by the counterparty's id *and* name: a document raised against a
   * name with no customer or supplier record has a null id, and folding every
   * such document into one row would lose the names — which are the only thing
   * a collections call can use. Two walk-ins therefore stay two rows. */
  const perPartner = await rows<PartnerBucketRow>(
    tx,
    sql`select ${shape.partnerId}                                 as partner_id,
               ${shape.partnerName}                               as partner_name,
               ${bucket}                                          as bucket,
               count(*)::int                                      as n,
               coalesce(sum(${shape.balance}), 0)::bigint          as balance
          from ${shape.table}
         where ${shape.open}
         group by 1, 2, 3`,
  )

  const partners = new Map<string, AgingPartnerRow>()
  for (const row of perPartner) {
    const key = `${row.partner_id ?? ''}\u0000${row.partner_name}`
    let partner = partners.get(key)
    if (!partner) {
      partner = {
        partnerId: row.partner_id,
        partnerName: row.partner_name,
        buckets: emptyBuckets(),
        totalHalalas: 0,
      }
      partners.set(key, partner)
    }
    const slot = partner.buckets.find((b) => b.bucket === row.bucket)
    if (!slot) continue
    slot.count += num(row.n)
    slot.balanceHalalas += num(row.balance)
    partner.totalHalalas += num(row.balance)
  }

  /* Worst first — the oldest money at the top, because that is the order the
   * collections call is made in. Ties fall back to the next bucket down, then
   * to the total, then to the name so the order is stable between reads. */
  const severity = [...AP_AGING_BUCKETS].reverse()
  const ranked = [...partners.values()].sort((a, b) => {
    for (const bucket of severity) {
      const left = a.buckets.find((x) => x.bucket === bucket)?.balanceHalalas ?? 0
      const right = b.buckets.find((x) => x.bucket === bucket)?.balanceHalalas ?? 0
      if (left !== right) return right - left
    }
    if (a.totalHalalas !== b.totalHalalas) return b.totalHalalas - a.totalHalalas
    return a.partnerName.localeCompare(b.partnerName)
  })

  return {
    totalHalalas: overall.reduce((sum, row) => sum + num(row.balance), 0),
    openCount: overall.reduce((sum, row) => sum + num(row.n), 0),
    buckets: AP_AGING_BUCKETS.map((name) => ({
      bucket: name,
      count: num(byBucket.get(name)?.n),
      balanceHalalas: num(byBucket.get(name)?.balance),
    })),
    partners: ranked,
  }
}

/* ── the partner ledger ── */

interface LedgerRow {
  line_id: string
  entry_id: string
  entry_code: string
  entry_date: string
  journal_code: string | null
  account_code: string
  account_name: string
  ref: string | null
  narration: string | null
  debit: string | number
  credit: string | number
  residual: string | number | null
  matching_number: string | null
}

export interface PartnerLedgerResult {
  openingBalanceHalalas: number
  closingBalanceHalalas: number
  residualHalalas: number
  rows: {
    lineId: string
    entryId: string
    entryCode: string
    entryDate: string
    journalCode: string | null
    accountCode: string
    accountName: string
    ref: string | null
    narration: string | null
    debitHalalas: number
    creditHalalas: number
    balanceHalalas: number
    residualHalalas: number
    matchingNumber: string | null
  }[]
}

/** One partner's movement on the reconcilable accounts, oldest first, with a
 *  running balance.
 *
 *  **Lines, not documents.** This is Odoo's partner ledger and it is built the
 *  way Odoo builds it: every posted journal line that names this partner on an
 *  account marked `reconcile`. A document-based version — union the invoices,
 *  the payments and the credit notes — looks equivalent on a simple account
 *  and is not: one payment allocated across three invoices is one document and
 *  three lines, and only the lines say how much of it landed on each. The
 *  residual and `matching_number` come from `journal_line_reconcile_state`,
 *  which exists for exactly these lines (`postJournalEntry` writes one per
 *  reconcilable line), so "what is still open" is read from the matching
 *  engine's own state rather than recomputed here.
 *
 *  **The opening balance is the server's, not the screen's.** Lines before
 *  `from` are summed into `openingBalanceHalalas` instead of being dropped, so
 *  the running balance on a window in the middle of a partner's history is the
 *  real balance. A screen cannot compute that from the rows it was sent, which
 *  is why it is not asked to. */
export async function partnerLedger(
  tx: Tx,
  input: { partnerId: string; from?: string; to?: string; accountId?: string },
): Promise<PartnerLedgerResult> {
  /* A line posted before F1-05 carries the customer's or the supplier's id,
   * not the partner's: `drizzle/0151` deliberately left those ids on the
   * posted lines (a posted line is frozen) and made resolving them the
   * reader's job, through `partners.customer_id` and `partners.supplier_id`.
   * `canonicalPartners` in `accounting/reconcile.ts` does it for matching,
   * and this report reads the same lines, so it has to do it too. Without
   * it a partner's pre-F1-05 invoice is missing from both the opening
   * balance and the rows, and the payment that settles it then reads as an
   * overpayment — a closing balance that is wrong rather than merely
   * incomplete. */
  const [back] = await rows<{ customer_id: string | null; supplier_id: string | null }>(
    tx,
    sql`select customer_id, supplier_id from partners where id = ${input.partnerId}`,
  )
  const partnerIds = [input.partnerId, back?.customer_id, back?.supplier_id].filter(
    (id): id is string => typeof id === 'string' && id !== '',
  )

  const scope = sql.join(
    [
      sql`l.partner_id in (${sql.join(
        partnerIds.map((id) => sql`${id}`),
        sql`, `,
      )})`,
      sql`l.deleted_at is null`,
      sql`e.deleted_at is null`,
      sql`e.status = 'posted'`,
      sql`a.reconcile`,
      input.accountId ? sql`l.account_id = ${input.accountId}` : sql`true`,
    ],
    sql` and `,
  )
  const [opening] = await rows<{ opening: string | number | null }>(
    tx,
    sql`select coalesce(sum(l.debit_halalas - l.credit_halalas), 0)::bigint as opening
          from journal_lines l
          join journal_entries e on e.org_id = l.org_id and e.id = l.journal_entry_id
          join chart_of_accounts a on a.org_id = l.org_id and a.id = l.account_id
         where ${scope}
           and ${input.from ? sql`e.entry_date < ${input.from}::date` : sql`false`}`,
  )
  const openingBalanceHalalas = num(opening?.opening)

  const window = sql.join(
    [
      input.from ? sql`e.entry_date >= ${input.from}::date` : sql`true`,
      input.to ? sql`e.entry_date <= ${input.to}::date` : sql`true`,
    ],
    sql` and `,
  )

  /* `entry_date, code, sort, id` is a total order, which the running balance
   * below depends on: two lines of the same entry on the same day still have a
   * stable sequence, so the same request twice returns the same balances and
   * the screen's rows and its balance column always agree. */
  const ledger = await rows<LedgerRow>(
    tx,
    sql`select l.id                                               as line_id,
               e.id                                               as entry_id,
               e.code                                             as entry_code,
               e.entry_date                                        as entry_date,
               j.code                                             as journal_code,
               a.code                                             as account_code,
               a.name                                             as account_name,
               e.ref                                              as ref,
               l.narration                                        as narration,
               l.debit_halalas                                     as debit,
               l.credit_halalas                                    as credit,
               r.amount_residual_halalas                           as residual,
               r.matching_number                                   as matching_number
          from journal_lines l
          join journal_entries e on e.org_id = l.org_id and e.id = l.journal_entry_id
          join chart_of_accounts a on a.org_id = l.org_id and a.id = l.account_id
     left join account_journals j on j.org_id = e.org_id and j.id = e.journal_id
     left join journal_line_reconcile_state r
            on r.org_id = l.org_id and r.journal_line_id = l.id
         where ${scope}
           and ${window}
         order by e.entry_date, e.code, l.sort, l.id`,
  )

  let balance = openingBalanceHalalas
  let residualHalalas = 0
  const out = ledger.map((row) => {
    const debitHalalas = num(row.debit)
    const creditHalalas = num(row.credit)
    balance += debitHalalas - creditHalalas
    const residual = num(row.residual)
    residualHalalas += residual
    return {
      lineId: row.line_id,
      entryId: row.entry_id,
      entryCode: row.entry_code,
      entryDate: String(row.entry_date).slice(0, 10),
      journalCode: row.journal_code,
      accountCode: row.account_code,
      accountName: row.account_name,
      ref: row.ref,
      narration: row.narration,
      debitHalalas,
      creditHalalas,
      balanceHalalas: balance,
      residualHalalas: residual,
      matchingNumber: row.matching_number,
    }
  })

  return {
    openingBalanceHalalas,
    closingBalanceHalalas: balance,
    residualHalalas,
    rows: out,
  }
}
