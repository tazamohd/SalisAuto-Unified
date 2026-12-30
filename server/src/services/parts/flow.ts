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
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  PARTS_FLOW_MESSAGES,
  PARTS_STATUS_LABELS,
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
  type ErrorCode,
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
  branches,
  estimateLines,
  estimates,
  goodsReceiptLines,
  goodsReceipts,
  invoices,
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
import { ApiError } from '../../http/errors'
import type { RequestMeta } from '../../http/context'
import { requireDifferentApprover } from '../../security/permissions'
import { iso } from '../../modules/portal/portal.service'
import { createSupplement, createVersion, reworkTargetVersion, syncEstimateTotalsOfLine, versionsWithBase } from '../jobcore/versions'

type LineRow = typeof jobPartRequests.$inferSelect
type PriceRow = typeof partsLinePrices.$inferSelect
type RequestRow = typeof partsRequests.$inferSelect
type Meta = Partial<RequestMeta>

/** The org decision that holds the parts markup, in basis points. No default. */
export const PARTS_MARKUP_KEY = 'inventory.partsMarkupBps' as const

/** The stock / reservation writers are the inventory module's
 *  (`stock-ops.ts` binds them to a request). */
export interface StockOps {
  hold(ref: string, qty: number, action: 'reserve' | 'release', why: { ref: string; reason: string }): Promise<void>
  move(
    ref: string,
    input: { type: 'out' | 'return'; qty: number; ref: string; reason: string; fromReservation?: boolean },
  ): Promise<{ movementId: string; partId: string; sku: string }>
}

/** Every refusal of the flow carries both languages (contract
 *  `PARTS_FLOW_MESSAGES`); `vars` fill the `{name}` placeholders. */
function refusal(
  key: PartsFlowMessageKey,
  field?: string,
  options: { code?: ErrorCode; vars?: Record<string, string | number> } = {},
): ApiError {
  /* A status is interpolated by its label in each language, never its code. */
  const fill = (text: string, lang: 'en' | 'ar') =>
    text.replace(/\{(\w+)\}/g, (all, name: string) => {
      const value = options.vars?.[name]
      if (value === undefined) return all
      if (name === 'status') return PARTS_STATUS_LABELS[String(value)]?.[lang] ?? String(value)
      return String(value)
    })
  const en = fill(PARTS_FLOW_MESSAGES[key].en, 'en')
  const ar = fill(PARTS_FLOW_MESSAGES[key].ar, 'ar')
  return new ApiError(options.code ?? 'rule_violated', en, { field, messages: { en, ar } })
}
const missing = (key: PartsFlowMessageKey) => refusal(key, undefined, { code: 'not_found' })

/* ───────────────────────────────────────────────────────────── loading */

async function lockRequest(tx: Tx, id: string): Promise<RequestRow> {
  const [row] = await tx
    .select()
    .from(partsRequests)
    .where(and(isNull(partsRequests.deletedAt), sql`(${partsRequests.id} = ${id} or ${partsRequests.code} = ${id})`))
    .limit(1)
    .for('update')
  if (!row) throw missing('requestNotFound')
  return row
}

/** The parts desk's requests for one job card, oldest first. */
export async function listPartsRequestsOfJob(tx: Tx, jobCardId: string): Promise<PartsRequest[]> {
  const rows = await tx
    .select({ id: partsRequests.id })
    .from(partsRequests)
    .where(and(eq(partsRequests.jobCardId, jobCardId), isNull(partsRequests.deletedAt)))
    .orderBy(asc(partsRequests.createdAt), asc(partsRequests.id))
  const out: PartsRequest[] = []
  for (const row of rows) out.push(await loadPartsRequest(tx, row.id))
  return out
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
  if (!row || !row.partsRequestId) throw missing('lineNotFound')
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
  if (!after) throw refusal('lineChanged', undefined, { code: 'conflict' })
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
  if (!row) throw missing('requestNotFound')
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
      estimateLineId: l.estimateLineId,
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
    rework: row.rework,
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
  if (!job) throw missing('jobNotFound')
  if (job.status === 'delivered' || job.status === 'cancelled') {
    throw refusal('jobClosed', 'jobCardId', { vars: { code: job.code, status: job.status } })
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
    rework: body.rework ?? false,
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
    throw refusal('requestNotOpen', 'status', { vars: { code: row.code, status: row.status } })
  }
}

