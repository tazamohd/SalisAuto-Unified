/** The workshop's side of the supplier flow (`server/src/routes/workshop-supplier.ts`).
 *
 *  A supplier that is a SALIS partner writes three kinds of row on the
 *  workshop's behalf (`supplier_quotations`, `supplier_fulfilments`,
 *  `supplier_invoices`, drizzle 0157-0159). Those rows carry the workshop's
 *  `org_id`, so the workshop's own staff read them with the ordinary tenant
 *  policy. These are the shapes the workshop screens receive.
 *
 *  Money is integer halalas. The supplier's name is the workshop's own vendor
 *  record (`suppliers`), never the partner's private profile.
 *
 *  Condition vocabulary: the portal stores `oem | aftermarket | used`; the
 *  workshop reads them as "original" and "commercial" parts (the trade terms in
 *  Saudi parts counters), and the compare screen groups on that. */
import { z } from 'zod'
import { halalas, isoDate, isoDateTime, ulid } from '../primitives'
import { supplierFulfilmentStatus, supplierInvoiceStatus, supplierPartCondition, supplierDeliveryWindow } from './partner-supplier'

/* ------------------------------------------------------------ quotations */

export const workshopSupplierOfferStatus = z.enum(['sent', 'accepted', 'rejected', 'withdrawn', 'declined'])
export type WorkshopSupplierOfferStatus = z.infer<typeof workshopSupplierOfferStatus>

export const workshopSupplierOfferView = z.object({
  id: ulid,
  supplierPartnerId: ulid,
  supplierName: z.string(),
  supplierNameAr: z.string().nullable(),
  condition: supplierPartCondition,
  unitPriceHalalas: halalas,
  qtyAvailable: z.number().int().min(0),
  deliveryWindow: supplierDeliveryWindow.nullable(),
  warrantyMonths: z.number().int().min(0).nullable(),
  status: workshopSupplierOfferStatus,
  note: z.string().nullable(),
  createdAt: isoDateTime,
})
export type WorkshopSupplierOfferView = z.infer<typeof workshopSupplierOfferView>

export const workshopSupplierDeclineView = z.object({
  supplierPartnerId: ulid,
  supplierName: z.string(),
  supplierNameAr: z.string().nullable(),
  note: z.string().nullable(),
})
export type WorkshopSupplierDeclineView = z.infer<typeof workshopSupplierDeclineView>

export const workshopSupplierOffers = z.object({
  request: z.object({
    id: ulid,
    code: z.string(),
    partName: z.string(),
    partNumber: z.string().nullable(),
    partSku: z.string().nullable(),
    qty: z.number().int().min(1),
    status: z.string(),
  }),
  offers: z.array(workshopSupplierOfferView),
  declined: z.array(workshopSupplierDeclineView),
})
export type WorkshopSupplierOffers = z.infer<typeof workshopSupplierOffers>

/** Accepting an offer. Only the quantity, delivery date and note are taken from
 *  the browser; the price and the supplier come from the stored offer. */
