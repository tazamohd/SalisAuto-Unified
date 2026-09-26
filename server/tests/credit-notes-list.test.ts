/** `GET /credit-notes` — the paged list the Refund Management screen reads
 *  (BLK-013, Batch 4 pack S).
 *
 *  A credit note could only be reached through its invoice; this is the list.
 *  Pinned: paging, the status filter (and its 400 on an unknown status),
 *  search, the whole-scope summary (unaffected by the page or the filter), the
 *  per-row `standing` flipping across the accountant's approval ceiling
 *  exactly where the refund and issue routes would refuse, the module gate,
 *  the customer's empty page under `r_self`, and tenant isolation.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const freshKey = (prefix: string) => `${prefix}-${crypto.randomUUID()}`

function post(url: string, bearer: string, body: unknown, key?: string) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      'content-type': 'application/json',
      ...(key === undefined ? {} : { 'idempotency-key': key }),
    },
    payload: (body ?? {}) as Record<string, unknown>,
  })
}

function get(url: string, bearer: string) {
  return harness.app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

interface Row {
  _id: string
  code: string
  invoiceCode: string
  status: string
  totalHalalas: number
  refundBalanceHalalas: number
  standing: {
    ceilingHalalas: number | null
    issueWithinCeiling: boolean
    refundWithinCeiling: boolean
    canIssue: boolean
    canCancel: boolean
    canRefund: boolean
  }
}

interface ListBody {
  rows: Row[]
  page: { page: number; pageSize: number; total: number; totalPages: number }
  summary: {
    draftCount: number
    issuedCount: number
    cancelledCount: number
    refundOutstandingHalalas: number
    refundedHalalas: number
  }
}

async function list(query: string, role: Parameters<Harness['token']>[0] = 'accountant', overrides = {}): Promise<ListBody> {
  const res = await get(`/credit-notes${query}`, await harness.token(role, overrides))
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as ListBody
}

/** An issued invoice (owner: unlimited ceiling), optionally paid in full. */
async function invoice(unitPriceHalalas: number, opts: { paid?: boolean } = {}): Promise<{ _id: string; code: string; total: number }> {
  const owner = await harness.token('owner')
  const created = await post(
    '/invoices',
    owner,
    {
      customerName: 'Refund List Customer',
      dueDate: '2031-12-31',
      lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas }],
    },
    freshKey('inv'),
  )
  expect(created.statusCode, created.body).toBe(201)
  const draft = created.json() as { _id: string }
  const issued = await post(`/invoices/${draft._id}/issue`, owner, {})
  expect(issued.statusCode, issued.body).toBe(200)
  const body = issued.json() as { id: string; totalHalalas: number }
  if (opts.paid) {
    const paid = await post(`/invoices/${draft._id}/payments`, owner, { amountHalalas: body.totalHalalas, method: 'Cash' }, freshKey('pay'))
    expect(paid.statusCode, paid.body).toBe(201)
  }
  return { _id: draft._id, code: body.id, total: body.totalHalalas }
}

