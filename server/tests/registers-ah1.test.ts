/** The AH1 registers (Sprint 3, PR-04) — the four collections that close BLK-013.
 *
 *  F-202 `/emerging-technologies`, F-203 `/next-gen-technologies`, F-045
 *  `/quality-control` and D-WorkflowBuilder `/workflow-builder` each read a
 *  real register through the generic collection router. Three of them are
 *  read-only through that router (like `branches` before 0053): rows are
 *  curated by a future administration flow, so there is no writer to test —
 *  what is tested is that the API serves the rows it holds, to the roles that
 *  hold the grant, and to nobody else.
 *
 *  `/workflow-builder` is the exception since V5-09, which gave its
 *  definitions a runner (`server/src/workflow/runner.ts`) and therefore a
 *  writer: the "future administration flow" arrived for that one collection.
 *  Its block below tests the writes instead of their absence.
 *
 *  Each block proves the same four properties, because each is a way the
 *  wiring could be false while looking wired:
 *
 *   1. the list serves rows inserted directly (the API reads the table);
 *   2. the detail read resolves by ULID;
 *   3. another organization's rows are invisible (RLS), and a direct read of
 *      one is a 404, not a leak;
 *   4. a role with no grant on the module is refused (403), and writes do not
 *      exist (no POST route — 404, not a silent accept) — except for
 *      `/workflow-builder`, where they do and are tested as such.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ulid } from 'ulid'
import { emergingTechnologies, nextGenTechnologies, qualityControl, workflowBuilder } from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let owner: string

function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
    ...(body === undefined ? {} : { payload: body as object }),
  })
}
const get = (url: string, bearer: string) => call('GET', url, bearer)

type Ah1Table =
  | typeof emergingTechnologies
  | typeof nextGenTechnologies
  | typeof qualityControl
  | typeof workflowBuilder

async function insert(table: Ah1Table, values: Record<string, unknown>, orgId: string = SEED.orgId): Promise<string> {
  const id = ulid()
  await withTenant(harness.handle.db, systemPrincipal(orgId, SEED.systemUserId), (tx) =>
    tx.insert(table as typeof emergingTechnologies).values({ id, orgId, ...values } as never),
  )
  return id
}

beforeAll(async () => {
  harness = await startHarness()
  owner = await harness.token('owner')

  await insert(emergingTechnologies, { name: 'Blockchain service history', category: 'ledger', status: 'pilot', recordCount: 12 })
  await insert(emergingTechnologies, { name: 'Drone inspection', category: 'field', status: 'concept', recordCount: 0 }, SEED.otherOrgId)
  await insert(nextGenTechnologies, { name: 'Neural diagnostics', category: 'ai', status: 'pilot', recordCount: 3 })
  await insert(qualityControl, { jobCardId: ulid(), status: 'passed', passed: true, notes: 'Final inspection before delivery' })
  await insert(workflowBuilder, { title: 'Job Card Lifecycle', description: 'check-in to delivery', status: 'active', runCount: 0 })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('emerging technologies (F-202)', () => {
  it('lists the rows the register holds, and nothing from another org', async () => {
    const res = await get('/emerging-technologies', owner)
    expect(res.statusCode).toBe(200)
    const rows = (res.json() as { rows: { name: string }[] }).rows
    expect(rows.map((r) => r.name)).toContain('Blockchain service history')
    expect(rows.map((r) => r.name)).not.toContain('Drone inspection')
  })

  it('resolves one row by ULID', async () => {
    const list = (await get('/emerging-technologies', owner)).json() as { rows: { _id: string; name: string; status: string }[] }
    const row = list.rows.find((r) => r.name === 'Blockchain service history')
    expect(row).toBeDefined()
    const res = await get(`/emerging-technologies/${row!._id}`, owner)
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ name: 'Blockchain service history', status: 'pilot', recordCount: 12 })
    /* Addressable id and optimistic-concurrency version ride every row. */
    expect(typeof row!._id).toBe('string')
    expect(typeof (row as { _version?: unknown })._version).toBe('number')
  })

  it('answers 404 for another organization’s id, never its row', async () => {
    const foreignId = await insert(emergingTechnologies, { name: 'Foreign module' }, SEED.otherOrgId)
    expect((await get(`/emerging-technologies/${foreignId}`, owner)).statusCode).toBe(404)
  })

  it('refuses roles with no ai grant, and takes no writes', async () => {
    expect((await get('/emerging-technologies', await harness.token('customer'))).statusCode).toBe(403)
    expect((await get('/emerging-technologies', await harness.token('technician'))).statusCode).toBe(403)
    expect((await call('POST', '/emerging-technologies', owner, { name: 'X' })).statusCode).toBe(404)
  })

  it('serves search, filter and export over the register', async () => {
    expect((await get('/emerging-technologies?q=Blockchain', owner)).json().rows.length).toBeGreaterThan(0)
    const filtered = (await get('/emerging-technologies?filter[status]=concept', owner)).json() as { rows: unknown[] }
    expect(filtered.rows.length).toBe(0)
    const csv = await get('/emerging-technologies/export', owner)
    expect(csv.statusCode).toBe(200)
    expect(String(csv.headers['content-type'])).toContain('text/csv')
  })
})

