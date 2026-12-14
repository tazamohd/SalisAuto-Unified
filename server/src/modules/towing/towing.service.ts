/** Towing (BLK-013): the tenant-wide towing summary and the optimised pickup
 *  order for the open requests.
 *
 *  Queries live in `towing.repository.ts`; the grant (`jobcards:v`) is
 *  checked by the route. The pickup order itself is `optimiseRoute` from
 *  `@salis/contract` — the same deterministic function the unit tests pin.
 */
import { EXACT_LIMIT, optimiseRoute } from '@salis/contract'
import type { Tx } from '../../db/tenant'
import { badRequest } from '../../http/errors'
import * as repo from './towing.repository'

/** Beyond this the 2-opt pass is still fast, but a single truck route of more
 *  stops is not a plan anyone dispatches. */
export const ROUTE_PLAN_MAX_STOPS = 60

/** Statuses a truck still has to reach the pickup in. */
const UNREACHED = ['requested', 'dispatched', 'en_route'] as const

/** Active, delayed, completed and the average response, over every request. */
export async function summariseTowing(tx: Tx) {
  const totals = await repo.towTotals(tx)
  const byStatus = await repo.towCountsByStatus(tx)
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
}

/** The open requests with coordinates in pickup order, starting at `startId`
 *  when given. Distances are straight-line metres, and say so. */
export async function planTowRoute(tx: Tx, startId: string | undefined) {
  const open = await repo.listTowRequestsIn(tx, UNREACHED)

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
}
