/** Parts Network (BLK-004) — a garage-to-garage / garage-to-dealer parts
 *  supply network: the members this workshop trades parts with, the requests it
 *  broadcasts, the quotations that come back, and the orders an accepted
 *  quotation becomes. `PartsNetwork.tsx` and `Procurement.tsx`'s three network
 *  views all rendered an honest "no data source yet" shell because none of this
 *  existed anywhere in the system.
 *
 *  **The tenant boundary.** Nothing in this domain crosses it. Every row is
 *  owned by one organization and visible only to it, under the same RLS policy
 *  set `equipmentWarranties` and `notifications` carry. What is modelled is
 *  each tenant's *own record* of its network activity: `direction` says whether
 *  a request went out or came in, and the counterparty is a member in this
 *  tenant's own directory, never a foreign `orgId`.
 *  `server/drizzle/0024_parts_network.sql` sets out at length why genuine
 *  cross-org sharing is deliberately out of scope rather than faked by widening
 *  the tenant policy.
 *
 *  **Part lines** (`server/drizzle/0155_parts_network_lines.sql`, owner
 *  decision: several part lines, no counter-offers). A request asks for 1..N
 *  parts, a quotation prices the lines its member can supply, and an order
 *  carries the lines it bought. The header keeps its single-part columns as a
 *  server-maintained summary — line 1's part, the quantity summed — so every
 *  reader of the header still reads the truth; `partsNetworkRequestSummary`
 *  and `partsNetworkQuotationCoverage` below are the two rules, shared by the
 *  server that writes them and the screens that explain them.
 *
 *  Members, requests and quotations are writable through the generic collection
 *  router; the writer writes a request's or a quotation's lines in the same
 *  transaction as the row. **Accepting a quotation is not** a generic write: it
 *  must reject the request's other quotations, move the request to `ordered`
 *  and create the order with its lines, all in one transaction, so it has a
 *  bespoke route (`POST /parts-network/quotations/:id/accept`) the way
 *  procurement's approvals do. `acceptQuotationBody` below is what that route
 *  takes.
 *
 *  Every `code` (`NWM-0001`, `NRQ-0001`, `NQT-0001`, `NOR-0001`) and every
 *  status timestamp is assigned server-side from the transition, never accepted
 *  as input — the discipline `equipmentWarranties.claimedAt` set.
 */
