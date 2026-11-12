/** The workshop's side of the supplier flow.
 *
 *  A supplier that is a SALIS partner answers a parts request with
 *  `supplier_quotations`, answers a purchase order with `supplier_fulfilments`
 *  and bills it with `supplier_invoices` (drizzle 0157-0159). Each row carries
 *  the WORKSHOP's `org_id`, so the workshop reads them here under its own
 *  `p_tenant` policy through `withTenant`; nothing in this file crosses the
 *  tenant boundary, and another workshop's id is a 404.
 *
 *    GET  /parts-network/requests/:id/supplier-offers      compare the quotes     network:v
 *    POST /parts-network/supplier-offers/:id/accept        offer -> draft PO      network:a + procurement:c
 *    POST /procurement/purchase-orders/:id/send            approved -> sent       procurement:e
 *    GET  /procurement/supplier-deliveries                 delivery tracking      procurement:v
 *    GET  /procurement/purchase-orders/:id/fulfilment      one order's record     procurement:v
 *    GET  /procurement/supplier-invoices                   invoices received      procurement:v
 *    GET  /procurement/supplier-invoices/:id               invoice vs PO/receipt  procurement:v
 *
 *  Accepting an offer reuses the procurement flow instead of inventing a second
 *  ordering path: it raises an ordinary DRAFT purchase order (same numbering,
 *  same VAT computation, same lines table), which then goes through the usual
 *  approval ceiling and segregation of duties before it is sent. The price and
 *  the supplier come from the stored offer, never from the request body.
 *
 *  `send` exists because the supplier portal sees an order only once it is
 *  `sent` (0155), and until now no route wrote that status.
 *
 *  Supplier invoices are read-only here. Nothing posts to the ledger: the
 *  workshop's payables side is its own `supplier_bills` (a supplier's VAT number
 *  is needed to claim input tax, which the partner invoice does not carry), and
 *  the invoice's tax-authority status is whatever the supplier's port recorded;
 *  this file never calls it.
 */
import { and, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  deliveryStageOf,
  matchSupplierInvoice,
  workshopDeliveryFilter,
  workshopSupplierInvoiceDetail,
  workshopSupplierOfferAccept,
  workshopInvoiceFilter,
  type WorkshopDeliveryView,
  type WorkshopSupplierInvoiceView,
} from '@salis/contract'
import { purchaseOrderTotals } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import {
  partsNetworkQuotations,
  partsNetworkRequests,
  purchaseOrderLines,
  purchaseOrders,
  supplierBills,
  supplierFulfilments,
  supplierInvoicePayments,
  supplierInvoices,
  supplierQuotations,
  suppliers,
} from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { nextCode } from './procurement'
import { assertTransition } from '../writers'

const LIMIT = 300
const SENT_STATES = ['sent', 'receiving', 'received', 'closed']

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null)
const isId = (ref: string) => ref.length === 26

interface VendorName {
  name: string
  nameAr: string | null
}

/** The workshop's own vendor record for each linked partner. The partner's
 *  profile is not readable by the workshop and does not need to be. */
async function vendorsByPartner(tx: Tx, partnerIds: string[]): Promise<Map<string, VendorName>> {
  const map = new Map<string, VendorName>()
  if (partnerIds.length === 0) return map
  const rows = await tx
    .select({ partnerOrgId: suppliers.partnerOrgId, name: suppliers.name, nameAr: suppliers.nameAr })
    .from(suppliers)
    .where(and(inArray(suppliers.partnerOrgId, partnerIds), isNull(suppliers.deletedAt)))
  for (const r of rows) if (r.partnerOrgId) map.set(r.partnerOrgId, { name: r.name, nameAr: r.nameAr })
  return map
}

async function loadOrder(tx: Tx, ref: string, forUpdate = false) {
  const base = tx
    .select()
    .from(purchaseOrders)
    .where(and(isNull(purchaseOrders.deletedAt), isId(ref) ? eq(purchaseOrders.id, ref) : eq(purchaseOrders.code, ref)))
    .limit(1)
  const [row] = forUpdate ? await base.for('update') : await base
  if (!row) throw notFound('Purchase order')
  return row
}

async function loadRequest(tx: Tx, ref: string) {
  const [row] = await tx
    .select()
    .from(partsNetworkRequests)
    .where(
      and(
        isNull(partsNetworkRequests.deletedAt),
        isId(ref) ? eq(partsNetworkRequests.id, ref) : eq(partsNetworkRequests.code, ref),
      ),
    )
    .limit(1)
  if (!row) throw notFound('Network request')
  return row
}

