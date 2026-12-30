/** F-029 (3) / DF-005 — the unified approval queue.
 *
 *  `GET /approvals` aggregates pending approvals into one shape the
 *  ApprovalInbox reads. It carries four money documents — estimates (`sent`),
 *  requisitions (`submitted`), purchase orders (`draft`) and insurance claims
 *  (`submitted`/`under_review`), each with a ceiling-gated approve endpoint —
 *  and, for a caller who may decide them, leave requests (`submitted`) and
 *  undecided fleet contract revisions. Each row carries its amount and
 *  module so the client's `canApprove` reads honestly, the caller's standing
 *  computed server-side so the gate on the row is the gate the server would
 *  enforce (F-002), and the endpoint that decides *that* row so a mixed queue
 *  cannot post a requisition to `/estimates/:id/approve`. Permission-gated on
 *  `approvals:v` with a per-source view gate; tenant-scoped by RLS.
 *
 *  Payroll runs are deliberately absent: posting a run is gated on `hr:e` as an
 *  edit, not on a ceiling, so there is no approval standing to report. The test
 *  at the bottom pins that absence so it is a decision, not an oversight.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { RoleId } from '@salis/contract'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { jobCards, jobPartRequests } from '../src/db/schema'
import { SEED, insertUser, principalId, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function get(url: string, bearer: string) {
  return harness.app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

interface ApprovalRow {
  kind: string
  module: string
  entityId: string
  reference: string
  title: string
  party: string
  subject: string
  amountHalalas: number | null
  note: string | null
  leave: { type: string; days: number; startDate: string; endDate: string } | null
  contract: { versionNo: number; currentValueHalalas: number | null; newValueHalalas: number | null } | null
  status: string
  approvePath: string
  rejectPath: string | null
  approveBody: Record<string, string> | null
  rejectBody: Record<string, string> | null
  rejectReasonField: 'reason' | 'note'
  submittedBy: string | null
  approval: { canApprove: boolean; ceilingHalalas: number | null; withinCeiling: boolean; isSubmitter: boolean }
}
type Roll = Record<string, { count: number; totalHalalas: number }>
interface Queue {
  rows: ApprovalRow[]
  summary: { count: number; pendingHalalas: number; byModule: Roll; byKind: Roll }
}

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

function post(url: string, token: string, body?: unknown) {
  return harness.app.inject({ method: 'POST', url: `/api/v1${url}`, ...json(token, body ?? {}) })
}

async function queueFor(role: RoleId): Promise<Queue> {
  const token = await harness.token(role)
  const response = await get('/approvals', token)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Queue
}

describe('GET /approvals', () => {
  it('returns the seeded pending estimate with its amount and module', async () => {
    const manager = await harness.token('manager')
    const response = await get('/approvals', manager)
    expect(response.statusCode, response.body).toBe(200)
    const queue = response.json() as Queue
    /* EST-0230 is the one seeded estimate in the `sent` state, SAR 3,600. */
    const est = queue.rows.find((row) => row.reference === 'EST-0230')
    expect(est).toBeDefined()
    expect(est?.kind).toBe('estimate')
    expect(est?.module).toBe('estimates')
    expect(est?.amountHalalas).toBe(360000)
    expect(queue.summary.count).toBe(queue.rows.length)
    expect(queue.summary.pendingHalalas).toBe(
      queue.rows.reduce((sum, row) => sum + (row.amountHalalas ?? 0), 0),
    )
    expect(queue.summary.byModule.estimates?.count).toBe(
      queue.rows.filter((row) => row.module === 'estimates').length,
    )
  })

  it('says a manager may approve the SAR 3,600 estimate (within a SAR 50,000 ceiling, not the submitter)', async () => {
    const manager = await harness.token('manager')
    const est = (get('/approvals', manager))
    const queue = (await est).json() as Queue
    const row = queue.rows.find((r) => r.reference === 'EST-0230')
    expect(row?.approval.isSubmitter).toBe(false)
    expect(row?.approval.withinCeiling).toBe(true)
    expect(row?.approval.canApprove).toBe(true)
    expect(row?.approval.ceilingHalalas).toBe(5_000_000)
  })

  it('shows the row to an advisor but says they may not approve it (no approve authority)', async () => {
    /* advisor holds estimates:v (so sees the row) but only `vce` — no `a` — so
     * the queue's own gate says canApprove:false, matching what the server
     * would enforce. */
    const advisor = await harness.token('advisor')
    const queue = (await get('/approvals', advisor)).json() as Queue
    const row = queue.rows.find((r) => r.reference === 'EST-0230')
    expect(row).toBeDefined()
    expect(row?.approval.canApprove).toBe(false)
  })

  it('refuses a role without view on approvals (403)', async () => {
    // technician holds no approvals grant.
    const tech = await harness.token('technician', { sub: '01JAPPROVALSTECH000000001' })
    const response = await get('/approvals', tech)
    expect(response.statusCode).toBe(403)
  })

  it("does not surface another organization's pending estimates", async () => {
    const stranger = await harness.token('manager', { orgId: '01JBBBBBBBBBBBBBBBBBBBBBB2' })
    const queue = (await get('/approvals', stranger)).json() as Queue
    expect(queue.rows.some((row) => row.reference === 'EST-0230')).toBe(false)
  })
})

