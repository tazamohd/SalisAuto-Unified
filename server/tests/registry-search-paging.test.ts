/** DEF-008 — the Vehicles, Estimates, Technicians and Fleets registries search
 *  on the server, across every row, and page the result.
 *
 *  The screens used to take page 1 of each list (the contract's default
 *  `pageSize` of 25) and filter it in the browser, so a record created after
 *  the 25th could be neither seen nor found by searching. The app now sends
 *  `q`, `page` and `pageSize`; this pins the server half of that contract for
 *  those four collections: `q` reaches a row that is *not* on page 1, and the
 *  page envelope (`page`, `pageSize`, `total`, `totalPages`) describes the
 *  searched set rather than the whole table.
 *
 *  Each collection gets 30 rows (more than one default page) written straight
 *  to the database with strictly increasing `created_at`, so the default sort
 *  (`createdAt` ascending) places row 30 last — after every seeded row too.
 *  The first assertion of every case proves row 30 is absent from the unsearched
 *  page 1, so a pass cannot be vacuous.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { listQuery } from '@salis/contract'
import { startHarness, SEED, type Harness } from './harness'

let h: Harness
let owner: string

const COUNT = 30
const pad = (n: number) => String(n).padStart(2, '0')
/** The contract's default page — what a client gets when it sends none. */
const DEFAULT_PAGE_SIZE = listQuery.parse({}).pageSize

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
    for (let n = 1; n <= COUNT; n += 1) {
      /* One day apart and in the future, so these sort after every seeded row
       * and row 30 is the very last one. */
      const at = new Date(Date.UTC(2030, 0, 1) + n * 86_400_000).toISOString()
      await tx.execute(sql`
        insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km, status, created_at, updated_at)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`DQ ${pad(n)}`}, ${`Deepmake Model ${pad(n)}`},
                ${`Deepowner ${pad(n)}`}, 1000, 'active', ${at}, ${at})
      `)
      await tx.execute(sql`
        insert into estimates (id, org_id, branch_id, code, customer_name, vehicle_label, status, created_at, updated_at)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`EST-DQ${pad(n)}`}, ${`Deepcust ${pad(n)}`},
                ${`Deepveh ${pad(n)}`}, 'draft', ${at}, ${at})
      `)
      await tx.execute(sql`
        insert into technicians (id, org_id, branch_id, name, specialty, active_jobs, created_at, updated_at)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`Deeptech ${pad(n)}`}, ${`Deepspec ${pad(n)}`}, 0, ${at}, ${at})
      `)
      await tx.execute(sql`
        insert into fleets (id, org_id, branch_id, name, contact_name, created_at, updated_at)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`Deepfleet ${pad(n)}`}, ${`Deepcontact ${pad(n)}`}, ${at}, ${at})
      `)
    }
  })
}, 120_000)

afterAll(async () => {
  await h?.close()
})

interface Page {
  rows: Record<string, unknown>[]
  page: { page: number; pageSize: number; totalIsLowerBound: boolean; total: number; totalPages: number }
}

async function list(path: string, query: Record<string, string | number> = {}): Promise<Page> {
  const qs = new URLSearchParams(
    Object.entries(query).map(([k, v]): [string, string] => [k, String(v)]),
  ).toString()
  const res = await h.app.inject({
    method: 'GET',
    url: `/api/v1/${path}${qs ? `?${qs}` : ''}`,
    headers: { authorization: `Bearer ${owner}` },
  })
  expect(res.statusCode, `${path}?${qs}: ${res.body}`).toBe(200)
  return res.json() as Page
}

/** One registry: its path, the field the row is identified by in the response,
 *  and the searches the screen's search box can send (one per searched column
 *  the screen shows). */
interface Case {
  path: string
  key: string
  label: (n: number) => string
  family: string
  searches: readonly (readonly [column: string, q: string])[]
}

const CASES: readonly Case[] = [
  {
    path: 'vehicles',
    key: 'plate',
    label: (n: number) => `DQ ${pad(n)}`,
    family: 'Deepmake',
    searches: [
      ['plate', 'DQ 30'],
      ['make & model', 'Deepmake Model 30'],
      ['owner', 'deepowner 30'],
    ],
  },
  {
    path: 'estimates',
    key: 'id',
    label: (n: number) => `EST-DQ${pad(n)}`,
    family: 'Deepcust',
    searches: [
      ['estimate code', 'EST-DQ30'],
      ['customer', 'Deepcust 30'],
      ['vehicle', 'deepveh 30'],
    ],
  },
  {
    path: 'technicians',
    key: 'name',
    label: (n: number) => `Deeptech ${pad(n)}`,
    family: 'Deeptech',
    searches: [
      ['name', 'Deeptech 30'],
      ['specialty', 'deepspec 30'],
    ],
  },
  {
    path: 'fleets',
    key: 'name',
    label: (n: number) => `Deepfleet ${pad(n)}`,
    family: 'Deepfleet',
    searches: [
      ['name', 'Deepfleet 30'],
      ['contact', 'deepcontact 30'],
    ],
  },
]

describe.each(CASES)('DEF-008: GET /$path searches every row and pages the result', (c) => {
  const idsOf = (page: Page) => page.rows.map((row) => row[c.key])

  it('row 30 is not on the unsearched default page (the premise)', async () => {
    const first = await list(c.path)
    expect(first.page.pageSize).toBe(DEFAULT_PAGE_SIZE)
    expect(first.page.total).toBeGreaterThanOrEqual(COUNT)
    expect(first.rows).toHaveLength(DEFAULT_PAGE_SIZE)
    expect(first.page.totalPages).toBe(Math.ceil(first.page.total / DEFAULT_PAGE_SIZE))
    expect(idsOf(first)).not.toContain(c.label(COUNT))
  })

  for (const [column, q] of c.searches) {
    it(`q on the ${column} finds row 30 with a one-row page envelope`, async () => {
      const found = await list(c.path, { q, page: 1, pageSize: DEFAULT_PAGE_SIZE })
      expect(idsOf(found)).toEqual([c.label(COUNT)])
      expect(found.page).toEqual({ page: 1, pageSize: DEFAULT_PAGE_SIZE, totalIsLowerBound: false, total: 1, totalPages: 1 })
    })
  }

  it('a q that matches all 30 pages them: 25 on page 1, the last 5 (row 30 among them) on page 2', async () => {
    const one = await list(c.path, { q: c.family, page: 1, pageSize: DEFAULT_PAGE_SIZE })
    expect(one.page).toEqual({ page: 1, pageSize: DEFAULT_PAGE_SIZE, totalIsLowerBound: false, total: COUNT, totalPages: 2 })
    expect(one.rows).toHaveLength(DEFAULT_PAGE_SIZE)
    expect(idsOf(one)).not.toContain(c.label(COUNT))

    const two = await list(c.path, { q: c.family, page: 2, pageSize: DEFAULT_PAGE_SIZE })
    expect(two.page).toEqual({ page: 2, pageSize: DEFAULT_PAGE_SIZE, totalIsLowerBound: false, total: COUNT, totalPages: 2 })
    expect(idsOf(two)).toEqual([26, 27, 28, 29, 30].map(c.label))
  })

  it('a q that matches nothing is an empty page, not the whole table', async () => {
    const none = await list(c.path, { q: 'zz-no-such-record-zz' })
    expect(none.rows).toEqual([])
    expect(none.page).toEqual({ page: 1, pageSize: DEFAULT_PAGE_SIZE, totalIsLowerBound: false, total: 0, totalPages: 1 })
  })
})
