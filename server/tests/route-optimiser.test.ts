/** The deterministic route optimiser in `@salis/contract` (BLK-013, Routing
 *  Optimizer). Pure unit tests — no database, no maps service.
 *
 *  What is pinned: great-circle distances on integer micro-degrees; the same
 *  input (in any order) always yields the same route; for n ≤ 7 the result is
 *  checked against an independent brute force written here, not reused from
 *  the implementation; ties break by stop id; the heuristic above the exact
 *  limit is never worse than plain nearest-neighbour and is 2-opt-stable.
 */
import { describe, expect, it } from 'vitest'
import { EXACT_LIMIT, haversineMetres, optimiseRoute, twoOpt, type RouteStop } from '@salis/contract'

/** Riyadh, Jeddah and Dammam city centres, in micro-degrees. */
const RIYADH = { latMicro: 24_713_600, lngMicro: 46_675_300 }
const JEDDAH = { latMicro: 21_485_800, lngMicro: 39_192_500 }
const DAMMAM = { latMicro: 26_420_700, lngMicro: 50_088_800 }

/** A tiny deterministic PRNG so "random" cases are reproducible. */
function lcg(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0
    return state / 2 ** 32
  }
}

/** Stops scattered around Riyadh (±0.3°), ids zero-padded so string order is
 *  numeric order. */
function scatter(n: number, seed: number): RouteStop[] {
  const rand = lcg(seed)
  return Array.from({ length: n }, (_, i) => ({
    id: `S${String(i).padStart(3, '0')}`,
    latMicro: RIYADH.latMicro + Math.round((rand() - 0.5) * 600_000),
    lngMicro: RIYADH.lngMicro + Math.round((rand() - 0.5) * 600_000),
  }))
}

function lengthOf(order: readonly string[], stops: readonly RouteStop[]): number {
  const byId = new Map(stops.map((s) => [s.id, s]))
  let total = 0
  for (let i = 0; i + 1 < order.length; i++) total += haversineMetres(byId.get(order[i]!)!, byId.get(order[i + 1]!)!)
  return total
}

/** Independent brute force: every permutation, shortest length. */
function bruteForceBest(stops: readonly RouteStop[], startId?: string): number {
  let best = Number.POSITIVE_INFINITY
  const ids = stops.map((s) => s.id)
  const permute = (prefix: string[], rest: string[]) => {
    if (rest.length === 0) {
      if (startId === undefined || prefix[0] === startId) best = Math.min(best, lengthOf(prefix, stops))
      return
    }
    for (let i = 0; i < rest.length; i++) permute([...prefix, rest[i]!], [...rest.slice(0, i), ...rest.slice(i + 1)])
  }
  permute([], ids)
  return best
}

describe('haversineMetres', () => {
  it('measures known city-to-city great-circle distances', () => {
    /* Riyadh–Jeddah is about 849 km and Riyadh–Dammam about 390 km as the
     * crow flies. */
    expect(haversineMetres(RIYADH, JEDDAH)).toBeGreaterThan(840_000)
    expect(haversineMetres(RIYADH, JEDDAH)).toBeLessThan(860_000)
    expect(haversineMetres(RIYADH, DAMMAM)).toBeGreaterThan(380_000)
    expect(haversineMetres(RIYADH, DAMMAM)).toBeLessThan(400_000)
  })

  it('is symmetric, zero on the diagonal, and whole metres', () => {
    expect(haversineMetres(RIYADH, JEDDAH)).toBe(haversineMetres(JEDDAH, RIYADH))
    expect(haversineMetres(RIYADH, RIYADH)).toBe(0)
    expect(Number.isInteger(haversineMetres(RIYADH, DAMMAM))).toBe(true)
  })

  it('measures one micro-degree of latitude as about 0.11 m', () => {
    const a = { latMicro: 0, lngMicro: 0 }
    expect(haversineMetres(a, { latMicro: 10, lngMicro: 0 })).toBe(1)
    expect(haversineMetres(a, { latMicro: 1_000_000, lngMicro: 0 })).toBe(111_195)
  })
})

