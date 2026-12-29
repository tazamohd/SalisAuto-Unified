/** Vehicles. VIN is unique per tenant (`DATA_MODEL.md` §VEHICLES). */
import { z } from 'zod'
import { nonEmpty, litres, plate, plateOther, ulid, vin } from '../primitives'
import { appRow } from './common'
import { vehicleYear } from './jobCard'

export const vehicleStatus = z.enum(['active', 'service', 'inactive'])
export type VehicleStatus = z.infer<typeof vehicleStatus>

/** The vehicle lifecycle (enforced by `checkTransition('vehicle', …)`).
 *
 *  A directory status: a car is on the road, in for service, or no longer
 *  serviced here, and any may become any other. The table is declared so a
 *  status it does not recognise fails closed. */
export const VEHICLE_STATUS_TRANSITIONS: Readonly<Record<VehicleStatus, readonly VehicleStatus[]>> = {
  active: ['service', 'inactive'],
  service: ['active', 'inactive'],
  inactive: ['active', 'service'],
}

export const vehicleCreate = z.object({
  plate,
  plateOther,
  /** `"Toyota Camry 2022"` as the design carries it. */
  makeModel: nonEmpty.max(120),
  /** The label's parts (0052; see `jobCard.ts`). A vehicle is where the
   *  brand, series, model and year properly live; the job card and the
   *  appointment carry copies of them. */
  vehicleBrand: nonEmpty.max(60).optional(),
  /* `nullable` so an edit can clear a part: a PATCH is JSON and drops
   *  `undefined`, so `null` is the only "no series any more" on the wire. */
  vehicleSeries: z.string().trim().max(80).nullable().optional(),
  vehicleModel: z.string().trim().max(60).nullable().optional(),
  vehicleYear: vehicleYear.optional(),
  /** The owner of record. Optional here because a customer adding their own car
   *  and an import may leave it out; the vehicle writer asks staff for it
   *  (`VEHICLE_OWNER_REQUIRED`). Never nullable: an edit cannot empty it. */
  customerId: ulid.optional(),
  /** Denormalised owner name, kept when no customer record exists yet. */
  ownerName: nonEmpty.max(160).optional(),
  vin: vin.optional(),
  mileageKm: z.number().int().min(0).max(10_000_000).default(0),
  /** How big the tank is, in litres — a property of the car, recorded once
   *  (MM-04, `drizzle/0088`) and never guessed from a fill. Absent means "not
   *  recorded", which is a different statement from zero: the fuel
   *  reconciliation reports such a vehicle as **unmeasured** rather than as
   *  passing (`reconcileFuelLog` in `fuel-log.ts`), because a capacity check
   *  against no capacity has not passed anything. */
  tankCapacityLitres: litres.optional(),
  status: vehicleStatus.default('active'),
})

export const vehicleUpdate = vehicleCreate.partial()

export type VehicleCreate = z.infer<typeof vehicleCreate>
export type VehicleUpdate = z.infer<typeof vehicleUpdate>

export const vehicleRow = appRow({
  plate: z.string(),
  make: z.string(),
  owner: z.string(),
  /** `"42,180 km"` — formatted at the boundary. */
  mileage: z.string(),
  last: z.string(),
  status: vehicleStatus,
  mileageKm: z.number().int().min(0),
  vin: z.string().nullable(),
  customerId: ulid.nullable(),
  vehicleBrand: z.string().nullable(),
  vehicleSeries: z.string().nullable(),
  vehicleModel: z.string().nullable(),
  vehicleYear: z.number().int().nullable(),
})

export type VehicleRow = z.infer<typeof vehicleRow>