async function deliveryViews(tx: Tx, orders: (typeof purchaseOrders.$inferSelect)[]): Promise<WorkshopDeliveryView[]> {
  const withPartner = orders.filter((o) => o.supplierPartnerId)
  if (withPartner.length === 0) return []
  const ids = withPartner.map((o) => o.id)
  const [fulfilments, invoices, vendors] = await Promise.all([
    tx.select().from(supplierFulfilments).where(and(inArray(supplierFulfilments.purchaseOrderId, ids), isNull(supplierFulfilments.deletedAt))),
    tx
      .select({ id: supplierInvoices.id, purchaseOrderId: supplierInvoices.purchaseOrderId })
      .from(supplierInvoices)
      .where(
        and(
          inArray(supplierInvoices.purchaseOrderId, ids),
          ne(supplierInvoices.status, 'void'),
          ne(supplierInvoices.status, 'draft'),
          isNull(supplierInvoices.deletedAt),
        ),
      ),
    vendorsByPartner(tx, [...new Set(withPartner.map((o) => o.supplierPartnerId as string))]),
  ])
  return withPartner.map((o) => {
    const f = fulfilments.find((x) => x.purchaseOrderId === o.id)
    const vendor = vendors.get(o.supplierPartnerId as string)
    return {
      purchaseOrderId: o.id,
      purchaseOrderCode: o.code,
      poStatus: o.status,
      totalHalalas: o.totalHalalas,
      supplierPartnerId: o.supplierPartnerId as string,
      supplierName: vendor?.name ?? o.supplierName,
      supplierNameAr: vendor?.nameAr ?? null,
      orderedAt: iso(o.orderedAt),
      expectedAt: iso(o.expectedAt),
      stage: deliveryStageOf((f?.status as Parameters<typeof deliveryStageOf>[0]) ?? null),
      fulfilmentId: f?.id ?? null,
      confirmedAt: iso(f?.confirmedAt ?? null),
      etaAt: iso(f?.etaAt ?? null),
      declineReason: f?.declineReason ?? null,
      driverName: f?.driverName ?? null,
      dispatchedAt: iso(f?.dispatchedAt ?? null),
      deliveredAt: iso(f?.deliveredAt ?? null),
      receivedByName: f?.receivedByName ?? null,
      deliveryNote: f?.deliveryNote ?? null,
      invoiceId: invoices.find((i) => i.purchaseOrderId === o.id)?.id ?? null,
    }
  })
}

/** Value received so far per order: sum(received_qty x unit price), pre-VAT. */
async function receivedValues(tx: Tx, orderIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  if (orderIds.length === 0) return map
  const rows = await tx
    .select({
      purchaseOrderId: purchaseOrderLines.purchaseOrderId,
      value: sql<string>`coalesce(sum(${purchaseOrderLines.receivedQty}::bigint * ${purchaseOrderLines.unitPriceHalalas}), 0)`,
    })
    .from(purchaseOrderLines)
    .where(and(inArray(purchaseOrderLines.purchaseOrderId, orderIds), isNull(purchaseOrderLines.deletedAt)))
    .groupBy(purchaseOrderLines.purchaseOrderId)
  for (const r of rows) map.set(r.purchaseOrderId, Number(r.value))
  return map
}

async function invoiceViews(
  tx: Tx,
  rows: (typeof supplierInvoices.$inferSelect)[],
): Promise<WorkshopSupplierInvoiceView[]> {
  if (rows.length === 0) return []
  const orderIds = [...new Set(rows.map((r) => r.purchaseOrderId))]
  const [orders, received, vendors] = await Promise.all([
    tx.select().from(purchaseOrders).where(inArray(purchaseOrders.id, orderIds)),
    receivedValues(tx, orderIds),
    vendorsByPartner(tx, [...new Set(rows.map((r) => r.supplierPartnerId))]),
  ])
  const today = new Date().toISOString().slice(0, 10)
  return rows.map((r) => {
    const order = orders.find((o) => o.id === r.purchaseOrderId)
    const vendor = vendors.get(r.supplierPartnerId)
    const receivedValue = received.get(r.purchaseOrderId) ?? 0
    const outstanding = r.totalHalalas - r.paidHalalas
    return {
      id: r.id,
      number: r.number,
      supplierPartnerId: r.supplierPartnerId,
      supplierName: vendor?.name ?? order?.supplierName ?? '',
      supplierNameAr: vendor?.nameAr ?? null,
      purchaseOrderId: r.purchaseOrderId,
      purchaseOrderCode: r.purchaseOrderCode,
      status: r.status as WorkshopSupplierInvoiceView['status'],
      issueDate: r.issueDate,
      dueDate: r.dueDate,
      subtotalHalalas: r.subtotalHalalas,
      taxHalalas: r.taxHalalas,
      totalHalalas: r.totalHalalas,
      paidHalalas: r.paidHalalas,
      outstandingHalalas: outstanding,
      overdue: (r.status === 'issued' || r.status === 'partially_paid') && outstanding > 0 && r.dueDate !== null && r.dueDate < today,
      zatcaStatus: r.zatcaStatus as WorkshopSupplierInvoiceView['zatcaStatus'],
      orderSubtotalHalalas: order?.subtotalHalalas ?? 0,
      receivedValueHalalas: receivedValue,
      match: matchSupplierInvoice(r.subtotalHalalas, receivedValue),
    }
  })
}