import { z } from 'zod'
import { halalas, isoDate, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/* ----------------------------------------------------------------- members */

export const partsNetworkMemberKind = z.enum(['garage', 'dealer', 'store', 'supplier'])
export type PartsNetworkMemberKind = z.infer<typeof partsNetworkMemberKind>

export const partsNetworkMemberStatus = z.enum(['active', 'pending', 'suspended'])
export type PartsNetworkMemberStatus = z.infer<typeof partsNetworkMemberStatus>

/** The network-member lifecycle (enforced by
 *  `checkTransition('partsNetworkMember', …)` in `rules/transitions.ts`).
 *
 *  A directory status. A `pending` member is activated or suspended; an active
 *  one may be suspended and a suspended one reinstated. Nothing goes back to
 *  `pending` — once the workshop has decided about a member, "not yet decided"
 *  is no longer true. No state is final, but every state is declared, so a
 *  status the table does not recognise fails closed. */
export const PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS: Readonly<
  Record<PartsNetworkMemberStatus, readonly PartsNetworkMemberStatus[]>
> = {
  pending: ['active', 'suspended'],
  active: ['suspended'],
  suspended: ['active'],
}

export const partsNetworkMemberCreate = z.object({
  name: nonEmpty.max(200),
  nameAr: z.string().max(200).optional(),
  kind: partsNetworkMemberKind.optional(),
  city: z.string().max(120).optional(),
  contactName: z.string().max(200).optional(),
  contactPhone: z.string().max(32).optional(),
  contactEmail: z.string().max(254).optional(),
  /** Reuse over invention: a member that is also one of this workshop's own
   *  vendors points at that `suppliers` row rather than duplicating it. */
  supplierId: ulid.nullable().optional(),
  status: partsNetworkMemberStatus.optional(),
  /** Tenths — 4.6 stars is `46` — so a rating is integer arithmetic for the
   *  same reason money is halalas. */
  ratingTenths: z.number().int().min(0).max(50).nullable().optional(),
  notes: z.string().max(2000).optional(),
})
export type PartsNetworkMemberCreate = z.infer<typeof partsNetworkMemberCreate>

export const partsNetworkMemberUpdate = partsNetworkMemberCreate.partial()
export type PartsNetworkMemberUpdate = z.infer<typeof partsNetworkMemberUpdate>

export const partsNetworkMemberRow = appRow({
  /** `NWM-0001` — the human member code. */
  id: z.string(),
  code: z.string(),
  name: z.string(),
  nameAr: z.string().nullable(),
  kind: partsNetworkMemberKind,
  city: z.string().nullable(),
  contactName: z.string().nullable(),
  contactPhone: z.string().nullable(),
  contactEmail: z.string().nullable(),
  supplierId: z.string().nullable(),
  status: partsNetworkMemberStatus,
  ratingTenths: z.number().nullable(),
  /** `46` presented as `4.6`; null when unrated, never a fabricated default. */
  rating: z.number().nullable(),
  notes: z.string().nullable(),
})
export type PartsNetworkMemberRow = z.infer<typeof partsNetworkMemberRow>

/* ---------------------------------------------------------------- requests */

/** `outgoing` — this workshop asked the network. `incoming` — a member asked
 *  this workshop. Both are this tenant's own rows; see the header. */
export const partsNetworkDirection = z.enum(['outgoing', 'incoming'])
export type PartsNetworkDirection = z.infer<typeof partsNetworkDirection>

export const partsNetworkUrgency = z.enum(['low', 'normal', 'high', 'urgent'])
export type PartsNetworkUrgency = z.infer<typeof partsNetworkUrgency>

export const partsNetworkRequestStatus = z.enum(['open', 'quoted', 'ordered', 'closed', 'cancelled'])
export type PartsNetworkRequestStatus = z.infer<typeof partsNetworkRequestStatus>

/** The network-request lifecycle (enforced by
 *  `checkTransition('partsNetworkRequest', …)`).
 *
 *  `quoted` and `ordered` are entered only by what they describe: the first
 *  quotation arriving (the quotation writer) and a quotation being accepted
 *  (`POST /parts-network/quotations/:id/accept`, which also raises the order).
 *  Neither is in the edit whitelist, so a PATCH cannot mark a request ordered
 *  with no order behind it. An edit may cancel an open or quoted request and
 *  close an ordered one — the actions the Parts Network screen offers.
 *  `closed` and `cancelled` are final: a need that comes back is a new
 *  request, so the quotations the closed one gathered stay attached to it. */
export const PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS: Readonly<
  Record<PartsNetworkRequestStatus, readonly PartsNetworkRequestStatus[]>
> = {
  open: ['quoted', 'ordered', 'closed', 'cancelled'],
  quoted: ['ordered', 'closed', 'cancelled'],
  ordered: ['closed'],
  closed: [],
  cancelled: [],
}

/** How many part lines one request may carry. A parts request is one job's
 *  or one restock's parts, not a catalogue upload. */
export const PARTS_NETWORK_MAX_LINES = 50

/** One part a request asks for. */
export const partsNetworkRequestLineInput = z.object({
  /** This workshop's own `parts.sku`, when it stocks the part — a loose
   *  reference, because the network trades parts this workshop may never
   *  have carried. */
  partSku: z.string().max(64).optional(),
  partName: nonEmpty.max(200),
  /** The manufacturer's part number, which is what the network matches on. */
  partNumber: z.string().max(64).optional(),
  qty: z.number().int().min(1).max(100000),
  notes: z.string().max(2000).optional(),
})
export type PartsNetworkRequestLineInput = z.infer<typeof partsNetworkRequestLineInput>

/** The single-part fields a request was written with before it carried lines.
 *  Still accepted, as exactly one line; never together with `lines`. */
const SINGLE_PART_FIELDS = ['partSku', 'partName', 'partNumber', 'qty'] as const

const partsNetworkRequestFields = z.object({
  direction: partsNetworkDirection.optional(),
  memberId: ulid.nullable().optional(),
  memberName: z.string().max(200).optional(),
  /** The parts asked for, in the order the form listed them. */
  lines: z.array(partsNetworkRequestLineInput).min(1).max(PARTS_NETWORK_MAX_LINES).optional(),
  /* The single-part form (one line), kept so a caller written before lines
   * existed keeps working. */
  partSku: z.string().max(64).optional(),
  partName: nonEmpty.max(200).optional(),
  partNumber: z.string().max(64).optional(),
  qty: z.number().int().min(1).max(100000).optional(),
  urgency: partsNetworkUrgency.optional(),
  vehicleInfo: z.string().max(200).optional(),
  jobCode: z.string().max(32).optional(),
  neededBy: isoDate.optional(),
  status: partsNetworkRequestStatus.optional(),
  notes: z.string().max(2000).optional(),
})

/** A body names its parts one way: `lines`, or the single-part fields. On a
 *  create one of the two is required (`partName` carries the single part). */
function oneFormOfParts(required: boolean) {
  return (value: Partial<Record<(typeof SINGLE_PART_FIELDS)[number] | 'lines', unknown>>, ctx: z.RefinementCtx) => {
    const single = SINGLE_PART_FIELDS.find((key) => value[key] !== undefined)
    if (value.lines !== undefined && single) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [single],
        message: 'Send the part lines or the single-part fields, not both.',
      })
    } else if (required && value.lines === undefined && value.partName === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['lines'],
        message: 'A request needs at least one part line.',
      })
    }
  }
}