async function draftNote(invoiceId: string): Promise<Row> {
  const res = await post(`/invoices/${invoiceId}/credit-notes`, await harness.token('accountant'), {
    reasonCode: 'cancellation',
    reason: 'Supply cancelled',
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Row
}

async function issueNote(id: string, role: 'owner' | 'accountant' = 'owner') {
  const res = await post(`/credit-notes/${id}/issue`, await harness.token(role), {})
  expect(res.statusCode, res.body).toBe(200)
}

/* A small paid-and-credited invoice (refundable), an unpaid one with a draft
 * note, and a cancelled draft — set up once. */
let refundable: Row
let draft: Row
let cancelled: Row
let paidInvoice: { _id: string; code: string; total: number }

beforeAll(async () => {
  paidInvoice = await invoice(10_000, { paid: true })
  refundable = await draftNote(paidInvoice._id)
  await issueNote(refundable._id)

  const unpaid = await invoice(20_000)
  draft = await draftNote(unpaid._id)

  const third = await invoice(5_000)
  cancelled = await draftNote(third._id)
  const res = await post(`/credit-notes/${cancelled._id}/cancel`, await harness.token('accountant'), {})
  expect(res.statusCode, res.body).toBe(200)
})

describe('GET /credit-notes', () => {
  it('pages the whole scope, newest first by default', async () => {
    const first = await list('?pageSize=2')
    expect(first.page).toMatchObject({ page: 1, pageSize: 2, total: 3, totalPages: 2 })
    expect(first.rows).toHaveLength(2)
    const second = await list('?pageSize=2&page=2')
    expect(second.rows).toHaveLength(1)
    const codes = [...first.rows, ...second.rows].map((r) => r.code)
    expect(new Set(codes).size).toBe(3)
    expect(codes).toEqual([cancelled.code, draft.code, refundable.code])
  })

  it('filters by status, searches, and sorts over a whitelist', async () => {
    const issued = await list('?filter[status]=issued')
    expect(issued.rows.map((r) => r.code)).toEqual([refundable.code])

    const found = await list(`?q=${encodeURIComponent(paidInvoice.code)}`)
    expect(found.rows.map((r) => r.code)).toEqual([refundable.code])

    const byCode = await list('?sort=code:asc')
    expect(byCode.rows.map((r) => r.code)).toEqual([refundable.code, draft.code, cancelled.code])

    const accountant = await harness.token('accountant')
    expect((await get('/credit-notes?filter[status]=rejected', accountant)).statusCode).toBe(400)
    expect((await get('/credit-notes?sort=customerName', accountant)).statusCode).toBe(400)
    expect((await get('/credit-notes?pageSize=201', accountant)).statusCode).toBe(400)
  })

  it('reports a summary over the whole scope — the page and the filter do not move it', async () => {
    const [truth] = await rows<{ draft: number; issued: number; cancelled: number; outstanding: string; refunded: string }>(sql`
      select count(*) filter (where status = 'draft')::int as draft,
             count(*) filter (where status = 'issued')::int as issued,
             count(*) filter (where status = 'cancelled')::int as cancelled,
             coalesce(sum(refundable_halalas - refunded_halalas) filter (where status = 'issued'), 0)::text as outstanding,
             coalesce(sum(refunded_halalas), 0)::text as refunded
        from credit_notes where org_id = ${SEED.orgId} and deleted_at is null`)
    const expected = {
      draftCount: truth!.draft,
      issuedCount: truth!.issued,
      cancelledCount: truth!.cancelled,
      refundOutstandingHalalas: Number(truth!.outstanding),
      refundedHalalas: Number(truth!.refunded),
    }
    expect(expected).toMatchObject({ draftCount: 1, issuedCount: 1, cancelledCount: 1, refundOutstandingHalalas: paidInvoice.total })
    expect((await list('?pageSize=1')).summary).toEqual(expected)
    expect((await list('?filter[status]=draft')).summary).toEqual(expected)
  })

  it("presents each row's standing: what this caller may do, as the action routes will judge it", async () => {
    const body = await list('')
    const byCode = new Map(body.rows.map((r) => [r.code, r]))
    expect(byCode.get(refundable.code)!.standing).toMatchObject({
      ceilingHalalas: 2_500_000,
      refundWithinCeiling: true,
      canRefund: true,
      canIssue: false,
      canCancel: false,
    })
    expect(byCode.get(draft.code)!.standing).toMatchObject({ canIssue: true, canCancel: true, canRefund: false })
    expect(byCode.get(cancelled.code)!.standing).toMatchObject({ canIssue: false, canCancel: false, canRefund: false })
  })

  it("flips refundWithinCeiling across the accountant's ceiling, where the refund route refuses", async () => {
    /* SAR 22,000 + 15% = SAR 25,300 = 2,530,000 halalas: above the accountant's
     * SAR 25,000. The owner issues it (unlimited); the accountant could not. */
    const big = await invoice(2_200_000, { paid: true })
    const note = await draftNote(big._id)

    const asAccountantDraft = (await list(`?q=${encodeURIComponent(big.code)}`)).rows[0]!
    expect(asAccountantDraft.standing).toMatchObject({ issueWithinCeiling: false, canIssue: false })

    await issueNote(note._id, 'owner')
    const asAccountant = (await list(`?q=${encodeURIComponent(big.code)}`)).rows[0]!
    expect(asAccountant.refundBalanceHalalas).toBe(2_530_000)
    expect(asAccountant.standing).toMatchObject({ refundWithinCeiling: false, canRefund: false })
    const asOwner = (await list(`?q=${encodeURIComponent(big.code)}`, 'owner')).rows[0]!
    expect(asOwner.standing).toMatchObject({ ceilingHalalas: null, refundWithinCeiling: true, canRefund: true })

    /* And the route agrees with the standing. */
    const refused = await post(
      `/credit-notes/${note._id}/refund`,
      await harness.token('accountant'),
      { method: 'Bank transfer' },
      freshKey('refund'),
    )
    expect(refused.statusCode, refused.body).toBe(403)
    expect(refused.json()).toMatchObject({ error: { code: 'approval_required' } })
  })

  it('is gated on invoices:v — a technician is refused', async () => {
    const res = await get('/credit-notes', await harness.token('technician'))
    expect(res.statusCode).toBe(403)
  })

  it('gives a customer (invoices:v, self scope) an empty page and a zero summary', async () => {
    const body = await list('', 'customer')
    expect(body.rows).toEqual([])
    expect(body.summary).toEqual({
      draftCount: 0,
      issuedCount: 0,
      cancelledCount: 0,
      refundOutstandingHalalas: 0,
      refundedHalalas: 0,
    })
  })

  it("shows a neighbour organization none of this organization's credit notes", async () => {
    const body = await list('', 'owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect(body.rows).toEqual([])
    expect(body.page.total).toBe(0)
    expect(body.summary.issuedCount).toBe(0)
  })
})
