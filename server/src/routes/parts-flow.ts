/** The spare parts flow's routes (C4, HANDOFF §7, P1–P3). Registered by
 *  `registerPartRequestRoutes`, next to the GL-05 part requests whose rows are
 *  this flow's lines. The service is `services/parts/flow.ts`.
 *
 *    POST /parts/requests                          inventory:e   request + stock check
 *    GET  /parts/requests?jobCardId=               procurement:v the desk's list for a job
 *    GET  /parts/requests/:id                      procurement:v the desk's view (with cost)
 *    POST /parts/lines/:id/rfq                     procurement:e RFQ to suppliers
 *    POST /parts/rfqs/:id/quotes                   procurement:e a supplier's quote
 *    POST /parts/lines/:id/pick                    procurement:e the storekeeper's pick
 *    POST /parts/requests/:id/send                 procurement:e to the customer, sale prices
 *    GET  /parts/requests/:id/offer                estimates:v · customer portal:v  sale prices only
 *    POST /parts/requests/:id/decision             estimates:a · customer portal:e  approve / reject-or-modify
 *    POST /parts/requests/:id/purchase-orders      procurement:c POs for the non-stock lines
 *    POST /parts/supplier-bills/:id/lines          accounting:e  the supplier invoice's lines, once
 *    GET  /parts/purchase-orders/:id/match         procurement:v PO ↔ GRN ↔ invoice
 *    POST /parts/issue                             inventory:e   issue to the job card
 *    POST /parts/goods-receipt-lines/:id/return    procurement:e damaged on arrival → supplier
 *    POST /parts/lines/:id/return                  inventory:e   unused → stock or supplier
 *
 *  The goods receipt itself is `POST /procurement/purchase-orders/:id/receive`. */
