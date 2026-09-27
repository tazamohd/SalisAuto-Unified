/** Towing (BLK-013) — the two reads the generic `towRequests` collection
 *  cannot answer honestly from one page of rows.
 *
 *    GET /towing/summary      counts over every request (§A10)   jobcards:v
 *    GET /towing/route-plan   an optimised pickup order          jobcards:v
 *
 *  **Summary.** Active, delayed and completed-this-month are counts over the
 *  whole tenant scope, and the list caps `pageSize` at 200. "Average response"
 *  is request-to-arrival over the requests that have arrived, from timestamps
 *  the server stamped on the transitions (`WRITERS.towRequests`); it is `null`
 *  — not zero — until one has. "Delayed" is an active request past the ETA the
 *  dispatcher recorded, not arrived yet; a request with no ETA cannot be late
 *  and is not counted as such.
 *
 *  **Route plan.** The open requests (not yet arrived) that carry pickup
 *  coordinates, ordered by `optimiseRoute` from `@salis/contract` — the same
 *  deterministic function the unit tests pin. Distances are great-circle,
 *  straight-line metres: there is no road network in this deployment, and the
 *  response carries `distanceBasis: 'straight_line'` so no screen can present
 *  them as driving distance. Requests without coordinates are counted and
 *  named rather than silently dropped. Capped at `ROUTE_PLAN_MAX_STOPS`, with
 *  the cap reported.
 */
import { and, asc, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { EXACT_LIMIT, optimiseRoute } from '@salis/contract'
import { towRequests } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

/** Beyond this the 2-opt pass is still fast, but a single truck route of more
 *  stops is not a plan anyone dispatches. */
export const ROUTE_PLAN_MAX_STOPS = 60

/** Statuses a truck still has to reach the pickup in. */
const UNREACHED = ['requested', 'dispatched', 'en_route'] as const

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export function registerTowingRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/towing/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<{
        total: number
        active: number
        dispatched: number
        delayed: number
        completed_month: number
        completed_today: number
        cancelled: number
        with_coordinates: number
        arrived_count: number
        avg_response_seconds: number | string | null
        fees_month: number | string | null
      }>(
        tx,
        sql`
          select
            count(*)::int as total,
            count(*) filter (where ${towRequests.status} in ('requested','dispatched','en_route','arrived','towing'))::int as active,
            count(*) filter (where ${towRequests.status} in ('dispatched','en_route'))::int as dispatched,
            count(*) filter (where ${towRequests.status} in ('requested','dispatched','en_route')
                               and ${towRequests.etaAt} is not null and ${towRequests.etaAt} < now())::int as delayed,
            count(*) filter (where ${towRequests.status} = 'delivered'
                               and date_trunc('month', ${towRequests.completedAt} at time zone 'Asia/Riyadh')
                                 = date_trunc('month', now() at time zone 'Asia/Riyadh'))::int as completed_month,
            count(*) filter (where ${towRequests.status} = 'delivered'
                               and (${towRequests.completedAt} at time zone 'Asia/Riyadh')::date
                                 = (now() at time zone 'Asia/Riyadh')::date)::int as completed_today,
            count(*) filter (where ${towRequests.status} = 'cancelled')::int as cancelled,
            count(*) filter (where ${towRequests.pickupLatMicro} is not null)::int as with_coordinates,
            count(${towRequests.arrivedAt})::int as arrived_count,
            avg(extract(epoch from (${towRequests.arrivedAt} - ${towRequests.requestedAt})))
              filter (where ${towRequests.arrivedAt} is not null) as avg_response_seconds,
            coalesce(sum(${towRequests.feeHalalas}) filter (where ${towRequests.status} = 'delivered'
                               and date_trunc('month', ${towRequests.completedAt} at time zone 'Asia/Riyadh')
                                 = date_trunc('month', now() at time zone 'Asia/Riyadh')), 0)::bigint as fees_month
          from ${towRequests}
          where ${towRequests.deletedAt} is null
        `,
      )
      const byStatus = await rows<{ status: string; requests: number }>(
        tx,
        sql`
          select ${towRequests.status} as status, count(*)::int as requests
          from ${towRequests}
          where ${towRequests.deletedAt} is null
          group by 1 order by 1
        `,
      )
      const avg = totals?.avg_response_seconds
      return {
        total: totals?.total ?? 0,
        active: totals?.active ?? 0,
        dispatched: totals?.dispatched ?? 0,
        delayed: totals?.delayed ?? 0,
        completedThisMonth: totals?.completed_month ?? 0,
        completedToday: totals?.completed_today ?? 0,
        cancelled: totals?.cancelled ?? 0,
        withCoordinates: totals?.with_coordinates ?? 0,
        /* Request → arrival, over requests that have arrived. Null until one
         * has: a zero here would read as an instant response. */
        avgResponseMinutes: avg == null ? null : Math.round(Number(avg) / 60),
        responseSample: totals?.arrived_count ?? 0,
        feesThisMonthHalalas: Number(totals?.fees_month ?? 0),
        byStatus: byStatus.map((row) => ({ status: row.status, requests: row.requests })),
      }
    })
  })

  app.get('/towing/route-plan', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { startId } = (request.query ?? {}) as { startId?: string }

    return withTenant(deps.db, principal, async (tx) => {
      const open = await tx
        .select({
          id: towRequests.id,
          code: towRequests.code,
          status: towRequests.status,
          vehicleLabel: towRequests.vehicleLabel,
          pickupLocation: towRequests.pickupLocation,
          pickupLatMicro: towRequests.pickupLatMicro,
          pickupLngMicro: towRequests.pickupLngMicro,
        })
        .from(towRequests)
        .where(and(isNull(towRequests.deletedAt), inArray(towRequests.status, [...UNREACHED])))
        .orderBy(asc(towRequests.id))

      const located = open.filter((r) => r.pickupLatMicro !== null && r.pickupLngMicro !== null)
      const unlocated = open.filter((r) => r.pickupLatMicro === null || r.pickupLngMicro === null)
      const truncated = located.length > ROUTE_PLAN_MAX_STOPS
      /* Oldest first (ULIDs sort by creation), so the cap drops the newest. */
      const stops = located.slice(0, ROUTE_PLAN_MAX_STOPS)

      if (startId !== undefined && !stops.some((s) => s.id === startId)) {
        throw badRequest('The start must be one of the open requests with coordinates.', 'startId')
      }
      const route = optimiseRoute(
        stops.map((s) => ({ id: s.id, latMicro: s.pickupLatMicro as number, lngMicro: s.pickupLngMicro as number })),
        startId === undefined ? {} : { startId },
      )
      const byId = new Map(stops.map((s) => [s.id, s]))
      return {
        distanceBasis: 'straight_line' as const,
        method: route.method,
        exactLimit: EXACT_LIMIT,
        totalMetres: route.totalMetres,
        stops: route.order.map((id, index) => {
          const s = byId.get(id)!
          return {
            requestId: id,
            code: s.code,
            status: s.status,
            vehicleLabel: s.vehicleLabel ?? '',
            pickupLocation: s.pickupLocation,
            latMicro: s.pickupLatMicro,
            lngMicro: s.pickupLngMicro,
            /* Straight-line metres from the previous stop; 0 for the first. */
            legMetres: index === 0 ? 0 : route.legs[index - 1]!,
          }
        }),
        withoutCoordinates: unlocated.map((r) => ({ requestId: r.id, code: r.code, pickupLocation: r.pickupLocation })),
        truncated,
        maxStops: ROUTE_PLAN_MAX_STOPS,
      }
    })
  })
}

