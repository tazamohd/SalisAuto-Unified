/** Stock movements and reservations.
 *
 *  On-hand quantity changes only here, never by a client writing `stock`. Each
 *  movement locks the part row, re-reads the quantity, applies the invariant
 *  and writes a ledger row — so two technicians consuming the same last part
 *  cannot both succeed. The `Idempotency-Key` header is *mandatory* on
 *  movements (F-017): the body carries no natural dedupe key — no job-card
 *  line, no goods-received-note id — so an unkeyed retry would be a second
 *  receipt as far as the server could tell. Refusing the request outright
 *  beats a partial unique index on `(org_id, part_id, type, ref)`, which would
 *  wrongly refuse legitimate repeats (two partial receipts of one PO line) and
 *  protect nothing for the majority of movements that carry no ref at all.
 *
 *  A transfer writes two ledger rows in one transaction — the debit and the
 *  paired credit against the destination branch, sharing a `transferId` — so
 *  stock never leaves the organization's books (F-017). Both rows carry the
 *  *source* branch in `branch_id` (RLS lets a branch-scoped storekeeper write
 *  only into their own branch) and the destination in `to_branch_id`; the
 *  credit is the row whose delta is positive.
 *
 *  A movement is also a valuation: it posts a balanced double entry to the
 *  chart of accounts in the same transaction that writes it, so the stock
 *  ledger and the trial balance describe the same organization
 *  (`accounting/stock-posting.ts`, and the mapping doc §3). `GET
 *  /inventory/:id/movements` reports the entry each movement became.
 *
 *  Since 0137 each movement also moves a branch's shelf (`part_branch_stock`,
 *  `services/branch-stock.ts`): the ledger row's `stock_branch_id` names the
 *  shelf it moved, and a transfer's debit and credit name the source and the
 *  destination.
 *
 *  The rules live in `modules/inventory/inventory.service.ts` and the queries
 *  in `inventory.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import type { ZodType } from 'zod'
import {
  branchStockQuery,
  IDEMPOTENCY_HEADER,
  idempotencyKey as idempotencyKeySchema,
  movementCreate,
  reservationBody,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { recordTrigger } from '../ai/triggers'
import { metaOf, principalOf } from '../http/context'
import { findReplay, hashBody, recordResult } from '../http/idempotency'
import { collectionByKey } from '../registry'
import { redact, requirePermission, type RedactionRule } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { events } from '../notifications/events'
import * as inventory from '../modules/inventory/inventory.service'

const MODULE = 'inventory'

function def() {
  const found = collectionByKey('parts')
  if (!found) throw new Error('collection "parts" is not registered')
  return found
}

function parse<T>(schema: ZodType<T>, value: unknown, what: string): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? `Invalid ${what}.`, issue?.path.join('.'))
  }
  return parsed.data
}

/** The movement ledger's share of the part-cost rule: the posted value is the
 *  movement's quantity at the part's unit cost, so a role the "Part cost /
 *  margin" rule hides `costHalalas` from receives null here too, or
 *  `valuedHalalas / qty` would hand back the cost it may not see. */
const MOVEMENT_REDACTIONS: readonly RedactionRule[] = [
  { ruleField: 'Part cost / margin', rowKeys: ['valuedHalalas'] },
]

