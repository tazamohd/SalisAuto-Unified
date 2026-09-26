/** Writers for the vehicle & mobility registers (BLK-013 wave 2, pack AD) —
 *  loaners and their loans, tow operators and tow requests, vehicle storage,
 *  tires and their tread readings.
 *
 *  The generic router supplies RBAC, tenant RLS, audit and optimistic
 *  concurrency; what is specific to these registers is here, in the discipline
 *  `compliance-writers.ts` set:
 *
 *  1. **Every status move is checked against the register's transition table**
 *     (`packages/contract/src/entities/mobility.ts`) — 422 `rule_violated` for
 *     a move not listed.
 *  2. **A record starts at the start.** No create schema accepts `status`.
 *  3. **Transition timestamps and names are derived** from the move and the
 *     principal: a loan's `outAt`/`returnedAt`/`cancelledAt` and who recorded
 *     each hand-over, a tow's `dispatchedAt`/`enRouteAt`/`deliveredAt`/
 *     `cancelledAt`, a storage record's `releasedOn`, a tire's `removedOn`.
 *  4. **What a person reads off the car is required by the move that needs
 *     it** — a loan cannot go out without its odometer and fuel reading, or
 *     come back without them — and is accepted *only* with that move, so a
 *     hand-over reading cannot be rewritten afterwards.
 *  5. **Names are read, not posted** — a customer's, a vehicle's, a branch's,
 *     an operator's — each from its own row, resolved inside the request's
 *     RLS-scoped transaction, so an id from another tenant is `not_found`.
 *
 *  The partial unique indexes in `drizzle/0035` (one active loan per loaner,
 *  one open storage record per vehicle and per slot, one fitted tire per
 *  position) are the rule; the pre-checks below only turn the common case into
 *  a clear 409 message before the index would.
 */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import {
  ACTIVE_LOAN_STATUSES,
  LOANER_LOAN_TRANSITIONS,
  LOANER_VEHICLE_TRANSITIONS,
  STORAGE_TRANSITIONS,
  TIRE_TRANSITIONS,
  TOW_REQUEST_TRANSITIONS,
  loanerLoanCreate,
  loanerLoanUpdate,
  loanerVehicleCreate,
  loanerVehicleUpdate,
  tireRecordCreate,
  tireRecordUpdate,
  tireTreadReadingCreate,
  tireTreadReadingUpdate,
  towProviderCreate,
  towProviderUpdate,
  towRequestCreate,
  towRequestUpdate,
  transitionAllowed,
  vehicleStorageCreate,
  vehicleStorageUpdate,
  type TransitionTable,
} from '@salis/contract'
import { todayIso } from './compliance-derive'
import { randomCode } from './compliance-writers'
import {
  branches,
  customers,
  jobCards,
  loanerLoans,
  loanerVehicles,
  tireRecords,
  towProviders,
  vehicleStorageRecords,
  vehicles,
} from './db/schema'
import { conflict, notFound, ruleViolated } from './http/errors'
import type { Tx } from './db/tenant'
import type { Writer } from './writers'

function checkTransition<S extends string>(table: TransitionTable<S>, from: S, to: S, what: string): void {
  if (!(to in table)) throw ruleViolated(`"${to}" is not a ${what} status.`, 'status')
  if (!transitionAllowed(table, from, to)) {
    throw ruleViolated(`A ${what} that is ${from} cannot move to ${to}.`, 'status')
  }
}

/** The status a patch moves to, or `null` when it does not move one. */
function movingTo(input: Record<string, unknown>, existing: Record<string, unknown> | null): string | null {
  if (!existing || !('status' in input) || input.status === undefined) return null
  return input.status === existing.status ? null : String(input.status)
}

