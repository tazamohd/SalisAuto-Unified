/** The workflow runner (V5-09, `drizzle/0124_workflow_runs.sql`).
 *
 *  What is pinned:
 *   - **the default path is unchanged**: with no active chain, a requisition is
 *     approved in one step exactly as before, and every response says
 *     `workflow: null`. This is the assertion that makes the feature safe to
 *     land, so it comes first;
 *   - a chain is opt-in and only runs when it is `active` and the runner can
 *     read it — a definition that is a drawing rather than an approval chain is
 *     refused at activation, not discovered at the first submission;
 *   - submitting starts a run, writes the whole chain as pending steps, and
 *     increments the definition's `run_count` — the figure 0083 left at 0
 *     because nothing could run;
 *   - a step is decided only by the role it names, and a chain never relaxes
 *     the two checks the single-step approval already made: the role's SAR
 *     ceiling against the amount, and the raiser may not approve;
 *   - mid-chain the requisition stays `submitted` — a request that has cleared
 *     one of two signatures is not approved — and the final step is what flips
 *     it;
 *   - a rejection settles the run wherever it had reached and marks the
 *     untouched steps `skipped`, rather than leaving them pending forever;
 *   - the run walks the chain it started on: editing the definition mid-run
 *     changes neither the steps being walked nor the amount the ceiling was
 *     judged against;
 *   - the approval queue never offers a button the server would refuse — a
 *     caller who is not the current step's approver gets `canApprove: false`;
 *   - another organization sees none of it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { IF_MATCH_VERSION_HEADER } from '@salis/contract'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

const auth = (token: string) => ({ authorization: `Bearer ${token}` })

/** `version` is the row's expected version for an optimistic-concurrency
 *  write. It travels as the `if-match-version` header, which is how the
 *  generic collection router takes it: both `version` and `_version` in the
 *  body are server-owned keys and are refused outright. */
async function call(
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  token: string,
  payload?: unknown,
  version?: number,
) {
  const res = await h.app.inject({
    method,
    url: `/api/v1${path}`,
    headers: {
      ...auth(token),
      ...(version === undefined ? {} : { [IF_MATCH_VERSION_HEADER]: String(version) }),
    },
    ...(payload === undefined ? {} : { payload: payload as Record<string, unknown> }),
  })
  return { status: res.statusCode, body: res.json() as any }
}

/** A second accountant, so a chain naming one role twice can be completed by
 *  two different people — the same fixed id `budgets.test.ts` uses. */
const ACCOUNTANT_B = '01JACCOUNTANTBBBBBBBBBBBB2'

/** 1,000 SAR — under every ceiling the chains below name, so a refusal in
 *  these tests is never an accident of the amount. */
const LINES = [{ description: 'Brake pads', qty: 2, estUnitPriceHalalas: 500_00 }]

/** A requisition raised and submitted by the owner, so the two approver roles
 *  in the chains below are never also the raiser (which segregation of duties
 *  would refuse for a reason unrelated to the step being tested). */
async function raiseAndSubmit(): Promise<{ id: string; code: string; submit: any }> {
  const owner = await h.token('owner')
  const created = await call('POST', '/procurement/requisitions', owner, {
    requesterName: 'Workshop floor',
    department: 'Service',
    lines: LINES,
  })
  expect(created.status, JSON.stringify(created.body)).toBe(201)
  const id = created.body._id ?? created.body.id
  const submit = await call('POST', `/procurement/requisitions/${id}/submit`, owner)
  expect(submit.status, JSON.stringify(submit.body)).toBe(200)
  return { id, code: created.body.code, submit }
}

/** A two-step chain: the procurement lead, then the accountant. Returns the
 *  definition's id. */
async function activateChain(
  steps: unknown = [
    { key: 'dept', title: 'Department sign-off', approverRole: 'procurement' },
    { key: 'finance', title: 'Finance sign-off', approverRole: 'accountant' },
  ],
): Promise<string> {
  const owner = await h.token('owner')
  const created = await call('POST', '/workflow-builder', owner, {
    title: 'Requisition approval',
    steps,
    appliesTo: 'requisition',
  })
  expect(created.status, JSON.stringify(created.body)).toBe(201)
  const id = created.body._id ?? created.body.id
  const activated = await call(
    'PATCH',
    `/workflow-builder/${id}`,
    owner,
    { status: 'active' },
    created.body._version,
  )
  expect(activated.status, JSON.stringify(activated.body)).toBe(200)
  return id
}

