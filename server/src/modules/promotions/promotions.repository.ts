/** Promotions: every query behind the discount-code catalogue, its
 *  redemptions, and applying or releasing a code on an estimate or invoice.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read also names
 *  the organization, as the route always did. An estimate and an invoice
 *  keep their headers and lines in different tables; `DocumentKind` picks
 *  which, so the service never has to.
 */
import { and, asc, count, desc, eq, isNull } from 'drizzle-orm'
import {
  customers,
  discountCodeRedemptions,
  discountCodes,
  estimateLines,
  estimates,
  invoiceLines,
  invoices,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type CodeRow = typeof discountCodes.$inferSelect
export type DocumentKind = 'estimate' | 'invoice'

const headerOf = (kind: DocumentKind) => (kind === 'estimate' ? estimates : invoices)

/* ──────────────────────────────────────────────────────────── catalogue */

export function listCodes(tx: Tx, orgId: string, limit: number) {
  return tx
    .select()
    .from(discountCodes)
    .where(and(eq(discountCodes.orgId, orgId), isNull(discountCodes.deletedAt)))
    .orderBy(asc(discountCodes.status), asc(discountCodes.code))
    .limit(limit)
}

export async function insertCode(tx: Tx, values: typeof discountCodes.$inferInsert): Promise<CodeRow | undefined> {
  const [row] = await tx.insert(discountCodes).values(values).returning()
  return row
}

export async function updateCode(
  tx: Tx,
  id: string,
  values: Partial<typeof discountCodes.$inferInsert>,
): Promise<CodeRow | undefined> {
  const [row] = await tx.update(discountCodes).set(values).where(eq(discountCodes.id, id)).returning()
  return row
}

export async function findCodeById(tx: Tx, orgId: string, id: string): Promise<CodeRow | undefined> {
  const [row] = await tx
    .select()
    .from(discountCodes)
    .where(and(eq(discountCodes.orgId, orgId), eq(discountCodes.id, id), isNull(discountCodes.deletedAt)))
  return row
}

/** A code by its typed characters. With `forUpdate` this is the serialisation
 *  point for every concurrent apply of the code; the guard trigger takes the
 *  same lock. */
export async function findCodeByText(
  tx: Tx,
  orgId: string,
  code: string,
  { forUpdate }: { forUpdate: boolean },
): Promise<CodeRow | undefined> {
  const query = tx
    .select()
    .from(discountCodes)
    .where(and(eq(discountCodes.orgId, orgId), eq(discountCodes.code, code), isNull(discountCodes.deletedAt)))
  const [row] = forUpdate ? await query.for('update') : await query
  return row
}

/** Live (unreleased) redemptions of a code by one customer. */
export async function countCustomerUses(tx: Tx, orgId: string, codeId: string, customerId: string): Promise<number> {
  const [row] = await tx
    .select({ uses: count() })
    .from(discountCodeRedemptions)
    .where(
      and(
        eq(discountCodeRedemptions.orgId, orgId),
        eq(discountCodeRedemptions.discountCodeId, codeId),
        eq(discountCodeRedemptions.customerId, customerId),
        isNull(discountCodeRedemptions.releasedAt),
      ),
    )
  return Number(row?.uses ?? 0)
}

export function listRedemptions(tx: Tx, orgId: string, codeId: string, limit: number) {
  return tx
    .select({
      id: discountCodeRedemptions.id,
      discountCodeId: discountCodeRedemptions.discountCodeId,
      code: discountCodes.code,
      customerId: discountCodeRedemptions.customerId,
      customerName: customers.name,
      estimateId: discountCodeRedemptions.estimateId,
      estimateCode: estimates.code,
      invoiceId: discountCodeRedemptions.invoiceId,
      invoiceCode: invoices.code,
      discountHalalas: discountCodeRedemptions.discountHalalas,
      redeemedAt: discountCodeRedemptions.redeemedAt,
      releasedAt: discountCodeRedemptions.releasedAt,
      createdAt: discountCodeRedemptions.createdAt,
    })
    .from(discountCodeRedemptions)
    .leftJoin(discountCodes, eq(discountCodes.id, discountCodeRedemptions.discountCodeId))
    .leftJoin(customers, eq(customers.id, discountCodeRedemptions.customerId))
    .leftJoin(estimates, eq(estimates.id, discountCodeRedemptions.estimateId))
    .leftJoin(invoices, eq(invoices.id, discountCodeRedemptions.invoiceId))
    .where(and(eq(discountCodeRedemptions.orgId, orgId), eq(discountCodeRedemptions.discountCodeId, codeId)))
    .orderBy(desc(discountCodeRedemptions.redeemedAt), asc(discountCodeRedemptions.id))
    .limit(limit)
}

export async function insertRedemption(tx: Tx, values: typeof discountCodeRedemptions.$inferInsert): Promise<void> {
  await tx.insert(discountCodeRedemptions).values(values)
}

/** The live redemption a document holds of a code, locked for release. */
export async function lockLiveRedemption(
  tx: Tx,
  orgId: string,
  kind: DocumentKind,
  documentId: string,
  codeId: string,
): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: discountCodeRedemptions.id })
    .from(discountCodeRedemptions)
    .where(
      and(
        eq(discountCodeRedemptions.orgId, orgId),
        eq(discountCodeRedemptions.discountCodeId, codeId),
        isNull(discountCodeRedemptions.releasedAt),
        kind === 'estimate'
          ? eq(discountCodeRedemptions.estimateId, documentId)
          : eq(discountCodeRedemptions.invoiceId, documentId),
      ),
    )
    .for('update')
  return row
}

