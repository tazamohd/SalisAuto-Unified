/** The money lifecycles over HTTP (S3-T2): every legal move succeeds through its
 *  route, forbidden moves are refused, and terminal states stay terminal.
 *
 *  The status codes follow one rule (`rules/transitions.ts`):
 *
 *   - a SAME-STATE repeat of an action ("already approved", "already posted") is
 *     409 conflict — it already happened; the client reloads;
 *   - a WRONG-STATE move the lifecycle table forbids is 422 `rule_violated`
 *     with `field: 'status'`;
 *   - an edit of a frozen document that moves no status (an issued invoice, an
 *     approved estimate, a posted run) stays 409.
 *
 *  Each refusal is also read back: the row did not move, and no audit row was
 *  written for it (the throw rolls the transaction back).
 *
 *  The holes this closes carry their own cases: `PATCH /estimates/:id` could
 *  set `approved` (bypassing the ceiling, segregation of duties and freshness)
 *  or `rejected` (skipping the reason and the declined-job capture) and could
 *  resurrect a rejected estimate; a cancelled invoice could be patched back to
 *  draft; an estimate marked expired could be approved; and a rejection could
 *  be repeated, writing a second audit row.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { startHarness, type Harness } from './harness'

let harness: Harness

const API = '/api/v1'

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/* ------------------------------------------------------------------ helpers */

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

const withKey = (token: string, key: string, body: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
    'idempotency-key': key,
  },
  payload: body as object,
})

const freshKey = (prefix: string) => `${prefix}-${crypto.randomUUID()}`

type Method = 'GET' | 'POST' | 'PATCH'

async function call(method: Method, url: string, token: string, body?: unknown) {
  return harness.app.inject({ method, url: `${API}${url}`, ...json(token, body) })
}

async function ok<T = Record<string, unknown>>(
  method: Method,
  url: string,
  token: string,
  body?: unknown,
  expected = 200,
): Promise<T> {
  const res = await call(method, url, token, body)
  expect(res.statusCode, `${method} ${url}: ${res.body}`).toBe(expected)
  return res.json() as T
}

/** A lifecycle refusal: 422 `rule_violated` naming `status`. */
async function refused422(method: Method, url: string, token: string, body?: unknown): Promise<string> {
  const res = await call(method, url, token, body)
  expect(res.statusCode, `${method} ${url}: ${res.body}`).toBe(422)
  const error = (res.json() as { error: { code: string; field?: string; message: string } }).error
  expect(error.code).toBe('rule_violated')
  expect(error.field).toBe('status')
  return error.message
}

/** A same-state repeat, or an edit of a frozen document: 409 conflict. */
async function conflict409(method: Method, url: string, token: string, body?: unknown): Promise<void> {
  const res = await call(method, url, token, body)
  expect(res.statusCode, `${method} ${url}: ${res.body}`).toBe(409)
  expect((res.json() as { error: { code: string } }).error.code).toBe('conflict')
}

async function auditActions(entity: string, entityId: string): Promise<string[]> {
  const rows = await withAuthPlane(harness.handle.db, async (tx) =>
    (await tx.execute(
      sql`select action from audit_log where entity = ${entity} and entity_id = ${entityId} order by ts`,
    )) as unknown as { action: string }[],
  )
  return rows.map((r) => r.action)
}

/* ---------------------------------------------------------------- estimates */