/** Archives every active definition, so a test that wants the unchanged
 *  single-step path is not affected by one an earlier test activated. */
async function deactivateAll(): Promise<void> {
  const owner = await h.token('owner')
  const list = await call('GET', '/workflow-builder', owner)
  for (const row of list.body.rows ?? list.body.data ?? []) {
    if (row.status !== 'active') continue
    await call(
      'PATCH',
      `/workflow-builder/${row._id ?? row.id}`,
      owner,
      { status: 'archived' },
      row._version,
    )
  }
}

describe('with no active chain, approval is exactly what it was', () => {
  it('approves a requisition in one step and reports no workflow', async () => {
    await deactivateAll()
    const { id, submit } = await raiseAndSubmit()
    expect(submit.body.workflow).toBeNull()

    const approved = await call(
      'POST',
      `/procurement/requisitions/${id}/approve`,
      await h.token('procurement'),
    )
    expect(approved.status, JSON.stringify(approved.body)).toBe(200)
    expect(approved.body.status).toBe('approved')
    expect(approved.body.workflow).toBeNull()
  })

  it('still refuses an amount above the approving role ceiling', async () => {
    await deactivateAll()
    const owner = await h.token('owner')
    const created = await call('POST', '/procurement/requisitions', owner, {
      requesterName: 'Workshop floor',
      lines: [{ description: 'Engine', qty: 1, estUnitPriceHalalas: 30_000_00 }],
    })
    const id = created.body._id ?? created.body.id
    await call('POST', `/procurement/requisitions/${id}/submit`, owner)
    /* 30,000 SAR is over the procurement role's 20,000 ceiling: a 403
     * `approval_required`, which is the status this path has always
     * returned — the baseline the chain must not change. */
    const refused = await call(
      'POST',
      `/procurement/requisitions/${id}/approve`,
      await h.token('procurement'),
    )
    expect(refused.status).toBe(403)
    expect(refused.body.error.code).toBe('approval_required')
  })
})

describe('activating a definition', () => {
  it('refuses a definition that does not say what it applies to', async () => {
    const owner = await h.token('owner')
    const created = await call('POST', '/workflow-builder', owner, {
      title: 'Unattached chain',
      steps: [{ key: 'one', title: 'Sign off', approverRole: 'owner' }],
    })
    expect(created.status, JSON.stringify(created.body)).toBe(201)
    const activated = await call(
      'PATCH',
      `/workflow-builder/${created.body._id ?? created.body.id}`,
      owner,
      { status: 'active' },
      created.body._version,
    )
    expect(activated.status).toBe(422)
    expect(JSON.stringify(activated.body)).toMatch(/applies to/i)
  })

  it('refuses steps that are not an approval chain', async () => {
    const owner = await h.token('owner')
    const created = await call('POST', '/workflow-builder', owner, {
      title: 'A drawing',
      /* The shape a canvas might store, which the runner cannot walk. The
       * contract refuses it at the door for a definition sent through the
       * API; 0124 deliberately keeps the column itself schemaless. */
      steps: [{ shape: 'circle', x: 10, y: 20 }],
      appliesTo: 'requisition',
    })
    expect(created.status).toBe(400)
  })

  it('reports an unrunnable definition as not runnable rather than silently idle', async () => {
    const owner = await h.token('owner')
    const created = await call('POST', '/workflow-builder', owner, {
      title: 'Draft with no subject',
      steps: [{ key: 'one', title: 'Sign off', approverRole: 'owner' }],
    })
    const read = await call(
      'GET',
      `/workflow-builder/${created.body._id ?? created.body.id}`,
      owner,
    )
    expect(read.status).toBe(200)
    expect(read.body.runnable).toBe(false)
    expect(read.body.notRunnableReason).toMatch(/applies to/i)
  })

  it('allows only one active definition per subject kind', async () => {
    await deactivateAll()
    await activateChain()
    const owner = await h.token('owner')
    const second = await call('POST', '/workflow-builder', owner, {
      title: 'A competing chain',
      steps: [{ key: 'one', title: 'Sign off', approverRole: 'owner' }],
      appliesTo: 'requisition',
    })
    const activated = await call(
      'PATCH',
      `/workflow-builder/${second.body._id ?? second.body.id}`,
      owner,
      { status: 'active' },
      second.body._version,
    )
    /* Two active chains would make "which one approved this" depend on row
     * order. The writer refuses it by name before the partial unique index
     * would, which is the difference between a message about workflows and
     * the generic "That value is already in use." the raw 23505 produced.
     * Asserted exactly: `>= 400` passed just as happily on a 500, which is
     * the one thing this test exists to catch. */
    expect(activated.status, JSON.stringify(activated.body)).toBe(409)
    expect(activated.body.error.code).toBe('conflict')
    expect(activated.body.error.message).toMatch(/already the active workflow for requisitions/i)
  })
})

