/** Parts Network's rules for accepting a quotation (BLK-004): which lines and
 *  quantities are ordered, and the four writes that must happen together —
 *  the quotation accepted, its pending siblings rejected, the request ordered,
 *  and the order raised with its lines — plus the audit row.
 *
 *  `acceptQuotation` takes the caller's `tx` (opened by `withTenant()` in the
 *  route), so all of it commits or none of it does. Queries live in
 *  `parts-network.repository.ts`; line reads and writes in
 *  `parts-network-lines.ts`. The grant (`network:a`) is checked by the route,
 *  and the route presents the rows this returns; the "why" is written at the
 *  top of `routes/parts-network.ts`.
 */
import { ulid } from 'ulid'
import type { AcceptQuotationBody } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound, ruleViolated } from '../../http/errors'
import {
  insertOrderLines,
  quotationLinesOf,
  requestLinesOf,
  type NewOrderLine,
  type QuotationLine,
  type RequestLine,
} from '../../parts-network-lines'
import { assertTransition } from '../../writers/writers'
import * as repo from './parts-network.repository'
import type { OrderRow, QuotationRow } from './parts-network.repository'

export type { OrderRow, QuotationRow } from './parts-network.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Either the ULID or the human `NQT-0001` code the design shows, the same
 *  thing every detail route in this product accepts. */
async function loadQuotation(tx: Tx, ref: string): Promise<QuotationRow> {
  const row = await repo.findQuotationByRef(tx, ref)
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

/** Accepts a pending quotation: rejects its pending siblings, moves the
 *  request to `ordered`, raises the order with its lines, and audits the
 *  whole of it on the quotation. Returns the rows the route presents. */
export async function acceptQuotation(
  tx: Tx,
  principal: Principal,
  ref: string,
  body: AcceptQuotationBody,
  meta: AuditMeta = {},
): Promise<{ accepted: QuotationRow; order: OrderRow; rejectedQuotationCodes: string[] }> {
  const quotation = await loadQuotation(tx, ref)
  if (quotation.status !== 'pending') {
    throw ruleViolated(`Quotation ${quotation.code} is ${quotation.status} and cannot be accepted.`)
  }
  /* The message above keeps its words; the table is the one rule. */
  assertTransition('partsNetworkQuotation', quotation.status, 'accepted', { allowSame: false })

  const req = await repo.findRequest(tx, quotation.requestId)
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
  const lines = orderLinesFor(quotation.memberName, requestLines, priced, body)
  const [first] = lines
  if (!first) throw ruleViolated('Nothing can be ordered from this quotation.', 'qty')
  const now = new Date()

  const accepted = await repo.markQuotationAccepted(tx, quotation.id, now, principal.userId)
  if (!accepted) throw notFound('Quotation')

  /* A request is sourced once: every other quotation still pending on it is
   * rejected in the same transaction, so two members can never both hold an
   * accepted quote for one request. */
  const rejected = await repo.rejectOtherPendingQuotations(tx, req.id, quotation.id, now, principal.userId)

  await repo.markRequestOrdered(tx, req.id, now, principal.userId)

  const orderId = ulid()
  const order = await repo.insertOrder(tx, {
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
    expectedAt: body.expectedAt ?? null,
    notes: body.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  } as never)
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
    ...meta,
  })

  return { accepted, order, rejectedQuotationCodes: rejected.map((r) => r.code) }
}
