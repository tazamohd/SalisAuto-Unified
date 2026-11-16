/** MVP-14 / BLK-013 — the workflow-definitions collection the Workflow Builder
 *  persists through.
 *
 *  `workflowDefinitions` is writable through the generic router with the usual
 *  guarantees: RBAC (`ai:c/e/d`), tenant RLS, audit, optimistic concurrency.
 *  The persistence contract this file pins is the one the screen depends on —
 *  a definition created with a step sequence round-trips its JSON exactly, so
 *  a workflow built in the UI survives a reload.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('workflowDefinitions — writable collection, tenant-scoped', () => {
  it('lists the seeded definitions for the tenant', async () => {
    const owner = await harness.token('owner')
    const listed = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/workflow-definitions?pageSize=50',
      ...json(owner),
    })
    expect(listed.statusCode, listed.body).toBe(200)
    const body = listed.json() as { rows: { name: string; status: string }[]; page: { total: number } }
    expect(body.page.total).toBe(2)
    expect(body.rows.some((r) => r.name === 'Job Card Lifecycle')).toBe(true)
    expect(body.rows.some((r) => r.status === 'Draft')).toBe(true)
  })

  it('creates a workflow, defaults to draft with no steps, and reads it back', async () => {
    const owner = await harness.token('owner')
    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/workflow-definitions',
      ...json(owner, { name: 'Customer Onboarding', description: 'Registration and vehicle setup' }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as {
      _id: string
      _version: number
      name: string
      desc: string
      status: string
      definition: Record<string, unknown>
    }
    expect(row.name).toBe('Customer Onboarding')
    /* The writer defaults the status and the step sequence, so a definition is
     *  never half-born. */
    expect(row.status).toBe('Draft')
    expect(row.definition).toEqual({})

    const fetched = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/workflow-definitions/${row._id}`,
      ...json(owner),
    })
    expect(fetched.statusCode).toBe(200)
  })

  it('persists a step sequence as JSON and returns it exactly — the survives-reload contract', async () => {
    const owner = await harness.token('owner')
    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/workflow-definitions',
      ...json(owner, {
        name: 'Invoice Approval',
        description: 'Invoice creation, review, and approval',
        status: 'Active',
        definition: {
          steps: [
            { icon: 'FileText', label: 'Create' },
            { icon: 'Eye', label: 'Review' },
            { icon: 'Check', label: 'Approve' },
          ],
        },
      }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as {
      _id: string
      _version: number
      definition: { steps: { icon: string; label: string }[] }
    }
    expect(row.definition.steps.map((s) => s.label)).toEqual(['Create', 'Review', 'Approve'])

    /* An edit adds a step and claims the row by version; the read-back shows
     *  the edited sequence, not the created one. */
    const patched = await harness.app.inject({
      method: 'PATCH',
      url: `/api/v1/workflow-definitions/${row._id}`,
      ...json(owner, {
        definition: {
          steps: [...row.definition.steps, { icon: 'Send', label: 'Send' }],
        },
      }),
    })
    expect(patched.statusCode, patched.body).toBe(200)
    const updated = patched.json() as {
      _version: number
      definition: { steps: { label: string }[] }
    }
    expect(updated._version).toBe(row._version + 1)
    expect(updated.definition.steps.map((s) => s.label)).toEqual(['Create', 'Review', 'Approve', 'Send'])

    /* The reload itself: a fresh read of the same id serves the saved shape. */
    const reread = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/workflow-definitions/${row._id}`,
      ...json(owner),
    })
    expect((reread.json() as { definition: { steps: { label: string }[] } }).definition.steps).toHaveLength(4)

    const removed = await harness.app.inject({
      method: 'DELETE',
      url: `/api/v1/workflow-definitions/${row._id}`,
      ...json(owner),
    })
    expect(removed.statusCode).toBe(204)
  })

  it('refuses a create from a role without the ai create grant', async () => {
    /* Advisor holds ai `v` only — view, not create. */
    const advisor = await harness.token('advisor')
    const refused = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/workflow-definitions',
      ...json(advisor, { name: 'Nope' }),
    })
    expect(refused.statusCode).toBe(403)
  })

  it('refuses an empty name rather than storing a nameless workflow', async () => {
    const owner = await harness.token('owner')
    const refused = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/workflow-definitions',
      ...json(owner, { name: '' }),
    })
    /* The generic router answers a body its schema refuses with 400 and the
     *  offending field named. */
    expect(refused.statusCode).toBe(400)
    const body = refused.json() as { error: { field?: string } }
    expect(body.error.field).toBe('name')
  })

  it('never lists another tenant’s workflow definitions', async () => {
    const owner = await harness.token('owner')
    await harness.app.inject({
      method: 'POST',
      url: '/api/v1/workflow-definitions',
      ...json(owner, { name: 'Ours only' }),
    })

    const neighbour = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const listed = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/workflow-definitions?pageSize=50',
      ...json(neighbour),
    })
    expect(listed.statusCode).toBe(200)
    /* The neighbour seed carries no workflow definitions; ours never leak in. */
    expect((listed.json() as { page: { total: number } }).page.total).toBe(0)
  })
})