export const partsNetworkRequestCreate = partsNetworkRequestFields.superRefine(oneFormOfParts(true))
export type PartsNetworkRequestCreate = z.infer<typeof partsNetworkRequestCreate>

/** `direction` is fixed at creation: a request that came in cannot be
 *  relabelled as one that went out, which would rewrite who asked whom.
 *  `lines` replaces every line and is refused once a quotation has arrived —
 *  the quotations priced those lines. The single-part fields edit a one-line
 *  request's line, under the same rule. */
export const partsNetworkRequestUpdate = partsNetworkRequestFields
  .partial()
  .omit({ direction: true })
  .superRefine(oneFormOfParts(false))
export type PartsNetworkRequestUpdate = z.infer<typeof partsNetworkRequestUpdate>

/** The lines a request body names: `lines` as given, or the single-part form
 *  as one line. Null when the body names no parts (an edit of other fields). */
export function partsNetworkRequestLinesOf(input: {
  lines?: readonly PartsNetworkRequestLineInput[]
  partSku?: string
  partName?: string
  partNumber?: string
  qty?: number
}): PartsNetworkRequestLineInput[] | null {
  if (input.lines) return input.lines.map((line) => ({ ...line }))
  if (input.partName === undefined) return null
  return [
    {
      partName: input.partName,
      qty: input.qty ?? 1,
      ...(input.partSku === undefined ? {} : { partSku: input.partSku }),
      ...(input.partNumber === undefined ? {} : { partNumber: input.partNumber }),
    },
  ]
}

/** The request header as a summary of its lines: line 1's part, and the
 *  quantity summed across lines. What the server writes to the single-part
 *  columns, so a reader of the header (the supplier portal, the procurement
 *  task lists) reads a true summary. */
export function partsNetworkRequestSummary(
  lines: readonly Pick<PartsNetworkRequestLineInput, 'partSku' | 'partName' | 'partNumber' | 'qty'>[],
): { partSku: string | null; partName: string; partNumber: string | null; qty: number } {
  const first = lines[0]
  if (!first) throw new Error('a request has at least one part line')
  return {
    partSku: first.partSku ?? null,
    partName: first.partName,
    partNumber: first.partNumber ?? null,
    qty: lines.reduce((sum, line) => sum + line.qty, 0),
  }
}

export const partsNetworkRequestLineRow = z.object({
  /** The line's ULID — what a quotation line names in `requestLineId`. */
  id: z.string(),
  lineNo: z.number(),
  partSku: z.string().nullable(),
  partName: z.string(),
  partNumber: z.string().nullable(),
  qty: z.number(),
  notes: z.string().nullable(),
})
export type PartsNetworkRequestLineRow = z.infer<typeof partsNetworkRequestLineRow>

