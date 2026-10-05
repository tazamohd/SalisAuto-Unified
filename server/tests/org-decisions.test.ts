/** `GET /org-decisions` · `PUT /org-decisions/:key` (BLK-013 wave 2).
 *
 *  The catalog in `@salis/contract` declares each key's type, governing module
 *  and open decision; these prove the route never invents a value for an unset
 *  key, validates against the key's own schema, gates on the key's module, and
 *  keeps one organization's configuration out of another's reach. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, SEED, type Harness } from './harness'

let h: Harness
const KEY = 'finance.fiscalYearStartMonth'

function get(bearer: string) {
  return h.app.inject({
    method: 'GET',
    url: '/api/v1/org-decisions',
    headers: { authorization: `Bearer ${bearer}` },
  })
}

function put(key: string, value: unknown, bearer: string) {
  return h.app.inject({
    method: 'PUT',
    url: `/api/v1/org-decisions/${key}`,
    payload: { value } as object,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

type Rows = { rows: Array<{ key: string; configured: boolean; value: unknown; decision: string }> }

beforeAll(async () => {
  h = await startHarness()
})

afterAll(async () => {
  await h?.close()
})

describe('org settings', () => {
  it('reports an unset key as unconfigured with no value — never a default', async () => {
    const res = await get(await h.token('accountant'))
    expect(res.statusCode).toBe(200)
    const row = (res.json() as Rows).rows.find((r) => r.key === KEY)
    expect(row).toMatchObject({ configured: false, value: null, decision: 'D-001' })
  })

  it('sets a key the caller may edit, and reads it back', async () => {
    const bearer = await h.token('accountant')
    const res = await put(KEY, 4, bearer)
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ key: KEY, configured: true, value: 4 })
    const row = ((await get(bearer)).json() as Rows).rows.find((r) => r.key === KEY)
    expect(row).toMatchObject({ configured: true, value: 4 })
  })

  it("refuses a value outside the key's own schema", async () => {
    const res = await put(KEY, 13, await h.token('accountant'))
    expect(res.statusCode).toBe(400)
  })

  it('answers 404 for a key that is not in the catalog', async () => {
    const res = await put('finance.madeUp', 1, await h.token('accountant'))
    expect(res.statusCode).toBe(404)
  })

  it("refuses an edit without the key's module grant (owner holds accounting vax, no e)", async () => {
    const res = await put(KEY, 1, await h.token('owner'))
    expect(res.statusCode).toBe(403)
  })

  it('hides keys whose module the caller cannot view, and refuses a role that can view none', async () => {
    const tech = await get(await h.token('technician'))
    expect(tech.statusCode).toBe(403)
    const customer = await get(await h.token('customer'))
    expect(customer.statusCode).toBe(403)
  })

  it("never shows one organization's configuration to another", async () => {
    await put(KEY, 7, await h.token('accountant'))
    const other = await h.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const row = ((await get(other)).json() as Rows).rows.find((r) => r.key === KEY)
    expect(row).toMatchObject({ configured: false, value: null })
  })
})
