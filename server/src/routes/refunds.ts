/** Refunds — money given back against a recorded payment (BLK-013 wave 2,
 *  pack AG, Refund-Management, `drizzle/0036`).
 *
 *   - GET  /refunds                    every refund, with totals     payments:v
 *   - GET  /refunds/payments           payments and what is left to
 *                                      refund on each                payments:v
 *   - POST /refunds                    request one                   payments:c
 *   - POST /refunds/:id/transition     move along REFUND_TRANSITIONS
 *
 *  **The remainder is enforced here, under a lock.** A payment's refundable
 *  remainder is its amount less every refund against it that is not rejected
 *  (requested and approved ones hold their share until decided). The request
 *  locks the payment row first (`SELECT … FOR UPDATE`), so two requests for
 *  the same payment serialise: the second re-reads a remainder that already
 *  includes the first, and cannot over-refund.
 *
 *  **The lifecycle** is `REFUND_TRANSITIONS` in `@salis/contract`:
 *   - approve  requested → approved   payments:a + the role's SAR ceiling
 *                                     against the amount + the requester may
 *                                     not approve (SoD; also a DB CHECK)
 *   - reject   requested|approved → rejected   payments:a, with a reason
 *   - pay      approved → paid        payments:e — posts the reversing
 *                                     journal entry and links it
 *  A transition not in the table is 422. Every `*_at`/`*_by` is stamped here.
 *
 *  **The posting.** Issuing the invoice credited revenue (net of discount) and
 *  VAT; collecting it moved receivables into cash. Paying a refund gives cash
 *  back and reverses the sale it was part of, in the invoice's own proportion:
 *  Dr revenue (net share) + Dr VAT payable (tax share) / Cr cash. The tax
 *  share is `floor(amount × tax ÷ total)` — one integer division — and the net
 *  share is the rest, so the entry balances by construction and goes through
 *  `postJournalEntry`, the one place the balance rule runs. The invoice's
 *  `paid_halalas` is left as it was: the customer did pay it; the refund is a
 *  separate, linked movement, not a reopened receivable. (A ZATCA credit note
 *  is not issued here — this system does not yet produce one.)
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import { canRefundTransition, refundCreate, refundTransition, type RefundStatus } from '@salis/contract'
import { ACCOUNT, postJournalEntry } from '../accounting/posting'
import { writeAudit } from '../audit/audit'
import { randomCode } from '../compliance-writers'
import type { Database } from '../db/client'
import { customers, invoices, payments, refunds } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requireApproval, requireDifferentApprover, requirePermission } from '../security/permissions'

export interface RefundDeps {
  db: Database
}

const MODULE = 'payments'
const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/
/** The statuses that hold a share of a payment's remainder. */
const LIVE = sql`status in ('requested','approved','paid')`

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid refund.', issue?.path.join('.') || undefined)
  }
  return parsed.data
}

interface RefundRow {
  id: string
  code: string
  invoice_id: string
  invoice_code: string | null
  payment_id: string
  paid_on: string | null
  payment_amount_halalas: string | number | null
  customer_id: string | null
  customer_name: string | null
  amount_halalas: string | number
  method: string
  reason: string
  status: string
  requested_by: string
  requested_at: Date | string
  approved_by: string | null
  approved_at: Date | string | null
  rejected_by: string | null
  rejected_at: Date | string | null
  rejection_reason: string | null
  paid_by: string | null
  paid_at: Date | string | null
  journal_entry_id: string | null
  journal_code: string | null
  version: number
}

export function presentRefund(row: RefundRow) {
  return {
    id: row.id,
    code: row.code,
    invoiceId: row.invoice_id,
    invoiceCode: row.invoice_code,
    paymentId: row.payment_id,
    paidOn: row.paid_on,
    paymentAmountHalalas: row.payment_amount_halalas == null ? null : num(row.payment_amount_halalas),
    customerId: row.customer_id,
    customerName: row.customer_name,
    amountHalalas: num(row.amount_halalas),
    method: row.method,
    reason: row.reason,
    status: row.status,
    requestedBy: row.requested_by,
    requestedAt: iso(row.requested_at),
    approvedBy: row.approved_by,
    approvedAt: iso(row.approved_at),
    rejectedBy: row.rejected_by,
    rejectedAt: iso(row.rejected_at),
    rejectionReason: row.rejection_reason,
    paidBy: row.paid_by,
    paidAt: iso(row.paid_at),
    journalEntryId: row.journal_entry_id,
    journalCode: row.journal_code,
    version: row.version,
  }
}

