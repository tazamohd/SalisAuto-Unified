/** Vehicle party roles (V5-05).
 *
 *  The driver is not necessarily the owner, and the owner is not necessarily
 *  the payer. A vehicle carries any number of parties, each in one role, each
 *  for a window of dates, and the roles are **independent**: one customer may
 *  be the legal owner, an authorised driver and the beneficiary of the same car
 *  at once, and one role may carry several parties (co-owners, a pool of
 *  drivers). Nothing here ties a role to a party kind.
 *
 *  A party is a row in one of the registers the workshop already keeps — see
 *  `VEHICLE_PARTY_KINDS`. The server resolves it under the caller's tenant and
 *  copies its name, so a party is never a typed name and never another
 *  organization's record.
 */
import { z } from 'zod'
import { isoDate, ulid } from '../primitives'
import { appRow } from './common'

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

/** Which register `partyId` points into. "Customer or organization": a person
 *  or business the workshop bills (`customer`), or one of the organization
 *  registers — a corporate account (`fleet`), an insurer
 *  (`insurance_provider`), a supplier such as a warranty provider
 *  (`supplier`). `driver` is an MM-01 roster entry: a driver is not a
 *  customer, and the links drivers already had are carried over as such. */
export const VEHICLE_PARTY_KINDS = ['customer', 'fleet', 'insurance_provider', 'supplier', 'driver'] as const
export const vehiclePartyKind = z.enum(VEHICLE_PARTY_KINDS)
export type VehiclePartyKind = z.infer<typeof vehiclePartyKind>

const vehiclePartyFields = z.object({
  vehicleId: ulid,
  role: vehiclePartyRole,
  partyKind: vehiclePartyKind,
  partyId: ulid,
  /** First day the role holds. Absent means "not recorded", not "today". */
  startsOn: isoDate.nullable().optional(),
  /** Last day the role holds, inclusive. Absent means open-ended. */
  endsOn: isoDate.nullable().optional(),
  isActive: z.boolean().default(true),
  notes: z.string().trim().max(500).nullable().optional(),
})

/** `YYYY-MM-DD` strings compare correctly as strings. */
function windowIsOrdered(value: { startsOn?: string | null; endsOn?: string | null }): boolean {
  return !value.startsOn || !value.endsOn || value.endsOn >= value.startsOn
}

const WINDOW_MESSAGE = 'The end date is before the start date.'

export const vehiclePartyCreate = vehiclePartyFields.refine(windowIsOrdered, {
  message: WINDOW_MESSAGE,
  path: ['endsOn'],
})

/** A partial body is checked against itself here; the writer checks the
 *  merged row, because a PATCH that sends only `endsOn` can only be judged
 *  against the `startsOn` already stored. */
export const vehiclePartyUpdate = vehiclePartyFields
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine(windowIsOrdered, { message: WINDOW_MESSAGE, path: ['endsOn'] })

export type VehiclePartyCreate = z.infer<typeof vehiclePartyCreate>
export type VehiclePartyUpdate = z.infer<typeof vehiclePartyUpdate>

export const vehiclePartyRow = appRow({
  vehicleId: z.string(),
  role: vehiclePartyRole,
  partyKind: vehiclePartyKind,
  partyId: z.string(),
  /** The party's name as the server read it from the party's own row. */
  partyName: z.string(),
  startsOn: z.string().nullable(),
  endsOn: z.string().nullable(),
  isActive: z.boolean(),
  notes: z.string().nullable(),
})

export type VehiclePartyRow = z.infer<typeof vehiclePartyRow>

/** The fields the rules below read — a stored row or a presented one. */
export interface VehiclePartyWindow {
  role: string
  isActive: boolean
  startsOn: string | null
  endsOn: string | null
}

/** Does this party hold its role on `onDate` (`YYYY-MM-DD`)? Active, started
 *  (or start not recorded), and not yet ended. */
export function isVehiclePartyCurrent(party: VehiclePartyWindow, onDate: string): boolean {
  if (!party.isActive) return false
  if (party.startsOn && party.startsOn > onDate) return false
  if (party.endsOn && party.endsOn < onDate) return false
  return true
}

/** Do two date windows share at least one day? A null bound is unbounded. */
export function vehiclePartyWindowsOverlap(
  a: { startsOn: string | null; endsOn: string | null },
  b: { startsOn: string | null; endsOn: string | null },
): boolean {
  const aStartsAfterBEnds = a.startsOn !== null && b.endsOn !== null && a.startsOn > b.endsOn
  const bStartsAfterAEnds = b.startsOn !== null && a.endsOn !== null && b.startsOn > a.endsOn
  return !aStartsAfterBEnds && !bStartsAfterAEnds
}

/** How the responsible payer was decided. */
export const responsiblePayerSource = z.enum(['responsible_payer', 'legal_owner', 'vehicle_customer'])
export type ResponsiblePayerSource = z.infer<typeof responsiblePayerSource>

/** Who pays for work on this vehicle on a given day.
 *
 *  1. The current `responsible_payer`. At most one active payer window may
 *     overlap another (the writer refuses an overlap), so on any one day there
 *     is at most one.
 *  2. Otherwise the current `legal_owner` — today's behaviour, where the
 *     owner is billed, kept as the default rather than replaced. With several
 *     co-owners the one whose role started most recently is chosen, and a
 *     tie falls to the earliest-listed row, so the answer is stable.
 *  3. Otherwise `null`; the server then falls back to the vehicle record's own
 *     `customerId` (`vehicle_customer`), which is where a vehicle created
 *     after 0104 names its owner until somebody records a role.
 *
 *  Pure, so the server and a screen decide identically. */
export function pickResponsiblePayer<P extends VehiclePartyWindow>(
  parties: readonly P[],
  onDate: string,
): { party: P; source: 'responsible_payer' | 'legal_owner' } | null {
  const current = parties.filter((p) => isVehiclePartyCurrent(p, onDate))
  const latest = (role: VehiclePartyRole): P | undefined =>
    current
      .filter((p) => p.role === role)
      .reduce<P | undefined>(
        (best, p) => (best === undefined || (p.startsOn ?? '') > (best.startsOn ?? '') ? p : best),
        undefined,
      )
  const payer = latest('responsible_payer')
  if (payer) return { party: payer, source: 'responsible_payer' }
  const owner = latest('legal_owner')
  if (owner) return { party: owner, source: 'legal_owner' }
  return null
}

/** `GET /jobs/:id/responsible-payer` and `GET /invoices/:id/responsible-payer`. */
export const responsiblePayerResponse = z.object({
  vehicleId: z.string().nullable(),
  /** The day the answer is for, `YYYY-MM-DD`. */
  onDate: isoDate,
  payer: z
    .object({
      partyKind: vehiclePartyKind,
      partyId: z.string(),
      partyName: z.string(),
      source: responsiblePayerSource,
      /** The `vehicle_parties` row, when the answer came from one. */
      vehiclePartyId: z.string().nullable(),
    })
    .nullable(),
})
export type ResponsiblePayerResponse = z.infer<typeof responsiblePayerResponse>