describe('estimate lifecycle', () => {
  interface Estimate {
    _id: string
    status: string
    approvedBy: string | null
  }

  async function tokens() {
    return {
      /* A fixed submitter, so the owner is always a different approver. */
      manager: await harness.token('manager', { sub: '01JPACKJMANAGERSUBMIT00001' }),
      owner: await harness.token('owner'),
    }
  }

  async function draft(manager: string): Promise<Estimate> {
    const created = await ok<Estimate>(
      'POST',
      '/estimates',
      manager,
      {
        customerName: 'Lifecycle Customer',
        vehicleLabel: 'Hyundai Elantra 2023',
        lines: [{ description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 50_000 }],
      },
      201,
    )
    expect(created.status).toBe('draft')
    return created
  }

  const read = (token: string, id: string) => ok<Estimate>('GET', `/estimates/${id}`, token)

  it('legal: draft -> sent -> draft -> sent -> approved (by the approve action)', async () => {
    const { manager, owner } = await tokens()
    const e = await draft(manager)
    expect((await ok<Estimate>('PATCH', `/estimates/${e._id}`, manager, { status: 'sent' })).status).toBe('sent')
    expect((await ok<Estimate>('PATCH', `/estimates/${e._id}`, manager, { status: 'draft' })).status).toBe('draft')
    expect((await ok<Estimate>('PATCH', `/estimates/${e._id}`, manager, { status: 'sent' })).status).toBe('sent')
    // Repeating the current status in an edit is a no-op, not a refusal.
    expect((await ok<Estimate>('PATCH', `/estimates/${e._id}`, manager, { status: 'sent' })).status).toBe('sent')
    expect((await ok<Estimate>('POST', `/estimates/${e._id}/approve`, owner, {})).status).toBe('approved')
  })

  it('legal: sent -> rejected (by the reject action, with a reason)', async () => {
    const { manager, owner } = await tokens()
    const e = await draft(manager)
    /* SAL-11: the quote has to be put forward before it can be declined. */
    expect((await ok<Estimate>('PATCH', `/estimates/${e._id}`, manager, { status: 'sent' })).status).toBe('sent')
    const rejected = await ok<Estimate>('POST', `/estimates/${e._id}/reject`, owner, { reason: 'Too dear.' })
    expect(rejected.status).toBe('rejected')
  })

  it('legal: draft -> expired -> draft -> sent -> approved; an expired estimate cannot be approved directly', async () => {
    const { manager, owner } = await tokens()
    const e = await draft(manager)
    expect((await ok<Estimate>('PATCH', `/estimates/${e._id}`, manager, { status: 'expired' })).status).toBe(
      'expired',
    )
    // validUntil is null, so the freshness check would pass: the lifecycle is what refuses.
    await refused422('POST', `/estimates/${e._id}/approve`, owner, {})
    expect((await read(owner, e._id)).status).toBe('expired')
    expect((await ok<Estimate>('PATCH', `/estimates/${e._id}`, manager, { status: 'draft' })).status).toBe('draft')
    /* A revised quote is a fresh quote: it is sent again before it is decided. */
    expect((await ok<Estimate>('PATCH', `/estimates/${e._id}`, manager, { status: 'sent' })).status).toBe('sent')
    expect((await ok<Estimate>('POST', `/estimates/${e._id}/approve`, owner, {})).status).toBe('approved')
  })

  it('closes the approval bypass: PATCH {status: approved} is 422 and moves nothing', async () => {
    const { manager, owner } = await tokens()
    const e = await draft(manager)
    const message = await refused422('PATCH', `/estimates/${e._id}`, manager, { status: 'approved' })
    expect(message).toMatch(/Approve/)
    const after = await read(owner, e._id)
    expect(after.status).toBe('draft')
    expect(after.approvedBy).toBeNull()
    expect(await auditActions('estimate', e._id)).toEqual(['create'])
  })

  it('PATCH {status: rejected} is 422 — a rejection needs its reason and its declined-job capture', async () => {
    const { manager, owner } = await tokens()
    const e = await draft(manager)
    await refused422('PATCH', `/estimates/${e._id}`, manager, { status: 'rejected' })
    expect((await read(owner, e._id)).status).toBe('draft')
  })

  it('rejected is final: no edit back to draft, no approval, and a second reject is 409', async () => {
    const { manager, owner } = await tokens()
    const e = await draft(manager)
    expect((await ok<Estimate>('PATCH', `/estimates/${e._id}`, manager, { status: 'sent' })).status).toBe('sent')
    await ok('POST', `/estimates/${e._id}/reject`, owner, { reason: 'Customer declined.' })

    const resurrect = await refused422('PATCH', `/estimates/${e._id}`, manager, { status: 'draft' })
    expect(resurrect).toContain('rejected is final')
    await refused422('POST', `/estimates/${e._id}/approve`, owner, {})
    await conflict409('POST', `/estimates/${e._id}/reject`, owner, { reason: 'Again.' })

    expect((await read(owner, e._id)).status).toBe('rejected')
    // One reject on the trail, not two.
    expect((await auditActions('estimate', e._id)).filter((a) => a === 'reject')).toHaveLength(1)
  })

  it('approved is final: PATCH to draft and reject are 422; a second approve and a plain edit are 409', async () => {
    const { manager, owner } = await tokens()
    const e = await draft(manager)
    expect((await ok<Estimate>('PATCH', `/estimates/${e._id}`, manager, { status: 'sent' })).status).toBe('sent')
    await ok('POST', `/estimates/${e._id}/approve`, owner, {})

    await refused422('PATCH', `/estimates/${e._id}`, manager, { status: 'draft' })
    await refused422('POST', `/estimates/${e._id}/reject`, owner, { reason: 'Changed mind.' })
    await conflict409('POST', `/estimates/${e._id}/approve`, owner, {})
    await conflict409('PATCH', `/estimates/${e._id}`, manager, { notes: 'late edit' })
    expect((await read(owner, e._id)).status).toBe('approved')
  })
})

