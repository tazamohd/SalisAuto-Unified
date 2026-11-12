/** Parts quote requests from linked workshops - SUPRequests.
 *
 *    GET  /partner/supplier/requests?filter=open|urgent|answered|all
 *    POST /partner/supplier/requests/:id/quotes     one to three offers
 *    POST /partner/supplier/requests/:id/decline    "we cannot supply this"
 *
 *  A request is a workshop's `parts_network_requests` row aimed at one of its
 *  vendors that is this partner (0155). The supplier reads it through the
 *  `p_partner_read` policy and never writes it; its answer is its own
 *  `supplier_quotations` rows on the same workshop. A request that is not
 *  aimed at this supplier, or whose workshop is not actively linked, is not
 *  visible, so asking for it is a 404.
 */
import { and, desc, eq, inArray, isNull, ne } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  supplierQuoteCreate,
  supplierQuoteDecline,
  supplierRequestFilter,
  type SupplierOfferView,
  type SupplierRequestView,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import { partsNetworkRequests, supplierCatalogItems, supplierQuotations } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { metaOf } from '../../http/context'
import type { PartnerContext } from '../context'
import { forbidFieldRole, idOf, iso, parse, supplierRoute } from './common'
import { workshopNames } from './lookups'

const ANSWERABLE = ['open', 'quoted']
const REQUEST_LIMIT = 200

function offerView(row: typeof supplierQuotations.$inferSelect): SupplierOfferView {
  return {
    id: row.id,
    condition: row.condition as SupplierOfferView['condition'],
    unitPriceHalalas: row.unitPriceHalalas,
    qtyAvailable: row.qtyAvailable,
    deliveryWindow: row.deliveryWindow as SupplierOfferView['deliveryWindow'],
    warrantyMonths: row.warrantyMonths,
    status: row.status as SupplierOfferView['status'],
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  }
}

async function requestViews(tx: Tx, ctx: PartnerContext, requestIds?: string[]): Promise<SupplierRequestView[]> {
  const where = requestIds
    ? and(isNull(partsNetworkRequests.deletedAt), inArray(partsNetworkRequests.id, requestIds))
    : isNull(partsNetworkRequests.deletedAt)
  const requests = await tx
    .select()
    .from(partsNetworkRequests)
    .where(where)
    .orderBy(desc(partsNetworkRequests.createdAt))
    .limit(REQUEST_LIMIT)
  if (requests.length === 0) return []
  const quotes = await tx
    .select()
    .from(supplierQuotations)
    .where(
      and(
        inArray(supplierQuotations.requestId, requests.map((r) => r.id)),
        eq(supplierQuotations.supplierPartnerId, ctx.partnerOrgId),
        isNull(supplierQuotations.deletedAt),
        ne(supplierQuotations.status, 'withdrawn'),
      ),
    )
    .orderBy(supplierQuotations.createdAt)
  const names = await workshopNames(tx, requests.map((r) => r.orgId))
  return requests.map((r) => {
    const mine = quotes.filter((q) => q.requestId === r.id)
    return {
      id: r.id,
      code: r.code,
      workshopId: r.orgId,
      workshopName: names.get(r.orgId) ?? '',
      partName: r.partName,
      partNumber: r.partNumber,
      qty: r.qty,
      urgency: r.urgency as SupplierRequestView['urgency'],
      vehicleInfo: r.vehicleInfo,
      neededBy: r.neededBy,
      notes: r.notes,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      offers: mine.filter((q) => q.status !== 'declined').map(offerView),
      declined: mine.some((q) => q.status === 'declined'),
    }
  })
}

const answered = (r: SupplierRequestView) => r.offers.length > 0 || r.declined
const isOpen = (r: SupplierRequestView) => !answered(r) && ANSWERABLE.includes(r.status)

