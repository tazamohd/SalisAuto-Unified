/** The spare parts flow's routes (C4, HANDOFF §7, P1–P3). Registered by
 *  `registerPartRequestRoutes`, next to the GL-05 part requests whose rows are
 *  this flow's lines. The service is `services/parts/flow.ts`.
 *
 *    POST /parts/requests                          inventory:e   request + stock check
 *    GET  /parts/requests?jobCardId=               procurement:v the desk's list for a job
 *    GET  /parts/requests/:id                      procurement:v the desk's view (with cost)
 *    POST /parts/lines/:id/rfq                     parts desk   RFQ to suppliers
 *    POST /parts/rfqs/:id/quotes                   parts desk   a supplier's quote
 *    POST /parts/lines/:id/pick                    parts desk   the storekeeper's pick
 *    POST /parts/requests/:id/send                 parts desk   to the customer, sale prices
 *    GET  /parts/requests/:id/offer                estimates:v · customer portal:v  sale prices only
 *    POST /parts/requests/:id/decision             estimates:a · customer portal:e  approve / reject-or-modify
 *    POST /parts/requests/:id/purchase-orders      procurement:c POs for the non-stock lines
 *    POST /parts/supplier-bills/:id/lines          accounting:e  the supplier invoice's lines, once
 *    GET  /parts/purchase-orders/:id/match         procurement:v PO ↔ GRN ↔ invoice
 *    POST /parts/issue                             inventory:e   issue to the job card
 *    POST /parts/goods-receipt-lines/:id/return    parts desk   damaged on arrival → supplier
 *    POST /parts/lines/:id/return                  inventory:e   unused → stock or supplier
 *
 *  "Parts desk" is `procurement:e` or `receiving:e`. The storekeeper asks the
 *  suppliers, picks a quote, sends the offer and returns damaged goods, but
 *  holds no `procurement:e` (it would open every purchase order and
 *  requisition), so its own `receiving:e` opens these five and nothing more.
 *
 *  Every route but the offer and its decision is the workshop's own: a portal
 *  principal is refused, the supplier's `procurement:v` included.
 *
 *  The goods receipt itself is `POST /procurement/purchase-orders/:id/receive`. */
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
import { systemPrincipal, withTenant, type Principal } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { requireStaff } from '../security/staff'
import {
  PARTS_MARKUP_KEY,
  createPartsRequest,
  createRfq,
  customerOffer,
  decideOffer,
  issueLine,
  listPartsRequestsOfJob,
  loadPartsRequest,
  pickQuote,
  raisePurchaseOrders,
  recordQuote,
  recordSupplierInvoiceLines,
  returnDamaged,
  returnLine,
  sendToCustomer,
  threeWayMatch,
} from '../services/parts/flow'
import { stockOps } from '../services/parts/stock-ops'
import { readOrgDecision } from '../services/org-decisions'
import { CUSTOMER, parse, requirePersona } from './portal'
import type { RouteDeps } from './collections'
import { requireAnyPermission } from './workshop-ops/shared'

function idOf(request: FastifyRequest): string {
  return (request.params as { id: string }).id
}

function requirePartsDesk(principal: Principal): void {
  requireStaff(principal)
  requireAnyPermission(principal, [
    ['procurement', 'e'],
    ['receiving', 'e'],
  ])
}

export function registerPartsFlowRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/parts/requests', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'e')
    const body = parse(partsRequestCreate, request.body)
    const created = await withTenant(deps.db, principal, (tx) =>
      createPartsRequest(tx, principal, body, stockOps(deps.db, tx, principal, metaOf(request)), metaOf(request)),
    )
    reply.code(201)
    return created
  })

  app.get<{ Querystring: { jobCardId?: string } }>('/parts/requests', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'v')
    const jobCardId = request.query.jobCardId
    if (!jobCardId) throw badRequest('Name the job card (jobCardId).', 'jobCardId')
    return withTenant(deps.db, principal, async (tx) => ({ rows: await listPartsRequestsOfJob(tx, jobCardId) }))
  })

  app.get('/parts/requests/:id', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'v')
    return withTenant(deps.db, principal, (tx) => loadPartsRequest(tx, idOf(request)))
  })

  app.post('/parts/lines/:id/rfq', async (request) => {
    const principal = principalOf(request)
    requirePartsDesk(principal)
    const body = parse(rfqCreate, request.body)
    return withTenant(deps.db, principal, (tx) => createRfq(tx, principal, idOf(request), body, metaOf(request)))
  })

  app.post('/parts/rfqs/:id/quotes', async (request, reply) => {
    const principal = principalOf(request)
    requirePartsDesk(principal)
    const body = parse(supplierQuoteInput, request.body)
    const out = await withTenant(deps.db, principal, (tx) => recordQuote(tx, principal, idOf(request), body, metaOf(request)))
    reply.code(201)
    return out
  })

  app.post('/parts/lines/:id/pick', async (request) => {
    const principal = principalOf(request)
    requirePartsDesk(principal)
    const body = parse(quotePickBody, request.body)
    return withTenant(deps.db, principal, (tx) => pickQuote(tx, principal, idOf(request), body, metaOf(request)))
  })

  app.post('/parts/requests/:id/send', async (request) => {
    const principal = principalOf(request)
    requirePartsDesk(principal)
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
        stockOps(deps.db, tx, principal.scope === 'self' ? systemPrincipal(principal.orgId, 'customer-portal') : principal, metaOf(request)),
        metaOf(request),
      ),
    )
    return { offer: partsCustomerOffer.parse(result.offer), estimateVersionId: result.estimateVersionId }
  })

  app.post('/parts/requests/:id/purchase-orders', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'c')
    const rows = await withTenant(deps.db, principal, (tx) => raisePurchaseOrders(tx, principal, idOf(request), metaOf(request)))
    reply.code(201)
    return { rows }
  })

  app.post('/parts/supplier-bills/:id/lines', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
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
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'v')
    return withTenant(deps.db, principal, (tx) => threeWayMatch(tx, idOf(request)))
  })

  app.post('/parts/issue', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'e')
    const body = parse(partsIssueBody, request.body)
    return withTenant(deps.db, principal, (tx) =>
      issueLine(tx, principal, body, stockOps(deps.db, tx, principal, metaOf(request)), metaOf(request)),
    )
  })

  app.post('/parts/goods-receipt-lines/:id/return', async (request, reply) => {
    const principal = principalOf(request)
    requirePartsDesk(principal)
    const body = parse(supplierReturnCreate, request.body)
    const out = await withTenant(deps.db, principal, (tx) => returnDamaged(tx, principal, idOf(request), body, metaOf(request)))
    reply.code(201)
    return out
  })

  app.post('/parts/lines/:id/return', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'e')
    const body = parse(partsLineReturnBody, request.body)
    return withTenant(deps.db, principal, (tx) =>
      returnLine(tx, principal, idOf(request), body, stockOps(deps.db, tx, principal, metaOf(request)), metaOf(request)),
    )
  })
}