/* ----------------------------------------------------------------- invoices */

describe('invoice lifecycle', () => {
  interface Invoice {
    _id: string
    status: string
    totalHalalas: number
    paidHalalas: number
  }

  async function draft(token: string): Promise<Invoice> {
    const created = await ok<Invoice>(
      'POST',
      '/invoices',
      token,
      {
        customerName: 'Lifecycle Invoice Customer',
        dueDate: '2031-12-31',
        lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
      },
      201,
    )
    expect(created.status).toBe('draft')
    return created
  }

  async function pay(token: string, id: string, amountHalalas: number) {
    return harness.app.inject({
      method: 'POST',
      url: `${API}/invoices/${id}/payments`,
      ...withKey(token, freshKey('packj-pay'), { amountHalalas, method: 'Cash' }),
    })
  }

  const read = (token: string, id: string) => ok<Invoice>('GET', `/invoices/${id}`, token)

  it('legal: draft (no-op edit) -> unpaid (issue) -> partial -> paid (payments)', async () => {
    const accountant = await harness.token('accountant')
    const inv = await draft(accountant)
    expect((await ok<Invoice>('PATCH', `/invoices/${inv._id}`, accountant, { status: 'draft' })).status).toBe('draft')
    expect((await ok<Invoice>('POST', `/invoices/${inv._id}/issue`, accountant, {})).status).toBe('unpaid')

    const partial = await pay(accountant, inv._id, 15_000)
    expect(partial.statusCode, partial.body).toBe(201)
    expect((await read(accountant, inv._id)).status).toBe('partial')

    // A further partial payment on a partial invoice is a same-state move.
    const more = await pay(accountant, inv._id, 10_000)
    expect(more.statusCode, more.body).toBe(201)
    const mid = await read(accountant, inv._id)
    expect(mid.status).toBe('partial')

    const rest = await pay(accountant, inv._id, mid.totalHalalas - mid.paidHalalas)
    expect(rest.statusCode, rest.body).toBe(201)
    const paid = await read(accountant, inv._id)
    expect(paid.status).toBe('paid')
    expect(paid.paidHalalas).toBe(paid.totalHalalas)
  })

  it('legal: draft -> cancelled by edit', async () => {
    const accountant = await harness.token('accountant')
    const inv = await draft(accountant)
    expect((await ok<Invoice>('PATCH', `/invoices/${inv._id}`, accountant, { status: 'cancelled' })).status).toBe(
      'cancelled',
    )
  })

  it('cancelled is final: no un-cancel by edit, no issue, no payment', async () => {
    const accountant = await harness.token('accountant')
    const inv = await draft(accountant)
    await ok('PATCH', `/invoices/${inv._id}`, accountant, { status: 'cancelled' })

    const uncancel = await refused422('PATCH', `/invoices/${inv._id}`, accountant, { status: 'draft' })
    expect(uncancel).toContain('cancelled is final')
    await refused422('POST', `/invoices/${inv._id}/issue`, accountant, {})
    const payment = await pay(accountant, inv._id, 1_000)
    // checkPayment's own refusal, unchanged.
    expect(payment.statusCode, payment.body).toBe(422)
    expect(payment.json().error.code).toBe('rule_violated')

    expect((await read(accountant, inv._id)).status).toBe('cancelled')
    expect(await auditActions('invoice', inv._id)).toEqual(['create', 'update'])
  })

  it('an issued invoice cannot be cancelled or returned to draft by edit; a plain edit stays 409', async () => {
    const accountant = await harness.token('accountant')
    const inv = await draft(accountant)
    await ok('POST', `/invoices/${inv._id}/issue`, accountant, {})

    await refused422('PATCH', `/invoices/${inv._id}`, accountant, { status: 'cancelled' })
    await refused422('PATCH', `/invoices/${inv._id}`, accountant, { status: 'draft' })
    await conflict409('PATCH', `/invoices/${inv._id}`, accountant, { customerName: 'Someone Else' })
    // Issuing twice is the duplicate, still 409.
    await conflict409('POST', `/invoices/${inv._id}/issue`, accountant, {})
    expect((await read(accountant, inv._id)).status).toBe('unpaid')
  })

  it('paid is final: no edit back to draft and no further payment', async () => {
    const accountant = await harness.token('accountant')
    const inv = await draft(accountant)
    const issued = await ok<Invoice>('POST', `/invoices/${inv._id}/issue`, accountant, {})
    const full = await pay(accountant, inv._id, issued.totalHalalas)
    expect(full.statusCode, full.body).toBe(201)

    await refused422('PATCH', `/invoices/${inv._id}`, accountant, { status: 'draft' })
    const again = await pay(accountant, inv._id, 1_000)
    expect(again.statusCode, again.body).toBe(422)
    expect(again.json().error.code).toBe('rule_violated')
    const after = await read(accountant, inv._id)
    expect(after.status).toBe('paid')
    expect(after.paidHalalas).toBe(issued.totalHalalas)
  })
})

