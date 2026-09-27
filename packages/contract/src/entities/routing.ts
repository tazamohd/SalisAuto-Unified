/** Routing Optimizer (BLK-013) — a deterministic stop-ordering over integer
 *  micro-degree coordinates. No maps service, no network, no randomness.
 *
 *  ─── What it computes ──────────────────────────────────────────────────
 *
 *  An **open path** through every stop (a tow truck does not return to the
 *  first pickup), minimising the sum of great-circle (haversine) distances.
 *  Distances are **straight-line**, not road distance: nothing here knows a
 *  road network, and a screen that shows the total must say so.
 *
 *  Every distance is rounded to whole metres before it is summed, so totals are
 *  integers and two routes of equal length compare *exactly* equal — which is
 *  what makes the tie-breaking below well defined rather than a float accident.
 *
 *  - **n ≤ EXACT_LIMIT** — exhaustive search over every ordering, visited in
 *    lexicographic order of stop id; a later ordering replaces the best only if
 *    it is strictly shorter. The result is optimal, and among equally short
 *    routes it is the lexicographically smallest id sequence.
 *  - **larger n** — nearest-neighbour construction from every possible start
 *    (ties to the nearer stop broken by lower id; the best start kept, ties to
 *    the lower start id), then 2-opt: segment reversals applied in a fixed
 *    scan order, only on a strict integer improvement, until none remains.
 *    Not guaranteed optimal, and reported as `method: 'heuristic'` so a screen
 *    can say so.
 *
 *  When `startId` is given the path is pinned to begin there (e.g. the truck's
 *  current job); otherwise the start is free.
 *
 *  The input order never matters: stops are sorted by id first, so the same set
 *  of stops always yields the same route.
 */

export interface RouteStop {
  id: string
  /** Latitude in micro-degrees (degrees × 1e6), an integer. */
  latMicro: number
  /** Longitude in micro-degrees (degrees × 1e6), an integer. */
  lngMicro: number
}

export interface OptimisedRoute {
  /** Stop ids in visiting order. */
  order: string[]
  /** Straight-line metres between consecutive stops, `legs[i]` from
   *  `order[i]` to `order[i + 1]`. */
  legs: number[]
  totalMetres: number
  method: 'exact' | 'heuristic' | 'trivial'
}

/** Up to this many stops the search is exhaustive (8! = 40,320 orderings). */
export const EXACT_LIMIT = 8

/** IUGG mean earth radius, metres. */
const EARTH_RADIUS_M = 6_371_008.8

const MICRO = 1_000_000

export const LAT_MICRO_MAX = 90 * MICRO
export const LNG_MICRO_MAX = 180 * MICRO

/** Great-circle distance between two micro-degree points, in whole metres. */
export function haversineMetres(
  a: { latMicro: number; lngMicro: number },
  b: { latMicro: number; lngMicro: number },
): number {
  const rad = Math.PI / 180 / MICRO
  const lat1 = a.latMicro * rad
  const lat2 = b.latMicro * rad
  const dLat = (b.latMicro - a.latMicro) * rad
  const dLng = (b.lngMicro - a.lngMicro) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h))))
}

function distanceMatrix(stops: readonly RouteStop[]): number[][] {
  return stops.map((a) => stops.map((b) => haversineMetres(a, b)))
}

function pathLength(path: readonly number[], d: readonly number[][]): number {
  let total = 0
  for (let i = 0; i + 1 < path.length; i++) total += d[path[i]!]![path[i + 1]!]!
  return total
}

/** Exhaustive search. `indices` are positions into the id-sorted stop list, so
 *  generating permutations in lexicographic index order is lexicographic id
 *  order. */
function exact(n: number, d: readonly number[][], start: number | null): number[] {
  let best: number[] | null = null
  let bestLength = Number.POSITIVE_INFINITY
  const path: number[] = []
  const used = new Array<boolean>(n).fill(false)

  const extend = (length: number) => {
    if (length >= bestLength) return // cannot become strictly shorter
    if (path.length === n) {
      best = [...path]
      bestLength = length
      return
    }
    for (let next = 0; next < n; next++) {
      if (used[next]) continue
      if (path.length === 0 && start !== null && next !== start) continue
      const added = path.length === 0 ? 0 : d[path[path.length - 1]!]![next]!
      used[next] = true
      path.push(next)
      extend(length + added)
      path.pop()
      used[next] = false
    }
  }
  extend(0)
  return best ?? []
}

