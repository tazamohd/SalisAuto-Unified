/** An estimate from draft to invoice, and the declined work it leaves behind.
 *
 *  Money: the estimate's totals are summed by the server and carried into the
 *  invoice unchanged; the invoice is raised once. Control: approval is a
 *  decision with a ceiling and segregation of duties, so it happens through
 *  `/approve` and nowhere else. Declined lines become follow-up records whose
 *  value and description are fixed at decline time and whose lifecycle the
 *  generic bulk routes move.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

interface Estimate {
  _id: string
  id: string
  status: string
  subtotalHalalas: number
  taxHalalas: number
  totalHalalas: number
  submittedBy: string | null
  approvedBy: string | null
}

async function draftEstimate(unitPriceHalalas = 25_000): Promise<Estimate> {
  const created = await api('advisor').post('/api/v1/estimates', undefined, {
    customerName: 'Lifecycle Customer',
    vehicleLabel: 'Toyota Camry 2022',
    lines: [
      { description: 'Front pads', kind: 'part', qty: 2, unitPriceHalalas },
      { description: 'Fitting', kind: 'labour', qty: 1.5, unitPriceHalalas: 10_000 },
    ],
  })
  return expectStatus(created, 201) as Estimate
}

/** The same estimate, put forward to the customer.
 *
 *  Most tests send the estimate before deciding it, the order the workflow
 *  usually runs in. Since SAL-D2 a draft may be decided directly too; that
 *  case has its own block below. */
async function sentEstimate(unitPriceHalalas = 25_000): Promise<Estimate> {
  const draft = await draftEstimate(unitPriceHalalas)
  const sent = await api('advisor').patch('/api/v1/estimates/:id', { id: draft.id }, { status: 'sent' })
  return expectStatus(sent, 200) as Estimate
}

describe('estimate edits', () => {
  it('re-sums totals from replacement lines and keeps the lines readable', async () => {
    const estimate = await draftEstimate()
    /* 2 × 25 000 + 1.5 × 10 000 = 65 000; VAT 9 750; 74 750. */
    expect(estimate).toMatchObject({ subtotalHalalas: 65_000, taxHalalas: 9_750, totalHalalas: 74_750 })

    const edited = await api('advisor').patch('/api/v1/estimates/:id', { id: estimate.id }, {
      lines: [{ description: 'Front pads', kind: 'part', qty: 1, unitPriceHalalas: 18_400 }],
      totalHalalas: 1,
    })
    expect(expectStatus(edited, 200)).toMatchObject({ subtotalHalalas: 18_400, taxHalalas: 2_760, totalHalalas: 21_160 })
    const lines = expectStatus(await api('advisor').get('/api/v1/estimates/:id/lines', { id: estimate.id }), 200).rows
    expect(lines).toHaveLength(1)
    const read = await api('accountant').get('/api/v1/estimates/:id', { id: estimate.id })
    expect(expectStatus(read, 200).totalHalalas).toBe(21_160)
  })

  it('will not approve or reject through an edit: those are decisions with their own route', async () => {
    const estimate = await draftEstimate(5_000_000)
    for (const status of ['approved', 'rejected']) {
      const patched = await api('advisor').patch('/api/v1/estimates/:id', { id: estimate.id }, { status })
      expect(patched.status, `${status}: ${patched.text}`).toBe(422)
    }
    const read = expectStatus(await api('advisor').get('/api/v1/estimates/:id', { id: estimate.id }), 200)
    expect(read).toMatchObject({ status: 'draft', approvedBy: null })

    /* So an estimate nobody approved can never be invoiced. */
    const invoiced = await api('owner').post('/api/v1/estimates/:id/invoice', { id: estimate.id }, { dueDate: '2026-12-31' })
    expectStatus(invoiced, 422)

    /* The workflow states that are not decisions still move by edit. */
    const sent = await api('advisor').patch('/api/v1/estimates/:id', { id: estimate.id }, { status: 'sent' })
    expect(expectStatus(sent, 200).status).toBe('sent')
  })

  it('refuses another tenant (404) and a role without edit (403)', async () => {
    const estimate = await draftEstimate()
    expectStatus(await api('owner', OTHER).get('/api/v1/estimates/:id', { id: estimate._id }), 404)
    expectStatus(await api('owner', OTHER).patch('/api/v1/estimates/:id', { id: estimate._id }, { notes: 'x' }), 404)
    expectStatus(await api('technician').patch('/api/v1/estimates/:id', { id: estimate.id }, { notes: 'x' }), 403)
  })
})