export const REFUND_SELECT = (where: ReturnType<typeof sql>) => sql`
  select r.id, r.code, r.invoice_id, i.code as invoice_code, r.payment_id, to_char(p.paid_on, 'YYYY-MM-DD') as paid_on,
         p.amount_halalas as payment_amount_halalas, r.customer_id, coalesce(c.name, i.customer_name) as customer_name,
         r.amount_halalas, r.method, r.reason, r.status, r.requested_by, r.requested_at, r.approved_by, r.approved_at,
         r.rejected_by, r.rejected_at, r.rejection_reason, r.paid_by, r.paid_at, r.journal_entry_id,
         j.code as journal_code, r.version
    from ${refunds} r
    left join ${invoices} i on i.id = r.invoice_id
    left join ${payments} p on p.id = r.payment_id
    left join ${customers} c on c.id = r.customer_id
    left join journal_entries j on j.id = r.journal_entry_id
   where r.deleted_at is null ${where}`

async function loadRefund(tx: Tx, id: string) {
  if (!ULID.test(id)) throw notFound('Refund')
  const [row] = await tx
    .select()
    .from(refunds)
    .where(and(eq(refunds.id, id), isNull(refunds.deletedAt)))
    .limit(1)
    .for('update')
  if (!row) throw notFound('Refund')
  return row
}

async function presentOne(tx: Tx, id: string) {
  const [row] = await rows<RefundRow>(tx, sql`${REFUND_SELECT(sql`and r.id = ${id}`)}`)
  if (!row) throw notFound('Refund')
  return presentRefund(row)
}

export function registerRefundRoutes(app: FastifyInstance, deps: RefundDeps): void {
  app.get<{ Querystring: { status?: string } }>('/refunds', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const status = ['requested', 'approved', 'paid', 'rejected'].includes(request.query.status ?? '')
      ? (request.query.status as RefundStatus)
      : null
    return withTenant(deps.db, principal, async (tx) => {
      const found = await rows<RefundRow>(
        tx,
        sql`${REFUND_SELECT(status ? sql`and r.status = ${status}` : sql``)} order by r.requested_at desc, r.id desc limit 501`,
      )
      const byStatus = await rows<{ status: string; n: number; amount: string | number }>(
        tx,
        sql`select status, count(*)::int as n, coalesce(sum(amount_halalas), 0)::bigint as amount
              from ${refunds} where deleted_at is null group by status`,
      )
      return {
        rows: found.slice(0, 500).map(presentRefund),
        truncated: found.length > 500,
        totals: ['requested', 'approved', 'paid', 'rejected'].map((s) => {
          const hit = byStatus.find((b) => b.status === s)
          return { status: s, count: num(hit?.n), amountHalalas: num(hit?.amount) }
        }),
      }
    })
  })

  /* The payments a refund can be requested against, newest first, each with
   * what has been refunded on it and what remains — computed here, from the
   * same `LIVE` statuses the request path locks and re-checks. */
  app.get<{ Querystring: { search?: string } }>('/refunds/payments', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const search = typeof request.query.search === 'string' ? request.query.search.trim().slice(0, 100) : ''
    return withTenant(deps.db, principal, async (tx) => {
      const found = await rows<{
        id: string
        invoice_id: string
        invoice_code: string
        customer_name: string
        paid_on: string
        method: string
        amount_halalas: string | number
        refunded: string | number
      }>(
        tx,
        sql`select p.id, p.invoice_id, i.code as invoice_code, i.customer_name, to_char(p.paid_on, 'YYYY-MM-DD') as paid_on,
                   p.method, p.amount_halalas,
                   coalesce((select sum(r.amount_halalas) from ${refunds} r
                              where r.payment_id = p.id and r.deleted_at is null and r.${LIVE}), 0)::bigint as refunded
              from ${payments} p
              join ${invoices} i on i.id = p.invoice_id and i.deleted_at is null
             where p.deleted_at is null
               ${search ? sql`and (i.code ilike ${`%${search}%`} or i.customer_name ilike ${`%${search}%`})` : sql``}
             order by p.paid_on desc, p.id desc
             limit 50`,
      )
      return {
        rows: found.map((p) => ({
          paymentId: p.id,
          invoiceId: p.invoice_id,
          invoiceCode: p.invoice_code,
          customerName: p.customer_name,
          paidOn: p.paid_on,
          method: p.method,
          amountHalalas: num(p.amount_halalas),
          refundedHalalas: num(p.refunded),
          remainingHalalas: num(p.amount_halalas) - num(p.refunded),
        })),
      }
    })
  })

  app.post('/refunds', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const body = parse(refundCreate, request.body)
    const created = await withTenant(deps.db, principal, async (tx) => {
      /* The lock that makes the remainder check safe under concurrency. */
      const [payment] = await tx
        .select({ id: payments.id, invoiceId: payments.invoiceId, amountHalalas: payments.amountHalalas })
        .from(payments)
        .where(and(eq(payments.id, body.paymentId), isNull(payments.deletedAt)))
        .limit(1)
        .for('update')
      if (!payment || !payment.invoiceId) throw notFound('Payment')
      const [invoice] = await tx
        .select({ id: invoices.id, customerId: invoices.customerId, branchId: invoices.branchId })
        .from(invoices)
        .where(and(eq(invoices.id, payment.invoiceId), isNull(invoices.deletedAt)))
        .limit(1)
      if (!invoice) throw notFound('Invoice')

      const [held] = await rows<{ refunded: string | number }>(
        tx,
        sql`select coalesce(sum(amount_halalas), 0)::bigint as refunded from ${refunds}
             where payment_id = ${payment.id} and deleted_at is null and ${LIVE}`,
      )
      const remaining = payment.amountHalalas - num(held?.refunded)
      if (body.amountHalalas > remaining) {
        throw ruleViolated(
          `Only ${remaining} halalas of this payment remain refundable; ${body.amountHalalas} cannot be refunded.`,
          'amountHalalas',
        )
      }

      const id = ulid()
      await tx.insert(refunds).values({
        id,
        orgId: principal.orgId,
        branchId: invoice.branchId,
        code: randomCode('RFD'),
        invoiceId: invoice.id,
        paymentId: payment.id,
        customerId: invoice.customerId ?? null,
        amountHalalas: body.amountHalalas,
        method: body.method,
        reason: body.reason,
        status: 'requested',
        requestedBy: principal.userId,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'refund',
        entityId: id,
        after: { paymentId: payment.id, invoiceId: invoice.id, amountHalalas: body.amountHalalas, method: body.method },
        reason: body.reason,
        ...metaOf(request),
      })
      return presentOne(tx, id)
    })
    reply.code(201)
    return created
  })

  app.post('/refunds/:id/transition', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const body = parse(refundTransition, request.body)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadRefund(tx, id)
      const from = before.status as RefundStatus
      if (!canRefundTransition(from, body.to)) {
        throw ruleViolated(`A ${from} refund cannot move to ${body.to}.`, 'to')
      }
      const set = await transitionColumns(tx, principal, before, body.to, body.reason)
      const [after] = await tx
        .update(refunds)
        .set({ ...set, status: body.to, updatedBy: principal.userId })
        .where(and(eq(refunds.id, before.id), eq(refunds.status, before.status)))
        .returning({ id: refunds.id })
      if (!after) throw conflict('This refund changed since you loaded it.')
      await writeAudit(tx, {
        actor: principal,
        action: body.to === 'approved' ? 'approve' : body.to === 'rejected' ? 'reject' : body.to === 'paid' ? 'pay' : 'transition',
        entity: 'refund',
        entityId: before.id,
        before: { status: before.status },
        after: { status: body.to, journalEntryId: set.journalEntryId ?? null },
        reason: body.reason ?? null,
        ...metaOf(request),
      })
      return presentOne(tx, before.id)
    })
  })
}