describe('a submission starts a run', () => {
  it('writes the whole chain as pending steps and counts the run', async () => {
    await deactivateAll()
    const workflowId = await activateChain()
    const owner = await h.token('owner')
    const before = await call('GET', `/workflow-builder/${workflowId}`, owner)
    expect(before.body.runCount).toBe(0)

    const { submit } = await raiseAndSubmit()
    expect(submit.body.status).toBe('submitted')
    expect(submit.body.workflow).toMatchObject({
      status: 'running',
      pending: true,
      stepCount: 2,
      currentStepNumber: 1,
    })
    expect(submit.body.workflow.steps).toHaveLength(2)
    expect(submit.body.workflow.steps.map((s: any) => s.decision)).toEqual(['pending', 'pending'])
    expect(submit.body.workflow.steps.map((s: any) => s.approverRole)).toEqual([
      'procurement',
      'accountant',
    ])

    const after = await call('GET', `/workflow-builder/${workflowId}`, owner)
    expect(after.body.runCount).toBe(1)
  })
})

describe('walking the chain', () => {
  it('refuses a caller who is not the current step approver', async () => {
    await deactivateAll()
    await activateChain()
    const { id } = await raiseAndSubmit()
    /* The accountant decides step 2, not step 1 — even though the accountant's
     * ceiling covers the amount and they hold procurement approval. */
    const refused = await call(
      'POST',
      `/procurement/requisitions/${id}/approve`,
      await h.token('accountant'),
    )
    expect(refused.status).toBe(403)
    expect(JSON.stringify(refused.body)).toMatch(/procurement/i)
  })

  it('leaves the requisition submitted after the first of two signatures', async () => {
    await deactivateAll()
    await activateChain()
    const { id } = await raiseAndSubmit()

    const first = await call(
      'POST',
      `/procurement/requisitions/${id}/approve`,
      await h.token('procurement'),
    )
    expect(first.status, JSON.stringify(first.body)).toBe(200)
    /* The honest half of the feature: one signature of two is not approval. */
    expect(first.body.status).toBe('submitted')
    expect(first.body.workflow).toMatchObject({ pending: true, currentStepNumber: 2 })
    expect(first.body.workflow.steps[0]).toMatchObject({ decision: 'approved' })
    expect(first.body.workflow.steps[1]).toMatchObject({ decision: 'pending' })

    const reread = await call('GET', `/procurement/requisitions/${id}`, await h.token('owner'))
    expect(reread.body.status).toBe('submitted')
  })

  it('approves the requisition on the final signature', async () => {
    await deactivateAll()
    await activateChain()
    const { id } = await raiseAndSubmit()

    await call('POST', `/procurement/requisitions/${id}/approve`, await h.token('procurement'))
    const second = await call(
      'POST',
      `/procurement/requisitions/${id}/approve`,
      await h.token('accountant'),
    )
    expect(second.status, JSON.stringify(second.body)).toBe(200)
    expect(second.body.status).toBe('approved')
    expect(second.body.workflow).toMatchObject({ status: 'approved', pending: false })
    expect(second.body.workflow.steps.map((s: any) => s.decision)).toEqual([
      'approved',
      'approved',
    ])
  })

  it('refuses a second decision once the chain has settled', async () => {
    await deactivateAll()
    await activateChain()
    const { id } = await raiseAndSubmit()
    await call('POST', `/procurement/requisitions/${id}/approve`, await h.token('procurement'))
    await call('POST', `/procurement/requisitions/${id}/approve`, await h.token('accountant'))
    const again = await call(
      'POST',
      `/procurement/requisitions/${id}/approve`,
      await h.token('accountant'),
    )
    expect(again.status).toBe(409)
  })
})