/* ------------------------------------------------------------- requisitions */

describe('requisition lifecycle', () => {
  interface Requisition {
    _id: string
    code: string
    status: string
  }

  async function draft(procurement: string): Promise<Requisition> {
    const created = await ok<Requisition>(
      'POST',
      '/procurement/requisitions',
      procurement,
      {
        requesterName: 'Workshop',
        priority: 'normal',
        lines: [{ description: 'Brake fluid', qty: 6, estUnitPriceHalalas: 2_500 }],
      },
      201,
    )
    expect(created.status).toBe('draft')
    return created
  }

  const base = (r: Requisition) => `/procurement/requisitions/${r._id}`

  async function submitted(procurement: string): Promise<Requisition> {
    const r = await draft(procurement)
    expect((await ok<Requisition>('POST', `${base(r)}/submit`, procurement, {})).status).toBe('submitted')
    return r
  }

  async function approved(procurement: string, owner: string): Promise<Requisition> {
    const r = await submitted(procurement)
    expect((await ok<Requisition>('POST', `${base(r)}/approve`, owner, {})).status).toBe('approved')
    return r
  }

  async function ordered(procurement: string, owner: string): Promise<Requisition> {
    const r = await approved(procurement, owner)
    await ok(
      'POST',
      '/procurement/purchase-orders',
      owner,
      {
        supplierName: 'Fluids Co',
        requisitionId: r._id,
        lines: [{ description: 'Brake fluid', qty: 6, unitPriceHalalas: 2_500 }],
      },
      201,
    )
    return r
  }

  const read = (token: string, r: Requisition) => ok<Requisition>('GET', base(r), token)

  it('legal: draft -> submitted -> approved -> ordered (by raising a PO from it)', async () => {
    const procurement = await harness.token('procurement')
    const owner = await harness.token('owner')
    const r = await ordered(procurement, owner)
    expect((await read(owner, r)).status).toBe('ordered')
  })

  it('legal: draft -> rejected, and submitted -> rejected', async () => {
    const procurement = await harness.token('procurement')
    const owner = await harness.token('owner')
    const d = await draft(procurement)
    expect((await ok<Requisition>('POST', `${base(d)}/reject`, owner, { reason: 'Duplicate.' })).status).toBe(
      'rejected',
    )
    const s = await submitted(procurement)
    expect((await ok<Requisition>('POST', `${base(s)}/reject`, owner, { reason: 'Not needed.' })).status).toBe(
      'rejected',
    )
  })

  it('a second submit is 409; approving a draft is 422', async () => {
    const procurement = await harness.token('procurement')
    const owner = await harness.token('owner')
    const s = await submitted(procurement)
    await conflict409('POST', `${base(s)}/submit`, procurement, {})

    const d = await draft(procurement)
    await refused422('POST', `${base(d)}/approve`, owner, {})
    expect((await read(owner, d)).status).toBe('draft')
  })

  it('rejected is final: submit and approve are 422, a second reject is 409', async () => {
    const procurement = await harness.token('procurement')
    const owner = await harness.token('owner')
    const r = await submitted(procurement)
    await ok('POST', `${base(r)}/reject`, owner, { reason: 'Over budget.' })

    await refused422('POST', `${base(r)}/submit`, procurement, {})
    await refused422('POST', `${base(r)}/approve`, owner, {})
    await conflict409('POST', `${base(r)}/reject`, owner, { reason: 'Again.' })
    expect((await read(owner, r)).status).toBe('rejected')
    expect((await auditActions('requisition', r._id)).filter((a) => a === 'reject')).toHaveLength(1)
  })

  it('an approved requisition cannot be rejected (422)', async () => {
    const procurement = await harness.token('procurement')
    const owner = await harness.token('owner')
    const r = await approved(procurement, owner)
    await refused422('POST', `${base(r)}/reject`, owner, { reason: 'Too late.' })
    expect((await read(owner, r)).status).toBe('approved')
  })

  it('ordered is final: reject and approve are 422', async () => {
    const procurement = await harness.token('procurement')
    const owner = await harness.token('owner')
    const r = await ordered(procurement, owner)
    const message = await refused422('POST', `${base(r)}/reject`, owner, { reason: 'Too late.' })
    expect(message).toContain('ordered is final')
    await refused422('POST', `${base(r)}/approve`, owner, {})
    expect((await read(owner, r)).status).toBe('ordered')
  })
})

