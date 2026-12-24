import { ServerValidationError } from '@/components/ui/Form'
import {
  procurement as procurementActions,
  repository,
  RepositoryError,
  type RequisitionRow,
  type RequisitionDecision,
  type PurchaseOrderRow,
  type SupplierRow,
  type RequisitionLineRow,
  type PurchaseOrderLineRow,
} from '@/data/repository'

/* ═══════════════════════════════ procurement: the live transport (F-022) */

/** A requisition line the create / edit form sends. Money is integer halalas,
 *  formatted only at the boundary; the estimated total is summed by the server,
 *  never posted from here. */
export interface RequisitionLineDraft {
  partSku: string | null
  description: string
  qty: number
  estUnitPriceHalalas: number
}

export interface NewRequisitionInput {
  requesterName: string
  department?: string
  priority: RequisitionRow['priority']
  neededBy?: string
  notes?: string
  lines: readonly RequisitionLineDraft[]
}

export interface NewSupplierInput {
  name: string
  nameAr?: string
  contactName?: string
  contactPhone?: string
  contactEmail?: string
}

export interface PurchaseOrderLineDraft {
  partSku: string | null
  description: string
  qty: number
  unitPriceHalalas: number
}

export interface NewPurchaseOrderInput {
  /** The supplier's ULID (`_id`) when picked from the directory. */
  supplierId?: string
  supplierName: string
  /** The requisition's ULID (`_id`) when raised from an approved requisition. */
  requisitionId?: string
  expectedDate?: string
  /** Stamps the order date on raise; approval stays a separate, ceiling-gated
   *  action either way. */
  place: boolean
  lines: readonly PurchaseOrderLineDraft[]
}

/** The screen-facing procurement seam.
 *
 *  It maps the screen's drafts onto the server shapes (F-022) and the server's
 *  rows back — the statuses, the `/lines` sub-routes and the money boundary all
 *  cross here, never in a component. The purchase-order total is the server's
 *  and is read from the row, never summed for the wire.
 *
 *  Live only: `procurementApi()` is null on a fixture build, which routes every
 *  screen to its honest absent-capability state instead of a write that cannot
 *  land — the mock holds no procurement records and a faked approval or receipt
 *  would be the fake-completion the seam refuses. Tests inject it to prove the
 *  lifecycle without a server. */
export interface ProcurementApi {
  listRequisitions(): Promise<readonly RequisitionRow[]>
  createRequisition(input: NewRequisitionInput): Promise<RequisitionRow>
  updateRequisition(id: string, input: NewRequisitionInput): Promise<RequisitionRow>
  submitRequisition(id: string): Promise<RequisitionRow>
  /** The row after the decision, plus the approval chain that decided it when
   *  the organization has one running (V5-09). `workflow.pending` true means a
   *  further signature is owed and the requisition is deliberately still
   *  `submitted`, so a screen must not report it as approved. */
  approveRequisition(id: string): Promise<RequisitionDecision>
  rejectRequisition(id: string, reason: string): Promise<RequisitionRow>
  requisitionLines(id: string): Promise<readonly RequisitionLineRow[]>
  listSuppliers(): Promise<readonly SupplierRow[]>
  /** One supplier by its ULID or code — for a supplier linked by id that the
   *  first page of `listSuppliers` does not hold. */
  getSupplier(id: string): Promise<SupplierRow>
  createSupplier(input: NewSupplierInput): Promise<SupplierRow>
  listPurchaseOrders(): Promise<readonly PurchaseOrderRow[]>
  raisePurchaseOrder(input: NewPurchaseOrderInput): Promise<PurchaseOrderRow>
  approvePurchaseOrder(id: string): Promise<PurchaseOrderRow>
  /** Moves the expected delivery date of an order not yet sent. It carries the
   *  date alone, the one thing an approved order may change. */
  setExpectedDate(id: string, expectedDate: string): Promise<PurchaseOrderRow>
  /** Publishes an approved order to the supplier's portal — the step that makes
   *  the order visible to the supplier at all. It is separate from the
   *  approval on purpose: the approval is the control, the send is the
   *  handoff. */
  sendPurchaseOrder(id: string): Promise<PurchaseOrderRow>
  /** `idempotencyKey` is generated per user-attempt so a retry cannot book the
   *  receipt twice; the line is addressed by its `_id`, not its index. */
  receivePurchaseOrder(
    id: string,
    lines: readonly { lineId: string; qty: number }[],
    overReceiptApproved: boolean,
    idempotencyKey: string,
  ): Promise<PurchaseOrderRow>
  purchaseOrderLines(id: string): Promise<readonly PurchaseOrderLineRow[]>
}