/** The permission check and the derived columns for one step. Throws before
 *  anything is written when the caller may not take it. */
async function transitionColumns(
  tx: Tx,
  principal: Principal,
  before: typeof refunds.$inferSelect,
  to: RefundStatus,
  reason: string | undefined,
): Promise<Partial<typeof refunds.$inferInsert>> {
  const now = sql`now()` as unknown as Date
  switch (to) {
    case 'approved':
      requirePermission(principal, MODULE, 'a')
      /* Ceiling first (against the refund amount), then segregation of
       * duties — the order the estimate, claim and budget approvals use. */
      requireApproval(principal, before.amountHalalas, MODULE)
      requireDifferentApprover(principal, before.requestedBy)
      return { approvedBy: principal.userId, approvedAt: now }
    case 'rejected':
      requirePermission(principal, MODULE, 'a')
      if (!reason) throw badRequest('Rejecting a refund must say why.', 'reason')
      return { rejectedBy: principal.userId, rejectedAt: now, rejectionReason: reason }
    case 'paid': {
      requirePermission(principal, MODULE, 'e')
      const [invoice] = await tx
        .select({ id: invoices.id, code: invoices.code, totalHalalas: invoices.totalHalalas, taxHalalas: invoices.taxHalalas })
        .from(invoices)
        .where(eq(invoices.id, before.invoiceId))
        .limit(1)
      if (!invoice) throw notFound('Invoice')
      const amount = before.amountHalalas
      /* The invoice's own VAT proportion, one integer division. BigInt so a
       * large amount × tax cannot lose precision past 2^53. */
      const taxShare =
        invoice.totalHalalas > 0
          ? Number((BigInt(amount) * BigInt(invoice.taxHalalas)) / BigInt(invoice.totalHalalas))
          : 0
      const netShare = amount - taxShare
      const journalEntryId = await postJournalEntry(tx, principal, {
        entryDate: new Date().toISOString().slice(0, 10),
        ref: before.code,
        narration: `Refund ${before.code} against ${invoice.code}`,
        source: 'refund',
        sourceId: before.id,
        lines: [
          { accountCode: ACCOUNT.revenue, debitHalalas: netShare },
          { accountCode: ACCOUNT.vatPayable, debitHalalas: taxShare },
          { accountCode: ACCOUNT.cash, creditHalalas: amount },
        ],
      })
      return { paidBy: principal.userId, paidAt: now, journalEntryId }
    }
    default:
      throw ruleViolated(`A refund cannot be moved to ${to}.`, 'to')
  }
}