/* ---------------------------------------------------------- purchase orders */

describe('purchase-order lifecycle', () => {
  interface PurchaseOrder {
    _id: string
    code: string
    status: string
  }

  async function draft(owner: string): Promise<PurchaseOrder> {
    const created = await ok<PurchaseOrder>(
      'POST',
      '/procurement/purchase-orders',
      owner,
      { supplierName: 'Lifecycle Supplier', lines: [{ description: 'Oil filters', qty: 5, unitPriceHalalas: 4_000 }] },
      201,
    )
    expect(created.status).toBe('draft')
    return created
  }

  const base = (po: PurchaseOrder) => `/procurement/purchase-orders/${po.code}`

  async function lineId(token: string, po: PurchaseOrder): Promise<string> {
    const lines = await ok<{ rows: { _id: string }[] }>('GET', `${base(po)}/lines`, token)
    return lines.rows[0]!._id
  }

  async function receive(token: string, po: PurchaseOrder, qty: number) {
    const id = await lineId(token, po)
    return harness.app.inject({
      method: 'POST',
      url: `${API}${base(po)}/receive`,
      ...withKey(token, freshKey('packj-recv'), { lines: [{ lineId: id, qty }] }),
    })
  }

  const read = (token: string, po: PurchaseOrder) => ok<PurchaseOrder>('GET', base(po), token)

  it('legal: draft -> approved -> receiving -> receiving -> received', async () => {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')
    const po = await draft(owner)
    // A different user from the raiser approves (segregation of duties).
    expect((await ok<PurchaseOrder>('POST', `${base(po)}/approve`, procurement, {})).status).toBe('approved')

    const first = await receive(procurement, po, 2)
    expect(first.statusCode, first.body).toBe(200)
    expect(first.json()).toMatchObject({ status: 'receiving' })
    const second = await receive(procurement, po, 1)
    expect(second.statusCode, second.body).toBe(200)
    expect(second.json()).toMatchObject({ status: 'receiving' })
    const rest = await receive(procurement, po, 2)
    expect(rest.statusCode, rest.body).toBe(200)
    expect(rest.json()).toMatchObject({ status: 'received' })
  })

  it('a draft cannot receive (422 on status); approving twice is 409', async () => {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')
    const po = await draft(owner)

    const early = await receive(procurement, po, 1)
    expect(early.statusCode, early.body).toBe(422)
    expect(early.json().error).toMatchObject({ code: 'rule_violated', field: 'status' })
    expect((await read(owner, po)).status).toBe('draft')

    await ok('POST', `${base(po)}/approve`, procurement, {})
    await conflict409('POST', `${base(po)}/approve`, procurement, {})
  })

  it('a received order cannot receive again or be approved (422)', async () => {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')
    const po = await draft(owner)
    await ok('POST', `${base(po)}/approve`, procurement, {})
    const all = await receive(procurement, po, 5)
    expect(all.statusCode, all.body).toBe(200)
    expect(all.json()).toMatchObject({ status: 'received' })

    const again = await receive(procurement, po, 1)
    expect(again.statusCode, again.body).toBe(422)
    expect(again.json().error).toMatchObject({ code: 'rule_violated', field: 'status' })
    await refused422('POST', `${base(po)}/approve`, procurement, {})
    expect((await read(owner, po)).status).toBe('received')
  })
})