export function registerSupplierRequestRoutes(app: FastifyInstance, deps: { db: Database }): void {
  const { db } = deps

  app.get('/partner/supplier/requests', async (request) => {
    const filter = supplierRequestFilter.catch('open').parse((request.query as { filter?: string }).filter)
    return supplierRoute(db, request, 'v', async (tx, ctx) => {
      forbidFieldRole(ctx)
      const all = await requestViews(tx, ctx)
      const counts = {
        open: all.filter(isOpen).length,
        urgent: all.filter((r) => isOpen(r) && r.urgency === 'urgent').length,
        answered: all.filter(answered).length,
        all: all.length,
      }
      const requests = all.filter((r) =>
        filter === 'all' ? true : filter === 'answered' ? answered(r) : filter === 'urgent' ? isOpen(r) && r.urgency === 'urgent' : isOpen(r),
      )
      return { requests, counts }
    })
  })

  async function answerableRequest(tx: Tx, id: string) {
    // RLS decides which requests exist for this supplier: one aimed at someone
    // else, or on an unlinked workshop, is simply not here.
    const [row] = await tx
      .select()
      .from(partsNetworkRequests)
      .where(and(eq(partsNetworkRequests.id, id), isNull(partsNetworkRequests.deletedAt)))
      .limit(1)
    if (!row) throw notFound('Request')
    if (!ANSWERABLE.includes(row.status)) {
      throw ruleViolated('This request is no longer open for quotes.', 'status')
    }
    return row
  }

  app.post('/partner/supplier/requests/:id/quotes', async (request) => {
    const id = idOf(request.params, 'Request')
    const input = parse(supplierQuoteCreate, request.body)
    return supplierRoute(db, request, 'e', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const req = await answerableRequest(tx, id)

      for (const offer of input.offers) {
        if (offer.catalogItemId) {
          const [item] = await tx
            .select({ id: supplierCatalogItems.id })
            .from(supplierCatalogItems)
            .where(and(eq(supplierCatalogItems.id, offer.catalogItemId), isNull(supplierCatalogItems.deletedAt)))
            .limit(1)
          if (!item) throw notFound('Catalogue item')
        }
      }

      const live = await tx
        .select()
        .from(supplierQuotations)
        .where(
          and(
            eq(supplierQuotations.requestId, id),
            eq(supplierQuotations.supplierPartnerId, ctx.partnerOrgId),
            isNull(supplierQuotations.deletedAt),
          ),
        )
      // A supplier that said "cannot supply" and then can: the decline is withdrawn.
      for (const d of live.filter((q) => q.status === 'declined')) {
        await tx.update(supplierQuotations).set({ deletedAt: new Date(), updatedBy: principal.userId }).where(eq(supplierQuotations.id, d.id))
      }

      const saved: string[] = []
      for (const offer of input.offers) {
        const existing = live.find((q) => q.condition === offer.condition && q.status !== 'declined')
        const values = {
          unitPriceHalalas: offer.unitPriceHalalas,
          qtyAvailable: offer.qtyAvailable,
          deliveryWindow: offer.deliveryWindow,
          warrantyMonths: offer.warrantyMonths ?? null,
          catalogItemId: offer.catalogItemId ?? null,
          note: input.note ?? null,
          updatedBy: principal.userId,
        }
        if (existing) {
          if (existing.status !== 'sent' && existing.status !== 'withdrawn') {
            throw conflict('This offer was already decided by the workshop and cannot be changed.')
          }
          await tx.update(supplierQuotations).set({ ...values, status: 'sent' }).where(eq(supplierQuotations.id, existing.id))
          saved.push(existing.id)
        } else {
          const quoteId = ulid()
          await tx.insert(supplierQuotations).values({
            id: quoteId,
            orgId: req.orgId,
            supplierPartnerId: ctx.partnerOrgId,
            requestId: id,
            condition: offer.condition,
            status: 'sent',
            createdBy: principal.userId,
            ...values,
          })
          saved.push(quoteId)
        }
      }
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'supplier_quotation',
        entityId: id,
        after: { offers: input.offers.map((o) => ({ condition: o.condition, unitPriceHalalas: o.unitPriceHalalas })) },
        ...metaOf(request),
      })
      const [view] = await requestViews(tx, ctx, [id])
      return { request: view, savedAt: iso(new Date()) }
    })
  })

  app.post('/partner/supplier/requests/:id/decline', async (request) => {
    const id = idOf(request.params, 'Request')
    const input = parse(supplierQuoteDecline, request.body)
    return supplierRoute(db, request, 'e', async (tx, ctx, principal) => {
      forbidFieldRole(ctx)
      const req = await answerableRequest(tx, id)
      const live = await tx
        .select({ id: supplierQuotations.id, status: supplierQuotations.status })
        .from(supplierQuotations)
        .where(
          and(
            eq(supplierQuotations.requestId, id),
            eq(supplierQuotations.supplierPartnerId, ctx.partnerOrgId),
            isNull(supplierQuotations.deletedAt),
          ),
        )
      if (live.some((q) => q.status === 'declined')) throw conflict('You already declined this request.')
      if (live.some((q) => q.status === 'accepted')) throw conflict('The workshop already accepted one of your offers.')
      // Sent offers are withdrawn, not deleted: the workshop saw them.
      for (const q of live) {
        await tx.update(supplierQuotations).set({ status: 'withdrawn', updatedBy: principal.userId }).where(eq(supplierQuotations.id, q.id))
      }
      await tx.insert(supplierQuotations).values({
        id: ulid(),
        orgId: req.orgId,
        supplierPartnerId: ctx.partnerOrgId,
        requestId: id,
        status: 'declined',
        note: input.note ?? null,
        createdBy: principal.userId,
      })
      await writeAudit(tx, { actor: principal, action: 'decline', entity: 'supplier_quotation', entityId: id, ...metaOf(request) })
      const [view] = await requestViews(tx, ctx, [id])
      return { request: view }
    })
  })
}
