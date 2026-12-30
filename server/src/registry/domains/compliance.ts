/** Compliance registers (BLK-013, AF): obligations, nonconformities, waste, safety, calibration and contracts.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { count, meta, sarString } from '../../present'
import { NONCONFORMITY_FINISHED, OBLIGATION_FINISHED, contractDerived, isOverdue, isoDateOf, isoTimestamp } from '../../modules/compliance-reports/compliance-reports.derive'
import { define, type CollectionDef } from '../types'

export const COMPLIANCE_COLLECTIONS: readonly CollectionDef[] = [
  /* ------------------------------------ compliance registers (BLK-013, AF)
   *
   * Seven collections behind six screens that rendered an honest GAP state.
   * Each is writable through the generic router — RBAC, tenant RLS, audit and
   * optimistic concurrency come from it — and each writer in `writers.ts`
   * enforces its register's explicit transition table from
   * `packages/contract/src/entities/compliance.ts`.
   *
   * The derived flags (`overdue`, `expiring`, `lapsed`, `noticeDeadline`) are
   * computed here on every read by `modules/compliance-reports/compliance-reports.derive.ts` from recorded dates
   * and today's date — none is a column, so none can go stale. A tool's next
   * calibration date needs its records, which a presenter cannot join, so it is
   * served by `GET /quality/calibration/status` instead. */
  define({
    key: 'complianceObligations',
    path: 'compliance/obligations',
    table: s.complianceObligations,
    module: 'compliance',
    entity: 'compliance_obligation',
    search: ['code', 'title', 'regulator', 'reference', 'ownerName'],
    sortable: ['code', 'title', 'regulator', 'dueDate', 'status', 'createdAt'],
    filterable: ['status', 'category'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => {
      const dueDate = isoDateOf(row.dueDate)
      return {
        ...meta(row),
        id: row.code,
        code: row.code,
        title: row.title,
        regulator: row.regulator,
        reference: row.reference ?? null,
        category: row.category,
        ownerName: row.ownerName ?? null,
        dueDate,
        status: row.status,
        overdue: isOverdue(dueDate, OBLIGATION_FINISHED.has(row.status)),
        metAt: isoTimestamp(row.metAt),
        evidenceNote: row.evidenceNote ?? null,
        notes: row.notes ?? null,
      }
    },
  }),

  define({
    key: 'qualityNonconformities',
    path: 'quality/nonconformities',
    table: s.qualityNonconformities,
    module: 'quality',
    entity: 'quality_nonconformity',
    search: ['code', 'title', 'jobCardCode', 'raisedByName'],
    sortable: ['code', 'title', 'severity', 'actionDueDate', 'status', 'createdAt'],
    filterable: ['status', 'severity', 'source'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => {
      const actionDueDate = isoDateOf(row.actionDueDate)
      return {
        ...meta(row),
        id: row.code,
        code: row.code,
        title: row.title,
        description: row.description ?? null,
        severity: row.severity,
        source: row.source,
        jobCardId: row.jobCardId ?? null,
        jobCardCode: row.jobCardCode ?? null,
        rootCause: row.rootCause ?? null,
        correctiveAction: row.correctiveAction ?? null,
        actionDueDate,
        status: row.status,
        overdue: isOverdue(actionDueDate, NONCONFORMITY_FINISHED.has(row.status)),
        raisedByName: row.raisedByName ?? null,
        verifiedAt: isoTimestamp(row.verifiedAt),
        verifiedBy: row.verifiedBy ?? null,
        closedAt: isoTimestamp(row.closedAt),
      }
    },
  }),

  define({
    key: 'wasteDisposals',
    path: 'environment/waste-disposals',
    table: s.wasteDisposals,
    module: 'compliance',
    entity: 'waste_disposal',
    search: ['code', 'carrierName', 'manifestRef'],
    sortable: ['code', 'wasteType', 'collectedOn', 'status', 'costHalalas', 'createdAt'],
    filterable: ['status', 'wasteType', 'method', 'unit'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      wasteType: row.wasteType,
      quantity: count(row.quantity),
      unit: row.unit,
      method: row.method,
      carrierName: row.carrierName,
      carrierLicence: row.carrierLicence ?? null,
      manifestRef: row.manifestRef ?? null,
      collectedOn: isoDateOf(row.collectedOn),
      costHalalas: count(row.costHalalas),
      cost: sarString(row.costHalalas),
      status: row.status,
      confirmedAt: isoTimestamp(row.confirmedAt),
      notes: row.notes ?? null,
    }),
  }),

  define({
    key: 'safetyIncidents',
    path: 'safety/incidents',
    table: s.safetyIncidents,
    module: 'safety',
    entity: 'safety_incident',
    search: ['code', 'location', 'description', 'reportedByName'],
    sortable: ['code', 'occurredAt', 'severity', 'status', 'createdAt'],
    filterable: ['status', 'severity', 'injury'],
    defaultSort: { column: 'occurredAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      branchId: row.branchId ?? null,
      occurredAt: isoTimestamp(row.occurredAt) ?? '',
      location: row.location ?? null,
      severity: row.severity,
      injury: row.injury,
      description: row.description,
      immediateAction: row.immediateAction ?? null,
      rootCause: row.rootCause ?? null,
      correctiveActions: row.correctiveActions ?? null,
      status: row.status,
      reportedByName: row.reportedByName ?? null,
      closedAt: isoTimestamp(row.closedAt),
    }),
  }),

  define({
    key: 'calibrationEquipment',
    path: 'quality/calibration/equipment',
    table: s.calibrationEquipment,
    module: 'quality',
    entity: 'calibration_equipment',
    search: ['code', 'name', 'serialNumber', 'manufacturer', 'location'],
    sortable: ['code', 'name', 'category', 'status', 'createdAt'],
    filterable: ['status', 'category'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      name: row.name,
      category: row.category,
      serialNumber: row.serialNumber ?? null,
      manufacturer: row.manufacturer ?? null,
      location: row.location ?? null,
      intervalDays: row.intervalDays ?? null,
      status: row.status,
      notes: row.notes ?? null,
    }),
  }),

  define({
    key: 'calibrationRecords',
    path: 'quality/calibration/records',
    table: s.calibrationRecords,
    module: 'quality',
    entity: 'calibration_record',
    search: ['equipmentCode', 'performedBy', 'certificateRef'],
    sortable: ['calibratedOn', 'equipmentCode', 'result', 'createdAt'],
    filterable: ['equipmentId', 'result'],
    defaultSort: { column: 'calibratedOn', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      equipmentId: row.equipmentId,
      equipmentCode: row.equipmentCode,
      calibratedOn: isoDateOf(row.calibratedOn) ?? '',
      performedBy: row.performedBy,
      certificateRef: row.certificateRef ?? null,
      result: row.result,
      notes: row.notes ?? null,
    }),
  }),

  define({
    /** Gated on `accounting`, the module that already governs the other
     *  agreements with money on them (`equipmentWarranties`), so no cell in the
     *  RBAC matrix moves: accountant creates and edits, owner and manager view. */
    key: 'contracts',
    path: 'contracts',
    table: s.contracts,
    module: 'accounting',
    entity: 'contract',
    search: ['code', 'title', 'counterpartyName'],
    sortable: ['code', 'title', 'counterpartyName', 'startDate', 'endDate', 'valueHalalas', 'status', 'createdAt'],
    filterable: ['status', 'counterpartyType', 'contractType'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => {
      const endDate = isoDateOf(row.endDate)
      const derived = contractDerived({ status: row.status, endDate, noticeDays: row.noticeDays ?? null })
      return {
        ...meta(row),
        id: row.code,
        code: row.code,
        title: row.title,
        counterpartyType: row.counterpartyType,
        customerId: row.customerId ?? null,
        supplierId: row.supplierId ?? null,
        counterpartyName: row.counterpartyName,
        contractType: row.contractType,
        startDate: isoDateOf(row.startDate) ?? '',
        endDate,
        valueHalalas: count(row.valueHalalas),
        value: sarString(row.valueHalalas),
        autoRenew: row.autoRenew,
        noticeDays: row.noticeDays ?? null,
        renewalTerms: row.renewalTerms ?? null,
        status: row.status,
        ...derived,
        activatedAt: isoTimestamp(row.activatedAt),
        endedAt: isoTimestamp(row.endedAt),
        notes: row.notes ?? null,
      }
    },
  }),
]
