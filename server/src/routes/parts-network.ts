/** Parts Network — accepting a quotation (BLK-004).
 *
 *  The one thing in this domain the generic collection router cannot do, for
 *  the same reason `canned-jobs.ts` and procurement's approvals do not go
 *  through it either: accepting a quotation is not a field write, it is four
 *  writes that have to happen together or not at all.
 *
 *  - the accepted quotation moves `pending` → `accepted`,
 *  - **every other pending quotation on the same request is rejected**, because
 *    a request is sourced once,
 *  - the request moves to `ordered`,
 *  - and the order is created with its lines (`drizzle/0155`), one per priced
 *    line ordered, each at the quotation line's unit price, and the order's
 *    total the sum of the line totals.
 *
 *  Which lines, and how many of each: with no quantities in the body, every
 *  priced line at `min(requested, available)` — the quotation's own total
 *  (`partsNetworkQuotationCoverage`) — skipping a line the member has none of.
 *  `lines` names the lines and quantities to order; `qty` is the one-quantity
 *  form for a quotation that prices one line. A quantity above the member's
 *  `qtyAvailable` for that line is refused, never trimmed. The body carries no
 *  money: prices come from the quotation, totals are computed.
 *
 *  All four run inside one `withTenant` transaction together with the audit
 *  write, so a failure anywhere leaves no half-accepted request behind and the
 *  audit log never records an acceptance that did not happen. A plain `PATCH`
 *  could set `status: 'accepted'` and leave the siblings pending, the request
 *  `quoted` and no order anywhere, which is why the contract's
 *  `partsNetworkQuotationUpdate` omits `accepted` from the statuses it accepts.
 *
 *  Gated on `network:a` — placing an order against a quotation commits money,
 *  so it takes approval authority on the module, not merely the `e` that edits
 *  a row. Under the enforced matrix that is `owner`, `procurement` and `test`:
 *  `manager` and `parts` may maintain the directory and send requests but not
 *  commit the order, `supplier` may quote but not accept, and `technician`
 *  holds nothing on `network` at all.
 *
 *  Nothing here crosses the tenant boundary. Every row read or written is
 *  reached through `withTenant`, so RLS confines all of it to the caller's own
 *  organization; a quotation id from another tenant is a 404, not a 403.
 *
 *  The rules live in `modules/parts-network/parts-network.service.ts` and the
 *  queries in its repository; this file parses, checks the grant and presents.
 */
import type { FastifyInstance } from 'fastify'
import { acceptQuotationBody } from '@salis/contract'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import * as partsNetwork from '../modules/parts-network/parts-network.service'

function def(key: 'partsNetworkQuotations' | 'partsNetworkOrders') {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

/** A written row with the lines a read carries (the collection's `augment`),
 *  so the response has the shape `GET` returns. */
async function presentWithLines(
  tx: Tx,
  key: 'partsNetworkQuotations' | 'partsNetworkOrders',
  principal: Principal,
  row: Record<string, unknown>,
) {
  const found = def(key)
  const [augmented] = found.augment ? await found.augment(tx, [row]) : [row]
  return presentRow(found, principal, (augmented ?? row) as Record<string, unknown>)
}

export function registerPartsNetworkRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/parts-network/quotations/:id/accept', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'network', 'a')
    const parsed = acceptQuotationBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid acceptance.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const result = await withTenant(deps.db, principal, async (tx) => {
      const { accepted, order, rejectedQuotationCodes } = await partsNetwork.acceptQuotation(
        tx,
        principal,
        id,
        parsed.data,
        metaOf(request),
      )
      return {
        quotation: await presentWithLines(tx, 'partsNetworkQuotations', principal, accepted as Record<string, unknown>),
        order: await presentWithLines(tx, 'partsNetworkOrders', principal, order as Record<string, unknown>),
        rejectedQuotationCodes,
      }
    })

    reply.code(201)
    return result
  })
}
