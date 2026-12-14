/** Debit notes: data access.
 *
 *  Every query the debit-note use cases run lives here, and this is the only
 *  file in the module that imports `drizzle-orm`. Each function takes the
 *  caller's `tx`, so the tenant context `withTenant()` set (and with it
 *  row-level security) applies unchanged. Functions return rows or
 *  `undefined`; deciding what a missing row means is the service's job.
 *
 *  A credit note that reverses a debit note is stored in `credit_notes` like
 *  any other, so its writes reuse the invoices repository's.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { creditNoteRefunds, creditNotes, debitNoteLines, debitNotePayments, debitNotes, organizations } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import type { CreditNoteRecord } from '../invoices/invoices.repository'

export {
  insertCreditNote,
  insertCreditNoteLines,
  insertCreditNoteRefund,
  updateCreditNoteAtVersion,
} from '../invoices/invoices.repository'

export type DebitNoteRecord = typeof debitNotes.$inferSelect
export type DebitNoteInsert = typeof debitNotes.$inferInsert
export type DebitNoteLineRecord = typeof debitNoteLines.$inferSelect
export type DebitNoteLineInsert = typeof debitNoteLines.$inferInsert
export type DebitNotePaymentRecord = typeof debitNotePayments.$inferSelect
export type DebitNotePaymentInsert = typeof debitNotePayments.$inferInsert

/* ------------------------------------------------------------ debit notes */

/** A debit note by id or DN code, optionally locked FOR UPDATE. */
export async function findDebitNote(tx: Tx, ref: string, forUpdate = false): Promise<DebitNoteRecord | undefined> {
  const base = tx
    .select()
    .from(debitNotes)
    .where(and(isNull(debitNotes.deletedAt), sql`(${debitNotes.id} = ${ref} or ${debitNotes.code} = ${ref})`))
    .limit(1)
  const rows = forUpdate ? await base.for('update') : await base
  return rows[0]
}

export async function listDebitNoteLines(tx: Tx, debitNoteId: string): Promise<DebitNoteLineRecord[]> {
  return tx
    .select()
    .from(debitNoteLines)
    .where(and(eq(debitNoteLines.debitNoteId, debitNoteId), isNull(debitNoteLines.deletedAt)))
    .orderBy(debitNoteLines.sort)
}

export async function listDebitNotePayments(tx: Tx, debitNoteId: string): Promise<DebitNotePaymentRecord[]> {
  return tx
    .select()
    .from(debitNotePayments)
    .where(and(eq(debitNotePayments.debitNoteId, debitNoteId), isNull(debitNotePayments.deletedAt)))
    .orderBy(debitNotePayments.paidOn)
}

/** An invoice's debit notes, oldest first. */
export async function listDebitNotesOfInvoice(tx: Tx, invoiceId: string): Promise<DebitNoteRecord[]> {
  return tx
    .select()
    .from(debitNotes)
    .where(and(eq(debitNotes.invoiceId, invoiceId), isNull(debitNotes.deletedAt)))
    .orderBy(debitNotes.createdAt)
}

/** Σ issued debit-note totals on an invoice. */
export async function issuedDebitTotal(tx: Tx, invoiceId: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<string | null>`coalesce(sum(${debitNotes.totalHalalas}), 0)` })
    .from(debitNotes)
    .where(and(eq(debitNotes.invoiceId, invoiceId), eq(debitNotes.status, 'issued'), isNull(debitNotes.deletedAt)))
  return Number(row?.total ?? 0)
}

export async function insertDebitNote(tx: Tx, values: DebitNoteInsert): Promise<DebitNoteRecord | undefined> {
  const [row] = await tx.insert(debitNotes).values(values).returning()
  return row
}

export async function insertDebitNoteLines(tx: Tx, values: DebitNoteLineInsert[]): Promise<DebitNoteLineRecord[]> {
  return tx.insert(debitNoteLines).values(values).returning()
}

/** Updates the note only if it is still at `version` (optimistic lock). */
export async function updateDebitNoteAtVersion(
  tx: Tx,
  id: string,
  version: number,
  patch: Partial<DebitNoteInsert>,
): Promise<DebitNoteRecord | undefined> {
  const [row] = await tx
    .update(debitNotes)
    .set(patch)
    .where(and(eq(debitNotes.id, id), eq(debitNotes.version, version)))
    .returning()
  return row
}

export async function insertDebitNotePayment(
  tx: Tx,
  values: DebitNotePaymentInsert,
): Promise<DebitNotePaymentRecord | undefined> {
  const [row] = await tx.insert(debitNotePayments).values(values).returning()
  return row
}

/** The organization's VAT registration number, when it has one on file. */
export async function findOrgVatNumber(tx: Tx, orgId: string): Promise<string | null | undefined> {
  const [row] = await tx
    .select({ vatNumber: organizations.vatNumber })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1)
  return row?.vatNumber
}

/* ------------------------------------------------- reversal credit notes */

/** Reversed quantity per debit-note line, in integer thousandths: issued
 *  credit notes that ZATCA has not rejected (a note pending clearance still
 *  reserves its quantity). `exceptNoteId` leaves out the note being issued. */
export async function reversedByLine(tx: Tx, debitNoteId: string, exceptNoteId?: string): Promise<Map<string, number>> {
  const rows = (await tx.execute(sql`
    select l.debit_note_line_id as line_id, sum((l.qty * 1000)::bigint) as milli
      from credit_note_lines l
      join credit_notes n on n.id = l.credit_note_id
     where n.debit_note_id = ${debitNoteId}
       and n.status = 'issued'
       and n.zatca_status is distinct from 'rejected'
       and n.deleted_at is null and l.deleted_at is null
       and n.id <> ${exceptNoteId ?? ''}
     group by l.debit_note_line_id
  `)) as unknown as { line_id: string; milli: string | number }[]
  return new Map(rows.map((row) => [row.line_id, Number(row.milli)]))
}

/** Σ totals of reversal notes issued but still awaiting clearance. */
export async function pendingReversalTotal(tx: Tx, debitNoteId: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<string | null>`coalesce(sum(${creditNotes.totalHalalas}), 0)` })
    .from(creditNotes)
    .where(
      and(
        eq(creditNotes.debitNoteId, debitNoteId),
        eq(creditNotes.status, 'issued'),
        eq(creditNotes.zatcaStatus, 'pending_clearance'),
        isNull(creditNotes.deletedAt),
      ),
    )
  return Number(row?.total ?? 0)
}

/** A debit note's reversal credit notes, oldest first. */
export async function listReversalsOfDebitNote(tx: Tx, debitNoteId: string): Promise<CreditNoteRecord[]> {
  return tx
    .select()
    .from(creditNotes)
    .where(and(eq(creditNotes.debitNoteId, debitNoteId), isNull(creditNotes.deletedAt)))
    .orderBy(creditNotes.createdAt)
}

/** Σ refunds paid against any of a debit note's reversals. */
export async function refundedOnDebitNote(tx: Tx, debitNoteId: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<string | null>`coalesce(sum(${creditNoteRefunds.amountHalalas}), 0)` })
    .from(creditNoteRefunds)
    .where(and(eq(creditNoteRefunds.debitNoteId, debitNoteId), isNull(creditNoteRefunds.deletedAt)))
  return Number(row?.total ?? 0)
}
