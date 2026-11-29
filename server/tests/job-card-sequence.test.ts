/** Job-card display codes are sequential per tenant (live audit M6/B4,
 *  drizzle/0172).
 *
 *  Every other document the desk prints carries a readable number
 *  (INV-2026-0143, EST-0231, PO-0001); the job card alone was a random hex
 *  fragment (A3F8B2C1). New cards now take JC-0001, JC-0002, … from
 *  `document_sequences` under the `JC` doc_type, period 0 — allocated inside
 *  the creating transaction, so the counter's row lock serialises concurrent
 *  creates. Cards opened before the sequence keep their hex codes: they are
 *  printed on documents and snapshotted into `job_code` columns, so the seeded
 *  rows in these very tests still answer to them (`collections.test.ts` pins
 *  that shape parity).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let owner: string
let neighbour: string

const json = (token: string, body: unknown) => ({
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  payload: body as object,
})

let counter = 0
function createJob(token: string) {
  counter += 1
  return harness.app.inject({
    method: 'POST',
    url: '/api/v1/jobs',
    ...json(token, {
      customerName: `Sequence Customer ${counter}`,
      vehicleLabel: 'Toyota Camry 2022',
      service: 'maintenance',
    }),
  })
}

async function created(token: string): Promise<{ _id: string; id: string }> {
  const response = await createJob(token)
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as { _id: string; id: string }
}

/** The numeric suffix of a flat JC code, asserting its shape on the way. */
function suffixOf(code: string): number {
  const match = /^JC-(\d{4,})$/.exec(code)
  expect(match, code).not.toBeNull()
  return Number(match![1])
}

beforeAll(async () => {
  harness = await startHarness()
  owner = await harness.token('owner')
  neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('job-card codes are a per-tenant sequence (M6/B4)', () => {
  it('starts each tenant at JC-0001 — the series is the organization’s own', async () => {
    /* The seeded cards carry the legacy hex codes, which the resync ignores
     * (they do not match ^JC-), so both tenants start at 1 despite having
     * seeded cards on the board. */
    const first = await created(owner)
    expect(first.id).toBe('JC-0001')
    const second = await created(owner)
    expect(second.id).toBe('JC-0002')

    /* The neighbouring organization gets its own JC-0001, not JC-0003: the
     * counter row is keyed by org, and one tenant's volume is not readable
     * from another's numbers. */
    const foreign = await created(neighbour)
    expect(foreign.id).toBe('JC-0001')
  })

  it('keeps every code distinct and gapless under parallel creates', async () => {
    const N = 8
    const responses = await Promise.all(Array.from({ length: N }, () => createJob(owner)))
    for (const r of responses) expect(r.statusCode, r.body).toBe(201)

    const numbers = responses.map((r) => suffixOf((r.json() as { id: string }).id))
    expect(new Set(numbers).size).toBe(N)
    /* Gapless among the committed: nothing else allocated JC meanwhile. */
    expect(Math.max(...numbers) - Math.min(...numbers)).toBe(N - 1)
  })

  it('continues above a JC code written outside the generator after a resync', async () => {
    /* An import or a restored dump may carry JC codes the counter never saw;
     * 0172's resync teaches the counter the prefix so the series continues
     * above them instead of reissuing one into the (org_id, code) index. */
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`
        insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label,
                               service, status, stage, priority)
        values ('01TESTJCSEQUENCERAWJOB0900', ${SEED.orgId}, ${SEED.mainBranchId},
                'JC-0900', 'Imported', 'Imported Vehicle', 'maintenance', 'pending', 'checkin', 'medium')`)
      await tx.execute(sql`select document_sequences_resync()`)
    })
    const next = await created(owner)
    expect(suffixOf(next.id)).toBe(901)
  })

  it('leaves the seeded legacy hex codes exactly as they were', async () => {
    const list = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/jobs?pageSize=100',
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(list.statusCode, list.body).toBe(200)
    const ids = (list.json() as { rows: { id: string }[] }).rows.map((r) => r.id)
    /* The design's first card still answers to its printed code… */
    expect(ids).toContain('A3F8B2C1')
    /* …beside the new series, under one unique index — the shapes cannot
     * collide because a generated JC code always matches ^JC-\d+ and a legacy
     * code never does. */
    expect(ids.filter((id) => /^JC-\d{4,}$/.test(id)).length).toBeGreaterThan(0)
  })
})
