/** Procurement: requisitions, purchase orders and receiving (F-022).
 *
 *   - POST  /procurement/requisitions                   raise (draft)      procurement:c
 *   - PATCH /procurement/requisitions/:id               edit a draft       procurement:e
 *   - POST  /procurement/requisitions/:id/submit        submit             procurement:e
 *   - POST  /procurement/requisitions/:id/approve       approve            procurement:a
 *   - POST  /procurement/requisitions/:id/reject        reject, with why   procurement:a
 *   - GET   /procurement/requisitions/:id/workflow      approval chain     procurement:v
 *   - GET   /procurement/requisitions/:id/lines         its lines          procurement:v
 *   - POST  /procurement/purchase-orders                raise (draft)      procurement:c
 *   - PATCH /procurement/purchase-orders/:id            edit a draft       procurement:e
 *   - POST  /procurement/purchase-orders/:id/approve    approve            procurement:a
 *   - POST  /procurement/purchase-orders/:id/send       send to supplier   procurement:e
 *   - POST  /procurement/purchase-orders/:id/receive    book a receipt     procurement:e or receiving:e, and procurement:v
 *   - GET   /procurement/purchase-orders/:id/lines      its lines          procurement:v
 *
 *  This file is the HTTP layer only: it parses the request, checks the
 *  permission, opens the tenant transaction, keeps the receipt idempotent and
 *  presents the rows. The rules — lifecycle, approval ceilings and segregation
 *  of duties, `received ≤ ordered`, stock and ledger effects of a receipt —
 *  live in `modules/procurement/procurement.service.ts`, and every query in
 *  `modules/procurement/procurement.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import {
  IDEMPOTENCY_HEADER,
  idempotencyKey as idempotencyKeySchema,
  purchaseOrderApproveBody,
  purchaseOrderCreate,
  purchaseOrderReceiveBody,
  purchaseOrderSendBody,
  purchaseOrderUpdate,
  requisitionApproveBody,
  requisitionCreate,
  requisitionUpdate,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findReplay, hashBody, recordResult } from '../http/idempotency'
import * as procurement from '../modules/procurement/procurement.service'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { requireAnyPermission } from './workshop-ops/shared'

const MODULE = 'procurement'

function reqDef() {
  const found = collectionByKey('requisitions')
  if (!found) throw new Error('collection "requisitions" is not registered')
  return found
}

function poDef() {
  const found = collectionByKey('purchaseOrders')
  if (!found) throw new Error('collection "purchaseOrders" is not registered')
  return found
}

type Principal = ReturnType<typeof principalOf>

function presentRequisition(principal: Principal, row: procurement.RequisitionRow): Record<string, unknown> {
  return presentRow(reqDef(), principal, row as Record<string, unknown>) as Record<string, unknown>
}

function presentOrder(principal: Principal, row: procurement.PurchaseOrderRow): Record<string, unknown> {
  return presentRow(poDef(), principal, row as Record<string, unknown>) as Record<string, unknown>
}

export function registerProcurementRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ═══════════════════════════════════════════════════════════ requisitions */

  app.post('/procurement/requisitions', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const parsed = requisitionCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid requisition.', issue?.path.join('.'))
    }

    const row = await withTenant(deps.db, principal, (tx) =>
      procurement.createRequisition(tx, principal, parsed.data, metaOf(request)),
    )
    reply.code(201)
    return presentRequisition(principal, row)
  })

  app.patch('/procurement/requisitions/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = requisitionUpdate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid requisition.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const row = await withTenant(deps.db, principal, (tx) =>
      procurement.updateRequisition(tx, principal, id, parsed.data, metaOf(request)),
    )
    return presentRequisition(principal, row)
  })

  app.post('/procurement/requisitions/:id/submit', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }

    const { row, workflow } = await withTenant(deps.db, principal, (tx) =>
      procurement.submitRequisition(tx, principal, id, metaOf(request)),
    )
    return { ...presentRequisition(principal, row), workflow }
  })

  app.post('/procurement/requisitions/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const parsed = requisitionApproveBody.safeParse(request.body ?? {})
    if (!parsed.success) throw badRequest('Invalid approval body.')
    const { id } = request.params as { id: string }

    const { row, workflow } = await withTenant(deps.db, principal, (tx) =>
      procurement.approveRequisition(tx, principal, id, parsed.data.reason ?? null, metaOf(request)),
    )
    return { ...presentRequisition(principal, row), workflow }
  })

  app.post('/procurement/requisitions/:id/reject', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const { id } = request.params as { id: string }
    const reason = (request.body as { reason?: string } | undefined)?.reason
    if (!reason) throw badRequest('A rejection must say why.', 'reason')

    const { row, workflow } = await withTenant(deps.db, principal, (tx) =>
      procurement.rejectRequisition(tx, principal, id, reason, metaOf(request)),
    )
    return { ...presentRequisition(principal, row), workflow }
  })

  /* The approval chain for one requisition: every run it has walked, each with
   * its steps and their decisions, plus — when the organization has an active
   * definition the runner cannot read — the reason it is not executable, so a
   * screen can say "this chain does not run" rather than implying none was
   * drawn. Gated on `procurement:v`, the same grant that shows the
   * requisition: who had to sign off on a request is part of the request. */
  app.get('/procurement/requisitions/:id/workflow', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => procurement.requisitionWorkflow(tx, id))
  })

  app.get('/procurement/requisitions/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => procurement.requisitionLines(tx, id))
  })

  /* ═══════════════════════════════════════════════════════ purchase orders */

  app.post('/procurement/purchase-orders', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const parsed = purchaseOrderCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid purchase order.', issue?.path.join('.'))
    }

    const row = await withTenant(deps.db, principal, (tx) =>
      procurement.createPurchaseOrder(tx, principal, parsed.data, metaOf(request)),
    )
    reply.code(201)
    return presentOrder(principal, row)
  })

  app.patch('/procurement/purchase-orders/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = purchaseOrderUpdate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid purchase order.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const row = await withTenant(deps.db, principal, (tx) =>
      procurement.updatePurchaseOrder(tx, principal, id, parsed.data, metaOf(request)),
    )
    return presentOrder(principal, row)
  })

  app.post('/procurement/purchase-orders/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const parsed = purchaseOrderApproveBody.safeParse(request.body ?? {})
    if (!parsed.success) throw badRequest('Invalid approval body.')
    const { id } = request.params as { id: string }

    const row = await withTenant(deps.db, principal, (tx) =>
      procurement.approvePurchaseOrder(tx, principal, id, parsed.data.reason ?? null, metaOf(request)),
    )
    return presentOrder(principal, row)
  })

  /* Publishes an approved order to the supplier's portal (rules in the
   * service). `procurement:e`: the officer who edits the order sends it. */
  app.post('/procurement/purchase-orders/:id/send', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = purchaseOrderSendBody.safeParse(request.body ?? {})
    if (!parsed.success) throw badRequest('Invalid send body.')
    const { id } = request.params as { id: string }

    const row = await withTenant(deps.db, principal, (tx) =>
      procurement.sendPurchaseOrder(tx, principal, id, parsed.data.reason ?? null, metaOf(request)),
    )
    return presentOrder(principal, row)
  })

  app.post('/procurement/purchase-orders/:id/receive', async (request, reply) => {
    const principal = principalOf(request)
    /* A receipt is the storekeeper's act, not an order edit: `receiving:e`
     * books one without opening the rest of `procurement:e`. Reading the
     * order still needs `procurement:v`, which every receiving role holds. */
    requireAnyPermission(principal, [
      [MODULE, 'e'],
      ['receiving', 'e'],
    ])
    requirePermission(principal, MODULE, 'v')
    const parsed = purchaseOrderReceiveBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid receipt.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    /* Mandatory idempotency, like inventory movements: a receipt carries no
     * natural dedupe key, so a retry without one would book the quantity twice. */
    const rawKey = request.headers[IDEMPOTENCY_HEADER]
    const parsedKey = idempotencyKeySchema.safeParse(typeof rawKey === 'string' ? rawKey : '')
    if (!parsedKey.success) {
      throw badRequest(
        'Receiving requires an Idempotency-Key header of 8–128 characters, so a retry cannot book the receipt twice.',
      )
    }
    const key = parsedKey.data

    const outcome = await withTenant(deps.db, principal, async (tx) => {
      const endpoint = 'POST /procurement/purchase-orders/:id/receive'
      const requestHash = hashBody({ id, body: request.body })
      /* Before the order is read, so an idempotent retry still returns the
       * stored response even if the order has moved on since. */
      const replay = await findReplay(tx, { orgId: principal.orgId, key, endpoint, requestHash })
      if (replay) return replay

      const received = await procurement.receivePurchaseOrder(tx, principal, id, parsed.data, metaOf(request))
      const body = {
        ...presentOrder(principal, received.order),
        stocked: received.stocked,
        notStocked: received.notStocked,
        goodsReceipt: received.goodsReceipt,
      }
      await recordResult(tx, { orgId: principal.orgId, key, endpoint, requestHash, status: 200, body })
      return { status: 200, body }
    })

    reply.code(outcome.status)
    return outcome.body
  })

  app.get('/procurement/purchase-orders/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => procurement.purchaseOrderLines(tx, id))
  })
}