/* ------------------------------------------------------------------ payroll */

describe('payroll-run lifecycle', () => {
  interface Run {
    _id: string
    status: string
  }

  async function draftRun(hr: string, period: string): Promise<Run> {
    const run = await ok<Run>('POST', '/payroll/runs', hr, { period }, 201)
    expect(run.status).toBe('draft')
    return run
  }

  it('legal: draft -> posted by the post action; a second post is 409', async () => {
    const hr = await harness.token('hr')
    const run = await draftRun(hr, '2021-03')
    expect((await ok<Run>('POST', `/payroll/runs/${run._id}/post`, await harness.token('owner'), {})).status).toBe('posted')
    await conflict409('POST', `/payroll/runs/${run._id}/post`, await harness.token('owner'), {})
  })

  it('a generic PATCH cannot move the status either way', async () => {
    const hr = await harness.token('hr')

    /* On a draft: `payrollRunUpdate` has no status, so zod strips it and the
     * edit succeeds without posting — a generic edit cannot post a run. */
    const draft = await draftRun(hr, '2021-04')
    const edited = await ok<Run>('PATCH', `/payroll/runs/${draft._id}`, hr, { status: 'posted' })
    expect(edited.status).toBe('draft')
    expect((await ok<Run>('GET', `/payroll/runs/${draft._id}`, hr)).status).toBe('draft')

    /* On a posted run: still the frozen-run 409. */
    const posted = await draftRun(hr, '2021-05')
    await ok('POST', `/payroll/runs/${posted._id}/post`, await harness.token('owner'), {})
    await conflict409('PATCH', `/payroll/runs/${posted._id}`, hr, { status: 'draft' })
    expect((await ok<Run>('GET', `/payroll/runs/${posted._id}`, hr)).status).toBe('posted')
  })
})

/* ------------------------------------------------------------------- claims */

