/** The vehicle register as the job card sees it (`drizzle/0185`).
 *
 *  A job card names its car twice: `vehicle_label`, the words on the board, and
 *  `vehicle_id`, the link to the register that the odometer history, the
 *  service history, the payer rules and every per-vehicle report key off. The
 *  form used to let a card open with the label alone ("not in the vehicle
 *  register"), so the link was missing exactly where the history was being
 *  written. These are the rules that fill it, in the writer's transaction and
 *  under the caller's RLS, so a vehicle of another tenant reads as absent:
 *
 *  - **By id.** A `vehicleId` must be a live vehicle the caller can see;
 *    anything else is a 404, as for every row RLS hides — the composite FK
 *    would refuse another tenant's id, but not a soft-deleted car.
 *  - **By plate.** A `vehiclePlate` is matched on the plate key (`RUH 4821` is
 *    `ruh-4821`), computed by the same database function the unique index uses,
 *    so the lookup and the uniqueness cannot disagree. A row 0185 flagged as a
 *    duplicate is never chosen: the record of reference is.
 *  - **Registered when new.** A plate the register does not hold is added to it
 *    — when the caller may add vehicles (`vehicles:c`). A caller who may not
 *    gets the card opened without the link rather than refused at the counter;
 *    the label still says which car it is. So does a caller whose plate is
 *    already registered where they cannot see it (another branch, for a
 *    branch-scoped role): the plate index is organization-wide, so the insert
 *    skips on the conflict instead of failing the card, and nothing about the
 *    hidden car is read or changed. A concurrent request that registers the
 *    same plate first is a different case: the insert skips, the plate is
 *    read back under the caller's RLS, and the visible winner is linked.
 *  - **The owner, when the car has none.** A card opened for a named customer
 *    on a registered car with no owner of record makes that customer the owner
 *    — when the caller may edit vehicles (`vehicles:e`). Owning a car is what
 *    shows it, with its VIN and odometer, to that customer in the portal, so it
 *    is a vehicle edit, not a job-card edit: a technician (`jobcards:e`,
 *    `vehicles:v`) editing a card still links the card to the car, but the car
 *    stays ownerless for the counter to assign. A car that already has an owner
 *    keeps it: the customer on a card may be a driver or a fleet paying for
 *    somebody else's car, which `vehicle_parties` records, not this column.
 *  - **Never from a booking.** A booking's plate is whatever the person who
 *    booked typed, and a customer books for themselves in the portal. So a
 *    card opened from a booking links to the car its plate names but never
 *    makes the booking's customer that car's owner: otherwise anyone could book
 *    with an ownerless car's plate and, once the counter opened the card, see
 *    that car's VIN and history in their portal. The counter sets the owner.
 *    A car the booking's plate adds to the register starts without one for the
 *    same reason, and the vehicles list shows it as «No owner».
 */
import { ulid } from 'ulid'
import { and, desc, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm'
import {
  normalizeSaudiPlate,
  PLATE_FORMAT_REFUSAL,
  PLATE_FORMAT_REFUSAL_AR,
  JOB_VEHICLE_REQUIRED,
  JOB_VEHICLE_REQUIRED_AR,
  jobNamesVehicle,
  saudiPlateKeys,
  VEHICLE_OWNER_REQUIRED,
  VEHICLE_OWNER_REQUIRED_AR,
} from '@salis/contract/rules'
import { plateKey } from '@salis/contract'
import { customers, vehicles } from './db/schema'
import type { Principal, Tx } from './db/tenant'
import { ApiError, badRequest, notFound } from './http/errors'
import { hasPermission } from './security/permissions'
import { writeAudit } from './audit/audit'

export interface RegisteredVehicle {
  id: string
  plate: string
  customerId: string | null
  ownerName: string | null
}

const columns = {
  id: vehicles.id,
  plate: vehicles.plate,
  customerId: vehicles.customerId,
  ownerName: vehicles.ownerName,
}

/** The live vehicle with this id, under the caller's RLS — or `null`. */
export async function findVehicleById(tx: Tx, id: string): Promise<RegisteredVehicle | null> {
  const [row] = await tx
    .select(columns)
    .from(vehicles)
    .where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt)))
    .limit(1)
  return row ?? null
}

/** The live vehicle of reference with this plate, under the caller's RLS — or
 *  `null`. An ordinary Saudi plate is found in either alphabet and either
 *  order; the car stored under the text as typed comes first. */
