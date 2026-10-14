/** Tyre management — tread measurements and the tyre summary
 *  (BLK-013 wave 2 · pack AC).
 *
 *  Sets and tyres are ordinary generic collections (`tyreSets`, `tyres`). A
 *  tread measurement is not: it is appended to an append-only ledger
 *  (`tyre_measurements`, whose trigger refuses UPDATE and DELETE) and, in the
 *  same transaction, becomes the tyre's current reading. Depth is an integer of
 *  tenths of a millimetre, so `72` is 7.2 mm and no float ever touches it.
 *
 *  Gated on `vehicles:e` OR `jobcards:e`. Tyres belong to the vehicle, so the
 *  counter roles that manage vehicles record them; but tread is measured in the
 *  bay by a technician, who holds `jobcards:e` and only `vehicles:v`. Accepting
 *  either letter lets the person holding the gauge record what it reads without
 *  widening `vehicles` for technicians.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { LEGAL_MIN_TREAD_TENTHS, tyreMeasurementCreate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { tyreMeasurements, tyres, tyreSets } from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { conflict, notFound } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { findOne } from '../../query'
import { requirePermission } from '../../security/permissions'
import { presentRow, type RouteDeps } from '../collections'
import { def, num, parseBody, requireAnyPermission, rows } from './shared'

export function registerTyreRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/tyres/:id/measurements', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['vehicles', 'e'],
      ['jobcards', 'e'],
    ])
    const body = parseBody(tyreMeasurementCreate, request.body, 'Invalid measurement.')
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const [tyre] = await tx
        .select()
        .from(tyres)
        .where(and(eq(tyres.id, id), isNull(tyres.deletedAt)))
        .limit(1)
        .for('update')
      if (!tyre) throw notFound('Tyre')
      const jobCardId = body.jobCardId ? String((await findOne(tx, def('jobs'), body.jobCardId)).id) : null

      const measuredAt = new Date()
      const [row] = await tx
        .insert(tyreMeasurements)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: tyre.branchId ?? principal.branchId,
          tyreId: tyre.id,
          tyreSetId: tyre.tyreSetId,
          treadTenthsMm: body.treadTenthsMm,
          pressureKpa: body.pressureKpa ?? null,
          jobCardId,
          note: body.note ?? null,
          measuredAt,
          measuredBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Tyre measurement')

      const [updated] = await tx
        .update(tyres)
        .set({ latestTreadTenthsMm: body.treadTenthsMm, lastMeasuredAt: measuredAt, updatedBy: principal.userId })
        .where(and(eq(tyres.id, tyre.id), eq(tyres.version, tyre.version)))
        .returning({ id: tyres.id })
      if (!updated) throw conflict('This tyre changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'tyre_measurement',
        entityId: row.id,
        before: { tyreId: tyre.id, latestTreadTenthsMm: tyre.latestTreadTenthsMm },
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('tyreMeasurements'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.get('/vehicles/tyres/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const bySetStatus = await rows<{ status: string; sets: number }>(
        tx,
        sql`select status, count(*)::int as sets from ${tyreSets}
             where deleted_at is null group by status order by status`,
      )
      const [tyreTotals] = await rows<{ tyres: number; measured: number; below: number }>(
        tx,
        sql`select count(*)::int as tyres,
                   count(*) filter (where latest_tread_tenths_mm is not null)::int as measured,
                   count(*) filter (where latest_tread_tenths_mm < ${LEGAL_MIN_TREAD_TENTHS})::int as below
              from ${tyres} where deleted_at is null`,
      )
      const [ledger] = await rows<{ measurements: number }>(
        tx,
        sql`select count(*)::int as measurements from ${tyreMeasurements}`,
      )
      const setsByStatus = bySetStatus.map((row) => ({ status: row.status, sets: num(row.sets) }))
      const measured = num(tyreTotals?.measured)
      return {
        sets: setsByStatus.reduce((sum, row) => sum + row.sets, 0),
        setsByStatus,
        tyres: num(tyreTotals?.tyres),
        measured,
        neverMeasured: num(tyreTotals?.tyres) - measured,
        belowLegalMinimum: num(tyreTotals?.below),
        legalMinimumTenthsMm: LEGAL_MIN_TREAD_TENTHS,
        measurements: num(ledger?.measurements),
      }
    })
  })
}