describe('optimiseRoute', () => {
  it('handles zero, one and two stops', () => {
    expect(optimiseRoute([])).toEqual({ order: [], legs: [], totalMetres: 0, method: 'trivial' })
    expect(optimiseRoute([{ id: 'A', ...RIYADH }]).order).toEqual(['A'])
    const two = optimiseRoute([{ id: 'B', ...JEDDAH }, { id: 'A', ...RIYADH }])
    /* Either direction is equally short, so the tie goes to the lower id first. */
    expect(two.order).toEqual(['A', 'B'])
    expect(two.totalMetres).toBe(haversineMetres(RIYADH, JEDDAH))
  })

  it('visits collinear stops end to end rather than zig-zagging', () => {
    const line = [0, 3, 1, 4, 2].map((k) => ({ id: `P${k}`, latMicro: 24_000_000, lngMicro: 46_000_000 + k * 10_000 }))
    const route = optimiseRoute(line)
    expect(route.order).toEqual(['P0', 'P1', 'P2', 'P3', 'P4'])
    expect(route.method).toBe('exact')
    expect(route.legs).toHaveLength(4)
    expect(route.legs.reduce((a, b) => a + b, 0)).toBe(route.totalMetres)
  })

  it('is optimal against an independent brute force for every n up to 7', () => {
    for (let n = 2; n <= 7; n++) {
      for (let seed = 1; seed <= 6; seed++) {
        const stops = scatter(n, seed * 97 + n)
        const route = optimiseRoute(stops)
        expect(route.totalMetres, `n=${n} seed=${seed}`).toBe(bruteForceBest(stops))
        expect(lengthOf(route.order, stops)).toBe(route.totalMetres)
        expect([...route.order].sort()).toEqual(stops.map((s) => s.id).sort())
      }
    }
  })

  it('is optimal with a pinned start, and starts there', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const stops = scatter(6, seed)
      const startId = stops[3]!.id
      const route = optimiseRoute(stops, { startId })
      expect(route.order[0]).toBe(startId)
      expect(route.totalMetres).toBe(bruteForceBest(stops, startId))
    }
  })

  it('gives the same route whatever order the stops arrive in', () => {
    for (const n of [5, 7, 12, 20]) {
      const stops = scatter(n, 4242 + n)
      const reversed = [...stops].reverse()
      const shuffled = [...stops].sort((a, b) => (a.latMicro % 7) - (b.latMicro % 7))
      const first = optimiseRoute(stops)
      expect(optimiseRoute(reversed), `n=${n}`).toEqual(first)
      expect(optimiseRoute(shuffled), `n=${n}`).toEqual(first)
      expect(optimiseRoute(stops), `n=${n}`).toEqual(first)
    }
  })

  it('breaks exact ties by stop id', () => {
    /* A square: several orderings are equally short. The lexicographically
     * smallest id sequence among the optimal ones must win, every time. */
    const square = [
      { id: 'D', latMicro: 0, lngMicro: 0 },
      { id: 'C', latMicro: 0, lngMicro: 10_000 },
      { id: 'B', latMicro: 10_000, lngMicro: 10_000 },
      { id: 'A', latMicro: 10_000, lngMicro: 0 },
    ]
    const route = optimiseRoute(square)
    expect(route.order).toEqual(['A', 'B', 'C', 'D'])
  })

  it('uses the heuristic above the exact limit, never worse than nearest-neighbour from any start', () => {
    const stops = scatter(EXACT_LIMIT + 7, 99)
    const route = optimiseRoute(stops)
    expect(route.method).toBe('heuristic')
    const sorted = [...stops].sort((a, b) => (a.id < b.id ? -1 : 1))
    const d = sorted.map((a) => sorted.map((b) => haversineMetres(a, b)))
    /* Plain nearest-neighbour from each start, recomputed here. */
    let bestNn = Number.POSITIVE_INFINITY
    for (let start = 0; start < sorted.length; start++) {
      const used = new Set([start])
      const path = [start]
      while (path.length < sorted.length) {
        const last = path[path.length - 1]!
        let pick = -1
        for (let j = 0; j < sorted.length; j++) if (!used.has(j) && (pick < 0 || d[last]![j]! < d[last]![pick]!)) pick = j
        used.add(pick)
        path.push(pick)
      }
      let len = 0
      for (let i = 0; i + 1 < path.length; i++) len += d[path[i]!]![path[i + 1]!]!
      bestNn = Math.min(bestNn, len)
    }
    expect(route.totalMetres).toBeLessThanOrEqual(bestNn)

    /* 2-opt-stable: another 2-opt pass over the result changes nothing. */
    const indexOf = new Map(sorted.map((s, i) => [s.id, i]))
    const path = route.order.map((id) => indexOf.get(id)!)
    expect(twoOpt(path, d, false)).toEqual(path)
  })

  it('refuses duplicate ids and out-of-range or fractional coordinates', () => {
    expect(() => optimiseRoute([{ id: 'A', ...RIYADH }, { id: 'A', ...JEDDAH }])).toThrow(/duplicate/)
    expect(() => optimiseRoute([{ id: 'A', latMicro: 91_000_000, lngMicro: 0 }])).toThrow(/range/)
    expect(() => optimiseRoute([{ id: 'A', latMicro: 1.5, lngMicro: 0 }])).toThrow(/range/)
    expect(() => optimiseRoute([{ id: 'A', ...RIYADH }], { startId: 'Z' })).toThrow(/start/)
  })
})
