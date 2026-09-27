/** Compliance registers (BLK-013 wave 2, pack AF) — the six screens under
 *  `app/src/screens/compliance/` plus `accounting/ContractManagement.tsx`,
 *  which rendered an honest GAP state because nothing recorded any of this.
 *
 *  Seven collections, one discipline:
 *
 *  - **A lifecycle is a table, not a convention.** Every register with a
 *    status carries an explicit `*_TRANSITIONS` map below, the way
 *    `JOB_STAGE_TRANSITIONS` does for job cards. `server/src/writers.ts`
 *    refuses any move not listed (422 `rule_violated`); the screen's buttons
 *    are a convenience that read the same table.
 *  - **A record starts at the start.** No create schema accepts `status`: a
 *    nonconformity is raised, an incident is reported, a contract is drafted.
 *    Everything after that is a transition, so every transition is checked.
 *  - **Timestamps of a transition are derived, never posted.** `metAt`,
 *    `verifiedAt`, `closedAt`, `confirmedAt`, `activatedAt`, `endedAt` are
 *    written by the server from the move itself — the discipline
 *    `equipment_warranties.claimed_at` set.
 *  - **Overdue is derived, never stored.** There is no `overdue` status in any
 *    enum below. An obligation or a corrective action is overdue when its due
 *    date has passed and it is not finished; a piece of equipment is overdue
 *    when its last calibration plus *its own recorded interval* is behind
 *    today. The server computes each on read.
 *  - **A business value nobody recorded is not guessed.** How many days ahead
 *    counts as "calibration due soon", and what a waste permit allows per
 *    month, are organization decisions — `ORG_DECISIONS` keys with no default
 *    (D-070, D-071) — and until they are set the screens say so.
 *
 *  Fleet service contracts, loan contracts and insurance policies each already
 *  have an entity of their own (`fleets`, `loan_contracts`,
 *  `insurance_policies`). The contracts register here is for every *other*
 *  agreement the workshop signs, so `contractType` deliberately offers none of
 *  those three — recording one twice would give it two owners.
 */
