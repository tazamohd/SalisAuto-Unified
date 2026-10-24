/** Vehicle party roles (V5-05). A vehicle's people and organizations by the
 *  role each holds, so that owner, operator, driver and payer are independent:
 *  a driver need not be the owner, and the owner need not be the party billed.
 *
 *  The directory link `vehicles.customer_id` / `owner_name` stays the owner of
 *  record and is migrated to a `legal_owner` party (server migration 0090);
 *  the other roles are additive. A party is either a `customers` row or an
 *  `organizations` row, named by `partyType` + `partyId`. One party may hold
 *  several roles at once; one role may be held by several parties. */
import { z } from 'zod'
import { isoDate, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/** The roles a vehicle party may hold. The server's 0090 CHECK carries the
 *  same list; this is the single source both read from. */
export const VEHICLE_PARTY_ROLES = [
  'legal_owner',
  'registered_operator',
  'authorized_driver',
  'company',
  'responsible_payer',
  'beneficiary',
  'approval_authority',
  'warranty_provider',
  'insurance_provider',
] as const

export const vehiclePartyRole = z.enum(VEHICLE_PARTY_ROLES)
export type VehiclePartyRole = z.infer<typeof vehiclePartyRole>

/** Which table `partyId` points into. `customer` is a `customers` row (the
 *  owner migration's case); `organization` is an `organizations` row. */
export const vehiclePartyType = z.enum(['customer', 'organization'])
export type VehiclePartyType = z.infer<typeof vehiclePartyType>

/** The roles of which a vehicle keeps at most one *settled* answer, so a reader
 *  asking "who owns / operates / pays?" gets one. Several parties may still be
 *  recorded against one of these roles (co-owners, a history of payers); the
 *  server resolves a single current holder by recency. The other roles —
 *  drivers, beneficiaries, authorities, providers — are naturally many. */
export const VEHICLE_PARTY_SINGULAR_ROLES = [
  'legal_owner',
  'registered_operator',
  'responsible_payer',
] as const

export const vehiclePartyCreate = z.object({
  vehicleId: ulid,
  role: vehiclePartyRole,
  partyType: vehiclePartyType,
  partyId: ulid,
  /** Denormalised party label for display, like `vehicles.ownerName`. */
  partyName: nonEmpty.max(200).nullable().optional(),
  /** The day the role began and the day it ended. `nullable` so a PATCH can
   *  clear an end date to reopen a role — a PATCH is JSON and drops
   *  `undefined`, so `null` is the only "no end any more" on the wire. */
  startDate: isoDate.nullable().optional(),
  endDate: isoDate.nullable().optional(),
  active: z.boolean().default(true),
  notes: z.string().trim().max(2000).nullable().optional(),
})

export const vehiclePartyUpdate = vehiclePartyCreate.partial()

export type VehiclePartyCreate = z.infer<typeof vehiclePartyCreate>
export type VehiclePartyUpdate = z.infer<typeof vehiclePartyUpdate>

export const vehiclePartyRow = appRow({
  vehicleId: ulid,
  role: vehiclePartyRole,
  partyType: vehiclePartyType,
  partyId: ulid,
  partyName: z.string().nullable(),
  /** `YYYY-MM-DD` or null — the machine value, formatted at the screen. */
  startDate: isoDate.nullable(),
  endDate: isoDate.nullable(),
  active: z.boolean(),
  notes: z.string().nullable(),
})

export type VehiclePartyRow = z.infer<typeof vehiclePartyRow>
