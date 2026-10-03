/** The organization profile write (BLK-013 wave 2, pack AH): `PATCH
 *  /organization` records the organization's own name and registration
 *  numbers. Proves the format rule, the RBAC refusal, and that one
 *  organization never reaches another's row.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, SEED, type Harness } from './harness'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

type Json = Record<string, unknown>

function call(method: 'GET' | 'PATCH', url: string, bearer: string, body?: unknown) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
    ...(body === undefined ? {} : { payload: body as object }),
  })
}

const other = () => h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JBBBBBBBBBBBBBBBBBBOWNER' })

/* ------------------------------------------------- organization profile */

describe('PATCH /organization', () => {
  it('lets the owner record the VAT and CR numbers, and GET /organization reads them back', async () => {
    const owner = await h.token('owner')
    const res = await call('PATCH', '/organization', owner, { vatNumber: '300000000000003', crNumber: '1010101010' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ vatNumber: '300000000000003', crNumber: '1010101010' })
    const read = (await call('GET', '/organization', owner)).json() as Json
    expect(read).toMatchObject({ vatNumber: '300000000000003', crNumber: '1010101010' })
  })

  it('refuses a malformed VAT number rather than stamping it on invoices', async () => {
    const res = await call('PATCH', '/organization', await h.token('owner'), { vatNumber: '12345' })
    expect(res.statusCode).toBe(400)
  })

  it('refuses a branch manager (admin view only) and a technician', async () => {
    expect((await call('PATCH', '/organization', await h.token('manager'), { name: 'X' })).statusCode).toBe(403)
    expect((await call('PATCH', '/organization', await h.token('technician'), { name: 'X' })).statusCode).toBe(403)
  })

  it('changes only the caller’s own organization', async () => {
    const before = (await call('GET', '/organization', await other())).json() as Json
    await call('PATCH', '/organization', await h.token('owner'), { name: 'Renamed Workshop' })
    const after = (await call('GET', '/organization', await other())).json() as Json
    expect(after.name).toBe(before.name)
  })
})
