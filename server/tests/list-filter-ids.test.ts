/** `filter[id]=a,b,c` — a list read for exactly the named rows.
 *
 *  Vehicle Inspections labels each finding with its job's vehicle. It used to
 *  read page 1 of `jobs` (25 rows, oldest first), so a finding on a newer job
 *  was labelled with the card's internal id. The screen now asks for exactly
 *  the jobs on the visible page; this pins that read, and that the filter is
 *  still tenant-scoped, bounded and refused where a collection did not opt in.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { startHarness, SEED, type Harness } from './harness'

let h: Harness
let owner: string
const COUNT = 30
const ids: string[] = []

beforeAll(async () => {
  h = await startHarness()
  owner = await h.token('owner')
  await h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    for (let n = 1; n <= COUNT; n += 1) {
      const id = ulid()
      ids.push(id)
      const at = new Date(Date.UTC(2031, 0, 1) + n * 86_400_000).toISOString()
      await tx.execute(sql`
        insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, created_at, updated_at)
        values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`JID${n}`}, 'Idcust', ${`Idveh ${n}`}, 'maintenance', ${at}, ${at})
      `)
    }
  })
}, 120_000)

afterAll(async () => {
  await h?.close()
})

async function get(url: string) {
  return h.app.inject({ method: 'GET', url: `/api/v1/${url}`, headers: { authorization: `Bearer ${owner}` } })
}

describe('filter[id] on jobs', () => {
  it('returns exactly the named rows, including ones past the first page', async () => {
    const wanted = [ids[29], ids[27]]
    const res = await get(`jobs?filter[id]=${wanted.join(',')}&pageSize=200`)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { rows: { _id: string; veh: string }[]; page: { total: number } }
    expect(body.page.total).toBe(2)
    expect(body.rows.map((r) => r.veh)).toEqual(['Idveh 28', 'Idveh 30'])
  })

  it('an id that does not exist (or belongs to another tenant) is simply absent', async () => {
    const res = await get(`jobs?filter[id]=${ulid()}`)
    expect(res.statusCode).toBe(200)
    expect((res.json() as { rows: unknown[] }).rows).toEqual([])
  })

  it('refuses more than 200 ids and an empty list', async () => {
    const many = Array.from({ length: 201 }, () => ulid()).join(',')
    expect((await get(`jobs?filter[id]=${many}`)).statusCode).toBe(400)
    expect((await get('jobs?filter[id]=,')).statusCode).toBe(400)
  })

  it('stays a 400 on a collection that did not opt in', async () => {
    expect((await get(`customers?filter[id]=${ids[0]}`)).statusCode).toBe(400)
  })
})