describe('insurance-claim lifecycle', () => {
  interface Claim {
    _id: string
    status: string
  }

  async function submit(accountant: string): Promise<Claim> {
    const policies = await ok<{ rows: { _id: string }[] }>('GET', '/insurance-policies?pageSize=1', accountant)
    const claim = await ok<Claim>(
      'POST',
      '/insurance-claims',
      accountant,
      {
        policyId: policies.rows[0]!._id,
        amountClaimedHalalas: 300_000,
        incidentDate: '2026-08-01',
        description: 'Lifecycle test claim.',
      },
      201,
    )
    expect(claim.status).toBe('submitted')
    return claim
  }

  async function roles() {
    return {
      accountant: await harness.token('accountant'),
      /* A second accountant, so segregation of duties passes on approval. */
      approver: await harness.token('accountant', { sub: 'accountant-packj-approver' }),
    }
  }

  const base = (c: Claim) => `/insurance-claims/${c._id}`
  const read = (token: string, c: Claim) => ok<Claim>('GET', base(c), token)

  it('legal: submitted -> approved -> paid, and submitted -> rejected', async () => {
    const { accountant, approver } = await roles()
    const c = await submit(accountant)
    expect((await ok<Claim>('POST', `${base(c)}/approve`, approver, {})).status).toBe('approved')
    expect((await ok<Claim>('POST', `${base(c)}/pay`, accountant, {})).status).toBe('paid')

    const r = await submit(accountant)
    expect((await ok<Claim>('POST', `${base(r)}/reject`, approver, { reason: 'Not covered.' })).status).toBe(
      'rejected',
    )
  })

  it('a submitted claim cannot be paid (422)', async () => {
    const { accountant } = await roles()
    const c = await submit(accountant)
    await refused422('POST', `${base(c)}/pay`, accountant, {})
    expect((await read(accountant, c)).status).toBe('submitted')
  })

  it('rejected is final: approve and pay are 422, a second reject is 409', async () => {
    const { accountant, approver } = await roles()
    const c = await submit(accountant)
    await ok('POST', `${base(c)}/reject`, approver, { reason: 'Excluded peril.' })
    await refused422('POST', `${base(c)}/approve`, approver, {})
    await refused422('POST', `${base(c)}/pay`, accountant, {})
    await conflict409('POST', `${base(c)}/reject`, approver, { reason: 'Again.' })
    expect((await read(accountant, c)).status).toBe('rejected')
  })

  it('an approved claim cannot be rejected (422)', async () => {
    const { accountant, approver } = await roles()
    const c = await submit(accountant)
    await ok('POST', `${base(c)}/approve`, approver, {})
    await refused422('POST', `${base(c)}/reject`, approver, { reason: 'Second thoughts.' })
    expect((await read(accountant, c)).status).toBe('approved')
  })

  it('paid is final: approve and reject are 422, a second pay is 409', async () => {
    const { accountant, approver } = await roles()
    const c = await submit(accountant)
    await ok('POST', `${base(c)}/approve`, approver, {})
    await ok('POST', `${base(c)}/pay`, accountant, {})
    const message = await refused422('POST', `${base(c)}/approve`, approver, {})
    expect(message).toContain('paid is final')
    await refused422('POST', `${base(c)}/reject`, approver, { reason: 'Too late.' })
    await conflict409('POST', `${base(c)}/pay`, accountant, {})
    expect(await auditActions('insurance_claim', c._id)).toEqual(['create', 'approve', 'transition'])
  })
})

/* ------------------------------------------ policies, loans and repayments */

describe('policies, loan contracts and repayments have no write route', () => {
  it('refuses a status patch on each with 404 — their tables are enforced by the unit suite', async () => {
    const owner = await harness.token('owner')
    for (const path of ['insurance-policies', 'loan-contracts', 'loan-repayments']) {
      const list = await ok<{ rows: { _id: string; status: string }[] }>('GET', `/${path}?pageSize=1`, owner)
      const row = list.rows[0]!
      const res = await call('PATCH', `/${path}/${row._id}`, owner, { status: 'cancelled' })
      expect(res.statusCode, `${path}: ${res.body}`).toBe(404)
      const after = await ok<{ status: string }>('GET', `/${path}/${row._id}`, owner)
      expect(after.status).toBe(row.status)
    }
  })
})