export async function findVehicleByPlate(tx: Tx, plate: string): Promise<RegisteredVehicle | null> {
  const [row] = await tx
    .select(columns)
    .from(vehicles)
    .where(
      and(
        samePlate(plate),
        isNull(vehicles.deletedAt),
        isNull(vehicles.duplicateOfId),
      ),
    )
    .orderBy(desc(eq(vehicles.plateKey, sql`public.salis_plate_key(${plate})`)), vehicles.id)
    .limit(1)
  return row ?? null
}

/** The rows whose plate is this one. The key is the database's own; a Saudi
 *  plate also matches the other ways it may have been saved before it had one
 *  written form (`saudiPlateKeys`). */
function samePlate(plate: string) {
  const typed = eq(vehicles.plateKey, sql`public.salis_plate_key(${plate})`)
  const keys = saudiPlateKeys(plate)
  return keys.length > 0 ? or(typed, inArray(vehicles.plateKey, keys)) : typed
}

/** The Saudi plate format, asked of a new or changed plate (audit C6): what to
 *  store, or a refusal on `field`.
 *
 *  An ordinary plate is stored in its one written form, `ABJ 1234`, so the plate
 *  key sees the Arabic and the Latin spelling as one car. Anything else is
 *  stored as typed, and only when the caller said it is another kind of plate
 *  (`plateOther`) or `known` says it is not new here. */
export async function acceptPlate(
  plate: string,
  other: unknown,
  field: string,
  known: () => Promise<boolean> = async () => false,
): Promise<string> {
  const typed = plate.trim()
  const written = normalizeSaudiPlate(typed)
  if (written) return written
  if (other === true || (await known())) return typed
  throw new ApiError('bad_request', PLATE_FORMAT_REFUSAL, {
    field,
    messages: { en: PLATE_FORMAT_REFUSAL, ar: PLATE_FORMAT_REFUSAL_AR },
  })
}

/** The plate a vehicle is saved with. Unchanged on an edit, it is left alone
 *  however it is written; new or changed, it follows the format and must not be
 *  another car's, in either alphabet. The unique index still decides a race and
 *  a car this caller cannot see. */
export async function vehiclePlateToSave(
  tx: Tx,
  plate: string,
  other: unknown,
  existing: Record<string, unknown> | null,
): Promise<string> {
  const saved = typeof existing?.plate === 'string' ? existing.plate : null
  if (saved !== null && plateKey(saved) === plateKey(plate)) return plate
  const accepted = await acceptPlate(plate, other, 'plate')
  if (existing?.duplicateOfId) return accepted
  const [holder] = await tx
    .select({ id: vehicles.id })
    .from(vehicles)
    .where(
      and(
        samePlate(accepted),
        isNull(vehicles.deletedAt),
        isNull(vehicles.duplicateOfId),
        existing ? ne(vehicles.id, String(existing.id)) : undefined,
      ),
    )
    .limit(1)
  if (holder) throw new ApiError('conflict', 'That plate is already in use.', { field: 'plate' })
  return accepted
}

/** The plate a booking or a job card names. The format is asked of a plate the
 *  workshop has not met: one already in the register, or already on this
 *  booking, is not new, however it was saved. */
export async function visitPlateToSave(
  tx: Tx,
  plate: string,
  other: unknown,
  field: string,
  saved: unknown = null,
): Promise<string> {
  if (typeof saved === 'string' && plateKey(saved) === plateKey(plate)) return plate
  return acceptPlate(plate, other, field, async () => (await findVehicleByPlate(tx, plate)) !== null)
}

/** The owner columns of a vehicle staff save (audit C7).
 *
 *  A new vehicle needs a customer as its owner. An edit may leave the owner
 *  out: a car that already has none can still have its mileage or status
 *  corrected, and the form is what asks for the owner then. The customer is
 *  read under the caller's RLS, and gives the name shown in the lists when the
 *  caller sent none. */
export async function vehicleOwnerToSave(
  tx: Tx,
  value: Record<string, unknown>,
  existing: Record<string, unknown> | null,
): Promise<{ ownerName?: string }> {
  const customerId = typeof value.customerId === 'string' ? value.customerId : null
  if (!customerId) {
    if (existing) return {}
    throw new ApiError('bad_request', VEHICLE_OWNER_REQUIRED, {
      field: 'customerId',
      messages: { en: VEHICLE_OWNER_REQUIRED, ar: VEHICLE_OWNER_REQUIRED_AR },
    })
  }
  if (existing?.customerId === customerId) return {}
  const [owner] = await tx
    .select({ name: customers.name })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  if (!owner) throw badRequest('No such customer in this organization.', 'customerId')
  return value.ownerName ? {} : { ownerName: owner.name }
}

