/** The supplier portal (`drizzle/0155`–`0159`, `server/src/partner/supplier/`).
 *
 *  A parts supplier that is a SALIS partner sees four things a linked workshop
 *  has already written (its parts requests aimed at the supplier, and the
 *  purchase orders it sent) and keeps four things of its own (its catalogue,
 *  its quotations, its answers to orders, its invoices and the payments it
 *  records). Every money field is integer halalas; every date a workshop reads
 *  is an ISO string.
 *
 *  Inputs are strict zod objects the server parses; the `…View` shapes are what
 *  the routes return, declared as zod so the app imports their types without
 *  keeping a second copy. */
import { z } from 'zod'
import { halalas, isoDate, isoDateTime, ulid } from '../primitives'
import type { LocalizedMessage } from './document-verification'

/* ------------------------------------------------------------- vocabulary */

export const SUPPLIER_PART_CONDITIONS = ['oem', 'aftermarket', 'used'] as const
export const supplierPartCondition = z.enum(SUPPLIER_PART_CONDITIONS)
export type SupplierPartCondition = z.infer<typeof supplierPartCondition>

export const SUPPLIER_DELIVERY_WINDOWS = ['2h', 'today', 'tomorrow'] as const
export const supplierDeliveryWindow = z.enum(SUPPLIER_DELIVERY_WINDOWS)
export type SupplierDeliveryWindow = z.infer<typeof supplierDeliveryWindow>

export const supplierFulfilmentStatus = z.enum(['confirmed', 'dispatched', 'delivered', 'declined'])
export type SupplierFulfilmentStatus = z.infer<typeof supplierFulfilmentStatus>

export const supplierInvoiceStatus = z.enum(['draft', 'issued', 'partially_paid', 'paid', 'void'])
export type SupplierInvoiceStatus = z.infer<typeof supplierInvoiceStatus>

export const SUPPLIER_PAYMENT_METHODS = ['bank_transfer', 'cash', 'mada', 'cheque'] as const
export const supplierPaymentMethod = z.enum(SUPPLIER_PAYMENT_METHODS)
export type SupplierPaymentMethod = z.infer<typeof supplierPaymentMethod>

/** What the refused «send to the tax authority» action says, in both
 *  languages. The same wording the server's 503 carries in `messages`. */
export const SUPPLIER_EINVOICE_NOT_CONFIGURED_MESSAGE: LocalizedMessage = {
  en: 'Sending this invoice to the tax authority is not available yet. The invoice is saved and can be shared with the workshop; it is not marked as submitted.',
  ar: 'إرسال هذه الفاتورة إلى هيئة الزكاة والضريبة والجمارك غير متاح بعد. الفاتورة محفوظة ويمكن مشاركتها مع الورشة، ولم تُسجَّل كمُرسَلة.',
}

/* ---------------------------------------------------------------- overview */

export const supplierOverview = z.object({
  linkedWorkshops: z.number().int().min(0),
  /** Requests aimed at this supplier that it has not answered. */
  openRequests: z.number().int().min(0),
  urgentRequests: z.number().int().min(0),
  /** Orders the workshop sent that the supplier has not confirmed or declined. */
  ordersToConfirm: z.number().int().min(0),
  /** Confirmed or dispatched, not yet delivered. */
  ordersToDeliver: z.number().int().min(0),
  lowStockItems: z.number().int().min(0),
  outOfStockItems: z.number().int().min(0),
  receivablesHalalas: halalas,
  overdueHalalas: halalas,
  salesThisMonthHalalas: halalas,
  /** Mean minutes between a request arriving and the supplier's first answer,
   *  over answered requests; null when none has been answered. */
  averageResponseMinutes: z.number().int().min(0).nullable(),
  /** Delivered on or before the order's expected date, as a whole percent of
   *  delivered orders that had one; null when there is nothing to measure. */
  onTimeDeliveryPercent: z.number().int().min(0).max(100).nullable(),
})
export type SupplierOverview = z.infer<typeof supplierOverview>

/* ---------------------------------------------------------------- requests */

export const supplierRequestFilter = z.enum(['open', 'urgent', 'answered', 'all'])
export type SupplierRequestFilter = z.infer<typeof supplierRequestFilter>

export const supplierOfferView = z.object({
  id: ulid,
  condition: supplierPartCondition.nullable(),
  unitPriceHalalas: halalas.nullable(),
  qtyAvailable: z.number().int().min(0).nullable(),
  deliveryWindow: supplierDeliveryWindow.nullable(),
  warrantyMonths: z.number().int().min(0).nullable(),
  status: z.enum(['sent', 'declined', 'withdrawn', 'accepted', 'rejected']),
  note: z.string().nullable(),
  createdAt: isoDateTime,
})
export type SupplierOfferView = z.infer<typeof supplierOfferView>