function hasText(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

function dateOf(value: unknown): string | null {
  if (value == null || value === '') return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

function notInFuture(value: unknown, field: string, what: string): void {
  const day = dateOf(value)
  if (day && day > todayIso()) throw ruleViolated(`${what} cannot be in the future.`, field)
}

/** Only these keys may change once a record has reached a final state. */
function onlyNotesWhenFinished(
  value: Record<string, unknown>,
  existing: Record<string, unknown> | null,
  finished: readonly string[],
  allowed: readonly string[],
  what: string,
): void {
  if (!existing || !finished.includes(String(existing.status))) return
  for (const [key, v] of Object.entries(value)) {
    if (v === undefined || allowed.includes(key)) continue
    if (key === 'status' && v === existing.status) continue
    throw ruleViolated(`A ${what} that is ${String(existing.status)} can no longer be changed.`, key)
  }
}

async function loadCustomer(tx: Tx, id: string) {
  const [row] = await tx
    .select({ id: customers.id, name: customers.name, phone: customers.phone })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Customer')
  return row
}

async function loadVehicle(tx: Tx, id: string) {
  const [row] = await tx
    .select({
      id: vehicles.id,
      plate: vehicles.plate,
      makeModel: vehicles.makeModel,
      ownerName: vehicles.ownerName,
      customerId: vehicles.customerId,
    })
    .from(vehicles)
    .where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Vehicle')
  return row
}

async function loadJobCardByCode(tx: Tx, code: string) {
  const [row] = await tx
    .select({ id: jobCards.id, code: jobCards.code })
    .from(jobCards)
    .where(and(eq(jobCards.code, code), isNull(jobCards.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Job card')
  return row
}

async function loadProvider(tx: Tx, id: string) {
  const [row] = await tx
    .select({ id: towProviders.id, name: towProviders.name, active: towProviders.active })
    .from(towProviders)
    .where(and(eq(towProviders.id, id), isNull(towProviders.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Tow operator')
  if (!row.active) throw ruleViolated('That tow operator is inactive.', 'providerId')
  return row
}

/** Resolves `jobCardCode` in place: a code to one of this tenant's job cards,
 *  or null/empty to no link. */
async function resolveJobCard(tx: Tx, value: Record<string, unknown>): Promise<void> {
  if (!('jobCardCode' in value) || value.jobCardCode === undefined) return
  const code = value.jobCardCode
  if (code == null || code === '') {
    value.jobCardCode = null
    value.jobCardId = null
    return
  }
  const job = await loadJobCardByCode(tx, String(code))
  value.jobCardId = job.id
  value.jobCardCode = job.code
}

const LOAN_OUT_FIELDS = ['outOdometerKm', 'outFuelEighths'] as const
const LOAN_RETURN_FIELDS = ['returnOdometerKm', 'returnFuelEighths'] as const

export const MOBILITY_WRITERS: Readonly<Record<string, Writer>> = {
  /* Loaners. `available` is derived from the loans; what is stored is whether
   * the car is in service at all. It cannot be taken out of service or retired
   * while a loan holds it — the customer has the keys. */
  loanerVehicles: {
    create: loanerVehicleCreate,
    update: loanerVehicleUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if ('plate' in value && typeof value.plate === 'string') value.plate = value.plate.trim().toUpperCase()
      if (!existing) {
        value.code = randomCode('LNR')
        value.status = 'active'
        return value
      }
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(LOANER_VEHICLE_TRANSITIONS, existing.status as never, to as never, 'loaner')
        const [held] = await ctx.tx
          .select({ id: loanerLoans.id })
          .from(loanerLoans)
          .where(
            and(
              eq(loanerLoans.loanerVehicleId, String(existing.id)),
              inArray(loanerLoans.status, [...ACTIVE_LOAN_STATUSES]),
              isNull(loanerLoans.deletedAt),
            ),
          )
          .limit(1)
        if (held) throw ruleViolated('This loaner is reserved or out on a loan; close the loan first.', 'status')
      }
      return value
    },
  },

  /* Loans: reserved → out → returned, or cancelled before it leaves. */
  loanerLoans: {
    create: loanerLoanCreate,
    update: loanerLoanUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      await resolveJobCard(ctx.tx, value)

      if (!existing) {
        const [loaner] = await ctx.tx
          .select({ id: loanerVehicles.id, plate: loanerVehicles.plate, status: loanerVehicles.status })
          .from(loanerVehicles)
          .where(and(eq(loanerVehicles.id, String(value.loanerVehicleId)), isNull(loanerVehicles.deletedAt)))
          .limit(1)
        if (!loaner) throw notFound('Loaner')
        if (loaner.status !== 'active') {
          throw ruleViolated('That loaner is not in service.', 'loanerVehicleId')
        }
        const [held] = await ctx.tx
          .select({ id: loanerLoans.id })
          .from(loanerLoans)
          .where(
            and(
              eq(loanerLoans.loanerVehicleId, loaner.id),
              inArray(loanerLoans.status, [...ACTIVE_LOAN_STATUSES]),
              isNull(loanerLoans.deletedAt),
            ),
          )
          .limit(1)
        if (held) throw conflict('That loaner is already reserved or out on another loan.')
        const customer = await loadCustomer(ctx.tx, String(value.customerId))
        const dueBack = dateOf(value.dueBackOn)
        if (dueBack && dueBack < todayIso()) {
          throw ruleViolated('A new loan cannot be due back in the past.', 'dueBackOn')
        }
        value.loanerPlate = loaner.plate
        value.customerName = customer.name
        value.code = randomCode('LNL')
        value.status = 'reserved'
        return value
      }

      onlyNotesWhenFinished(value, existing, ['returned', 'cancelled'], ['notes'], 'loan')
      const to = movingTo(value, existing)
      const sends = (keys: readonly string[]) => keys.some((k) => value[k] !== undefined)

      if (sends(LOAN_OUT_FIELDS) && to !== 'out') {
        throw ruleViolated('Hand-over readings are recorded with the move to out.', 'outOdometerKm')
      }
      if (sends(LOAN_RETURN_FIELDS) && to !== 'returned') {
        throw ruleViolated('Return readings are recorded with the move to returned.', 'returnOdometerKm')
      }
      if (!to) return value

      checkTransition(LOANER_LOAN_TRANSITIONS, existing.status as never, to as never, 'loan')
      if (to === 'out') {
        if (value.outOdometerKm === undefined || value.outFuelEighths === undefined) {
          throw ruleViolated('Record the odometer and the fuel level at hand-over.', 'outOdometerKm')
        }
        const [loaner] = await ctx.tx
          .select({ status: loanerVehicles.status })
          .from(loanerVehicles)
          .where(eq(loanerVehicles.id, String(existing.loanerVehicleId)))
          .limit(1)
        if (loaner && loaner.status !== 'active') {
          throw ruleViolated('That loaner is not in service.', 'status')
        }
        value.outAt = new Date()
        value.outRecordedBy = ctx.principal.userId
        value.outRecordedByName = ctx.principal.name ?? null
      } else if (to === 'returned') {
        if (value.returnOdometerKm === undefined || value.returnFuelEighths === undefined) {
          throw ruleViolated('Record the odometer and the fuel level on return.', 'returnOdometerKm')
        }
        const outKm = existing.outOdometerKm == null ? null : Number(existing.outOdometerKm)
        if (outKm !== null && Number(value.returnOdometerKm) < outKm) {
          throw ruleViolated(`The odometer cannot read less than at hand-over (${outKm} km).`, 'returnOdometerKm')
        }
        value.returnedAt = new Date()
        value.returnRecordedBy = ctx.principal.userId
        value.returnRecordedByName = ctx.principal.name ?? null
      } else if (to === 'cancelled') {
        value.cancelledAt = new Date()
      }
      return value
    },
  },

  /* The operator directory: a name, a phone, an area. */
  towProviders: {
    create: towProviderCreate,
    update: towProviderUpdate,
    async toColumns(input) {
      const value = { ...input } as Record<string, unknown>
      if (typeof value.name === 'string') value.name = value.name.trim()
      return value
    },
  },

  /* Tow requests: requested → dispatched → en_route → delivered, cancellable
   * before delivery. Dispatch needs an operator on record. */
  towRequests: {
    create: towRequestCreate,
    update: towRequestUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>

      if ('providerId' in value && value.providerId !== undefined) {
        if (value.providerId === null) {
          value.providerName = null
        } else {
          const provider = await loadProvider(ctx.tx, String(value.providerId))
          value.providerName = provider.name
        }
      }

      if (!existing) {
        if (value.customerId) {
          const customer = await loadCustomer(ctx.tx, String(value.customerId))
          value.customerName = customer.name
          if (!hasText(value.contactPhone)) value.contactPhone = customer.phone
        } else {
          if (!hasText(value.contactName)) throw ruleViolated('Name the caller, or choose the customer.', 'contactName')
          value.customerName = String(value.contactName).trim()
          value.customerId = null
        }
        delete value.contactName

        if (value.vehicleId) {
          const vehicle = await loadVehicle(ctx.tx, String(value.vehicleId))
          value.vehicleLabel = vehicle.makeModel
          value.plate = vehicle.plate
        } else {
          if (!hasText(value.vehicleLabel)) throw ruleViolated('Describe the vehicle, or choose it.', 'vehicleLabel')
          value.vehicleLabel = String(value.vehicleLabel).trim()
          value.vehicleId = null
        }

        const [branch] = await ctx.tx
          .select({ id: branches.id, name: branches.name })
          .from(branches)
          .where(and(eq(branches.id, String(value.destinationBranchId)), isNull(branches.deletedAt)))
          .limit(1)
        if (!branch) throw notFound('Branch')
        value.destinationBranchName = branch.name

        value.code = randomCode('TOW')
        value.status = 'requested'
        return value
      }

      onlyNotesWhenFinished(value, existing, ['delivered', 'cancelled'], ['notes'], 'tow request')
      const to = movingTo(value, existing)
      if (value.providerId === null && existing.status !== 'requested') {
        throw ruleViolated('A dispatched tow keeps its operator; cancel it instead.', 'providerId')
      }
      if (!to) return value

      checkTransition(TOW_REQUEST_TRANSITIONS, existing.status as never, to as never, 'tow request')
      const providerName = 'providerName' in value ? value.providerName : existing.providerName
      if (to === 'dispatched' && !hasText(providerName)) {
        throw ruleViolated('Choose the tow operator before dispatching.', 'providerId')
      }
      const now = new Date()
      if (to === 'dispatched') value.dispatchedAt = now
      if (to === 'en_route') value.enRouteAt = now
      if (to === 'delivered') value.deliveredAt = now
      if (to === 'cancelled') value.cancelledAt = now
      return value
    },
  },

  /* Storage: stored → released. The day it went in is recorded (not in the
   * future); the day it came out is the release's own date. */
  vehicleStorage: {
    create: vehicleStorageCreate,
    update: vehicleStorageUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        const vehicle = await loadVehicle(ctx.tx, String(value.vehicleId))
        const storedOn = dateOf(value.storedOn) ?? todayIso()
        notInFuture(storedOn, 'storedOn', 'A storage date')
        const [open] = await ctx.tx
          .select({ id: vehicleStorageRecords.id })
          .from(vehicleStorageRecords)
          .where(
            and(
              eq(vehicleStorageRecords.vehicleId, vehicle.id),
              eq(vehicleStorageRecords.status, 'stored'),
              isNull(vehicleStorageRecords.deletedAt),
            ),
          )
          .limit(1)
        if (open) throw conflict('That vehicle is already in storage.')
        value.storedOn = storedOn
        value.plate = vehicle.plate
        value.vehicleLabel = vehicle.makeModel
        value.ownerName = vehicle.ownerName ?? null
        value.code = randomCode('STG')
        value.status = 'stored'
        return value
      }
      onlyNotesWhenFinished(value, existing, ['released'], ['notes'], 'storage record')
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(STORAGE_TRANSITIONS, existing.status as never, to as never, 'storage record')
        value.releasedOn = todayIso()
        value.releasedAt = new Date()
      }
      return value
    },
  },

  /* Tires: fitted ⇄ stored, and removed for good. `removedOn` is the
   * removal's own date. */
  tireRecords: {
    create: tireRecordCreate,
    update: tireRecordUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (value.fittedOn !== undefined) notInFuture(value.fittedOn, 'fittedOn', 'A fitting date')
      if (!existing) {
        const vehicle = await loadVehicle(ctx.tx, String(value.vehicleId))
        value.plate = vehicle.plate
        value.status = 'fitted'
        return value
      }
      onlyNotesWhenFinished(value, existing, ['removed'], ['notes', 'removalReason'], 'tire')
      const to = movingTo(value, existing)
      if (to) {
        checkTransition(TIRE_TRANSITIONS, existing.status as never, to as never, 'tire')
        value.removedOn = to === 'removed' ? todayIso() : null
      }
      return value
    },
  },

  /* Tread readings. The tire must be one of this tenant's and not removed;
   * the day cannot be in the future; who measured is the principal. */
  tireTreadReadings: {
    create: tireTreadReadingCreate,
    update: tireTreadReadingUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (value.measuredOn !== undefined) notInFuture(value.measuredOn, 'measuredOn', 'A measurement date')
      if (!existing) {
        const [tire] = await ctx.tx
          .select({ id: tireRecords.id, status: tireRecords.status })
          .from(tireRecords)
          .where(and(eq(tireRecords.id, String(value.tireId)), isNull(tireRecords.deletedAt)))
          .limit(1)
        if (!tire) throw notFound('Tire')
        if (tire.status === 'removed') throw ruleViolated('That tire has been removed.', 'tireId')
        value.measuredByName = ctx.principal.name ?? null
      }
      return value
    },
  },
}
