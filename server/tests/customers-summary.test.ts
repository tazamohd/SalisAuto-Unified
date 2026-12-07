/** `GET /customers/reports/summary` (live-audit B7).
 *
 *  The `/customers` screen used to learn its three figures — all, individual,
 *  fleet — by firing one `pageSize=1` list read per figure. This endpoint
 *  answers them in one filtered-count query; what is asserted here is that the
 *  one answer is the same truth the list reads gave, that it moves when the
 *  production write path files a customer, and that it is tenant-scoped and
 *  permission-gated like the rows it counts.
 *
 *  The seeded database already holds customers, so every assertion is written
 *  against the *delta* this test creates rather than a fixed total.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let owner: string

interface Summary {
  total: number
  individual: number
  fleet: number
}

function req(method: 'GET' | 'POST' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function summary(bearer: string): Promise<Summary> {
  const response = await req('GET', '/customers/reports/summary', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Summary
}

async function fileCustomer(customer: { name: string; phone: string; type?: 'individual' | 'fleet' }): Promise<string> {
  const response = await req('POST', '/customers', owner, customer)
  expect(response.statusCode, response.body).toBe(201)
  return (response.json() as { _id: string })._id
}

beforeAll(async () => {
  harness = await startHarness()
  owner = await harness.token('owner', { sub: '01JCUSTSUMMARYOWNER0000001' })
})

afterAll(async () => {
  await harness?.close()
})

describe('customer registry summary', () => {
  it('partitions the registry completely: every customer is individual or fleet', async () => {
    const body = await summary(owner)
    expect(body.total).toBeGreaterThan(0)
    expect(body.individual + body.fleet).toBe(body.total)
  })

  it('counts a filed customer under its own type, through the production write path', async () => {
    const before = await summary(owner)

    await fileCustomer({ name: 'Hamad Al-Shammari', phone: '+966 55 913 7301' })
    await fileCustomer({ name: 'Najd Logistics Co', phone: '+966 55 913 7302', type: 'fleet' })

    const after = await summary(owner)
    expect(after.total).toBe(before.total + 2)
    expect(after.individual).toBe(before.individual + 1)
    expect(after.fleet).toBe(before.fleet + 1)
  })

  it('stops counting a deleted customer', async () => {
    const before = await summary(owner)
    const id = await fileCustomer({ name: 'Soon Deleted', phone: '+966 55 913 7303' })
    const deleted = await req('DELETE', `/customers/${id}`, owner)
    expect(deleted.statusCode, deleted.body).toBe(204)

    const after = await summary(owner)
    expect(after.total).toBe(before.total)
    expect(after.individual).toBe(before.individual)
  })

  it('is tenant-scoped: a neighbour org never sees this org’s customers in its counts', async () => {
    const neighbour = await harness.token('owner', {
      sub: '01JCUSTSUMMARYNEIGHBOUR001',
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const theirsBefore = await summary(neighbour)

    await fileCustomer({ name: 'Main Org Only', phone: '+966 55 913 7304' })

    const theirsAfter = await summary(neighbour)
    expect(theirsAfter).toEqual(theirsBefore)
  })

  it('is refused to a role without customers:v', async () => {
    const qc = await harness.token('qc', { sub: '01JCUSTSUMMARYQCUSER000001' })
    const response = await req('GET', '/customers/reports/summary', qc)
    expect(response.statusCode).toBe(403)
  })

  /** P0-2: the summary honours the technician's own scope exactly as the list
   *  does. Before this, the aggregate skipped `ownScopeNarrow`'s predicate and
   *  handed a technician the branch-wide totals the list would never show. */
  it('counts only assigned-job customers for an own-scope technician', async () => {
    const technician = await harness.token('technician', { sub: SEED.techUserId })

    const mineBefore = await summary(technician)
    const branchBefore = await summary(owner)
    expect(mineBefore.total, 'the seeded assigned job names a customer').toBeGreaterThan(0)
    expect(mineBefore.individual + mineBefore.fleet).toBe(mineBefore.total)

    /* A customer with no job card assigned to this technician. */
    await fileCustomer({ name: 'Unrelated To Saeed', phone: '+966 55 913 7305' })

    const mineAfter = await summary(technician)
    const branchAfter = await summary(owner)
    expect(mineAfter, 'an unrelated customer never moves the technician’s summary').toEqual(mineBefore)
    expect(branchAfter.total).toBe(branchBefore.total + 1)
    expect(mineAfter.total, 'the technician’s count is narrower than the branch’s').toBeLessThan(branchAfter.total)
  })
})