/* ------------------------------------------------- DF-005: the other sources */

describe('GET /approvals carries every source with a ceiling-gated approve route', () => {
  /** Raises the three non-estimate documents as the owner, so the *manager* is
   *  never their submitter and the segregation-of-duties half of `canApprove`
   *  does not mask the authority half. Returns their references. */
  async function raisePending(): Promise<{
    requisition: string
    purchaseOrder: string
    claim: string
    claimHalalas: number
  }> {
    const owner = await harness.token('owner')

    const req = await post('/procurement/requisitions', owner, {
      requesterName: 'Bay 3',
      department: 'Workshop',
      lines: [{ description: 'Brake fluid, 5L', qty: 4, estUnitPriceHalalas: 12_500 }],
    })
    expect(req.statusCode, req.body).toBe(201)
    const requisition = req.json() as { _id: string; code: string }
    /* Only a *submitted* requisition is awaiting a decision. */
    const submit = await post(`/procurement/requisitions/${requisition._id}/submit`, owner)
    expect(submit.statusCode, submit.body).toBe(200)

    const po = await post('/procurement/purchase-orders', owner, {
      supplierName: 'Gulf Parts Co.',
      lines: [{ description: 'Timing belt kit', qty: 2, unitPriceHalalas: 48_000 }],
    })
    expect(po.statusCode, po.body).toBe(201)
    const purchaseOrder = po.json() as { code: string }

    /* The claim needs a policy that exists in this tenant; insurance:c is the
     * accountant's, so it is raised by them — again, not the manager. */
    const accountant = await harness.token('accountant')
    const policies = await get('/insurance-policies?pageSize=1', accountant)
    const policyId = (policies.json() as { rows: { _id: string }[] }).rows[0]!._id
    const claimHalalas = 700_000
    const claim = await post('/insurance-claims', accountant, {
      policyId,
      amountClaimedHalalas: claimHalalas,
      incidentDate: '2026-07-15',
      description: 'Rear-quarter panel damage.',
    })
    expect(claim.statusCode, claim.body).toBe(201)
    const claimRow = claim.json() as { claimNumber: string }

    return {
      requisition: requisition.code,
      purchaseOrder: purchaseOrder.code,
      claim: claimRow.claimNumber,
      claimHalalas,
    }
  }

  it('shows a submitted requisition, a draft purchase order and a submitted claim beside the estimate', async () => {
    const raised = await raisePending()
    const queue = await queueFor('accountant')

    /* The accountant holds view on estimates, procurement and insurance, so
     * all four sources are in reach of one read. */
    const req = queue.rows.find((row) => row.reference === raised.requisition)
    const po = queue.rows.find((row) => row.reference === raised.purchaseOrder)
    const claim = queue.rows.find((row) => row.reference === raised.claim)
    const est = queue.rows.find((row) => row.reference === 'EST-0230')

    expect(req?.kind).toBe('requisition')
    expect(req?.module).toBe('procurement')
    expect(req?.status).toBe('submitted')
    /* 4 × SAR 125.00, summed by the server from the lines. */
    expect(req?.amountHalalas).toBe(50_000)
    expect(req?.party).toBe('Bay 3')
    expect(req?.subject).toBe('Workshop')

    expect(po?.kind).toBe('purchase_order')
    expect(po?.module).toBe('procurement')
    expect(po?.status).toBe('draft')
    expect(po?.party).toBe('Gulf Parts Co.')

    expect(claim?.kind).toBe('insurance_claim')
    expect(claim?.module).toBe('insurance')
    expect(claim?.amountHalalas).toBe(raised.claimHalalas)

    expect(est?.kind).toBe('estimate')
  })

  it('names the endpoint that decides each row, and null where no reject route exists', async () => {
    const raised = await raisePending()
    const queue = await queueFor('accountant')

    const req = queue.rows.find((row) => row.reference === raised.requisition)!
    const po = queue.rows.find((row) => row.reference === raised.purchaseOrder)!
    const claim = queue.rows.find((row) => row.reference === raised.claim)!
    const est = queue.rows.find((row) => row.reference === 'EST-0230')!

    expect(req.approvePath).toBe(`procurement/requisitions/${req.entityId}/approve`)
    expect(req.rejectPath).toBe(`procurement/requisitions/${req.entityId}/reject`)
    expect(po.approvePath).toBe(`procurement/purchase-orders/${po.entityId}/approve`)
    /* A purchase order has no reject route — it is edited or left unapproved.
     * Reporting null keeps the inbox from offering a button that would 404. */
    expect(po.rejectPath).toBeNull()
    expect(claim.approvePath).toBe(`insurance-claims/${claim.entityId}/approve`)
    expect(claim.rejectPath).toBe(`insurance-claims/${claim.entityId}/reject`)
    expect(est.approvePath).toBe(`estimates/${est.entityId}/approve`)
  })

  it('the path a row names is the path that actually approves it', async () => {
    const raised = await raisePending()
    const queue = await queueFor('manager')
    const req = queue.rows.find((row) => row.reference === raised.requisition)!
    expect(req.approval.canApprove).toBe(true)

    const manager = await harness.token('manager')
    const approved = await post(`/${req.approvePath}`, manager, {})
    expect(approved.statusCode, approved.body).toBe(200)
    expect((approved.json() as { status: string }).status).toBe('approved')

    /* And a decided document drops out of the queue. */
    const after = await queueFor('manager')
    expect(after.rows.some((row) => row.reference === raised.requisition)).toBe(false)
  })

  it('withholds a source the caller cannot view, without withholding the queue', async () => {
    const raised = await raisePending()
    /* advisor: approvals `va`, estimates `vce`, procurement `''`, insurance
     * `''`. They see the queue and its estimates, and no procurement or
     * insurance row leaks through the `approvals:v` gate. */
    const queue = await queueFor('advisor')
    expect(queue.rows.some((row) => row.reference === 'EST-0230')).toBe(true)
    expect(queue.rows.some((row) => row.reference === raised.requisition)).toBe(false)
    expect(queue.rows.some((row) => row.reference === raised.purchaseOrder)).toBe(false)
    expect(queue.rows.some((row) => row.reference === raised.claim)).toBe(false)
    expect(queue.summary.byModule.procurement).toBeUndefined()
    expect(queue.summary.byModule.insurance).toBeUndefined()
    /* The advisor's `insurance:vce` is for a job card's claim, so deciding one
     * is refused as well as hidden. */
    const claimRow = (await queueFor('owner')).rows.find((row) => row.reference === raised.claim)
    const advisor = await harness.token('advisor')
    expect((await post(`/${claimRow!.approvePath}`, advisor, {})).statusCode).toBe(403)
    expect((await post(`/${claimRow!.rejectPath}`, advisor, { reason: 'no' })).statusCode).toBe(403)

    /* hr: approvals `va`, insurance `''`: no insurance row leaks through. */
    const hrQueue = await queueFor('hr')
    expect(hrQueue.rows.some((row) => row.reference === raised.claim)).toBe(false)
    expect(hrQueue.summary.byModule.insurance).toBeUndefined()
  })

  it("answers the caller's standing per module, not per queue", async () => {
    const raised = await raisePending()
    /* manager: procurement `vcax` (may approve) but insurance `vx` (may see a
     * claim, may not approve it). One read, two honest answers. */
    const queue = await queueFor('manager')
    const po = queue.rows.find((row) => row.reference === raised.purchaseOrder)!
    const claim = queue.rows.find((row) => row.reference === raised.claim)!

    expect(po.approval.canApprove).toBe(true)
    expect(po.approval.withinCeiling).toBe(true)
    expect(claim.approval.canApprove).toBe(false)
    /* Not the ceiling refusing — SAR 7,000 is well inside SAR 50,000. The
     * manager simply holds no `insurance:a`. */
    expect(claim.approval.withinCeiling).toBe(true)
    expect(claim.approval.isSubmitter).toBe(false)
  })

  it('refuses to let the raiser approve their own requisition', async () => {
    const owner = await harness.token('owner')
    const req = await post('/procurement/requisitions', owner, {
      requesterName: 'Bay 7',
      lines: [{ description: 'Air filter', qty: 1, estUnitPriceHalalas: 9_000 }],
    })
    const row = req.json() as { _id: string }
    await post(`/procurement/requisitions/${row._id}/submit`, owner)

    const queue = await queueFor('owner')
    const mine = queue.rows.find((r) => r.entityId === row._id)!
    expect(mine.approval.isSubmitter).toBe(true)
    /* The owner holds `procurement:a` and has no ceiling, and still may not
     * approve — the F-004 submitter half wins over both. */
    expect(mine.approval.withinCeiling).toBe(true)
    expect(mine.approval.canApprove).toBe(false)
  })

  it('rolls up by kind as well as by module, because two kinds share one module', async () => {
    const raised = await raisePending()
    const queue = await queueFor('accountant')

    const reqs = queue.rows.filter((row) => row.kind === 'requisition')
    const pos = queue.rows.filter((row) => row.kind === 'purchase_order')
    expect(reqs.length).toBeGreaterThan(0)
    expect(pos.length).toBeGreaterThan(0)
    expect(queue.summary.byKind.requisition?.count).toBe(reqs.length)
    expect(queue.summary.byKind.purchase_order?.count).toBe(pos.length)
    /* Both land in the one procurement bucket, which is exactly why `byKind`
     * exists beside it. */
    expect(queue.summary.byModule.procurement?.count).toBe(reqs.length + pos.length)
    expect(queue.summary.count).toBe(queue.rows.length)
    expect(queue.summary.pendingHalalas).toBe(
      queue.rows.reduce((sum, row) => sum + (row.amountHalalas ?? 0), 0),
    )
    expect(queue.rows.some((row) => row.reference === raised.claim)).toBe(true)
  })

  it('carries no payroll row, because posting a run is not an approval', async () => {
    /* `POST /payroll/runs/:id/post` is gated on `hr:e` and moves a draft run to
     * posted; there is no ceiling and no approve route. The hr role holds
     * `approvals:va` and `hr:vcedax`, so if payroll were a source it would show
     * here. It must not — an unactionable row carrying a fabricated approval
     * standing is worse than an absent one. */
    const queue = await queueFor('hr')
    expect(queue.rows.every((row) => row.kind !== 'payroll_run')).toBe(true)
    /* What the `hr` module does contribute is leave, and nothing else. */
    expect(queue.rows.filter((row) => row.module === 'hr').every((row) => row.kind === 'leave_request')).toBe(true)
  })
})

