/** Invoices, payments and statements - SUPFinance.
 *
 *    GET  /partner/supplier/finance                          receivables, invoices, payments
 *    GET  /partner/supplier/finance/statement/:workshopId    one workshop's statement
 *    POST /partner/supplier/finance/invoices                 raise an invoice for a delivered order
 *    POST /partner/supplier/finance/invoices/:id/issue
 *    POST /partner/supplier/finance/invoices/:id/void
 *    POST /partner/supplier/finance/invoices/:id/payments    record money received
 *    POST /partner/supplier/finance/invoices/:id/zatca       submit to the tax authority (refused)
 *
 *  The invoice is the supplier's document about a workshop's purchase order.
 *  Its amounts are COPIED from the order by the server (never sent), and it can
 *  be raised only once the order is delivered. It posts to nobody's ledger: the
 *  workshop's payables are its own `supplier_bills`, and a payment is recorded
 *  here by the supplier as money it actually received, by hand, the way the
 *  workshop's desk records a payment (`POST /invoices/:id/payments`).
 *
 *  Nothing here talks to a payment rail or to the tax authority. Sending an
 *  invoice to the authority goes through `SupplierEInvoiceSubmitter` and
 *  answers 503 with the message in both languages; the invoice's
 *  `zatcaStatus` stays `not_submitted`.
 *
 *  Grants (`PARTNER_ROLE_GRANTS`): writing needs `e`, voiding `d`, the
 *  tax-authority action `a`, a statement `x`. `sup_finance` holds `vx` today, so
 *  it can read the money and export a statement but not change it; that is the
 *  foundation's grant table, not something this file widens.
 */
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  supplierInvoiceCreate,
  supplierInvoiceVoid,
  supplierPaymentCreate,
  type SupplierFinanceView,
  type SupplierInvoiceView,
  type SupplierPaymentView,
  type SupplierReceivableView,
  type SupplierStatementView,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import {
  partnerWorkshopLinks,
  purchaseOrders,
  supplierFulfilments,
  supplierInvoicePayments,
  supplierInvoices,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { supplierEInvoiceSubmitter } from '../../gov/ports/supplier-einvoice'
import { GovAccessNotConfigured } from '../../gov/ports/document-verifier'
import { conflict, externalDependencyUnavailable, forbidden, notFound, ruleViolated } from '../../http/errors'
import { metaOf } from '../../http/context'
import type { PartnerContext } from '../context'
import { dateOnly, forbidFieldRole, idOf, mayExport, parse, supplierRoute } from './common'
import { workshopNames } from './lookups'

const OWING = ['issued', 'partially_paid']
const LIST_LIMIT = 300

const todayIso = () => new Date().toISOString().slice(0, 10)
const addDays = (isoDay: string, days: number) => {
  const d = new Date(`${isoDay}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function invoiceView(row: typeof supplierInvoices.$inferSelect, names: Map<string, string>): SupplierInvoiceView {
  const owing = OWING.includes(row.status)
  const outstanding = owing ? row.totalHalalas - row.paidHalalas : 0
  return {
    id: row.id,
    number: row.number,
    workshopId: row.orgId,
    workshopName: names.get(row.orgId) ?? '',
    purchaseOrderId: row.purchaseOrderId,
    purchaseOrderCode: row.purchaseOrderCode,
    status: row.status as SupplierInvoiceView['status'],
    issueDate: row.issueDate,
    dueDate: row.dueDate,
    subtotalHalalas: row.subtotalHalalas,
    taxHalalas: row.taxHalalas,
    totalHalalas: row.totalHalalas,
    paidHalalas: row.paidHalalas,
    outstandingHalalas: outstanding,
    overdue: owing && outstanding > 0 && row.dueDate !== null && row.dueDate < todayIso(),
    zatcaStatus: row.zatcaStatus as SupplierInvoiceView['zatcaStatus'],
  }
}

async function invoiceOr404(tx: Tx, ctx: PartnerContext, id: string) {
  const [row] = await tx
    .select()
    .from(supplierInvoices)
    .where(and(eq(supplierInvoices.id, id), eq(supplierInvoices.supplierPartnerId, ctx.partnerOrgId), isNull(supplierInvoices.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Invoice')
  return row
}

async function viewOf(tx: Tx, row: typeof supplierInvoices.$inferSelect): Promise<SupplierInvoiceView> {
  return invoiceView(row, await workshopNames(tx, [row.orgId]))
}

async function nextNumber(tx: Tx, ctx: PartnerContext): Promise<string> {
  const year = new Date().getUTCFullYear()
  const prefix = `INV-${year}-`
  const [last] = await tx
    .select({ number: supplierInvoices.number })
    .from(supplierInvoices)
    .where(and(eq(supplierInvoices.supplierPartnerId, ctx.partnerOrgId), sql`${supplierInvoices.number} like ${`${prefix}%`}`))
    .orderBy(desc(supplierInvoices.number))
    .limit(1)
  const seq = last ? Number(last.number.slice(prefix.length)) + 1 : 1
  return `${prefix}${String(Number.isFinite(seq) ? seq : 1).padStart(5, '0')}`
}

export function registerSupplierFinanceRoutes(app: FastifyInstance, deps: { db: Database }): void {
  const { db } = deps

  app.get('/partner/supplier/finance', async (request) => {
    return supplierRoute(db, request, 'v', async (tx, ctx) => {
      forbidFieldRole(ctx)
      const invoices = await tx
        .select()
        .from(supplierInvoices)
        .where(and(eq(supplierInvoices.supplierPartnerId, ctx.partnerOrgId), isNull(supplierInvoices.deletedAt)))
        .orderBy(desc(supplierInvoices.createdAt))
        .limit(LIST_LIMIT)
      const payments = await tx
        .select({ payment: supplierInvoicePayments, number: supplierInvoices.number })
        .from(supplierInvoicePayments)
        .innerJoin(supplierInvoices, eq(supplierInvoices.id, supplierInvoicePayments.invoiceId))
        .where(and(eq(supplierInvoicePayments.supplierPartnerId, ctx.partnerOrgId), isNull(supplierInvoicePayments.deletedAt)))
        .orderBy(desc(supplierInvoicePayments.receivedOn), desc(supplierInvoicePayments.createdAt))
        .limit(100)
      const names = await workshopNames(tx, [...invoices.map((i) => i.orgId), ...payments.map((p) => p.payment.orgId)])
      const views = invoices.map((i) => invoiceView(i, names))

      const byWorkshop = new Map<string, SupplierReceivableView>()
      for (const v of views.filter((x) => x.outstandingHalalas > 0)) {
        const r = byWorkshop.get(v.workshopId) ?? {
          workshopId: v.workshopId,
          workshopName: v.workshopName,
          invoiceCount: 0,
          outstandingHalalas: 0,
          overdueHalalas: 0,
          oldestDueDate: null,
        }
        r.invoiceCount += 1
        r.outstandingHalalas += v.outstandingHalalas
        if (v.overdue) r.overdueHalalas += v.outstandingHalalas
        if (v.dueDate && (r.oldestDueDate === null || v.dueDate < r.oldestDueDate)) r.oldestDueDate = v.dueDate
        byWorkshop.set(v.workshopId, r)
      }

      const monthStart = `${todayIso().slice(0, 7)}-01`
      const paymentViews: SupplierPaymentView[] = payments.map(({ payment: p, number }) => ({
        id: p.id,
        invoiceId: p.invoiceId,
        invoiceNumber: number,
        workshopId: p.orgId,
        workshopName: names.get(p.orgId) ?? '',
        amountHalalas: p.amountHalalas,
        receivedOn: p.receivedOn,
        method: p.method as SupplierPaymentView['method'],
        reference: p.reference,
      }))
      const result: SupplierFinanceView = {
        receivables: [...byWorkshop.values()].sort((a, b) => b.outstandingHalalas - a.outstandingHalalas),
        invoices: views,
        payments: paymentViews,
        receivedThisMonthHalalas: paymentViews.filter((p) => p.receivedOn >= monthStart).reduce((s, p) => s + p.amountHalalas, 0),
      }
      return result
    })
  })

  app.get('/partner/supplier/finance/statement/:workshopId', async (request) => {
    const workshopId = idOf(request.params, 'Workshop', 'workshopId')
    return supplierRoute(db, request, 'x', async (tx, ctx) => {
      forbidFieldRole(ctx)
      if (!mayExport(ctx)) throw forbidden('Your role may not export statements.')
      const invoices = await tx
        .select()
        .from(supplierInvoices)
        .where(
          and(
            eq(supplierInvoices.supplierPartnerId, ctx.partnerOrgId),
            eq(supplierInvoices.orgId, workshopId),
            inArray(supplierInvoices.status, ['issued', 'partially_paid', 'paid']),
            isNull(supplierInvoices.deletedAt),
          ),
        )
        .orderBy(asc(supplierInvoices.issueDate), asc(supplierInvoices.number))
      const [activeLink] = await tx
        .select({ id: partnerWorkshopLinks.id })
        .from(partnerWorkshopLinks)
        .where(and(eq(partnerWorkshopLinks.orgId, workshopId), eq(partnerWorkshopLinks.partnerOrgId, ctx.partnerOrgId), eq(partnerWorkshopLinks.status, 'active'), isNull(partnerWorkshopLinks.deletedAt)))
        .limit(1)
      if (!activeLink && invoices.length === 0) throw notFound('Workshop')
      const payments = invoices.length
        ? await tx
            .select({ payment: supplierInvoicePayments, number: supplierInvoices.number })
            .from(supplierInvoicePayments)
            .innerJoin(supplierInvoices, eq(supplierInvoices.id, supplierInvoicePayments.invoiceId))
            .where(and(inArray(supplierInvoicePayments.invoiceId, invoices.map((i) => i.id)), isNull(supplierInvoicePayments.deletedAt)))
        : []
      const raw = [
        ...invoices.map((i) => ({ date: i.issueDate ?? dateOnly(i.createdAt), kind: 'invoice' as const, reference: i.number, debit: i.totalHalalas, credit: 0, at: i.createdAt.getTime() })),
        ...payments.map(({ payment: p, number }) => ({ date: p.receivedOn, kind: 'payment' as const, reference: p.reference ? `${number} · ${p.reference}` : number, debit: 0, credit: p.amountHalalas, at: p.createdAt.getTime() })),
      ].sort((a, b) => (a.date === b.date ? a.at - b.at : a.date < b.date ? -1 : 1))
      let balance = 0
      const entries = raw.map((e) => {
        balance += e.debit - e.credit
        return { date: e.date, kind: e.kind, reference: e.reference, debitHalalas: e.debit, creditHalalas: e.credit, balanceHalalas: balance }
      })
      const names = await workshopNames(tx, [workshopId])
      const result: SupplierStatementView = { workshopId, workshopName: names.get(workshopId) ?? '', entries, closingBalanceHalalas: balance }
      return result
    })
  })

  app.post('/partner/supplier/finance/invoices', async (request, reply) => {
    const input = parse(supplierInvoiceCreate, request.body)
    const created = await supplierRoute(db, request, 'e', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      // RLS: an order that is not this supplier's, or a workshop that is not
      // actively linked, is not here.
      const [order] = await tx
        .select()
        .from(purchaseOrders)
        .where(and(eq(purchaseOrders.id, input.purchaseOrderId), isNull(purchaseOrders.deletedAt)))
        .limit(1)
      if (!order) throw notFound('Order')
      const [fulfilment] = await tx
        .select({ status: supplierFulfilments.status })
        .from(supplierFulfilments)
        .where(and(eq(supplierFulfilments.purchaseOrderId, order.id), eq(supplierFulfilments.supplierPartnerId, ctx.partnerOrgId), isNull(supplierFulfilments.deletedAt)))
        .limit(1)
      if (fulfilment?.status !== 'delivered') throw ruleViolated('An invoice can be raised only for an order that has been delivered.', 'purchaseOrderId')
      const [existing] = await tx
        .select({ id: supplierInvoices.id })
        .from(supplierInvoices)
        .where(and(eq(supplierInvoices.purchaseOrderId, order.id), ne(supplierInvoices.status, 'void'), isNull(supplierInvoices.deletedAt)))
        .limit(1)
      if (existing) throw conflict('This order already has an invoice.')

      const today = todayIso()
      const [row] = await tx
        .insert(supplierInvoices)
        .values({
          id: ulid(),
          orgId: order.orgId,
          supplierPartnerId: ctx.partnerOrgId,
          purchaseOrderId: order.id,
          purchaseOrderCode: order.code,
          number: await nextNumber(tx, ctx),
          status: 'issued',
          issueDate: today,
          dueDate: addDays(today, input.termDays),
          subtotalHalalas: order.subtotalHalalas,
          taxHalalas: order.taxHalalas,
          totalHalalas: order.subtotalHalalas + order.taxHalalas,
          createdBy: principal.userId,
        })
        .returning()
      await writeAudit(tx, { actor: principal, action: 'issue', entity: 'supplier_invoice', entityId: row!.id, after: { number: row!.number, totalHalalas: row!.totalHalalas }, ...metaOf(request) })
      return viewOf(tx, row!)
    })
    return reply.code(201).send({ invoice: created })
  })

  app.post('/partner/supplier/finance/invoices/:id/void', async (request) => {
    const id = idOf(request.params, 'Invoice')
    const input = parse(supplierInvoiceVoid, request.body)
    return supplierRoute(db, request, 'd', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const inv = await invoiceOr404(tx, ctx, id)
      if (inv.status === 'void') throw conflict('This invoice is already void.')
      if (inv.paidHalalas > 0) throw ruleViolated('An invoice with a payment recorded cannot be voided.', 'status')
      const [row] = await tx
        .update(supplierInvoices)
        .set({ status: 'void', voidedAt: new Date(), voidReason: input.reason, updatedBy: principal.userId })
        .where(eq(supplierInvoices.id, id))
        .returning()
      await writeAudit(tx, { actor: principal, action: 'cancel', entity: 'supplier_invoice', entityId: id, reason: input.reason, ...metaOf(request) })
      return { invoice: await viewOf(tx, row!) }
    })
  })

  app.post('/partner/supplier/finance/invoices/:id/payments', async (request, reply) => {
    const id = idOf(request.params, 'Invoice')
    const input = parse(supplierPaymentCreate, request.body)
    const result = await supplierRoute(db, request, 'e', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const inv = await invoiceOr404(tx, ctx, id)
      if (!OWING.includes(inv.status)) throw ruleViolated('Payments can be recorded only against an issued invoice that is not fully paid.', 'status')
      const outstanding = inv.totalHalalas - inv.paidHalalas
      if (input.amountHalalas > outstanding) throw ruleViolated('That is more than the invoice still owes.', 'amountHalalas')
      if (input.receivedOn > todayIso()) throw ruleViolated('A payment cannot be dated in the future.', 'receivedOn')
      await tx.insert(supplierInvoicePayments).values({
        id: ulid(),
        orgId: inv.orgId,
        supplierPartnerId: ctx.partnerOrgId,
        invoiceId: id,
        amountHalalas: input.amountHalalas,
        receivedOn: input.receivedOn,
        method: input.method,
        reference: input.reference || null,
        createdBy: principal.userId,
      })
      const paid = inv.paidHalalas + input.amountHalalas
      const [row] = await tx
        .update(supplierInvoices)
        .set({ paidHalalas: paid, status: paid === inv.totalHalalas ? 'paid' : 'partially_paid', updatedBy: principal.userId })
        .where(eq(supplierInvoices.id, id))
        .returning()
      await writeAudit(tx, { actor: principal, action: 'pay', entity: 'supplier_invoice', entityId: id, after: { amountHalalas: input.amountHalalas, method: input.method }, ...metaOf(request) })
      return { invoice: await viewOf(tx, row!) }
    })
    return reply.code(201).send(result)
  })

  app.post('/partner/supplier/finance/invoices/:id/zatca', async (request) => {
    const id = idOf(request.params, 'Invoice')
    return supplierRoute(db, request, 'a', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const inv = await invoiceOr404(tx, ctx, id)
      if (!OWING.includes(inv.status) && inv.status !== 'paid') throw ruleViolated('Only an issued invoice can be submitted.', 'status')
      try {
        const outcome = await supplierEInvoiceSubmitter().submit({
          invoiceId: inv.id,
          invoiceNumber: inv.number,
          supplierPartnerId: ctx.partnerOrgId,
          buyerOrgId: inv.orgId,
          issueDate: inv.issueDate ?? todayIso(),
          subtotalHalalas: inv.subtotalHalalas,
          taxHalalas: inv.taxHalalas,
          totalHalalas: inv.totalHalalas,
        })
        const [row] = await tx.update(supplierInvoices).set({ zatcaStatus: outcome.status, updatedBy: principal.userId }).where(eq(supplierInvoices.id, id)).returning()
        await writeAudit(tx, { actor: principal, action: 'post', entity: 'supplier_invoice', entityId: id, after: { status: outcome.status, providerReference: outcome.providerReference }, ...metaOf(request) })
        return { invoice: await viewOf(tx, row!) }
      } catch (cause) {
        if (cause instanceof GovAccessNotConfigured) {
          throw externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
        }
        throw cause
      }
    })
  })
}