export async function createRfq(tx: Tx, principal: Principal, lineId: string, body: RfqCreate, meta: Meta): Promise<PartsRequest> {
  const line = await lockLine(tx, lineId)
  const request = await lockRequest(tx, line.partsRequestId!)
  requireOpen(request)
  if (stateOf(line) !== 'rfq') throw refusal('lineNotRfq', 'lineId')
  const ids = [...new Set(body.supplierIds)]
  const found = await tx
    .select({ id: suppliers.id })
    .from(suppliers)
    .where(and(inArray(suppliers.id, ids), isNull(suppliers.deletedAt)))
  if (found.length !== ids.length) throw missing('supplierNotFound')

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
  if (!rfq) throw missing('rfqNotFound')
  const request = await lockRequest(tx, rfq.partsRequestId)
  requireOpen(request)
  const [invited] = await tx
    .select()
    .from(rfqSuppliers)
    .where(and(eq(rfqSuppliers.rfqId, rfq.id), eq(rfqSuppliers.supplierId, body.supplierId)))
    .limit(1)
  if (!invited) throw refusal('supplierNotInvited', 'supplierId')
  const [already] = await tx
    .select({ id: supplierQuotes.id })
    .from(supplierQuotes)
    .where(and(eq(supplierQuotes.rfqId, rfq.id), eq(supplierQuotes.supplierId, body.supplierId), isNull(supplierQuotes.deletedAt)))
    .limit(1)
  if (already) throw refusal('alreadyQuoted', undefined, { code: 'conflict' })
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
  if (state !== 'rfq' && state !== 'picked') throw refusal('lineNotPickable', 'lineId')
  const [quote] = await tx
    .select({ q: supplierQuotes })
    .from(supplierQuotes)
    .innerJoin(rfqs, eq(rfqs.id, supplierQuotes.rfqId))
    .where(and(eq(supplierQuotes.id, body.quoteId), eq(rfqs.jobPartRequestId, line.id), isNull(supplierQuotes.deletedAt)))
    .limit(1)
  if (!quote) throw missing('quoteNotFound')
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
    throw refusal('requestStatus', 'status', { vars: { code: request.code, status: request.status } })
  }
  if (markupBps === null) throw refusal('markupUnset', 'markupBps')

  const lines = (await linesOf(tx, request.id)).filter((l) => stateOf(l) !== 'declined')
  const prices = await pricesOf(tx, request.id)
  const priced: { qty: number; saleUnitHalalas: number }[] = []
  for (const line of lines) {
    const price = prices.get(line.id)!
    if (price.source === 'stock' && !request.rework) {
      priced.push({ qty: line.qty, saleUnitHalalas: Number(price.saleUnitHalalas) })
      continue
    }
    if (price.source === 'supplier' && (stateOf(line) !== 'picked' || !price.chosenQuoteId)) throw refusal('unpricedLines', 'lines')
    /* Rework is never billed: every line of a rework request sells at 0. */
    let sale = 0
    if (!request.rework) {
      const [quote] = await tx.select().from(supplierQuotes).where(eq(supplierQuotes.id, price.chosenQuoteId!)).limit(1)
      sale = saleUnitFromCost(Number(quote!.unitCostHalalas), markupBps)
    }
    await tx
      .update(partsLinePrices)
      .set({ saleUnitHalalas: sale, updatedBy: principal.userId })
      .where(eq(partsLinePrices.id, price.id))
    priced.push({ qty: line.qty, saleUnitHalalas: sale })
  }
  if (priced.length === 0) throw refusal('nothingToSend', 'lines')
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
    workshopPhone: await workshopPhoneOf(tx, row),
  }
}

/** The job branch's stored phone, else the organization's contact phone
 *  (its org-level settings row), else null. */