export function registerInventoryRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/inventory/:id/movement', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parse(movementCreate, request.body, 'movement')
    const { id } = request.params as { id: string }

    /* Mandatory. See the file comment: no key means a retried receipt is a
     * double receipt. */
    const rawKey = request.headers[IDEMPOTENCY_HEADER]
    const parsedKey = idempotencyKeySchema.safeParse(typeof rawKey === 'string' ? rawKey : '')
    if (!parsedKey.success) {
      throw badRequest(
        'Stock movements require an Idempotency-Key header of 8–128 characters, so a retry cannot book the movement twice.',
      )
    }
    const key = parsedKey.data
    /* Set only when this movement — not a replay of it — took the part to or
     * below its reorder point. */
    let lowStock = null as { sku: string; branchId: string | null } | null

    const outcome = await withTenant(deps.db, principal, async (tx) => {
      const endpoint = 'POST /inventory/:id/movement'
      const requestHash = hashBody({ id, body: request.body })
      const replay = await findReplay(tx, { orgId: principal.orgId, key, endpoint, requestHash })
      if (replay) return replay

      const booked = await inventory.bookMovement(deps.db, tx, principal, metaOf(request), id, input)
      lowStock = booked.lowStock
      /* AI3: the outbox row commits with the movement. Below the replay
       * return above on purpose — a replay books nothing, so it is not a new
       * event, and the first attempt's row already carries it. */
      await recordTrigger(request, tx, principal, 'part.low_stock', id)

      const body = presentRow(def(), principal, booked.updated as Record<string, unknown>)
      await recordResult(tx, { orgId: principal.orgId, key, endpoint, requestHash, status: 200, body })
      return { status: 200, body }
    })

    if (lowStock) {
      const { sku, branchId } = lowStock
      await deps.notifier?.emit(
        { orgId: principal.orgId, branchId, actorUserId: principal.userId },
        events.stockLow(sku),
        metaOf(request),
      )
    }
    reply.code(outcome.status)
    return outcome.body
  })

  /* Reservations: the writes that make `parts.reserved` real (F-017). */
  app.post('/inventory/:id/reservation', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parse(reservationBody, request.body, 'reservation')
    const { id } = request.params as { id: string }
    const updated = await withTenant(deps.db, principal, async (tx) => {
      const reserved = await inventory.reserveStock(tx, principal, id, input, metaOf(request))
      /* AI3: the outbox row commits with the reservation. */
      await recordTrigger(request, tx, principal, 'part.low_stock', id)
      return reserved
    })
    return presentRow(def(), principal, updated as Record<string, unknown>)
  })

  app.delete('/inventory/:id/reservation', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parse(reservationBody, request.body, 'release')
    const { id } = request.params as { id: string }
    const updated = await withTenant(deps.db, principal, (tx) =>
      inventory.releaseReservation(tx, principal, id, input, metaOf(request)),
    )
    return presentRow(def(), principal, updated as Record<string, unknown>)
  })

  /* The cross-branch stock view (2030-XBS). Every branch's quantity of every
   * part in the organization, to any account that may view inventory — a
   * branch-scoped storekeeper included, which is the point: "branch B has
   * three" is what lets branch A ask for them. */
  app.get('/inventory/branch-stock', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = parse(branchStockQuery, request.query, 'query')
    return withTenant(deps.db, principal, (tx) => inventory.branchStock(tx, principal, query))
  })

  app.get('/inventory/:id/movements', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    const ledger = await withTenant(deps.db, principal, (tx) => inventory.movementLedger(tx, id))
    return { rows: ledger.map((row) => redact(principal, row, MOVEMENT_REDACTIONS)) }
  })

  /* ═══════════════════════════════════════════════════════════════ reports */

  /* The stock valuation and the low-stock list — the figures the Inventory
   *  board (D-Inventory) and the Inventory Management dashboard (F-054)
   *  print.
   *
   *  Aggregated here, not in the browser (§A10). The collection endpoint caps
   *  `pageSize` at 200, so a screen summing the rows it holds reports a
   *  page's worth of stock as the whole. Both figures are SQL aggregates over
   *  every part the caller can see — under the same row-level security the
   *  collection read is subject to — so the tile and the list can never
   *  disagree about which parts are in scope. */

  app.get('/inventory/reports/valuation', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => inventory.stockValuationReport(tx, principal))
  })

  app.get('/inventory/reports/low-stock', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = (request.query ?? {}) as Record<string, unknown>
    const page = query.page === undefined ? 1 : Number(query.page)
    const pageSize = query.pageSize === undefined ? 25 : Number(query.pageSize)
    if (!Number.isInteger(page) || page < 1) {
      throw badRequest('"page" must be a positive whole number.', 'page')
    }
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200) {
      throw badRequest('"pageSize" must be between 1 and 200.', 'pageSize')
    }
    const q = typeof query.q === 'string' ? query.q.trim() : ''
    return withTenant(deps.db, principal, (tx) => inventory.lowStockReport(tx, principal, { page, pageSize, q }))
  })
}
