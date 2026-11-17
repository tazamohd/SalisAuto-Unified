/** MVP-14 / BLK-013: the workflow definitions the Workflow Builder persists
 *  through.
 *
 *  The definitions live in the `workflowBuilder` collection
 *  (`/api/v1/workflow-builder`, `workflow_builder`, 0058 and 0124). It is
 *  writable through the generic router with the usual guarantees: RBAC
 *  (`aiadmin`), tenant RLS, audit and optimistic concurrency. This file
 *  originally targeted a separate `workflowDefinitions` collection that was
 *  never built. It now pins the same contract on the store that exists,
 *  rather than adding a second store for the same thing:
 *  - the tenant's definitions are listed;
 *  - a new definition is born a draft and reads back;
 *  - its step sequence round-trips exactly through an edit and a reload;
 *  - a role without the grant cannot create one;
 *  - an empty title is refused by field;
 *  - another tenant never sees ours.
 *
 *  Steps here are approval chains (`workflowSteps` in the contract), the one
 *  shape the runner walks. The original file stored icon and label pairs, a
 *  shape this API refuses.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ulid } from 'ulid'
import { workflowBuilder } from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

const step = (key: string, title: string) => ({ key, title, approverRole: 'procurement' })

type Definition = {
  _id: string
  _version: number
  title: string
  description: string
  status: string
  steps: { key: string; title: string }[]
}

/** `workflow_builder` has no seed rows, so the tenant's definitions are put
 *  there directly, the way an earlier release left them. */
async function seedDefinition(values: Record<string, unknown>, orgId: string = SEED.orgId): Promise<void> {
  await withTenant(harness.handle.db, systemPrincipal(orgId, SEED.systemUserId), (tx) =>
    tx.insert(workflowBuilder).values({ id: ulid(), orgId, ...values } as never),
  )
}

beforeAll(async () => {
  harness = await startHarness()
  await seedDefinition({ title: 'Job Card Lifecycle', description: 'Full job card workflow from check-in to delivery', status: 'active' })
  await seedDefinition({ title: 'Parts Requisition', description: 'Request, approve, order', status: 'draft' })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('workflow definitions (workflowBuilder): writable collection, tenant-scoped', () => {
  it('lists the definitions the tenant holds', async () => {
    const owner = await harness.token('owner')
    const listed = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/workflow-builder?pageSize=50',
      ...json(owner),
    })
    expect(listed.statusCode, listed.body).toBe(200)
    const body = listed.json() as { rows: { title: string; status: string }[]; page: { total: number } }
    expect(body.page.total).toBe(2)
    expect(body.rows.some((r) => r.title === 'Job Card Lifecycle')).toBe(true)
    expect(body.rows.some((r) => r.status === 'draft')).toBe(true)
  })

  it('creates a workflow, born a draft whatever the body says, and reads it back', async () => {
    const owner = await harness.token('owner')
    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/workflow-builder',
      ...json(owner, {
        title: 'Customer Onboarding',
        description: 'Registration and vehicle setup',
        steps: [step('review', 'Review')],
      }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as Definition
    expect(row.title).toBe('Customer Onboarding')
    /* The writer owns the status: a definition is never born active. */
    expect(row.status).toBe('draft')

    const fetched = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/workflow-builder/${row._id}`,
      ...json(owner),
    })
    expect(fetched.statusCode).toBe(200)
    expect((fetched.json() as Definition).title).toBe('Customer Onboarding')
  })

  it('persists a step sequence as JSON and returns it exactly: the survives-reload contract', async () => {
    const owner = await harness.token('owner')
    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/workflow-builder',
      ...json(owner, {
        title: 'Invoice Approval',
        description: 'Invoice creation, review, and approval',
        steps: [step('create', 'Create'), step('review', 'Review'), step('approve', 'Approve')],
      }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as Definition
    expect(row.steps.map((s) => s.title)).toEqual(['Create', 'Review', 'Approve'])

    /* An edit adds a step and claims the row by version; the read-back shows
     * the edited sequence, not the created one. */
    const edit = json(owner, { steps: [...row.steps, step('send', 'Send')] })
    const patched = await harness.app.inject({
      method: 'PATCH',
      url: `/api/v1/workflow-builder/${row._id}`,
      ...edit,
      headers: { ...edit.headers, 'if-match-version': String(row._version) },
    })
    expect(patched.statusCode, patched.body).toBe(200)
    const updated = patched.json() as Definition
    expect(updated._version).toBe(row._version + 1)
    expect(updated.steps.map((s) => s.title)).toEqual(['Create', 'Review', 'Approve', 'Send'])

    /* The reload itself: a fresh read of the same id serves the saved shape. */
    const reread = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/workflow-builder/${row._id}`,
      ...json(owner),
    })
    expect((reread.json() as Definition).steps.map((s) => s.key)).toEqual(['create', 'review', 'approve', 'send'])
  })

  it('refuses a create from a role without the aiadmin create grant', async () => {
    /* Advisor holds no aiadmin grant at all. */
    const advisor = await harness.token('advisor')
    const refused = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/workflow-builder',
      ...json(advisor, { title: 'Nope', steps: [step('one', 'One')] }),
    })
    expect(refused.statusCode).toBe(403)
  })

  it('refuses an empty title rather than storing a nameless workflow', async () => {
    const owner = await harness.token('owner')
    const refused = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/workflow-builder',
      ...json(owner, { title: '', steps: [step('one', 'One')] }),
    })
    /* The generic router answers a body its schema refuses with 400 and the
     * offending field named. */
    expect(refused.statusCode).toBe(400)
    const body = refused.json() as { error: { field?: string } }
    expect(body.error.field).toBe('title')
  })

  it('never lists another tenant’s workflow definitions', async () => {
    const owner = await harness.token('owner')
    const ours = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/workflow-builder',
      ...json(owner, { title: 'Ours only', steps: [step('one', 'One')] }),
    })
    expect(ours.statusCode, ours.body).toBe(201)

    const neighbour = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const listed = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/workflow-builder?pageSize=50',
      ...json(neighbour),
    })
    expect(listed.statusCode).toBe(200)
    /* The neighbour holds no workflow definitions; ours never leak in. */
    expect((listed.json() as { page: { total: number } }).page.total).toBe(0)
  })
})
