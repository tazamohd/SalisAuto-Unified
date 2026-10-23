/** Digital vehicle walkarounds (BLK-013 wave 2 · pack AC).
 *
 *  `Digital-Vehicle-Walkaround` was a zero-stat kit whose design showed
 *  walkarounds "shared with the customer" and "awaiting review". Neither exists:
 *  nothing sends a walkaround to a customer and nothing reviews one, so the
 *  summary carries both as untracked rather than as zeros. What IS recorded:
 *  the car's condition at handover (odometer, fuel in eighths, damage marks on
 *  named zones), and the photos that evidence it, stored in the A1 media store.
 *
 *  Gated on `jobcards` with `c` or `e` — the front desk records the check-in
 *  walkaround at the counter, the technician or advisor in the bay.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { walkaroundCreate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { vehicles, vehicleWalkarounds, workshopPhotos } from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { notFound } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { findOne } from '../../query'
import { requirePermission } from '../../security/permissions'
import type { MediaStore } from '../../storage/media'
import { acceptWorkshopPhoto } from '../../storage/workshop-photos'
import { recordOdometerReading } from '../../odometer'
import { presentRow, type RouteDeps } from '../collections'
import { def, num, parseBody, requireAnyPermission, rows } from './shared'

export interface WalkaroundDeps extends RouteDeps {
  mediaStore: MediaStore
}

const RECORDERS = [
  ['jobcards', 'c'],
  ['jobcards', 'e'],
] as const

export function registerWalkaroundRoutes(app: FastifyInstance, deps: WalkaroundDeps): void {
  app.post('/vehicle-walkarounds', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, RECORDERS)
    const body = parseBody(walkaroundCreate, request.body, 'Invalid walkaround.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      let jobCardId: string | null = null
      let vehicleId: string | null = body.vehicleId ?? null
      let vehicleLabel = ''
      let branchId = principal.branchId
      if (body.jobCardId) {
        const job = await findOne(tx, def('jobs'), body.jobCardId)
        jobCardId = String(job.id)
        vehicleId = vehicleId ?? ((job.vehicleId as string | null) ?? null)
        vehicleLabel = String(job.vehicleLabel ?? '')
        branchId = (job.branchId as string | null) ?? branchId
      }
      if (vehicleId) {
        const [vehicle] = await tx
          .select({ plate: vehicles.plate, makeModel: vehicles.makeModel })
          .from(vehicles)
          .where(and(eq(vehicles.id, vehicleId), isNull(vehicles.deletedAt)))
          .limit(1)
        if (!vehicle) throw notFound('Vehicle')
        vehicleLabel = vehicleLabel || `${vehicle.makeModel} · ${vehicle.plate}`
      }

      const [row] = await tx
        .insert(vehicleWalkarounds)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId,
          jobCardId,
          vehicleId,
          vehicleLabel,
          kind: body.kind,
          odometerKm: body.odometerKm ?? null,
          fuelEighths: body.fuelEighths ?? null,
          damage: body.damage,
          damageCount: body.damage.length,
          notes: body.notes ?? null,
          recordedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Walkaround')
      /* Walkaround is the second odometer capture point. A reading recorded here
       * also moves the vehicle's latest known mileage and, if it is a rollback,
       * is refused unless the body carried a supervisor override. */
      if (typeof body.odometerKm === 'number' && vehicleId) {
        await recordOdometerReading(tx, principal, {
          vehicleId,
          jobCardId,
          source: 'walkaround',
          km: body.odometerKm,
          override: body.odometerOverride ?? null,
        })
      }
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'vehicle_walkaround',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('vehicleWalkarounds'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  /** `POST /vehicle-walkarounds/:id/photos?caption=…` — multipart, field `file`. */
  app.post('/vehicle-walkarounds/:id/photos', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, RECORDERS)
    const { id } = request.params as { id: string }
    const caption = String((request.query as { caption?: unknown }).caption ?? '').slice(0, 200) || null
    const photo = await acceptWorkshopPhoto(await request.file())

    const created = await withTenant(deps.db, principal, async (tx) => {
      const walkaround = await findOne(tx, def('vehicleWalkarounds'), id)
      const { storageKey, sizeBytes } = await deps.mediaStore.save({
        orgId: principal.orgId,
        mimeType: photo.mimeType,
        bytes: photo.bytes,
      })
      const [row] = await tx
        .insert(workshopPhotos)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: (walkaround.branchId as string | null) ?? principal.branchId,
          purpose: 'walkaround',
          walkaroundId: String(walkaround.id),
          jobCardId: (walkaround.jobCardId as string | null) ?? null,
          caption,
          storageKey,
          mimeType: photo.mimeType,
          sizeBytes,
          uploadedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Workshop photo')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'workshop_photo',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('workshopPhotos'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.get('/workshop/walkarounds/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<{
        total: number
        checkin: number
        checkout: number
        with_damage: number
        marks: number
      }>(
        tx,
        sql`
          select count(*)::int as total,
                 count(*) filter (where kind = 'checkin')::int as checkin,
                 count(*) filter (where kind = 'checkout')::int as checkout,
                 count(*) filter (where damage_count > 0)::int as with_damage,
                 coalesce(sum(damage_count), 0)::int as marks
            from ${vehicleWalkarounds}
           where deleted_at is null
        `,
      )
      const [photos] = await rows<{ photos: number }>(
        tx,
        sql`select count(*)::int as photos from ${workshopPhotos}
             where deleted_at is null and purpose = 'walkaround'`,
      )
      return {
        walkarounds: num(totals?.total),
        checkin: num(totals?.checkin),
        checkout: num(totals?.checkout),
        withDamage: num(totals?.with_damage),
        damageMarks: num(totals?.marks),
        photos: num(photos?.photos),
        /** Nothing sends a walkaround to a customer, and nothing reviews one. */
        sharingTracked: false,
        reviewTracked: false,
      }
    })
  })
}
