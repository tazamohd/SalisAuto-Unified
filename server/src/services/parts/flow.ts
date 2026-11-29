/** The spare parts flow (C4, HANDOFF §7, screens P1–P3).
 *
 *    request ─ stock check ─┬─ in stock: reserved ─────────────────────────┐
 *                           └─ RFQ → supplier quotes → storekeeper's pick ─┤
 *    send to customer (sale prices, valid to the end of the local day) ────┤
 *    customer approves / rejects-or-modifies ──────────────────────────────┤
 *    PO for the non-stock lines → GRN (ok / damaged) → 3-way match ────────┤
 *    issue to the job card (reserved · this receipt · waiting replacement) ┘
 *    returns: unused → stock or supplier; damaged on arrival → supplier,
 *    with an EXPECTED supplier credit note.
 *
 *  Lines are `job_part_requests` rows (GL-05), which stay price-free; the sale
 *  price and the pick are `parts_line_prices`. What a customer is shown is
 *  built by `presentOffer`, which reads no cost column at all. The supplier
 *  pick suggestion is `suggestSupplierQuote`'s, returned as a suggestion and
 *  never applied: a pick is `pickQuote`, a named person's act.
 *
 *  Everything runs inside the caller's `withTenant` transaction. */
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  PARTS_FLOW_MESSAGES,
  type GoodsReceipt,
  type PartsCustomerDecisionBody,
  type PartsCustomerOffer,
  type PartsIssueBody,
  type PartsLineReturnBody,
  type PartsLineState,
  type PartsRequest,
  type PartsRequestCreate,
  type PartsRequestLine,
  type PartsRequestStatus,
  type PartKind,
  type PartsRfq,
  type QuotePickBody,
  type RfqCreate,
  type SupplierInvoiceLinesBody,
  type SupplierQuoteInput,
  type SupplierReturn,
  type SupplierReturnCreate,
  type ThreeWayMatch,
  type PartsFlowMessageKey,
} from '@salis/contract'
import {
  expectedCreditHalalas,
  matchLine,
  matchStatus,
  partsOfferTotals,
  partsPriceExpired,
  partsStep,
  purchaseOrderTotals,
  saleUnitFromCost,
  suggestSupplierQuote,
} from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import { orgTimeZone } from '../../db/org-timezone'
import {
  estimates,
  goodsReceiptLines,
  goodsReceipts,
  jobCards,
  jobPartRequests,
  orgSettings,
  partsCustomerApprovals,
  partsLinePrices,
  parts,
  partsRequests,
  purchaseOrderLines,
  purchaseOrders,
  rfqSuppliers,
  rfqs,
  supplierBills,
  supplierCreditNotesExpected,
  supplierInvoiceLines,
  supplierQuotes,
  supplierReturns,
  suppliers,
  technicians,
} from '../../db/schema'
import { applyTenantContext, systemPrincipal, type Principal, type Tx } from '../../db/tenant'
import { ApiError, badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import type { RequestMeta } from '../../http/context'
import { requireDifferentApprover } from '../../security/permissions'
import { iso } from '../../routes/portal'
import { createSupplement, listVersions } from '../jobcore/versions'

type LineRow = typeof jobPartRequests.$inferSelect
type PriceRow = typeof partsLinePrices.$inferSelect
type RequestRow = typeof partsRequests.$inferSelect
type Meta = Partial<RequestMeta>

/** The org decision that holds the parts markup, in basis points. No default. */
export const PARTS_MARKUP_KEY = 'inventory.partsMarkupBps' as const

/** The stock / reservation writers live with the inventory routes; the flow
 *  takes them as a dependency so this service imports no route module that
 *  imports it back. */
export interface StockOps {
  hold(ref: string, qty: number, action: 'reserve' | 'release', why: { ref: string; reason: string }): Promise<void>
  move(
    ref: string,
    input: { type: 'out' | 'return'; qty: number; ref: string; reason: string; fromReservation?: boolean },
  ): Promise<{ movementId: string; partId: string; sku: string }>
}

function refusal(key: PartsFlowMessageKey, field?: string): ApiError {
  const messages = PARTS_FLOW_MESSAGES[key]
  return new ApiError('rule_violated', messages.en, { field, messages: { en: messages.en, ar: messages.ar } })
}

/* ───────────────────────────────────────────────────────────── loading */

async function lockRequest(tx: Tx, id: string): Promise<RequestRow> {
  const [row] = await tx
    .select()
    .from(partsRequests)
    .where(and(isNull(partsRequests.deletedAt), sql`(${partsRequests.id} = ${id} or ${partsRequests.code} = ${id})`))
    .limit(1)
    .for('update')
  if (!row) throw notFound('Parts request')
  return row
}

async function linesOf(tx: Tx, requestId: string): Promise<LineRow[]> {
  return tx
    .select()
    .from(jobPartRequests)
    .where(and(eq(jobPartRequests.partsRequestId, requestId), isNull(jobPartRequests.deletedAt)))
    .orderBy(asc(jobPartRequests.createdAt), asc(jobPartRequests.id))
}

async function pricesOf(tx: Tx, requestId: string): Promise<Map<string, PriceRow>> {
  const rows = await tx
    .select()
    .from(partsLinePrices)
    .where(and(eq(partsLinePrices.partsRequestId, requestId), isNull(partsLinePrices.deletedAt)))
  return new Map(rows.map((r) => [r.jobPartRequestId, r]))
}

async function lockLine(tx: Tx, lineId: string): Promise<LineRow> {
  const [row] = await tx
    .select()
    .from(jobPartRequests)
    .where(and(eq(jobPartRequests.id, lineId), isNull(jobPartRequests.deletedAt)))
    .limit(1)
    .for('update')
  if (!row || !row.partsRequestId) throw notFound('Parts request line')
  return row
}

function stateOf(line: LineRow): PartsLineState {
  return line.flowState as PartsLineState
}

async function setState(tx: Tx, principal: Principal, line: LineRow, patch: Partial<LineRow>): Promise<LineRow> {
  const [after] = await tx
    .update(jobPartRequests)
    .set({ ...patch, updatedBy: principal.userId } as never)
    .where(and(eq(jobPartRequests.id, line.id), eq(jobPartRequests.version, line.version)))
    .returning()
  if (!after) throw conflict('This parts request line changed since it was loaded.')
  return after
}

async function rfqViews(tx: Tx, lineIds: readonly string[]): Promise<Map<string, PartsRfq>> {
  const out = new Map<string, PartsRfq>()
  if (lineIds.length === 0) return out
  const rfqRows = await tx
    .select()
    .from(rfqs)
    .where(and(inArray(rfqs.jobPartRequestId, [...lineIds]), isNull(rfqs.deletedAt)))
  if (rfqRows.length === 0) return out
  const rfqIds = rfqRows.map((r) => r.id)
  const invited = await tx.select().from(rfqSuppliers).where(inArray(rfqSuppliers.rfqId, rfqIds))
  const quotes = await tx
    .select({ q: supplierQuotes, supplierName: suppliers.name })
    .from(supplierQuotes)
    .leftJoin(suppliers, eq(suppliers.id, supplierQuotes.supplierId))
    .where(and(inArray(supplierQuotes.rfqId, rfqIds), isNull(supplierQuotes.deletedAt)))
    .orderBy(asc(supplierQuotes.id))
  for (const rfq of rfqRows) {
    const own = quotes.filter((x) => x.q.rfqId === rfq.id)
    out.set(rfq.jobPartRequestId, {
      id: rfq.id,
      code: rfq.code,
      supplierIds: invited.filter((i) => i.rfqId === rfq.id).map((i) => i.supplierId),
      quotes: own.map(({ q, supplierName }) => ({
        id: q.id,
        rfqId: q.rfqId,
        supplierId: q.supplierId,
        supplierName: supplierName ?? '',
        partKind: q.partKind as PartKind,
        unitCostHalalas: Number(q.unitCostHalalas),
        etaDays: q.etaDays,
        note: q.note,
        recordedAt: iso(q.createdAt) ?? '',
      })),
      suggestion: suggestSupplierQuote(
        own.map(({ q }) => ({
          id: q.id,
          partKind: q.partKind as PartKind,
          unitCostHalalas: Number(q.unitCostHalalas),
          etaDays: q.etaDays,
        })),
      ),
    })
  }
  return out
}

/** The parts desk's view (staff; carries supplier cost). */
export async function loadPartsRequest(tx: Tx, id: string): Promise<PartsRequest> {
  const [row] = await tx
    .select()
    .from(partsRequests)
    .where(and(isNull(partsRequests.deletedAt), sql`(${partsRequests.id} = ${id} or ${partsRequests.code} = ${id})`))
    .limit(1)
  if (!row) throw notFound('Parts request')
  const lines = await linesOf(tx, row.id)
  const prices = await pricesOf(tx, row.id)
  const rfqByLine = await rfqViews(
    tx,
    lines.map((l) => l.id),
  )
  const presented: PartsRequestLine[] = lines.map((l) => {
    const price = prices.get(l.id)
    return {
      id: l.id,
      code: l.code,
      partSku: l.partSku ?? '',
      partId: l.partId,
      description: l.description,
      qty: l.qty,
      onHandAtRequest: l.onHandAtRequest ?? 0,
      state: stateOf(l),
      status: l.status,
      saleUnitHalalas: price?.saleUnitHalalas == null ? null : Number(price.saleUnitHalalas),
      chosenQuoteId: price?.chosenQuoteId ?? null,
      chosenBy: price?.chosenBy ?? null,
      chosenAt: iso(price?.chosenAt),
      purchaseOrderLineId: l.purchaseOrderLineId,
      rfq: rfqByLine.get(l.id) ?? null,
    }
  })
  return {
    id: row.id,
    code: row.code,
    jobCardId: row.jobCardId,
    jobCode: row.jobCode,
    vehicleLabel: row.vehicleLabel,
    status: row.status as PartsRequestStatus,
    step: partsStep(
      row.status as PartsRequestStatus,
      presented.map((l) => l.state),
    ),
    markupBps: row.markupBps,
    sentAt: iso(row.sentAt),
    priceValidUntil: iso(row.priceValidUntil),
    keepOldParts: row.keepOldParts,
    lines: presented,
    totals:
      row.totalHalalas === null
        ? null
        : {
            subtotalHalalas: Number(row.subtotalHalalas),
            vatHalalas: Number(row.vatHalalas),
            totalHalalas: Number(row.totalHalalas),
          },
  }
}

/* ───────────────────────────────────────────── 1. request + stock check */

export async function createPartsRequest(
  tx: Tx,
  principal: Principal,
  body: PartsRequestCreate,
  stock: StockOps,
  meta: Meta,
): Promise<PartsRequest> {
  const [job] = await tx
    .select()
    .from(jobCards)
    .where(and(eq(jobCards.id, body.jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
  if (!job) throw notFound('Job card')
  if (job.status === 'delivered' || job.status === 'cancelled') {
    throw ruleViolated(`Job card ${job.code} is ${job.status}; it needs no more parts.`, 'jobCardId')
  }

  const requestId = ulid()
  const code = await nextDocumentCode(tx, 'PR', { yearly: true })
  await tx.insert(partsRequests).values({
    id: requestId,
    orgId: principal.orgId,
    branchId: job.branchId,
    code,
    jobCardId: job.id,
    jobCode: job.code,
    vehicleLabel: job.vehicleLabel,
    reason: body.reason,
    requestedBy: principal.userId,
    status: 'open',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  for (const input of body.lines) {
    /* The stock check reads the catalogue under the caller's RLS. */
    const [part] = await tx
      .select()
      .from(parts)
      .where(and(eq(parts.sku, input.partSku), isNull(parts.deletedAt)))
      .limit(1)
    if (!part) throw refusal('notInCatalog', 'lines.partSku')
    const available = part.onHand - part.reserved
    const inStock = available >= input.qty
    const lineId = ulid()
    await tx.insert(jobPartRequests).values({
      id: lineId,
      orgId: principal.orgId,
      branchId: job.branchId,
      code: `${code}-${String(body.lines.indexOf(input) + 1).padStart(2, '0')}`,
      jobCardId: job.id,
      jobCode: job.code,
      vehicleLabel: job.vehicleLabel,
      technicianName: '',
      requestedBy: principal.userId,
      description: input.description,
      partSku: part.sku,
      qty: input.qty,
      reason: body.reason,
      status: 'requested',
      partsRequestId: requestId,
      partId: part.id,
      onHandAtRequest: available,
      flowState: inStock ? 'reserved' : 'rfq',
      reservedQty: inStock ? input.qty : 0,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    await tx.insert(partsLinePrices).values({
      id: ulid(),
      orgId: principal.orgId,
      branchId: job.branchId,
      partsRequestId: requestId,
      jobPartRequestId: lineId,
      source: inStock ? 'stock' : 'supplier',
      /* A stock part sells at its catalogue price; a supplier part is priced
       * when it is sent, from the picked quote and the markup. */
      saleUnitHalalas: inStock ? Number(part.priceHalalas) : null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    if (inStock) {
      await stock.hold(part.id, input.qty, 'reserve', { ref: code, reason: `Parts request ${code} for job ${job.code}` })
    }
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'parts_request',
    entityId: requestId,
    after: { code, jobCardId: job.id, lines: body.lines.length },
    reason: body.reason,
    ...meta,
  })
  return loadPartsRequest(tx, requestId)
}

/* ──────────────────────────────────────────────── 2. RFQ, quotes, pick */

function requireOpen(row: RequestRow): void {
  if (row.status !== 'open') {
    throw ruleViolated(`Parts request ${row.code} is ${row.status}; quotes and picks are made before it is sent.`, 'status')
  }
}

export async function createRfq(tx: Tx, principal: Principal, lineId: string, body: RfqCreate, meta: Meta): Promise<PartsRequest> {
  const line = await lockLine(tx, lineId)
  const request = await lockRequest(tx, line.partsRequestId!)
  requireOpen(request)
  if (stateOf(line) !== 'rfq') throw ruleViolated('Only a line that is not in stock goes out for quotes.', 'lineId')
  const ids = [...new Set(body.supplierIds)]
  const found = await tx
    .select({ id: suppliers.id })
    .from(suppliers)
    .where(and(inArray(suppliers.id, ids), isNull(suppliers.deletedAt)))
  if (found.length !== ids.length) throw notFound('Supplier')

  const [existing] = await tx
    .select()
    .from(rfqs)
    .where(and(eq(rfqs.jobPartRequestId, line.id), isNull(rfqs.deletedAt)))
    .limit(1)
  let rfqId = existing?.id
  if (!rfqId) {
    rfqId = ulid()
    await tx.insert(rfqs).values({
      id: rfqId,
      orgId: principal.orgId,
      branchId: line.branchId,
      code: await nextDocumentCode(tx, 'RFQ', { yearly: true }),
      partsRequestId: request.id,
      jobPartRequestId: line.id,
      status: 'open',
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }
  await tx
    .insert(rfqSuppliers)
    .values(
      ids.map((supplierId) => ({
        id: ulid(),
        orgId: principal.orgId,
        branchId: line.branchId,
        rfqId: rfqId!,
        supplierId,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })),
    )
    .onConflictDoNothing()
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'rfq',
    entityId: rfqId,
    after: { lineId: line.id, supplierIds: ids },
    ...meta,
  })
  return loadPartsRequest(tx, request.id)
}

export async function recordQuote(
  tx: Tx,
  principal: Principal,
  rfqId: string,
  body: SupplierQuoteInput,
  meta: Meta,
): Promise<PartsRequest> {
  const [rfq] = await tx
    .select()
    .from(rfqs)
    .where(and(eq(rfqs.id, rfqId), isNull(rfqs.deletedAt)))
    .limit(1)
  if (!rfq) throw notFound('RFQ')
  const request = await lockRequest(tx, rfq.partsRequestId)
  requireOpen(request)
  const [invited] = await tx
    .select()
    .from(rfqSuppliers)
    .where(and(eq(rfqSuppliers.rfqId, rfq.id), eq(rfqSuppliers.supplierId, body.supplierId)))
    .limit(1)
  if (!invited) throw ruleViolated('This supplier was not asked to quote on this RFQ.', 'supplierId')
  const [already] = await tx
    .select({ id: supplierQuotes.id })
    .from(supplierQuotes)
    .where(and(eq(supplierQuotes.rfqId, rfq.id), eq(supplierQuotes.supplierId, body.supplierId), isNull(supplierQuotes.deletedAt)))
    .limit(1)
  if (already) throw conflict('This supplier has already quoted on this RFQ.')
  const id = ulid()
  await tx.insert(supplierQuotes).values({
    id,
    orgId: principal.orgId,
    branchId: rfq.branchId,
    rfqId: rfq.id,
    supplierId: body.supplierId,
    partKind: body.partKind,
    unitCostHalalas: body.unitCostHalalas,
    etaDays: body.etaDays,
    note: body.note ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'supplier_quote',
    entityId: id,
    after: { rfqId: rfq.id, supplierId: body.supplierId, partKind: body.partKind, etaDays: body.etaDays },
    ...meta,
  })
  return loadPartsRequest(tx, request.id)
}

/** The storekeeper's pick. Never automatic: the suggestion is only shown. */
export async function pickQuote(
  tx: Tx,
  principal: Principal,
  lineId: string,
  body: QuotePickBody,
  meta: Meta,
): Promise<PartsRequest> {
  const line = await lockLine(tx, lineId)
  const request = await lockRequest(tx, line.partsRequestId!)
  requireOpen(request)
  const state = stateOf(line)
  if (state !== 'rfq' && state !== 'picked') throw ruleViolated('Only a line out for quotes takes a supplier pick.', 'lineId')
  const [quote] = await tx
    .select({ q: supplierQuotes })
    .from(supplierQuotes)
    .innerJoin(rfqs, eq(rfqs.id, supplierQuotes.rfqId))
    .where(and(eq(supplierQuotes.id, body.quoteId), eq(rfqs.jobPartRequestId, line.id), isNull(supplierQuotes.deletedAt)))
    .limit(1)
  if (!quote) throw notFound('Supplier quote')
  await tx
    .update(partsLinePrices)
    .set({ chosenQuoteId: quote.q.id, chosenBy: principal.userId, chosenAt: sql`now()`, updatedBy: principal.userId } as never)
    .where(eq(partsLinePrices.jobPartRequestId, line.id))
  await setState(tx, principal, line, { flowState: 'picked' })
  await writeAudit(tx, {
    actor: principal,
    action: 'assign',
    entity: 'job_part_request',
    entityId: line.id,
    after: { quoteId: quote.q.id, supplierId: quote.q.supplierId },
    ...meta,
  })
  return loadPartsRequest(tx, request.id)
}

/* ───────────────────────────────────────────────── 3. send to customer */

/** End of the branch's local day, from its own time zone setting, else the
 *  organization's. */
async function endOfLocalDay(tx: Tx, orgId: string, branchId: string | null): Promise<Date> {
  let zone: string | null = null
  if (branchId) {
    const [row] = await tx
      .select({ timezone: orgSettings.timezone })
      .from(orgSettings)
      .where(and(eq(orgSettings.orgId, orgId), eq(orgSettings.branchId, branchId), isNull(orgSettings.deletedAt)))
      .limit(1)
    zone = row?.timezone ?? null
  }
  zone = zone ?? (await orgTimeZone(tx, orgId))
  const [row] = (await tx.execute(
    sql`select ((date_trunc('day', now() at time zone ${zone}) + interval '1 day' - interval '1 millisecond') at time zone ${zone}) as until`,
  )) as unknown as Array<{ until: string | Date }>
  return new Date(row!.until)
}

export async function sendToCustomer(tx: Tx, principal: Principal, id: string, markupBps: number | null, meta: Meta): Promise<PartsRequest> {
  const request = await lockRequest(tx, id)
  const resend = request.status === 'sent_to_customer' && partsPriceExpired(request.priceValidUntil, new Date())
  if (request.status !== 'open' && !resend) {
    throw ruleViolated(`Parts request ${request.code} is ${request.status}.`, 'status')
  }
  if (markupBps === null) throw refusal('markupUnset', 'markupBps')

  const lines = (await linesOf(tx, request.id)).filter((l) => stateOf(l) !== 'declined')
  const prices = await pricesOf(tx, request.id)
  const priced: { qty: number; saleUnitHalalas: number }[] = []
  for (const line of lines) {
    const price = prices.get(line.id)!
    if (price.source === 'stock') {
      priced.push({ qty: line.qty, saleUnitHalalas: Number(price.saleUnitHalalas) })
      continue
    }
    if (stateOf(line) !== 'picked' || !price.chosenQuoteId) throw refusal('unpricedLines', 'lines')
    const [quote] = await tx.select().from(supplierQuotes).where(eq(supplierQuotes.id, price.chosenQuoteId)).limit(1)
    const sale = saleUnitFromCost(Number(quote!.unitCostHalalas), markupBps)
    await tx
      .update(partsLinePrices)
      .set({ saleUnitHalalas: sale, updatedBy: principal.userId })
      .where(eq(partsLinePrices.id, price.id))
    priced.push({ qty: line.qty, saleUnitHalalas: sale })
  }
  if (priced.length === 0) throw ruleViolated('This parts request has no line to send.', 'lines')
  const totals = partsOfferTotals(priced)
  const until = await endOfLocalDay(tx, principal.orgId, request.branchId)
  await tx
    .update(partsRequests)
    .set({
      status: 'sent_to_customer',
      markupBps,
      sentAt: sql`now()`,
      sentBy: principal.userId,
      priceValidUntil: until,
      subtotalHalalas: totals.subtotalHalalas,
      vatHalalas: totals.vatHalalas,
      totalHalalas: totals.totalHalalas,
      updatedBy: principal.userId,
    })
    .where(eq(partsRequests.id, request.id))
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'parts_request',
    entityId: request.id,
    before: { status: request.status },
    after: { status: 'sent_to_customer', totalHalalas: totals.totalHalalas, priceValidUntil: until.toISOString() },
    ...meta,
  })
  return loadPartsRequest(tx, request.id)
}

/* ───────────────────────────────────────── 4. what the customer sees */

/** The customer-facing view. It selects sale prices, quantities and the
 *  picked quote's kind and ETA — never a cost, a supplier or the markup. */
async function presentOffer(tx: Tx, row: RequestRow): Promise<PartsCustomerOffer> {
  const lines = await linesOf(tx, row.id)
  const prices = await pricesOf(tx, row.id)
  const chosenIds = [...prices.values()].map((p) => p.chosenQuoteId).filter((v): v is string => v !== null)
  const kinds = chosenIds.length
    ? await tx
        .select({ id: supplierQuotes.id, partKind: supplierQuotes.partKind, etaDays: supplierQuotes.etaDays })
        .from(supplierQuotes)
        .where(inArray(supplierQuotes.id, chosenIds))
    : []
  const kindById = new Map(kinds.map((k) => [k.id, k]))
  const offered = lines.map((l) => {
    const price = prices.get(l.id)
    const chosen = price?.chosenQuoteId ? kindById.get(price.chosenQuoteId) : undefined
    const sale = price?.saleUnitHalalas == null ? 0 : Number(price.saleUnitHalalas)
    return {
      lineId: l.id,
      description: l.description,
      partSku: l.partSku ?? '',
      qty: l.qty,
      source: (price?.source ?? 'supplier') as 'stock' | 'supplier',
      partKind: (chosen?.partKind ?? null) as PartKind | null,
      etaDays: chosen?.etaDays ?? (price?.source === 'stock' ? 0 : null),
      saleUnitHalalas: sale,
      lineTotalHalalas: sale * l.qty,
      state: stateOf(l),
    }
  })
  return {
    id: row.id,
    code: row.code,
    jobCode: row.jobCode,
    vehicleLabel: row.vehicleLabel,
    status: row.status as PartsRequestStatus,
    priceValidUntil: iso(row.priceValidUntil),
    expired: row.status === 'sent_to_customer' && partsPriceExpired(row.priceValidUntil, new Date()),
    keepOldParts: row.keepOldParts,
    lines: offered,
    totals: {
      subtotalHalalas: Number(row.subtotalHalalas ?? 0),
      vatHalalas: Number(row.vatHalalas ?? 0),
      totalHalalas: Number(row.totalHalalas ?? 0),
    },
  }
}

/** A self-scoped customer reads only requests on their own jobs: resolved
 *  under their own RLS, then read under a system hand-off (`parts_requests`
 *  denies `self`), and restored afterwards. */
async function asCustomer<T>(tx: Tx, principal: Principal, id: string, work: (row: RequestRow) => Promise<T>): Promise<T> {
  if (principal.scope !== 'self') {
    const [row] = await tx
      .select()
      .from(partsRequests)
      .where(and(isNull(partsRequests.deletedAt), sql`(${partsRequests.id} = ${id} or ${partsRequests.code} = ${id})`))
      .limit(1)
    if (!row) throw notFound('Parts request')
    return work(row)
  }
  const own = (await tx.execute(sql`select id from customers where deleted_at is null limit 2`)) as unknown as Array<{ id: string }>
  if (own.length !== 1) throw notFound('Parts request')
  const customerId = own[0]!.id
  await applyTenantContext(tx, systemPrincipal(principal.orgId, 'customer-portal'))
  try {
    const [row] = await tx
      .select({ r: partsRequests, customerId: jobCards.customerId })
      .from(partsRequests)
      .innerJoin(jobCards, eq(jobCards.id, partsRequests.jobCardId))
      .where(and(isNull(partsRequests.deletedAt), sql`(${partsRequests.id} = ${id} or ${partsRequests.code} = ${id})`))
      .limit(1)
    /* Another customer's request is the same 404 as a missing one. */
    if (!row || row.customerId !== customerId || row.r.status === 'open') throw notFound('Parts request')
    return await work(row.r)
  } finally {
    await applyTenantContext(tx, principal)
  }
}

export async function customerOffer(tx: Tx, principal: Principal, id: string): Promise<PartsCustomerOffer> {
  return asCustomer(tx, principal, id, (row) => presentOffer(tx, row))
}

export interface DecisionResult {
  offer: PartsCustomerOffer
  /** The supplementary estimate version the approved parts became, when the
   *  job's estimate was already decided. It needs its own payer approval. */
  estimateVersionId: string | null
}

export async function decideOffer(
  tx: Tx,
  principal: Principal,
  id: string,
  body: PartsCustomerDecisionBody,
  stock: StockOps | null,
  meta: Meta,
): Promise<DecisionResult> {
  const channel = principal.scope === 'self' ? 'portal' : 'app'
  return asCustomer(tx, principal, id, async (found) => {
    const request = await lockRequest(tx, found.id)
    if (request.status !== 'sent_to_customer') {
      throw conflict(`Parts request ${request.code} is ${request.status}; it is not waiting for the customer.`)
    }
    /* Enforced here, at the moment of the decision, against the database's
     * clock — never the caller's. */
    if (partsPriceExpired(request.priceValidUntil, new Date())) throw refusal('priceExpired', 'priceValidUntil')
    if (channel === 'app') requireDifferentApprover(principal, request.requestedBy)

    const lines = (await linesOf(tx, request.id)).filter((l) => stateOf(l) !== 'declined')
    const prices = await pricesOf(tx, request.id)
    const known = new Set(lines.map((l) => l.id))
    for (const lineId of body.lineIds ?? []) if (!known.has(lineId)) throw notFound('Parts request line')
    const approvedIds =
      body.decision === 'reject' ? new Set<string>() : new Set(body.lineIds ?? lines.map((l) => l.id))
    const approved = lines.filter((l) => approvedIds.has(l.id))
    const declined = lines.filter((l) => !approvedIds.has(l.id))
    const totals = partsOfferTotals(
      approved.map((l) => ({ qty: l.qty, saleUnitHalalas: Number(prices.get(l.id)!.saleUnitHalalas ?? 0) })),
    )

    for (const line of approved) {
      await setState(tx, principal, line, {
        status: 'approved',
        decidedBy: principal.userId,
        decidedAt: sql`now()` as never,
        decisionNote: body.note ?? null,
      })
    }
    for (const line of declined) {
      await setState(tx, principal, line, {
        status: 'declined',
        flowState: 'declined',
        decidedBy: principal.userId,
        decidedAt: sql`now()` as never,
        decisionNote: body.note?.trim() || 'Declined by the customer.',
        reservedQty: 0,
      })
    }
    /* A declined stock line gives its shelf reservation back. Released under
     * the system hand-off for a portal decision: `parts` is staff data. */
    const toRelease = declined.filter((l) => l.reservedQty > 0 && l.partId)
    for (const line of toRelease) {
      if (stock) {
        await stock.hold(line.partId!, line.reservedQty, 'release', { ref: request.code, reason: 'Declined by the customer' })
      } else {
        await tx
          .update(parts)
          .set({ reserved: sql`${parts.reserved} - ${line.reservedQty}` })
          .where(eq(parts.id, line.partId!))
      }
    }

    const decision = approved.length > 0 ? 'approved' : 'rejected'
    await tx.insert(partsCustomerApprovals).values({
      id: ulid(),
      orgId: request.orgId,
      branchId: request.branchId,
      partsRequestId: request.id,
      decision,
      approvedLineIds: approved.map((l) => l.id),
      declinedLineIds: declined.map((l) => l.id),
      keepOldParts: body.keepOldParts,
      userId: principal.userId,
      channel,
      subtotalHalalas: totals.subtotalHalalas,
      vatHalalas: totals.vatHalalas,
      totalHalalas: totals.totalHalalas,
      note: body.note ?? null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    await tx
      .update(partsRequests)
      .set({
        status: decision === 'approved' ? 'customer_approved' : 'customer_rejected',
        keepOldParts: body.keepOldParts,
        decidedAt: sql`now()`,
        decidedBy: principal.userId,
        subtotalHalalas: totals.subtotalHalalas,
        vatHalalas: totals.vatHalalas,
        totalHalalas: totals.totalHalalas,
        updatedBy: principal.userId,
      })
      .where(eq(partsRequests.id, request.id))

    const estimateVersionId =
      approved.length > 0
        ? await toSupplement(tx, principal, request, approved, prices, meta)
        : null

    await writeAudit(tx, {
      actor: principal,
      action: decision === 'approved' ? 'approve' : 'reject',
      entity: 'parts_request',
      entityId: request.id,
      before: { status: request.status },
      after: {
        approved: approved.map((l) => l.id),
        declined: declined.map((l) => l.id),
        keepOldParts: body.keepOldParts,
        channel,
        totalHalalas: totals.totalHalalas,
        estimateVersionId,
      },
      reason: body.note ?? null,
      ...meta,
    })
    const [after] = await tx.select().from(partsRequests).where(eq(partsRequests.id, request.id)).limit(1)
    return { offer: await presentOffer(tx, after!), estimateVersionId }
  })
}

/** Approved parts on a job whose estimate the payer already decided become a
 *  supplementary version (extra work during repair or QC) — a draft that
 *  needs its own payer approval. Otherwise nothing is written here. */
async function toSupplement(
  tx: Tx,
  principal: Principal,
  request: RequestRow,
  approved: readonly LineRow[],
  prices: Map<string, PriceRow>,
  meta: Meta,
): Promise<string | null> {
  const [job] = await tx.select({ stage: jobCards.stage }).from(jobCards).where(eq(jobCards.id, request.jobCardId)).limit(1)
  if (!job || (job.stage !== 'repair' && job.stage !== 'qc')) return null
  const [estimate] = await tx
    .select({ id: estimates.id })
    .from(estimates)
    .where(and(eq(estimates.jobCardId, request.jobCardId), isNull(estimates.deletedAt)))
    .orderBy(desc(estimates.createdAt))
    .limit(1)
  if (!estimate) return null
  const versions = await listVersions(tx, estimate.id)
  const base = versions.filter((v) => v.status !== 'superseded' && !v.supplementary).at(-1)
  if (!base || base.status !== 'decided') return null
  const created = await createSupplement(
    tx,
    principal,
    {
      estimateId: estimate.id,
      note: `Parts approved by the customer on ${request.code}`,
      lines: approved.map((l) => ({
        type: 'part' as const,
        description: l.description,
        qty: l.qty,
        unitHalalas: Number(prices.get(l.id)!.saleUnitHalalas ?? 0),
        partSku: l.partSku ?? undefined,
      })),
    },
    meta,
  )
  return created.id
}

/* ───────────────────────────────────────────── 5. purchase orders */

export interface RaisedOrder {
  id: string
  code: string
  supplierId: string
  lineIds: string[]
}

/** One draft purchase order per chosen supplier, for the approved lines that
 *  are not in stock. The order then follows procurement's own lifecycle
 *  (approval by someone else within their ceiling, then receiving). */
export async function raisePurchaseOrders(tx: Tx, principal: Principal, id: string, meta: Meta): Promise<RaisedOrder[]> {
  const request = await lockRequest(tx, id)
  if (request.status !== 'customer_approved') {
    throw ruleViolated('Purchase orders are raised for parts the customer approved.', 'status')
  }
  const lines = (await linesOf(tx, request.id)).filter((l) => l.status === 'approved' && stateOf(l) === 'picked')
  if (lines.length === 0) throw conflict('No approved line is waiting for a purchase order.')
  const prices = await pricesOf(tx, request.id)
  const quoteIds = lines.map((l) => prices.get(l.id)!.chosenQuoteId!)
  const quotes = await tx.select().from(supplierQuotes).where(inArray(supplierQuotes.id, quoteIds))
  const quoteById = new Map(quotes.map((q) => [q.id, q]))
  const bySupplier = new Map<string, LineRow[]>()
  for (const line of lines) {
    const supplierId = quoteById.get(prices.get(line.id)!.chosenQuoteId!)!.supplierId
    bySupplier.set(supplierId, [...(bySupplier.get(supplierId) ?? []), line])
  }

  const raised: RaisedOrder[] = []
  for (const [supplierId, group] of bySupplier) {
    const [supplier] = await tx.select().from(suppliers).where(eq(suppliers.id, supplierId)).limit(1)
    if (!supplier) throw notFound('Supplier')
    const poLines = group.map((l) => ({
      line: l,
      id: ulid(),
      unitPriceHalalas: Number(quoteById.get(prices.get(l.id)!.chosenQuoteId!)!.unitCostHalalas),
    }))
    const totals = purchaseOrderTotals(poLines.map((p) => ({ qty: p.line.qty, unitPriceHalalas: p.unitPriceHalalas })))
    const poId = ulid()
    const code = await nextDocumentCode(tx, 'PO', { yearly: false })
    await tx.insert(purchaseOrders).values({
      id: poId,
      orgId: principal.orgId,
      branchId: request.branchId,
      code,
      supplierId,
      supplierName: supplier.name,
      status: 'draft',
      subtotalHalalas: totals.subtotalHalalas,
      taxHalalas: totals.taxHalalas,
      totalHalalas: totals.totalHalalas,
      notes: `Parts request ${request.code} for job ${request.jobCode}`,
      submittedBy: principal.userId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    await tx.insert(purchaseOrderLines).values(
      poLines.map((p, index) => ({
        id: p.id,
        orgId: principal.orgId,
        branchId: request.branchId,
        purchaseOrderId: poId,
        partSku: p.line.partSku,
        description: p.line.description,
        qty: p.line.qty,
        receivedQty: 0,
        unitPriceHalalas: p.unitPriceHalalas,
        sort: index,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })),
    )
    for (const p of poLines) await setState(tx, principal, p.line, { flowState: 'ordered', purchaseOrderLineId: p.id })
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'purchase_order',
      entityId: poId,
      after: { code, supplierId, partsRequestId: request.id, lines: poLines.map((p) => p.line.id) },
      ...meta,
    })
    raised.push({ id: poId, code, supplierId, lineIds: poLines.map((p) => p.line.id) })
  }
  return raised
}

/* ───────────────────────────────────────────── 6. goods receipt (GRN) */

export interface ReceivedLine {
  purchaseOrderLineId: string
  receivedQty: number
  damagedQty: number
  binLocation: string | null
  unitCostHalalas: number
  partId: string | null
}

/** Writes the GRN for one receipt of the receive route (`receiptId` is also
 *  the ledger posting's source id), and moves the job lines it fed: accepted
 *  units are held on the shelf for the job; a line short of its quantity
 *  (damaged on arrival) waits for a replacement. */
export async function recordGoodsReceipt(
  tx: Tx,
  principal: Principal,
  receiptId: string,
  order: { id: string; supplierId: string | null; branchId: string | null },
  received: readonly ReceivedLine[],
  extra: { photoRefs: readonly string[]; note: string | null },
  stock: StockOps,
): Promise<GoodsReceipt> {
  const code = await nextDocumentCode(tx, 'GRN', { yearly: true })
  await tx.insert(goodsReceipts).values({
    id: receiptId,
    orgId: principal.orgId,
    branchId: order.branchId,
    code,
    purchaseOrderId: order.id,
    supplierId: order.supplierId,
    receivedBy: principal.userId,
    photoRefs: [...extra.photoRefs],
    note: extra.note,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  const lines: GoodsReceipt['lines'] = []
  for (const r of received) {
    const accepted = r.receivedQty - r.damagedQty
    const [jobLine] = await tx
      .select()
      .from(jobPartRequests)
      .where(and(eq(jobPartRequests.purchaseOrderLineId, r.purchaseOrderLineId), isNull(jobPartRequests.deletedAt)))
      .limit(1)
      .for('update')
    const id = ulid()
    await tx.insert(goodsReceiptLines).values({
      id,
      orgId: principal.orgId,
      branchId: order.branchId,
      goodsReceiptId: receiptId,
      purchaseOrderLineId: r.purchaseOrderLineId,
      jobPartRequestId: jobLine?.id ?? null,
      partId: r.partId,
      receivedQty: r.receivedQty,
      damagedQty: r.damagedQty,
      acceptedQty: accepted,
      binLocation: r.binLocation,
      unitCostHalalas: r.unitCostHalalas,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    if (jobLine && jobLine.status === 'approved' && r.partId) {
      const hold = Math.min(accepted, jobLine.qty - jobLine.reservedQty)
      if (hold > 0) {
        await stock.hold(r.partId, hold, 'reserve', { ref: code, reason: `Received for job ${jobLine.jobCode}` })
      }
      const reservedQty = jobLine.reservedQty + Math.max(hold, 0)
      await setState(tx, principal, jobLine, {
        reservedQty,
        flowState: reservedQty >= jobLine.qty ? 'received' : 'waiting_replacement',
      })
    }
    lines.push({
      id,
      purchaseOrderLineId: r.purchaseOrderLineId,
      jobPartRequestId: jobLine?.id ?? null,
      receivedQty: r.receivedQty,
      damagedQty: r.damagedQty,
      acceptedQty: accepted,
      binLocation: r.binLocation,
      unitCostHalalas: r.unitCostHalalas,
      receivedValueHalalas: r.receivedQty * r.unitCostHalalas,
    })
  }
  return {
    id: receiptId,
    code,
    purchaseOrderId: order.id,
    photoRefs: [...extra.photoRefs],
    receivedValueHalalas: lines.reduce((sum, l) => sum + l.receivedValueHalalas, 0),
    lines,
  }
}

/* ───────────────────────────────── 7. supplier invoice and 3-way match */

/** Records the supplier invoice's lines once. The bill must name the order;
 *  every line must be on it. A second recording is refused: a supplier
 *  invoice is never edited (the table refuses UPDATE and DELETE too). */
export async function recordSupplierInvoiceLines(
  tx: Tx,
  principal: Principal,
  billId: string,
  body: SupplierInvoiceLinesBody,
  meta: Meta,
): Promise<ThreeWayMatch> {
  const [bill] = await tx
    .select()
    .from(supplierBills)
    .where(and(eq(supplierBills.id, billId), isNull(supplierBills.deletedAt)))
    .limit(1)
    .for('update')
  if (!bill) throw notFound('Supplier bill')
  if (!bill.purchaseOrderId) throw ruleViolated('This supplier bill names no purchase order to match.', 'purchaseOrderId')
  const [already] = await tx
    .select({ id: supplierInvoiceLines.id })
    .from(supplierInvoiceLines)
    .where(eq(supplierInvoiceLines.supplierBillId, bill.id))
    .limit(1)
  if (already) throw conflict('This supplier invoice already has its lines. A supplier invoice is never edited; a correction is the supplier’s credit note.')
  const poLines = await tx
    .select({ id: purchaseOrderLines.id })
    .from(purchaseOrderLines)
    .where(and(eq(purchaseOrderLines.purchaseOrderId, bill.purchaseOrderId), isNull(purchaseOrderLines.deletedAt)))
  const onOrder = new Set(poLines.map((l) => l.id))
  const seen = new Set<string>()
  for (const line of body.lines) {
    if (!onOrder.has(line.purchaseOrderLineId)) throw badRequest('That line is not on the bill’s purchase order.', 'purchaseOrderLineId')
    if (seen.has(line.purchaseOrderLineId)) throw badRequest('A purchase order line is invoiced twice.', 'purchaseOrderLineId')
    seen.add(line.purchaseOrderLineId)
  }
  await tx.insert(supplierInvoiceLines).values(
    body.lines.map((line) => ({
      id: ulid(),
      orgId: principal.orgId,
      branchId: bill.branchId,
      supplierBillId: bill.id,
      purchaseOrderLineId: line.purchaseOrderLineId,
      qty: line.qty,
      unitHalalas: line.unitHalalas,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'supplier_bill',
    entityId: bill.id,
    after: { invoiceLines: body.lines },
    ...meta,
  })
  return threeWayMatch(tx, bill.purchaseOrderId)
}

export async function threeWayMatch(tx: Tx, purchaseOrderId: string): Promise<ThreeWayMatch> {
  const [order] = await tx
    .select()
    .from(purchaseOrders)
    .where(and(eq(purchaseOrders.id, purchaseOrderId), isNull(purchaseOrders.deletedAt)))
    .limit(1)
  if (!order) throw notFound('Purchase order')
  const lines = await tx
    .select()
    .from(purchaseOrderLines)
    .where(and(eq(purchaseOrderLines.purchaseOrderId, order.id), isNull(purchaseOrderLines.deletedAt)))
    .orderBy(asc(purchaseOrderLines.sort))
  const ids = lines.map((l) => l.id)
  const receipts = ids.length
    ? await tx
        .select({
          lineId: goodsReceiptLines.purchaseOrderLineId,
          received: sql<string>`sum(${goodsReceiptLines.receivedQty})`,
          accepted: sql<string>`sum(${goodsReceiptLines.acceptedQty})`,
          damaged: sql<string>`sum(${goodsReceiptLines.damagedQty})`,
        })
        .from(goodsReceiptLines)
        .where(and(inArray(goodsReceiptLines.purchaseOrderLineId, ids), isNull(goodsReceiptLines.deletedAt)))
        .groupBy(goodsReceiptLines.purchaseOrderLineId)
    : []
  const invoiced = ids.length
    ? await tx
        .select({
          lineId: supplierInvoiceLines.purchaseOrderLineId,
          qty: sql<string>`sum(${supplierInvoiceLines.qty})`,
          unit: sql<string>`max(${supplierInvoiceLines.unitHalalas})`,
        })
        .from(supplierInvoiceLines)
        .where(inArray(supplierInvoiceLines.purchaseOrderLineId, ids))
        .groupBy(supplierInvoiceLines.purchaseOrderLineId)
    : []
  const rByLine = new Map(receipts.map((r) => [r.lineId, r]))
  const iByLine = new Map(invoiced.map((i) => [i.lineId, i]))
  const out = lines.map((l) => {
    const r = rByLine.get(l.id)
    const i = iByLine.get(l.id)
    const facts = {
      orderedUnitHalalas: Number(l.unitPriceHalalas),
      receivedQty: Number(r?.received ?? 0),
      invoicedQty: i ? Number(i.qty) : null,
      invoicedUnitHalalas: i ? Number(i.unit) : null,
    }
    return {
      purchaseOrderLineId: l.id,
      partSku: l.partSku,
      description: l.description,
      orderedQty: l.qty,
      orderedUnitHalalas: facts.orderedUnitHalalas,
      receivedQty: facts.receivedQty,
      acceptedQty: Number(r?.accepted ?? 0),
      damagedQty: Number(r?.damaged ?? 0),
      invoicedQty: facts.invoicedQty,
      invoicedUnitHalalas: facts.invoicedUnitHalalas,
      ...matchLine(facts),
    }
  })
  return { purchaseOrderId: order.id, purchaseOrderCode: order.code, status: matchStatus(out), lines: out }
}

/* ──────────────────────────────────────────────────────── 8. issue */

export async function issueLine(
  tx: Tx,
  principal: Principal,
  body: PartsIssueBody,
  stock: StockOps,
  meta: Meta,
): Promise<PartsRequest> {
  const line = await lockLine(tx, body.lineId)
  if (line.status !== 'approved') {
    throw ruleViolated(`This line is ${line.status}; only a line the customer approved is issued.`, 'lineId')
  }
  const [tech] = await tx
    .select({ id: technicians.id })
    .from(technicians)
    .where(and(eq(technicians.id, body.technicianId), isNull(technicians.deletedAt)))
    .limit(1)
  if (!tech) throw notFound('Technician')
  const state = stateOf(line)

  if (body.source === 'waiting_replacement') {
    if (state !== 'ordered' && state !== 'received' && state !== 'waiting_replacement') {
      throw ruleViolated('Only a line bought for this job can wait for a replacement.', 'source')
    }
    await setState(tx, principal, line, { flowState: 'waiting_replacement', issuedToTechnicianId: tech.id })
  } else {
    const expected = body.source === 'reserved' ? 'reserved' : 'received'
    if (state !== expected) {
      throw ruleViolated(
        body.source === 'reserved'
          ? 'This line was not in stock when requested; issue it from its goods receipt.'
          : 'This line has not been received in full; issue it once it arrives, or record that it waits for a replacement.',
        'source',
      )
    }
    if (line.reservedQty < line.qty || !line.partId) throw ruleViolated('Not enough is held on the shelf for this line.', 'qty')
    const moved = await stock.move(line.partId, {
      type: 'out',
      qty: line.qty,
      ref: line.code,
      reason: `Parts request ${line.code} for job ${line.jobCode}`,
      fromReservation: true,
    })
    await setState(tx, principal, line, {
      status: 'issued',
      flowState: 'issued',
      reservedQty: 0,
      issueSource: body.source,
      issuedToTechnicianId: tech.id,
      issuedBy: principal.userId,
      issuedAt: sql`now()` as never,
      issuedPartId: moved.partId,
      issuedPartSku: moved.sku,
      movementId: moved.movementId,
    })
  }
  await writeAudit(tx, {
    actor: principal,
    action: 'issue',
    entity: 'job_part_request',
    entityId: line.id,
    before: { flowState: state },
    after: { source: body.source, technicianId: tech.id },
    ...meta,
  })
  return loadPartsRequest(tx, line.partsRequestId!)
}

/* ─────────────────────────────────────────────────────── 9. returns */

async function openReturn(
  tx: Tx,
  principal: Principal,
  input: {
    reason: 'damaged_on_arrival' | 'unused'
    supplierId: string | null
    goodsReceiptLineId: string | null
    jobPartRequestId: string | null
    qty: number
    unitHalalas: number
    note: string | null
    branchId: string | null
  },
  meta: Meta,
): Promise<SupplierReturn> {
  const id = ulid()
  const code = await nextDocumentCode(tx, 'RTN', { yearly: true })
  await tx.insert(supplierReturns).values({
    id,
    orgId: principal.orgId,
    branchId: input.branchId,
    code,
    reason: input.reason,
    supplierId: input.supplierId,
    goodsReceiptLineId: input.goodsReceiptLineId,
    jobPartRequestId: input.jobPartRequestId,
    qty: input.qty,
    status: 'requested',
    note: input.note,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  const creditId = ulid()
  const amount = expectedCreditHalalas(input.qty, input.unitHalalas)
  await tx.insert(supplierCreditNotesExpected).values({
    id: creditId,
    orgId: principal.orgId,
    branchId: input.branchId,
    supplierReturnId: id,
    supplierId: input.supplierId,
    amountHalalas: amount,
    status: 'expected',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'supplier_return',
    entityId: id,
    after: { code, reason: input.reason, qty: input.qty, expectedCreditHalalas: amount },
    reason: input.note,
    ...meta,
  })
  return {
    id,
    code,
    reason: input.reason,
    qty: input.qty,
    goodsReceiptLineId: input.goodsReceiptLineId,
    jobPartRequestId: input.jobPartRequestId,
    status: 'requested',
    expectedCreditNote: {
      id: creditId,
      supplierReturnId: id,
      supplierId: input.supplierId,
      amountHalalas: amount,
      status: 'expected',
    },
  }
}

/** Damaged on arrival: the units the GRN line recorded as damaged go back to
 *  the supplier, against an expected credit note at the order's price. */
export async function returnDamaged(
  tx: Tx,
  principal: Principal,
  grnLineId: string,
  body: SupplierReturnCreate,
  meta: Meta,
): Promise<SupplierReturn> {
  const [line] = await tx
    .select({ l: goodsReceiptLines, supplierId: goodsReceipts.supplierId })
    .from(goodsReceiptLines)
    .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptLines.goodsReceiptId))
    .where(and(eq(goodsReceiptLines.id, grnLineId), isNull(goodsReceiptLines.deletedAt)))
    .limit(1)
    .for('update')
  if (!line) throw notFound('Goods receipt line')
  const [returned] = await tx
    .select({ n: sql<string>`coalesce(sum(${supplierReturns.qty}), 0)` })
    .from(supplierReturns)
    .where(and(eq(supplierReturns.goodsReceiptLineId, line.l.id), isNull(supplierReturns.deletedAt)))
  const left = line.l.damagedQty - Number(returned?.n ?? 0)
  if (body.qty > left) {
    throw ruleViolated(`Only ${left} damaged unit(s) on this receipt line are left to return.`, 'qty')
  }
  return openReturn(
    tx,
    principal,
    {
      reason: 'damaged_on_arrival',
      supplierId: line.supplierId,
      goodsReceiptLineId: line.l.id,
      jobPartRequestId: line.l.jobPartRequestId,
      qty: body.qty,
      unitHalalas: Number(line.l.unitCostHalalas),
      note: body.note ?? null,
      branchId: line.l.branchId,
    },
    meta,
  )
}

/** An issued part that was not fitted: back on the shelf (a `return`
 *  movement), or back to its supplier with an expected credit note. */
export async function returnLine(
  tx: Tx,
  principal: Principal,
  lineId: string,
  body: PartsLineReturnBody,
  stock: StockOps,
  meta: Meta,
): Promise<{ request: PartsRequest; supplierReturn: SupplierReturn | null }> {
  const line = await lockLine(tx, lineId)
  if (stateOf(line) !== 'issued') throw ruleViolated('Only an issued part comes back unused.', 'lineId')
  let supplierReturn: SupplierReturn | null = null
  if (body.destination === 'stock') {
    await stock.move(line.issuedPartId ?? line.partId!, {
      type: 'return',
      qty: line.qty,
      ref: line.code,
      reason: body.reason,
    })
    await setState(tx, principal, line, { flowState: 'returned_to_stock' })
  } else {
    if (!line.purchaseOrderLineId) {
      throw ruleViolated('This part came from stock, not from a supplier order; return it to stock.', 'destination')
    }
    const [po] = await tx
      .select({ unit: purchaseOrderLines.unitPriceHalalas, supplierId: purchaseOrders.supplierId })
      .from(purchaseOrderLines)
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderLines.purchaseOrderId))
      .where(eq(purchaseOrderLines.id, line.purchaseOrderLineId))
      .limit(1)
    supplierReturn = await openReturn(
      tx,
      principal,
      {
        reason: 'unused',
        supplierId: po?.supplierId ?? null,
        goodsReceiptLineId: null,
        jobPartRequestId: line.id,
        qty: line.qty,
        unitHalalas: Number(po?.unit ?? 0),
        note: body.reason,
        branchId: line.branchId,
      },
      meta,
    )
    await setState(tx, principal, line, { flowState: 'returned_to_supplier' })
  }
  await writeAudit(tx, {
    actor: principal,
    action: 'movement',
    entity: 'job_part_request',
    entityId: line.id,
    after: { destination: body.destination },
    reason: body.reason,
    ...meta,
  })
  return { request: await loadPartsRequest(tx, line.partsRequestId!), supplierReturn }
}
