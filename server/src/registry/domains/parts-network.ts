/** The parts supply network (BLK-004): members, requests, quotations and orders.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { count, dateUS, meta, sarString } from '../../present'
import { orderLinesOf, quotationLinesOf, requestLinesOf, type OrderLine, type QuotationLine, type RequestLine } from '../../parts-network-lines'
import { define, type CollectionDef } from '../types'

export const PARTS_NETWORK_COLLECTIONS: readonly CollectionDef[] = [
  /* ------------------------------------------- parts supply network (BLK-004)
   *
   * Four collections behind the eight parts-network screens that all rendered
   * an honest "no data source yet" shell. Gated on `network`, the module that
   * already expresses parts-network authority — `procurement`/`owner` hold the
   * full set, `parts` holds `vced`, `supplier` holds `vce`, and `technician`
   * holds nothing, so a technician can neither request nor order through the
   * network. No grant was widened for this feature.
   *
   * Members, requests and quotations are writable through the generic router;
   * a request's and a quotation's part lines (`drizzle/0155`) are written by
   * the writer's `afterWrite` in the same transaction, and every read carries
   * them through `augment` (one query per page). Accepting a quotation is the
   * one exception and has its own router (`routes/parts-network.ts`), because
   * it must reject the request's other quotations, move the request to
   * `ordered` and create the order and its lines atomically.
   *
   * Nothing here crosses the tenant boundary: every row is `org_id`-owned
   * under the same RLS as `equipment_warranties`. See
   * `drizzle/0024_parts_network.sql`.
   */
  define({
    key: 'partsNetworkMembers',
    path: 'parts-network/members',
    table: s.partsNetworkMembers,
    module: 'network',
    entity: 'parts_network_member',
    search: ['code', 'name', 'city', 'contactName'],
    sortable: ['code', 'name', 'kind', 'city', 'status', 'ratingTenths', 'createdAt'],
    filterable: ['kind', 'status'],
    defaultSort: { column: 'name', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? null,
      kind: row.kind,
      city: row.city ?? null,
      contactName: row.contactName ?? null,
      contactPhone: row.contactPhone ?? null,
      contactEmail: row.contactEmail ?? null,
      supplierId: row.supplierId ?? null,
      status: row.status,
      ratingTenths: row.ratingTenths ?? null,
      /* Null stays null — an unrated member shows no stars rather than a
       * fabricated zero. */
      rating: row.ratingTenths == null ? null : row.ratingTenths / 10,
      notes: row.notes ?? null,
    }),
  }),

  define({
    key: 'partsNetworkRequests',
    path: 'parts-network/requests',
    table: s.partsNetworkRequests,
    module: 'network',
    entity: 'parts_network_request',
    search: ['code', 'partName', 'partNumber', 'memberName', 'vehicleInfo'],
    sortable: ['code', 'partName', 'qty', 'urgency', 'status', 'neededBy', 'createdAt'],
    /* `direction` is filterable because it is how the Incoming view is served:
     * a filtered read over this one collection, not a second table. */
    filterable: ['direction', 'status', 'urgency', 'memberId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    augment: async (tx, rows) => {
      const lines = await requestLinesOf(tx, rows.map((row) => String(row.id)))
      return rows.map((row) => ({ ...row, lines: lines.get(String(row.id)) ?? [] }))
    },
    present: (row) => {
      const lines = (row as { lines?: RequestLine[] }).lines ?? []
      return {
        ...meta(row),
        id: row.code,
        code: row.code,
        direction: row.direction,
        memberId: row.memberId ?? null,
        memberName: row.memberName ?? null,
        /* Line 1's part and the quantity summed: the header is the summary of
         * `lines` (`partsNetworkRequestSummary`), kept by the writer. */
        partSku: row.partSku ?? null,
        partName: row.partName,
        partNumber: row.partNumber ?? null,
        qty: count(row.qty),
        lines: lines.map((line) => ({
          id: line.id,
          lineNo: line.lineNo,
          partSku: line.partSku ?? null,
          partName: line.partName,
          partNumber: line.partNumber ?? null,
          qty: line.qty,
          notes: line.notes ?? null,
        })),
        lineCount: lines.length,
        urgency: row.urgency,
        vehicleInfo: row.vehicleInfo ?? null,
        jobCode: row.jobCode ?? null,
        neededBy: row.neededBy ? dateUS(row.neededBy) : null,
        status: row.status,
        quotationCount: count(row.quotationCount),
        quotedAt: row.quotedAt ? new Date(row.quotedAt as string | Date).toISOString() : null,
        orderedAt: row.orderedAt ? new Date(row.orderedAt as string | Date).toISOString() : null,
        closedAt: row.closedAt ? new Date(row.closedAt as string | Date).toISOString() : null,
        notes: row.notes ?? null,
      }
    },
  }),

  define({
    key: 'partsNetworkQuotations',
    path: 'parts-network/quotations',
    table: s.partsNetworkQuotations,
    module: 'network',
    entity: 'parts_network_quotation',
    search: ['code', 'memberName'],
    sortable: ['code', 'memberName', 'unitPriceHalalas', 'totalHalalas', 'leadTimeDays', 'status', 'createdAt'],
    filterable: ['requestId', 'status', 'condition', 'memberId'],
    defaultSort: { column: 'unitPriceHalalas', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    augment: async (tx, rows) => {
      const lines = await quotationLinesOf(tx, rows.map((row) => String(row.id)))
      return rows.map((row) => ({ ...row, lines: lines.get(String(row.id)) ?? [] }))
    },
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      requestId: row.requestId,
      memberId: row.memberId ?? null,
      memberName: row.memberName,
      /* The first priced line's price and the availability summed: a summary
       * of `lines`, kept by the writer. */
      unitPriceHalalas: count(row.unitPriceHalalas),
      unitPrice: sarString(row.unitPriceHalalas),
      qtyAvailable: count(row.qtyAvailable),
      lines: ((row as { lines?: QuotationLine[] }).lines ?? []).map((line) => ({
        id: line.id,
        requestLineId: line.requestLineId,
        unitPriceHalalas: count(line.unitPriceHalalas),
        qtyAvailable: line.qtyAvailable,
      })),
      /* Σ min(requested, available) × price over the priced lines — the
       * contract's quotation-total rule, computed by the writer. */
      totalHalalas: count(row.totalHalalas),
      total: sarString(row.totalHalalas),
      leadTimeDays: row.leadTimeDays ?? null,
      condition: row.condition,
      warrantyMonths: row.warrantyMonths ?? null,
      status: row.status,
      acceptedAt: row.acceptedAt ? new Date(row.acceptedAt as string | Date).toISOString() : null,
      rejectedAt: row.rejectedAt ? new Date(row.rejectedAt as string | Date).toISOString() : null,
      notes: row.notes ?? null,
    }),
  }),

  define({
    key: 'partsNetworkOrders',
    path: 'parts-network/orders',
    table: s.partsNetworkOrders,
    module: 'network',
    entity: 'parts_network_order',
    search: ['code', 'memberName', 'partName', 'trackingRef'],
    sortable: ['code', 'memberName', 'partName', 'totalHalalas', 'status', 'expectedAt', 'createdAt'],
    filterable: ['direction', 'status', 'memberId', 'requestId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    augment: async (tx, rows) => {
      const lines = await orderLinesOf(tx, rows.map((row) => String(row.id)))
      return rows.map((row) => ({ ...row, lines: lines.get(String(row.id)) ?? [] }))
    },
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      requestId: row.requestId ?? null,
      quotationId: row.quotationId ?? null,
      memberId: row.memberId ?? null,
      memberName: row.memberName,
      direction: row.direction,
      /* Line 1's part and price, and the quantity summed. */
      partName: row.partName,
      qty: count(row.qty),
      unitPriceHalalas: count(row.unitPriceHalalas),
      lines: ((row as { lines?: OrderLine[] }).lines ?? []).map((line) => ({
        id: line.id,
        requestLineId: line.requestLineId ?? null,
        lineNo: line.lineNo,
        partName: line.partName,
        qty: line.qty,
        unitPriceHalalas: count(line.unitPriceHalalas),
        totalHalalas: count(line.totalHalalas),
      })),
      totalHalalas: count(row.totalHalalas),
      total: sarString(row.totalHalalas),
      status: row.status,
      trackingRef: row.trackingRef ?? null,
      expectedAt: row.expectedAt ? dateUS(row.expectedAt) : null,
      shippedAt: row.shippedAt ? new Date(row.shippedAt as string | Date).toISOString() : null,
      receivedAt: row.receivedAt ? new Date(row.receivedAt as string | Date).toISOString() : null,
      cancelledAt: row.cancelledAt ? new Date(row.cancelledAt as string | Date).toISOString() : null,
      notes: row.notes ?? null,
    }),
  }),
]