/** Stamped, not deleted: the history of who used a code stays. */
export async function markRedemptionReleased(tx: Tx, id: string, at: Date, userId: string): Promise<void> {
  await tx
    .update(discountCodeRedemptions)
    .set({ releasedAt: at, releasedBy: userId, updatedBy: userId })
    .where(eq(discountCodeRedemptions.id, id))
}

/* ─────────────────────────────────────────────────────────── documents */

export interface DocumentForDiscount {
  id: string
  code: string
  customerId: string | null
  discountCodeId: string | null
  status: string
}

/** The document a code is applied to or released from, locked for update. */
export async function lockDocument(
  tx: Tx,
  orgId: string,
  kind: DocumentKind,
  id: string,
): Promise<DocumentForDiscount | undefined> {
  const table = headerOf(kind)
  const [row] = await tx
    .select({
      id: table.id,
      code: table.code,
      customerId: table.customerId,
      discountCodeId: table.discountCodeId,
      status: table.status,
    })
    .from(table)
    .where(and(eq(table.orgId, orgId), eq(table.id, id)))
    .for('update')
  return row
}

/** Whether the customer has signed this estimate. Read after `lockDocument`,
 *  which a signature waits for. */
export async function estimateIsSigned(tx: Tx, orgId: string, id: string): Promise<boolean> {
  const [row] = await tx
    .select({ customerSignedAt: estimates.customerSignedAt })
    .from(estimates)
    .where(and(eq(estimates.orgId, orgId), eq(estimates.id, id)))
  return row?.customerSignedAt != null
}

/** The stored lines of one document — the truth its header caches. */
export function documentLines(tx: Tx, kind: DocumentKind, id: string): Promise<{ qty: number; unitPriceHalalas: number }[]> {
  if (kind === 'estimate') {
    return tx
      .select({ qty: estimateLines.qty, unitPriceHalalas: estimateLines.unitPriceHalalas })
      .from(estimateLines)
      .where(and(eq(estimateLines.estimateId, id), isNull(estimateLines.deletedAt)))
  }
  return tx
    .select({ qty: invoiceLines.qty, unitPriceHalalas: invoiceLines.unitPriceHalalas })
    .from(invoiceLines)
    .where(eq(invoiceLines.invoiceId, id))
}

export interface DocumentTotals {
  subtotalHalalas: number
  discountHalalas: number
  taxHalalas: number
  totalHalalas: number
}

export async function setDocumentDiscount(
  tx: Tx,
  kind: DocumentKind,
  id: string,
  values: DocumentTotals & { discountCodeId: string | null; updatedBy: string },
): Promise<void> {
  const table = headerOf(kind)
  await tx.update(table).set(values).where(eq(table.id, id))
}

export async function documentTotals(tx: Tx, kind: DocumentKind, id: string): Promise<DocumentTotals | undefined> {
  const table = headerOf(kind)
  const [row] = await tx
    .select({
      subtotalHalalas: table.subtotalHalalas,
      discountHalalas: table.discountHalalas,
      taxHalalas: table.taxHalalas,
      totalHalalas: table.totalHalalas,
    })
    .from(table)
    .where(eq(table.id, id))
  return row
}