export const partsNetworkRequestRow = appRow({
  /** `NRQ-0001` — the human request code. */
  id: z.string(),
  code: z.string(),
  direction: partsNetworkDirection,
  memberId: z.string().nullable(),
  memberName: z.string().nullable(),
  /** Line 1's, a summary: see `partsNetworkRequestSummary`. */
  partSku: z.string().nullable(),
  partName: z.string(),
  partNumber: z.string().nullable(),
  /** The quantity summed across every line. */
  qty: z.number(),
  /** The parts asked for, by `lineNo`. */
  lines: z.array(partsNetworkRequestLineRow),
  lineCount: z.number(),
  urgency: partsNetworkUrgency,
  vehicleInfo: z.string().nullable(),
  jobCode: z.string().nullable(),
  neededBy: z.string().nullable(),
  status: partsNetworkRequestStatus,
  /** Maintained by the server as quotations arrive, never posted. */
  quotationCount: z.number(),
  quotedAt: z.string().nullable(),
  orderedAt: z.string().nullable(),
  closedAt: z.string().nullable(),
  notes: z.string().nullable(),
})
export type PartsNetworkRequestRow = z.infer<typeof partsNetworkRequestRow>

/* -------------------------------------------------------------- quotations */

export const partsNetworkCondition = z.enum(['new', 'used', 'oem', 'aftermarket'])
export type PartsNetworkCondition = z.infer<typeof partsNetworkCondition>

export const partsNetworkQuotationStatus = z.enum(['pending', 'accepted', 'rejected', 'withdrawn'])
export type PartsNetworkQuotationStatus = z.infer<typeof partsNetworkQuotationStatus>

/** The quotation lifecycle (enforced by
 *  `checkTransition('partsNetworkQuotation', …)`).
 *
 *  A quotation is born `pending` and leaves it exactly once. `accepted` is
 *  entered only by the accept action, which rejects the siblings and raises
 *  the order in the same transaction; `rejected` and `withdrawn` are edits
 *  (the edit whitelist mirrors `partsNetworkQuotationUpdate`). All three are
 *  final, so an accepted quotation — one an order was raised against — can no
 *  longer be edited to rejected. */
export const PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS: Readonly<
  Record<PartsNetworkQuotationStatus, readonly PartsNetworkQuotationStatus[]>
> = {
  pending: ['accepted', 'rejected', 'withdrawn'],
  accepted: [],
  rejected: [],
  withdrawn: [],
}

/** One request line as a quotation prices it. */
export const partsNetworkQuotationLineInput = z.object({
  /** The request line priced — one of the request's own `lines[].id`. */
  requestLineId: ulid,
  unitPriceHalalas: halalas,
  /** How many the member can supply. May be fewer than requested; the screen
   *  marks the line short, and accepting orders no more than this. */
  qtyAvailable: z.number().int().min(0).max(100000),
})
export type PartsNetworkQuotationLineInput = z.infer<typeof partsNetworkQuotationLineInput>

/** The single-price fields a quotation was written with before lines. Still
 *  accepted for a one-line request, as that line's price; never with `lines`. */
const SINGLE_PRICE_FIELDS = ['unitPriceHalalas', 'qtyAvailable'] as const

const partsNetworkQuotationFields = z.object({
  requestId: ulid,
  memberId: ulid.nullable().optional(),
  memberName: nonEmpty.max(200),
  /** The lines this member prices. Lines it cannot supply are left out; at
   *  least one is priced, and no line twice. */
  lines: z.array(partsNetworkQuotationLineInput).min(1).max(PARTS_NETWORK_MAX_LINES).optional(),
  unitPriceHalalas: halalas.optional(),
  qtyAvailable: z.number().int().min(0).max(100000).optional(),
  leadTimeDays: z.number().int().min(0).max(3650).nullable().optional(),
  condition: partsNetworkCondition.optional(),
  warrantyMonths: z.number().int().min(0).max(600).nullable().optional(),
  notes: z.string().max(2000).optional(),
})