export const workshopSupplierOfferAccept = z
  .object({
    qty: z.number().int().min(1).max(1_000_000).optional(),
    expectedDate: isoDate.optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict()
export type WorkshopSupplierOfferAccept = z.infer<typeof workshopSupplierOfferAccept>

export const workshopSupplierOfferAccepted = z.object({
  offerId: ulid,
  purchaseOrder: z.object({
    id: ulid,
    code: z.string(),
    status: z.string(),
    totalHalalas: halalas,
  }),
  rejectedOfferCount: z.number().int().min(0),
})
export type WorkshopSupplierOfferAccepted = z.infer<typeof workshopSupplierOfferAccepted>

/* ------------------------------------------------------------ fulfilment */

/** Where an order stands with its supplier. `awaiting` is the order sent and
 *  not yet answered (there is no fulfilment row). The portal's `dispatched` is
 *  shown to the workshop as «on the road». */
export const workshopDeliveryStage = z.enum(['awaiting', 'confirmed', 'on_the_road', 'delivered', 'declined'])
export type WorkshopDeliveryStage = z.infer<typeof workshopDeliveryStage>

export const WORKSHOP_DELIVERY_FILTERS = ['all', ...workshopDeliveryStage.options] as const
export const workshopDeliveryFilter = z.enum(WORKSHOP_DELIVERY_FILTERS)
export type WorkshopDeliveryFilter = z.infer<typeof workshopDeliveryFilter>

export function deliveryStageOf(status: z.infer<typeof supplierFulfilmentStatus> | null): WorkshopDeliveryStage {
  if (status === null) return 'awaiting'
  if (status === 'dispatched') return 'on_the_road'
  return status
}

export const workshopDeliveryView = z.object({
  purchaseOrderId: ulid,
  purchaseOrderCode: z.string(),
  poStatus: z.string(),
  totalHalalas: halalas,
  supplierPartnerId: ulid,
  supplierName: z.string(),
  supplierNameAr: z.string().nullable(),
  orderedAt: isoDateTime.nullable(),
  expectedAt: isoDateTime.nullable(),
  stage: workshopDeliveryStage,
  fulfilmentId: ulid.nullable(),
  confirmedAt: isoDateTime.nullable(),
  etaAt: isoDateTime.nullable(),
  declineReason: z.string().nullable(),
  driverName: z.string().nullable(),
  dispatchedAt: isoDateTime.nullable(),
  deliveredAt: isoDateTime.nullable(),
  /** The proof of delivery: who signed for the goods at the workshop. */
  receivedByName: z.string().nullable(),
  deliveryNote: z.string().nullable(),
  invoiceId: ulid.nullable(),
})
export type WorkshopDeliveryView = z.infer<typeof workshopDeliveryView>

export const workshopDeliveryList = z.object({
  deliveries: z.array(workshopDeliveryView),
  counts: z.object({
    all: z.number().int(),
    awaiting: z.number().int(),
    confirmed: z.number().int(),
    on_the_road: z.number().int(),
    delivered: z.number().int(),
    declined: z.number().int(),
  }),
})
export type WorkshopDeliveryList = z.infer<typeof workshopDeliveryList>

/** What the receiving screen shows beside the goods: the supplier's record for
 *  one order, or `null` when the order has no partner supplier. */
export const workshopOrderFulfilment = z.object({
  delivery: workshopDeliveryView.nullable(),
})
export type WorkshopOrderFulfilment = z.infer<typeof workshopOrderFulfilment>

/* -------------------------------------------------------------- invoices */

/** How the invoice compares with what has been received against its order.
 *  Compared on the pre-VAT subtotal, in halalas, against received quantity x
 *  the order's unit price. */
export const workshopInvoiceMatch = z.enum(['matched', 'billed_over_received', 'billed_under_received', 'not_received'])
export type WorkshopInvoiceMatch = z.infer<typeof workshopInvoiceMatch>

export function matchSupplierInvoice(invoiceSubtotalHalalas: number, receivedValueHalalas: number): WorkshopInvoiceMatch {
  if (receivedValueHalalas <= 0) return 'not_received'
  if (invoiceSubtotalHalalas === receivedValueHalalas) return 'matched'
  return invoiceSubtotalHalalas > receivedValueHalalas ? 'billed_over_received' : 'billed_under_received'
}

export const WORKSHOP_INVOICE_FILTERS = ['all', 'to_review', 'unpaid', 'paid'] as const
export const workshopInvoiceFilter = z.enum(WORKSHOP_INVOICE_FILTERS)
export type WorkshopInvoiceFilter = z.infer<typeof workshopInvoiceFilter>

export const workshopSupplierInvoiceView = z.object({
  id: ulid,
  number: z.string(),
  supplierPartnerId: ulid,
  supplierName: z.string(),
  supplierNameAr: z.string().nullable(),
  purchaseOrderId: ulid,
  purchaseOrderCode: z.string(),
  status: supplierInvoiceStatus,
  issueDate: isoDate.nullable(),
  dueDate: isoDate.nullable(),
  subtotalHalalas: halalas,
  taxHalalas: halalas,
  totalHalalas: halalas,
  paidHalalas: halalas,
  outstandingHalalas: halalas,
  overdue: z.boolean(),
  zatcaStatus: z.enum(['not_submitted', 'pending', 'cleared', 'reported', 'rejected']),
  /** The order's subtotal and what has been received of it, both pre-VAT. */
  orderSubtotalHalalas: halalas,
  receivedValueHalalas: halalas,
  match: workshopInvoiceMatch,
})
export type WorkshopSupplierInvoiceView = z.infer<typeof workshopSupplierInvoiceView>

export const workshopSupplierInvoiceList = z.object({
  invoices: z.array(workshopSupplierInvoiceView),
  counts: z.object({
    all: z.number().int(),
    to_review: z.number().int(),
    unpaid: z.number().int(),
    paid: z.number().int(),
  }),
})
export type WorkshopSupplierInvoiceList = z.infer<typeof workshopSupplierInvoiceList>

export const workshopSupplierInvoiceDetail = z.object({
  invoice: workshopSupplierInvoiceView,
  lines: z.array(
    z.object({
      id: ulid,
      description: z.string(),
      partSku: z.string().nullable(),
      orderedQty: z.number().int(),
      receivedQty: z.number().int(),
      unitPriceHalalas: halalas,
    }),
  ),
  payments: z.array(
    z.object({
      id: ulid,
      amountHalalas: halalas,
      receivedOn: isoDate,
      method: z.string(),
      reference: z.string().nullable(),
    }),
  ),
  delivery: workshopDeliveryView.nullable(),
  /** The workshop's own bill for the same order, when one was recorded. */
  supplierBill: z.object({ id: ulid, code: z.string(), status: z.string(), totalHalalas: halalas }).nullable(),
})
export type WorkshopSupplierInvoiceDetail = z.infer<typeof workshopSupplierInvoiceDetail>