export const supplierRequestView = z.object({
  id: ulid,
  code: z.string(),
  workshopId: ulid,
  workshopName: z.string(),
  partName: z.string(),
  partNumber: z.string().nullable(),
  qty: z.number().int().min(1),
  urgency: z.enum(['low', 'normal', 'high', 'urgent']),
  vehicleInfo: z.string().nullable(),
  neededBy: isoDate.nullable(),
  notes: z.string().nullable(),
  /** The workshop's own status for the request. */
  status: z.string(),
  createdAt: isoDateTime,
  offers: z.array(supplierOfferView),
  /** The supplier said it cannot supply this. */
  declined: z.boolean(),
})
export type SupplierRequestView = z.infer<typeof supplierRequestView>

export const supplierOfferInput = z
  .object({
    condition: supplierPartCondition,
    unitPriceHalalas: halalas,
    qtyAvailable: z.number().int().min(0).max(1_000_000),
    deliveryWindow: supplierDeliveryWindow,
    warrantyMonths: z.number().int().min(0).max(120).optional(),
    catalogItemId: ulid.optional(),
  })
  .strict()
export type SupplierOfferInput = z.infer<typeof supplierOfferInput>

/** One answer: one to three offers, one per condition. */
export const supplierQuoteCreate = z
  .object({
    offers: z.array(supplierOfferInput).min(1).max(3),
    note: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((v) => new Set(v.offers.map((o) => o.condition)).size === v.offers.length, {
    message: 'Send one offer per condition.',
    path: ['offers'],
  })
export type SupplierQuoteCreate = z.infer<typeof supplierQuoteCreate>

export const supplierQuoteDecline = z.object({ note: z.string().trim().max(500).optional() }).strict()

/* ------------------------------------------------------------------ orders */

export const supplierOrderTab = z.enum(['confirm', 'deliver', 'delivered', 'declined', 'all'])
export type SupplierOrderTab = z.infer<typeof supplierOrderTab>

export const supplierOrderLineView = z.object({
  id: ulid,
  description: z.string(),
  partSku: z.string().nullable(),
  qty: z.number().int(),
  unitPriceHalalas: halalas,
})

export const supplierFulfilmentView = z.object({
  id: ulid,
  status: supplierFulfilmentStatus,
  confirmedAt: isoDateTime.nullable(),
  etaAt: isoDateTime.nullable(),
  declineReason: z.string().nullable(),
  driverMemberId: ulid.nullable(),
  driverName: z.string().nullable(),
  dispatchedAt: isoDateTime.nullable(),
  deliveredAt: isoDateTime.nullable(),
  receivedByName: z.string().nullable(),
  deliveryNote: z.string().nullable(),
})
export type SupplierFulfilmentView = z.infer<typeof supplierFulfilmentView>

export const supplierOrderView = z.object({
  id: ulid,
  code: z.string(),
  workshopId: ulid,
  workshopName: z.string(),
  /** The workshop's purchase-order status (`sent`, `receiving`, …). */
  status: z.string(),
  subtotalHalalas: halalas,
  taxHalalas: halalas,
  totalHalalas: halalas,
  notes: z.string().nullable(),
  orderedAt: isoDateTime.nullable(),
  expectedAt: isoDateTime.nullable(),
  lines: z.array(supplierOrderLineView),
  fulfilment: supplierFulfilmentView.nullable(),
  /** The live (non-void) invoice raised for this order, when there is one. */
  invoiceId: ulid.nullable(),
})
export type SupplierOrderView = z.infer<typeof supplierOrderView>

export const supplierOrderConfirm = z.object({ etaAt: isoDateTime.optional() }).strict()
export const supplierOrderDecline = z.object({ reason: z.string().trim().min(1).max(300) }).strict()
export const supplierOrderDispatch = z.object({ driverMemberId: ulid, etaAt: isoDateTime.optional() }).strict()
export const supplierOrderDeliver = z
  .object({
    receivedByName: z.string().trim().min(1).max(200),
    note: z.string().trim().max(500).optional(),
  })
  .strict()

export const supplierDriverView = z.object({ memberId: ulid, name: z.string(), role: z.string() })
export type SupplierDriverView = z.infer<typeof supplierDriverView>

/* ----------------------------------------------------------------- catalog */

export const supplierCatalogFilter = z.enum(['all', 'low', 'out'])
export type SupplierCatalogFilter = z.infer<typeof supplierCatalogFilter>

export const supplierCatalogItemView = z.object({
  id: ulid,
  sku: z.string(),
  name: z.string(),
  nameAr: z.string().nullable(),
  brand: z.string().nullable(),
  oemNumber: z.string().nullable(),
  condition: supplierPartCondition,
  unitPriceHalalas: halalas,
  stockQty: z.number().int().min(0),
  lowStockThreshold: z.number().int().min(0),
  leadTimeDays: z.number().int().min(0).nullable(),
  warrantyMonths: z.number().int().min(0).nullable(),
  status: z.enum(['active', 'inactive']),
  updatedAt: isoDateTime,
})
export type SupplierCatalogItemView = z.infer<typeof supplierCatalogItemView>

export const supplierCatalogItemCreate = z
  .object({
    sku: z.string().trim().min(1).max(64),
    name: z.string().trim().min(1).max(200),
    nameAr: z.string().trim().max(200).optional(),
    brand: z.string().trim().max(80).optional(),
    oemNumber: z.string().trim().max(64).optional(),
    condition: supplierPartCondition,
    unitPriceHalalas: halalas,
    stockQty: z.number().int().min(0).max(10_000_000),
    lowStockThreshold: z.number().int().min(0).max(10_000_000).optional(),
    leadTimeDays: z.number().int().min(0).max(365).optional(),
    warrantyMonths: z.number().int().min(0).max(120).optional(),
  })
  .strict()
export type SupplierCatalogItemCreate = z.infer<typeof supplierCatalogItemCreate>

export const supplierCatalogItemUpdate = z
  .object({
    name: z.string().trim().min(1).max(200),
    nameAr: z.string().trim().max(200).nullable(),
    brand: z.string().trim().max(80).nullable(),
    oemNumber: z.string().trim().max(64).nullable(),
    unitPriceHalalas: halalas,
    stockQty: z.number().int().min(0).max(10_000_000),
    lowStockThreshold: z.number().int().min(0).max(10_000_000),
    leadTimeDays: z.number().int().min(0).max(365).nullable(),
    warrantyMonths: z.number().int().min(0).max(120).nullable(),
    status: z.enum(['active', 'inactive']),
  })
  .partial()
  .strict()
export type SupplierCatalogItemUpdate = z.infer<typeof supplierCatalogItemUpdate>

/* ----------------------------------------------------------------- finance */

export const supplierInvoiceView = z.object({
  id: ulid,
  number: z.string(),
  workshopId: ulid,
  workshopName: z.string(),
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
  /** Issued, unpaid balance, and past its due date today. */
  overdue: z.boolean(),
  zatcaStatus: z.enum(['not_submitted', 'pending', 'cleared', 'reported', 'rejected']),
})
export type SupplierInvoiceView = z.infer<typeof supplierInvoiceView>

export const supplierPaymentView = z.object({
  id: ulid,
  invoiceId: ulid,
  invoiceNumber: z.string(),
  workshopId: ulid,
  workshopName: z.string(),
  amountHalalas: halalas,
  receivedOn: isoDate,
  method: supplierPaymentMethod,
  reference: z.string().nullable(),
})
export type SupplierPaymentView = z.infer<typeof supplierPaymentView>

export const supplierReceivableView = z.object({
  workshopId: ulid,
  workshopName: z.string(),
  invoiceCount: z.number().int().min(0),
  outstandingHalalas: halalas,
  overdueHalalas: halalas,
  oldestDueDate: isoDate.nullable(),
})
export type SupplierReceivableView = z.infer<typeof supplierReceivableView>

export const supplierFinanceView = z.object({
  receivables: z.array(supplierReceivableView),
  invoices: z.array(supplierInvoiceView),
  payments: z.array(supplierPaymentView),
  receivedThisMonthHalalas: halalas,
})
export type SupplierFinanceView = z.infer<typeof supplierFinanceView>

export const supplierStatementEntry = z.object({
  date: isoDate,
  kind: z.enum(['invoice', 'payment']),
  reference: z.string(),
  /** What the workshop owes more of: an issued invoice. */
  debitHalalas: halalas,
  /** What it paid. */
  creditHalalas: halalas,
  balanceHalalas: z.number().int(),
})
export const supplierStatementView = z.object({
  workshopId: ulid,
  workshopName: z.string(),
  entries: z.array(supplierStatementEntry),
  closingBalanceHalalas: z.number().int(),
})
export type SupplierStatementView = z.infer<typeof supplierStatementView>

export const supplierInvoiceCreate = z
  .object({
    purchaseOrderId: ulid,
    /** Days from the issue date to the due date. */
    termDays: z.number().int().min(0).max(180).default(30),
  })
  .strict()
export type SupplierInvoiceCreate = z.infer<typeof supplierInvoiceCreate>

export const supplierInvoiceVoid = z.object({ reason: z.string().trim().min(1).max(300) }).strict()

export const supplierPaymentCreate = z
  .object({
    amountHalalas: halalas.refine((n) => n > 0, 'amount must be more than zero'),
    receivedOn: isoDate,
    method: supplierPaymentMethod,
    reference: z.string().trim().max(64).optional(),
  })
  .strict()
export type SupplierPaymentCreate = z.infer<typeof supplierPaymentCreate>

/* ----------------------------------------------------- workshop side (link) */

/** A workshop makes a linked supplier partner one of its vendors of record:
 *  `supplierId` attaches an existing vendor, omitted creates one. */
export const supplierVendorLink = z.object({ supplierId: ulid.optional() }).strict()
export type SupplierVendorLink = z.infer<typeof supplierVendorLink>