describe('a chain never relaxes the checks a single step made', () => {
  it('refuses the step approver when they raised the request', async () => {
    await deactivateAll()
    /* A one-step chain whose approver is the procurement role, raised by that
     * same role: the step names them, and segregation of duties still wins. */
    await activateChain([{ key: 'only', title: 'Sign off', approverRole: 'procurement' }])
    const proc = await h.token('procurement')
    const created = await call('POST', '/procurement/requisitions', proc, {
      requesterName: 'Procurement lead',
      lines: LINES,
    })
    const id = created.body._id ?? created.body.id
    await call('POST', `/procurement/requisitions/${id}/submit`, proc)
    const refused = await call('POST', `/procurement/requisitions/${id}/approve`, proc)
    expect(refused.status).toBe(403)
    /* Specifically the segregation-of-duties refusal, not the wrong-role one:
     * the step names this caller's role, so the only thing left to refuse them
     * is that they raised it. */
    expect(refused.body.error.message).toMatch(/cannot also approve/i)
  })

  it('refuses a step whose amount is above the named role ceiling', async () => {
    await deactivateAll()
    await activateChain([{ key: 'only', title: 'Sign off', approverRole: 'procurement' }])
    const owner = await h.token('owner')
    const created = await call('POST', '/procurement/requisitions', owner, {
      requesterName: 'Workshop floor',
      lines: [{ description: 'Engine', qty: 1, estUnitPriceHalalas: 30_000_00 }],
    })
    const id = created.body._id ?? created.body.id
    await call('POST', `/procurement/requisitions/${id}/submit`, owner)
    /* 30,000 SAR over a 20,000 ceiling: the chain named the role, it did not
     * raise what the role may approve. The same 403 `approval_required` the
     * single-step path gives for the same amount, from the same helper. */
    const refused = await call(
      'POST',
      `/procurement/requisitions/${id}/approve`,
      await h.token('procurement'),
    )
    expect(refused.status).toBe(403)
    expect(refused.body.error.code).toBe('approval_required')
  })
})

describe('rejecting', () => {
  it('settles the run where it stood and skips the steps never reached', async () => {
    await deactivateAll()
    await activateChain()
    const { id } = await raiseAndSubmit()

    const rejected = await call(
      'POST',
      `/procurement/requisitions/${id}/reject`,
      await h.token('procurement'),
      { reason: 'Not budgeted this quarter' },
    )
    expect(rejected.status, JSON.stringify(rejected.body)).toBe(200)
    expect(rejected.body.status).toBe('rejected')
    expect(rejected.body.workflow).toMatchObject({ status: 'rejected', pending: false })
    expect(rejected.body.workflow.steps[0]).toMatchObject({
      decision: 'rejected',
      reason: 'Not budgeted this quarter',
    })
    /* Never reached, and recorded as such rather than left pending beside a
     * settled run. */
    expect(rejected.body.workflow.steps[1]).toMatchObject({ decision: 'skipped', decidedBy: null })
  })
})

describe('a chain cannot be drawn so that nothing can decide it', () => {
  it('refuses a step naming a role with no approval authority on the subject module', async () => {
    await deactivateAll()
    const owner = await h.token('owner')
    const created = await call('POST', '/workflow-builder', owner, {
      title: 'Technician sign-off',
      /* `technician` holds no `procurement:a`. Left unchecked, a requisition
       * on this step could never be decided by anyone: the approve route
       * refuses technicians, and `requireCurrentApprover` refuses everyone who
       * does hold approval authority. The requisition would sit in
       * `submitted` with no legal move. */
      steps: [{ key: 'tech', title: 'Technician sign-off', approverRole: 'technician' }],
      appliesTo: 'requisition',
    })
    expect(created.status, JSON.stringify(created.body)).toBe(201)
    const activated = await call(
      'PATCH',
      `/workflow-builder/${created.body._id ?? created.body.id}`,
      owner,
      { status: 'active' },
      created.body._version,
    )
    expect(activated.status).toBe(422)
    expect(JSON.stringify(activated.body)).toMatch(/cannot approve procurement/i)
  })

  it('still accepts a step naming a role that can approve', async () => {
    await deactivateAll()
    await expect(activateChain()).resolves.toBeTruthy()
  })
})

