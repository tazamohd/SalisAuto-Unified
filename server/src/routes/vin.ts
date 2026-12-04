/** VIN Decoder (BLK-013) — decode a VIN offline, log the decode, and write a
 *  decoded VIN onto a real vehicle.
 *
 *  The decode itself is `decodeVin` in `@salis/contract`: pure, offline, the
 *  same function the screen runs, so the logged result and the one on screen
 *  cannot disagree.
 *
 *  Beside it, `POST /vin/decode` reports what the deployment's VIN service
 *  (`integrations/vin-service.ts`) says about model, body and engine. With no
 *  service selected — the default — no VIN leaves this server and the answer
 *  says `service.state: 'unconfigured'`. The lookup runs before the tenant
 *  transaction opens, so a slow provider never holds one, and its failure
 *  never fails the decode: the offline result is complete without it. What
 *  the service says is returned, not logged to `vin_decodes` and not written
 *  onto a vehicle.
 *
 *    POST /vin/decode                         decode + log (vehicles:c)
 *    GET  /vin/decodes/summary                log totals   (vehicles:v)
 *    POST /vin/decodes/:id/save-to-vehicle    VIN → vehicle (vehicles:e)
 *
 *  `c` for a decode because it writes a log row; the roles that register
 *  vehicles (owner, manager, advisor, frontdesk, test) are the ones that hold
 *  it. Nothing in the matrix moves.
 *
 *  The summary is an endpoint for the §A10 reason: "decoded today" and
 *  matched/unmatched are counts over every logged decode, and the list caps a
 *  page at 200.
 *
 *  Saving writes only `vehicles.vin`. The offline decoder does not read the
 *  VDS (see the contract) and the service's model name is not persisted, so
 *  nothing is written into `make_model`: the vehicle's own is left as its
 *  owner recorded it. A structurally
 *  invalid VIN, or one whose mandatory check digit fails, is refused; a VIN
 *  another vehicle already carries is a 409 from the unique index, and a
 *  vehicle that already carries a *different* VIN is refused rather than
 *  silently overwritten.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { decodeVin, vinDecodeBody, vinSaveToVehicleBody } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { lookupVinDetails, unconfiguredVinService, type VinService } from '../integrations/vin-service'
import { vehicles, vinDecodes } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { findOne } from '../query'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'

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

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export interface VinRouteDeps extends RouteDeps {
  /** The external VIN service. Absent means unconfigured: offline only. */
  vinService?: VinService
}

export function registerVinRoutes(app: FastifyInstance, deps: VinRouteDeps): void {
  const vinService = deps.vinService ?? unconfiguredVinService

  app.post('/vin/decode', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    const parsed = vinDecodeBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid VIN.', issue?.path.join('.'))
    }
    const decoded = decodeVin(parsed.data.vin)
    if (decoded.vin.length === 0) throw badRequest('Enter a VIN to decode.', 'vin')
    const service = await lookupVinDetails(vinService, decoded, request.log)

    const created = await withTenant(deps.db, principal, async (tx) => {
      const id = ulid()
      const [row] = await tx
        .insert(vinDecodes)
        .values({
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
        .returning()
      if (!row) throw notFound('VIN decode')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'vin_decode',
        entityId: id,
        after: row as unknown as Record<string, unknown>,
        ...metaOf(request),
      })
      return { log: presentRow(decodesDef(), principal, row as unknown as Record<string, unknown>), decode: decoded, service }
    })

    reply.code(201)
    return created
  })

  app.get('/vin/decodes/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      /* "Today" is the Riyadh calendar day — the one the workshop works in. */
      const [totals] = await rows<{
        total: number
        today: number
        matched: number
        unmatched: number
        invalid: number
        saved: number
      }>(
        tx,
        sql`
          select
            count(*)::int                                                  as total,
            count(*) filter (where (${vinDecodes.createdAt} at time zone 'Asia/Riyadh')::date
                                 = (now() at time zone 'Asia/Riyadh')::date)::int as today,
            count(*) filter (where ${vinDecodes.matched})::int             as matched,
            count(*) filter (where not ${vinDecodes.matched})::int         as unmatched,
            count(*) filter (where not ${vinDecodes.valid})::int           as invalid,
            count(*) filter (where ${vinDecodes.vehicleId} is not null)::int as saved
          from ${vinDecodes}
          where ${vinDecodes.deletedAt} is null
        `,
      )
      return {
        total: totals?.total ?? 0,
        today: totals?.today ?? 0,
        matched: totals?.matched ?? 0,
        unmatched: totals?.unmatched ?? 0,
        invalid: totals?.invalid ?? 0,
        saved: totals?.saved ?? 0,
      }
    })
  })

  app.post('/vin/decodes/:id/save-to-vehicle', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    const parsed = vinSaveToVehicleBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      /* Both reads under the caller's RLS: another tenant's decode or vehicle
       * is invisible and 404s. */
      const decode = await findOne(tx, decodesDef(), id)
      const vehicle = await findOne(tx, vehiclesDef(), parsed.data.vehicleId)
      if (!decode.valid) {
        throw ruleViolated('Only a valid VIN can be saved to a vehicle.', 'vin')
      }
      const vin = String(decode.vin)
      const current = (vehicle.vin as string | null) ?? null
      if (current !== null && current !== '' && current !== vin) {
        throw conflict(`This vehicle already carries VIN ${current}.`)
      }

      const [taken] = await tx
        .select({ id: vehicles.id })
        .from(vehicles)
        .where(and(eq(vehicles.vin, vin), isNull(vehicles.deletedAt), sql`${vehicles.id} <> ${String(vehicle.id)}`))
        .limit(1)
      if (taken) throw conflict('Another vehicle already carries this VIN.')

      const [updatedVehicle] = await tx
        .update(vehicles)
        .set({ vin, updatedBy: principal.userId })
        .where(eq(vehicles.id, String(vehicle.id)))
        .returning()
      const [updatedDecode] = await tx
        .update(vinDecodes)
        .set({ vehicleId: String(vehicle.id), savedAt: new Date(), updatedBy: principal.userId })
        .where(eq(vinDecodes.id, String(decode.id)))
        .returning()
      if (!updatedVehicle || !updatedDecode) throw notFound('Vehicle')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'vehicle',
        entityId: String(vehicle.id),
        before: { vin: current },
        after: { vin, source: 'vin_decode', vinDecodeId: String(decode.id) },
        ...metaOf(request),
      })

      return {
        log: presentRow(decodesDef(), principal, updatedDecode as unknown as Record<string, unknown>),
        vehicle: presentRow(vehiclesDef(), principal, updatedVehicle as unknown as Record<string, unknown>),
      }
    })
  })
}
