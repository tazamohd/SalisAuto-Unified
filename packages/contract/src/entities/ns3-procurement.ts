/** NS3 collections — reorder rules, shipments, parts-network quotes,
 *  purchase tasks, and a read-only supplier-portal view.
 *
 *  All tables are tenant-owned, RLS-scoped, and writable through the
 *  generic collection router. Money is integer halalas. */
import { z } from 'zod'
import { halalas, isoDate, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/* ---------------------------------------------------------- reorder rules */

export const reorderRuleStatus = z.enum(['active', 'paused', 'triggered'])
export type ReorderRuleStatus = z.infer<typeof reorderRuleStatus>

export const reorderRuleCreate = z.object({
  partId: ulid,
  partSku: z.string().max(64),
  partName: nonEmpty.max(200),
  reorderAt: z.number().int().min(0).max(1_000_000),
  orderQty: z.number().int().min(1).max(1_000_000),
  supplierId: ulid.optional(),
  supplierName: z.string().max(200).optional(),
  status: reorderRuleStatus.optional(),
  notes: z.string().max(2000).optional(),
})
export type ReorderRuleCreate = z.infer<typeof reorderRuleCreate>

export const reorderRuleUpdate = reorderRuleCreate.partial()
export type ReorderRuleUpdate = z.infer<typeof reorderRuleUpdate>

export const reorderRuleRow = appRow({
  partId: ulid,
  partSku: z.string(),
  partName: z.string(),
  reorderAt: z.number().int(),
  orderQty: z.number().int(),
  supplierId: ulid.nullable(),
  supplierName: z.string().nullable(),
  status: reorderRuleStatus,
  notes: z.string().nullable(),
})
export type ReorderRuleRow = z.infer<typeof reorderRuleRow>

/* -------------------------------------------------------------- shipments */

export const shipmentStatus = z.enum(['pending', 'in_transit', 'delivered', 'cancelled'])
export type ShipmentStatus = z.infer<typeof shipmentStatus>

export const shipmentCreate = z.object({
  code: z.string().max(32).optional(),
  purchaseOrderId: ulid.optional(),
  supplierId: ulid.optional(),
  supplierName: nonEmpty.max(200),
  carrier: z.string().max(200).optional(),
  trackingNumber: z.string().max(200).optional(),
  status: shipmentStatus.optional(),
  shippedAt: isoDate.optional(),
  expectedAt: isoDate.optional(),
  deliveredAt: isoDate.optional(),
  notes: z.string().max(2000).optional(),
})
export type ShipmentCreate = z.infer<typeof shipmentCreate>

export const shipmentUpdate = shipmentCreate.partial().omit({ code: true })
export type ShipmentUpdate = z.infer<typeof shipmentUpdate>

export const shipmentRow = appRow({
  id: z.string(),
  code: z.string(),
  purchaseOrderId: ulid.nullable(),
  supplierId: ulid.nullable(),
  supplierName: z.string(),
  carrier: z.string().nullable(),
  trackingNumber: z.string().nullable(),
  status: shipmentStatus,
  shippedAt: z.string().nullable(),
  expectedAt: z.string().nullable(),
  deliveredAt: z.string().nullable(),
  notes: z.string().nullable(),
})
export type ShipmentRow = z.infer<typeof shipmentRow>

/* ------------------------------------------------- parts network quotes */

export const partsNetworkQuoteStatus = z.enum(['requested', 'quoted', 'accepted', 'declined', 'expired'])
export type PartsNetworkQuoteStatus = z.infer<typeof partsNetworkQuoteStatus>

export const partsNetworkQuoteCreate = z.object({
  partSku: z.string().max(64),
  partName: nonEmpty.max(200),
  qtyRequested: z.number().int().min(1).max(1_000_000),
  supplierName: nonEmpty.max(200),
  supplierId: ulid.optional(),
  unitPriceHalalas: halalas.optional(),
  leadTimeDays: z.number().int().min(0).max(365).optional(),
  status: partsNetworkQuoteStatus.optional(),
  expiresAt: isoDate.optional(),
  notes: z.string().max(2000).optional(),
})
export type PartsNetworkQuoteCreate = z.infer<typeof partsNetworkQuoteCreate>

export const partsNetworkQuoteUpdate = partsNetworkQuoteCreate.partial()
export type PartsNetworkQuoteUpdate = z.infer<typeof partsNetworkQuoteUpdate>

export const partsNetworkQuoteRow = appRow({
  partSku: z.string(),
  partName: z.string(),
  qtyRequested: z.number().int(),
  supplierName: z.string(),
  supplierId: ulid.nullable(),
  unitPrice: z.string().nullable(),
  unitPriceHalalas: z.number().int().nullable(),
  leadTimeDays: z.number().int().nullable(),
  status: partsNetworkQuoteStatus,
  expiresAt: z.string().nullable(),
  notes: z.string().nullable(),
})
export type PartsNetworkQuoteRow = z.infer<typeof partsNetworkQuoteRow>

/* -------------------------------------------------------- purchase tasks */

export const purchaseTaskStatus = z.enum(['open', 'in_progress', 'done', 'cancelled'])
export type PurchaseTaskStatus = z.infer<typeof purchaseTaskStatus>

export const purchaseTaskPriority = z.enum(['low', 'normal', 'high', 'urgent'])
export type PurchaseTaskPriority = z.infer<typeof purchaseTaskPriority>

export const purchaseTaskCreate = z.object({
  title: nonEmpty.max(300),
  description: z.string().max(2000).optional(),
  purchaseOrderId: ulid.optional(),
  assignedTo: z.string().max(200).optional(),
  priority: purchaseTaskPriority.optional(),
  status: purchaseTaskStatus.optional(),
  dueAt: isoDate.optional(),
  notes: z.string().max(2000).optional(),
})
export type PurchaseTaskCreate = z.infer<typeof purchaseTaskCreate>

export const purchaseTaskUpdate = purchaseTaskCreate.partial()
export type PurchaseTaskUpdate = z.infer<typeof purchaseTaskUpdate>

export const purchaseTaskRow = appRow({
  title: z.string(),
  description: z.string().nullable(),
  purchaseOrderId: ulid.nullable(),
  assignedTo: z.string().nullable(),
  priority: purchaseTaskPriority,
  status: purchaseTaskStatus,
  dueAt: z.string().nullable(),
  notes: z.string().nullable(),
})
export type PurchaseTaskRow = z.infer<typeof purchaseTaskRow>
