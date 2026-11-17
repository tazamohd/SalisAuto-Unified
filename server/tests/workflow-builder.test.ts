/** MVP-14 / BLK-013 — authoring through the `workflow-builder` collection.
 *
 *  The Workflow Builder screen persists what it builds through the existing
 *  `/workflow-builder` collection (`registry.ts`, `writers.ts`): writable,
 *  tenant-scoped, owner-only (`aiadmin`), audited, version-checked and not
 *  deletable — a definition a run has walked is referenced by that run, so
 *  `archived` is how one is retired. This file pins the authoring contract
 *  the screen depends on: what it creates comes back as a draft with its
 *  steps exactly as sent, an edit survives a reload, and nobody outside the
 *  tenant or below the grant sees or writes one.
 *
 *  It replaces a suite written against a `/workflow-definitions` collection
 *  with a different shape (`name`, `definition`, deletable) that was never
 *  built; the collection that exists, and that the runner walks, is this one.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { IF_MATCH_VERSION_HEADER } from '@salis/contract'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function call(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  token: string,
  payload?: unknown,
  version?: number,
) {
  const res = await harness.app.inject({
    method,
    url: `/api/v1${path}`,
    headers: {
      authorization: `Bearer ${token}`,
      ...(version === undefined ? {} : { [IF_MATCH_VERSION_HEADER]: String(version) }),
    },
    ...(payload === undefined ? {} : { payload: payload as Record<string, unknown> }),
  })
  return { status: res.statusCode, body: (res.body ? res.json() : null) as any }
}

const TWO_STEPS = [
  { key: 'dept', title: 'Department sign-off', titleAr: 'اعتماد القسم', approverRole: 'procurement' },
  { key: 'finance', title: 'Finance sign-off', approverRole: 'accountant' },
]

const idOf = (row: { _id?: string; id?: string }) => (row._id ?? row.id) as string

describe('workflow-builder — authoring through the collection', () => {
  it('creates a definition as a draft and returns its steps exactly as sent', async () => {
    const owner = await harness.token('owner')
    const created = await call('POST', '/workflow-builder', owner, {
      title: 'Parts approval',
      nameAr: 'اعتماد القطع',
      description: 'Two signatures before a requisition is approved',
      steps: TWO_STEPS,
      /* Status is not part of a create: a new chain is always a draft. */
      status: 'active',
    })
    expect(created.status, JSON.stringify(created.body)).toBe(201)
    expect(created.body.title).toBe('Parts approval')
    expect(created.body.nameAr).toBe('اعتماد القطع')
    expect(created.body.status).toBe('draft')
    expect(created.body.steps).toEqual(TWO_STEPS)
    expect(created.body.stepCount).toBe(2)
    /* No subject yet, so the screen is told it will not run, and why. */
    expect(created.body.runnable).toBe(false)
    expect(created.body.notRunnableReason).toMatch(/applies to/i)
  })

  it('saves an edited step sequence and serves it on the next read — the survives-reload contract', async () => {
    const owner = await harness.token('owner')
    const created = await call('POST', '/workflow-builder', owner, { title: 'Reload check', steps: TWO_STEPS })
    expect(created.status, JSON.stringify(created.body)).toBe(201)
    const id = idOf(created.body)

    const edited = [...TWO_STEPS, { key: 'owner', title: 'Owner sign-off', approverRole: 'owner' }]
    const patched = await call('PATCH', `/workflow-builder/${id}`, owner, { steps: edited, appliesTo: 'requisition' }, created.body._version)
    expect(patched.status, JSON.stringify(patched.body)).toBe(200)
    expect(patched.body._version).toBe(created.body._version + 1)

    const reread = await call('GET', `/workflow-builder/${id}`, owner)
    expect(reread.status).toBe(200)
    expect(reread.body.steps.map((s: { key: string }) => s.key)).toEqual(['dept', 'finance', 'owner'])
    expect(reread.body.appliesTo).toBe('requisition')
    expect(reread.body.runnable).toBe(true)
  })

  it('refuses an edit made against a stale version', async () => {
    const owner = await harness.token('owner')
    const created = await call('POST', '/workflow-builder', owner, { title: 'Stale edit', steps: TWO_STEPS })
    const id = idOf(created.body)
    const first = await call('PATCH', `/workflow-builder/${id}`, owner, { title: 'First edit' }, created.body._version)
    expect(first.status, JSON.stringify(first.body)).toBe(200)
    const second = await call('PATCH', `/workflow-builder/${id}`, owner, { title: 'Second edit' }, created.body._version)
    expect(second.status).toBe(409)
    expect((await call('GET', `/workflow-builder/${id}`, owner)).body.title).toBe('First edit')
  })

  it('refuses a nameless workflow and a chain with no steps', async () => {
    const owner = await harness.token('owner')
    const nameless = await call('POST', '/workflow-builder', owner, { title: '', steps: TWO_STEPS })
    expect(nameless.status).toBe(400)
    const empty = await call('POST', '/workflow-builder', owner, { title: 'No steps', steps: [] })
    expect(empty.status).toBe(400)
  })

  it('refuses two steps that share a key', async () => {
    const owner = await harness.token('owner')
    const twice = await call('POST', '/workflow-builder', owner, {
      title: 'Same key twice',
      steps: [
        { key: 'sign', title: 'First', approverRole: 'owner' },
        { key: 'sign', title: 'Second', approverRole: 'accountant' },
      ],
    })
    expect(twice.status).toBe(400)
  })

  it('lets only a role holding the aiadmin create grant author one', async () => {
    for (const role of ['manager', 'advisor', 'accountant'] as const) {
      const token = await harness.token(role)
      const refused = await call('POST', '/workflow-builder', token, { title: 'Nope', steps: TWO_STEPS })
      expect(refused.status, role).toBe(403)
    }
  })

  it('is not deletable: archiving is how a chain is retired', async () => {
    const owner = await harness.token('owner')
    const created = await call('POST', '/workflow-builder', owner, { title: 'Retire me', steps: TWO_STEPS })
    const id = idOf(created.body)
    const removed = await call('DELETE', `/workflow-builder/${id}`, owner)
    /* The router registers no DELETE route for a non-deletable collection. */
    expect(removed.status, JSON.stringify(removed.body)).toBe(404)
    expect(removed.body.error.message).toBe('No such endpoint.')
    expect((await call('GET', `/workflow-builder/${id}`, owner)).status).toBe(200)

    const archived = await call('PATCH', `/workflow-builder/${id}`, owner, { status: 'archived' }, created.body._version)
    expect(archived.status, JSON.stringify(archived.body)).toBe(200)
    expect(archived.body.status).toBe('archived')
  })

  it('never lists another tenant’s definitions', async () => {
    const owner = await harness.token('owner')
    const ours = await call('POST', '/workflow-builder', owner, { title: 'Ours only', steps: TWO_STEPS })
    expect(ours.status).toBe(201)

    const neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const listed = await call('GET', '/workflow-builder?pageSize=100', neighbour)
    expect(listed.status).toBe(200)
    const titles = (listed.body.rows as { title: string }[]).map((r) => r.title)
    expect(titles).not.toContain('Ours only')
    expect((await call('GET', `/workflow-builder/${idOf(ours.body)}`, neighbour)).status).toBe(404)
  })
})
