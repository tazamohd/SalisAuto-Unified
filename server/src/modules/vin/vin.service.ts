/** VIN Decoder (BLK-013): logging an offline decode, the log totals, and
 *  writing a decoded VIN onto a real vehicle.
 *
 *  The decode itself is `decodeVin` in `@salis/contract`, run by the route
 *  before the transaction opens (as is the external VIN service lookup); this
 *  file records the result. Queries live in `vin.repository.ts`; the grants
 *  (`vehicles:c`, `vehicles:v`, `vehicles:e`) are checked by the route.
 *
 *  Saving writes only `vehicles.vin`. A vehicle that already carries a
 *  *different* VIN is refused rather than silently overwritten, and a VIN
 *  another vehicle already carries is a 409.
 */
import { ulid } from 'ulid'
import type { decodeVin } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import * as repo from './vin.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

function decodesDef() {
  const def = collectionByKey('vinDecodes')
  if (!def) throw new Error('collection "vinDecodes" is not registered')
  return def
}

function vehiclesDef() {
  const def = collectionByKey('vehicles')
  if (!def) throw new Error('collection "vehicles" is not registered')
  return def
}

/** Write one decode to the log. */
export async function recordVinDecode(
  tx: Tx,
  principal: Principal,
  decoded: ReturnType<typeof decodeVin>,
  meta: AuditMeta = {},
) {
  const id = ulid()
  const row = await repo.insertDecode(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    vin: decoded.vin.slice(0, 40),
    wmi: decoded.wmi.slice(0, 3),
    valid: decoded.valid,
    matched: decoded.matched,
    manufacturer: decoded.manufacturer,
    make: decoded.make,
    country: decoded.country,
    modelYear: decoded.modelYear,
    checkDigit: decoded.checkDigit.status,
    decodedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('VIN decode')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'vin_decode',
    entityId: id,
    after: row as unknown as Record<string, unknown>,
    ...meta,
  })
  return row
}

/** Totals over every logged decode, zero where the count came back empty. */
export async function decodeLogTotals(tx: Tx) {
  const totals = await repo.decodeTotals(tx)
  return {
    total: totals?.total ?? 0,
    today: totals?.today ?? 0,
    matched: totals?.matched ?? 0,
    unmatched: totals?.unmatched ?? 0,
    invalid: totals?.invalid ?? 0,
    saved: totals?.saved ?? 0,
  }
}

/** Write a logged decode's VIN onto a vehicle and mark the decode saved. */
export async function writeDecodedVinToVehicle(
  tx: Tx,
  principal: Principal,
  decodeId: string,
  vehicleId: string,
  meta: AuditMeta = {},
) {
  /* Both reads under the caller's RLS: another tenant's decode or vehicle
   * is invisible and 404s. */
  const decode = await findOne(tx, decodesDef(), decodeId)
  const vehicle = await findOne(tx, vehiclesDef(), vehicleId)
  if (!decode.valid) {
    throw ruleViolated('Only a valid VIN can be saved to a vehicle.', 'vin')
  }
  const vin = String(decode.vin)
  const current = (vehicle.vin as string | null) ?? null
  if (current !== null && current !== '' && current !== vin) {
    throw conflict(`This vehicle already carries VIN ${current}.`)
  }

  const taken = await repo.findOtherVehicleWithVin(tx, vin, String(vehicle.id))
  if (taken) throw conflict('Another vehicle already carries this VIN.')

  const updatedVehicle = await repo.updateVehicle(tx, String(vehicle.id), { vin, updatedBy: principal.userId })
  const updatedDecode = await repo.markDecodeSaved(tx, String(decode.id), {
    vehicleId: String(vehicle.id),
    savedAt: new Date(),
    updatedBy: principal.userId,
  })
  if (!updatedVehicle || !updatedDecode) throw notFound('Vehicle')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'vehicle',
    entityId: String(vehicle.id),
    before: { vin: current },
    after: { vin, source: 'vin_decode', vinDecodeId: String(decode.id) },
    ...meta,
  })

  return { decode: updatedDecode, vehicle: updatedVehicle }
}