describe('a definition is the organization\'s, not one branch\'s', () => {
  it('is stored with no branch even when its author is branch-scoped', async () => {
    await deactivateAll()
    /* The generic router copies the creator's `branchId` onto a new row, and
     * `workflow_builder` carries the restrictive branch policy every tenant
     * table does. A definition stamped with one branch is hidden from a
     * branch-scoped submitter in another, so `activeRow` finds nothing, no run
     * starts, and approval silently falls back to one step — the failure this
     * feature exists to prevent, reached from the other side.
     *
     * The stored column is what this asserts, because it is what the writer
     * controls and what the RLS policy reads. It is deliberately not asserted
     * through a branch-scoped submission: under the default matrix no
     * branch-scoped role holds `procurement:e`, so no such caller can submit a
     * requisition at all, and the leak needs a tenant that has granted one
     * that letter. That makes this a latent fault rather than a reachable one
     * today — which is a reason to pin the column, not to leave it to the
     * first organization that edits its matrix. */
    const branchOwner = await h.token('owner', { branchId: SEED.secondBranchId })
    const created = await call('POST', '/workflow-builder', branchOwner, {
      title: 'Branch-authored chain',
      steps: [{ key: 'one', title: 'Finance sign-off', approverRole: 'accountant' }],
      appliesTo: 'requisition',
    })
    expect(created.status, JSON.stringify(created.body)).toBe(201)
    const id = created.body._id ?? created.body.id

    /* Read under an explicit tenant context: without one, FORCE ROW LEVEL
     * SECURITY hides every row and the assertion would pass on an empty
     * result rather than on the column. */
    const found = await h.handle.db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
      )
      const out = (await tx.execute(
        sql`select id, branch_id from workflow_builder where id = ${id}`,
      )) as unknown as { id: string; branch_id: string | null }[]
      return Array.isArray(out) ? out : ((out as { rows?: unknown[] }).rows ?? [])
    })
    const row = (found as { id: string; branch_id: string | null }[])[0]
    expect(row, 'the definition must be readable under its own org context').toBeDefined()
    expect(row.branch_id, 'an approval policy belongs to the organization').toBeNull()
  })
})

describe('an active definition cannot be edited into an idle one', () => {
  it('refuses clearing appliesTo while the definition is active', async () => {
    await deactivateAll()
    const workflowId = await activateChain()
    const owner = await h.token('owner')
    const current = await call('GET', `/workflow-builder/${workflowId}`, owner)

    /* Left unguarded this is the silent fallback the feature exists to
     * prevent: the definition stays `active` but matches no subject kind, so
     * the next submission finds no chain and approves in one step. */
    const cleared = await call(
      'PATCH',
      `/workflow-builder/${workflowId}`,
      owner,
      { appliesTo: null },
      current.body._version,
    )
    expect(cleared.status).toBe(422)
    expect(JSON.stringify(cleared.body)).toMatch(/applies to/i)

    /* And the chain still runs, which is the thing the refusal protects. */
    const { submit } = await raiseAndSubmit()
    expect(submit.body.workflow).toMatchObject({ pending: true, stepCount: 2 })
  })
})

