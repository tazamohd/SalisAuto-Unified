/** Invoices: data access.
 *
 *  Every query the invoices and credit-notes use cases run lives here, and
 *  this is the only file in the module that imports `drizzle-orm`. Each
 *  function takes the caller's `tx`, so the tenant context `withTenant()` set
 *  (and with it row-level security) applies unchanged. Functions return rows
 *  or `undefined`; deciding what a missing row means is the service's job.
 */
import { and, eq, inArray, isNull, ne, notInArray, or, sql, type SQL } from 'drizzle-orm'
import {
  creditNoteLines,
  creditNoteRefunds,
  creditNotes,
  customers,
  discountCodeRedemptions,
  estimateLines,
  estimateVersions,
  estimates,
  invoiceLines,
  invoices,
  jobCards,
  organizations,
  partners,
  paymentAllocations,
  payments,
  receipts,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type InvoiceRow = typeof invoices.$inferSelect
export type InvoiceInsert = typeof invoices.$inferInsert
export type InvoiceLineRecord = typeof invoiceLines.$inferSelect
export type InvoiceLineInsert = typeof invoiceLines.$inferInsert
export type EstimateRow = typeof estimates.$inferSelect
export type EstimateLineRow = typeof estimateLines.$inferSelect
export type PaymentRecord = typeof payments.$inferSelect
export type PaymentInsert = typeof payments.$inferInsert
export type ReceiptRecord = typeof receipts.$inferSelect
export type ReceiptInsert = typeof receipts.$inferInsert
export type CreditNoteRecord = typeof creditNotes.$inferSelect
export type CreditNoteInsert = typeof creditNotes.$inferInsert
export type CreditNoteLineRecord = typeof creditNoteLines.$inferSelect
export type CreditNoteLineInsert = typeof creditNoteLines.$inferInsert
export type CreditNoteRefundRecord = typeof creditNoteRefunds.$inferSelect
export type CreditNoteRefundInsert = typeof creditNoteRefunds.$inferInsert

/* ---------------------------------------------------------------- invoices */

/** An invoice by id or INV code, optionally locked FOR UPDATE. */
export async function findInvoice(tx: Tx, ref: string, forUpdate = false): Promise<InvoiceRow | undefined> {
  const base = tx
    .select()
    .from(invoices)
    .where(and(isNull(invoices.deletedAt), sql`(${invoices.id} = ${ref} or ${invoices.code} = ${ref})`))
    .limit(1)
  const rows = forUpdate ? await base.for('update') : await base
  return rows[0]
}

/** Whether a live customer with this id is visible to the caller. */
export async function customerExists(tx: Tx, orgId: string, customerId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.orgId, orgId), eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return Boolean(row)
}

/** The registration details on the partner record of one customer. */
export async function findCustomerRegistration(tx: Tx, orgId: string, customerId: string) {
  const [row] = await tx
    .select({
      vatNumber: partners.vatNumber,
      buildingNumber: partners.buildingNumber,
      street: partners.street,
      streetAr: partners.streetAr,
      district: partners.district,
      districtAr: partners.districtAr,
      city: partners.city,
      cityAr: partners.cityAr,
      postalCode: partners.postalCode,
      additionalNumber: partners.additionalNumber,
    })
    .from(partners)
    .where(and(eq(partners.orgId, orgId), eq(partners.customerId, customerId), isNull(partners.deletedAt)))
    .limit(1)
  return row
}

export async function insertInvoice(tx: Tx, values: InvoiceInsert): Promise<InvoiceRow | undefined> {
  const [row] = await tx.insert(invoices).values(values).returning()
  return row
}

/** Updates the invoice only if it is still at `version` (optimistic lock). */
export async function updateInvoiceAtVersion(
  tx: Tx,
  id: string,
  version: number,
  patch: Partial<InvoiceInsert>,
): Promise<InvoiceRow | undefined> {
  const [row] = await tx
    .update(invoices)
    .set(patch)
    .where(and(eq(invoices.id, id), eq(invoices.version, version)))
    .returning()
  return row
}

