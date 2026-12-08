/** How a validated request body becomes columns.
 *
 *  Kept apart from the routing so the route stays uniform — parse, authorise,
 *  prepare, write, audit — and each collection only says what is specific to
 *  it. Business rules that need to read other rows (a bay already booked, a
 *  duplicate VIN) run here, inside the request's transaction, so the check and
 *  the write cannot be separated by another writer.
 */
import { randomBytes } from 'node:crypto'
import { ulid } from 'ulid'
import { and, eq, isNull, ne, sql } from 'drizzle-orm'
import { z } from 'zod'
import { nextDocumentCode } from './db/document-sequences'
import { lockBayDates, lockBaySlots, type BaySlot } from './db/bay-lock'
import { assertActivatable } from './workflow/runner'
import {
  canWorkflowTransition,
  workflowCreate,
  workflowUpdate,
  workflowDefinitionCreate,
  workflowDefinitionUpdate,
  type WorkflowStatus,
} from '@salis/contract'
import {
  appointmentCreate,
  appointmentUpdate,
  campaignCreate,
  campaignUpdate,
  crmTaskCreate,
  crmTaskUpdate,
  customerCreate,
  customerUpdate,
  declinedJobCreate,
  declinedJobUpdate,
  /* ── MM-01: driver master record ── */
  driverCreate,
  driverUpdate,
  /* ── end MM-01 ── */
  departmentCreate,
  departmentUpdate,
  deliverySignoffCreate,
  deliverySignoffUpdate,
  employeeCreate,
  employeeUpdate,
  feedbackCreate,
  feedbackUpdate,
  fleetCreate,
  fleetUpdate,
  CUSTOMER_VISIBLE_REVIEW_STATUSES,
  inspectionFindingCreate,
  inspectionFindingUpdate,
  type InspectionFindingReviewStatus,
  inspectionMediaCreate,
  inspectionMediaUpdate,
  jobCardCreate,
  jobCardUpdate,
  branchCreate,
  branchUpdate,
  composeVehicleLabel,
  leadCreate,
  leadUpdate,
  leaveRequestCreate,
  leaveRequestUpdate,
  minuteOfDay,
  opportunityCreate,
  opportunityUpdate,
  partCreate,
  partUpdate,
  payrollLineCreate,
  payrollLineUpdate,
  payrollRunCreate,
  payrollRunUpdate,
  savedReportCreate,
  savedReportUpdate,
  supplierCreate,
  supplierUpdate,
  timesheetCreate,
  timesheetUpdate,
  trainingCourseCreate,
  trainingCourseUpdate,
  trainingEnrolmentCreate,
  trainingEnrolmentUpdate,
  vehicleCreate,
  vehicleUpdate,
  vehiclePartyCreate,
  vehiclePartyUpdate,
  warehouseZoneCreate,
  warehouseZoneUpdate,
  warrantyCreate,
  warrantyUpdate,
  notificationCreate,
  notificationUpdate,
  partsNetworkMemberCreate,
  partsNetworkMemberUpdate,
  partsNetworkOrderCreate,
  partsNetworkOrderUpdate,
  partsNetworkQuotationCreate,
  partsNetworkQuotationUpdate,
  partsNetworkRequestCreate,
  partsNetworkRequestLinesOf,
  partsNetworkRequestUpdate,
  type PartsNetworkRequestLineInput,
  canTransitionReorderRule,
  reorderRuleCreate,
  reorderRuleUpdate,
  type ReorderRuleStatus,
  // ── BLK-013 wave 2 · pack AD ──
  TOW_TRANSITIONS,
  canTransitionTow,
  towProviderCreate,
  towProviderUpdate,
  towRequestCreate,
  towRequestUpdate,
  towTruckCreate,
  towTruckUpdate,
  type TowRequestStatus,
} from '@salis/contract'
import {
  checkBayFree,
  checkTransition,
  lineAmountHalalas,
  payrollLineNetHalalas,
  type LifecycleKey,
  type TransitionOptions,
} from '@salis/contract/rules'
import {
  appointments,
  employees,
  equipmentWarranties,
  partsNetworkMembers,
  partsNetworkRequests,
  parts,
  payrollRuns,
  reorderRules,
  suppliers,
  technicians,
  trainingCourses,
  trainingEnrolments,
  warehouseZones,
  // ── BLK-013 wave 2 · pack AD ──
  towProviders,
  towTrucks,
  workflowBuilder as workflowBuilderTable,
} from './db/schema'
import { ApiError, badRequest, conflict, forbidden, notFound, ruleViolated } from './http/errors'
/* ── audit H4/B1: duplicates by spelling ── */
import { normalizeIdentityCode, normalizePhoneE164 } from './normalization'
/* OC-02: sealed identifier columns (`security/encrypted-fields.ts`). */
import { blindIndexOrNull, context, sealOrNull } from './security/encrypted-fields'
import { assertFleetContractUsable } from './fleet-contract'
import { recordOdometerReading } from './odometer'
/* Audit M2/B6: past-dated bookings need a supervisor override. */
import { assertDateNotPast } from './past-date'
import {
  editedSingleLine,
  editsSinglePart,
  editsSinglePrice,
  insertOrderLines,
  orderLinesOf,
  quotationHeaderOf,
  quotationLinesOf,
  replaceQuotationLines,
  replaceRequestLines,
  requestHeaderOf,
  requestLinesOf,
  resolveQuotationLines,
  syncSingleOrderLine,
  updateSingleRequestLine,
} from './parts-network-lines'
import { COMPLIANCE_WRITERS } from './compliance-writers'
import { WORKSHOP_OPS_WRITERS } from './writers-workshop-ops'
import type { Principal, Tx } from './db/tenant'
// ── BLK-013 wave 2 · pack AH2 ──
import { AH2_WRITERS } from './writers-admin'
/* ── NS7: insurance provider register ── */
import { insuranceProviderCreate, insuranceProviderUpdate } from '@salis/contract'
/* ── BLK-013 pack R: call center ── */
import { callLogCreate, callLogUpdate } from '@salis/contract'
import { crmTasks, customers, jobCards, vehicles } from './db/schema'
/* ── end pack R ── */
/* Vehicle party roles (V5-05). */
import { organizations } from './db/schema'
import { resolvePayerForBilling } from './vehicle-parties'
/* ── BLK-013 pack S: accounts payable & refunds ── */
import { supplierBillCreate, supplierBillUpdate } from '@salis/contract'
import { chartOfAccounts, purchaseOrders } from './db/schema'
/* ── end pack S ── */
/* ── BLK-013 pack T: time & attendance ── */
import { timeClockCorrection, timeClockEntryCreate } from '@salis/contract'
import {
  MAX_CORRECTED_SHIFT_MINUTES,
  TIME_CLOCK_POLICY_DEFAULTS,
  workedMinutes,
  type TimeClockPolicyValues,
} from '@salis/contract/rules'
import { timeClockPolicies } from './db/schema'
/* ── end pack T ── */
/* ── BLK-013 pack U: staff scheduling & reviews ── */
import { STAFF_WRITERS } from './staff-writers'
/* ── end pack U ── */
/* ── finance F1-01: chart of accounts and account groups ── */
import { COA_WRITERS } from './coa-writers'
import { JOURNAL_WRITERS } from './journal-writers'
import { PARTNER_WRITERS } from './partner-writers'
import { TAX_WRITERS } from './tax-writers'
import { PAYMENT_WRITERS } from './payment-writers'

export interface WriteContext {
  tx: Tx
  principal: Principal
  /** The ULID the generic create route is about to write. Present only on
   *  create, so a writer that records a side-effect row can link it back to the
   *  row being created (the job card → its check-in odometer reading). */
  newId?: string
}

export interface Writer {
  create: z.ZodTypeAny
  update: z.ZodTypeAny
  /** Turns a parsed body into column values. May read within the transaction. */
  toColumns(
    input: Record<string, unknown>,
    ctx: WriteContext,
    existing: Record<string, unknown> | null,
  ): Promise<Record<string, unknown>>
  /** Refuses a delete the collection's invariants forbid. The generic DELETE
   *  and bulk-delete routes soft-delete without calling `toColumns`, so a rule
   *  enforced only there (a posted payroll run is frozen) is bypassed by
   *  deleting instead of editing unless it is restated here. */
  beforeDelete?(ctx: WriteContext, existing: Record<string, unknown>): Promise<void>
  /** Runs once in a bulk update, after every row is read and before the
   *  first is written, with the parsed patch and the rows as they stand. A
   *  writer whose `toColumns` takes locks takes all of them here, in one fixed
   *  order: the bulk route writes the rows in the caller's order, and taking
   *  each row's lock as it goes could deadlock against another transaction
   *  taking the same locks in another order. */
  beforeBulkUpdate?(
    ctx: WriteContext,
    input: Record<string, unknown>,
    rows: readonly Record<string, unknown>[],
  ): Promise<void>
  /** Writes the row's child rows, in the same transaction, once the row
   *  itself is written — the one thing `toColumns` cannot do, because on a
   *  create the row a child's foreign key names does not exist yet. Runs after
   *  every generic create, update and bulk update, before the audit write, with
   *  the parsed body and the row as written (`existing` is null on create).
   *  Refusals belong in `toColumns`, which runs before anything is written;
   *  this only writes what `toColumns` already accepted. */
  afterWrite?(
    ctx: WriteContext,
    row: Record<string, unknown>,
    input: Record<string, unknown>,
    existing: Record<string, unknown> | null,
  ): Promise<void>
  /** The status column moves only along this lifecycle's declared table
   *  (`rules/transitions.ts`). Checked before `toColumns` on every update, so
   *  the generic PATCH and bulk-update are both covered without either handler
   *  knowing about lifecycles. */
  lifecycle?: LifecycleKey
}

const passthrough = async (input: Record<string, unknown>) => input

/** The one-line vehicle label and its parts (0052) must agree. The forms send
 *  both; a caller that sends only the parts gets the label composed here, so
 *  the board never shows a stale "Toyota Camry" over a Nissan. A caller that
 *  sends only a label keeps it — the parts stay null rather than guessed. */
function fillVehicleLabel(value: Record<string, unknown>, labelKey: 'vehicleLabel' | 'makeModel'): void {
  if (value[labelKey] !== undefined || typeof value.vehicleBrand !== 'string') return
  const label = composeVehicleLabel({
    brand: value.vehicleBrand,
    series: value.vehicleSeries as string | undefined,
    model: value.vehicleModel as string | undefined,
    year: value.vehicleYear as number | undefined,
  })
  if (label) value[labelKey] = label
}

/** Audit H4/B1: writes the canonical column beside an identity field (the
 *  phone in E.164, the plate or SKU upper-cased with whitespace collapsed —
 *  `src/normalization.ts`, stored by `drizzle/0170`) and refuses a write
 *  whose canonical form another live row of this tenant already carries,
 *  with a 409 in both languages on the field's own control.
 *
 *  Runs only when the field is being *changed*: an edit that keeps the raw
 *  value keeps the stored canonical value too, so a legacy duplicate row —
 *  one 0170 found already colliding and left with a NULL canonical column —
 *  stays editable until someone actually touches the colliding field. A value
 *  that does not normalize (a phone that is not a number) stores NULL and is
 *  judged by the raw-value unique index alone, as before. The partial unique
 *  index 0170 created is the backstop under concurrency and beyond a
 *  branch-scoped writer's visibility; this check is the message a person
 *  sees first. */
async function refuseNormalizedDuplicate(
  ctx: WriteContext,
  existing: Record<string, unknown> | null,
  value: Record<string, unknown>,
  spec: {
    rawKey: string
    normalizedKey: string
    normalize: (raw: string) => string | null
    /** Whether a live row other than `excludeId` carries this canonical form.
     *  A lambda per table so the helper stays free of drizzle's table generics. */
    find: (tx: Tx, normalized: string, excludeId: string | null) => Promise<boolean>
    field: string
    messages: { en: string; ar: string }
  },
): Promise<void> {
  const raw = value[spec.rawKey]
  if (typeof raw !== 'string') return
  if (existing && raw === existing[spec.rawKey]) return
  const normalized = spec.normalize(raw)
  value[spec.normalizedKey] = normalized
  if (!normalized) return
  const excludeId = existing ? String(existing.id) : null
  if (await spec.find(ctx.tx, normalized, excludeId)) {
    throw new ApiError('conflict', spec.messages.en, { field: spec.field, messages: spec.messages })
  }
}

