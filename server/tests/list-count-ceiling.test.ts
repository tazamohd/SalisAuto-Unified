/** DEF-012 — the list count stops at a ceiling, and the envelope says so.
 *
 *  An exact `count(*)` walks every live row the tenant can see, which at drill
 *  scale (150k rows a table) was most of a list request's latency and put the
 *  appointments and estimates lists over their p95 budget. `listRows` now
 *  counts inside a `limit (ceiling + 1)`: at or under the ceiling the total is
 *  exact, above it the total *is* the ceiling and `totalIsLowerBound` is true.
 *  The ceiling also rises with the page offset, so paging to the end of the
 *  set resolves the exact total again — and the export, which walks pages
 *  until one comes back short, still ships every row rather than stopping at
 *  the count ceiling.
 *
 *  Seeds `COUNT_CEILING + 10` vehicles in one insert, scoped in every query by
 *  a `q` the base seed cannot match, so the totals below are exactly the
 *  seeded count.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { COUNT_CEILING } from '../src/query'
import { startHarness, SEED, type Harness } from './harness'

let h: Harness
let owner: string

const EXTRA = 10
const SEEDED = COUNT_CEILING + EXTRA

async function asOrg(fn: (tx: Parameters<Parameters<Harness['handle']['db']['transaction']>[0]>[0]) => Promise<void>) {
  await h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    await fn(tx)
  })
}

beforeAll(async () => {
  h = await startHarness()
  owner = await h.token('owner')
  await asOrg(async (tx) => {
    await tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km, status, created_at, updated_at)
      select 'ZZCEIL' || lpad(gs::text, 6, '0'),
             ${SEED.orgId},
             ${SEED.mainBranchId},
             'ZZCEIL ' || lpad(gs::text, 6, '0'),
             'ZZCeilmake', 'ZZCeilowner', 1000, 'active', now(), now()
      from generate_series(1, ${SEEDED}) as gs
    `)
  })
}, 120_000)

afterAll(async () => {
  await h?.close()
})

interface Page {
  rows: Record<string, unknown>[]
  page: { page: number; pageSize: number; totalIsLowerBound: boolean; total: number; totalPages: number }
}

async function list(query: Record<string, string | number>): Promise<Page> {
  const qs = new URLSearchParams(
    Object.entries(query).map(([k, v]): [string, string] => [k, String(v)]),
  ).toString()
  const res = await h.app.inject({
    method: 'GET',
    url: `/api/v1/vehicles?${qs}`,
    headers: { authorization: `Bearer ${owner}` },
  })
  expect(res.statusCode, `vehicles?${qs}: ${res.body}`).toBe(200)
  return res.json() as Page
}

describe('DEF-012: the list total stops at the count ceiling', () => {
  it('page 1 reports the ceiling as a lower bound, not an exact total', async () => {
    const first = await list({ q: 'ZZCEIL', page: 1, pageSize: 50 })
    expect(first.page.totalIsLowerBound).toBe(true)
    expect(first.page.total).toBe(COUNT_CEILING)
    expect(first.page.totalPages).toBe(Math.ceil(COUNT_CEILING / 50))
    expect(first.rows).toHaveLength(50)
  })

  it('a set under the ceiling is still counted exactly', async () => {
    const one = await list({ q: 'ZZCEIL 005010', page: 1, pageSize: 50 })
    expect(one.page.totalIsLowerBound).toBe(false)
    expect(one.page.total).toBe(1)
    expect(one.rows).toHaveLength(1)
  })

  it('paging past the ceiling resolves the exact total again', async () => {
    /* Page 101 starts at row 5001; the ten seeded rows past the ceiling are
     * the whole remainder, so the count (ceiling lifted to cover this page)
     * is exact and the last page is short. */
    const last = await list({ q: 'ZZCEIL', page: Math.ceil(COUNT_CEILING / 50) + 1, pageSize: 50 })
    expect(last.page.totalIsLowerBound).toBe(false)
    expect(last.page.total).toBe(SEEDED)
    expect(last.page.totalPages).toBe(Math.ceil(SEEDED / 50))
    expect(last.rows).toHaveLength(EXTRA)
  })

  it('the export ships every row, not only the ceiling', async () => {
    const res = await h.app.inject({
      method: 'GET',
      url: '/api/v1/vehicles/export?q=ZZCEIL',
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.headers['x-export-truncated']).toBeUndefined()
    const lines = res.body.split('\r\n').filter((line: string) => line.length > 0)
    expect(lines.length - 1).toBe(SEEDED)
  })
})
