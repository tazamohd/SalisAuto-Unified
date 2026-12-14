/** Payments data access: the only file in this module that builds queries.
 *
 *  Every function takes the caller's transaction (`tx`), so row-level security
 *  and row locks are whatever the caller opened with `withTenant`. Nothing here
 *  decides anything; the rules live in `payments.service.ts`. */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { gatewayPayments, gatewayRefunds, invoices, webhookEvents } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'

export type GatewayPaymentRow = typeof gatewayPayments.$inferSelect
export type GatewayPaymentInsert = typeof gatewayPayments.$inferInsert
export type GatewayRefundRow = typeof gatewayRefunds.$inferSelect
export type GatewayRefundInsert = typeof gatewayRefunds.$inferInsert
export type InvoiceRow = typeof invoices.$inferSelect

/* ------------------------------------------------------------- invoices */

/** An invoice by id or code; `forUpdate` locks the row. */
export async function findInvoice(tx: Tx, ref: string, forUpdate = false): Promise<InvoiceRow> {
  const base = tx
    .select()
    .from(invoices)
    .where(and(isNull(invoices.deletedAt), sql`(${invoices.id} = ${ref} or ${invoices.code} = ${ref})`))
    .limit(1)
  const [row] = forUpdate ? await base.for('update') : await base
  if (!row) throw notFound('Invoice')
  return row
}

/* ----------------------------------------------------- gateway payments */

export async function findGatewayPayment(tx: Tx, id: string, forUpdate = false): Promise<GatewayPaymentRow> {
  const base = tx
    .select()
    .from(gatewayPayments)
    .where(and(eq(gatewayPayments.id, id), isNull(gatewayPayments.deletedAt)))
    .limit(1)
  const [row] = forUpdate ? await base.for('update') : await base
  if (!row) throw notFound('Gateway payment')
  return row
}

/** The webhook's lookup: by id only, `undefined` when absent. */
export async function findGatewayPaymentForWebhook(tx: Tx, id: string): Promise<GatewayPaymentRow | undefined> {
  const [row] = await tx.select().from(gatewayPayments).where(eq(gatewayPayments.id, id)).limit(1)
  return row
}

export async function insertGatewayPayment(tx: Tx, values: GatewayPaymentInsert): Promise<GatewayPaymentRow> {
  const [row] = await tx.insert(gatewayPayments).values(values).returning()
  if (!row) throw notFound('Gateway payment')
  return row
}

/** Applies `patch`; `undefined` when no row matched. */
export async function updateGatewayPayment(
  tx: Tx,
  id: string,
  patch: Partial<GatewayPaymentInsert>,
): Promise<GatewayPaymentRow | undefined> {
  const [row] = await tx.update(gatewayPayments).set(patch).where(eq(gatewayPayments.id, id)).returning()
  return row
}

export async function listGatewayPaymentsForInvoice(tx: Tx, invoiceId: string): Promise<GatewayPaymentRow[]> {
  return tx
    .select()
    .from(gatewayPayments)
    .where(and(eq(gatewayPayments.invoiceId, invoiceId), isNull(gatewayPayments.deletedAt)))
    .orderBy(gatewayPayments.createdAt)
}

/* ------------------------------------------------------ gateway refunds */

/** Halalas of a gateway payment already refunded or being refunded. */
export async function sumCommittedRefunds(tx: Tx, gatewayPaymentId: string): Promise<number> {
  const [row] = await tx
    .select({ value: sql<number>`coalesce(sum(${gatewayRefunds.amountHalalas}), 0)::bigint` })
    .from(gatewayRefunds)
    .where(
      and(
        eq(gatewayRefunds.gatewayPaymentId, gatewayPaymentId),
        inArray(gatewayRefunds.status, ['processing', 'refunded']),
        isNull(gatewayRefunds.deletedAt),
      ),
    )
  return Number(row?.value ?? 0)
}

/** Halalas of a credit note being refunded to a card right now. */
export async function sumProcessingRefundsOnNote(tx: Tx, creditNoteId: string): Promise<number> {
  const [row] = await tx
    .select({ value: sql<number>`coalesce(sum(${gatewayRefunds.amountHalalas}), 0)::bigint` })
    .from(gatewayRefunds)
    .where(
      and(
        eq(gatewayRefunds.creditNoteId, creditNoteId),
        eq(gatewayRefunds.status, 'processing'),
        isNull(gatewayRefunds.deletedAt),
      ),
    )
  return Number(row?.value ?? 0)
}

/** The refund already written under this `Idempotency-Key`, locked. */
export async function findRefundByKeyForUpdate(tx: Tx, key: string): Promise<GatewayRefundRow | undefined> {
  const [row] = await tx
    .select()
    .from(gatewayRefunds)
    .where(and(eq(gatewayRefunds.idempotencyKey, key), isNull(gatewayRefunds.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

export async function insertGatewayRefund(tx: Tx, values: GatewayRefundInsert): Promise<GatewayRefundRow | undefined> {
  const [row] = await tx.insert(gatewayRefunds).values(values).returning()
  return row
}

/** Applies `patch`; with `onlyIfStatus`, only while the row still has that
 *  status. `undefined` when no row matched. */
export async function updateGatewayRefund(
  tx: Tx,
  id: string,
  patch: Partial<GatewayRefundInsert>,
  onlyIfStatus?: string,
): Promise<GatewayRefundRow | undefined> {
  const where = onlyIfStatus
    ? and(eq(gatewayRefunds.id, id), eq(gatewayRefunds.status, onlyIfStatus))
    : eq(gatewayRefunds.id, id)
  const [row] = await tx.update(gatewayRefunds).set(patch).where(where).returning()
  return row
}

export async function listRefundsForGatewayPayment(tx: Tx, gatewayPaymentId: string): Promise<GatewayRefundRow[]> {
  return tx
    .select()
    .from(gatewayRefunds)
    .where(and(eq(gatewayRefunds.gatewayPaymentId, gatewayPaymentId), isNull(gatewayRefunds.deletedAt)))
    .orderBy(gatewayRefunds.createdAt)
}

/* ------------------------------------------------------- webhook events */

/** Claims a delivery: `true` the first time this provider event id is seen,
 *  `false` for a redelivery. The insert is the claim (unique index). */
export async function claimWebhookEvent(
  tx: Tx,
  event: { provider: string; eventId: string; eventType: string; id: string },
  outcome: 'processed' | 'ignored' | 'failed',
): Promise<boolean> {
  const inserted = await tx
    .insert(webhookEvents)
    .values({ id: event.id, provider: event.provider, eventId: event.eventId, eventType: event.eventType, outcome })
    .onConflictDoNothing()
    .returning({ id: webhookEvents.id })
  return inserted.length > 0
}