/** Refuses a new job card that names no vehicle at all (audit W11). */
export function assertJobNamesVehicle(card: { vehicleId?: unknown; vehiclePlate?: unknown }): void {
  if (jobNamesVehicle(card)) return
  throw new ApiError('bad_request', JOB_VEHICLE_REQUIRED, {
    field: 'vehiclePlate',
    messages: { en: JOB_VEHICLE_REQUIRED, ar: JOB_VEHICLE_REQUIRED_AR },
  })
}

export interface JobVehicleInput {
  vehicleId?: string | null
  vehiclePlate?: string | null
  customerId?: string | null
  customerName?: string | null
  vehicleLabel?: string | null
  vehicleBrand?: string | null
  vehicleSeries?: string | null
  vehicleModel?: string | null
  vehicleYear?: number | null
  branchId?: string | null
}

/** The register id a job card should carry, applying the rules above. `null`
 *  when there is nothing to link: no id, no plate, or a new plate the caller
 *  may not register. */
export async function resolveJobVehicle(
  tx: Tx,
  principal: Principal,
  input: JobVehicleInput,
  options: { adoptOwner?: boolean } = {},
): Promise<string | null> {
  let vehicle: RegisteredVehicle | null = null
  if (input.vehicleId) {
    vehicle = await findVehicleById(tx, input.vehicleId)
    if (!vehicle) throw notFound('Vehicle')
  } else {
    const typed = input.vehiclePlate?.trim()
    if (!typed) return null
    const plate = normalizeSaudiPlate(typed) ?? typed
    vehicle = await findVehicleByPlate(tx, plate)
    if (!vehicle) {
      if (!hasPermission(principal, 'vehicles', 'c')) return null
      const owner = options.adoptOwner === false ? { customerId: null } : {}
      return registerVehicle(tx, principal, { ...input, ...owner, vehiclePlate: plate })
    }
  }
  if (options.adoptOwner !== false) {
    await adoptOwner(tx, principal, vehicle, input.customerId ?? null, input.customerName ?? null)
  }
  return vehicle.id
}

/** Makes `customerId` the owner of record of a registered car that has none. */
async function adoptOwner(
  tx: Tx,
  principal: Principal,
  vehicle: RegisteredVehicle,
  customerId: string | null,
  customerName: string | null,
): Promise<void> {
  if (!customerId || vehicle.customerId) return
  if (!hasPermission(principal, 'vehicles', 'e')) return
  const ownerName = vehicle.ownerName?.trim() ? vehicle.ownerName : (customerName ?? vehicle.ownerName)
  /* Guarded on the owner still being empty, so two counters opening cards for
   * the same car cannot overwrite each other's owner. The composite FK refuses
   * a customer of another tenant. */
  const [updated] = await tx
    .update(vehicles)
    .set({ customerId, ownerName, updatedBy: principal.userId })
    .where(and(eq(vehicles.id, vehicle.id), isNull(vehicles.customerId)))
    .returning({ id: vehicles.id })
  if (!updated) return
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'vehicle',
    entityId: vehicle.id,
    before: { customerId: null, ownerName: vehicle.ownerName },
    after: { customerId, ownerName, event: 'owner_linked_from_job_card' },
  })
}

async function registerVehicle(tx: Tx, principal: Principal, input: JobVehicleInput): Promise<string | null> {
  const id = ulid()
  const values = {
    id,
    orgId: principal.orgId,
    branchId: input.branchId ?? principal.branchId,
    plate: input.vehiclePlate as string,
    makeModel: input.vehicleLabel?.trim() || (input.vehiclePlate as string),
    vehicleBrand: input.vehicleBrand ?? null,
    vehicleSeries: input.vehicleSeries ?? null,
    vehicleModel: input.vehicleModel ?? null,
    vehicleYear: input.vehicleYear ?? null,
    customerId: input.customerId ?? null,
    ownerName: input.customerId ? (input.customerName ?? '') : '',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  }
  /* No conflict target: the plate index is partial. A conflict means either a
   * concurrent request just registered the same plate, or it is registered
   * where this caller cannot see it. Re-read by plate under the caller's RLS
   * so a visible winner is linked instead of leaving the card unlinked; an
   * invisible plate still reads as absent and returns null. */
  const [inserted] = await tx.insert(vehicles).values(values).onConflictDoNothing().returning({ id: vehicles.id })
  if (!inserted) {
    const winner = await findVehicleByPlate(tx, input.vehiclePlate as string)
    return winner?.id ?? null
  }
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'vehicle',
    entityId: id,
    after: { plate: values.plate, makeModel: values.makeModel, customerId: values.customerId, event: 'registered_from_job_card' },
  })
  return id
}
