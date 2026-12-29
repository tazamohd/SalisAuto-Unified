/** ZATCA administration: every query behind EGS-unit onboarding, the
 *  submission queue, the signed-document download and cancelling a rejected
 *  invoice.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's organization) and returns
 *  rows, or `undefined` when nothing matched. A document reference (`ref`) is
 *  its id or its code. Reading the live unit and the hash chain stays in
 *  `src/zatca/` (`liveUnit`, `verifyChain`), which the queue worker shares.
 */
import { and, desc, eq, sql } from 'drizzle-orm'
import { zatcaDeadlineWarningBefore, type ZatcaDeadlines } from '@salis/contract'
import { creditNotes, debitNotes, invoices, organizations, zatcaEgsUnits, zatcaSubmissions } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EgsUnitInsert = typeof zatcaEgsUnits.$inferInsert
export type EgsUnitPatch = Partial<EgsUnitInsert>
export type InvoiceRow = typeof invoices.$inferSelect
export type SubmissionRow = typeof zatcaSubmissions.$inferSelect
export type SignedDocumentType = 'invoice' | 'credit-note' | 'debit-note'

/* ─────────────────────────────────────────────────────────────── status */

export function countSubmissionsByStatus(tx: Tx) {
  return tx
    .select({ status: zatcaSubmissions.status, count: sql<number>`count(*)::int` })
    .from(zatcaSubmissions)
    .groupBy(zatcaSubmissions.status)
}

/** The organization's waiting documents with under six hours left, and those
 *  past their limit. Counted over the whole queue. */
export async function countDeadlines(tx: Tx, orgId: string, now: Date): Promise<ZatcaDeadlines> {
  const at = now.toISOString()
  const soon = zatcaDeadlineWarningBefore(now).toISOString()
  const [row] = await tx
    .select({
      close: sql<number>`(count(*) filter (where ${zatcaSubmissions.deadlineAt} > ${at} and ${zatcaSubmissions.deadlineAt} < ${soon}))::int`,
      passed: sql<number>`(count(*) filter (where ${zatcaSubmissions.deadlineAt} <= ${at}))::int`,
    })
    .from(zatcaSubmissions)
    .where(and(eq(zatcaSubmissions.orgId, orgId), eq(zatcaSubmissions.status, 'pending')))
  return row ?? { close: 0, passed: 0 }
}

/* ──────────────────────────────────────────────────────────── onboarding */

/** The organization's own seller identity: its name and the VAT and CR
 *  numbers recorded in Settings → Organization. */
export async function findOrgSeller(
  tx: Tx,
  orgId: string,
): Promise<{ name: string; vatNumber: string | null; crNumber: string | null } | undefined> {
  const [org] = await tx
    .select({ name: organizations.name, vatNumber: organizations.vatNumber, crNumber: organizations.crNumber })
    .from(organizations)
    .where(eq(organizations.id, orgId))
  return org
}

/** Unconditional: retires an unfinished earlier attempt. */
export async function retireUnit(tx: Tx, id: string, userId: string): Promise<void> {
  await tx.update(zatcaEgsUnits).set({ status: 'revoked', updatedBy: userId }).where(eq(zatcaEgsUnits.id, id))
}

export async function insertUnit(tx: Tx, values: EgsUnitInsert) {
  const [unit] = await tx.insert(zatcaEgsUnits).values(values).returning()
  return unit
}

/** Writes only if the unit is still at `version`; `undefined` when it moved. */
export async function updateUnitAtVersion(tx: Tx, id: string, version: number, patch: EgsUnitPatch) {
  const [after] = await tx
    .update(zatcaEgsUnits)
    .set(patch)
    .where(and(eq(zatcaEgsUnits.id, id), eq(zatcaEgsUnits.version, version)))
    .returning()
  return after
}

/* ──────────────────────────────────────────────────────────────── queue */

export function listSubmissions(tx: Tx, status: string | undefined): Promise<SubmissionRow[]> {
  return tx
    .select()
    .from(zatcaSubmissions)
    .where(status ? eq(zatcaSubmissions.status, status) : undefined)
    .orderBy(desc(zatcaSubmissions.createdAt))
    .limit(200)
}

/* ────────────────────────────────────────────────────────── the document */

export async function findSignedDocument(tx: Tx, type: SignedDocumentType, ref: string) {
  const table = type === 'invoice' ? invoices : type === 'credit-note' ? creditNotes : debitNotes
  const [row] = await tx
    .select({
      code: table.code,
      signedXml: table.signedXml,
      clearedXml: table.clearedXml,
      zatcaStatus: table.zatcaStatus,
      zatcaProfile: table.zatcaProfile,
    })
    .from(table)
    .where(sql`(${table.id} = ${ref} or ${table.code} = ${ref})`)
    .limit(1)
  return row
}

/* ─────────────────────────────────────────────────────────────── cancel */

/** SELECT … FOR UPDATE on a live invoice, by id or code. */
export async function lockInvoice(tx: Tx, ref: string): Promise<InvoiceRow | undefined> {
  const [invoice] = await tx
    .select()
    .from(invoices)
    .where(sql`(${invoices.id} = ${ref} or ${invoices.code} = ${ref}) and ${invoices.deletedAt} is null`)
    .limit(1)
    .for('update')
  return invoice
}

/** Cancels the invoice only if it is still at `version`; `undefined` when it moved. */
export async function cancelInvoiceAtVersion(
  tx: Tx,
  id: string,
  version: number,
  userId: string,
): Promise<InvoiceRow | undefined> {
  const [after] = await tx
    .update(invoices)
    .set({ status: 'cancelled', updatedBy: userId })
    .where(and(eq(invoices.id, id), eq(invoices.version, version)))
    .returning()
  return after
}