describe('one person cannot stand in for two signatures', () => {
  it('refuses a second step to the caller who decided the first', async () => {
    await deactivateAll()
    /* Two steps, one role. `workflowSteps` requires unique step keys but says
     * nothing about repeated roles, so without the per-run check one
     * accountant could clear both and the run would settle `approved` with the
     * same name twice — a two-step chain giving exactly what a one-step chain
     * gives, while appearing to give more. */
    await activateChain([
      { key: 'first', title: 'Finance sign-off', approverRole: 'accountant' },
      { key: 'second', title: 'Second finance sign-off', approverRole: 'accountant' },
    ])
    const { id } = await raiseAndSubmit()
    const accountant = await h.token('accountant')

    const first = await call('POST', `/procurement/requisitions/${id}/approve`, accountant)
    expect(first.status, JSON.stringify(first.body)).toBe(200)
    expect(first.body.status).toBe('submitted')

    const second = await call('POST', `/procurement/requisitions/${id}/approve`, accountant)
    expect(second.status).toBe(403)
    expect(second.body.error.message).toMatch(/already decided/i)

    /* And the requisition is still waiting, not quietly approved. */
    const reread = await call('GET', `/procurement/requisitions/${id}`, await h.token('owner'))
    expect(reread.body.status).toBe('submitted')
  })

  it('lets a different holder of the same role decide the second step', async () => {
    await deactivateAll()
    await activateChain([
      { key: 'first', title: 'Finance sign-off', approverRole: 'accountant' },
      { key: 'second', title: 'Second finance sign-off', approverRole: 'accountant' },
    ])
    const { id } = await raiseAndSubmit()
    await call('POST', `/procurement/requisitions/${id}/approve`, await h.token('accountant'))
    /* A second accountant — the same role, a different person, which is what a
     * chain naming one role twice is asking for. */
    const other = await h.token('accountant', { sub: ACCOUNTANT_B })
    const second = await call('POST', `/procurement/requisitions/${id}/approve`, other)
    expect(second.status, JSON.stringify(second.body)).toBe(200)
    expect(second.body.status).toBe('approved')
  })

  it('does not offer the queue button to someone who already signed', async () => {
    await deactivateAll()
    await activateChain([
      { key: 'first', title: 'Finance sign-off', approverRole: 'accountant' },
      { key: 'second', title: 'Second finance sign-off', approverRole: 'accountant' },
    ])
    const { code, id } = await raiseAndSubmit()
    const accountant = await h.token('accountant')
    await call('POST', `/procurement/requisitions/${id}/approve`, accountant)

    const queue = await call('GET', '/approvals', accountant)
    const row = queue.body.rows.find((r: any) => r.reference === code)
    expect(row, 'the requisition is still pending, so it is still queued').toBeDefined()
    expect(row.workflow.isCurrentApprover).toBe(false)
    expect(row.approval.canApprove).toBe(false)
  })
})

describe('the chain that runs belongs to the subject\'s organization', () => {
  it('does not start a run from another organization\'s definition', async () => {
    await deactivateAll()
    /* The other organization draws a chain; ours draws none. A submission in
     * our organization must find no chain — `activeRow` filters on the
     * subject's org explicitly, because RLS deliberately does not scope a
     * platform-scoped reader and this query takes limit(1) with no ordering. */
    const otherOwner = await h.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const theirs = await call('POST', '/workflow-builder', otherOwner, {
      title: 'Their chain',
      steps: [{ key: 'one', title: 'Their sign-off', approverRole: 'accountant' }],
      appliesTo: 'requisition',
    })
    expect(theirs.status, JSON.stringify(theirs.body)).toBe(201)
    const activated = await call(
      'PATCH',
      `/workflow-builder/${theirs.body._id ?? theirs.body.id}`,
      otherOwner,
      { status: 'active' },
      theirs.body._version,
    )
    expect(activated.status, JSON.stringify(activated.body)).toBe(200)

    const { submit } = await raiseAndSubmit()
    expect(submit.body.workflow, "another organization's chain must not run here").toBeNull()
  })
})