function oneFormOfPrice(required: boolean) {
  return (
    value: { lines?: readonly PartsNetworkQuotationLineInput[]; unitPriceHalalas?: number; qtyAvailable?: number },
    ctx: z.RefinementCtx,
  ) => {
    const single = SINGLE_PRICE_FIELDS.find((key) => value[key] !== undefined)
    if (value.lines !== undefined && single) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [single],
        message: 'Send the priced lines or the single price, not both.',
      })
    } else if (required && value.lines === undefined && value.unitPriceHalalas === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['lines'],
        message: 'A quotation prices at least one part line.',
      })
    }
    const seen = new Set<string>()
    value.lines?.forEach((line, index) => {
      if (seen.has(line.requestLineId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['lines', index, 'requestLineId'],
          message: 'A quotation prices each part line once.',
        })
      }
      seen.add(line.requestLineId)
    })
  }
}

/** `status` is **not** accepted on create: a quotation is born `pending`, and
 *  the only way to `accepted` is the accept route, which also has to reject the
 *  siblings and raise the order. A create that could declare itself accepted
 *  would leave the request and the order behind. Neither is a total: the
 *  server computes it from the lines (`partsNetworkQuotationCoverage`). */
export const partsNetworkQuotationCreate = partsNetworkQuotationFields.superRefine(oneFormOfPrice(true))
export type PartsNetworkQuotationCreate = z.infer<typeof partsNetworkQuotationCreate>

/** `requestId` is fixed, and `accepted` is refused here so the one transition
 *  with invariants behind it cannot be reached by a plain `PATCH`. Withdrawing
 *  or rejecting a quotation carries no invariant, so both stay ordinary writes.
 *  Prices (`lines`, or the single price of a one-line quote) change only while
 *  the quotation is pending; there is no counter-offer. */
export const partsNetworkQuotationUpdate = partsNetworkQuotationFields
  .partial()
  .omit({ requestId: true })
  .extend({ status: z.enum(['pending', 'rejected', 'withdrawn']).optional() })
  .superRefine(oneFormOfPrice(false))
export type PartsNetworkQuotationUpdate = z.infer<typeof partsNetworkQuotationUpdate>

/** One request line against one quotation, as the comparison reads it. */
export interface PartsNetworkLineCoverage {
  requestLineId: string
  requestedQty: number
  /** Null when the quotation does not price this line. */
  unitPriceHalalas: number | null
  qtyAvailable: number
  /** `min(requested, available)` — what accepting orders by default. */
  orderableQty: number
  lineTotalHalalas: number
  /** `quoted` covers the request; `short` is priced but below it;
   *  `not_quoted` is a line the member left out. */
  state: 'quoted' | 'short' | 'not_quoted'
}

/** **The quotation-total rule.** A quotation's total is the sum, over the
 *  request lines it prices, of `min(requested qty, qty available) × unit
 *  price`: what accepting it with no quantities given actually orders, line by
 *  line (`POST /parts-network/quotations/:id/accept`). It is *not*
 *  `requested × price`, which would quote a figure for parts the member said
 *  it cannot supply. A total alone therefore never reads as "the whole
 *  request": each line also says whether it is covered, short or not quoted,
 *  and the screens show that beside the total.
 *
 *  `requestLines` are the request's lines (`id`, `qty`), in `lineNo` order;
 *  `quotationLines` the quotation's priced lines. A priced line naming no
 *  request line is ignored here — the server refuses one on write. */
export function partsNetworkQuotationCoverage(
  requestLines: readonly { id: string; qty: number }[],
  quotationLines: readonly { requestLineId: string; unitPriceHalalas: number; qtyAvailable: number }[],
): { totalHalalas: number; quotedLines: number; shortLines: number; missingLines: number; lines: PartsNetworkLineCoverage[] } {
  const priced = new Map(quotationLines.map((line) => [line.requestLineId, line]))
  const lines = requestLines.map((requestLine): PartsNetworkLineCoverage => {
    const quote = priced.get(requestLine.id)
    if (!quote) {
      return {
        requestLineId: requestLine.id,
        requestedQty: requestLine.qty,
        unitPriceHalalas: null,
        qtyAvailable: 0,
        orderableQty: 0,
        lineTotalHalalas: 0,
        state: 'not_quoted',
      }
    }
    const orderableQty = Math.min(requestLine.qty, quote.qtyAvailable)
    return {
      requestLineId: requestLine.id,
      requestedQty: requestLine.qty,
      unitPriceHalalas: quote.unitPriceHalalas,
      qtyAvailable: quote.qtyAvailable,
      orderableQty,
      lineTotalHalalas: orderableQty * quote.unitPriceHalalas,
      state: quote.qtyAvailable < requestLine.qty ? 'short' : 'quoted',
    }
  })
  return {
    totalHalalas: lines.reduce((sum, line) => sum + line.lineTotalHalalas, 0),
    quotedLines: lines.filter((line) => line.state !== 'not_quoted').length,
    shortLines: lines.filter((line) => line.state === 'short').length,
    missingLines: lines.filter((line) => line.state === 'not_quoted').length,
    lines,
  }
}

