/** Procurement (F-022): suppliers, requisitions, purchase orders and reorder rules.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { count, dateUS, meta, sarString } from '../../present'
import { withPartnerIds, partnerIdOfRow } from '../derive'
import { define, type CollectionDef } from '../types'

export const PROCUREMENT_COLLECTIONS: readonly CollectionDef[] = [
  /* --------------------------------------------------------- procurement (F-022)
   * Suppliers are a writable directory; requisitions and purchase orders are
   * read-only through the generic router — their line items, derived money and
   * lifecycle (submit / approve / raise / receive) live in the bespoke
   * `routes/procurement.ts`, like estimates and invoices. All three gate on the
   * `procurement` module and are RLS-scoped, so another tenant's rows 404. */
  define({
    key: 'suppliers',
    path: 'procurement/suppliers',
    table: s.suppliers,
    module: 'procurement',
    entity: 'supplier',
    search: ['code', 'name', 'nameAr', 'contactName'],
    sortable: ['code', 'name', 'status', 'createdAt'],
    filterable: ['status'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    /* Finance F1-05: the supplier's partner id, one query per page. */
    augment: (tx, rows) => withPartnerIds(tx, rows, 'supplier'),
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? null,
      contact: row.contactName ?? null,
      contactPhone: row.contactPhone ?? null,
      contactEmail: row.contactEmail ?? null,
      status: row.status,
      partnerId: partnerIdOfRow(row),
    }),
  }),

  define({
    key: 'requisitions',
    path: 'procurement/requisitions',
    table: s.requisitions,
    module: 'procurement',
    entity: 'requisition',
    search: ['code', 'requesterName', 'department'],
    sortable: ['code', 'requesterName', 'estimatedTotalHalalas', 'status', 'neededBy', 'createdAt'],
    filterable: ['status', 'priority'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      requester: row.requesterName,
      department: row.department ?? null,
      priority: row.priority,
      status: row.status,
      neededBy: row.neededBy ? dateUS(row.neededBy) : null,
      amount: sarString(row.estimatedTotalHalalas),
      estimatedTotalHalalas: count(row.estimatedTotalHalalas),
      notes: row.notes ?? null,
      submittedBy: row.submittedBy ?? null,
      approvedBy: row.approvedBy ?? null,
    }),
  }),

  define({
    key: 'purchaseOrders',
    path: 'procurement/purchase-orders',
    table: s.purchaseOrders,
    module: 'procurement',
    entity: 'purchase_order',
    search: ['code', 'supplierName'],
    sortable: ['code', 'supplierName', 'totalHalalas', 'status', 'expectedAt', 'createdAt'],
    filterable: ['status', 'supplierId', 'requisitionId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      supplierId: row.supplierId ?? null,
      supplierName: row.supplierName,
      requisitionId: row.requisitionId ?? null,
      status: row.status,
      amount: sarString(row.totalHalalas),
      subtotalHalalas: count(row.subtotalHalalas),
      taxHalalas: count(row.taxHalalas),
      totalHalalas: count(row.totalHalalas),
      orderedAt: row.orderedAt ? new Date(row.orderedAt as Date).toISOString() : null,
      expectedAt: row.expectedAt ? new Date(row.expectedAt as Date).toISOString() : null,
      submittedBy: row.submittedBy ?? null,
      approvedBy: row.approvedBy ?? null,
      /* The workshop the goods are delivered to. Odoo's order form has a
       * "Deliver To" field for it; ours is the branch the order belongs to,
       * and it is null for an order that belongs to the organization rather
       * than to one branch. */
      branchId: row.branchId ?? null,
      /* BLK-013 wave 2 (pack AB): both derived from a transition, never
       * posted — the delivery and tracking screens show them as recorded
       * milestones, and the lead-time report reads `orderedAt → receivedAt`. */
      approvedAt: row.approvedAt ? new Date(row.approvedAt as Date).toISOString() : null,
      receivedAt: row.receivedAt ? new Date(row.receivedAt as Date).toISOString() : null,
    }),
  }),

  /* Auto-reorder rules (BLK-013 wave 2, pack AB). A flat, writable directory —
   * one rule per part — gated on `inventory`, the module the part itself
   * belongs to: owner/manager/parts hold `c/e/d`, procurement `c/e`, and
   * everyone else who can see stock can see the rule. No grant moved.
   *
   * What is presented is only what the rule records. The part's name, stock
   * and whether the rule is due are joined server-side by
   * `GET /procurement/reorder/status`, not duplicated onto the rule, so they
   * cannot drift from the stock ledger. Turning a due rule into a draft
   * requisition is `POST /procurement/reorder/evaluate` (routes/reorder.ts). */
  define({
    key: 'reorderRules',
    path: 'reorder-rules',
    table: s.reorderRules,
    module: 'inventory',
    entity: 'reorder_rule',
    search: ['notes'],
    sortable: ['reorderPoint', 'reorderQty', 'status', 'createdAt'],
    filterable: ['status', 'partId', 'preferredSupplierId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      partId: row.partId,
      reorderPoint: count(row.reorderPoint),
      reorderQty: count(row.reorderQty),
      preferredSupplierId: row.preferredSupplierId ?? null,
      status: row.status,
      pausedAt: row.pausedAt ? new Date(row.pausedAt as Date).toISOString() : null,
      lastTriggeredAt: row.lastTriggeredAt ? new Date(row.lastTriggeredAt as Date).toISOString() : null,
      lastRequisitionId: row.lastRequisitionId ?? null,
      notes: row.notes ?? null,
    }),
  }),
]