describe('approve → invoice', () => {
  it('invoices an approved estimate once, carrying its totals exactly', async () => {
    const estimate = await sentEstimate()
    /* The raiser may not approve their own estimate. */
    expectStatus(await api('advisor').post('/api/v1/estimates/:id/approve', { id: estimate.id }, {}), 403)
    const approved = expectStatus(await api('owner').post('/api/v1/estimates/:id/approve', { id: estimate.id }, {}), 200)
    expect(approved.status).toBe('approved')
    expectStatus(await api('advisor').patch('/api/v1/estimates/:id', { id: estimate.id }, { notes: 'late edit' }), 409)

    const invoiced = await api('accountant').post('/api/v1/estimates/:id/invoice', { id: estimate.id }, { dueDate: '2026-12-31' }, {
      headers: { 'idempotency-key': idemKey('est-inv') },
    })
    const invoice = expectStatus(invoiced, 201)
    expect(invoice).toMatchObject({
      estimateId: estimate._id,
      subtotalHalalas: estimate.subtotalHalalas,
      taxHalalas: estimate.taxHalalas,
      totalHalalas: estimate.totalHalalas,
      status: 'draft',
    })
    const again = await api('accountant').post('/api/v1/estimates/:id/invoice', { id: estimate.id }, { dueDate: '2026-12-31' }, {
      headers: { 'idempotency-key': idemKey('est-inv') },
    })
    expectStatus(again, 409)

    const history = expectStatus(await api('owner').get('/api/v1/estimates/:id/history', { id: estimate.id }), 200)
    const actions = (history.entries as { action: string }[]).map((entry) => entry.action)
    expect(actions).toEqual(expect.arrayContaining(['create', 'approve']))
    expect(history.sodConflicts).toEqual([])
  })
})

describe('staff may decide a draft (SAL-D2)', () => {
  /* Product decision 2026-12-19, reversing the earlier sent-only SAL-11
   * rule: the shop's approval authorises the spend, and the customer's
   * agreement is recorded separately, so a draft need not be sent first.
   * Every approval control still runs. */
  it('approves a draft directly, with the audit row', async () => {
    const estimate = await draftEstimate()
    const approved = expectStatus(await api('owner').post('/api/v1/estimates/:id/approve', { id: estimate.id }, {}), 200)
    expect(approved).toMatchObject({ status: 'approved' })
    expect(approved.approvedBy).toBeTruthy()
    expect(await auditFor(api('owner'), estimate._id, 'approve')).toHaveLength(1)
  })

  it('still refuses a role without approval permission', async () => {
    const estimate = await draftEstimate()
    expectStatus(await api('advisor').post('/api/v1/estimates/:id/approve', { id: estimate.id }, {}), 403)
    const reread = expectStatus(await api('owner').get('/api/v1/estimates/:id', { id: estimate.id }), 200)
    expect(reread).toMatchObject({ status: 'draft', approvedBy: null })
  })

  it('declines a draft directly and captures every line as a declined job', async () => {
    const estimate = await draftEstimate()
    const rejected = expectStatus(
      await api('owner').post('/api/v1/estimates/:id/reject', { id: estimate.id }, { reason: 'Not wanted' }),
      200,
    )
    expect(rejected).toMatchObject({ status: 'rejected' })
    const declined = expectStatus(
      await api('owner').get('/api/v1/declined-jobs', undefined, { query: { 'filter[estimateId]': estimate._id } }),
      200,
    ).rows as unknown[]
    expect(declined.length).toBeGreaterThan(0)
  })

  it('still refuses approving through a plain edit', async () => {
    const estimate = await draftEstimate()
    const edit = await api('owner').patch('/api/v1/estimates/:id', { id: estimate.id }, { status: 'approved' })
    expectStatus(edit, 422)
    const reread = expectStatus(await api('owner').get('/api/v1/estimates/:id', { id: estimate.id }), 200)
    expect(reread).toMatchObject({ status: 'draft', approvedBy: null })
  })

  it('approves a draft that was sent first', async () => {
    const estimate = await sentEstimate()
    const approved = expectStatus(await api('owner').post('/api/v1/estimates/:id/approve', { id: estimate.id }, {}), 200)
    expect(approved.status).toBe('approved')
  })

  it('lists both a draft and a sent estimate in the approvals queue', async () => {
    const draft = await draftEstimate()
    const sent = await sentEstimate()

    const queue = expectStatus(await api('owner').get('/api/v1/approvals'), 200).rows as {
      kind: string
      entityId: string
      status: string
    }[]
    const estimates = queue.filter((row) => row.kind === 'estimate')
    expect(estimates.some((row) => row.entityId === draft._id)).toBe(true)
    expect(estimates.some((row) => row.entityId === sent._id)).toBe(true)
    for (const row of estimates) expect(['draft', 'sent']).toContain(row.status)
  })
})