/** Updates the invoice unconditionally: the caller already holds its row lock. */
export async function updateLockedInvoice(
  tx: Tx,
  id: string,
  patch: Partial<InvoiceInsert>,
): Promise<InvoiceRow | undefined> {
  const [row] = await tx.update(invoices).set(patch).where(eq(invoices.id, id)).returning()
  return row
}

export async function listInvoiceLines(tx: Tx, invoiceId: string): Promise<InvoiceLineRecord[]> {
  return tx
    .select()
    .from(invoiceLines)
    .where(and(eq(invoiceLines.invoiceId, invoiceId), isNull(invoiceLines.deletedAt)))
    .orderBy(invoiceLines.sort)
}

export async function insertInvoiceLines(tx: Tx, values: InvoiceLineInsert[]): Promise<void> {
  await tx.insert(invoiceLines).values(values)
}

export async function deleteInvoiceLines(tx: Tx, invoiceId: string): Promise<void> {
  await tx.delete(invoiceLines).where(eq(invoiceLines.invoiceId, invoiceId))
}

/** The code of the invoice that bills `estimateId`, if any: one that is not
 *  soft-deleted and not in a status that releases it (`drizzle/0203`). */
export async function findInvoiceCodeForEstimate(
  tx: Tx,
  estimateId: string,
  releasedStatuses: readonly string[],
): Promise<string | undefined> {
  const [row] = await tx
    .select({ code: invoices.code })
    .from(invoices)
    .where(
      and(
        eq(invoices.estimateId, estimateId),
        isNull(invoices.deletedAt),
        notInArray(invoices.status, [...releasedStatuses]),
      ),
    )
    .limit(1)
  return row?.code
}

/** The job card's stage and status, as `checkInvoiceable` needs them. */
export async function findJobStage(
  tx: Tx,
  jobCardId: string,
): Promise<{ stage: string; status: string; branchId: string | null } | undefined> {
  const [row] = await tx
    .select({ stage: jobCards.stage, status: jobCards.status, branchId: jobCards.branchId })
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
  return row
}

/** The invoice that holds a job card (`drizzle/0184`): any invoice that is
 *  not soft-deleted and not in a status that releases the job. The kept invoice
 *  is named before a flagged legacy duplicate of it. A duplicate alone still
 *  holds the job: the unique index leaves it out, so crediting the kept invoice
 *  first would otherwise let the job be billed twice again. Read under the
 *  caller's RLS context. */
export async function findJobCardHolder(
  tx: Tx,
  jobCardId: string,
  releasedStatuses: readonly string[],
): Promise<{ code: string; status: string } | undefined> {
  const [row] = await tx
    .select({ code: invoices.code, status: invoices.status })
    .from(invoices)
    .where(
      and(
        eq(invoices.jobCardId, jobCardId),
        isNull(invoices.deletedAt),
        notInArray(invoices.status, [...releasedStatuses]),
      ),
    )
    .orderBy(sql`${invoices.jobCardDuplicateOf} is not null`, invoices.createdAt)
    .limit(1)
  return row
}

/** The organization's name and VAT registration, for the seller block. */
export async function findOrgSeller(
  tx: Tx,
  orgId: string,
): Promise<{ name: string; vatNumber: string | null } | undefined> {
  const [row] = await tx
    .select({ name: organizations.name, vatNumber: organizations.vatNumber })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1)
  return row
}

/* --------------------------------------------------------------- estimates */

/** An estimate by id or EST code, locked FOR UPDATE. */
export async function findEstimateForUpdate(tx: Tx, ref: string): Promise<EstimateRow | undefined> {
  const [row] = await tx
    .select()
    .from(estimates)
    .where(and(isNull(estimates.deletedAt), sql`(${estimates.id} = ${ref} or ${estimates.code} = ${ref})`))
    .limit(1)
    .for('update')
  return row
}

