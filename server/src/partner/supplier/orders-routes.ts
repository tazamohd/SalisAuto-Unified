/** Purchase orders and their delivery - SUPOrders and SUPDelivery.
 *
 *    GET  /partner/supplier/orders?tab=confirm|deliver|delivered|declined|all
 *    POST /partner/supplier/orders/:id/confirm
 *    POST /partner/supplier/orders/:id/decline
 *    POST /partner/supplier/orders/:id/dispatch     hand it to a driver
 *    POST /partner/supplier/orders/:id/deliver      the driver's proof
 *    GET  /partner/supplier/deliveries              the driver's stops
 *    GET  /partner/supplier/drivers                 who can be assigned
 *
 *  An order is the workshop's `purchase_orders` row, visible once the workshop
 *  has SENT it (the `p_partner_read` policy of 0155) and never writable by the
 *  supplier. Everything the supplier does is a row of its own,
 *  `supplier_fulfilments` (0158), which the workshop reads with its own policy.
 *  The workshop's receiving flow is untouched: it still decides when goods are
 *  received.
 *
 *  A driver (`sup_driver`) sees and completes only the deliveries assigned to
 *  them; the commercial screens refuse that role.
 */
import { and, asc, desc, eq, inArray, isNull, ne } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  supplierOrderConfirm,
  supplierOrderDecline,
  supplierOrderDeliver,
  supplierOrderDispatch,
  supplierOrderTab,
  type SupplierDriverView,
  type SupplierFulfilmentView,
  type SupplierOrderView,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import {
  partnerMembers,
  purchaseOrderLines,
  purchaseOrders,
  supplierFulfilments,
  supplierInvoices,
  users,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { metaOf } from '../../http/context'
import type { PartnerContext } from '../context'
import { forbidFieldRole, idOf, iso, parse, supplierRoute } from './common'
import { workshopNames } from './lookups'

const ORDER_LIMIT = 200

function fulfilmentView(f: typeof supplierFulfilments.$inferSelect): SupplierFulfilmentView {
  return {
    id: f.id,
    status: f.status as SupplierFulfilmentView['status'],
    confirmedAt: iso(f.confirmedAt),
    etaAt: iso(f.etaAt),
    declineReason: f.declineReason,
    driverMemberId: f.driverMemberId,
    driverName: f.driverName,
    dispatchedAt: iso(f.dispatchedAt),
    deliveredAt: iso(f.deliveredAt),
    receivedByName: f.receivedByName,
    deliveryNote: f.deliveryNote,
  }
}

/** The visible orders (RLS: this supplier's, sent, on linked workshops) with
 *  their lines, this supplier's answer and its live invoice. */
async function orderViews(tx: Tx, ctx: PartnerContext, onlyIds?: string[]): Promise<SupplierOrderView[]> {
  const orders = await tx
    .select()
    .from(purchaseOrders)
    .where(onlyIds ? and(isNull(purchaseOrders.deletedAt), inArray(purchaseOrders.id, onlyIds)) : isNull(purchaseOrders.deletedAt))
    .orderBy(desc(purchaseOrders.createdAt))
    .limit(ORDER_LIMIT)
  if (orders.length === 0) return []
  const ids = orders.map((o) => o.id)
  const [lines, fulfilments, invoices, names] = await Promise.all([
    tx.select().from(purchaseOrderLines).where(and(inArray(purchaseOrderLines.purchaseOrderId, ids), isNull(purchaseOrderLines.deletedAt))).orderBy(asc(purchaseOrderLines.sort)),
    tx
      .select()
      .from(supplierFulfilments)
      .where(
        and(
          inArray(supplierFulfilments.purchaseOrderId, ids),
          eq(supplierFulfilments.supplierPartnerId, ctx.partnerOrgId),
          isNull(supplierFulfilments.deletedAt),
        ),
      ),
    tx
      .select({ id: supplierInvoices.id, purchaseOrderId: supplierInvoices.purchaseOrderId })
      .from(supplierInvoices)
      .where(
        and(
          inArray(supplierInvoices.purchaseOrderId, ids),
          eq(supplierInvoices.supplierPartnerId, ctx.partnerOrgId),
          ne(supplierInvoices.status, 'void'),
          isNull(supplierInvoices.deletedAt),
        ),
      ),
    workshopNames(tx, orders.map((o) => o.orgId)),
  ])
  return orders.map((o) => {
    const f = fulfilments.find((x) => x.purchaseOrderId === o.id)
    return {
      id: o.id,
      code: o.code,
      workshopId: o.orgId,
      workshopName: names.get(o.orgId) ?? '',
      status: o.status,
      subtotalHalalas: o.subtotalHalalas,
      taxHalalas: o.taxHalalas,
      totalHalalas: o.totalHalalas,
      notes: o.notes,
      orderedAt: iso(o.orderedAt),
      expectedAt: iso(o.expectedAt),
      lines: lines
        .filter((l) => l.purchaseOrderId === o.id)
        .map((l) => ({ id: l.id, description: l.description, partSku: l.partSku, qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
      fulfilment: f ? fulfilmentView(f) : null,
      invoiceId: invoices.find((i) => i.purchaseOrderId === o.id)?.id ?? null,
    }
  })
}

const tabOf = (o: SupplierOrderView): 'confirm' | 'deliver' | 'delivered' | 'declined' | 'other' => {
  const s = o.fulfilment?.status
  if (!s) return o.status === 'sent' ? 'confirm' : 'other'
  if (s === 'declined') return 'declined'
  if (s === 'delivered') return 'delivered'
  return 'deliver'
}

export function registerSupplierOrderRoutes(app: FastifyInstance, deps: { db: Database }): void {
  const { db } = deps

  app.get('/partner/supplier/orders', async (request) => {
    const tab = supplierOrderTab.catch('confirm').parse((request.query as { tab?: string }).tab)
    return supplierRoute(db, request, 'v', async (tx, ctx) => {
      forbidFieldRole(ctx)
      const all = await orderViews(tx, ctx)
      const counts = {
        confirm: all.filter((o) => tabOf(o) === 'confirm').length,
        deliver: all.filter((o) => tabOf(o) === 'deliver').length,
        delivered: all.filter((o) => tabOf(o) === 'delivered').length,
        declined: all.filter((o) => tabOf(o) === 'declined').length,
        all: all.length,
      }
      return { orders: tab === 'all' ? all : all.filter((o) => tabOf(o) === tab), counts }
    })
  })

  /** The order, as this supplier sees it, or a 404. */
  async function orderOr404(tx: Tx, ctx: PartnerContext, id: string): Promise<SupplierOrderView> {
    const [order] = await orderViews(tx, ctx, [id])
    if (!order) throw notFound('Order')
    return order
  }

  app.post('/partner/supplier/orders/:id/confirm', async (request) => {
    const id = idOf(request.params, 'Order')
    const input = parse(supplierOrderConfirm, request.body)
    return supplierRoute(db, request, 'e', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const order = await orderOr404(tx, ctx, id)
      if (order.status !== 'sent') throw ruleViolated('Only an order the workshop has sent can be confirmed.', 'status')
      if (order.fulfilment) throw conflict('This order was already answered.')
      await tx.insert(supplierFulfilments).values({
        id: ulid(),
        orgId: order.workshopId,
        supplierPartnerId: ctx.partnerOrgId,
        purchaseOrderId: id,
        status: 'confirmed',
        confirmedAt: new Date(),
        etaAt: input.etaAt ? new Date(input.etaAt) : null,
        createdBy: principal.userId,
      })
      await writeAudit(tx, { actor: principal, action: 'approve', entity: 'supplier_fulfilment', entityId: id, ...metaOf(request) })
      return { order: await orderOr404(tx, ctx, id) }
    })
  })

  app.post('/partner/supplier/orders/:id/decline', async (request) => {
    const id = idOf(request.params, 'Order')
    const input = parse(supplierOrderDecline, request.body)
    return supplierRoute(db, request, 'e', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const order = await orderOr404(tx, ctx, id)
      if (order.status !== 'sent') throw ruleViolated('Only an order the workshop has sent can be declined.', 'status')
      if (order.fulfilment) throw conflict('This order was already answered.')
      await tx.insert(supplierFulfilments).values({
        id: ulid(),
        orgId: order.workshopId,
        supplierPartnerId: ctx.partnerOrgId,
        purchaseOrderId: id,
        status: 'declined',
        declineReason: input.reason,
        createdBy: principal.userId,
      })
      await writeAudit(tx, { actor: principal, action: 'decline', entity: 'supplier_fulfilment', entityId: id, reason: input.reason, ...metaOf(request) })
      return { order: await orderOr404(tx, ctx, id) }
    })
  })

  app.post('/partner/supplier/orders/:id/dispatch', async (request) => {
    const id = idOf(request.params, 'Order')
    const input = parse(supplierOrderDispatch, request.body)
    return supplierRoute(db, request, 'e', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const order = await orderOr404(tx, ctx, id)
      if (order.fulfilment?.status !== 'confirmed') {
        throw ruleViolated('Only a confirmed order that has not left yet can be handed to a driver.', 'status')
      }
      const [driver] = await tx
        .select({ id: partnerMembers.id, name: users.name })
        .from(partnerMembers)
        .innerJoin(users, eq(users.id, partnerMembers.userId))
        .where(
          and(
            eq(partnerMembers.id, input.driverMemberId),
            eq(partnerMembers.partnerOrgId, ctx.partnerOrgId),
            eq(partnerMembers.status, 'active'),
            isNull(partnerMembers.deletedAt),
          ),
        )
        .limit(1)
      if (!driver) throw notFound('Driver')
      await tx
        .update(supplierFulfilments)
        .set({
          status: 'dispatched',
          driverMemberId: driver.id,
          driverName: driver.name,
          dispatchedAt: new Date(),
          ...(input.etaAt ? { etaAt: new Date(input.etaAt) } : {}),
          updatedBy: principal.userId,
        })
        .where(eq(supplierFulfilments.id, order.fulfilment.id))
      await writeAudit(tx, { actor: principal, action: 'assign', entity: 'supplier_fulfilment', entityId: id, after: { driver: driver.id }, ...metaOf(request) })
      return { order: await orderOr404(tx, ctx, id) }
    })
  })

  app.post('/partner/supplier/orders/:id/deliver', async (request) => {
    const id = idOf(request.params, 'Order')
    const input = parse(supplierOrderDeliver, request.body)
    // 'c': the grant a driver holds. Managers and sales hold it too.
    return supplierRoute(db, request, 'c', async (tx, ctx, principal) => {
      const order = await orderOr404(tx, ctx, id)
      const f = order.fulfilment
      // A driver completes only what was handed to them; to anyone else it is
      // someone else's delivery, which is to say not there.
      if (ctx.role === 'sup_driver' && f?.driverMemberId !== ctx.memberId) throw notFound('Order')
      if (f?.status !== 'dispatched') throw ruleViolated('Only an order that is on its way can be marked delivered.', 'status')
      await tx
        .update(supplierFulfilments)
        .set({
          status: 'delivered',
          deliveredAt: new Date(),
          receivedByName: input.receivedByName,
          deliveryNote: input.note ?? null,
          updatedBy: principal.userId,
        })
        .where(eq(supplierFulfilments.id, f.id))
      await writeAudit(tx, { actor: principal, action: 'transition', entity: 'supplier_fulfilment', entityId: id, after: { receivedByName: input.receivedByName }, ...metaOf(request) })
      return { order: await orderOr404(tx, ctx, id) }
    })
  })

  app.get('/partner/supplier/deliveries', async (request) => {
    return supplierRoute(db, request, 'v', async (tx, ctx) => {
      const all = await orderViews(tx, ctx)
      const mine = ctx.role === 'sup_driver' ? all.filter((o) => o.fulfilment?.driverMemberId === ctx.memberId) : all
      const withFulfilment = mine.filter((o) => o.fulfilment && o.fulfilment.status !== 'declined')
      return {
        /** Waiting for a driver. A driver sees none of these. */
        toDispatch: ctx.role === 'sup_driver' ? [] : withFulfilment.filter((o) => o.fulfilment?.status === 'confirmed'),
        onTheWay: withFulfilment.filter((o) => o.fulfilment?.status === 'dispatched'),
        delivered: withFulfilment.filter((o) => o.fulfilment?.status === 'delivered').slice(0, 20),
      }
    })
  })

  app.get('/partner/supplier/drivers', async (request) => {
    return supplierRoute(db, request, 'e', async (tx, ctx) => {
      forbidFieldRole(ctx)
      const rows = await tx
        .select({ memberId: partnerMembers.id, name: users.name, role: partnerMembers.partnerRole })
        .from(partnerMembers)
        .innerJoin(users, eq(users.id, partnerMembers.userId))
        .where(
          and(
            eq(partnerMembers.partnerOrgId, ctx.partnerOrgId),
            eq(partnerMembers.status, 'active'),
            eq(partnerMembers.partnerRole, 'sup_driver'),
            isNull(partnerMembers.deletedAt),
          ),
        )
        .orderBy(asc(users.name))
      const drivers: SupplierDriverView[] = rows
      return { drivers }
    })
  })
}