const RAW_WRITERS: Record<string, Writer> = {
  branches: {
    create: branchCreate,
    update: branchUpdate,
    /* The schemas carry no `isMain` and no tenant columns, so a PATCH cannot
     * promote a branch or move it; a new branch is never the main one. */
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) value.isMain = false
      /* The contract refuses half a pin within one body; a PATCH that sends
       * only `latMicro` onto a branch with no longitude stored is half a pin
       * too, and only the merged row can say so. Checked here, so the caller
       * gets a 400 naming the field rather than the CHECK's 500. */
      const merged = { ...(existing ?? {}), ...value }
      if ((merged.latMicro == null) !== (merged.lngMicro == null)) {
        throw badRequest('A pin needs both a latitude and a longitude.', 'lngMicro')
      }
      /* The contract refuses a geofence split inside one body; a PATCH that
       * sends only the centre onto a branch with no geofence stored is half a
       * fence too, and only the merged row can say so. */
      if (
        (merged.geofenceLatMicro == null) !== (merged.geofenceLngMicro == null) ||
        (merged.geofenceLatMicro == null) !== (merged.geofenceRadiusM == null)
      ) {
        throw badRequest('A geofence needs a latitude, a longitude and a radius.', 'geofenceRadiusM')
      }
      return value
    },
  },

  customers: {
    create: customerCreate,
    update: customerUpdate,
    async toColumns(input, ctx, existing) {
      const { fleetId, ...rest } = input as Record<string, unknown>
      /* On create an absent fleet is "no fleet". On an update, absent means
       * "not being changed": writing `null` there detached a fleet customer
       * from its fleet on every rename or bulk note. */
      const value: Record<string, unknown> =
        existing && !('fleetId' in input) ? rest : { ...rest, fleetId: fleetId ?? null }
      /* Audit H4/B1: `0500000001` and `+966500000001` are one phone. */
      await refuseNormalizedDuplicate(ctx, existing, value, {
        rawKey: 'phone',
        normalizedKey: 'phoneNormalized',
        normalize: normalizePhoneE164,
        field: 'phone',
        messages: {
          en: 'A customer with this phone number already exists.',
          ar: 'يوجد عميل مسجّل بهذا رقم الجوال بالفعل.',
        },
        find: async (tx, normalized, excludeId) => {
          const [dup] = await tx
            .select({ id: customers.id })
            .from(customers)
            .where(
              and(
                eq(customers.phoneNormalized, normalized),
                isNull(customers.deletedAt),
                ...(excludeId ? [ne(customers.id, excludeId)] : []),
              ),
            )
            .limit(1)
          return Boolean(dup)
        },
      })
      return value
    },
  },

  vehicles: {
    create: vehicleCreate,
    update: vehicleUpdate,
    lifecycle: 'vehicle',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      /* A customer adding their own car is its owner; the name comes from the
       * principal, never the body — overwritten, not defaulted, so a body
       * that names somebody else is ignored the way `selfColumns` ignores a
       * `customerId` it did not decide. Staff name the owner themselves. */
      if (ctx.principal.scope === 'self') value.ownerName = ctx.principal.name ?? ''
      else if (!value.ownerName && !existing) value.ownerName = ''
      fillVehicleLabel(value, 'makeModel')
      /* Audit H4/B1: `AUDIT 0001` and `audit 0001` are one plate. */
      await refuseNormalizedDuplicate(ctx, existing, value, {
        rawKey: 'plate',
        normalizedKey: 'plateNormalized',
        normalize: normalizeIdentityCode,
        field: 'plate',
        messages: {
          en: 'A vehicle with this plate number already exists.',
          ar: 'توجد مركبة مسجّلة بهذا رقم اللوحة بالفعل.',
        },
        find: async (tx, normalized, excludeId) => {
          const [dup] = await tx
            .select({ id: vehicles.id })
            .from(vehicles)
            .where(
              and(
                eq(vehicles.plateNormalized, normalized),
                isNull(vehicles.deletedAt),
                ...(excludeId ? [ne(vehicles.id, excludeId)] : []),
              ),
            )
            .limit(1)
          return Boolean(dup)
        },
      })
      return value
    },
  },

  /* Vehicle party roles (V5-05). Validates the links a foreign key cannot —
   * the vehicle and the party must both be visible to this tenant — and
   * denormalises the party's name for display when the caller omits it. Role
   * independence is the table's whole point, so nothing here ties one role to
   * another; the only uniqueness is the pairing index in 0109. */
  vehicleParties: {
    create: vehiclePartyCreate,
    update: vehiclePartyUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      const merged = { ...(existing ?? {}), ...value }

      /* A role cannot end before it begins. The DB CHECK is the backstop; this
       * turns it into a 400 naming the field rather than a 500. */
      const start = merged.startDate as string | null | undefined
      const end = merged.endDate as string | null | undefined
      if (start && end && end < start) {
        throw badRequest('A role cannot end before it begins.', 'endDate')
      }

      /* The vehicle must be one this tenant can see. `vehicle_id` has a foreign
       * key, but it is global — without this a caller could attach a role to
       * another organization's car. Looked up under the caller's RLS context,
       * so a foreign id reads as absent, the way the job card's
       * `assigned_tech_id` does. */
      if (typeof value.vehicleId === 'string') {
        const [veh] = await ctx.tx
          .select({ id: vehicles.id })
          .from(vehicles)
          .where(and(eq(vehicles.id, value.vehicleId), isNull(vehicles.deletedAt)))
          .limit(1)
        if (!veh) throw badRequest('No such vehicle in this organization.', 'vehicleId')
      }

      /* The party must exist under the caller's visibility; its name is
       * denormalised for display when the caller did not supply one. A
       * `customer` party is a `customers` row, an `organization` party an
       * `organizations` row — two lookups rather than one over a union so each
       * reads its own table. */
      const partyType = merged.partyType as string | undefined
      const partyId = ('partyId' in value ? value.partyId : existing?.partyId) as string | undefined
      if (typeof partyId === 'string' && partyType) {
        let name: string | null = null
        if (partyType === 'customer') {
          const [row] = await ctx.tx
            .select({ name: customers.name })
            .from(customers)
            .where(and(eq(customers.id, partyId), isNull(customers.deletedAt)))
            .limit(1)
          if (!row) throw badRequest('No such party in this organization.', 'partyId')
          name = row.name
        } else {
          const [row] = await ctx.tx
            .select({ name: organizations.name })
            .from(organizations)
            .where(and(eq(organizations.id, partyId), isNull(organizations.deletedAt)))
            .limit(1)
          if (!row) throw badRequest('No such party in this organization.', 'partyId')
          name = row.name
        }
        if (!merged.partyName) value.partyName = name
      }
      return value
    },
  },

  /* MM-01: the driver master record.
   *
   *  The assigned vehicle is resolved here, under the caller's RLS context:
   *  a foreign org's vehicle id and a missing one are the same 404, so a
   *  driver can never be pointed at somebody else's car. The label and the
   *  plate are read from that row, never from the body — the roster and the
   *  vehicle register cannot disagree about who is on which car. */
  drivers: {
    create: driverCreate,
    update: driverUpdate,
    lifecycle: 'driver',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      /* OC-02: the two identifier columns are sealed at rest, so the plaintext
       * the contract validated is replaced here and never reaches the insert.
       * `in` rather than a truthiness test because `update` is partial: a body
       * that does not mention the licence must leave the stored one alone,
       * which is a different thing from a body that sends null. */
      if ('licenceNumber' in value) {
        const licence = value.licenceNumber == null ? null : String(value.licenceNumber)
        value.licenceNumber = sealOrNull(licence, context('drivers', 'licence_number'))
        /* The blind index moves with the value or the two disagree, and the
         * disagreement would show up as a driver who cannot be found by the
         * licence now on their row. */
        value.licenceNumberBidx = blindIndexOrNull(licence, context('drivers', 'licence_number'))
      }
      if ('iqamaNumber' in value) {
        value.iqamaNumber = sealOrNull(
          value.iqamaNumber == null ? null : String(value.iqamaNumber),
          context('drivers', 'iqama_number'),
        )
      }
      if ('vehicleId' in value) {
        const vehicleId = value.vehicleId
        if (vehicleId == null || vehicleId === '') {
          /* Unassigned: the copy of the label and the plate goes with it. */
          value.vehicleLabel = null
          value.vehiclePlate = null
        } else {
          const [vehicle] = await ctx.tx
            .select({ plate: vehicles.plate, makeModel: vehicles.makeModel })
            .from(vehicles)
            .where(and(eq(vehicles.id, String(vehicleId)), isNull(vehicles.deletedAt)))
            .limit(1)
          if (!vehicle) throw notFound('Vehicle')
          value.vehicleLabel = `${vehicle.makeModel} · ${vehicle.plate}`
          value.vehiclePlate = vehicle.plate
        }
      } else if (!existing) {
        /* A driver added with no vehicle yet: no label and no plate, rather
         * than a stale pair left over from a body that did not carry them. */
        value.vehicleLabel = null
        value.vehiclePlate = null
      }
      return value
    },
  },

  jobs: {
    create: jobCardCreate,
    update: jobCardUpdate,
    /* `jobCardUpdate` omits `status` and `stage`, so over HTTP zod strips
     * them; the board-status guard is the backstop should that ever change. */
    lifecycle: 'jobStatus',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        /* A job card opens at the start of the stage machine, always. The
         * create schema still defaults `stage`/`status` (the app pins those
         * defaults), but accepting any other value let `POST /jobs
         * {stage:'delivery'}` open a job already past QC — skipping the stage
         * machine, the QC approval gate and segregation of duties, and
         * satisfying `checkInvoiceable` at once. Opening is not a transition,
         * so the only legal opening position is the first one; every later
         * position is reached through `POST /jobs/:id/transition`. The same
         * rule `POST /appointments/:id/job-card` already follows. */
        if (value.stage !== 'checkin' || value.status !== 'pending') {
          throw ruleViolated(
            'A job card opens at check-in; its stage moves only through POST /jobs/:id/transition.',
            'stage',
          )
        }
        /* M6/B4: the sequential display code, JC-0001… per organization, from
         * the same counter every other generated document uses (drizzle/0029;
         * 0172 teaches the resync the JC prefix). Cards opened before the
         * sequence keep their random eight-hex codes — they are printed on
         * documents and snapshotted into `job_code` columns, so they are never
         * rewritten. */
        value.code = await nextDocumentCode(ctx.tx, 'JC', { yearly: false })
        /* SALIS §12 rule 2: opening a job card for a fleet customer is a
         * transaction raised against its service contract, so the contract
         * must be usable now. A no-op for a walk-in or an individual customer;
         * runs only on create, not on a later edit of an open card. */
        await assertFleetContractUsable(ctx.tx, value.customerId as string | undefined)
      }
      fillVehicleLabel(value, 'vehicleLabel')
      /* Who pays (V5-05): a new card for a known vehicle, opened without a
       * customer named, is billed to the responsible payer recorded on that
       * vehicle — the `responsible_payer` party, or the `legal_owner` when
       * none is set, or the vehicle's owner of record when it has neither
       * role. Only fills the gap: a caller that names a customer keeps it, and
       * a vehicle that names nobody leaves the card's customer as sent. */
      if (!existing && typeof value.vehicleId === 'string' && !value.customerId) {
        const payer = await resolvePayerForBilling(ctx.tx, value.vehicleId)
        if (payer?.customerId) {
          value.customerId = payer.customerId
          value.customerName = payer.customerName
          /* The payer found here is checked like a named one: a fleet billed
           * through its vehicle still needs a usable contract (§12 rule 2). */
          await assertFleetContractUsable(ctx.tx, payer.customerId)
        }
      }
      /* The same check `POST /jobs/:id/assign` makes: `assigned_tech_id` has
       * no foreign key, so without this a create or PATCH could store any id,
       * including another organization's technician. Looked up under the
       * caller's RLS context, so a technician outside the tenant reads as
       * absent. */
      if (typeof value.assignedTechId === 'string') {
        const [tech] = await ctx.tx
          .select({ id: technicians.id })
          .from(technicians)
          .where(and(eq(technicians.id, value.assignedTechId), isNull(technicians.deletedAt)))
          .limit(1)
        if (!tech) throw badRequest('No such technician in this organization.', 'assignedTechId')
      }
      const odometerOverride = value.odometerOverride as
        | { reason: string; supervisorId?: string }
        | null
        | undefined
      delete value.odometerOverride
      /* Check-in is the first of the three odometer capture points. The reading
       * is recorded against the vehicle the job card names, and the job card's
       * own ULID is the link — the generic route hands it to us as `ctx.newId`. */
      if (!existing && typeof value.odometerKm === 'number' && typeof value.vehicleId === 'string') {
        await recordOdometerReading(ctx.tx, ctx.principal, {
          vehicleId: value.vehicleId,
          jobCardId: ctx.newId ?? null,
          source: 'checkin',
          km: value.odometerKm,
          override: odometerOverride,
        })
      }
      return value
    },
  },

  appointments: {
    create: appointmentCreate,
    update: appointmentUpdate,
    lifecycle: 'appointment',
    /* The bay and date each row will have once the patch is applied: the
     * slots `toColumns` locks row by row, taken here first in bay-then-date
     * order, the order `POST /appointment-series` uses. */
    async beforeBulkUpdate(ctx, input, rows) {
      const slots: BaySlot[] = []
      for (const row of rows) {
        const bay = (input.bay ?? row.bay) as string | null | undefined
        const date = (input.scheduledDate ?? row.scheduledDate) as string | null | undefined
        if (bay && date) slots.push({ bay, date })
      }
      await lockBaySlots(ctx.tx, ctx.principal.orgId, slots)
    },
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (typeof value.timeLabel === 'string' && value.startMinute === undefined) {
        value.startMinute = minuteOfDay(value.timeLabel)
      }
      /* Audit M2/B6: a booking cannot be made for a date already gone — today
       * is the org's own calendar day — unless a supervisor with the approve
       * grant records why (same discipline as the odometer rollback). Checked
       * on create and when an edit moves the date, so an old booking can still
       * be marked no-show without tripping over its own history. Not a column:
       * stripped before the row is written. */
      const pastOverride = value.pastDateOverride as
        | { reason: string; supervisorId?: string }
        | null
        | undefined
      delete value.pastDateOverride
      if (
        typeof value.scheduledDate === 'string' &&
        (!existing || value.scheduledDate !== (existing.scheduledDate as string | null))
      ) {
        await assertDateNotPast(ctx.tx, ctx.principal, {
          date: value.scheduledDate,
          field: 'scheduledDate',
          label: { en: 'appointment date', ar: 'تاريخ الموعد' },
          override: pastOverride,
        })
      }
      fillVehicleLabel(value, 'vehicleLabel')
      /* A customer's booking is a request: the workshop confirms it and picks
       * the technician. Overwritten, not defaulted, as `vehicles` does with
       * the owner's name. Create only — the customer holds no edit on
       * appointments, so cannot PATCH a booking to confirmed. */
      if (ctx.principal.scope === 'self' && !existing) {
        value.status = 'awaiting'
        value.technicianId = null
        value.technicianName = null
      }
      const merged = { ...(existing ?? {}), ...value }
      const bay = merged.bay as string | undefined
      const scheduledDate = merged.scheduledDate as string | undefined
      const startMinute = merged.startMinute as number | undefined
      const durationMins = merged.durationMins as number | undefined

      /* A bay cannot be double-booked. Checked inside the request's
       * transaction. Staff read the rows they may see; a customer's own RLS
       * hides every other customer's booking, so their check reads the bay's
       * taken times through `appointment_bay_slots` (0171), which returns the
       * times and nothing about who holds them. */
      if (bay && scheduledDate && startMinute !== undefined && durationMins !== undefined) {
        /* Held to the end of the transaction, so a concurrent booking of the
         * same bay and date reads this one before it runs the rule. */
        await lockBayDates(ctx.tx, ctx.principal.orgId, bay, [scheduledDate])
        const conditions = [
          eq(appointments.scheduledDate, scheduledDate),
          eq(appointments.bay, bay),
          isNull(appointments.deletedAt),
        ]
        if (existing?.id) conditions.push(ne(appointments.id, existing.id as string))
        const booked =
          ctx.principal.scope === 'self'
            ? (
                (await ctx.tx.execute(sql`
                  select start_minute as "startMinute", duration_mins as "durationMins"
                    from appointment_bay_slots(${scheduledDate}::date, ${bay}, ${(existing?.id as string | undefined) ?? null})
                `)) as unknown as { startMinute: number; durationMins: number }[]
              ).map((row) => ({ ...row, bay, scheduledDate, status: 'awaiting' }))
            : await ctx.tx
                .select({
                  bay: appointments.bay,
                  scheduledDate: appointments.scheduledDate,
                  startMinute: appointments.startMinute,
                  durationMins: appointments.durationMins,
                  status: appointments.status,
                })
                .from(appointments)
                .where(and(...conditions))

        const failure = checkBayFree(
          { bay, scheduledDate, startMinute, durationMins },
          booked.filter((row) => row.status !== 'cancelled' && row.status !== 'no-show'),
        )
        if (failure) throw ruleViolated(failure.message, failure.field)
      }
      return value
    },
  },

  parts: {
    create: partCreate,
    update: partUpdate,
    async toColumns(input, ctx, existing) {
      const { openingStock, ...rest } = input as Record<string, unknown>
      /* A part may only be put away in one of *this* tenant's zones (BLK-004).
       * The composite `(org_id, zone_code)` foreign key would already refuse a
       * foreign or unknown bay, but it would refuse it as a database error;
       * checking here turns that into the ordinary `not_found` a client can
       * act on. An explicit `null` is allowed — that is "taken back out of the
       * bay", not a missing zone. */
      if (rest.zoneCode != null) {
        const [zone] = await ctx.tx
          .select({ code: warehouseZones.code })
          .from(warehouseZones)
          .where(
            and(eq(warehouseZones.code, rest.zoneCode as string), isNull(warehouseZones.deletedAt)),
          )
          .limit(1)
        if (!zone) throw notFound('Warehouse zone')
      }
      /* Audit H4/B1: `AUDIT-BP-01` and `audit-bp-01` are one SKU. */
      await refuseNormalizedDuplicate(ctx, existing, rest, {
        rawKey: 'sku',
        normalizedKey: 'skuNormalized',
        normalize: normalizeIdentityCode,
        field: 'sku',
        messages: {
          en: 'A part with this SKU already exists.',
          ar: 'يوجد صنف مسجّل بهذا الرمز التعريفي (SKU) بالفعل.',
        },
        find: async (tx, normalized, excludeId) => {
          const [dup] = await tx
            .select({ id: parts.id })
            .from(parts)
            .where(
              and(
                eq(parts.skuNormalized, normalized),
                isNull(parts.deletedAt),
                ...(excludeId ? [ne(parts.id, excludeId)] : []),
              ),
            )
            .limit(1)
          return Boolean(dup)
        },
      })
      if (existing) return passthrough(rest)
      return { ...rest, onHand: openingStock ?? 0, reserved: 0 }
    },
  },

  /* Warehouse zones (BLK-004) — the bays stock is put away in. A flat
   * tenant-owned directory under `inventory`, writable through the generic
   * router: RBAC (`inventory:c/e/d`), tenant RLS, audit and optimistic
   * concurrency all come from it, and this writer only names what is specific
   * to a zone.
   *
   * There is no `itemCount` or `utilization` column to write, by design: both
   * are derived from the `parts` assigned to the zone, so neither can be
   * posted and neither can drift. `maintenanceSince` is never accepted as
   * input either — it is derived from the status transition, exactly as
   * `equipmentWarranties.claimedAt` is, and cleared again when the bay comes
   * back into service, so it always records when the zone actually went out of
   * service rather than a date someone typed. */
  warehouseZones: {
    create: warehouseZoneCreate,
    update: warehouseZoneUpdate,
    lifecycle: 'warehouseZone',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing && !value.code) value.code = await nextZoneCode(ctx.tx)
      if ('status' in value) {
        value.maintenanceSince = value.status === 'maintenance' ? new Date() : null
      }
      return value
    },
  },

  /* CRM (F-027). RBAC (`crm:c/e/d`), tenant RLS, audit and optimistic
   * concurrency all come from the generic router; each writer only names its
   * own columns. `vehicleCount`/`activeCount` on fleets are derived, so the
   * contract never accepts them and they are absent here. */
  leads: {
    create: leadCreate,
    update: leadUpdate,
    toColumns: passthrough,
  },

  opportunities: {
    create: opportunityCreate,
    update: opportunityUpdate,
    toColumns: passthrough,
  },

  campaigns: {
    create: campaignCreate,
    update: campaignUpdate,
    toColumns: passthrough,
  },

  /* A task the call log derived (`syncCallFollowUpTask`) is linked to its
   * call by two columns only: `type = call_follow_up` and the CALL code as the
   * title's tail. An edit to either from the CRM side would cut that link, so
   * the next call edit would spawn a duplicate and resolving or deleting the
   * call would leave the edited task open. Those two columns therefore belong
   * to the call: the CRM may still move the status, date, assignee and
   * priority. A field resent unchanged (a form posts the whole row) passes.
   * The reverse is refused too: a hand-made task cannot claim the type, or a
   * call it does not follow would adopt it. */
  crmTasks: {
    create: crmTaskCreate,
    update: crmTaskUpdate,
    lifecycle: 'crmTask',
    async toColumns(input, _ctx, existing) {
      if (existing?.type === CALL_FOLLOW_UP_TASK_TYPE) {
        const owned = CALL_TASK_OWNED.en
        if (input.type !== undefined && input.type !== existing.type) {
          throw ruleViolated(owned, 'type', CALL_TASK_OWNED)
        }
        if (input.title !== undefined && input.title !== existing.title) {
          throw ruleViolated(owned, 'title', CALL_TASK_OWNED)
        }
      } else if (input.type === CALL_FOLLOW_UP_TASK_TYPE) {
        throw ruleViolated(CALL_TASK_RESERVED.en, 'type', CALL_TASK_RESERVED)
      }
      return input
    },
  },

  /* Fleet contracts. The lifecycle lives on `contractStatus`, not `status`,
   * so the generic `guardLifecycles` wrapper (which reads `input.status`)
   * cannot see it; the check runs inline here instead, as an edit, so a PATCH
   * may flag renewal, suspend or expire a contract but never set it `active` —
   * that is `POST /fleets/:id/renew`, which always carries a new term.
   * `lifecycle` is deliberately left unset for the same reason. */
  fleets: {
    create: fleetCreate,
    update: fleetUpdate,
    async toColumns(input, _ctx, existing) {
      if (existing && typeof input.contractStatus === 'string') {
        assertTransition('fleetContract', String(existing.contractStatus), input.contractStatus, {
          via: 'edit',
        })
      }
      return { ...input }
    },
  },

  /* F-039: departments had no writer at all — the generic router's
   * `def.writable ? WRITERS[def.key] : undefined` left "Add Department"
   * 404ing for every role, owner and superadmin included, regardless of
   * permission. RBAC (`departments:c/e`), tenant RLS, audit and optimistic
   * concurrency all come from the generic router. */
  departments: {
    create: departmentCreate,
    update: departmentUpdate,
    toColumns: passthrough,
  },

  /* Workflow definitions (V5-09). The chain itself is validated by the
   * contract's `workflowSteps`; what this writer adds is the rule the schema
   * cannot express — a definition may only become `active` if the runner can
   * actually walk it and it says what it applies to. Without that check an
   * owner could activate a drawing, and the first submission after it would
   * quietly find no runnable chain and approve in one step, which is the exact
   * silent-fallback this feature exists to avoid.
   *
   * `status` moves through the generic PATCH rather than a transition route
   * (it is configuration, not a document lifecycle), so the transition table
   * is checked here. */
  workflowBuilder: {
    create: workflowCreate,
    update: workflowUpdate,
    async toColumns(input, ctx, existing) {
      if (existing) {
        const from = String(existing.status) as WorkflowStatus
        const to = typeof input.status === 'string' ? (input.status as WorkflowStatus) : from
        if (from !== to && !canWorkflowTransition(from, to)) {
          throw ruleViolated(`A ${from} workflow cannot become ${to}.`, 'status')
        }
        /* Checked against the row as it will be *after* this patch, and on
         * every edit that leaves it active — not only on the move to active.
         *
         * Both halves matter. A single PATCH may supply the steps and activate
         * them at once, so reading the stored row alone would refuse a valid
         * activation. And an already-active definition must not be edited into
         * one the runner cannot use: clearing `appliesTo` would leave it
         * `active` while matching no subject kind, so the next submission
         * would quietly find no chain and approve in one step — the silent
         * fallback this feature exists to prevent. An unrunnable `steps` shape
         * is already refused by `workflowUpdate`; `appliesTo` is the hole. */
        if (to === 'active') {
          await assertNoOtherActive(ctx, existing)
          assertActivatable(
            {
              steps: input.steps ?? existing.steps,
              appliesTo:
                input.appliesTo !== undefined
                  ? (input.appliesTo as string | null)
                  : ((existing.appliesTo as string | null) ?? null),
            },
            /* The tenant's own matrix, so an organization that has granted a
             * role approval authority is judged on that and not on defaults. */
            ctx.principal.permissionMatrix,
          )
        }
      }
      /* Organization-wide, always: `branchId: null`.
       *
       * The generic router copies the creator's `branchId` onto a new row, and
       * `workflow_builder` carries the restrictive branch policy every tenant
       * table does. A definition stamped with branch A is therefore invisible
       * to a branch-B submitter — `activeRow` finds nothing under their scope,
       * no run starts, and approval silently falls back to a single step. That
       * is the exact failure this feature exists to prevent, arrived at from
       * the other direction: not an unrunnable chain, but a chain the
       * submitter cannot see. An approval policy is the organization's, never
       * one branch's, so the column is pinned here rather than left to
       * whichever branch the owner happened to be scoped to when they drew it.
       *
       * Reported as a P1 by Codex review on this PR. */
      return { ...input, branchId: null }
    },
  },

  /* D-26: the Workflow Builder's canvas documents. The database owns the
   * defaults (`status` 'Draft', `definition` '{}'), so a definition is never
   * half-born; the JSON is stored and returned exactly as sent — the
   * survives-reload contract `tests/workflow-definitions.test.ts` pins. */
  workflowDefinitions: {
    create: workflowDefinitionCreate,
    update: workflowDefinitionUpdate,
    toColumns: passthrough,
  },

  feedback: {
    create: feedbackCreate,
    update: feedbackUpdate,
    toColumns: passthrough,
  },

  /* Saved report definitions (F-028). `ownerName` defaults to the caller's
   * display name on create so a saved report always records who saved it,
   * without the client having to send it. RBAC, RLS, audit and optimistic
   * concurrency come from the generic router. */
  savedReports: {
    create: savedReportCreate,
    update: savedReportUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (value.definition === undefined && !existing) value.definition = {}
      if (!value.ownerName && !existing) value.ownerName = ctx.principal.name ?? null
      return value
    },
  },

  /* HR (vertical B). RBAC (`hr:c/e/d`), tenant RLS, audit and optimistic
   * concurrency all come from the generic router; each writer only names its
   * own columns and the one rule specific to it. */
  employees: {
    create: employeeCreate,
    update: employeeUpdate,
    lifecycle: 'employment',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      /* The server assigns the employee number when one is not supplied, so a
       * screen never invents it — `EMP-0001`, sequential within the tenant. */
      if (!existing && !value.employeeNumber) {
        value.employeeNumber = await nextEmployeeNumber(ctx.tx)
      }
      /* OC-02 (`drizzle/0174_employee_ksa_fields.sql`): national ID and IBAN are sealed at rest, so
       * the plaintext the contract validated is replaced here and never
       * reaches the insert. `in` rather than truthiness because `update` is
       * partial: a body that does not mention a column must leave the stored
       * value alone, which is a different thing from a body that sends null. */
      if ('nationalId' in value) {
        value.nationalId = sealOrNull(
          value.nationalId == null ? null : String(value.nationalId),
          context('employees', 'national_id'),
        )
      }
      if ('iban' in value) {
        value.iban = sealOrNull(
          value.iban == null ? null : String(value.iban),
          context('employees', 'iban'),
        )
      }
      return value
    },
  },

  /* Payroll. A run is created draft with zero totals; the totals are frozen
   * from the lines by the bespoke `/payroll/runs/:id/post` route. A posted run
   * is immutable (§5b): the writer refuses any edit once it is posted, and the
   * status never moves through a generic patch. */
  payrollRuns: {
    create: payrollRunCreate,
    update: payrollRunUpdate,
    /* `payrollRunUpdate` carries no status, so over HTTP zod strips it before
     * this guard sees it; the guard is the backstop should that schema ever
     * grow one. */
    lifecycle: 'payrollRun',
    async toColumns(input, _ctx, existing) {
      if (existing) {
        if (existing.status === 'posted') {
          throw conflict('A posted payroll run cannot be edited.')
        }
        return { ...input }
      }
      return { ...input, status: 'draft' }
    },
    /* Terminal means terminal (STATE_MACHINES.md): deleting a posted run is
     * reopening it by other means — its period becomes free for a new run. */
    async beforeDelete(_ctx, existing) {
      if (existing.status === 'posted') {
        throw conflict('A posted payroll run cannot be deleted.')
      }
    },
  },

  /* A payroll line's net is computed on the server as gross + allowances −
   * deductions — never sent by the client — and no line may be added to or
   * edited on a posted run (§5b). The employee's name is denormalised for
   * display, resolved within the request's transaction. */
  payrollLines: {
    create: payrollLineCreate,
    update: payrollLineUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>

      if (!existing) {
        const run = await loadRunForWrite(ctx.tx, String(value.payrollRunId))
        const employee = await loadEmployee(ctx.tx, String(value.employeeId))
        value.employeeName = employee.name
        const gross = Number(value.grossHalalas ?? 0)
        const allowances = Number(value.allowancesHalalas ?? 0)
        const deductions = Number(value.deductionsHalalas ?? 0)
        value.allowancesHalalas = allowances
        value.deductionsHalalas = deductions
        value.netHalalas = payrollLineNetHalalas(gross, allowances, deductions)
        void run
        return value
      }

      await loadRunForWrite(ctx.tx, String(existing.payrollRunId))
      /* Recompute the net from the merged figures so it always ties to the three
       * inputs, whether one, two or all three were sent. */
      const gross = Number(value.grossHalalas ?? existing.grossHalalas ?? 0)
      const allowances = Number(value.allowancesHalalas ?? existing.allowancesHalalas ?? 0)
      const deductions = Number(value.deductionsHalalas ?? existing.deductionsHalalas ?? 0)
      value.netHalalas = payrollLineNetHalalas(gross, allowances, deductions)
      return value
    },
    /* A posted run's totals are the sums of its lines, frozen at posting;
     * deleting a line would leave the run's net disagreeing with its detail.
     * The run is read whether or not it is itself soft-deleted, so an orphaned
     * draft line stays deletable. */
    async beforeDelete(ctx, existing) {
      const [run] = await ctx.tx
        .select({ status: payrollRuns.status })
        .from(payrollRuns)
        .where(eq(payrollRuns.id, String(existing.payrollRunId)))
        .limit(1)
      if (run?.status === 'posted') {
        throw conflict('A posted payroll run cannot have its lines changed.')
      }
    },
  },

  timesheets: {
    create: timesheetCreate,
    update: timesheetUpdate,
    lifecycle: 'timesheet',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing && value.employeeId) {
        value.employeeName = (await loadEmployee(ctx.tx, String(value.employeeId))).name
      }
      return value
    },
  },

  leaveRequests: {
    create: leaveRequestCreate,
    update: leaveRequestUpdate,
    /* `leaveRequestUpdate` carries no status (a decision is
     * `/leave-requests/:id/approve|reject`), so over HTTP zod strips it; the
     * guard is the backstop should the schema ever grow one. */
    lifecycle: 'leaveRequest',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        value.employeeName = (await loadEmployee(ctx.tx, String(value.employeeId))).name
        value.status = 'submitted'
      }
      return value
    },
  },

  /* Training (BLK-004) — the course catalogue. A flat directory under the
   * existing `hr` module, writable through the generic router: RBAC (`hr:c/e/d`),
   * tenant RLS, audit and optimistic concurrency all come from it, so this
   * writer only names what is specific to a course.
   *
   * There is no head count and no completion column to write, by design: both
   * are counted from `training_enrolments`, so neither can be posted and neither
   * can drift. `publishedAt`/`archivedAt` are never accepted as input either —
   * they are derived from the status transition, the same discipline
   * `equipmentWarranties.claimedAt` and `warehouseZones.maintenanceSince` use,
   * so a publication date is always the date something happened. */
  trainingCourses: {
    create: trainingCourseCreate,
    update: trainingCourseUpdate,
    lifecycle: 'trainingCourse',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing && !value.code) value.code = await nextCourseCode(ctx.tx)
      if ('status' in value) {
        const status = value.status
        /* `publishedAt` is when the course first went into the catalogue, so a
         * course that is already published keeps its original date; taking it
         * back to draft clears it, because then it is not published at all. */
        if (status === 'active') {
          value.publishedAt = (existing?.publishedAt as Date | null | undefined) ?? new Date()
          value.archivedAt = null
        } else if (status === 'archived') {
          value.archivedAt = new Date()
        } else {
          value.publishedAt = null
          value.archivedAt = null
        }
      }
      return value
    },
  },

  /* Training enrolments (BLK-004) — one row per (employee, course), and the
   * rows every head count and completion percentage on `TrainingLMS.tsx` is
   * counted from. Three rules live here because each needs to read another row
   * inside the request's transaction:
   *
   *   1. the course must be one of *this* tenant's, and must be published —
   *      a draft is not a course anyone can be sent on yet, and an archived one
   *      has been retired;
   *   2. the employee must be a real `employees` row, and their name is read
   *      from it rather than posted alongside the id;
   *   3. the same employee cannot be enrolled on the same course twice, which
   *      is what makes a count over these rows a head count.
   *
   * The composite foreign keys in `drizzle/0026_training_lms.sql` already refuse
   * a foreign or unknown course or employee, but they refuse it as a database
   * error; checking here turns that into the ordinary `not_found` a client can
   * act on. `completedAt` is derived from the status transition and cleared
   * again if the enrolment moves back out of `completed`, never posted. */
  trainingEnrolments: {
    create: trainingEnrolmentCreate,
    update: trainingEnrolmentUpdate,
    lifecycle: 'trainingEnrolment',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>

      if (!existing) {
        const courseCode = String(value.courseCode)
        const [course] = await ctx.tx
          .select({ code: trainingCourses.code, status: trainingCourses.status })
          .from(trainingCourses)
          .where(
            and(eq(trainingCourses.code, courseCode), isNull(trainingCourses.deletedAt)),
          )
          .limit(1)
        if (!course) throw notFound('Training course')
        if (course.status !== 'active') {
          throw ruleViolated(
            course.status === 'archived'
              ? 'That course has been archived; nobody can be enrolled on it.'
              : 'That course is still a draft; publish it before enrolling anyone.',
            'courseCode',
          )
        }

        const employeeId = String(value.employeeId)
        value.employeeName = (await loadEmployee(ctx.tx, employeeId)).name

        const [duplicate] = await ctx.tx
          .select({ id: trainingEnrolments.id })
          .from(trainingEnrolments)
          .where(
            and(
              eq(trainingEnrolments.courseCode, courseCode),
              eq(trainingEnrolments.employeeId, employeeId),
              isNull(trainingEnrolments.deletedAt),
            ),
          )
          .limit(1)
        if (duplicate) {
          throw conflict('That employee is already enrolled on this course.')
        }
      }

      if ('status' in value) {
        value.completedAt = value.status === 'completed' ? new Date() : null
      }
      return value
    },
  },

  /* Suppliers (F-022). A tenant-owned vendor directory, writable through the
   * generic router — RBAC (`procurement:c/e/d`), tenant RLS, audit and
   * optimistic concurrency all come from it. The server assigns `SUP-0001`
   * within the tenant when a code is not supplied, so two suppliers never
   * collide on the unique `(org_id, code)` index. */
  suppliers: {
    create: supplierCreate,
    update: supplierUpdate,
    lifecycle: 'supplier',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing && !value.code) {
        value.code = await nextSupplierCode(ctx.tx)
      }
      return value
    },
  },

  /* Auto-reorder rules (BLK-013 wave 2, pack AB). Three rules live here
   * because each reads another row inside the request's transaction:
   *
   *   1. the part must be one of this tenant's live parts — RLS makes another
   *      organization's part invisible, so a foreign id is a 404, never a 403;
   *   2. a preferred supplier, when named, must likewise be this tenant's;
   *   3. one live rule per part (also a partial unique index in 0031, so a
   *      race cannot slip two past this check).
   *
   * The lifecycle is `REORDER_RULE_TRANSITIONS` (`active` ⇄ `paused`), enforced
   * here; `pausedAt` is derived from the move and never accepted as input. The
   * evaluation's own columns (`lastTriggeredAt`,
   * `lastRequisitionId`) are absent from the contract, so no body can set them. */
  reorderRules: {
    create: reorderRuleCreate,
    update: reorderRuleUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>

      if (!existing) {
        const partId = String(value.partId)
        const [part] = await ctx.tx
          .select({ id: parts.id })
          .from(parts)
          .where(and(eq(parts.id, partId), isNull(parts.deletedAt)))
          .limit(1)
        if (!part) throw notFound('Part')
        const [duplicate] = await ctx.tx
          .select({ id: reorderRules.id })
          .from(reorderRules)
          .where(and(eq(reorderRules.partId, partId), isNull(reorderRules.deletedAt)))
          .limit(1)
        if (duplicate) throw conflict('That part already has a reorder rule; edit it instead.')
      }

      if (typeof value.preferredSupplierId === 'string') {
        const [supplier] = await ctx.tx
          .select({ id: suppliers.id })
          .from(suppliers)
          .where(and(eq(suppliers.id, value.preferredSupplierId), isNull(suppliers.deletedAt)))
          .limit(1)
        if (!supplier) throw notFound('Supplier')
      }

      if ('status' in value && value.status !== undefined) {
        const to = value.status as ReorderRuleStatus
        const from = (existing?.status as ReorderRuleStatus | undefined) ?? 'active'
        if (existing && !canTransitionReorderRule(from, to)) {
          throw ruleViolated(`A ${from} reorder rule cannot move to ${to}.`, 'status')
        }
        if (to === 'paused') {
          /* Pausing an already-paused rule keeps the date it was first paused. */
          value.pausedAt = from === 'paused' && existing?.pausedAt ? existing.pausedAt : new Date()
        } else {
          value.pausedAt = null
        }
      }
      return value
    },
  },

  /* Equipment warranties (BLK-004). A tenant-owned directory, writable
   * through the generic router — RBAC (`accounting:c/e/d`), tenant RLS,
   * audit and optimistic concurrency all come from it. The server assigns
   * `WRN-0001` within the tenant when a number is not supplied, so two
   * warranties never collide on the unique `(org_id, warranty_number)`
   * index. `claimedAt` is never accepted as input — like
   * `declined_jobs.resolvedAt`, it is derived from the status transition, so
   * it always records when a warranty actually moved to `claimed` rather
   * than a date someone typed in, and clears if the status ever moves away
   * from `claimed` again. */
  equipmentWarranties: {
    create: warrantyCreate,
    update: warrantyUpdate,
    lifecycle: 'warranty',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing && !value.warrantyNumber) {
        value.warrantyNumber = await nextWarrantyNumber(ctx.tx)
      }
      if ('status' in value) {
        value.claimedAt = value.status === 'claimed' ? new Date() : null
      }
      return value
    },
  },

  /* Notifications (BLK-004). A tenant-owned directory, writable through the
   * generic router — RBAC (`dashboard:c/e/d`), tenant RLS, audit and
   * optimistic concurrency all come from it. `read` is a write-only
   * convenience: the client sends a boolean, never a timestamp, and it is
   * translated to `readAt` here — never accepted as input directly — the
   * same discipline `equipmentWarranties.claimedAt` uses, so a read
   * timestamp always records when the row actually moved rather than a date
   * a client made up. Marking a notification unread again (`read: false`)
   * clears `readAt` rather than leaving a stale one behind. */
  notifications: {
    create: notificationCreate,
    update: notificationUpdate,
    async toColumns(input) {
      const value = { ...input } as Record<string, unknown>
      if ('read' in value) {
        value.readAt = value.read ? new Date() : null
      }
      delete value.read
      return value
    },
  },

  /* ------------------------------------------- parts supply network (BLK-004)
   *
   * Four tenant-owned collections behind the eight parts-network screens that
   * rendered an honest GAP state. RBAC (`network:c/e/d`), tenant RLS, audit and
   * optimistic concurrency all come from the generic router; what is specific
   * to this domain is here.
   *
   * Every `code` is counted within the tenant so two rows never collide on the
   * unique `(org_id, code)` index, and every status timestamp is derived from
   * the transition rather than accepted as input — the discipline
   * `equipmentWarranties.claimedAt` set. Accepting a quotation is *not* here:
   * it is a multi-row invariant and lives in `routes/parts-network.ts`.
   */
  partsNetworkMembers: {
    create: partsNetworkMemberCreate,
    update: partsNetworkMemberUpdate,
    lifecycle: 'partsNetworkMember',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) value.code = await nextPartsNetworkCode(ctx.tx, 'member')
      /* A member may only point at one of *this* tenant's suppliers. RLS would
       * already hide a foreign row from the read below, so the lookup failing
       * is the same answer as it not existing — refused either way rather than
       * written and silently unreadable. */
      if (value.supplierId != null) {
        const [supplier] = await ctx.tx
          .select({ id: suppliers.id })
          .from(suppliers)
          .where(and(eq(suppliers.id, value.supplierId as string), isNull(suppliers.deletedAt)))
          .limit(1)
        if (!supplier) throw notFound('Supplier')
      }
      return value
    },
  },

  partsNetworkRequests: {
    create: partsNetworkRequestCreate,
    update: partsNetworkRequestUpdate,
    lifecycle: 'partsNetworkRequest',
    /* The part lines (`drizzle/0155`). `toColumns` refuses what cannot be
     * written and sets the header to the summary of the lines it will hold —
     * line 1's part, the quantity summed; `afterWrite` writes the lines once
     * the request row exists. A body names its parts as `lines` or, for one
     * part, as the single-part fields (`partsNetworkRequestLinesOf`). */
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      delete value.lines
      if (!existing) {
        value.code = await nextPartsNetworkCode(ctx.tx, 'request')
        const lines = partsNetworkRequestLinesOf(input)
        if (!lines) throw badRequest('A request needs at least one part line.', 'lines')
        Object.assign(value, requestHeaderOf(lines))
      } else if (input.lines !== undefined || editsSinglePart(input)) {
        /* A quotation prices the lines as they stood when it was written, so
         * once one has arrived the lines are what it priced: a need that
         * changes is a new request, as a closed one is. */
        if (Number(existing.quotationCount) > 0) {
          throw ruleViolated(
            `Request ${String(existing.code)} has quotations against its part lines, so the lines can no longer change.`,
            'lines',
          )
        }
        const lines = input.lines
          ? (input.lines as PartsNetworkRequestLineInput[])
          : [editedSingleLine(String(existing.code), await currentRequestLines(ctx.tx, String(existing.id)), input)]
        Object.assign(value, requestHeaderOf(lines))
      }
      if (value.memberId != null) {
        const member = await loadNetworkMember(ctx.tx, value.memberId as string)
        /* The member's name is carried for display, denormalised the way
         * `purchase_orders.supplierName` is — and taken from the member row,
         * never from the request body, so it cannot disagree with the
         * directory. */
        value.memberName = member.name
      }
      /* Each lifecycle move stamps its own time and clears the ones that no
       * longer apply, so a reopened request never carries a stale `closedAt`. */
      if ('status' in value) {
        const status = value.status
        value.quotedAt = status === 'quoted' || status === 'ordered' ? new Date() : null
        value.orderedAt = status === 'ordered' ? new Date() : null
        value.closedAt = status === 'closed' || status === 'cancelled' ? new Date() : null
      }
      return value
    },
    async afterWrite(ctx, row, input, existing) {
      if (!existing || input.lines !== undefined) {
        const lines = partsNetworkRequestLinesOf(input)
        if (lines) await replaceRequestLines(ctx.tx, ctx.principal, row, lines)
        return
      }
      if (editsSinglePart(input)) {
        const current = await currentRequestLines(ctx.tx, String(row.id))
        const line = editedSingleLine(String(row.code), current, input)
        await updateSingleRequestLine(ctx.tx, ctx.principal, current[0]!.id, line)
      }
    },
  },

  partsNetworkQuotations: {
    create: partsNetworkQuotationCreate,
    update: partsNetworkQuotationUpdate,
    lifecycle: 'partsNetworkQuotation',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing && ctx.principal.scope === 'external') {
        /* A supplier quoting from its own portal (0032). Two things differ
         * from a quotation the workshop records:
         *
         * - It is filed as the supplier's own directory entry, whatever the
         *   body says. `r_external` would refuse the row otherwise; resolving
         *   the member here turns that into a clear refusal for an unlinked
         *   login rather than a policy violation.
         * - Its code cannot be "count + 1". The supplier sees only its own
         *   quotations, so a count taken under its RLS would collide with the
         *   workshop's numbering. It gets a code of its own shape instead —
         *   unique by construction, and never mistaken for a workshop one. */
        const [own] = await ctx.tx
          .select({ id: partsNetworkMembers.id, name: partsNetworkMembers.name })
          .from(partsNetworkMembers)
          .where(isNull(partsNetworkMembers.deletedAt))
          .limit(1)
        if (!own) throw forbidden('This supplier login is not linked to a member of the parts network.')
        value.memberId = own.id
        value.code = `NQT-EXT-${ulid().slice(-12)}`
      } else if (!existing) {
        value.code = await nextPartsNetworkCode(ctx.tx, 'quotation')
      }
      delete value.lines
      if (!existing) {
        const request = await loadNetworkRequest(ctx.tx, value.requestId as string)
        if (request.status === 'closed' || request.status === 'cancelled') {
          throw ruleViolated(`Request ${request.code} is ${request.status} and takes no more quotations.`)
        }
        /* The one writer of the request's `quoted` state, so it consults the
         * request lifecycle like every other mover does. A request already
         * past `open` (quoted, ordered) keeps its status and only counts. */
        if (request.status === 'open') assertTransition('partsNetworkRequest', request.status, 'quoted')
        /* A quotation arriving is what moves a request from `open` to
         * `quoted`, and the count is maintained here rather than posted — the
         * same reason a purchase order's total is summed server-side. Kept in
         * one transaction with the insert, so the count can never drift from
         * the rows it counts. */
        await ctx.tx
          .update(partsNetworkRequests)
          .set({
            quotationCount: sql`${partsNetworkRequests.quotationCount} + 1`,
            status: request.status === 'open' ? 'quoted' : request.status,
            quotedAt: request.quotedAt ?? new Date(),
            updatedBy: ctx.principal.userId,
          })
          .where(eq(partsNetworkRequests.id, request.id))
      }
      /* The priced lines (`drizzle/0155`). The header carries their summary —
       * the first priced line's price, the availability summed and the total
       * under the contract's quotation-total rule — never a posted figure. A
       * price is the member's own and there is no counter-offer: it changes
       * only while the quotation is still pending, because an accepted one is
       * what the order was raised at. */
      if (!existing || input.lines !== undefined || editsSinglePrice(input)) {
        if (existing && existing.status !== 'pending') {
          throw ruleViolated(
            `Quotation ${String(existing.code)} is ${String(existing.status)}; its prices can no longer change.`,
            'lines',
          )
        }
        const priced = await pricedLinesOf(ctx.tx, existing ?? value, input, existing)
        Object.assign(value, quotationHeaderOf(priced.requestLines, priced.lines))
      }
      if (value.memberId != null) {
        const member = await loadNetworkMember(ctx.tx, value.memberId as string)
        value.memberName = member.name
      }
      /* `accepted` is unreachable here — the contract's update schema omits it,
       * because accepting also rejects the siblings and raises the order. */
      if ('status' in value) {
        value.rejectedAt = value.status === 'rejected' ? new Date() : null
      }
      return value
    },
    async afterWrite(ctx, row, input, existing) {
      if (existing && input.lines === undefined && !editsSinglePrice(input)) return
      const priced = await pricedLinesOf(ctx.tx, row, input, existing)
      await replaceQuotationLines(ctx.tx, ctx.principal, row, priced.lines)
    },
  },

  partsNetworkOrders: {
    create: partsNetworkOrderCreate,
    update: partsNetworkOrderUpdate,
    lifecycle: 'partsNetworkOrder',
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) value.code = await nextPartsNetworkCode(ctx.tx, 'order')
      if (value.memberId != null) {
        const member = await loadNetworkMember(ctx.tx, value.memberId as string)
        value.memberName = member.name
      }
      /* The total is the sum of the order's line totals, never posted
       * (`drizzle/0155`). A direct order is one line, so on create it is
       * `qty × unitPrice`. An edit of the part, quantity or price rewrites a
       * one-line order's line and reprices it from whichever of the two the
       * patch carries plus whatever the row already holds; an order of several
       * lines refuses it, because its quantities and prices are the accepted
       * quotation's, line by line. An edit that touches none of them (a
       * status move, a tracking reference) leaves the total alone. */
      const editsLine = value.qty !== undefined || value.unitPriceHalalas !== undefined || value.partName !== undefined
      if (!existing || editsLine) {
        if (existing) {
          const lines = (await orderLinesOf(ctx.tx, [String(existing.id)])).get(String(existing.id)) ?? []
          if (lines.length > 1) {
            throw ruleViolated(
              `Order ${String(existing.code)} has ${lines.length} lines; its quantities and prices are the accepted quotation's.`,
              'qty',
            )
          }
        }
        const qty = Number(value.qty ?? existing?.qty ?? 1)
        const unit = Number(value.unitPriceHalalas ?? existing?.unitPriceHalalas ?? 0)
        /* D-5: exact thousandths arithmetic, rounded half-up once — the
         * contract's own line rule. The float multiply this replaces gave
         * `0.7 × 115` as 80.49999…, which a bigint column then truncated
         * against the half-up rule every other money path follows. */
        value.totalHalalas = lineAmountHalalas({ qty, unitPriceHalalas: unit })
      }
      /* Each move stamps its own date, once. Re-sending the status the order
       * already holds is not a move (the lifecycle guard allows it as a no-op),
       * so it must not re-stamp: a second `shipped` used to move the ship date.
       * Receiving keeps the date the order shipped on; only an order received
       * straight from `placed` (a counter collection) takes the receipt time as
       * its ship date. */
      if ('status' in value && value.status !== existing?.status) {
        const status = value.status
        const now = new Date()
        const shippedBefore = (existing?.shippedAt as Date | null | undefined) ?? null
        value.shippedAt =
          status === 'shipped' ? now : status === 'received' ? (shippedBefore ?? now) : null
        value.receivedAt = status === 'received' ? now : null
        value.cancelledAt = status === 'cancelled' ? now : null
      }
      return value
    },
    async afterWrite(ctx, row, input, existing) {
      if (!existing) {
        await insertOrderLines(ctx.tx, ctx.principal, row, [
          {
            requestLineId: null,
            partName: String(row.partName),
            qty: Number(row.qty),
            unitPriceHalalas: Number(row.unitPriceHalalas),
          },
        ])
        return
      }
      if (input.qty !== undefined || input.unitPriceHalalas !== undefined || input.partName !== undefined) {
        await syncSingleOrderLine(ctx.tx, ctx.principal, row)
      }
    },
  },

  /* Declined Job Tracking & Follow-Up (Sprint 1, P0). `create` is `z.never()`
   * (see `registry.ts`) — every row is born from an estimate decline action,
   * never a generic `POST`. `PATCH` carries only the follow-up lifecycle, and
   * `resolvedAt` is server-derived from `status` rather than accepted as
   * input: a job cannot be marked resolved by typing a date, and moving it
   * back to an active status (a customer who "approved later" changes their
   * mind again) clears it, rather than leaving a stale resolution behind. */
  declinedJobs: {
    create: declinedJobCreate,
    update: declinedJobUpdate,
    lifecycle: 'declinedJob',
    async toColumns(input) {
      const value = { ...input } as Record<string, unknown>
      if ('status' in value) {
        value.resolvedAt = RESOLVED_DECLINED_JOB_STATUSES.has(value.status as string) ? new Date() : null
      }
      return value
    },
  },

  /* Digital Vehicle Health Check (Sprint 2, P0). `create` is `z.never()` for
   * both — a finding is born from `POST /job-cards/:id/inspection-findings`,
   * media from the multipart upload route (`server/src/routes/inspection.ts`)
   * — never a generic `POST`, because neither the finding's `jobCardId` nor a
   * file's bytes belong in a JSON body the generic writer would trust as-is. */
  inspectionFindings: {
    create: inspectionFindingCreate,
    update: inspectionFindingUpdate,
    /* GL-06: once an advisor has released a finding, what the customer reads
     * is the advisor's wording on an estimate line at the advisor's price. A
     * later PATCH of the customer-facing fields would put unreviewed words in
     * front of the customer, so it is refused. The internal note stays
     * editable — the customer never sees it. `reviewStatus` itself is not in
     * `inspectionFindingUpdate`, so no PATCH moves a finding past a gate. */
    async toColumns(input, _ctx, existing) {
      if (existing && CUSTOMER_VISIBLE_REVIEW_STATUSES.includes(existing.reviewStatus as InspectionFindingReviewStatus)) {
        const frozen = ['customerNote', 'severity', 'estimateLineId'].filter((key) => key in input)
        if (frozen.length > 0) {
          throw conflict('This finding has been released to the customer; its customer wording, severity and estimate line are fixed.')
        }
      }
      return { ...input }
    },
  },

  inspectionMedia: {
    create: inspectionMediaCreate,
    update: inspectionMediaUpdate,
    async toColumns(input) {
      return { ...input }
    },
  },

  /* Customer sign-off at delivery (Sprint 2, P0). `create` is `z.never()` —
   * a row is born from `POST /job-cards/:id/delivery-signoff`
   * (`server/src/routes/delivery.ts`), never a generic `POST`, because
   * neither the job card nor a signature image's bytes belong in a JSON body
   * the generic writer would trust as-is. `update` only ever carries the
   * checklist and the odometer reading; the signature, who signed and when
   * are fixed at creation. */
  deliverySignoffs: {
    create: deliverySignoffCreate,
    update: deliverySignoffUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      const odometerOverride = value.odometerOverride as
        | { reason: string; supervisorId?: string }
        | null
        | undefined
      delete value.odometerOverride
      /* Delivery is the third odometer capture point. The reading is on the
       * sign-off's `odometerOut`; the vehicle is the job card's. Re-saving the
       * same figure (the checklist is patched alongside it) is not a new
       * reading, so it adds no history row. */
      if (
        existing &&
        typeof value.odometerOut === 'number' &&
        value.odometerOut !== existing.odometerOut
      ) {
        const jobCardId = String(existing.jobCardId)
        const [job] = await ctx.tx
          .select({ vehicleId: jobCards.vehicleId })
          .from(jobCards)
          .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
          .limit(1)
        if (job?.vehicleId) {
          await recordOdometerReading(ctx.tx, ctx.principal, {
            vehicleId: job.vehicleId,
            jobCardId,
            source: 'delivery',
            km: value.odometerOut,
            override: odometerOverride,
          })
        }
      }
      return value
    },
  },

  /* The compliance registers (BLK-013 wave 2, pack AF) — obligations,
   * nonconformities, waste disposals, safety incidents, calibration equipment
   * and records, and contracts. Each enforces its explicit transition table;
   * see `compliance-writers.ts`. */
  ...COMPLIANCE_WRITERS,

  // ── BLK-013 wave 2 · pack AD ──
  /* Towing (BLK-013). RBAC (`jobcards:c/e/d`), tenant RLS, audit and
   * optimistic concurrency come from the generic router; these writers only
   * name what is specific to towing. */
  towProviders: {
    create: towProviderCreate,
    update: towProviderUpdate,
    toColumns: passthrough,
  },

  towTrucks: {
    create: towTruckCreate,
    update: towTruckUpdate,
    async toColumns(input, ctx) {
      /* A truck must point at a provider the caller can see — another tenant's
       * provider is invisible under RLS and 404s rather than being linked. */
      if (typeof input.providerId === 'string') await assertTowProvider(ctx.tx, input.providerId)
      return { ...input }
    },
  },

  /* A tow request. The code is assigned, the status lifecycle is enforced
   * against `TOW_TRANSITIONS`, and the status timestamps are stamped from the
   * server clock on the move that sets them — none of them is accepted as
   * input, so request-to-arrival time is measured, not typed. Provider and
   * truck must be visible to the caller, and a truck must belong to the
   * provider it is dispatched with. */
  towRequests: {
    create: towRequestCreate,
    update: towRequestUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (typeof value.etaAt === 'string') value.etaAt = new Date(value.etaAt)

      const providerId = (value.providerId ?? (existing?.providerId as string | null | undefined)) ?? null
      if (typeof value.providerId === 'string') await assertTowProvider(ctx.tx, value.providerId)
      if (typeof value.truckId === 'string') {
        const truck = await assertTowTruck(ctx.tx, value.truckId)
        if (providerId !== null && truck.providerId !== providerId) {
          throw ruleViolated('That truck belongs to a different tow provider.', 'truckId')
        }
        if (providerId === null) value.providerId = truck.providerId
      }

      if (!existing) {
        value.code = `TOW-${randomBytes(4).toString('hex').toUpperCase()}`
        value.status = 'requested'
        /* Dispatched at creation when a provider is named up front. */
        if (typeof value.providerId === 'string') {
          value.status = 'dispatched'
          value.dispatchedAt = new Date()
        }
        return value
      }

      /* Coordinates come in pairs (a CHECK enforces it too); checked against
       * the merged row so a PATCH of one half is a 422, not a 500. */
      for (const [lat, lng] of [
        ['pickupLatMicro', 'pickupLngMicro'],
        ['dropLatMicro', 'dropLngMicro'],
      ] as const) {
        const mergedLat = lat in value ? value[lat] : existing[lat]
        const mergedLng = lng in value ? value[lng] : existing[lng]
        if ((mergedLat == null) !== (mergedLng == null)) {
          throw ruleViolated('Latitude and longitude come together or not at all.', lat)
        }
      }

      const from = existing.status as TowRequestStatus
      if (TOW_TRANSITIONS[from].length === 0) {
        throw ruleViolated(`A ${from} tow request can no longer be changed.`, 'status')
      }
      if (typeof value.status === 'string' && value.status !== from) {
        const to = value.status as TowRequestStatus
        if (!canTransitionTow(from, to)) {
          throw ruleViolated(`A tow request cannot move from ${from} to ${to}.`, 'status')
        }
        if (to === 'dispatched' && providerId === null) {
          throw ruleViolated('Name a tow provider before dispatching.', 'providerId')
        }
        const now = new Date()
        if (to === 'dispatched') value.dispatchedAt = now
        if (to === 'arrived') value.arrivedAt = now
        if (to === 'delivered') value.completedAt = now
        if (to === 'cancelled') value.cancelledAt = now
      } else {
        delete value.status
      }
      return value
    },
  },

  // ── BLK-013 wave 2 · pack AH2 ──
  /* Templates, documents, franchise units, workshop tools and the sales
   * playbook — kept in `writers-admin.ts` so this pack's rules sit together. */
  ...AH2_WRITERS,

  // ── BLK-013 wave 2 · pack AC ──
  /* Bays, checklist templates, tyre sets, tyres, storage slots and loaner
   * cars — defined in `writers-workshop-ops.ts`. */
  ...WORKSHOP_OPS_WRITERS,
  /* ── BLK-013 pack R: call center ── */
  /* Call logs. Everything the record says about *who* and *how long* is the
   * server's, not the body's: the agent is the principal, the code is the
   * org's CALL sequence, the duration is ended − started, and every link's
   * display snapshot is read from the linked row. The contract's schemas strip
   * any of those a client posts. See `callLogWrite` below for the order. */
  callLogs: {
    create: callLogCreate,
    update: callLogUpdate,
    lifecycle: 'callLog',
    toColumns: callLogWrite,
    /* The derived CRM task (audit: a follow-up call created no task). After
     * the row is written, same transaction, every path — create, PATCH and
     * bulk-update — so Mark-resolved closes the task too. */
    afterWrite: (ctx, row) => syncCallFollowUpTask(ctx, row),
    /* Deleting the call closes the task it derived (live-platform audit, PR
     * #316 follow-up: a soft-deleted call left its task open, so staff chased
     * a call that no longer existed). Same transaction as the soft delete on
     * both the single and the bulk route, so a refused delete leaves the task
     * exactly as it was. */
    beforeDelete: (ctx, existing) => closeCallFollowUpTasks(ctx, existing),
  },
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ──
   * Supplier bills. NOT used by the generic router — the `supplierBills`
   * collection is deliberately not `writable` (registry.ts says why) — but by
   * the bespoke draft routes in `routes/payables.ts`, which parse through
   * `create`/`update` and call `toColumns` here, so the draft rules live in
   * the one place a writer's rules live and the lifecycle guard wraps them
   * like any other writer's. `update` has no `status` key at all, so the
   * guard never fires on a draft edit; `lifecycle` is declared so the wiring
   * test pins it and so a future status-bearing patch cannot skip the table.
   *
   * Every lookup runs under the caller's RLS context, so another tenant's
   * supplier or order is simply absent: a 400/422 naming the field, never a
   * write that references something the caller cannot read. */
  supplierBills: {
    create: supplierBillCreate,
    update: supplierBillUpdate,
    lifecycle: 'supplierBill',
    async toColumns(input, ctx, existing) {
      if (existing && existing.status !== 'draft') {
        throw conflict('A posted bill is not edited; void it and record a new one.')
      }
      const value = { ...input } as Record<string, unknown>
      const merged = { ...(existing ?? {}), ...value } as Record<string, unknown>

      /* The supplier, live and visible, and its name denormalised onto the
       * bill so the payables list reads without a join. */
      if (!existing || value.supplierId !== undefined) {
        const [supplier] = await ctx.tx
          .select({ id: suppliers.id, name: suppliers.name })
          .from(suppliers)
          .where(and(eq(suppliers.id, merged.supplierId as string), isNull(suppliers.deletedAt)))
          .limit(1)
        if (!supplier) throw badRequest('That supplier does not exist.', 'supplierId')
        value.supplierName = supplier.name
      }

      /* The purchase order, when one is linked: it must exist, be with the
       * same supplier (when the order names one), and have had something
       * received against it — an order with no receipt has accrued nothing
       * for this bill to clear. Re-checked when either side changes. The
       * accrual itself is measured at posting, under the order's row lock. */
      const poId = merged.purchaseOrderId as string | null | undefined
      if (value.purchaseOrderId === null) {
        value.purchaseOrderCode = null
      } else if (poId && (!existing || value.purchaseOrderId !== undefined || value.supplierId !== undefined)) {
        const [po] = await ctx.tx
          .select({
            id: purchaseOrders.id,
            code: purchaseOrders.code,
            supplierId: purchaseOrders.supplierId,
            status: purchaseOrders.status,
          })
          .from(purchaseOrders)
          .where(and(eq(purchaseOrders.id, poId), isNull(purchaseOrders.deletedAt)))
          .limit(1)
        if (!po) throw badRequest('That purchase order does not exist.', 'purchaseOrderId')
        if (po.supplierId && po.supplierId !== merged.supplierId) {
          throw ruleViolated(`${po.code} is with a different supplier.`, 'purchaseOrderId')
        }
        if (!['receiving', 'received', 'closed'].includes(po.status)) {
          throw ruleViolated(
            `Nothing has been received against ${po.code} yet, so there is no receipt for this bill to match.`,
            'purchaseOrderId',
          )
        }
        value.purchaseOrderCode = po.code
      }

      /* The account the un-accrued net is expensed to: a live Expense-class
       * account in this chart. Inventory is capitalised through goods
       * receipts, never through a bill, so an asset or liability code here is
       * refused rather than posted to. */
      if (value.expenseAccountCode !== undefined) {
        const [account] = await ctx.tx
          .select({ type: chartOfAccounts.type })
          .from(chartOfAccounts)
          .where(
            and(
              eq(chartOfAccounts.code, value.expenseAccountCode as string),
              isNull(chartOfAccounts.deletedAt),
            ),
          )
          .limit(1)
        if (!account || account.type !== 'Expense') {
          throw badRequest(
            `Account ${String(value.expenseAccountCode)} is not an expense account in this chart.`,
            'expenseAccountCode',
          )
        }
      }

      /* The one derived figure, recomputed from the merged row every time: a
       * client never sends a gross. The zod refinements checked the patch;
       * these check the row the patch produces, and the CHECKs in 0038 are
       * the last word. */
      const net = Number(merged.netHalalas ?? 0)
      const vat = Number(merged.vatHalalas ?? 0)
      value.grossHalalas = net + vat
      if (String(merged.dueDate) < String(merged.billDate)) {
        throw badRequest('The due date cannot be before the bill date.', 'dueDate')
      }
      if (vat > 0 && !merged.supplierVatNumber) {
        throw badRequest(
          "A bill that carries VAT needs the supplier's VAT number — input tax is only claimable on a valid tax invoice.",
          'supplierVatNumber',
        )
      }
      if (net + vat <= 0) throw badRequest('A supplier bill must be for more than SAR 0.', 'netHalalas')
      return value
    },
  },
  /* ── end pack S ── */
  /* ── BLK-013 pack T: time & attendance ── */
  /* The manager correction of a time entry. Unreachable through the generic
   * router — `timeClockEntries` is not `writable`, and `create` is
   * `z.never()` — and called only by `POST /time-clock/entries/:id/correct`
   * (`routes/time-clock.ts`), so the lifecycle and the arithmetic live in one
   * place however many routes grow around them. The route has already
   * authorised (`timeclock:e`), loaded the row under RLS and refused a
   * correction of one's own entry. */
  timeClockEntries: {
    create: timeClockEntryCreate,
    update: timeClockCorrection,
    lifecycle: 'timeClockEntry',
    async toColumns(input, ctx, existing) {
      if (!existing) throw badRequest('A time entry is created only by clocking in.')
      const status = String(existing.status)
      /* R1: a voided punch is never revived. Asked of the table rather than
       * special-cased, so the refusal reads like every other final state. */
      if (status === 'voided') assertTransition('timeClockEntry', 'voided', 'closed', { via: 'edit' })

      const correction = input as {
        clockInAt?: string
        clockOutAt?: string
        breakMinutes?: number
        reason: string
      }
      /* The ENTRY's org, not the caller's: the entry was bucketed under its own
       * org's time zone and paid-break rule, and a platform-scoped corrector
       * belongs to a different org. */
      const policy = await loadTimeClockPolicy(ctx.tx, String(existing.orgId))
      /* The database's clock, not this process's: every other time on the row
       * came from it, so "in the future" is judged against the same clock. */
      const clock = (await ctx.tx.execute(
        sql`select (extract(epoch from now()) * 1000)::float8 as now_ms`,
      )) as unknown as Array<{ now_ms: number | string }>
      const nowMs = Number(clock[0]?.now_ms)

      const inMs = correction.clockInAt ? Date.parse(correction.clockInAt) : instantMs(existing.clockInAt)
      const outMs = correction.clockOutAt
        ? Date.parse(correction.clockOutAt)
        : existing.clockOutAt
          ? instantMs(existing.clockOutAt)
          : null

      if (inMs > nowMs) throw ruleViolated('A clock-in cannot be in the future.', 'clockInAt')
      if (outMs !== null && outMs > nowMs) throw ruleViolated('A clock-out cannot be in the future.', 'clockOutAt')
      if (outMs !== null && outMs <= inMs) throw ruleViolated('The clock-out must be after the clock-in.', 'clockOutAt')
      if (outMs !== null && outMs - inMs > MAX_CORRECTED_SHIFT_MINUTES * 60_000) {
        throw ruleViolated(
          `A corrected shift cannot be longer than ${MAX_CORRECTED_SHIFT_MINUTES / 60} hours; check the dates.`,
          'clockOutAt',
        )
      }

      /* No two counted shifts of one technician may overlap. A range with no
       * upper bound (`tstzrange(x, NULL)`) is an open shift. Read under the
       * caller's RLS: a manager's view is their branch, which is where the
       * technician's shifts are recorded. */
      const overlap = (await ctx.tx.execute(sql`
        select 1 from time_clock_entries
         where technician_id = ${String(existing.technicianId)}
           and id <> ${String(existing.id)}
           and status <> 'voided'
           and deleted_at is null
           and tstzrange(clock_in_at, coalesce(clock_out_at, 'infinity'::timestamptz))
               && tstzrange(${new Date(inMs).toISOString()}::timestamptz,
                            ${outMs === null ? null : new Date(outMs).toISOString()}::timestamptz)
         limit 1
      `)) as unknown as unknown[]
      if (overlap.length > 0) {
        throw ruleViolated('This would overlap another shift recorded for the same technician.', 'clockInAt')
      }

      const values: Record<string, unknown> = {}
      let nextStatus = status
      /* Giving a live shift its clock-out closes it: the one edit-shaped move
       * the lifecycle whitelists. */
      if (outMs !== null && (status === 'open' || status === 'on_break')) {
        assertTransition('timeClockEntry', status, 'closed', { via: 'edit' })
        nextStatus = 'closed'
        values.status = 'closed'
        values.breakStartedAt = null
      }

      let breakMinutes = correction.breakMinutes ?? Number(existing.breakMinutes ?? 0)
      /* A break still running when the manager closes the shift is folded in
       * up to the corrected clock-out, unless the correction states the break
       * outright. */
      if (
        correction.breakMinutes === undefined &&
        status === 'on_break' &&
        nextStatus === 'closed' &&
        existing.breakStartedAt &&
        outMs !== null
      ) {
        breakMinutes += Math.max(0, Math.floor((outMs - instantMs(existing.breakStartedAt)) / 60_000))
      }
      if (outMs !== null && breakMinutes > Math.floor((outMs - inMs) / 60_000)) {
        throw ruleViolated('The break cannot be longer than the shift.', 'breakMinutes')
      }

      const [day] = (await ctx.tx.execute(sql`
        select ((${new Date(inMs).toISOString()}::timestamptz) at time zone ${policy.timeZone})::date::text as d
      `)) as unknown as Array<{ d: string }>

      values.clockInAt = new Date(inMs)
      if (outMs !== null) values.clockOutAt = new Date(outMs)
      values.breakMinutes = breakMinutes
      values.workDate = day?.d
      values.workedMinutes =
        nextStatus === 'closed' && outMs !== null
          ? workedMinutes(inMs, outMs, breakMinutes, policy.paidBreaks)
          : null

      /* Who, when and why — the CHECK refuses a correction stamp without all
       * three. The first correction captures the punch as recorded; later ones
       * leave it alone, so the original survives any number of corrections. */
      const priorCorrections = Number(existing.correctionCount ?? 0)
      values.correctedAt = new Date(nowMs)
      values.correctedBy = ctx.principal.userId
      values.correctionReason = correction.reason
      values.correctionCount = priorCorrections + 1
      if (priorCorrections === 0) {
        values.originalClockInAt = existing.clockInAt
        values.originalClockOutAt = existing.clockOutAt ?? null
      }
      return values
    },
  },
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  /* staffSchedules, performanceCriteria, performanceReviews — see
   * `staff-writers.ts`. Spread here so the lifecycle guard below wraps them
   * like every other writer. */
  ...STAFF_WRITERS,
  /* ── end pack U ── */
  /* ── finance F1-01: chartOfAccounts, accountGroups — see `coa-writers.ts`. ── */
  ...COA_WRITERS,
  /* ── finance F1-03: accountJournals — see `journal-writers.ts`. ── */
  ...JOURNAL_WRITERS,
  /* ── finance F1-05: partners, paymentTerms — see `partner-writers.ts`. ── */
  ...PARTNER_WRITERS,
  /* ── finance F1-06: accountTaxes — see `tax-writers.ts`. ── */
  ...TAX_WRITERS,
  /* ── finance F1-07: paymentMethodLines — see `payment-writers.ts`. ── */
  ...PAYMENT_WRITERS,


  /* ── NS7 insurance providers ── A tenant-owned register, writable through
   *  the generic router — RBAC (`insurance:c/e/d`), tenant RLS, audit and
   *  optimistic concurrency all come from it. What is specific to this domain
   *  lives here: `capabilities` is an array on the wire and a JSON text column
   *  in the table, and `readiness: LIVE` is refused without recorded evidence
   *  (official URL + evidence date) so no row claims a live integration the
   *  org does not hold. `deliveryMode` stays free — MANUAL/HANDOFF/API is how
   *  the org meets the provider today, not a claim about proof. */
  insuranceProviders: {
    create: insuranceProviderCreate,
    update: insuranceProviderUpdate,
    async toColumns(input, _ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (Array.isArray(value.capabilities)) {
        value.capabilities = JSON.stringify(value.capabilities)
      }
      const merged = { ...(existing ?? {}), ...value }
      const readiness = String(merged.readiness ?? 'UNVERIFIED')
      if (readiness === 'LIVE') {
        if (!merged.officialUrl || !merged.evidenceDate) {
          throw badRequest(
            'A LIVE provider needs a recorded official URL and evidence date.',
            'readiness',
          )
        }
      }
      return value
    },
  },
}