async function workshopPhoneOf(tx: Tx, row: RequestRow): Promise<string | null> {
  if (row.branchId) {
    const [branch] = await tx.select({ phone: branches.phone }).from(branches).where(eq(branches.id, row.branchId)).limit(1)
    if (branch?.phone?.trim()) return branch.phone.trim()
  }
  const [org] = await tx
    .select({ phone: orgSettings.contactPhone })
    .from(orgSettings)
    .where(and(isNull(orgSettings.branchId), isNull(orgSettings.deletedAt)))
    .limit(1)
  return org?.phone?.trim() || null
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
    if (!row) throw missing('requestNotFound')
    return work(row)
  }
  const own = (await tx.execute(sql`select id from customers where deleted_at is null limit 2`)) as unknown as Array<{ id: string }>
  if (own.length !== 1) throw missing('requestNotFound')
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
    if (!row || row.customerId !== customerId || row.r.status === 'open') throw missing('requestNotFound')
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
  stock: StockOps,
  meta: Meta,
): Promise<DecisionResult> {
  const channel = principal.scope === 'self' ? 'portal' : 'app'
  return asCustomer(tx, principal, id, async (found) => {
    const request = await lockRequest(tx, found.id)
    if (request.status !== 'sent_to_customer') {
      throw refusal('notWaitingForCustomer', undefined, { code: 'conflict', vars: { code: request.code, status: request.status } })
    }
    /* Enforced here, at the moment of the decision, against the database's
     * clock — never the caller's. */
    if (partsPriceExpired(request.priceValidUntil, new Date())) throw refusal('priceExpired', 'priceValidUntil')
    if (channel === 'app') requireDifferentApprover(principal, request.requestedBy)

    const lines = (await linesOf(tx, request.id)).filter((l) => stateOf(l) !== 'declined')
    const prices = await pricesOf(tx, request.id)
    const known = new Set(lines.map((l) => l.id))
    for (const lineId of body.lineIds ?? []) if (!known.has(lineId)) throw missing('lineNotFound')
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
      await stock.hold(line.partId!, line.reservedQty, 'release', { ref: request.code, reason: 'Declined by the customer' })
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

/** Every approved part reaches the job's estimate, so it reaches the bill:
 *
 *  - rework: the lines join the newest live version as `is_rework` at 0
 *    (rework is never billed) and no supplement is raised;
 *  - the payer has decided the base version and the job is in repair or QC:
 *    a supplementary version, a draft that needs its own payer approval;
 *  - the base version is still undecided: a new version of the base with the
 *    parts added (`createVersion`, superseding it), sent to the payer as usual.
 *
 *  A job with no estimate, or a decided estimate before repair, is refused:
 *  the approval would otherwise never reach the bill. Each parts line keeps
 *  the estimate line it became (`estimate_line_id`). */
async function toSupplement(
  tx: Tx,
  principal: Principal,
  request: RequestRow,
  approved: readonly LineRow[],
  prices: Map<string, PriceRow>,
  meta: Meta,
): Promise<string | null> {
  const [job] = await tx.select({ stage: jobCards.stage }).from(jobCards).where(eq(jobCards.id, request.jobCardId)).limit(1)
  const [estimate] = await tx
    .select({ id: estimates.id })
    .from(estimates)
    .where(and(eq(estimates.jobCardId, request.jobCardId), isNull(estimates.deletedAt)))
    .orderBy(desc(estimates.createdAt))
    .limit(1)
  if (!job || !estimate) throw refusal('noEstimate', 'jobCardId', { code: 'conflict' })
  const partLines = approved.map((l) => ({
    type: 'part' as const,
    description: l.description,
    qty: l.qty,
    unitHalalas: request.rework ? 0 : Number(prices.get(l.id)!.saleUnitHalalas ?? 0),
    ...(l.partSku ? { partSku: l.partSku } : {}),
  }))
  const link = async (lineIds: readonly string[]) => {
    for (const [index, line] of approved.entries()) {
      await tx
        .update(jobPartRequests)
        .set({ estimateLineId: lineIds[index]!, updatedBy: principal.userId })
        .where(eq(jobPartRequests.id, line.id))
    }
  }

  /* A legacy estimate gets its v1 first, so its lines stay on the bill. */
  const versions = await versionsWithBase(tx, principal, estimate.id)
  if (request.rework) {
    const target = await reworkTargetVersion(tx, request.jobCardId)
    if (!target) throw refusal('noEstimate', 'jobCardId', { code: 'conflict' })
    const [maxSort] = await tx
      .select({ n: sql<number>`coalesce(max(${estimateLines.sort}), -1)::int` })
      .from(estimateLines)
      .where(eq(estimateLines.estimateId, target.estimateId))
    const firstSort = Number(maxSort?.n ?? -1) + 1
    const rows = partLines.map((line, index) => ({
      id: ulid(),
      orgId: target.orgId,
      branchId: target.branchId,
      estimateId: target.estimateId,
      versionId: target.id,
      description: line.description,
      kind: 'part',
      lineType: 'part',
      qty: line.qty,
      unitPriceHalalas: 0,
      partSku: line.partSku ?? null,
      isRework: true,
      sort: firstSort + index,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    }))
    await tx.insert(estimateLines).values(rows)
    await link(rows.map((r) => r.id))
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'job_card',
      entityId: request.jobCardId,
      after: { kind: 'parts_rework_lines', partsRequestId: request.id, versionId: target.id, lineIds: rows.map((r) => r.id) },
      ...meta,
    })
    return target.id
  }

  const base = versions.filter((v) => v.status !== 'superseded' && !v.supplementary).at(-1)
  const note = `Parts approved by the customer on ${request.code}`
  if (base?.status === 'decided') {
    if (job.stage !== 'repair' && job.stage !== 'qc') throw refusal('decidedBeforeRepair', 'jobCardId', { code: 'conflict' })
    const created = await createSupplement(tx, principal, { estimateId: estimate.id, note, lines: partLines }, meta)
    await link(created.lines.map((l) => l.id))
    return created.id
  }
  /* Undecided (or no version yet): the parts join the base as a new version.
   * Not while the payer is part-way through deciding a sent base: replacing
   * it would throw away the decisions already made. */
  if (base?.status === 'sent' && base.lines.some((l) => l.decision !== 'pending')) {
    throw refusal('basePartlyDecided', 'jobCardId', { code: 'conflict' })
  }
  const carried = (base?.lines ?? []).map((l) => ({
    type: l.type,
    description: l.description,
    ...(l.descriptionAr ? { descriptionAr: l.descriptionAr } : {}),
    qty: l.qty,
    unitHalalas: l.unitHalalas,
    ...(l.partSku ? { partSku: l.partSku } : {}),
    photoCount: l.photoCount,
  }))
  const created = await createVersion(tx, principal, { estimateId: estimate.id, note, lines: [...carried, ...partLines], supplementary: false }, meta)
  /* A carried rework line stays rework: never billed, at nothing. */
  const reworkIds = created.lines.slice(0, carried.length).filter((_, i) => base!.lines[i]!.rework).map((l) => l.id)
  if (reworkIds.length > 0) {
    await tx
      .update(estimateLines)
      .set({ isRework: true, unitPriceHalalas: 0, updatedBy: principal.userId })
      .where(inArray(estimateLines.id, reworkIds))
  }
  await link(created.lines.slice(carried.length).map((l) => l.id))
  /* A part from an earlier request keeps following its line onto the new
   * version, so its payer decision and its return are still read from it. */
  for (const [index, old] of (base?.lines ?? []).entries()) {
    await tx
      .update(jobPartRequests)
      .set({ estimateLineId: created.lines[index]!.id, updatedBy: principal.userId })
      .where(eq(jobPartRequests.estimateLineId, old.id))
  }
  /* The version was totalled before its lines were linked: a carried part that
   * was already returned leaves the total only now. */
  await syncEstimateTotalsOfLine(tx, created.lines[0]!.id)
  return created.id
}

/** On a fleet or insurance card the payer decides the part on the estimate:
 *  the customer's approval of the parts offer alone does not buy or issue it.
 *  A retail card's payer is the customer, whose approval this already is.
 *  Rework lines are the workshop's own cost and wait for no payer. */
async function awaitingPayer(tx: Tx, request: RequestRow, lines: readonly LineRow[]): Promise<Set<string>> {
  if (request.rework || lines.length === 0) return new Set()
  const [job] = await tx.select({ payerType: jobCards.payerType }).from(jobCards).where(eq(jobCards.id, request.jobCardId)).limit(1)
  if (!job || job.payerType === 'retail') return new Set()
  const ids = lines.map((l) => l.estimateLineId).filter((id): id is string => id !== null)
  const rows = ids.length
    ? await tx
        .select({ id: estimateLines.id, decision: estimateLines.payerDecision, rework: estimateLines.isRework })
        .from(estimateLines)
        .where(inArray(estimateLines.id, ids))
    : []
  const decided = new Set(rows.filter((r) => r.rework || r.decision === 'approved' || r.decision === 'adjusted').map((r) => r.id))
  return new Set(lines.filter((l) => !l.estimateLineId || !decided.has(l.estimateLineId)).map((l) => l.id))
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
    throw refusal('poNeedsCustomerApproval', 'status')
  }
  const candidates = (await linesOf(tx, request.id)).filter((l) => l.status === 'approved' && stateOf(l) === 'picked')
  const waiting = await awaitingPayer(tx, request, candidates)
  const lines = candidates.filter((l) => !waiting.has(l.id))
  if (lines.length === 0 && waiting.size > 0) throw refusal('payerDecisionPending', 'lineId', { code: 'conflict' })
  if (lines.length === 0) throw refusal('noLineForPo', undefined, { code: 'conflict' })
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
    if (!supplier) throw missing('supplierNotFound')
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
  stock: Pick<StockOps, 'hold'>,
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
  if (!bill) throw missing('billNotFound')
  if (bill.status === 'void') throw refusal('billVoid', undefined, { code: 'conflict' })
  if (!bill.purchaseOrderId) throw refusal('billNoPo', 'purchaseOrderId')
  const [already] = await tx
    .select({ id: supplierInvoiceLines.id })
    .from(supplierInvoiceLines)
    .where(eq(supplierInvoiceLines.supplierBillId, bill.id))
    .limit(1)
  if (already) throw refusal('billAlreadyHasLines', undefined, { code: 'conflict' })
  const poLines = await tx
    .select({ id: purchaseOrderLines.id })
    .from(purchaseOrderLines)
    .where(and(eq(purchaseOrderLines.purchaseOrderId, bill.purchaseOrderId), isNull(purchaseOrderLines.deletedAt)))
  const onOrder = new Set(poLines.map((l) => l.id))
  const seen = new Set<string>()
  for (const line of body.lines) {
    if (!onOrder.has(line.purchaseOrderLineId)) throw refusal('billLineNotOnPo', 'purchaseOrderLineId', { code: 'bad_request' })
    if (seen.has(line.purchaseOrderLineId)) throw refusal('billLineTwice', 'purchaseOrderLineId', { code: 'bad_request' })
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

/** Compares each order line with what arrived and what the supplier's live
 *  invoices ask for it. A voided or deleted bill asks for nothing. */
export async function threeWayMatch(tx: Tx, purchaseOrderId: string): Promise<ThreeWayMatch> {
  const [order] = await tx
    .select()
    .from(purchaseOrders)
    .where(and(eq(purchaseOrders.id, purchaseOrderId), isNull(purchaseOrders.deletedAt)))
    .limit(1)
  if (!order) throw missing('poNotFound')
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
          lowest: sql<string>`min(${supplierInvoiceLines.unitHalalas})`,
          highest: sql<string>`max(${supplierInvoiceLines.unitHalalas})`,
        })
        .from(supplierInvoiceLines)
        .innerJoin(supplierBills, eq(supplierBills.id, supplierInvoiceLines.supplierBillId))
        .where(
          and(
            inArray(supplierInvoiceLines.purchaseOrderLineId, ids),
            ne(supplierBills.status, 'void'),
            isNull(supplierBills.deletedAt),
          ),
        )
        .groupBy(supplierInvoiceLines.purchaseOrderLineId)
    : []
  const rByLine = new Map(receipts.map((r) => [r.lineId, r]))
  const iByLine = new Map(invoiced.map((i) => [i.lineId, i]))
  const out = lines.map((l) => {
    const r = rByLine.get(l.id)
    const i = iByLine.get(l.id)
    const ordered = Number(l.unitPriceHalalas)
    const facts = {
      orderedUnitHalalas: ordered,
      receivedQty: Number(r?.received ?? 0),
      invoicedQty: i ? Number(i.qty) : null,
      /* Several invoices may bill one line at different prices: the one that
       * differs from the order is the one to show and to flag. */
      invoicedUnitHalalas: i ? Number(Number(i.highest) !== ordered ? i.highest : i.lowest) : null,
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
    throw refusal('issueNeedsApproval', 'lineId', { vars: { status: line.status } })
  }
  const [owner] = await tx.select().from(partsRequests).where(eq(partsRequests.id, line.partsRequestId!)).limit(1)
  if ((await awaitingPayer(tx, owner!, [line])).size > 0) throw refusal('payerDecisionPending', 'lineId', { code: 'conflict' })
  const [tech] = await tx
    .select({ id: technicians.id })
    .from(technicians)
    .where(and(eq(technicians.id, body.technicianId), isNull(technicians.deletedAt)))
    .limit(1)
  if (!tech) throw missing('technicianNotFound')
  const state = stateOf(line)

  if (body.source === 'waiting_replacement') {
    /* Every unit is on the shelf for this job: there is nothing to wait for. */
    if (state === 'received') throw refusal('receivedNoReplacement', 'source')
    if (state !== 'ordered' && state !== 'waiting_replacement') {
      throw refusal('replacementNotBought', 'source')
    }
    await setState(tx, principal, line, { flowState: 'waiting_replacement', issuedToTechnicianId: tech.id })
  } else {
    const expected = body.source === 'reserved' ? 'reserved' : 'received'
    if (state !== expected) {
      throw refusal(body.source === 'reserved' ? 'issueFromReceipt' : 'notReceivedInFull', 'source')
    }
    if (line.reservedQty < line.qty || !line.partId) throw refusal('notEnoughHeld', 'qty')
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
  const credit = expectedCreditHalalas(input.qty, input.unitHalalas)
  const amount = credit.subtotalHalalas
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
    after: { code, reason: input.reason, qty: input.qty, expectedCredit: credit },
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
      amountHalalas: credit.subtotalHalalas,
      subtotalHalalas: credit.subtotalHalalas,
      vatHalalas: credit.vatHalalas,
      totalHalalas: credit.totalHalalas,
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
  if (!line) throw missing('receiptLineNotFound')
  const [returned] = await tx
    .select({ n: sql<string>`coalesce(sum(${supplierReturns.qty}), 0)` })
    .from(supplierReturns)
    .where(and(eq(supplierReturns.goodsReceiptLineId, line.l.id), isNull(supplierReturns.deletedAt)))
  const left = line.l.damagedQty - Number(returned?.n ?? 0)
  if (body.qty > left) {
    throw refusal('damagedLeft', 'qty', { vars: { left } })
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

/** Locks the line's job card and refuses while a draft invoice made from the
 *  card itself is open. Such a draft names no estimate, so nothing would stop
 *  it billing the part once it is issued; one raised from the estimate is held
 *  to the estimate's total and needs no refusal here. Read as the system: the
 *  storekeeper need not see invoices to be told one is in the way. */
async function assertNoOpenReleaseDraft(tx: Tx, principal: Principal, lineId: string): Promise<void> {
  const [line] = await tx
    .select({ jobCardId: jobPartRequests.jobCardId })
    .from(jobPartRequests)
    .where(and(eq(jobPartRequests.id, lineId), isNull(jobPartRequests.deletedAt)))
    .limit(1)
  if (!line) throw missing('lineNotFound')
  await applyTenantContext(tx, systemPrincipal(principal.orgId, 'parts-return'))
  try {
    await tx.select({ id: jobCards.id }).from(jobCards).where(eq(jobCards.id, line.jobCardId)).for('update')
    const [draft] = await tx
      .select({ code: invoices.code })
      .from(invoices)
      .where(
        and(
          eq(invoices.jobCardId, line.jobCardId),
          eq(invoices.status, 'draft'),
          isNull(invoices.estimateId),
          isNull(invoices.deletedAt),
        ),
      )
      .orderBy(asc(invoices.createdAt), asc(invoices.id))
      .limit(1)
    if (draft) throw refusal('draftInvoiceOpen', undefined, { code: 'conflict', vars: { code: draft.code } })
  } finally {
    await applyTenantContext(tx, principal)
  }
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
  await assertNoOpenReleaseDraft(tx, principal, lineId)
  const line = await lockLine(tx, lineId)
  if (stateOf(line) !== 'issued') throw refusal('notIssued', 'lineId')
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
      throw refusal('fromStockNotSupplier', 'destination')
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
  /* The payer's decision stands; the line just stops being billed. An invoice
   * already raised is not touched: that correction is a credit note. */
  if (line.estimateLineId) await syncEstimateTotalsOfLine(tx, line.estimateLineId)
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