/** The estimate's live lines, each with its version's status (null for a line
 *  that predates job core). Which of them are billed is the service's rule. */
export async function listEstimateLines(
  tx: Tx,
  estimateId: string,
): Promise<{ line: EstimateLineRow; versionStatus: string | null }[]> {
  return tx
    .select({ line: estimateLines, versionStatus: estimateVersions.status })
    .from(estimateLines)
    .leftJoin(
      estimateVersions,
      and(eq(estimateVersions.orgId, estimateLines.orgId), eq(estimateVersions.id, estimateLines.versionId)),
    )
    .where(and(eq(estimateLines.estimateId, estimateId), isNull(estimateLines.deletedAt)))
    .orderBy(estimateLines.sort)
}

/** Moves the estimate's live discount-code redemption onto the invoice: from
 *  the estimate, or from an earlier invoice of it that no longer bills it. */
export async function moveRedemptionToInvoice(
  tx: Tx,
  args: { orgId: string; discountCodeId: string; estimateId: string; invoiceId: string; userId: string },
): Promise<void> {
  await tx
    .update(discountCodeRedemptions)
    .set({ estimateId: null, invoiceId: args.invoiceId, updatedBy: args.userId })
    .where(
      and(
        eq(discountCodeRedemptions.orgId, args.orgId),
        eq(discountCodeRedemptions.discountCodeId, args.discountCodeId),
        or(
          eq(discountCodeRedemptions.estimateId, args.estimateId),
          inArray(
            discountCodeRedemptions.invoiceId,
            tx
              .select({ id: invoices.id })
              .from(invoices)
              .where(and(eq(invoices.orgId, args.orgId), eq(invoices.estimateId, args.estimateId))),
          ),
        ),
        isNull(discountCodeRedemptions.releasedAt),
      ),
    )
}

/* ------------------------------------------------------ payments, receipts */

export async function listPayments(tx: Tx, invoiceId: string): Promise<PaymentRecord[]> {
  return tx
    .select()
    .from(payments)
    .where(and(eq(payments.invoiceId, invoiceId), isNull(payments.deletedAt)))
    .orderBy(payments.paidOn)
}

export async function insertPayment(tx: Tx, values: PaymentInsert): Promise<PaymentRecord | undefined> {
  const [row] = await tx.insert(payments).values(values).returning()
  return row
}

/** Which invoice a payment settles, and by how much (billing core). */
export async function insertPaymentAllocation(
  tx: Tx,
  values: typeof paymentAllocations.$inferInsert,
): Promise<void> {
  await tx.insert(paymentAllocations).values(values)
}

export async function insertReceipt(tx: Tx, values: ReceiptInsert): Promise<ReceiptRecord | undefined> {
  const [row] = await tx.insert(receipts).values(values).returning()
  return row
}

/* ------------------------------------------------------------ credit notes */

/** A credit note by id or CN code, optionally locked FOR UPDATE. */
export async function findCreditNote(
  tx: Tx,
  ref: string,
  forUpdate = false,
): Promise<CreditNoteRecord | undefined> {
  const base = tx
    .select()
    .from(creditNotes)
    .where(and(isNull(creditNotes.deletedAt), sql`(${creditNotes.id} = ${ref} or ${creditNotes.code} = ${ref})`))
    .limit(1)
  const rows = forUpdate ? await base.for('update') : await base
  return rows[0]
}

/** The debit note a credit note reverses, when it reverses one. */
export async function findCreditNoteDebitNoteId(tx: Tx, ref: string): Promise<string | null | undefined> {
  const [row] = await tx
    .select({ debitNoteId: creditNotes.debitNoteId })
    .from(creditNotes)
    .where(and(isNull(creditNotes.deletedAt), sql`(${creditNotes.id} = ${ref} or ${creditNotes.code} = ${ref})`))
    .limit(1)
  return row?.debitNoteId
}