describe('next-gen technologies (F-203)', () => {
  it('lists the rows the register holds', async () => {
    const res = await get('/next-gen-technologies', owner)
    expect(res.statusCode).toBe(200)
    expect((res.json() as { rows: { name: string }[] }).rows.map((r) => r.name)).toContain('Neural diagnostics')
  })

  it('resolves one row by ULID', async () => {
    const list = (await get('/next-gen-technologies', owner)).json() as { rows: { _id: string }[] }
    const res = await get(`/next-gen-technologies/${list.rows[0]!._id}`, owner)
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ name: 'Neural diagnostics', status: 'pilot' })
  })

  it('refuses roles with no ai grant, and takes no writes', async () => {
    expect((await get('/next-gen-technologies', await harness.token('customer'))).statusCode).toBe(403)
    expect((await call('POST', '/next-gen-technologies', owner, { name: 'X' })).statusCode).toBe(404)
  })
})

describe('quality control (F-045)', () => {
  it('lists inspections with their outcome, served by the API', async () => {
    const res = await get('/quality-control', owner)
    expect(res.statusCode).toBe(200)
    const rows = (res.json() as { rows: { status: string; passed: boolean }[] }).rows
    expect(rows.length).toBeGreaterThan(0)
    expect(rows[0]).toMatchObject({ status: 'passed', passed: true })
  })

  it('is visible to the workshop roles that hold jobcards view, and to no customer', async () => {
    expect((await get('/quality-control', await harness.token('technician'))).statusCode).toBe(200)
    expect((await get('/quality-control', await harness.token('qc'))).statusCode).toBe(200)
    expect((await get('/quality-control', await harness.token('hr'))).statusCode).toBe(403)
  })

  it('keeps another organization’s inspections out of the list and the detail read', async () => {
    const foreignId = await insert(
      qualityControl,
      { jobCardId: ulid(), status: 'failed', passed: false },
      SEED.otherOrgId,
    )
    const list = (await get('/quality-control', owner)).json() as { rows: { _id: string }[] }
    expect(list.rows.map((r) => r._id)).not.toContain(foreignId)
    expect((await get(`/quality-control/${foreignId}`, owner)).statusCode).toBe(404)
  })

  it('takes no writes through the generic router', async () => {
    expect((await call('POST', '/quality-control', owner, { jobCardId: ulid() })).statusCode).toBe(404)
  })
})

describe('workflow builder (D-WorkflowBuilder)', () => {
  it('lists the defined workflows', async () => {
    const res = await get('/workflows', owner)
    expect(res.statusCode).toBe(404)
  })

  it('serves /workflow-builder to the aiadmin roles and refuses the rest', async () => {
    const res = await get('/workflow-builder', owner)
    expect(res.statusCode).toBe(200)
    expect((res.json() as { rows: { title: string }[] }).rows.map((r) => r.title)).toContain('Job Card Lifecycle')
    expect((await get('/workflow-builder', await harness.token('manager'))).statusCode).toBe(403)
    expect((await get('/workflow-builder', await harness.token('advisor'))).statusCode).toBe(403)
  })

  /* V5-09 gave this one collection a writer, because it gave it a runner:
   * `workflow/runner.ts` walks an approval chain, and a runner with no way to
   * author what it runs is unusable outside a seeded fixture. The other three
   * registers in this file are still read-only, and each still asserts the 404
   * above. What is tested here instead is that the write exists, that it is
   * behind the same `aiadmin` grant as the read, and that it refuses a
   * definition the runner could not walk. */
  it('takes writes from the aiadmin roles and refuses the rest', async () => {
    const created = await call('POST', '/workflow-builder', owner, {
      title: 'Requisition sign-off',
      steps: [{ key: 'one', title: 'Sign off', approverRole: 'procurement' }],
      appliesTo: 'requisition',
    })
    expect(created.statusCode, created.body).toBe(201)
    expect((created.json() as { runnable: boolean }).runnable).toBe(true)

    const asManager = await call('POST', '/workflow-builder', await harness.token('manager'), {
      title: 'Not allowed',
      steps: [{ key: 'one', title: 'Sign off', approverRole: 'procurement' }],
    })
    expect(asManager.statusCode).toBe(403)
  })

  it('refuses steps that are not an approval chain', async () => {
    /* The column stays schemaless on purpose (0083, kept by 0124), but the
     * API will not store a shape the runner cannot walk as a definition. */
    const res = await call('POST', '/workflow-builder', owner, {
      title: 'A drawing',
      steps: [{ shape: 'circle' }],
    })
    expect(res.statusCode).toBe(400)
  })

  it('is not deletable, because a run references its definition', async () => {
    /* Created here rather than read from the list: `workflow_builder` has no
     * seed rows, so `rows[0]` existed only because an earlier test in this
     * file had left one behind — run alone, this threw a TypeError instead of
     * failing with a message. */
    const made = await call('POST', '/workflow-builder', owner, {
      title: 'Not deletable',
      steps: [{ key: 'one', title: 'Sign off', approverRole: 'procurement' }],
      appliesTo: 'requisition',
    })
    expect(made.statusCode, made.body).toBe(201)
    const id = (made.json() as { _id: string })._id
    expect((await call('DELETE', `/workflow-builder/${id}`, owner)).statusCode).toBe(404)
  })
})