export const partsNetworkQuotationLineRow = z.object({
  id: z.string(),
  requestLineId: z.string(),
  unitPriceHalalas: z.number(),
  qtyAvailable: z.number(),
})
export type PartsNetworkQuotationLineRow = z.infer<typeof partsNetworkQuotationLineRow>

export const partsNetworkQuotationRow = appRow({
  /** `NQT-0001` — the human quotation code. */
  id: z.string(),
  code: z.string(),
  requestId: z.string(),
  memberId: z.string().nullable(),
  memberName: z.string(),
  /** The first priced line's unit price (lowest request `lineNo`), a summary;
   *  `lines` holds every price. */
  unitPriceHalalas: z.number(),
  /** `unitPriceHalalas` formatted, so two screens cannot disagree about it. */
  unitPrice: z.string(),
  /** Summed across the priced lines. */
  qtyAvailable: z.number(),
  /** The priced lines. */
  lines: z.array(partsNetworkQuotationLineRow),
  /** `partsNetworkQuotationCoverage(...).totalHalalas`, computed by the server. */
  totalHalalas: z.number(),
  /** `totalHalalas` formatted. */
  total: z.string(),
  leadTimeDays: z.number().nullable(),
  condition: partsNetworkCondition,
  warrantyMonths: z.number().nullable(),
  status: partsNetworkQuotationStatus,
  acceptedAt: z.string().nullable(),
  rejectedAt: z.string().nullable(),
  notes: z.string().nullable(),
})
export type PartsNetworkQuotationRow = z.infer<typeof partsNetworkQuotationRow>

/* ------------------------------------------------------------------ orders */

/** `outbound` — this workshop buys. `inbound` — this workshop fulfils. */
export const partsNetworkOrderDirection = z.enum(['outbound', 'inbound'])
export type PartsNetworkOrderDirection = z.infer<typeof partsNetworkOrderDirection>

export const partsNetworkOrderStatus = z.enum(['placed', 'shipped', 'received', 'cancelled'])
export type PartsNetworkOrderStatus = z.infer<typeof partsNetworkOrderStatus>

/** The network-order lifecycle (enforced by
 *  `checkTransition('partsNetworkOrder', …)`).
 *
 *  An order is born `placed` by the accept action. It may ship and then be
 *  received, be received directly (a counter collection), or be cancelled
 *  until it arrives. `received` and `cancelled` are final. */
export const PARTS_NETWORK_ORDER_STATUS_TRANSITIONS: Readonly<
  Record<PartsNetworkOrderStatus, readonly PartsNetworkOrderStatus[]>
> = {
  placed: ['shipped', 'received', 'cancelled'],
  shipped: ['received', 'cancelled'],
  received: [],
  cancelled: [],
}

/** An order is normally *born* from the accept route, which is why nothing here
 *  accepts a total: `totalHalalas` is the sum of the order's line totals, each
 *  `qty × unitPriceHalalas`, computed by the server. A direct create exists for an order agreed outside the quotation
 *  flow (a phone call to a member), which is why `requestId`/`quotationId` are
 *  optional rather than required. */
export const partsNetworkOrderCreate = z.object({
  requestId: ulid.nullable().optional(),
  quotationId: ulid.nullable().optional(),
  memberId: ulid.nullable().optional(),
  memberName: nonEmpty.max(200),
  direction: partsNetworkOrderDirection.optional(),
  partName: nonEmpty.max(200),
  qty: z.number().int().min(1).max(100000).optional(),
  unitPriceHalalas: halalas.optional(),
  trackingRef: z.string().max(64).optional(),
  expectedAt: isoDate.optional(),
  notes: z.string().max(2000).optional(),
})
export type PartsNetworkOrderCreate = z.infer<typeof partsNetworkOrderCreate>

