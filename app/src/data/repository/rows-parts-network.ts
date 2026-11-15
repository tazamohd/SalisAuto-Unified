import type { EntityMeta } from './types'

/* ------------------------------------------- parts supply network (BLK-004)
 *
 * The four collections behind the eight parts-network screens, which all
 * rendered an honest "no data source yet" shell. No design fixture — the
 * shapes are declared here rather than inferred, like `NotificationRow`.
 *
 * Nothing in this domain crosses the tenant boundary: every row belongs to one
 * organization, and a `memberId` names a counterparty in *this* tenant's own
 * directory, never a foreign org. `direction` is what makes that honest — an
 * `incoming` request is one this workshop recorded as sent to it. See
 * `server/drizzle/0024_parts_network.sql`. */

/** A participant this workshop trades parts with. `supplierId` points at the
 *  matching `suppliers` row when the member is also a vendor of record, rather
 *  than duplicating the vendor concept. */
export interface PartsNetworkMemberRow extends EntityMeta {
  id: string
  code: string
  name: string
  nameAr: string | null
  kind: 'garage' | 'dealer' | 'store' | 'supplier'
  city: string | null
  contactName: string | null
  contactPhone: string | null
  contactEmail: string | null
  supplierId: string | null
  status: 'active' | 'pending' | 'suspended'
  ratingTenths: number | null
  /** `46` presented as `4.6`; null when unrated, never a fabricated default. */
  rating: number | null
  notes: string | null
}

/** A part request. `outgoing` went out to the network, `incoming` came in from
 *  a member — the Incoming view is a filtered read over this one collection,
 *  not a second table. `quotationCount` and every `*At` are server-maintained. */
export interface PartsNetworkRequestLineRow {
  /** What a quotation line names in `requestLineId`. */
  id: string
  lineNo: number
  partSku: string | null
  partName: string
  partNumber: string | null
  qty: number
  notes: string | null
}

export interface PartsNetworkRequestRow extends EntityMeta {
  id: string
  code: string
  direction: 'outgoing' | 'incoming'
  memberId: string | null
  memberName: string | null
  /** A summary of `lines` (migration 0155): line 1's part, with `qty` the
   *  total across every line. `lines` is the request itself. */
  partSku: string | null
  partName: string
  partNumber: string | null
  qty: number
  lines: PartsNetworkRequestLineRow[]
  lineCount: number
  urgency: 'low' | 'normal' | 'high' | 'urgent'
  vehicleInfo: string | null
  jobCode: string | null
  neededBy: string | null
  status: 'open' | 'quoted' | 'ordered' | 'closed' | 'cancelled'
  quotationCount: number
  quotedAt: string | null
  orderedAt: string | null
  closedAt: string | null
  notes: string | null
}

/** A member's offer against a request. `accepted` is unreachable through the
 *  generic `PATCH` — accepting also rejects the siblings and raises the order,
 *  so it goes through `partsNetwork.acceptQuotation` (live only). */
export interface PartsNetworkQuotationLineRow {
  id: string
  requestLineId: string
  unitPriceHalalas: number
  qtyAvailable: number
}

export interface PartsNetworkQuotationRow extends EntityMeta {
  id: string
  code: string
  requestId: string
  memberId: string | null
  memberName: string
  /** Summaries of `lines`: the first priced line's price, and the
   *  availability summed. A request line absent from `lines` is not quoted. */
  unitPriceHalalas: number
  unitPrice: string
  qtyAvailable: number
  lines: PartsNetworkQuotationLineRow[]
  /** The quotation-total rule — `partsNetworkQuotationCoverage` in the
   *  contract: Σ min(requested, available) × price over the priced lines. */
  totalHalalas: number
  total: string
  leadTimeDays: number | null
  condition: 'new' | 'used' | 'oem' | 'aftermarket'
  warrantyMonths: number | null
  status: 'pending' | 'accepted' | 'rejected' | 'withdrawn'
  acceptedAt: string | null
  rejectedAt: string | null
  notes: string | null
}

export interface PartsNetworkOrderLineRow {
  id: string
  /** Null on an order agreed outside a request. */
  requestLineId: string | null
  lineNo: number
  partName: string
  qty: number
  unitPriceHalalas: number
  totalHalalas: number
}

/** An accepted quotation, become an order. `outbound` is one this workshop
 *  placed, `inbound` one it is fulfilling; the total is computed server-side. */
export interface PartsNetworkOrderRow extends EntityMeta {
  id: string
  code: string
  requestId: string | null
  quotationId: string | null
  memberId: string | null
  memberName: string
  direction: 'outbound' | 'inbound'
  /** A summary of `lines`: line 1's part and price, `qty` and the total
   *  summed across every line. */
  partName: string
  qty: number
  unitPriceHalalas: number
  totalHalalas: number
  total: string
  lines: PartsNetworkOrderLineRow[]
  status: 'placed' | 'shipped' | 'received' | 'cancelled'
  trackingRef: string | null
  expectedAt: string | null
  shippedAt: string | null
  receivedAt: string | null
  cancelledAt: string | null
  notes: string | null
}