import { z } from 'zod'
import { halalas, isoDate, isoDateTime, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/** A transition map: every state, and the states it may move to. */
export type TransitionTable<S extends string> = Readonly<Record<S, readonly S[]>>

/** May a record in `from` move to `to` under `table`? Staying put is not a
 *  transition and is always allowed, so a PATCH that re-sends the current
 *  status alongside an edit is not refused for it. */
export function transitionAllowed<S extends string>(
  table: TransitionTable<S>,
  from: S,
  to: S,
): boolean {
  if (from === to) return true
  return (table[from] ?? []).includes(to)
}

/* ============================================================ obligations */

/** What kind of duty an obligation is — a classification a person picks, not
 *  a threshold. */
export const complianceObligationCategory = z.enum([
  'licence',
  'permit',
  'inspection',
  'filing',
  'certification',
  'other',
])
export type ComplianceObligationCategory = z.infer<typeof complianceObligationCategory>

/** `overdue` is absent on purpose: it is derived from `dueDate`, never stored. */
export const complianceObligationStatus = z.enum(['open', 'in_progress', 'met', 'waived'])
export type ComplianceObligationStatus = z.infer<typeof complianceObligationStatus>

/** Work starts, and the duty is met or formally waived. A met or waived
 *  obligation can be reopened — a renewed licence that was refused, a waiver
 *  withdrawn — but it cannot jump from met to waived or back without passing
 *  through `open` again, so the history shows the reopening. */
export const COMPLIANCE_OBLIGATION_TRANSITIONS: TransitionTable<ComplianceObligationStatus> = {
  open: ['in_progress', 'met', 'waived'],
  in_progress: ['open', 'met', 'waived'],
  met: ['open'],
  waived: ['open'],
}

export const complianceObligationCreate = z.object({
  title: nonEmpty.max(200),
  /** Who imposes it: a regulator (`Civil Defense`, `ZATCA`, `MOMRAH`) or a
   *  standard (`ISO 9001`). Free text — the list is the organization's. */
  regulator: nonEmpty.max(120),
  /** The permit number, clause or article, when there is one. */
  reference: z.string().max(120).optional(),
  category: complianceObligationCategory.optional(),
  /** The person accountable, as the organization names them. */
  ownerName: z.string().max(200).optional(),
  /** When it falls due. Optional: some duties are standing ones with no date,
   *  and those are never overdue. */
  dueDate: isoDate.optional(),
  /** What shows it is met — a certificate number, where the evidence is kept. */
  evidenceNote: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
})
export type ComplianceObligationCreate = z.infer<typeof complianceObligationCreate>

export const complianceObligationUpdate = complianceObligationCreate
  .partial()
  .extend({
    status: complianceObligationStatus.optional(),
    /** `null` clears a due date. */
    dueDate: isoDate.nullable().optional(),
  })
export type ComplianceObligationUpdate = z.infer<typeof complianceObligationUpdate>

export const complianceObligationRow = appRow({
  /** `CMP-0001`. */
  id: z.string(),
  code: z.string(),
  title: z.string(),
  regulator: z.string(),
  reference: z.string().nullable(),
  category: complianceObligationCategory,
  ownerName: z.string().nullable(),
  dueDate: z.string().nullable(),
  status: complianceObligationStatus,
  /** Derived on read: due date passed and not met or waived. */
  overdue: z.boolean(),
  /** Derived from the transition into `met`. */
  metAt: z.string().nullable(),
  evidenceNote: z.string().nullable(),
  notes: z.string().nullable(),
})
export type ComplianceObligationRow = z.infer<typeof complianceObligationRow>

/* ================================================= nonconformities (CAPA) */

export const nonconformitySeverity = z.enum(['minor', 'major', 'critical'])
export type NonconformitySeverity = z.infer<typeof nonconformitySeverity>

/** Where the nonconformity was found. `qc_inspection` pairs with an optional
 *  job card link. */
export const nonconformitySource = z.enum([
  'qc_inspection',
  'internal_audit',
  'customer_complaint',
  'supplier',
  'other',
])
export type NonconformitySource = z.infer<typeof nonconformitySource>

export const nonconformityStatus = z.enum([
  'raised',
  'investigating',
  'action',
  'verified',
  'closed',
])
export type NonconformityStatus = z.infer<typeof nonconformityStatus>

/** The CAPA loop. An action that proves ineffective sends the record back to
 *  investigation; verification that fails sends it back to action. Closing is
 *  only possible from `verified` — an unverified corrective action is exactly
 *  what an ISO 9001 auditor looks for — and a closed record stays closed: a
 *  recurrence is a new nonconformity, so the register keeps both. */
export const NONCONFORMITY_TRANSITIONS: TransitionTable<NonconformityStatus> = {
  raised: ['investigating'],
  investigating: ['action'],
  action: ['verified', 'investigating'],
  verified: ['closed', 'action'],
  closed: [],
}

export const nonconformityCreate = z.object({
  title: nonEmpty.max(200),
  description: z.string().max(4000).optional(),
  severity: nonconformitySeverity.optional(),
  source: nonconformitySource.optional(),
  /** The job card it was found on, by the code the job board shows. Resolved
   *  server-side to one of *this* tenant's job cards, or refused. */
  jobCardCode: z.string().max(32).optional(),
  rootCause: z.string().max(4000).optional(),
  correctiveAction: z.string().max(4000).optional(),
  /** When the corrective action is due. */
  actionDueDate: isoDate.optional(),
})
export type NonconformityCreate = z.infer<typeof nonconformityCreate>

export const nonconformityUpdate = nonconformityCreate
  .partial()
  .extend({
    status: nonconformityStatus.optional(),
    actionDueDate: isoDate.nullable().optional(),
    jobCardCode: z.string().max(32).nullable().optional(),
  })
export type NonconformityUpdate = z.infer<typeof nonconformityUpdate>

export const nonconformityRow = appRow({
  /** `NCR-0001`. */
  id: z.string(),
  code: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  severity: nonconformitySeverity,
  source: nonconformitySource,
  jobCardId: z.string().nullable(),
  jobCardCode: z.string().nullable(),
  rootCause: z.string().nullable(),
  correctiveAction: z.string().nullable(),
  actionDueDate: z.string().nullable(),
  status: nonconformityStatus,
  /** Derived on read: action due date passed and not yet verified or closed. */
  overdue: z.boolean(),
  /** Who raised it — the signed-in user's name, never posted. */
  raisedByName: z.string().nullable(),
  verifiedAt: z.string().nullable(),
  verifiedBy: z.string().nullable(),
  closedAt: z.string().nullable(),
})
export type NonconformityRow = z.infer<typeof nonconformityRow>

/* ========================================================= waste disposal */

export const wasteType = z.enum([
  'used_oil',
  'oil_filters',
  'batteries',
  'tyres',
  'coolant',
  'brake_fluid',
  'solvents',
  'scrap_metal',
  'other',
])
export type WasteType = z.infer<typeof wasteType>

/** Quantities are whole numbers of one of these units. Two records are only
 *  ever added together when their units match. */
export const wasteUnit = z.enum(['litre', 'kg', 'piece'])
export type WasteUnit = z.infer<typeof wasteUnit>

/** What the carrier does with it. `recycled` and `recovered` are the two the
 *  recycling share counts. */
export const disposalMethod = z.enum(['recycled', 'recovered', 'treated', 'incinerated', 'landfill'])
export type DisposalMethod = z.infer<typeof disposalMethod>

export const RECYCLING_METHODS: readonly DisposalMethod[] = ['recycled', 'recovered']

export const wasteDisposalStatus = z.enum(['pending_collection', 'collected', 'confirmed', 'cancelled'])
export type WasteDisposalStatus = z.infer<typeof wasteDisposalStatus>

/** Arranged, collected by the licensed carrier, and confirmed when the
 *  carrier's signed manifest (the disposal certificate) comes back. The server
 *  also requires a collection date to enter `collected` and a manifest
 *  reference to enter `confirmed` — a disposal "confirmed" with no manifest is
 *  exactly the undocumented disposal this register exists to expose. */
export const WASTE_DISPOSAL_TRANSITIONS: TransitionTable<WasteDisposalStatus> = {
  pending_collection: ['collected', 'cancelled'],
  collected: ['confirmed'],
  confirmed: [],
  cancelled: [],
}

export const wasteDisposalCreate = z.object({
  wasteType,
  quantity: z.number().int().min(1).max(10_000_000),
  unit: wasteUnit,
  method: disposalMethod,
  carrierName: nonEmpty.max(200),
  /** The carrier's environmental licence number. */
  carrierLicence: z.string().max(120).optional(),
  /** The waste manifest / consignment note number. */
  manifestRef: z.string().max(120).optional(),
  /** The day the carrier took it. */
  collectedOn: isoDate.optional(),
  /** What the disposal cost, in halalas. */
  costHalalas: halalas.optional(),
  notes: z.string().max(2000).optional(),
})
export type WasteDisposalCreate = z.infer<typeof wasteDisposalCreate>

export const wasteDisposalUpdate = wasteDisposalCreate
  .partial()
  .extend({ status: wasteDisposalStatus.optional() })
export type WasteDisposalUpdate = z.infer<typeof wasteDisposalUpdate>

export const wasteDisposalRow = appRow({
  /** `WST-0001`. */
  id: z.string(),
  code: z.string(),
  wasteType,
  quantity: z.number().int(),
  unit: wasteUnit,
  method: disposalMethod,
  carrierName: z.string(),
  carrierLicence: z.string().nullable(),
  manifestRef: z.string().nullable(),
  collectedOn: z.string().nullable(),
  costHalalas: z.number().int(),
  cost: z.string(),
  status: wasteDisposalStatus,
  /** Derived from the transition into `confirmed`. */
  confirmedAt: z.string().nullable(),
  notes: z.string().nullable(),
})
export type WasteDisposalRow = z.infer<typeof wasteDisposalRow>

/** The permit limits (D-071): per waste type and unit, the most that may be
 *  disposed of in one calendar month. An organization value, never assumed. */
export const wasteMonthlyLimit = z.object({
  wasteType,
  unit: wasteUnit,
  maxQuantity: z.number().int().min(1),
})
export type WasteMonthlyLimit = z.infer<typeof wasteMonthlyLimit>

/* ======================================================= safety incidents */

export const incidentSeverity = z.enum(['near_miss', 'minor', 'serious', 'critical'])
export type IncidentSeverity = z.infer<typeof incidentSeverity>

export const safetyIncidentStatus = z.enum(['reported', 'investigating', 'actions', 'closed'])
export type SafetyIncidentStatus = z.infer<typeof safetyIncidentStatus>

/** Reported, investigated, corrective actions taken, closed. Actions that turn
 *  out not to address the cause return it to investigation. Closed is final:
 *  a recurrence is a new incident. */
export const SAFETY_INCIDENT_TRANSITIONS: TransitionTable<SafetyIncidentStatus> = {
  reported: ['investigating'],
  investigating: ['actions'],
  actions: ['closed', 'investigating'],
  closed: [],
}

export const safetyIncidentCreate = z.object({
  /** When it happened — recorded, because a report is often filed later. */
  occurredAt: isoDateTime,
  /** Where in the branch: `Bay 3`, `Paint booth`. The branch itself is the
   *  reporter's own, from the access token. */
  location: z.string().max(200).optional(),
  severity: incidentSeverity,
  /** Was anybody hurt. */
  injury: z.boolean().optional(),
  description: nonEmpty.max(4000),
  immediateAction: z.string().max(4000).optional(),
})
export type SafetyIncidentCreate = z.infer<typeof safetyIncidentCreate>

export const safetyIncidentUpdate = safetyIncidentCreate
  .partial()
  .extend({
    status: safetyIncidentStatus.optional(),
    rootCause: z.string().max(4000).optional(),
    correctiveActions: z.string().max(4000).optional(),
  })
export type SafetyIncidentUpdate = z.infer<typeof safetyIncidentUpdate>

export const safetyIncidentRow = appRow({
  /** `INC-0001`. */
  id: z.string(),
  code: z.string(),
  branchId: z.string().nullable(),
  occurredAt: z.string(),
  location: z.string().nullable(),
  severity: incidentSeverity,
  injury: z.boolean(),
  description: z.string(),
  immediateAction: z.string().nullable(),
  rootCause: z.string().nullable(),
  correctiveActions: z.string().nullable(),
  status: safetyIncidentStatus,
  /** The signed-in user who reported it, never posted. */
  reportedByName: z.string().nullable(),
  closedAt: z.string().nullable(),
})
export type SafetyIncidentRow = z.infer<typeof safetyIncidentRow>

/* ================================================= equipment calibration */

export const calibrationEquipmentCategory = z.enum([
  'torque_tool',
  'pressure_gauge',
  'measuring_instrument',
  'diagnostic_equipment',
  'lifting_equipment',
  'alignment_equipment',
  'emissions_analyser',
  'other',
])
export type CalibrationEquipmentCategory = z.infer<typeof calibrationEquipmentCategory>

export const calibrationEquipmentStatus = z.enum(['active', 'out_of_service', 'retired'])
export type CalibrationEquipmentStatus = z.infer<typeof calibrationEquipmentStatus>

/** Taken out of service and returned; retired for good. */
export const CALIBRATION_EQUIPMENT_TRANSITIONS: TransitionTable<CalibrationEquipmentStatus> = {
  active: ['out_of_service', 'retired'],
  out_of_service: ['active', 'retired'],
  retired: [],
}

export const calibrationEquipmentCreate = z.object({
  /** The asset tag painted on the tool; server-assigned `EQP-0001` if none. */
  code: z.string().trim().min(1).max(32).optional(),
  name: nonEmpty.max(200),
  category: calibrationEquipmentCategory.optional(),
  serialNumber: z.string().max(120).optional(),
  manufacturer: z.string().max(120).optional(),
  location: z.string().max(200).optional(),
  /** How often this tool must be calibrated, in days — a recorded property of
   *  the tool (its manufacturer's or the lab's stated interval) that a person
   *  enters. Unset, its next due date cannot be derived and the screen says
   *  so; there is no organization-wide default. */
  intervalDays: z.number().int().min(1).max(3650).optional(),
  notes: z.string().max(2000).optional(),
})
export type CalibrationEquipmentCreate = z.infer<typeof calibrationEquipmentCreate>

export const calibrationEquipmentUpdate = calibrationEquipmentCreate
  .partial()
  .omit({ code: true })
  .extend({
    status: calibrationEquipmentStatus.optional(),
    intervalDays: z.number().int().min(1).max(3650).nullable().optional(),
  })
export type CalibrationEquipmentUpdate = z.infer<typeof calibrationEquipmentUpdate>

export const calibrationEquipmentRow = appRow({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  category: calibrationEquipmentCategory,
  serialNumber: z.string().nullable(),
  manufacturer: z.string().nullable(),
  location: z.string().nullable(),
  intervalDays: z.number().int().nullable(),
  status: calibrationEquipmentStatus,
  notes: z.string().nullable(),
})
export type CalibrationEquipmentRow = z.infer<typeof calibrationEquipmentRow>

/** `adjusted` — found out of tolerance, adjusted, and then passed. */
export const calibrationResult = z.enum(['pass', 'adjusted', 'fail'])
export type CalibrationResult = z.infer<typeof calibrationResult>

export const calibrationRecordCreate = z.object({
  equipmentId: ulid,
  /** The day it was calibrated. Not in the future. */
  calibratedOn: isoDate,
  /** The lab or the person who did it. */
  performedBy: nonEmpty.max(200),
  certificateRef: z.string().max(120).optional(),
  result: calibrationResult,
  notes: z.string().max(2000).optional(),
})
export type CalibrationRecordCreate = z.infer<typeof calibrationRecordCreate>

/** A calibration is a fact about a day; which tool it was is not edited. A
 *  record against the wrong tool is deleted and entered again. */
export const calibrationRecordUpdate = calibrationRecordCreate.partial().omit({ equipmentId: true })
export type CalibrationRecordUpdate = z.infer<typeof calibrationRecordUpdate>

export const calibrationRecordRow = appRow({
  equipmentId: z.string(),
  /** The tool's code, read from it — never posted. */
  equipmentCode: z.string(),
  calibratedOn: z.string(),
  performedBy: z.string(),
  certificateRef: z.string().nullable(),
  result: calibrationResult,
  notes: z.string().nullable(),
})
export type CalibrationRecordRow = z.infer<typeof calibrationRecordRow>

/** What `GET /quality/calibration/status` derives per tool. */
export const calibrationState = z.enum([
  'valid',
  'due_soon',
  'overdue',
  'failed',
  'never_calibrated',
  'no_interval',
  'out_of_service',
  'retired',
])
export type CalibrationState = z.infer<typeof calibrationState>

/* ================================================================ contracts */

export const contractCounterpartyType = z.enum(['customer', 'supplier', 'other'])
export type ContractCounterpartyType = z.infer<typeof contractCounterpartyType>

/** No `fleet_service`, `loan` or `insurance`: each of those already has its
 *  own entity and screen, and a second record of it here would be a second
 *  owner of the same terms. */
export const contractType = z.enum([
  'service_agreement',
  'maintenance',
  'supply',
  'lease',
  'rental',
  'consulting',
  'other',
])
export type ContractType = z.infer<typeof contractType>

/** `expiring` is not here: it is derived from the contract's own end date and
 *  its own recorded notice period. */
export const contractStatus = z.enum(['draft', 'active', 'expired', 'terminated'])
export type ContractStatus = z.infer<typeof contractStatus>

/** Drafted, signed (active), and ended — by running its term (expired) or by
 *  one side ending it early (terminated). Both ends are final: a renewal is a
 *  new contract, so the register keeps each term's value and dates. A draft
 *  that is never signed is deleted, not terminated. */
export const CONTRACT_TRANSITIONS: TransitionTable<ContractStatus> = {
  draft: ['active'],
  active: ['expired', 'terminated'],
  expired: [],
  terminated: [],
}

export const contractCreate = z.object({
  title: nonEmpty.max(200),
  counterpartyType: contractCounterpartyType,
  /** Required when `counterpartyType` is `customer`: one of this tenant's
   *  customers, whose name is then read from it. */
  customerId: ulid.optional(),
  /** Required when `counterpartyType` is `supplier`: one of this tenant's
   *  suppliers, whose name is then read from it. */
  supplierId: ulid.optional(),
  /** Required when `counterpartyType` is `other`; ignored otherwise. */
  counterpartyName: z.string().max(200).optional(),
  contractType: contractType,
  startDate: isoDate,
  /** Absent for an open-ended agreement, which never expires. */
  endDate: isoDate.optional(),
  /** The contract value, in halalas. */
  valueHalalas: halalas.optional(),
  autoRenew: z.boolean().optional(),
  /** Days of notice the contract requires before its end date — a recorded
   *  term of *this* contract. It is what makes a contract "expiring". */
  noticeDays: z.number().int().min(0).max(3650).optional(),
  renewalTerms: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
})
export type ContractCreate = z.infer<typeof contractCreate>

/** Who the counterparty is is fixed at creation — a contract with somebody
 *  else is a different contract. */
export const contractUpdate = contractCreate
  .partial()
  .omit({ counterpartyType: true, customerId: true, supplierId: true, counterpartyName: true })
  .extend({
    status: contractStatus.optional(),
    endDate: isoDate.nullable().optional(),
    noticeDays: z.number().int().min(0).max(3650).nullable().optional(),
  })
export type ContractUpdate = z.infer<typeof contractUpdate>

export const contractRow = appRow({
  /** `CTR-0001`. */
  id: z.string(),
  code: z.string(),
  title: z.string(),
  counterpartyType: contractCounterpartyType,
  customerId: z.string().nullable(),
  supplierId: z.string().nullable(),
  counterpartyName: z.string(),
  contractType: contractType,
  startDate: z.string(),
  endDate: z.string().nullable(),
  valueHalalas: z.number().int(),
  value: z.string(),
  autoRenew: z.boolean(),
  noticeDays: z.number().int().nullable(),
  renewalTerms: z.string().nullable(),
  status: contractStatus,
  /** The last day notice can be given: `endDate − noticeDays`. Null when either
   *  is unrecorded. */
  noticeDeadline: z.string().nullable(),
  /** Derived on read: active, and today is on or after the notice deadline but
   *  not past the end date. */
  expiring: z.boolean(),
  /** Derived on read: still marked active, but its end date has passed. */
  lapsed: z.boolean(),
  activatedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  notes: z.string().nullable(),
})
export type ContractRow = z.infer<typeof contractRow>