export async function insertCreditNote(tx: Tx, values: CreditNoteInsert): Promise<CreditNoteRecord | undefined> {
  const [row] = await tx.insert(creditNotes).values(values).returning()
  return row
}

export async function insertCreditNoteLines(
  tx: Tx,
  values: CreditNoteLineInsert[],
): Promise<CreditNoteLineRecord[]> {
  return tx.insert(creditNoteLines).values(values).returning()
}

/** Updates the note only if it is still at `version` (optimistic lock). */
export async function updateCreditNoteAtVersion(
  tx: Tx,
  id: string,
  version: number,
  patch: Partial<CreditNoteInsert>,
): Promise<CreditNoteRecord | undefined> {
  const [row] = await tx
    .update(creditNotes)
    .set(patch)
    .where(and(eq(creditNotes.id, id), eq(creditNotes.version, version)))
    .returning()
  return row
}

export async function listCreditNoteLines(tx: Tx, creditNoteId: string): Promise<CreditNoteLineRecord[]> {
  return tx
    .select()
    .from(creditNoteLines)
    .where(and(eq(creditNoteLines.creditNoteId, creditNoteId), isNull(creditNoteLines.deletedAt)))
    .orderBy(creditNoteLines.sort)
}

export async function listCreditNoteRefunds(tx: Tx, creditNoteId: string): Promise<CreditNoteRefundRecord[]> {
  return tx
    .select()
    .from(creditNoteRefunds)
    .where(and(eq(creditNoteRefunds.creditNoteId, creditNoteId), isNull(creditNoteRefunds.deletedAt)))
    .orderBy(creditNoteRefunds.createdAt)
}

/** An invoice's notes, with all their lines and refunds, in three queries. */
export async function listCreditNotesOfInvoice(
  tx: Tx,
  invoiceId: string,
): Promise<{ notes: CreditNoteRecord[]; lines: CreditNoteLineRecord[]; refunds: CreditNoteRefundRecord[] }> {
  const notes = await tx
    .select()
    .from(creditNotes)
    .where(and(eq(creditNotes.invoiceId, invoiceId), isNull(creditNotes.deletedAt)))
    .orderBy(creditNotes.code)
  const noteIds = notes.map((n) => n.id)
  const lines = noteIds.length
    ? await tx
        .select()
        .from(creditNoteLines)
        .where(and(inArray(creditNoteLines.creditNoteId, noteIds), isNull(creditNoteLines.deletedAt)))
        .orderBy(creditNoteLines.sort)
    : []
  const refunds = noteIds.length
    ? await tx
        .select()
        .from(creditNoteRefunds)
        .where(and(inArray(creditNoteRefunds.creditNoteId, noteIds), isNull(creditNoteRefunds.deletedAt)))
        .orderBy(creditNoteRefunds.createdAt)
    : []
  return { notes, lines, refunds }
}

/** Issued credited quantity per invoice line, in integer thousandths. Drafts
 *  and cancelled notes do not count. Raw SQL: the numeric sum comes back as a
 *  string (qty is numeric(12,3) since 0030), so it goes through Number(). */
export async function creditedByLine(tx: Tx, invoiceId: string): Promise<Map<string, number>> {
  const rows = (await tx.execute(sql`
    select l.invoice_line_id as line_id, sum((l.qty * 1000)::bigint) as milli
      from credit_note_lines l
      join credit_notes n on n.id = l.credit_note_id
     where n.invoice_id = ${invoiceId}
       and n.status = 'issued'
       and n.zatca_status is distinct from 'rejected'
       and n.deleted_at is null
       and l.deleted_at is null
     group by l.invoice_line_id
  `)) as unknown as { line_id: string; milli: string | number }[]
  return new Map(rows.map((row) => [row.line_id, Number(row.milli)]))
}