/* ------------------------------ BOARD-028: leave requests, contract revisions */

describe('GET /approvals carries leave requests and contract revisions for whoever decides them', () => {
  /** A leave decision records its approver against `users`, so the HR principal
   *  needs the row a signed-in person always has. */
  beforeAll(async () => {
    await withAuthPlane(harness.handle.db, (tx) => insertUser(tx, { id: principalId('hr'), role: 'hr' }))
  })

  async function fileLeave(reason: string): Promise<string> {
    const hr = await harness.token('hr')
    const employees = await get('/employees?pageSize=1', hr)
    const employeeId = (employees.json() as { rows: { _id: string }[] }).rows[0]!._id
    const filed = await post('/leave-requests', hr, {
      employeeId,
      type: 'annual',
      startDate: '2026-09-06',
      endDate: '2026-09-09',
      days: 4,
      reason,
    })
    expect(filed.statusCode, filed.body).toBe(201)
    return (filed.json() as { _id: string })._id
  }

  async function proposeRevision(name: string, body: Record<string, unknown> = {}): Promise<{ fleetId: string; versionId: string }> {
    const owner = await harness.token('owner')
    const fleet = await post('/fleets', owner, {
      name,
      vehicleCount: 0,
      activeCount: 0,
      contractStatus: 'active',
      contractType: 'standard',
      contractValueHalalas: 3_000_000,
    })
    expect(fleet.statusCode, fleet.body).toBe(201)
    const fleetId = (fleet.json() as { _id: string })._id
    const version = await post(`/fleets/${fleetId}/versions`, owner, {
      contractValueHalalas: 4_500_000,
      summary: 'Eight more vehicles',
      ...body,
    })
    expect(version.statusCode, version.body).toBe(201)
    return { fleetId, versionId: (version.json() as { _id: string })._id }
  }

  it('shows a submitted leave request to HR with its days and reason, and no amount', async () => {
    const id = await fileLeave('Family visit')
    const queue = await queueFor('hr')
    const row = queue.rows.find((r) => r.entityId === id)!
    expect(row.kind).toBe('leave_request')
    expect(row.amountHalalas).toBeNull()
    expect(row.note).toBe('Family visit')
    expect(row.leave).toMatchObject({ type: 'annual', days: 4 })
    expect(row.approval.canApprove).toBe(true)
    /* No amount is not a zero that breaks the total. */
    expect(queue.summary.pendingHalalas).toBe(queue.rows.reduce((sum, r) => sum + (r.amountHalalas ?? 0), 0))
  })

  it('keeps a leave reason from a role that may view HR but not decide leave', async () => {
    const id = await fileLeave('Private matter')
    /* manager and accountant hold `hr:vx`: they reach the leave screen, but the
     * request is not waiting on them. */
    for (const role of ['manager', 'accountant', 'advisor'] as const) {
      const queue = await queueFor(role)
      expect(queue.rows.some((r) => r.entityId === id), role).toBe(false)
    }
  })

  it('nobody decides their own leave: the queue says so and the decision refuses it', async () => {
    const id = await fileLeave('My own leave')
    const row = (await queueFor('hr')).rows.find((r) => r.entityId === id)!
    expect(row.approval).toMatchObject({ canApprove: true, isSubmitter: false })
    const link = (userId: string | null) =>
      harness.handle.db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`)
        const done = await tx.execute(sql`
          update employees set user_id = ${userId}
          where org_id = ${SEED.orgId} and id = (select employee_id from leave_requests where id = ${id}) returning id`)
        expect(done).toHaveLength(1)
      })
    await link(principalId('hr'))
    try {
      const own = (await queueFor('hr')).rows.find((r) => r.entityId === id)!
      expect(own.approval).toMatchObject({ canApprove: false, isSubmitter: true })
      const hr = await harness.token('hr')
      expect((await post(`/${own.approvePath}`, hr)).statusCode).toBe(403)
      expect((await post(`/${own.rejectPath}`, hr, { reason: 'No' })).statusCode).toBe(403)
      /* Still open for someone else to decide. */
      expect((await queueFor('owner')).rows.find((r) => r.entityId === id)?.approval).toMatchObject({ canApprove: true, isSubmitter: false })
    } finally {
      await link(null)
    }
  })

  it('the paths a leave row names approve one request and reject another', async () => {
    const [first, second] = [await fileLeave('First'), await fileLeave('Second')]
    const hr = await harness.token('hr')
    const queue = await queueFor('hr')
    const rowOf = (id: string) => queue.rows.find((r) => r.entityId === id)!

    const approved = await post(`/${rowOf(first).approvePath}`, hr, {})
    expect(approved.statusCode, approved.body).toBe(200)
    const rejected = await post(`/${rowOf(second).rejectPath}`, hr, { reason: 'No cover that week' })
    expect(rejected.statusCode, rejected.body).toBe(200)

    const after = await queueFor('hr')
    expect(after.rows.some((r) => r.entityId === first || r.entityId === second)).toBe(false)
  })

  it('shows an undecided contract revision with what it would change', async () => {
    const { versionId } = await proposeRevision('Eastern Fleet')
    const row = (await queueFor('manager')).rows.find((r) => r.entityId === versionId)!
    expect(row.kind).toBe('contract_version')
    expect(row.party).toBe('Eastern Fleet')
    expect(row.amountHalalas).toBe(4_500_000)
    expect(row.note).toBe('Eight more vehicles')
    expect(row.contract).toEqual({ versionNo: 1, currentValueHalalas: 3_000_000, newValueHalalas: 4_500_000 })
    expect(row.approval.canApprove).toBe(true)

    /* The proposer sees it, and may not decide it. */
    const mine = (await queueFor('owner')).rows.find((r) => r.entityId === versionId)!
    expect(mine.approval).toMatchObject({ isSubmitter: true, canApprove: false })
    /* `customers:vx` may read contracts and may not decide them. */
    expect((await queueFor('accountant')).rows.some((r) => r.entityId === versionId)).toBe(false)
  })

  it('the path and body a revision names decide it, both ways', async () => {
    const a = await proposeRevision('Approve Fleet')
    const b = await proposeRevision('Reject Fleet')
    const manager = await harness.token('manager')
    const queue = await queueFor('manager')
    const rowOf = (id: string) => queue.rows.find((r) => r.entityId === id)!

    const approved = await post(`/${rowOf(a.versionId).approvePath}`, manager, rowOf(a.versionId).approveBody)
    expect(approved.statusCode, approved.body).toBe(200)
    const rejected = await post(`/${rowOf(b.versionId).rejectPath}`, manager, {
      ...rowOf(b.versionId).rejectBody,
      reason: 'Too steep',
    })
    expect(rejected.statusCode, rejected.body).toBe(200)

    const fleet = async (id: string) =>
      ((await get(`/fleets/${id}`, manager)).json() as { contractValueHalalas: number }).contractValueHalalas
    expect(await fleet(a.fleetId)).toBe(4_500_000)
    expect(await fleet(b.fleetId)).toBe(3_000_000)

    const after = await queueFor('manager')
    expect(after.rows.some((r) => r.entityId === a.versionId || r.entityId === b.versionId)).toBe(false)
  })

  it("does not surface another organization's leave or revisions", async () => {
    const leave = await fileLeave('Tenant check')
    const { versionId } = await proposeRevision('Tenant Fleet')
    const stranger = await harness.token('owner', { orgId: '01JBBBBBBBBBBBBBBBBBBBBBB2' })
    const queue = (await get('/approvals', stranger)).json() as Queue
    expect(queue.rows.some((r) => r.entityId === leave || r.entityId === versionId)).toBe(false)
  })

  it('carries the note a requisition was raised with, and null when there is none', async () => {
    const owner = await harness.token('owner')
    const raise = async (notes?: string) => {
      const res = await post('/procurement/requisitions', owner, {
        requesterName: 'Bay 1',
        ...(notes ? { notes } : {}),
        lines: [{ description: 'Tyres', qty: 1, estUnitPriceHalalas: 40_000 }],
      })
      const id = (res.json() as { _id: string })._id
      await post(`/procurement/requisitions/${id}/submit`, owner)
      return id
    }
    const [noted, plain] = [await raise('For the elite fleet'), await raise()]
    const queue = await queueFor('manager')
    expect(queue.rows.find((r) => r.entityId === noted)!.note).toBe('For the elite fleet')
    expect(queue.rows.find((r) => r.entityId === plain)!.note).toBeNull()
  })
})

/* ------------------------------------------------- expenses and part requests */

describe('GET /approvals carries pending expenses and undecided part requests', () => {
  /** Records an expense as the owner, so the accountant is not its submitter. */
  async function recordExpense(role: RoleId = 'owner', amountHalalas = 90_000): Promise<string> {
    const res = await post('/accounting/expenses', await harness.token(role), {
      expenseDate: '2026-07-01',
      category: 'Utilities',
      vendor: 'Saudi Electricity Company',
      amountHalalas,
    })
    expect(res.statusCode, res.body).toBe(201)
    return (res.json() as { _id: string })._id
  }

  /** An undecided part request on a job of this organization. */
  async function raisePartRequest(requestedBy: string = SEED.techUserId): Promise<string> {
    const id = ulid()
    await withAuthPlane(harness.handle.db, async (tx) => {
      const [job] = await tx
        .select()
        .from(jobCards)
        .where(eq(jobCards.branchId, SEED.mainBranchId))
        .limit(1)
      if (!job) throw new Error('the seed holds no job card')
      await tx.insert(jobPartRequests).values({
        id,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        code: `JPR-${id.slice(-6)}`,
        jobCardId: job.id,
        jobCode: job.code,
        vehicleLabel: job.vehicleLabel,
        technicianName: 'Saeed',
        requestedBy,
        description: 'Brake pads',
        qty: 2,
        reason: 'Worn to the backing plate',
        status: 'requested',
        createdBy: requestedBy,
        updatedBy: requestedBy,
      })
    })
    return id
  }

  const rowIn = (queue: Queue, id: string) => queue.rows.find((r) => r.entityId === id)

  async function setApprovers(value: string[]): Promise<void> {
    const res = await harness.app.inject({
      method: 'PUT',
      url: '/api/v1/org-decisions/inventory.partRequestApproverRoles',
      ...json(await harness.token('owner'), { value }),
    })
    expect(res.statusCode, res.body).toBe(200)
  }

  /* A decision, and a request, name a `users` row. */
  beforeAll(async () => {
    await withAuthPlane(harness.handle.db, (tx) => insertUser(tx, { id: principalId('manager'), role: 'manager' }))
  })

  it('offers a part request to nobody while the organization has not named its approvers (D-096)', async () => {
    const id = await raisePartRequest()
    for (const role of ['owner', 'manager', 'parts'] as const) {
      expect(rowIn(await queueFor(role), id)!.approval.canApprove, role).toBe(false)
    }
    await setApprovers(['owner', 'manager', 'parts'])
    expect(rowIn(await queueFor('parts'), id)!.approval.canApprove).toBe(true)
  })

  it('shows a pending expense with its amount, no reject path, and approves it at its own route', async () => {
    const id = await recordExpense()
    const row = rowIn(await queueFor('accountant'), id)!
    expect(row).toMatchObject({
      kind: 'expense',
      module: 'expenses',
      party: 'Saudi Electricity Company',
      subject: 'Utilities',
      amountHalalas: 90_000,
      rejectPath: null,
      approval: { canApprove: true, withinCeiling: true, isSubmitter: false },
    })
    const approved = await post(`/${row.approvePath}`, await harness.token('accountant'), {})
    expect(approved.statusCode, approved.body).toBe(200)
    expect(rowIn(await queueFor('accountant'), id)).toBeUndefined()
  })

  it('answers an expense the way its approve route does: recorder, ceiling and authority', async () => {
    const small = await recordExpense()
    /* Over the accountant's SAR 25,000. */
    const large = await recordExpense('owner', 2_600_000)

    expect(rowIn(await queueFor('owner'), small)!.approval).toMatchObject({ isSubmitter: true, canApprove: false })
    expect(rowIn(await queueFor('accountant'), large)!.approval).toMatchObject({ withinCeiling: false, canApprove: false })
    /* `expenses:vx`: the manager sees it wait and may not decide it. */
    const seen = rowIn(await queueFor('manager'), small)!
    expect(seen.approval).toMatchObject({ isSubmitter: false, canApprove: false })
    const refused = await post(`/${seen.approvePath}`, await harness.token('manager'), {})
    expect(refused.statusCode).toBe(403)
    /* No `expenses:v`, no row. */
    expect(rowIn(await queueFor('advisor'), small)).toBeUndefined()
  })

  it('shows an undecided part request, without an amount, to whoever may read the job', async () => {
    const id = await raisePartRequest()
    const decider = rowIn(await queueFor('parts'), id)!
    expect(decider).toMatchObject({
      kind: 'part_request',
      party: 'Saeed',
      amountHalalas: null,
      note: 'Worn to the backing plate',
      rejectReasonField: 'note',
      approval: { canApprove: true, isSubmitter: false },
    })
    expect(decider.subject).toContain('Brake pads × 2')
    /* An advisor reads job cards and is not a D-096 approver role. */
    expect(rowIn(await queueFor('advisor'), id)!.approval).toMatchObject({ canApprove: false, isSubmitter: false })
    /* `jobcards: ''`. */
    expect(rowIn(await queueFor('hr'), id)).toBeUndefined()
  })

  it('never lets the person who asked for the part decide it', async () => {
    const id = await raisePartRequest(principalId('manager'))
    const mine = rowIn(await queueFor('manager'), id)!
    expect(mine.approval).toMatchObject({ isSubmitter: true, canApprove: false })
    const refused = await post(`/${mine.approvePath}`, await harness.token('manager'), {})
    expect(refused.statusCode).toBe(403)
  })

  it('the paths and reason field a part request names decide it, both ways', async () => {
    const [first, second] = [await raisePartRequest(), await raisePartRequest()]
    const token = await harness.token('manager')
    const queue = await queueFor('manager')
    const approved = await post(`/${rowIn(queue, first)!.approvePath}`, token, {})
    expect(approved.statusCode, approved.body).toBe(200)
    const row = rowIn(queue, second)!
    const declined = await post(`/${row.rejectPath}`, token, { [row.rejectReasonField]: 'Use the stock on the shelf' })
    expect(declined.statusCode, declined.body).toBe(200)
    const after = await queueFor('manager')
    expect(rowIn(after, first)).toBeUndefined()
    expect(rowIn(after, second)).toBeUndefined()
  })
})