/** A fresh idempotency key, 8–128 chars as the contract requires. */
export function procurementIdempotencyKey(): string {
  const globalCrypto = globalThis.crypto as Crypto | undefined
  if (globalCrypto?.randomUUID) return `pr-${globalCrypto.randomUUID()}`
  return `pr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

function liveProcurementApi(actions: NonNullable<typeof procurementActions>): ProcurementApi {
  const toReq = (input: NewRequisitionInput) => ({
    requesterName: input.requesterName,
    ...(input.department ? { department: input.department } : {}),
    ...(input.priority ? { priority: input.priority } : {}),
    ...(input.neededBy ? { neededBy: input.neededBy } : {}),
    ...(input.notes ? { notes: input.notes } : {}),
    lines: input.lines.map((line) => ({
      ...(line.partSku ? { partSku: line.partSku } : {}),
      description: line.description,
      qty: line.qty,
      estUnitPriceHalalas: line.estUnitPriceHalalas,
    })),
  })
  return {
    listRequisitions: async () => (await repository.requisitions.list({ pageSize: 200 })).rows,
    createRequisition: (input) =>
      actions.createRequisition(toReq(input), { idempotencyKey: procurementIdempotencyKey() }),
    updateRequisition: (id, input) => actions.updateRequisition(id, toReq(input)),
    submitRequisition: (id) => actions.submitRequisition(id),
    approveRequisition: (id) => actions.approveRequisition(id),
    rejectRequisition: (id, reason) => actions.rejectRequisition(id, reason),
    requisitionLines: async (id) => (await actions.requisitionLines(id)).rows,
    listSuppliers: async () => (await repository.suppliers.list({ pageSize: 200 })).rows,
    getSupplier: (id) => repository.suppliers.get(id),
    createSupplier: (input) =>
      repository.suppliers.create({ status: 'active', ...input } as unknown as Partial<SupplierRow>, {
        idempotencyKey: procurementIdempotencyKey(),
      }),
    listPurchaseOrders: async () => (await repository.purchaseOrders.list({ pageSize: 200 })).rows,
    raisePurchaseOrder: (input) =>
      actions.raisePurchaseOrder(
        {
          ...(input.supplierId ? { supplierId: input.supplierId } : {}),
          supplierName: input.supplierName,
          ...(input.requisitionId ? { requisitionId: input.requisitionId } : {}),
          ...(input.expectedDate ? { expectedDate: input.expectedDate } : {}),
          place: input.place,
          lines: input.lines.map((line) => ({
            ...(line.partSku ? { partSku: line.partSku } : {}),
            description: line.description,
            qty: line.qty,
            unitPriceHalalas: line.unitPriceHalalas,
          })),
        },
        { idempotencyKey: procurementIdempotencyKey() },
      ),
    approvePurchaseOrder: (id) => actions.approvePurchaseOrder(id),
    setExpectedDate: (id, expectedDate) => actions.updatePurchaseOrder(id, { expectedDate }),
    sendPurchaseOrder: (id) => actions.sendPurchaseOrder(id),
    receivePurchaseOrder: (id, lines, overReceiptApproved, idempotencyKey) =>
      actions.receivePurchaseOrder(
        id,
        { lines: lines.map((line) => ({ lineId: line.lineId, qty: line.qty })), overReceiptApproved },
        { idempotencyKey },
      ),
    purchaseOrderLines: async (id) => (await actions.purchaseOrderLines(id)).rows,
  }
}

/** The live transport, or null on a fixture build. Never invents a record. */
export function procurementApi(): ProcurementApi | null {
  return procurementActions ? liveProcurementApi(procurementActions) : null
}

/** Why procurement writes cannot happen from this build: a fixture build has no
 *  API to carry them, and the mock repository holds no procurement records. */
export function procurementUnavailableReason(): string {
  return 'This build is reading design fixtures, which hold no procurement records and refuse writes rather than pretending. Set the API URL to run requisitions and purchase orders against the server.'
}

/** Turns a rejected write into what the form system shows: a named field keeps
 *  its message on the control; a refusal — the ceiling (`approval_required`),
 *  segregation of duties or a broken rule (`forbidden` / `rule_violated`) —
 *  becomes the form-level line, in the server's own words.
 *
 *  `field: 'status'` is the lifecycle guard's refusal (a rejected requisition
 *  cannot be approved, a received order cannot receive again). No procurement
 *  form has a status control, so pinning it to a field would highlight nothing
 *  and swallow the sentence; it is a form-level refusal instead. */
export function asProcurementFormError(error: unknown): Error {
  if (!(error instanceof RepositoryError)) {
    return error instanceof Error ? error : new Error('The request failed.')
  }
  if (error.field && error.field !== 'status') {
    return new ServerValidationError({ [error.field]: error.message })
  }
  if (
    error.code === 'forbidden' ||
    error.code === 'rule_violated' ||
    error.code === 'approval_required'
  ) {
    return new ServerValidationError({}, error.message)
  }
  return new Error(error.message)
}