/** Σ totals of standard notes issued but still awaiting ZATCA clearance. */
export async function pendingCreditTotal(tx: Tx, invoiceId: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<string | null>`coalesce(sum(${creditNotes.totalHalalas}), 0)` })
    .from(creditNotes)
    .where(
      and(
        eq(creditNotes.invoiceId, invoiceId),
        eq(creditNotes.status, 'issued'),
        eq(creditNotes.zatcaStatus, 'pending_clearance'),
        isNull(creditNotes.deletedAt),
      ),
    )
  return Number(row?.total ?? 0)
}

/** Σ totals of every credit note against the invoice that credits it or may
 *  yet, line notes and amount notes alike: issued (cleared, reported or still
 *  pending at ZATCA; a note ZATCA rejected credits nothing) and, with
 *  `drafts`, drafts too. `excludeId` leaves out the note being issued. Read
 *  under the invoice lock, so two settlements cannot both pass. */
export async function creditCommitments(
  tx: Tx,
  invoiceId: string,
  opts: { drafts: boolean; excludeId?: string },
): Promise<number> {
  const [row] = await tx
    .select({ total: sql<string | null>`coalesce(sum(${creditNotes.totalHalalas}), 0)` })
    .from(creditNotes)
    .where(
      and(
        eq(creditNotes.invoiceId, invoiceId),
        inArray(creditNotes.status, opts.drafts ? ['issued', 'draft'] : ['issued']),
        sql`coalesce(${creditNotes.zatcaStatus}, '') <> 'rejected'`,
        ...(opts.excludeId ? [ne(creditNotes.id, opts.excludeId)] : []),
        isNull(creditNotes.deletedAt),
      ),
    )
  return Number(row?.total ?? 0)
}

/** Σ refunds already paid against any of the invoice's notes. */
export async function refundedOnInvoice(tx: Tx, invoiceId: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<string | null>`coalesce(sum(${creditNoteRefunds.amountHalalas}), 0)` })
    .from(creditNoteRefunds)
    .where(and(eq(creditNoteRefunds.invoiceId, invoiceId), isNull(creditNoteRefunds.deletedAt)))
  return Number(row?.total ?? 0)
}

export async function insertCreditNoteRefund(
  tx: Tx,
  values: CreditNoteRefundInsert,
): Promise<CreditNoteRefundRecord | undefined> {
  const [row] = await tx.insert(creditNoteRefunds).values(values).returning()
  return row
}

/* ------------------------------------------------------- credit-note list */

export const CREDIT_NOTE_SORTS = ['code', 'issuedAt', 'totalHalalas', 'createdAt'] as const
export type CreditNoteSort = (typeof CREDIT_NOTE_SORTS)[number]

export interface CreditNoteListQuery {
  page: number
  pageSize: number
  status?: string
  q?: string
  sort: { column: CreditNoteSort; dir: 'asc' | 'desc' }
}

