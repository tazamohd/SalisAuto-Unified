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
 */
import { and, eq, isNull, ne } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { acceptQuotationBody, type AcceptQuotationBody } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { nextDocumentCode } from '../db/document-sequences'
import { partsNetworkOrders, partsNetworkQuotations, partsNetworkRequests } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import {
  insertOrderLines,
  quotationLinesOf,
  requestLinesOf,
  type NewOrderLine,
  type QuotationLine,
  type RequestLine,
} from '../parts-network-lines'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { assertTransition } from '../writers'

function def(key: 'partsNetworkQuotations' | 'partsNetworkOrders') {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

/** Either the ULID or the human `NQT-0001` code the design shows, the same
 *  thing every detail route in this product accepts. */
async function loadQuotation(tx: Tx, ref: string) {
  const [row] = await tx
    .select()
    .from(partsNetworkQuotations)
    .where(
      and(
        isNull(partsNetworkQuotations.deletedAt),
        ref.length === 26 ? eq(partsNetworkQuotations.id, ref) : eq(partsNetworkQuotations.code, ref),
      ),
    )
    .limit(1)
  if (!row) throw notFound('Quotation')
  return row
}

/** The next `NOR-NNNN` in the organization. The same org-wide
 *  `document_sequences` counter `writers.ts` nextPartsNetworkCode('order')
 *  draws from — both number `parts_network_orders`, so they must share one
 *  series or they collide on its `(org_id, code)` index. */
async function nextOrderCode(tx: Tx): Promise<string> {
  return nextDocumentCode(tx, 'NOR', { yearly: false })
}

/** The order lines an acceptance raises, in request-line order, each at its
 *  quotation line's price. A quantity the caller names is refused above the
 *  member's `qtyAvailable` for that line — never trimmed, so an order is not
 *  silently smaller than asked. With no quantities named, each priced line is
 *  ordered at `min(requested, available)`, which is the quotation's own total
 *  (`partsNetworkQuotationCoverage`), and a line with none available is
 *  skipped. */
function orderLinesFor(
  memberName: string,
  requestLines: readonly RequestLine[],
  priced: readonly QuotationLine[],
  body: AcceptQuotationBody,
): NewOrderLine[] {
  const pricedByLine = new Map(priced.map((line) => [line.requestLineId, line]))
  const pairs = requestLines.flatMap((requestLine) => {
    const quote = pricedByLine.get(requestLine.id)
    return quote ? [{ requestLine, quote }] : []
  })
  const field = body.lines ? 'lines' : 'qty'
  const orderLine = ({ requestLine, quote }: (typeof pairs)[number], qty: number): NewOrderLine => {
    if (qty > quote.qtyAvailable) {
      throw ruleViolated(
        `${memberName} quoted ${quote.qtyAvailable} available of ${requestLine.partName}; ${qty} cannot be ordered.`,
        field,
      )
    }
    return {
      requestLineId: requestLine.id,
      partName: requestLine.partName,
      qty,
      unitPriceHalalas: Number(quote.unitPriceHalalas),
    }
  }

  if (body.lines) {
    const wanted = new Map(body.lines.map((entry) => [entry.requestLineId, entry.qty]))
    for (const requestLineId of wanted.keys()) {
      if (!pricedByLine.has(requestLineId)) throw ruleViolated('That part line is not priced on this quotation.', 'lines')
    }
    return pairs.flatMap((pair) => {
      const qty = wanted.get(pair.requestLine.id)
      return qty === undefined ? [] : [orderLine(pair, qty)]
    })
  }
  if (body.qty !== undefined) {
    const [only] = pairs
    if (!only || pairs.length !== 1) {
      throw ruleViolated(`This quotation prices ${pairs.length} part lines; give the quantity per line.`, 'qty')
    }
    return [orderLine(only, body.qty)]
  }
  const lines = pairs.flatMap((pair) => {
    const qty = Math.min(pair.requestLine.qty, pair.quote.qtyAvailable)
    return qty > 0 ? [orderLine(pair, qty)] : []
  })
  if (lines.length === 0) {
    throw ruleViolated(`${memberName} quoted none of these parts as available; nothing can be ordered.`, 'qty')
  }
  return lines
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
      const quotation = await loadQuotation(tx, id)
      if (quotation.status !== 'pending') {
        throw ruleViolated(`Quotation ${quotation.code} is ${quotation.status} and cannot be accepted.`)
      }
      /* The message above keeps its words; the table is the one rule. */
      assertTransition('partsNetworkQuotation', quotation.status, 'accepted', { allowSame: false })

      const [req] = await tx
        .select()
        .from(partsNetworkRequests)
        .where(
          and(eq(partsNetworkRequests.id, quotation.requestId), isNull(partsNetworkRequests.deletedAt)),
        )
        .limit(1)
      if (!req) throw notFound('Network request')
      if (req.status === 'ordered' || req.status === 'closed' || req.status === 'cancelled') {
        throw ruleViolated(`Request ${req.code} is ${req.status} and is no longer being sourced.`)
      }
      assertTransition('partsNetworkRequest', req.status, 'ordered')

      /* The lines and quantities to order. Prices come from the quotation's
       * lines and every total is computed, so an accepted order cannot be
       * cheaper than quoted; the only numbers this route takes are
       * quantities. */
      const requestLines = (await requestLinesOf(tx, [req.id])).get(req.id) ?? []
      const priced = (await quotationLinesOf(tx, [quotation.id])).get(quotation.id) ?? []
      const lines = orderLinesFor(quotation.memberName, requestLines, priced, parsed.data)
      const [first] = lines
      if (!first) throw ruleViolated('Nothing can be ordered from this quotation.', 'qty')
      const now = new Date()

      const [accepted] = await tx
        .update(partsNetworkQuotations)
        .set({ status: 'accepted', acceptedAt: now, rejectedAt: null, updatedBy: principal.userId })
        .where(eq(partsNetworkQuotations.id, quotation.id))
        .returning()
      if (!accepted) throw notFound('Quotation')

      /* A request is sourced once: every other quotation still pending on it is
       * rejected in the same transaction, so two members can never both hold an
       * accepted quote for one request. */
      const rejected = await tx
        .update(partsNetworkQuotations)
        .set({ status: 'rejected', rejectedAt: now, updatedBy: principal.userId })
        .where(
          and(
            eq(partsNetworkQuotations.requestId, req.id),
            ne(partsNetworkQuotations.id, quotation.id),
            eq(partsNetworkQuotations.status, 'pending'),
            isNull(partsNetworkQuotations.deletedAt),
          ),
        )
        .returning({ id: partsNetworkQuotations.id, code: partsNetworkQuotations.code })

      await tx
        .update(partsNetworkRequests)
        .set({ status: 'ordered', orderedAt: now, updatedBy: principal.userId })
        .where(eq(partsNetworkRequests.id, req.id))

      const orderId = ulid()
      const [order] = await tx
        .insert(partsNetworkOrders)
        .values({
          id: orderId,
          orgId: principal.orgId,
          branchId: req.branchId,
          code: await nextOrderCode(tx),
          requestId: req.id,
          quotationId: quotation.id,
          memberId: quotation.memberId,
          memberName: quotation.memberName,
          /* An `outgoing` request this workshop raised becomes an order it
           * placed; an `incoming` one it answered becomes an order it fulfils. */
          direction: req.direction === 'incoming' ? 'inbound' : 'outbound',
          /* The header is the summary of the lines: line 1's part and price,
           * the quantity summed, the total of the line totals. */
          partName: first.partName,
          qty: lines.reduce((sum, l) => sum + l.qty, 0),
          unitPriceHalalas: first.unitPriceHalalas,
          totalHalalas: lines.reduce((sum, l) => sum + l.qty * l.unitPriceHalalas, 0),
          status: 'placed',
          expectedAt: parsed.data.expectedAt ?? null,
          notes: parsed.data.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!order) throw notFound('Network order')
      await insertOrderLines(tx, principal, order as Record<string, unknown>, lines)

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'parts_network_quotation',
        entityId: quotation.id,
        before: quotation as Record<string, unknown>,
        after: {
          ...(accepted as Record<string, unknown>),
          /* What else this acceptance moved, so the log carries the whole
           * transaction rather than only the row that names it. */
          rejectedQuotations: rejected.map((r) => r.code),
          orderCode: (order as Record<string, unknown>).code,
          orderLines: lines.map((l) => ({ requestLineId: l.requestLineId, qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
          requestCode: req.code,
        },
        ...metaOf(request),
      })

      return {
        quotation: await presentWithLines(tx, 'partsNetworkQuotations', principal, accepted as Record<string, unknown>),
        order: await presentWithLines(tx, 'partsNetworkOrders', principal, order as Record<string, unknown>),
        rejectedQuotationCodes: rejected.map((r) => r.code),
      }
    })

    reply.code(201)
    return result
  })
}