import { and, asc, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import {
  partsCustomerDecisionBody,
  partsCustomerOffer,
  partsIssueBody,
  partsLineReturnBody,
  partsRequestCreate,
  quotePickBody,
  rfqCreate,
  supplierInvoiceLinesBody,
  supplierQuoteInput,
  supplierReturnCreate,
} from '@salis/contract'
import { partsRequests } from '../db/schema'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import {
  PARTS_MARKUP_KEY,
  createPartsRequest,
  createRfq,
  customerOffer,
  decideOffer,
  issueLine,
  loadPartsRequest,
  pickQuote,
  raisePurchaseOrders,
  recordQuote,
  recordSupplierInvoiceLines,
  returnDamaged,
  returnLine,
  sendToCustomer,
  threeWayMatch,
  type StockOps,
} from '../services/parts/flow'
import { bookMovement, holdStock } from './inventory'
import { readOrgDecision } from './org-decisions'
import { CUSTOMER, parse, requirePersona } from './portal'
import type { RouteDeps } from './collections'

function idOf(request: FastifyRequest): string {
  return (request.params as { id: string }).id
}

/** The inventory writers, bound to one request's transaction. */
export function stockOps(deps: RouteDeps, tx: Tx, principal: Principal, request: FastifyRequest): StockOps {
  return {
    async hold(ref, qty, action, why) {
      await holdStock(tx, principal, request, ref, qty, action, why)
    },
    async move(ref, input) {
      const booked = await bookMovement(deps.db, tx, principal, metaOf(request), ref, input)
      return { movementId: booked.movementId, partId: booked.updated.id, sku: booked.updated.sku }
    },
  }
}

export function registerPartsFlowRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/parts/requests', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'e')
    const body = parse(partsRequestCreate, request.body)
    const created = await withTenant(deps.db, principal, (tx) =>
      createPartsRequest(tx, principal, body, stockOps(deps, tx, principal, request), metaOf(request)),
    )
    reply.code(201)
    return created
  })

  app.get<{ Querystring: { jobCardId?: string } }>('/parts/requests', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'v')
    const jobCardId = request.query.jobCardId
    if (!jobCardId) throw badRequest('Name the job card (jobCardId).', 'jobCardId')
    return withTenant(deps.db, principal, async (tx) => {
      const rows = await tx
        .select({ id: partsRequests.id })
        .from(partsRequests)
        .where(and(eq(partsRequests.jobCardId, jobCardId), isNull(partsRequests.deletedAt)))
        .orderBy(asc(partsRequests.createdAt))
      const out = []
      for (const row of rows) out.push(await loadPartsRequest(tx, row.id))
      return { rows: out }
    })
  })

  app.get('/parts/requests/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'v')
    return withTenant(deps.db, principal, (tx) => loadPartsRequest(tx, idOf(request)))
  })

  app.post('/parts/lines/:id/rfq', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'e')
    const body = parse(rfqCreate, request.body)
    return withTenant(deps.db, principal, (tx) => createRfq(tx, principal, idOf(request), body, metaOf(request)))
  })

  app.post('/parts/rfqs/:id/quotes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'e')
    const body = parse(supplierQuoteInput, request.body)
    const out = await withTenant(deps.db, principal, (tx) => recordQuote(tx, principal, idOf(request), body, metaOf(request)))
    reply.code(201)
    return out
  })

  app.post('/parts/lines/:id/pick', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'e')
    const body = parse(quotePickBody, request.body)
    return withTenant(deps.db, principal, (tx) => pickQuote(tx, principal, idOf(request), body, metaOf(request)))
  })

  app.post('/parts/requests/:id/send', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'e')
    return withTenant(deps.db, principal, async (tx) => {
      const markup = await readOrgDecision(tx, principal.orgId, PARTS_MARKUP_KEY)
      return sendToCustomer(tx, principal, idOf(request), markup, metaOf(request))
    })
  })

  app.get('/parts/requests/:id/offer', async (request) => {
    const principal = principalOf(request)
    if (principal.scope === 'self') requirePersona(principal, CUSTOMER, 'v')
    else requirePermission(principal, 'estimates', 'v')
    /* Parsed strictly on the way out: a key that is not a sale price, a
     * quantity or a state fails here rather than reaching a customer. */
    return partsCustomerOffer.parse(await withTenant(deps.db, principal, (tx) => customerOffer(tx, principal, idOf(request))))
  })

  app.post('/parts/requests/:id/decision', async (request) => {
    const principal = principalOf(request)
    if (principal.scope === 'self') requirePersona(principal, CUSTOMER, 'e')
    else requirePermission(principal, 'estimates', 'a')
    const body = parse(partsCustomerDecisionBody, request.body)
    const result = await withTenant(deps.db, principal, (tx) =>
      decideOffer(
        tx,
        principal,
        idOf(request),
        body,
        /* A portal decline releases the shelf hold through the inventory
         * writer (row lock, rule, audit row) under the system hand-off:
         * `parts` is staff data the customer's own RLS cannot write. */
        stockOps(deps, tx, principal.scope === 'self' ? systemPrincipal(principal.orgId, 'customer-portal') : principal, request),
        metaOf(request),
      ),
    )
    return { offer: partsCustomerOffer.parse(result.offer), estimateVersionId: result.estimateVersionId }
  })

  app.post('/parts/requests/:id/purchase-orders', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'c')
    const rows = await withTenant(deps.db, principal, (tx) => raisePurchaseOrders(tx, principal, idOf(request), metaOf(request)))
    reply.code(201)
    return { rows }
  })

  app.post('/parts/supplier-bills/:id/lines', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'e')
    const body = parse(supplierInvoiceLinesBody, request.body)
    const out = await withTenant(deps.db, principal, (tx) =>
      recordSupplierInvoiceLines(tx, principal, idOf(request), body, metaOf(request)),
    )
    reply.code(201)
    return out
  })

  app.get('/parts/purchase-orders/:id/match', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'v')
    return withTenant(deps.db, principal, (tx) => threeWayMatch(tx, idOf(request)))
  })

  app.post('/parts/issue', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'e')
    const body = parse(partsIssueBody, request.body)
    return withTenant(deps.db, principal, (tx) =>
      issueLine(tx, principal, body, stockOps(deps, tx, principal, request), metaOf(request)),
    )
  })

  app.post('/parts/goods-receipt-lines/:id/return', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'procurement', 'e')
    const body = parse(supplierReturnCreate, request.body)
    const out = await withTenant(deps.db, principal, (tx) => returnDamaged(tx, principal, idOf(request), body, metaOf(request)))
    reply.code(201)
    return out
  })

  app.post('/parts/lines/:id/return', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'e')
    const body = parse(partsLineReturnBody, request.body)
    return withTenant(deps.db, principal, (tx) =>
      returnLine(tx, principal, idOf(request), body, stockOps(deps, tx, principal, request), metaOf(request)),
    )
  })
}
