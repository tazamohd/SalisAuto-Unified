/** Vehicle party roles (V5-05): resolving a party, and deciding who pays.
 *
 *  Every read here runs inside the caller's transaction, under RLS. A party in
 *  another tenant and a party that does not exist come back the same way —
 *  absent — so the writer's 404 cannot be used to probe for another
 *  organization's customers.
 */
import { and, asc, eq, isNull, ne } from 'drizzle-orm'
import {
  pickResponsiblePayer,
  vehiclePartyWindowsOverlap,
  type ResponsiblePayerResponse,
  type VehiclePartyKind,
} from '@salis/contract'
import {
  customers,
  drivers,
  fleets,
  insuranceProviders,
  suppliers,
  vehicleParties,
  vehicles,
} from './db/schema'
import type { Tx } from './db/tenant'
import { conflict } from './http/errors'
import { isoDateOf } from './compliance-derive'

/** The register behind each party kind. All five carry `id`, `name` and
 *  `deletedAt`, which is all a party lookup reads. */
const PARTY_REGISTERS = {
  customer: customers,
  fleet: fleets,
  insurance_provider: insuranceProviders,
  supplier: suppliers,
  driver: drivers,
} as const satisfies Record<VehiclePartyKind, unknown>

/** The party's name, read from its own row under the caller's RLS context, or
 *  `null` when the caller cannot see a live row with that id. */
export async function partyNameOf(tx: Tx, kind: VehiclePartyKind, id: string): Promise<string | null> {
  const table = PARTY_REGISTERS[kind]
  const [row] = await tx
    .select({ name: table.name })
    .from(table)
    .where(and(eq(table.id, id), isNull(table.deletedAt)))
    .limit(1)
  return row ? row.name : null
}

/** Refuses a responsible-payer window that shares a day with another active
 *  payer on the same vehicle. One payer per day: an invoice has one buyer, so
 *  two overlapping windows would leave "who pays" with two answers. The caller
 *  holds the vehicle row locked, so two writers cannot both pass this check. */
export async function assertNoOverlappingPayer(
  tx: Tx,
  args: { vehicleId: string; window: { startsOn: string | null; endsOn: string | null }; exceptId: string | null },
): Promise<void> {
  const others = await tx
    .select({ startsOn: vehicleParties.startsOn, endsOn: vehicleParties.endsOn })
    .from(vehicleParties)
    .where(
      and(
        eq(vehicleParties.vehicleId, args.vehicleId),
        eq(vehicleParties.role, 'responsible_payer'),
        eq(vehicleParties.isActive, true),
        isNull(vehicleParties.deletedAt),
        args.exceptId ? ne(vehicleParties.id, args.exceptId) : undefined,
      ),
    )
  const clash = others.some((other) =>
    vehiclePartyWindowsOverlap(args.window, { startsOn: isoDateOf(other.startsOn), endsOn: isoDateOf(other.endsOn) }),
  )
  if (clash) {
    throw conflict('This vehicle already has a responsible payer for these dates. End or deactivate that role first.')
  }
}

/** The live party rows on one vehicle, in a stable order. */
export async function partiesOfVehicle(tx: Tx, vehicleId: string) {
  return tx
    .select()
    .from(vehicleParties)
    .where(and(eq(vehicleParties.vehicleId, vehicleId), isNull(vehicleParties.deletedAt)))
    .orderBy(asc(vehicleParties.createdAt), asc(vehicleParties.id))
}

/** Who pays for work on `vehicleId` on `onDate`.
 *
 *  `pickResponsiblePayer` decides between the recorded roles (payer, then
 *  legal owner). When the vehicle has neither, the vehicle record's own
 *  `customerId` answers — a vehicle registered after 0107 names its owner
 *  there until somebody records a role, and billing that customer is exactly
 *  what the job card and the invoice did before this table existed. */
export async function responsiblePayerFor(
  tx: Tx,
  vehicleId: string | null,
  onDate: string,
): Promise<ResponsiblePayerResponse> {
  if (!vehicleId) return { vehicleId: null, onDate, payer: null }

  const rows = await partiesOfVehicle(tx, vehicleId)
  const picked = pickResponsiblePayer(
    rows.map((row) => ({
      ...row,
      startsOn: isoDateOf(row.startsOn),
      endsOn: isoDateOf(row.endsOn),
    })),
    onDate,
  )
  if (picked) {
    return {
      vehicleId,
      onDate,
      payer: {
        partyKind: picked.party.partyKind as VehiclePartyKind,
        partyId: picked.party.partyId,
        partyName: picked.party.partyName,
        source: picked.source,
        vehiclePartyId: picked.party.id,
      },
    }
  }

  const [vehicle] = await tx
    .select({ customerId: vehicles.customerId, ownerName: vehicles.ownerName })
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), isNull(vehicles.deletedAt)))
    .limit(1)
  if (!vehicle?.customerId) return { vehicleId, onDate, payer: null }
  const name = (await partyNameOf(tx, 'customer', vehicle.customerId)) ?? vehicle.ownerName ?? ''
  return {
    vehicleId,
    onDate,
    payer: {
      partyKind: 'customer',
      partyId: vehicle.customerId,
      partyName: name,
      source: 'vehicle_customer',
      vehiclePartyId: null,
    },
  }
}