const isUnpaid = (i: WorkshopSupplierInvoiceView) => i.status === 'issued' || i.status === 'partially_paid'
const needsReview = (i: WorkshopSupplierInvoiceView) => isUnpaid(i) && i.match !== 'matched'

export function registerWorkshopSupplierRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ═════════════════════════════════════════════════════════ quotations */

  app.get('/parts-network/requests/:id/supplier-offers', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'network', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const req = await loadRequest(tx, id)
      const rows = await tx
        .select()
        .from(supplierQuotations)
        .where(and(eq(supplierQuotations.requestId, req.id), isNull(supplierQuotations.deletedAt)))
        .orderBy(supplierQuotations.unitPriceHalalas)
      const vendors = await vendorsByPartner(tx, [...new Set(rows.map((r) => r.supplierPartnerId))])
      const nameOf = (partnerId: string) => vendors.get(partnerId) ?? { name: '', nameAr: null }
      return {
        request: {
          id: req.id,
          code: req.code,
          partName: req.partName,
          partNumber: req.partNumber,
          partSku: req.partSku,
          qty: req.qty,
          status: req.status,
        },
        offers: rows
          .filter((r) => r.status !== 'declined' && r.condition !== null && r.unitPriceHalalas !== null && r.qtyAvailable !== null)
          .map((r) => ({
            id: r.id,
            supplierPartnerId: r.supplierPartnerId,
            supplierName: nameOf(r.supplierPartnerId).name,
            supplierNameAr: nameOf(r.supplierPartnerId).nameAr,
            condition: r.condition as 'oem' | 'aftermarket' | 'used',
            unitPriceHalalas: r.unitPriceHalalas as number,
            qtyAvailable: r.qtyAvailable as number,
            deliveryWindow: r.deliveryWindow as '2h' | 'today' | 'tomorrow' | null,
            warrantyMonths: r.warrantyMonths,
            status: r.status as 'sent' | 'accepted' | 'rejected' | 'withdrawn',
            note: r.note,
            createdAt: r.createdAt.toISOString(),
          })),
        declined: rows
          .filter((r) => r.status === 'declined')
          .map((r) => ({
            supplierPartnerId: r.supplierPartnerId,
            supplierName: nameOf(r.supplierPartnerId).name,
            supplierNameAr: nameOf(r.supplierPartnerId).nameAr,
            note: r.note,
          })),
      }
    })
  })

  app.post('/parts-network/supplier-offers/:id/accept', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'network', 'a')
    requirePermission(principal, 'procurement', 'c')
    const parsed = workshopSupplierOfferAccept.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid acceptance.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const result = await withTenant(deps.db, principal, async (tx) => {
      const [offer] = await tx
        .select()
        .from(supplierQuotations)
        .where(and(eq(supplierQuotations.id, id), isNull(supplierQuotations.deletedAt)))
        .for('update')
        .limit(1)
      if (!offer) throw notFound('Supplier offer')
      if (offer.status !== 'sent') {
        throw ruleViolated(`This offer is ${offer.status} and cannot be accepted.`, 'status')
      }
      if (offer.unitPriceHalalas === null || offer.qtyAvailable === null) {
        throw ruleViolated('A declined answer is not an offer.', 'status')
      }

      const req = await loadRequest(tx, offer.requestId)
      if (req.status !== 'open' && req.status !== 'quoted') {
        throw ruleViolated(`Request ${req.code} is ${req.status} and is no longer being sourced.`)
      }
      assertTransition('partsNetworkRequest', req.status, 'ordered')

      const qty = parsed.data.qty ?? req.qty
      if (qty > offer.qtyAvailable) {
        throw ruleViolated(`The supplier quoted ${offer.qtyAvailable} available; ${qty} cannot be ordered.`, 'qty')
      }

      const [vendor] = await tx
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.partnerOrgId, offer.supplierPartnerId), isNull(suppliers.deletedAt)))
        .limit(1)
      if (!vendor) throw ruleViolated('This supplier is not one of your vendors.', 'supplier')

      const lines = [
        {
          partSku: req.partSku ?? req.partNumber ?? undefined,
          description: req.partName,
          qty,
          unitPriceHalalas: offer.unitPriceHalalas,
        },
      ]
      const totals = purchaseOrderTotals(lines)
      const now = new Date()
      const poId = ulid()
      const [po] = await tx
        .insert(purchaseOrders)
        .values({
          id: poId,
          orgId: principal.orgId,
          branchId: req.branchId ?? principal.branchId,
          code: await nextCode(tx, 'PO'),
          supplierId: vendor.id,
          supplierName: vendor.name,
          status: 'draft',
          subtotalHalalas: totals.subtotalHalalas,
          taxHalalas: totals.taxHalalas,
          totalHalalas: totals.totalHalalas,
          notes: parsed.data.notes ?? `${req.code} · طلب قطع / Parts request`,
          expectedAt: parsed.data.expectedDate ? new Date(`${parsed.data.expectedDate}T00:00:00Z`) : null,
          submittedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!po) throw notFound('Purchase order')
      await tx.insert(purchaseOrderLines).values(
        lines.map((line, index) => ({
          id: ulid(),
          orgId: principal.orgId,
          branchId: req.branchId ?? principal.branchId,
          purchaseOrderId: poId,
          partSku: line.partSku ?? null,
          description: line.description,
          descriptionAr: null,
          qty: line.qty,
          receivedQty: 0,
          unitPriceHalalas: line.unitPriceHalalas,
          sort: index,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })),
      )

      await tx.update(supplierQuotations).set({ status: 'accepted', updatedBy: principal.userId }).where(eq(supplierQuotations.id, offer.id))
      /* A request is sourced once: every other live offer is rejected, from
       * partner suppliers and from the member network alike. */
      const rejected = await tx
        .update(supplierQuotations)
        .set({ status: 'rejected', updatedBy: principal.userId })
        .where(
          and(
            eq(supplierQuotations.requestId, req.id),
            ne(supplierQuotations.id, offer.id),
            eq(supplierQuotations.status, 'sent'),
            isNull(supplierQuotations.deletedAt),
          ),
        )
        .returning({ id: supplierQuotations.id })
      await tx
        .update(partsNetworkQuotations)
        .set({ status: 'rejected', rejectedAt: now, updatedBy: principal.userId })
        .where(
          and(
            eq(partsNetworkQuotations.requestId, req.id),
            eq(partsNetworkQuotations.status, 'pending'),
            isNull(partsNetworkQuotations.deletedAt),
          ),
        )
      await tx
        .update(partsNetworkRequests)
        .set({ status: 'ordered', orderedAt: now, updatedBy: principal.userId })
        .where(eq(partsNetworkRequests.id, req.id))

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'supplier_quotation',
        entityId: offer.id,
        before: { status: offer.status },
        after: {
          status: 'accepted',
          purchaseOrderCode: po.code,
          requestCode: req.code,
          rejectedOffers: rejected.length,
          unitPriceHalalas: offer.unitPriceHalalas,
          qty,
        },
        ...metaOf(request),
      })
      return {
        offerId: offer.id,
        purchaseOrder: { id: po.id, code: po.code, status: po.status, totalHalalas: po.totalHalalas },
        rejectedOfferCount: rejected.length,
      }
    })
    reply.code(201)
    return result
  })

  /* ═══════════════════════════════════════════════════════════ delivery */

  app.post('/procurement/purchase-orders/:id/send', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'e')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadOrder(tx, id, true)
      assertTransition('purchaseOrder', before.status, 'sent', { allowSame: false })
      const [after] = await tx
        .update(purchaseOrders)
        .set({ status: 'sent', orderedAt: before.orderedAt ?? new Date(), updatedBy: principal.userId })
        .where(and(eq(purchaseOrders.id, before.id), eq(purchaseOrders.version, before.version)))
        .returning()
      if (!after) throw ruleViolated('This order changed since you loaded it.')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'purchase_order',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status },
        ...metaOf(request),
      })
      return { purchaseOrder: { id: after.id, code: after.code, status: after.status } }
    })
  })

  app.get('/procurement/supplier-deliveries', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'v')
    const filter = workshopDeliveryFilter.catch('all').parse((request.query as { filter?: string }).filter)
    return withTenant(deps.db, principal, async (tx) => {
      const orders = await tx
        .select()
        .from(purchaseOrders)
        .where(and(isNull(purchaseOrders.deletedAt), inArray(purchaseOrders.status, SENT_STATES), sql`${purchaseOrders.supplierPartnerId} is not null`))
        .orderBy(desc(purchaseOrders.createdAt))
        .limit(LIMIT)
      const all = await deliveryViews(tx, orders)
      const count = (stage: string) => all.filter((d) => d.stage === stage).length
      return {
        deliveries: filter === 'all' ? all : all.filter((d) => d.stage === filter),
        counts: {
          all: all.length,
          awaiting: count('awaiting'),
          confirmed: count('confirmed'),
          on_the_road: count('on_the_road'),
          delivered: count('delivered'),
          declined: count('declined'),
        },
      }
    })
  })

  app.get('/procurement/purchase-orders/:id/fulfilment', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const order = await loadOrder(tx, id)
      const [delivery] = await deliveryViews(tx, [order])
      return { delivery: delivery ?? null }
    })
  })

  /* ═══════════════════════════════════════════════════════════ invoices */

  const visibleInvoices = and(isNull(supplierInvoices.deletedAt), ne(supplierInvoices.status, 'draft'))

  app.get('/procurement/supplier-invoices', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'v')
    const filter = workshopInvoiceFilter.catch('all').parse((request.query as { filter?: string }).filter)
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx.select().from(supplierInvoices).where(visibleInvoices).orderBy(desc(supplierInvoices.createdAt)).limit(LIMIT)
      const all = await invoiceViews(tx, rows)
      const keep = (i: WorkshopSupplierInvoiceView) =>
        filter === 'all' ? true : filter === 'paid' ? i.status === 'paid' : filter === 'unpaid' ? isUnpaid(i) : needsReview(i)
      return {
        invoices: all.filter(keep),
        counts: {
          all: all.length,
          to_review: all.filter(needsReview).length,
          unpaid: all.filter(isUnpaid).length,
          paid: all.filter((i) => i.status === 'paid').length,
        },
      }
    })
  })

  app.get('/procurement/supplier-invoices/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .select()
        .from(supplierInvoices)
        .where(and(visibleInvoices, eq(supplierInvoices.id, id)))
        .limit(1)
      if (!row) throw notFound('Supplier invoice')
      const [invoice] = await invoiceViews(tx, [row])
      const order = await loadOrder(tx, row.purchaseOrderId)
      const [lines, payments, deliveries, bills] = await Promise.all([
        tx
          .select()
          .from(purchaseOrderLines)
          .where(and(eq(purchaseOrderLines.purchaseOrderId, row.purchaseOrderId), isNull(purchaseOrderLines.deletedAt)))
          .orderBy(purchaseOrderLines.sort),
        tx
          .select()
          .from(supplierInvoicePayments)
          .where(and(eq(supplierInvoicePayments.invoiceId, row.id), isNull(supplierInvoicePayments.deletedAt)))
          .orderBy(supplierInvoicePayments.receivedOn),
        deliveryViews(tx, [order]),
        tx
          .select()
          .from(supplierBills)
          .where(and(eq(supplierBills.purchaseOrderId, row.purchaseOrderId), ne(supplierBills.status, 'void'), isNull(supplierBills.deletedAt)))
          .limit(1),
      ])
      const bill = bills[0]
      return workshopSupplierInvoiceDetail.parse({
        invoice,
        lines: lines.map((l) => ({
          id: l.id,
          description: l.description,
          partSku: l.partSku,
          orderedQty: l.qty,
          receivedQty: l.receivedQty,
          unitPriceHalalas: l.unitPriceHalalas,
        })),
        payments: payments.map((p) => ({
          id: p.id,
          amountHalalas: p.amountHalalas,
          receivedOn: p.receivedOn,
          method: p.method,
          reference: p.reference,
        })),
        delivery: deliveries[0] ?? null,
        supplierBill: bill ? { id: bill.id, code: bill.code, status: bill.status, totalHalalas: bill.grossHalalas } : null,
      })
    })
  })
}