function nearestNeighbour(n: number, d: readonly number[][], from: number): number[] {
  const path = [from]
  const used = new Array<boolean>(n).fill(false)
  used[from] = true
  while (path.length < n) {
    const last = path[path.length - 1]!
    let pick = -1
    for (let next = 0; next < n; next++) {
      if (used[next]) continue
      /* Strictly nearer wins; equal distance keeps the lower index (= id). */
      if (pick < 0 || d[last]![next]! < d[last]![pick]!) pick = next
    }
    used[pick] = true
    path.push(pick)
  }
  return path
}

/** 2-opt on an open path: reverse `path[i..j]` when that strictly shortens it.
 *  With a pinned start, position 0 never moves. */
export function twoOpt(initial: readonly number[], d: readonly number[][], pinnedStart: boolean): number[] {
  const path = [...initial]
  const n = path.length
  let improved = true
  while (improved) {
    improved = false
    for (let i = pinnedStart ? 1 : 0; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        const before = i > 0 ? d[path[i - 1]!]![path[i]!]! : 0
        const after = j < n - 1 ? d[path[j]!]![path[j + 1]!]! : 0
        const newBefore = i > 0 ? d[path[i - 1]!]![path[j]!]! : 0
        const newAfter = j < n - 1 ? d[path[i]!]![path[j + 1]!]! : 0
        if (newBefore + newAfter < before + after) {
          path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse())
          improved = true
        }
      }
    }
  }
  return path
}

function heuristic(n: number, d: readonly number[][], start: number | null): number[] {
  const starts = start === null ? Array.from({ length: n }, (_, i) => i) : [start]
  let best: number[] = []
  let bestLength = Number.POSITIVE_INFINITY
  for (const from of starts) {
    const candidate = twoOpt(nearestNeighbour(n, d, from), d, start !== null)
    const length = pathLength(candidate, d)
    if (length < bestLength) {
      best = candidate
      bestLength = length
    }
  }
  return best
}

/** Orders `stops` into the shortest straight-line open path (exactly for small
 *  inputs, heuristically above `EXACT_LIMIT`). Duplicate ids are refused: the
 *  id is the tie-breaker, so two stops sharing one would make the answer
 *  depend on input order. */
export function optimiseRoute(stops: readonly RouteStop[], options: { startId?: string } = {}): OptimisedRoute {
  const sorted = [...stops].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]!.id === sorted[i - 1]!.id) throw new Error(`duplicate stop id "${sorted[i]!.id}"`)
  }
  for (const stop of sorted) {
    if (
      !Number.isInteger(stop.latMicro) ||
      !Number.isInteger(stop.lngMicro) ||
      Math.abs(stop.latMicro) > LAT_MICRO_MAX ||
      Math.abs(stop.lngMicro) > LNG_MICRO_MAX
    ) {
      throw new Error(`stop "${stop.id}" has coordinates outside integer micro-degree range`)
    }
  }
  const start = options.startId === undefined ? null : sorted.findIndex((s) => s.id === options.startId)
  if (start === -1) throw new Error(`start stop "${options.startId}" is not among the stops`)

  const n = sorted.length
  if (n <= 1) return { order: sorted.map((s) => s.id), legs: [], totalMetres: 0, method: 'trivial' }

  const d = distanceMatrix(sorted)
  const method = n <= EXACT_LIMIT ? 'exact' : 'heuristic'
  const path = method === 'exact' ? exact(n, d, start) : heuristic(n, d, start)
  const legs = path.slice(0, -1).map((from, i) => d[from]![path[i + 1]!]!)
  return {
    order: path.map((i) => sorted[i]!.id),
    legs,
    totalMetres: legs.reduce((sum, leg) => sum + leg, 0),
    method,
  }
}