describe('declined work', () => {
  async function declinedFrom(estimate: Estimate): Promise<{ _id: string; valueHalalas: number }> {
    const [line] = expectStatus(await api('advisor').get('/api/v1/estimates/:id/lines', { id: estimate.id }), 200)
      .rows as { id: string }[]
    const declined = await api('owner').post(
      '/api/v1/estimates/:id/lines/:lineId/decline',
      { id: estimate.id, lineId: line!.id },
      { reasonCategory: 'cost', reasonNotes: 'Will think about it' },
    )
    return expectStatus(declined, 201)
  }

  it('records the declined line at its value and reads it back', async () => {
    const estimate = await draftEstimate()
    const declined = await declinedFrom(estimate)
    /* The first line: 2 × 25 000, VAT-exclusive. */
    expect(declined.valueHalalas).toBe(50_000)
    const read = await api('advisor').get('/api/v1/declined-jobs/:id', { id: declined._id })
    expect(expectStatus(read, 200)).toMatchObject({ estimateId: estimate._id, status: 'declined', resolvedAt: null })
    expectStatus(await api('owner', OTHER).get('/api/v1/declined-jobs/:id', { id: declined._id }), 404)
  })

  it('moves follow-ups in bulk, stamping resolution only for a resolving status', async () => {
    const a = await declinedFrom(await draftEstimate())
    const b = await declinedFrom(await draftEstimate())
    const contacted = await api('advisor').post('/api/v1/declined-jobs/bulk-update', undefined, {
      ids: [a._id, b._id],
      patch: { status: 'contacted', followUpNotes: 'Left voicemail', valueHalalas: 1 },
    })
    const rows = expectStatus(contacted, 200).rows as { status: string; resolvedAt: string | null; valueHalalas: number }[]
    expect(rows.map((row) => [row.status, row.resolvedAt, row.valueHalalas])).toEqual([
      ['contacted', null, 50_000],
      ['contacted', null, 50_000],
    ])
    const resolved = await api('advisor').post('/api/v1/declined-jobs/bulk-update', undefined, {
      ids: [a._id],
      patch: { status: 'approved_later' },
    })
    expect(expectStatus(resolved, 200).rows[0].resolvedAt).not.toBeNull()
    expect(await auditFor(api('owner'), a._id, 'bulk_update')).toHaveLength(2)
  })

  it('bulk-deletes declined jobs for owner; manager (no delete) is refused', async () => {
    const a = await declinedFrom(await draftEstimate())
    expectStatus(await api('manager').post('/api/v1/declined-jobs/bulk-delete', undefined, { ids: [a._id] }), 403)
    expect(expectStatus(await api('owner').post('/api/v1/declined-jobs/bulk-delete', undefined, { ids: [a._id] }), 200))
      .toEqual({ deleted: 1 })
    expectStatus(await api('owner').get('/api/v1/declined-jobs/:id', { id: a._id }), 404)
  })
})

describe('estimate exports', () => {
  it('serve CSV to accountant (export grant), not to advisor', async () => {
    for (const path of ['/api/v1/estimates/export', '/api/v1/declined-jobs/export']) {
      const ok = await api('accountant').get(path)
      expect(ok.status, `${path}: ${ok.text}`).toBe(200)
      expectStatus(await api('advisor').get(path), 403)
    }
  })
})
