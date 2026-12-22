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
 */
import { ulid } from 'ulid'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { vehicles } from './db/schema'
import type { Principal, Tx } from './db/tenant'
import { notFound } from './http/errors'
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

/** The live vehicle of reference with this plate key, under the caller's RLS
 *  — or `null`. */
export async function findVehicleByPlate(tx: Tx, plate: string): Promise<RegisteredVehicle | null> {
  const [row] = await tx
    .select(columns)
    .from(vehicles)
    .where(
      and(
        eq(vehicles.plateKey, sql`public.salis_plate_key(${plate})`),
        isNull(vehicles.deletedAt),
        isNull(vehicles.duplicateOfId),
      ),
    )
    .limit(1)
  return row ?? null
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
    const plate = input.vehiclePlate?.trim()
    if (!plate) return null
    vehicle = await findVehicleByPlate(tx, plate)
    if (!vehicle) {
      if (!hasPermission(principal, 'vehicles', 'c')) return null
      return registerVehicle(tx, principal, { ...input, vehiclePlate: plate })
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