async function assertTowProvider(tx: Tx, id: string): Promise<void> {
  const [row] = await tx
    .select({ id: towProviders.id })
    .from(towProviders)
    .where(and(eq(towProviders.id, id), isNull(towProviders.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Tow provider')
}

async function assertTowTruck(tx: Tx, id: string): Promise<{ providerId: string }> {
  const [row] = await tx
    .select({ providerId: towTrucks.providerId })
    .from(towTrucks)
    .where(and(eq(towTrucks.id, id), isNull(towTrucks.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Tow truck')
  return row

}

/** Throws the 422 `rule_violated` (`field: 'status'`, or `'to'` for jobs) for a
 *  move the lifecycle's table forbids. The routes that own a lifecycle's named
 *  actions call this just before their status write; their own "already
 *  approved/posted/…" 409s stay in front of it (see `rules/transitions.ts` for
 *  the 409/422 split). */
export function assertTransition(
  entity: LifecycleKey,
  from: string,
  to: string,
  options?: TransitionOptions,
): void {
  const failure = checkTransition(entity, from, to, options)
  if (failure) throw ruleViolated(failure.message, failure.field)
}

/** Wraps every writer that declares a lifecycle so an update's `status` is
 *  checked against the table — as an edit, so only the lifecycle's editable
 *  targets are reachable — before the writer's own `toColumns` runs. The
 *  check comes first because it is pure and names the real problem; a
 *  writer's own refusals (a posted run is frozen) still apply to edits that
 *  do not move the status. Creation (`existing === null`) is not a
 *  transition: the initial state is the create path's decision and is out of
 *  scope here. */
function guardLifecycles(writers: Record<string, Writer>): Readonly<Record<string, Writer>> {
  const guarded: Record<string, Writer> = {}
  for (const [key, writer] of Object.entries(writers)) {
    const lifecycle = writer.lifecycle
    if (!lifecycle) {
      guarded[key] = writer
      continue
    }
    guarded[key] = {
      ...writer,
      async toColumns(input, ctx, existing) {
        if (existing && typeof input.status === 'string') {
          assertTransition(lifecycle, String(existing.status), input.status, { via: 'edit' })
        }
        return writer.toColumns(input, ctx, existing)
      },
    }
  }
  return guarded
}

/** The writers the generic collection router uses (`collections.ts` reads
 *  `WRITERS[def.key]`), with the lifecycle guard applied. */
export const WRITERS: Readonly<Record<string, Writer>> = guardLifecycles(RAW_WRITERS)

/** Refuses activating a second chain for a subject kind with a message that
 *  says so.
 *
 *  `workflow_builder_active_subject_idx` already makes "one active definition
 *  per kind" true under concurrency, and it stays the backstop. But a raw
 *  23505 reaches the caller through `app.ts` as a 409 whose message is the
 *  generic "That value is already in use." — the field matcher only
 *  recognises `<table>_org_<column>_idx`, which this partial index is not — so
 *  an owner activating a second chain was told nothing about chains. This is
 *  the same pre-check-then-rely-on-the-constraint pattern the requisition
 *  routes use ("This requisition is already approved."). */
async function assertNoOtherActive(
  ctx: WriteContext,
  existing: Record<string, unknown>,
): Promise<void> {
  const appliesTo = existing.appliesTo as string | null
  if (!appliesTo) return
  const [other] = await ctx.tx
    .select({ title: workflowBuilderTable.title })
    .from(workflowBuilderTable)
    .where(
      and(
        isNull(workflowBuilderTable.deletedAt),
        eq(workflowBuilderTable.status, 'active'),
        eq(workflowBuilderTable.appliesTo, appliesTo),
        ne(workflowBuilderTable.id, String(existing.id)),
      ),
    )
    .limit(1)
  if (other) {
    throw conflict(
      `"${other.title}" is already the active workflow for ${appliesTo}s. Archive it first.`,
    )
  }
}

const RESOLVED_DECLINED_JOB_STATUSES = new Set(['approved_later', 'permanently_declined', 'expired'])

/** The next `SUP-0001` within the tenant. Counted, not a placeholder, so two
 *  suppliers never collide on the unique `(org_id, code)` index. */
async function nextSupplierCode(tx: Tx): Promise<string> {
  const [row] = await tx.select({ value: sql<number>`count(*)::int` }).from(suppliers)
  return `SUP-${String((row?.value ?? 0) + 1).padStart(4, '0')}`
}

/** The next parts-network code in the organization (`NWM-0001`, `NRQ-0001`,
 *  `NQT-0001`, `NOR-0001`), from the org-wide `document_sequences` counter so
 *  two rows never collide on their table's unique `(org_id, code)` index. NOR
 *  is shared with routes/parts-network.ts nextOrderCode: both number
 *  `parts_network_orders`, so both draw from the one series. */
const PARTS_NETWORK_CODE = {
  member: { prefix: 'NWM' },
  request: { prefix: 'NRQ' },
  quotation: { prefix: 'NQT' },
  order: { prefix: 'NOR' },
} as const

async function nextPartsNetworkCode(
  tx: Tx,
  kind: keyof typeof PARTS_NETWORK_CODE,
): Promise<string> {
  return nextDocumentCode(tx, PARTS_NETWORK_CODE[kind].prefix, { yearly: false })
}

/** A member of *this* tenant's network directory. RLS already hides another
 *  organization's rows, so a miss here and a foreign id are the same answer:
 *  404, never a write that references something unreadable. */
export async function loadNetworkMember(tx: Tx, id: string) {
  const [row] = await tx
    .select()
    .from(partsNetworkMembers)
    .where(and(eq(partsNetworkMembers.id, id), isNull(partsNetworkMembers.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Network member')
  return row
}

export async function loadNetworkRequest(tx: Tx, id: string) {
  const [row] = await tx
    .select()
    .from(partsNetworkRequests)
    .where(and(eq(partsNetworkRequests.id, id), isNull(partsNetworkRequests.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Network request')
  return row
}

/** A request's live lines, by `lineNo`. */
async function currentRequestLines(tx: Tx, requestId: string) {
  return (await requestLinesOf(tx, [requestId])).get(requestId) ?? []
}

/** A quotation body's priced lines, resolved against its request's lines
 *  (`parts-network-lines.ts` `resolveQuotationLines`). `quotation` is the
 *  stored row on an edit, or the columns being written on a create; either
 *  names the request. On an edit the current priced lines are what a
 *  single-price body is laid over. */
async function pricedLinesOf(
  tx: Tx,
  quotation: Record<string, unknown>,
  input: Record<string, unknown>,
  existing: Record<string, unknown> | null,
) {
  const request = await loadNetworkRequest(tx, String(quotation.requestId))
  const requestLines = await currentRequestLines(tx, request.id)
  const current = existing
    ? ((await quotationLinesOf(tx, [String(existing.id)])).get(String(existing.id)) ?? [])
    : null
  return { requestLines, lines: resolveQuotationLines(request.code, requestLines, input, current) }
}

/** The next `WRN-0001` within the tenant. Counted, not a placeholder, so two
 *  warranties never collide on the unique `(org_id, warranty_number)` index. */
async function nextWarrantyNumber(tx: Tx): Promise<string> {
  const [row] = await tx.select({ value: sql<number>`count(*)::int` }).from(equipmentWarranties)
  return `WRN-${String((row?.value ?? 0) + 1).padStart(4, '0')}`
}

/** The next `ZN-0001` within the tenant, for a zone created without a code of
 *  its own. A bay usually already carries a code painted on it (`A1`), which a
 *  caller supplies; this is the fallback, counted rather than guessed so two
 *  zones never collide on the unique `(org_id, code)` constraint
 *  `parts.zone_code` references. */
async function nextZoneCode(tx: Tx): Promise<string> {
  const [row] = await tx.select({ value: sql<number>`count(*)::int` }).from(warehouseZones)
  return `ZN-${String((row?.value ?? 0) + 1).padStart(4, '0')}`
}

/** The next `TRN-0001` within the tenant, for a course created without a
 *  catalogue code of its own (BLK-004). Counted rather than guessed, so two
 *  courses never collide on the unique `(org_id, code)` constraint that every
 *  `training_enrolments.course_code` references. */
async function nextCourseCode(tx: Tx): Promise<string> {
  const [row] = await tx.select({ value: sql<number>`count(*)::int` }).from(trainingCourses)
  return `TRN-${String((row?.value ?? 0) + 1).padStart(4, '0')}`
}

/** The next `EMP-0001` within the tenant. Counted, not a placeholder, so two
 *  employees never collide on the unique `(org_id, employee_number)` index. */
async function nextEmployeeNumber(tx: Tx): Promise<string> {
  const [row] = await tx.select({ value: sql<number>`count(*)::int` }).from(employees)
  return `EMP-${String((row?.value ?? 0) + 1).padStart(4, '0')}`
}

/** Loads a payroll run the caller may see and refuses a line write against one
 *  that is already posted (§5b). A run outside the tenant is invisible under RLS
 *  and 404s rather than leaking. */
async function loadRunForWrite(tx: Tx, runId: string): Promise<{ id: string; status: string }> {
  const [run] = await tx
    .select({ id: payrollRuns.id, status: payrollRuns.status })
    .from(payrollRuns)
    .where(and(eq(payrollRuns.id, runId), isNull(payrollRuns.deletedAt)))
    .limit(1)
  if (!run) throw notFound('Payroll run')
  if (run.status === 'posted') {
    throw conflict('A posted payroll run cannot have its lines changed.')
  }
  return run
}

async function loadEmployee(tx: Tx, employeeId: string): Promise<{ id: string; name: string }> {
  const [employee] = await tx
    .select({ id: employees.id, name: employees.name })
    .from(employees)
    .where(and(eq(employees.id, employeeId), isNull(employees.deletedAt)))
    .limit(1)
  if (!employee) throw badRequest('That employee does not exist.', 'employeeId')
  return employee
}

/* The job-card code used to be minted here as eight random hex characters
 * (`jobCode()`, e.g. `A3F8B2C1`) so one tenant's volume was not readable from
 * another's job numbers. The counter in `document_sequences` is per
 * organization, so JC-0001… discloses nothing across tenants either, and the
 * live audit (M6/B4) found the hash fragment unreadable next to INV-/EST-/PO-
 * numbers on the same documents. New cards are numbered in `toColumns` above
 * and in `POST /appointments/:id/job-card`; legacy hex codes stay valid. */

/* ── BLK-013 pack R: call center ── */

/** How far ahead of the server's clock a call's `startedAt` may be before it is
 *  refused: a phone's or laptop's clock a little fast is normal, a call logged
 *  as starting next week is a typo that would sort above every real one. */
const CALL_START_CLOCK_SKEW_MS = 5 * 60 * 1000

/** One linked record, as far as a call log cares: the customer it belongs to
 *  (for the consistency check) and the label the log carries for display. */
interface CallLink {
  customerId: string | null
  label: string
}

/** The three non-customer links, each an RLS-scoped lookup. Under FORCE'd RLS
 *  another organization's row is invisible to the select, so a foreign id and a
 *  missing one are the same miss — and the same 404, which is the point: a 403
 *  would confirm the row exists. `deletedAt is null` so a call cannot be filed
 *  against a record that has been removed. */
const CALL_LINKS: readonly {
  key: 'vehicleId' | 'appointmentId' | 'jobCardId'
  snapshot: 'vehicleLabel' | 'appointmentLabel' | 'jobCode'
  entity: string
  load(tx: Tx, id: string): Promise<CallLink | null>
}[] = [
  {
    key: 'vehicleId',
    snapshot: 'vehicleLabel',
    entity: 'Vehicle',
    async load(tx, id) {
      const [row] = await tx
        .select({ customerId: vehicles.customerId, makeModel: vehicles.makeModel, plate: vehicles.plate })
        .from(vehicles)
        .where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt)))
        .limit(1)
      return row ? { customerId: row.customerId ?? null, label: `${row.makeModel} · ${row.plate}` } : null
    },
  },
  {
    key: 'appointmentId',
    snapshot: 'appointmentLabel',
    entity: 'Appointment',
    async load(tx, id) {
      const [row] = await tx
        .select({
          customerId: appointments.customerId,
          scheduledDate: appointments.scheduledDate,
          timeLabel: appointments.timeLabel,
        })
        .from(appointments)
        .where(and(eq(appointments.id, id), isNull(appointments.deletedAt)))
        .limit(1)
      return row ? { customerId: row.customerId ?? null, label: `${row.scheduledDate} ${row.timeLabel}` } : null
    },
  },
  {
    key: 'jobCardId',
    snapshot: 'jobCode',
    entity: 'Job card',
    async load(tx, id) {
      const [row] = await tx
        .select({ customerId: jobCards.customerId, code: jobCards.code })
        .from(jobCards)
        .where(and(eq(jobCards.id, id), isNull(jobCards.deletedAt)))
        .limit(1)
      return row ? { customerId: row.customerId ?? null, label: row.code } : null
    },
  },
]

async function loadCallCustomer(tx: Tx, id: string): Promise<{ id: string; name: string } | null> {
  const [row] = await tx
    .select({ id: customers.id, name: customers.name })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1)
  return row ?? null
}

const asDate = (value: unknown): Date | null =>
  value == null ? null : value instanceof Date ? value : new Date(String(value))

/** The call-log writer, in order:
 *
 *   1. creation: the code, the agent (the principal — never input), and a
 *      `startedAt` no further ahead than clock skew allows;
 *   2. links: each one present in the body is looked up under RLS (404 on a
 *      miss) and its snapshot read from the row; `null` unlinks and clears it;
 *   3. customer consistency: a vehicle, appointment or job card that belongs to
 *      a different customer than the call is refused on its own field; with no
 *      customer on the call, one the linked rows agree on is adopted;
 *   4. timing: `endedAt` may not precede `startedAt`, and the duration is
 *      recomputed from the pair whenever either moves;
 *   5. a follow-up must have a due date (the DB CHECK is the backstop);
 *   6. `resolvedAt`/`resolvedBy` follow the status — stamped on the move into
 *      `resolved`, never by a repeat of it.
 *
 *  The status move itself was already checked against
 *  `CALL_LOG_STATUS_TRANSITIONS` by `guardLifecycles` before this runs. */
async function callLogWrite(
  input: Record<string, unknown>,
  ctx: WriteContext,
  existing: Record<string, unknown> | null,
): Promise<Record<string, unknown>> {
  const value = { ...input } as Record<string, unknown>

  if (!existing) {
    value.code = await nextDocumentCode(ctx.tx, 'CALL', { yearly: true })
    value.agentId = ctx.principal.userId
    /* Real access tokens carry the user's name (auth/tokens.ts); a token
     * without one records an empty name rather than a stand-in. */
    value.agentName = ctx.principal.name ?? ''
  }
  if (value.startedAt != null) value.startedAt = asDate(value.startedAt)
  if ('endedAt' in value) value.endedAt = asDate(value.endedAt)

  if (!existing) {
    const started = value.startedAt as Date
    if (started.getTime() > Date.now() + CALL_START_CLOCK_SKEW_MS) {
      throw ruleViolated('A call cannot start in the future.', 'startedAt')
    }
  }

  /* 2 + 3 — links, only when the body touches one. An edit to the notes does
   * not re-validate links it did not change. */
  const touchesLinks = 'customerId' in value || CALL_LINKS.some((link) => link.key in value)
  if (touchesLinks) {
    if ('customerId' in value) {
      if (value.customerId == null) {
        value.customerId = null
        value.customerName = null
      } else {
        const customer = await loadCallCustomer(ctx.tx, value.customerId as string)
        if (!customer) throw notFound('Customer')
        value.customerName = customer.name
      }
    }

    /* Every link the saved record will carry, whether this body set it or it
     * was already there — a new customer has to agree with an old vehicle too.
     * A link carried over from before whose row has since been deleted is not
     * this edit's fault, so it is skipped rather than refused. */
    const owners: { key: string; entity: string; customerId: string }[] = []
    for (const link of CALL_LINKS) {
      const inBody = link.key in value
      const id = inBody ? value[link.key] : existing?.[link.key]
      if (inBody && id == null) {
        value[link.key] = null
        value[link.snapshot] = null
        continue
      }
      if (id == null) continue
      const row = await link.load(ctx.tx, id as string)
      if (!row) {
        if (inBody) throw notFound(link.entity)
        continue
      }
      if (inBody) value[link.snapshot] = row.label
      if (row.customerId) owners.push({ key: link.key, entity: link.entity, customerId: row.customerId })
    }

    const customerId = ('customerId' in value ? value.customerId : existing?.customerId) as string | null | undefined
    if (customerId) {
      const stranger = owners.find((owner) => owner.customerId !== customerId)
      if (stranger) {
        throw ruleViolated(
          `That ${stranger.entity.toLowerCase()} belongs to a different customer than the call.`,
          stranger.key,
        )
      }
    } else if (owners.length) {
      const distinct = new Set(owners.map((owner) => owner.customerId))
      if (distinct.size > 1) {
        throw ruleViolated('The linked records belong to different customers.', owners[owners.length - 1]!.key)
      }
      /* The linked records agree on a customer the call does not name yet —
       * adopt it, read under RLS like any other link. */
      const customer = await loadCallCustomer(ctx.tx, owners[0]!.customerId)
      if (customer) {
        value.customerId = customer.id
        value.customerName = customer.name
      }
    }
  }

  /* 4 — timing. */
  if ('startedAt' in value || 'endedAt' in value) {
    const started = asDate(value.startedAt ?? existing?.startedAt)
    const ended = asDate('endedAt' in value ? value.endedAt : existing?.endedAt)
    if (started && ended && ended.getTime() < started.getTime()) {
      throw ruleViolated('A call cannot end before it started.', 'endedAt')
    }
    value.durationSeconds = started && ended ? Math.floor((ended.getTime() - started.getTime()) / 1000) : null
  }

  /* 5 — a follow-up needs a date. */
  const status = (value.status ?? existing?.status) as string | undefined
  const followUpDue = 'followUpDue' in value ? value.followUpDue : existing?.followUpDue
  if (status === 'follow_up_required' && followUpDue == null) {
    throw ruleViolated('A call that needs a follow-up needs a follow-up date.', 'followUpDue')
  }

  /* 6 — resolution stamps, on a real move only. */
  if ('status' in value && value.status !== existing?.status) {
    const resolved = value.status === 'resolved'
    value.resolvedAt = resolved ? new Date() : null
    value.resolvedBy = resolved ? ctx.principal.userId : null
  }
  return value
}

/** The task `type` that marks a row as derived from a call log. */
const CALL_FOLLOW_UP_TASK_TYPE = 'call_follow_up'

/** The refusals the CRM task writer gives for the two columns that link a
 *  derived task to its call (see the `crmTasks` writer). */
const CALL_TASK_OWNED = {
  en: 'This task follows a call log. Change its title from the call.',
  ar: 'هذه المهمة تتبع سجل مكالمة. غيّر عنوانها من المكالمة.',
}
const CALL_TASK_RESERVED = {
  en: 'Call follow-up tasks are created by logging a call.',
  ar: 'مهام متابعة المكالمات تُنشأ بتسجيل مكالمة.',
}

/** The derived CRM task's title. The call's code is its tail, which is how the
 *  task is found again — `crm_tasks` carries no link columns, and widening it
 *  is a migration this fix does not make. The code is unique per org. */
function callFollowUpTitle(code: string, who: string): string {
  return `Follow up ${who} · ${code}`.slice(0, 300)
}

/** Keeps the CRM task board in step with a call's follow-up (audit: a call
 *  saved as `follow_up_required` created no task, so it never reached the CRM
 *  "today's follow-ups"). Runs as the call-log writer's `afterWrite`, in the
 *  same transaction as the call-log row, so neither can exist without the
 *  other's state.
 *
 *  Idempotent by lookup, not by insert: the one open derived task for this
 *  call (found by its `type` and the CALL code in the title) is updated in
 *  place, so a re-save of the call log — new notes, a reschedule — never
 *  spawns a second task. Resolving the call marks the task done; a task the
 *  CRM side already ticked done stays done unless the follow-up is re-dated,
 *  which reopens it with the new date. */
async function syncCallFollowUpTask(
  ctx: WriteContext,
  row: Record<string, unknown>,
): Promise<void> {
  const code = String(row.code ?? '')
  if (!code) return
  const status = String(row.status ?? '')
  const [task] = await ctx.tx
    .select({ id: crmTasks.id, title: crmTasks.title, dueDate: crmTasks.dueDate, status: crmTasks.status })
    .from(crmTasks)
    .where(
      and(
        eq(crmTasks.type, CALL_FOLLOW_UP_TASK_TYPE),
        sql`${crmTasks.title} like ${`% · ${code}`}`,
        isNull(crmTasks.deletedAt),
      ),
    )
    .limit(1)

  if (status === 'follow_up_required') {
    /* The writer already refused a follow-up with no date (step 5). */
    const due = row.followUpDue == null ? null : String(row.followUpDue)
    const who = (typeof row.customerName === 'string' && row.customerName) || String(row.phone ?? '')
    const title = callFollowUpTitle(code, who)
    if (task) {
      /* Only a re-dated follow-up reopens a task the CRM side ticked done: a
       * re-save that changes nothing the task carries (new call notes, say)
       * must leave their tick exactly as they left it. */
      const redated = task.dueDate !== due
      if (redated || task.title !== title) {
        await ctx.tx
          .update(crmTasks)
          .set({
            dueDate: due,
            title,
            ...(task.status === 'done' && redated ? { status: 'todo' as const } : {}),
            updatedBy: ctx.principal.userId,
          })
          .where(eq(crmTasks.id, task.id))
      }
      return
    }
    await ctx.tx.insert(crmTasks).values({
      id: ulid(),
      orgId: ctx.principal.orgId,
      branchId: ctx.principal.branchId,
      title,
      assignedTo: (typeof row.agentName === 'string' && row.agentName) || null,
      dueDate: due,
      priority: 'medium',
      status: 'todo',
      type: CALL_FOLLOW_UP_TASK_TYPE,
      createdBy: ctx.principal.userId,
      updatedBy: ctx.principal.userId,
    } as never)
    return
  }

  /* The call no longer owes a follow-up: a derived task still open is done. */
  if (status === 'resolved' && task && task.status !== 'done') {
    await ctx.tx
      .update(crmTasks)
      .set({ status: 'done', updatedBy: ctx.principal.userId })
      .where(eq(crmTasks.id, task.id))
  }
}

/** Closes every still-open task derived from a call when the call log itself
 *  is deleted — the call-log writer's `beforeDelete`, so it runs inside the
 *  DELETE route's transaction and a refused delete rolls the close back too.
 *
 *  The linkage is the one `syncCallFollowUpTask` writes: the task's `type`
 *  and the CALL code as the title's tail, scoped to the call's own org (RLS
 *  confines a tenant already; the predicate keeps a platform-scope principal,
 *  which `p_tenant` admits to every org, from matching a neighbour's task
 *  whose code happens to collide). `crmTaskStatus` offers no `cancelled` —
 *  it is `todo | in_progress | done` — so the honest terminal status is
 *  `done`, the same one resolving the call uses for "no longer owed". A task
 *  the CRM side already ticked done records a follow-up that was made and
 *  stays exactly as the user left it: the `ne` predicate means no write at
 *  all, not a rewrite to the same value. */
async function closeCallFollowUpTasks(
  ctx: WriteContext,
  existing: Record<string, unknown>,
): Promise<void> {
  const code = String(existing.code ?? '')
  if (!code) return
  await ctx.tx
    .update(crmTasks)
    .set({ status: 'done', updatedBy: ctx.principal.userId })
    .where(
      and(
        eq(crmTasks.orgId, String(existing.orgId)),
        eq(crmTasks.type, CALL_FOLLOW_UP_TASK_TYPE),
        sql`${crmTasks.title} like ${`% · ${code}`}`,
        ne(crmTasks.status, 'done'),
        isNull(crmTasks.deletedAt),
      ),
    )
}

/* ── end pack R ── */
/* ── BLK-013 pack T: time & attendance ── */
/** Epoch milliseconds of a `timestamptz` read back through drizzle (a `Date`)
 *  or handed in as an ISO string. */
function instantMs(value: unknown): number {
  return value instanceof Date ? value.getTime() : Date.parse(String(value))
}

/** An org's attendance policy, or the defaults when it has configured none
 *  (`configured: false`). Read under the caller's RLS: `time_clock_policies`
 *  is org-level (`branch_id IS NULL`), so every staff scope in the org sees the
 *  one row.
 *
 *  `orgId` is REQUIRED and named in the WHERE, not left to RLS. For a tenant
 *  scope RLS alone would return the one row, but `p_tenant` admits every org to
 *  `app_scope() = 'platform'`, so an unfiltered `limit(1)` handed a superadmin
 *  whichever tenant's policy the planner read first — and `PUT /time-clock/
 *  policy` then rewrote that foreign row by id. The predicate is the same one
 *  `routes/organization.ts` puts on its singleton; RLS stays the boundary
 *  underneath it. Callers pass `principal.orgId` for "my org", or the row's own
 *  `org_id` when judging an existing entry (the correction writer). */
export async function loadTimeClockPolicy(
  tx: Tx,
  orgId: string,
): Promise<TimeClockPolicyValues & { configured: boolean; id: string | null; version: number | null }> {
  const [row] = await tx
    .select()
    .from(timeClockPolicies)
    .where(and(eq(timeClockPolicies.orgId, orgId), isNull(timeClockPolicies.deletedAt)))
    .limit(1)
  if (!row) return { ...TIME_CLOCK_POLICY_DEFAULTS, configured: false, id: null, version: null }
  return {
    timeZone: row.timeZone,
    weekStartsOn: Number(row.weekStartsOn),
    shiftStartMinute: row.shiftStartMinute == null ? null : Number(row.shiftStartMinute),
    lateGraceMinutes: Number(row.lateGraceMinutes),
    standardDayMinutes: row.standardDayMinutes == null ? null : Number(row.standardDayMinutes),
    paidBreaks: row.paidBreaks,
    maxShiftMinutes: Number(row.maxShiftMinutes),
    configured: true,
    id: row.id,
    version: row.version,
  }
}
/* ── end pack T ── */