describe('rejecting takes exactly what the single-step path takes', () => {
  it('lets the raiser withdraw their own request, as they can with no chain', async () => {
    await deactivateAll()
    /* A one-step chain naming the procurement role, raised by that role. The
     * approve path refuses them (segregation of duties); the reject path must
     * not, because the single-step reject route has no such rule and a chain
     * is not the place to introduce one. */
    await activateChain([{ key: 'only', title: 'Sign off', approverRole: 'procurement' }])
    const proc = await h.token('procurement')
    const created = await call('POST', '/procurement/requisitions', proc, {
      requesterName: 'Procurement lead',
      lines: LINES,
    })
    const id = created.body._id ?? created.body.id
    await call('POST', `/procurement/requisitions/${id}/submit`, proc)

    const rejected = await call('POST', `/procurement/requisitions/${id}/reject`, proc, {
      reason: 'Raised in error',
    })
    expect(rejected.status, JSON.stringify(rejected.body)).toBe(200)
    expect(rejected.body.status).toBe('rejected')
  })

  it('still refuses a role the current step does not name', async () => {
    await deactivateAll()
    await activateChain()
    const { id } = await raiseAndSubmit()
    /* The chain's ordering is the one thing a rejection does respect. */
    const refused = await call(
      'POST',
      `/procurement/requisitions/${id}/reject`,
      await h.token('accountant'),
      { reason: 'Not this quarter' },
    )
    expect(refused.status).toBe(403)
    expect(refused.body.error.message).toMatch(/decided by the procurement role/i)
  })
})

describe('the run walks the chain it started on', () => {
  it('is unaffected by a later edit to the definition', async () => {
    await deactivateAll()
    const workflowId = await activateChain()
    const { id } = await raiseAndSubmit()
    const owner = await h.token('owner')

    const current = await call('GET', `/workflow-builder/${workflowId}`, owner)
    const edited = await call(
      'PATCH',
      `/workflow-builder/${workflowId}`,
      owner,
      {
        steps: [
          { key: 'dept', title: 'Department sign-off', approverRole: 'procurement' },
          { key: 'finance', title: 'Finance sign-off', approverRole: 'accountant' },
          { key: 'extra', title: 'A third signature', approverRole: 'manager' },
        ],
      },
      current.body._version,
    )
    expect(edited.status, JSON.stringify(edited.body)).toBe(200)

    /* The run still has two steps, so the two signatures it started with are
     * still all it needs — a step added now cannot un-approve a request that
     * has already cleared the chain it was submitted under. */
    const chain = await call('GET', `/procurement/requisitions/${id}/workflow`, owner)
    expect(chain.status).toBe(200)
    expect(chain.body.current.stepCount).toBe(2)

    await call('POST', `/procurement/requisitions/${id}/approve`, await h.token('procurement'))
    const final = await call(
      'POST',
      `/procurement/requisitions/${id}/approve`,
      await h.token('accountant'),
    )
    expect(final.body.status).toBe('approved')
  })
})

describe('the approval queue', () => {
  it('offers the button only to the current step approver', async () => {
    await deactivateAll()
    await activateChain()
    const { code } = await raiseAndSubmit()

    const forProcurement = await call('GET', '/approvals', await h.token('procurement'))
    const procRow = forProcurement.body.rows.find((r: any) => r.reference === code)
    expect(procRow, JSON.stringify(forProcurement.body.rows?.slice(0, 3))).toBeDefined()
    expect(procRow.workflow).toMatchObject({
      stepNumber: 1,
      stepCount: 2,
      approverRole: 'procurement',
      isCurrentApprover: true,
    })
    expect(procRow.approval.canApprove).toBe(true)

    /* The accountant decides step 2. The queue must not offer them step 1,
     * because the server would refuse it (F-002). */
    const forAccountant = await call('GET', '/approvals', await h.token('accountant'))
    const acctRow = forAccountant.body.rows.find((r: any) => r.reference === code)
    expect(acctRow.workflow.isCurrentApprover).toBe(false)
    expect(acctRow.approval.canApprove).toBe(false)
  })

  it('reports no workflow on a source that has no runner', async () => {
    const queue = await call('GET', '/approvals', await h.token('owner'))
    for (const row of queue.body.rows) {
      if (row.kind === 'requisition') continue
      expect(row.workflow, `${row.kind} ${row.reference}`).toBeNull()
    }
  })
})

describe('tenant isolation', () => {
  it('shows another organization none of the runs, and no chain for our id', async () => {
    await deactivateAll()
    await activateChain()
    const { id } = await raiseAndSubmit()
    const other = await h.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const read = await call('GET', `/procurement/requisitions/${id}/workflow`, other)
    /* Invisible under RLS, so a 404 — never a 403, which would confirm it
     * exists. */
    expect(read.status).toBe(404)
  })
})