/** The lifecycle (`placed` → `shipped` → `received`, or `cancelled`) is a plain
 *  field write: each move sets its own timestamp server-side and touches
 *  nothing else, so it needs no bespoke route the way accepting a quotation
 *  does. `quotationId`/`requestId` are fixed — an order cannot be re-pointed at
 *  a different quotation after the fact. `partName`, `qty` and
 *  `unitPriceHalalas` edit a one-line order's line; an order of several lines
 *  refuses them, because its quantities and prices are the accepted
 *  quotation's, line by line. */
export const partsNetworkOrderUpdate = partsNetworkOrderCreate
  .partial()
  .omit({ requestId: true, quotationId: true })
  .extend({ status: partsNetworkOrderStatus.optional() })
export type PartsNetworkOrderUpdate = z.infer<typeof partsNetworkOrderUpdate>

export const partsNetworkOrderLineRow = z.object({
  id: z.string(),
  /** The request line ordered; null on an order agreed outside a request. */
  requestLineId: z.string().nullable(),
  lineNo: z.number(),
  partName: z.string(),
  qty: z.number(),
  unitPriceHalalas: z.number(),
  /** `qty × unitPriceHalalas`, computed by the server. */
  totalHalalas: z.number(),
})
export type PartsNetworkOrderLineRow = z.infer<typeof partsNetworkOrderLineRow>

export const partsNetworkOrderRow = appRow({
  /** `NOR-0001` — the human order code. */
  id: z.string(),
  code: z.string(),
  requestId: z.string().nullable(),
  quotationId: z.string().nullable(),
  memberId: z.string().nullable(),
  memberName: z.string(),
  direction: partsNetworkOrderDirection,
  /** Line 1's part and price, and the quantity summed — a summary of `lines`. */
  partName: z.string(),
  qty: z.number(),
  unitPriceHalalas: z.number(),
  /** The parts ordered, by `lineNo`. */
  lines: z.array(partsNetworkOrderLineRow),
  totalHalalas: z.number(),
  /** `totalHalalas` formatted at the single boundary that formats money. */
  total: z.string(),
  status: partsNetworkOrderStatus,
  trackingRef: z.string().nullable(),
  expectedAt: z.string().nullable(),
  shippedAt: z.string().nullable(),
  receivedAt: z.string().nullable(),
  cancelledAt: z.string().nullable(),
  notes: z.string().nullable(),
})
export type PartsNetworkOrderRow = z.infer<typeof partsNetworkOrderRow>

/* ------------------------------------------------------- accept a quotation */

/** One line of the order an acceptance raises: how many of a priced request
 *  line to order. Refused above the member's `qtyAvailable` for that line. */
export const acceptQuotationLine = z.object({
  requestLineId: ulid,
  qty: z.number().int().min(1).max(100000),
})
export type AcceptQuotationLine = z.infer<typeof acceptQuotationLine>

/** `POST /parts-network/quotations/:id/accept`. Everything the resulting order
 *  needs beyond the quotation itself is optional, and **nothing about money is
 *  accepted here**: prices come from the quotation's lines and every total is
 *  computed.
 *
 *  With no quantities, the order takes each priced line at
 *  `min(requested, available)` — the quotation's own total — and skips a line
 *  the member has none of. `lines` orders exactly the lines named, at the
 *  quantities named. `qty` is the single-quantity form, for a quotation that
 *  prices one line. */
export const acceptQuotationBody = z
  .object({
    /** How many to order, for a quotation pricing one line. */
    qty: z.number().int().min(1).max(100000).optional(),
    /** Per line, for a quotation pricing several. Each line once. */
    lines: z.array(acceptQuotationLine).min(1).max(PARTS_NETWORK_MAX_LINES).optional(),
    expectedAt: isoDate.optional(),
    notes: z.string().max(2000).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.qty !== undefined && value.lines !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['qty'],
        message: 'Send the quantity per line or one quantity, not both.',
      })
    }
    const seen = new Set<string>()
    value.lines?.forEach((line, index) => {
      if (seen.has(line.requestLineId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['lines', index, 'requestLineId'],
          message: 'Order each part line once.',
        })
      }
      seen.add(line.requestLineId)
    })
  })
export type AcceptQuotationBody = z.infer<typeof acceptQuotationBody>
