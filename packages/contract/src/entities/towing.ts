/** Towing (BLK-013) — tow requests, and the providers and trucks that run them.
 *
 *  `Towing-Assistance` (workshop) and `Towing-Services` (fleet) both showed an
 *  honest gap naming a collection that did not exist. They are two views of one
 *  record: a request to recover a vehicle from a pickup location to a drop
 *  location, dispatched to a provider's truck, with a fee in halalas.
 *
 *  ─── What is recorded vs derived ─────────────────────────────────────────
 *
 *  Locations are **text** (what the caller said: "King Fahd Rd, exit 7") with
 *  optional coordinates as integer **micro-degrees** (degrees × 1e6) — integers
 *  for the same reason money is: a float column compares unequal to the value
 *  written. Coordinates come in pairs or not at all (a CHECK enforces it).
 *
 *  The status timestamps (`dispatchedAt`, `arrivedAt`, `completedAt`,
 *  `cancelledAt`) are **never** accepted as input. They are stamped by the
 *  server on the transition that sets them, so "average response" — request
 *  to arrival — is measured from clocks nobody typed.
 */
import { z } from 'zod'
import { halalas, nonEmpty, ulid } from '../primitives'
import { LAT_MICRO_MAX, LNG_MICRO_MAX } from './routing'

/** The request lifecycle. `delivered` and `cancelled` are terminal. */
export const towRequestStatus = z.enum([
  'requested',
  'dispatched',
  'en_route',
  'arrived',
  'towing',
  'delivered',
  'cancelled',
])
export type TowRequestStatus = z.infer<typeof towRequestStatus>

/** Which moves are allowed from each status. Forward only, one step or to
 *  `cancelled`; a terminal status allows nothing. */
export const TOW_TRANSITIONS: Readonly<Record<TowRequestStatus, readonly TowRequestStatus[]>> = {
  requested: ['dispatched', 'cancelled'],
  dispatched: ['en_route', 'cancelled'],
  en_route: ['arrived', 'cancelled'],
  arrived: ['towing', 'cancelled'],
  towing: ['delivered'],
  delivered: [],
  cancelled: [],
}

/** Statuses a request is still open in — what "active" means everywhere. */
export const TOW_ACTIVE_STATUSES: readonly TowRequestStatus[] = [
  'requested',
  'dispatched',
  'en_route',
  'arrived',
  'towing',
]

export function canTransitionTow(from: TowRequestStatus, to: TowRequestStatus): boolean {
  return TOW_TRANSITIONS[from].includes(to)
}

export const latMicro = z.number().int().min(-LAT_MICRO_MAX).max(LAT_MICRO_MAX)
export const lngMicro = z.number().int().min(-LNG_MICRO_MAX).max(LNG_MICRO_MAX)

const bothOrNeither = (lat: number | null | undefined, lng: number | null | undefined) =>
  (lat === undefined || lat === null) === (lng === undefined || lng === null)

export const towRequestCreate = z
  .object({
    customerId: ulid.optional(),
    vehicleId: ulid.optional(),
    vehicleLabel: z.string().max(160).optional(),
    contactName: z.string().max(200).optional(),
    contactPhone: z.string().max(24).optional(),
    pickupLocation: nonEmpty.max(300),
    pickupLatMicro: latMicro.optional(),
    pickupLngMicro: lngMicro.optional(),
    dropLocation: nonEmpty.max(300),
    dropLatMicro: latMicro.optional(),
    dropLngMicro: lngMicro.optional(),
    providerId: ulid.optional(),
    truckId: ulid.optional(),
    feeHalalas: halalas.optional(),
    etaAt: z.string().datetime({ offset: true }).optional(),
    notes: z.string().max(2000).optional(),
  })
  .refine((v) => bothOrNeither(v.pickupLatMicro, v.pickupLngMicro), {
    message: 'Pickup latitude and longitude come together or not at all.',
    path: ['pickupLatMicro'],
  })
  .refine((v) => bothOrNeither(v.dropLatMicro, v.dropLngMicro), {
    message: 'Drop latitude and longitude come together or not at all.',
    path: ['dropLatMicro'],
  })
export type TowRequestCreate = z.infer<typeof towRequestCreate>

/** A PATCH. `status` moves the lifecycle (checked against `TOW_TRANSITIONS`
 *  server-side, which also stamps the matching timestamp). Coordinates may be
 *  cleared with `null`. */
export const towRequestUpdate = z
  .object({
    status: towRequestStatus.optional(),
    vehicleLabel: z.string().max(160).optional(),
    contactName: z.string().max(200).optional(),
    contactPhone: z.string().max(24).optional(),
    pickupLocation: nonEmpty.max(300).optional(),
    pickupLatMicro: latMicro.nullable().optional(),
    pickupLngMicro: lngMicro.nullable().optional(),
    dropLocation: nonEmpty.max(300).optional(),
    dropLatMicro: latMicro.nullable().optional(),
    dropLngMicro: lngMicro.nullable().optional(),
    providerId: ulid.nullable().optional(),
    truckId: ulid.nullable().optional(),
    feeHalalas: halalas.nullable().optional(),
    etaAt: z.string().datetime({ offset: true }).nullable().optional(),
    notes: z.string().max(2000).optional(),
  })
export type TowRequestUpdate = z.infer<typeof towRequestUpdate>

export const towProviderStatus = z.enum(['active', 'inactive'])
export type TowProviderStatus = z.infer<typeof towProviderStatus>

export const towProviderCreate = z
  .object({
    name: nonEmpty.max(200),
    phone: z.string().max(24).optional(),
    status: towProviderStatus.optional(),
    notes: z.string().max(2000).optional(),
  })
export const towProviderUpdate = towProviderCreate.partial()

export const towTruckKind = z.enum(['flatbed', 'wheel_lift', 'heavy_duty'])
export type TowTruckKind = z.infer<typeof towTruckKind>

export const towTruckStatus = z.enum(['available', 'busy', 'out_of_service'])
export type TowTruckStatus = z.infer<typeof towTruckStatus>

export const towTruckCreate = z
  .object({
    providerId: ulid,
    plate: nonEmpty.max(16),
    kind: towTruckKind.optional(),
    status: towTruckStatus.optional(),
    driverName: z.string().max(200).optional(),
  })
export const towTruckUpdate = towTruckCreate.omit({ providerId: true }).partial()
