/** Payments data access: the only file in this module that builds queries.
 *
 *  Every function takes the caller's transaction (`tx`), so row-level security
 *  and row locks are whatever the caller opened with `withTenant`. Nothing here
 *  decides anything; the rules live in `payments.service.ts`. */
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm'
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

/** A webhook that carries no ids of ours: the row by the gateway's. */
export async function findGatewayPaymentByRef(
  tx: Tx,
  orgId: string,
  provider: string,
  refs: string[],
): Promise<GatewayPaymentRow | undefined> {
  if (refs.length === 0) return undefined
  const [row] = await tx
    .select()
    .from(gatewayPayments)
    .where(
      and(
        eq(gatewayPayments.orgId, orgId),
        eq(gatewayPayments.provider, provider),
        inArray(gatewayPayments.providerRef, refs),
      ),
    )
    .limit(1)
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

/** The invoice's open checkout, if it has one (the database allows one). */
export async function findOpenGatewayPayment(
  tx: Tx,
  orgId: string,
  invoiceId: string,
): Promise<GatewayPaymentRow | undefined> {
  const [row] = await tx
    .select()
    .from(gatewayPayments)
    .where(
      and(
        eq(gatewayPayments.orgId, orgId),
        eq(gatewayPayments.invoiceId, invoiceId),
        eq(gatewayPayments.status, 'initiated'),
        isNull(gatewayPayments.deletedAt),
      ),
    )
    .limit(1)
  return row
}

/** A customer's own card payments, newest first; `id` narrows to one. The
 *  caller's `tx` is the customer's, so RLS holds the same line. */
export function listCustomerGatewayPayments(tx: Tx, orgId: string, customerId: string, id?: string) {
  return tx
    .select({ payment: gatewayPayments, invoiceCode: invoices.code })
    .from(gatewayPayments)
    .innerJoin(invoices, and(eq(invoices.id, gatewayPayments.invoiceId), eq(invoices.orgId, gatewayPayments.orgId)))
    .where(
      and(
        eq(gatewayPayments.orgId, orgId),
        eq(invoices.customerId, customerId),
        isNull(gatewayPayments.deletedAt),
        isNull(invoices.deletedAt),
        ...(id ? [eq(gatewayPayments.id, id)] : []),
      ),
    )
    .orderBy(desc(gatewayPayments.createdAt), desc(gatewayPayments.id))
    .limit(20)
}

/** Open checkouts older than `openBefore`, and closed ones opened after
 *  `closedSince` that the gateway could still have been paid on — less those
 *  asked about recently. The wait between two asks grows with the row's age:
 *  a tenth of it, between five minutes and six hours. Another provider's rows
 *  cannot be asked about here and are left to staff. */
function dueForReconciliation(window: { now: Date; openBefore: Date; closedSince: Date; provider: string }) {
  const { openBefore, closedSince } = window
  const at = sql`${window.now.toISOString()}::timestamptz`
  return and(
    isNull(gatewayPayments.deletedAt),
    eq(gatewayPayments.provider, window.provider),
    or(
      and(eq(gatewayPayments.status, 'initiated'), lt(gatewayPayments.createdAt, openBefore)),
      and(
        inArray(gatewayPayments.status, ['cancelled', 'expired', 'failed']),
        isNotNull(gatewayPayments.providerRef),
        gt(gatewayPayments.createdAt, closedSince),
      ),
    ),
    or(
      isNull(gatewayPayments.checkedAt),
      sql`${gatewayPayments.checkedAt} <= ${at} - greatest(interval '5 minutes', least((${at} - ${gatewayPayments.createdAt}) / 10, interval '6 hours'))`,
    ),
  )
}

/** In SQL, not after the limit: another account's rows must not fill a batch. */
const takenOn = (accountRef: string | null) => sql`${gatewayPayments.accountRef} is not distinct from ${accountRef}`

/** One organization's due rows on one account, never-asked first. */
export function listGatewayPaymentsToReconcile(
  tx: Tx,
  orgId: string,
  window: { now: Date; openBefore: Date; closedSince: Date; provider: string; accountRef: string | null; limit: number },
) {
  return tx
    .select()
    .from(gatewayPayments)
    .where(and(eq(gatewayPayments.orgId, orgId), takenOn(window.accountRef), dueForReconciliation(window)))
    .orderBy(sql`${gatewayPayments.checkedAt} asc nulls first`, gatewayPayments.createdAt)
    .limit(window.limit)
}

/** Unanswered refunds sent before `refundsBefore` through this provider and
 *  not asked about recently, backing off as `dueForReconciliation` does. */
function dueRefunds(window: { now: Date; refundsBefore: Date; provider: string }) {
  const at = sql`${window.now.toISOString()}::timestamptz`
  const sent = sql`coalesce(${gatewayRefunds.sentAt}, ${gatewayRefunds.createdAt})`
  return and(
    isNull(gatewayRefunds.deletedAt),
    eq(gatewayRefunds.status, 'processing'),
    sql`${sent} <= ${window.refundsBefore.toISOString()}::timestamptz`,
    or(
      isNull(gatewayRefunds.checkedAt),
      sql`${gatewayRefunds.checkedAt} <= ${at} - greatest(interval '5 minutes', least((${at} - ${sent}) / 10, interval '6 hours'))`,
    ),
    sql`exists (select 1 from ${gatewayPayments} where ${gatewayPayments.id} = ${gatewayRefunds.gatewayPaymentId}
      and ${gatewayPayments.orgId} = ${gatewayRefunds.orgId} and ${gatewayPayments.provider} = ${window.provider})`,
  )
}

/** One organization's due refunds on one account, never-asked first. */
export function listGatewayRefundsToReconcile(
  tx: Tx,
  orgId: string,
  window: { now: Date; refundsBefore: Date; provider: string; accountRef: string | null; limit: number },
) {
  return tx
    .select()
    .from(gatewayRefunds)
    .where(
      and(
        eq(gatewayRefunds.orgId, orgId),
        dueRefunds(window),
        sql`exists (select 1 from ${gatewayPayments} where ${gatewayPayments.id} = ${gatewayRefunds.gatewayPaymentId}
          and ${gatewayPayments.orgId} = ${gatewayRefunds.orgId} and ${takenOn(window.accountRef)})`,
      ),
    )
    .orderBy(sql`${gatewayRefunds.checkedAt} asc nulls first`, gatewayRefunds.createdAt)
    .limit(window.limit)
}

/** Every organization with a due checkout or refund. Run under the platform
 *  discovery principal only. */
export async function orgsWithGatewayPaymentsToReconcile(
  tx: Tx,
  window: { now: Date; openBefore: Date; closedSince: Date; refundsBefore: Date; provider: string },
): Promise<string[]> {
  const payments = await tx
    .selectDistinct({ orgId: gatewayPayments.orgId })
    .from(gatewayPayments)
    .where(dueForReconciliation(window))
  const refunds = await tx.selectDistinct({ orgId: gatewayRefunds.orgId }).from(gatewayRefunds).where(dueRefunds(window))
  return [...new Set([...payments, ...refunds].map((row) => row.orgId))]
}

/** Tokenised charges closed without ever learning the gateway's reference:
 *  the card may have been charged. Newest first. */
export function listUnconfirmedTokenCharges(tx: Tx, orgId: string) {
  return tx
    .select({ payment: gatewayPayments, invoiceCode: invoices.code, customerName: invoices.customerName })
    .from(gatewayPayments)
    .innerJoin(invoices, and(eq(invoices.id, gatewayPayments.invoiceId), eq(invoices.orgId, gatewayPayments.orgId)))
    .where(
      and(
        eq(gatewayPayments.orgId, orgId),
        eq(gatewayPayments.mode, 'token'),
        isNull(gatewayPayments.providerRef),
        inArray(gatewayPayments.status, ['cancelled', 'expired']),
        isNull(gatewayPayments.deletedAt),
      ),
    )
    .orderBy(desc(gatewayPayments.createdAt))
    .limit(100)
}

/** Whether card money for this invoice is held, neither applied nor returned. */
export async function hasUnappliedGatewayPayment(tx: Tx, orgId: string, invoiceId: string): Promise<boolean> {
  const rows = await tx
    .select({ id: gatewayPayments.id })
    .from(gatewayPayments)
    .where(
      and(
        eq(gatewayPayments.orgId, orgId),
        eq(gatewayPayments.invoiceId, invoiceId),
        eq(gatewayPayments.status, 'unapplied'),
        isNull(gatewayPayments.deletedAt),
      ),
    )
    .limit(1)
  return rows.length > 0
}

/** Card money held unapplied, oldest first, with whose invoice it is. */
export function listUnappliedGatewayPayments(tx: Tx, orgId: string) {
  return tx
    .select({ payment: gatewayPayments, invoiceCode: invoices.code, customerName: invoices.customerName })
    .from(gatewayPayments)
    .innerJoin(invoices, and(eq(invoices.id, gatewayPayments.invoiceId), eq(invoices.orgId, gatewayPayments.orgId)))
    .where(and(eq(gatewayPayments.orgId, orgId), eq(gatewayPayments.status, 'unapplied'), isNull(gatewayPayments.deletedAt)))
    .orderBy(gatewayPayments.createdAt)
}

/** Refunds still to be settled: unanswered by the gateway, or made and not
 *  yet in the books (a credit note's refund with no `credit_note_refunds`). */
export function listUnsettledGatewayRefunds(tx: Tx, orgId: string) {
  return tx
    .select()
    .from(gatewayRefunds)
    .where(
      and(
        eq(gatewayRefunds.orgId, orgId),
        isNull(gatewayRefunds.deletedAt),
        or(
          eq(gatewayRefunds.status, 'processing'),
          and(eq(gatewayRefunds.status, 'refunded'), isNotNull(gatewayRefunds.creditNoteId), isNull(gatewayRefunds.creditNoteRefundId)),
        ),
      ),
    )
    .orderBy(gatewayRefunds.createdAt)
}

export async function findGatewayRefund(tx: Tx, id: string, forUpdate = false): Promise<GatewayRefundRow> {
  const base = tx
    .select()
    .from(gatewayRefunds)
    .where(and(eq(gatewayRefunds.id, id), isNull(gatewayRefunds.deletedAt)))
    .limit(1)
  const [row] = forUpdate ? await base.for('update') : await base
  if (!row) throw notFound('Gateway refund')
  return row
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

/** Halalas of a credit note promised to a card and not in the books yet:
 *  being refunded, or refunded with the booking still owed. */
export async function sumUnbookedRefundsOnNote(tx: Tx, creditNoteId: string, exceptRefundId?: string): Promise<number> {
  const [row] = await tx
    .select({ value: sql<number>`coalesce(sum(${gatewayRefunds.amountHalalas}), 0)::bigint` })
    .from(gatewayRefunds)
    .where(
      and(
        eq(gatewayRefunds.creditNoteId, creditNoteId),
        or(
          eq(gatewayRefunds.status, 'processing'),
          and(eq(gatewayRefunds.status, 'refunded'), isNull(gatewayRefunds.creditNoteRefundId)),
        ),
        exceptRefundId ? ne(gatewayRefunds.id, exceptRefundId) : undefined,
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