/** One page of credit notes in the caller's RLS scope, and the filtered total. */
export async function pageCreditNotes(
  tx: Tx,
  query: CreditNoteListQuery,
): Promise<{ total: number; notes: CreditNoteRecord[] }> {
  const conditions = [isNull(creditNotes.deletedAt)]
  if (query.status) conditions.push(eq(creditNotes.status, query.status))
  if (query.q) {
    const like = `%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
    conditions.push(
      sql`(${creditNotes.code} ilike ${like} or ${creditNotes.invoiceCode} ilike ${like} or ${creditNotes.debitNoteCode} ilike ${like} or ${creditNotes.customerName} ilike ${like})`,
    )
  }
  const where = and(...conditions)

  const [totalRow] = await tx.select({ n: sql<number>`count(*)::int` }).from(creditNotes).where(where)
  const total = Number(totalRow?.n ?? 0)

  const column = {
    code: creditNotes.code,
    issuedAt: creditNotes.issuedAt,
    totalHalalas: creditNotes.totalHalalas,
    createdAt: creditNotes.createdAt,
  }[query.sort.column]
  const order = query.sort.dir === 'asc' ? sql`${column} asc nulls last` : sql`${column} desc nulls last`
  const notes = await tx
    .select()
    .from(creditNotes)
    .where(where)
    .orderBy(order, creditNotes.id)
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize)
  return { total, notes }
}

export interface RunningCreditTotals {
  credited: number
  refunded: number
}

const pendingOf = (column: SQL) => sql`coalesce((select sum(p.total_halalas)
                         from credit_notes p
                        where ${column} and p.status = 'issued'
                          and p.zatca_status = 'pending_clearance' and p.deleted_at is null), 0)::bigint`

/** Per invoice: credited (issued notes plus those awaiting clearance) and
 *  refunded (across all its notes), keyed `invoice:<id>`. */
export async function runningTotalsOfInvoices(tx: Tx, invoiceIds: string[]): Promise<Map<string, RunningCreditTotals>> {
  const running = new Map<string, RunningCreditTotals>()
  if (!invoiceIds.length) return running
  const sums = (await tx.execute(sql`
    select i.id as id,
           i.credited_halalas + ${pendingOf(sql`p.invoice_id = i.id`)} as credited,
           coalesce((select sum(r.amount_halalas)
                       from credit_note_refunds r
                      where r.invoice_id = i.id and r.deleted_at is null), 0)::bigint as refunded
      from invoices i
     where i.id in (${sql.join(invoiceIds.map((invoiceId) => sql`${invoiceId}`), sql`, `)})
  `)) as unknown as { id: string; credited: string | number; refunded: string | number }[]
  for (const row of sums) running.set(`invoice:${row.id}`, { credited: Number(row.credited), refunded: Number(row.refunded) })
  return running
}

/** The same figures per debit note, keyed `debit_note:<id>`. */
export async function runningTotalsOfDebitNotes(
  tx: Tx,
  debitNoteIds: string[],
): Promise<Map<string, RunningCreditTotals>> {
  const running = new Map<string, RunningCreditTotals>()
  if (!debitNoteIds.length) return running
  const sums = (await tx.execute(sql`
    select d.id as id,
           d.credited_halalas + ${pendingOf(sql`p.debit_note_id = d.id`)} as credited,
           coalesce((select sum(r.amount_halalas)
                       from credit_note_refunds r
                      where r.debit_note_id = d.id and r.deleted_at is null), 0)::bigint as refunded
      from debit_notes d
     where d.id in (${sql.join(debitNoteIds.map((debitNoteId) => sql`${debitNoteId}`), sql`, `)})
  `)) as unknown as { id: string; credited: string | number; refunded: string | number }[]
  for (const row of sums) running.set(`debit_note:${row.id}`, { credited: Number(row.credited), refunded: Number(row.refunded) })
  return running
}

export interface CreditNoteSummary {
  draftCount: number
  issuedCount: number
  cancelledCount: number
  refundOutstandingHalalas: number
  refundedHalalas: number
}

/** KPIs over the caller's whole RLS scope, not the page and not the filter. */
export async function creditNoteSummary(tx: Tx): Promise<CreditNoteSummary> {
  const [row] = (await tx.execute(sql`
    select count(*) filter (where status = 'draft')::int                                  as draft_count,
           count(*) filter (where status = 'issued')::int                                 as issued_count,
           count(*) filter (where status = 'cancelled')::int                              as cancelled_count,
           coalesce(sum(refundable_halalas - refunded_halalas)
                    filter (where status = 'issued'), 0)::bigint                          as refund_outstanding,
           coalesce(sum(refunded_halalas), 0)::bigint                                     as refunded
      from credit_notes
     where deleted_at is null
  `)) as unknown as {
    draft_count: number
    issued_count: number
    cancelled_count: number
    refund_outstanding: string | number
    refunded: string | number
  }[]
  return {
    draftCount: Number(row?.draft_count ?? 0),
    issuedCount: Number(row?.issued_count ?? 0),
    cancelledCount: Number(row?.cancelled_count ?? 0),
    refundOutstandingHalalas: Number(row?.refund_outstanding ?? 0),
    refundedHalalas: Number(row?.refunded ?? 0),
  }
}
