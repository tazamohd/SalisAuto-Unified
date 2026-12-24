/** An invoice typed on `/invoice-create` names the estimate its lines came from
 *  (`POST /invoices` with `estimateId`).
 *
 *  - The link is stored, and that estimate cannot be billed a second time.
 *  - The estimate must exist in the caller's organization, be approved, and
 *    belong to the job card the invoice bills.
 *  - The invoice may come to less than was approved, never to more: when it is
 *    created, when its draft is edited, and when it is issued.
 *  - Cancelling or fully crediting the invoice releases the estimate
 *    (migration 0201), and a discount code used on it is still spent once.
 *
 *  Job cards are inserted at the delivery stage on the platform plane, as in
 *  invoice-job-card-once.test.ts: reaching delivery is not under test here. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let owner: string
let advisor: string
let accountant: string

beforeAll(async () => {
  harness = await startHarness()
  owner = await harness.token('owner')
  advisor = await harness.token('advisor')
  accountant = await harness.token('accountant')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

async function send(method: Method, url: string, bearer: string, body?: unknown) {
  const res = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { payload: body as Record<string, unknown> } : {}),
  })
  return { status: res.statusCode, raw: res.body, body: res.body ? res.json() : null }
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

let seq = 0

async function deliveredJob(): Promise<string> {
  const id = ulid()
  await rows(sql`
    insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
    values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`JL${String(++seq).padStart(6, '0')}`}, 'Link Fixture', 'Toyota Hilux', 'general', 'in_progress', 'delivery')
  `)
  return id
}

const line = (unitPriceHalalas: number) => ({ description: 'Oil service', kind: 'labour', qty: 1, unitPriceHalalas })

interface Estimate {
  _id: string
  id: string
}

/** An estimate for 200.00 SAR before VAT; approved unless told otherwise. */
async function estimateFor(jobCardId: string | undefined, options: { approve?: boolean; code?: string } = {}): Promise<Estimate> {
  const created = await send('POST', '/estimates', advisor, {
    ...(jobCardId ? { jobCardId } : {}),
    customerName: 'Link Customer',
    vehicleLabel: 'Toyota Hilux 2023',
    lines: [line(20_000)],
  })
  expect(created.status, created.raw).toBe(201)
  const id = created.body._id as string
  if (options.code) {
    const applied = await send('POST', `/estimates/${id}/apply-discount-code`, advisor, { code: options.code })
    expect(applied.status, applied.raw).toBe(200)
  }
  if (options.approve !== false) {
    expect((await send('PATCH', `/estimates/${id}`, advisor, { status: 'sent' })).status).toBe(200)
    const approved = await send('POST', `/estimates/${id}/approve`, owner, {})
    expect(approved.status, approved.raw).toBe(200)
  }
  return { _id: id, id: created.body.id }
}

function invoiceBody(jobCardId: string | undefined, estimateId: string | undefined, unitPriceHalalas = 20_000) {
  return {
    ...(jobCardId ? { jobCardId } : {}),
    ...(estimateId ? { estimateId } : {}),
    customerName: 'Link Customer',
    dueDate: '2031-12-31',
    lines: [line(unitPriceHalalas)],
  }
}

async function invoicesOf(estimateId: string): Promise<number> {
  const [row] = await rows<{ n: number }>(sql`select count(*)::int as n from invoices where estimate_id = ${estimateId}`)
  return Number(row?.n)
}

describe('the link', () => {
  it('is stored, and the estimate cannot be billed again', async () => {
    const job = await deliveredJob()
    const estimate = await estimateFor(job)

    const first = await send('POST', '/invoices', accountant, invoiceBody(job, estimate._id))
    expect(first.status, first.raw).toBe(201)
    expect(first.body.estimateId).toBe(estimate._id)

    const typed = await send('POST', '/invoices', accountant, invoiceBody(job, estimate._id))
    expect(typed.status, typed.raw).toBe(409)
    expect(typed.body.error.message).toContain(first.body.id)
    const raised = await send('POST', `/estimates/${estimate._id}/invoice`, accountant, { dueDate: '2031-12-31' })
    expect(raised.status, raised.raw).toBe(409)
    expect(raised.body.error.message).toContain(first.body.id)
    expect(await invoicesOf(estimate._id)).toBe(1)
  })

  it('holds an estimate that has no job card behind it', async () => {
    const estimate = await estimateFor(undefined)
    expect((await send('POST', '/invoices', accountant, invoiceBody(undefined, estimate._id))).status).toBe(201)
    const again = await send('POST', '/invoices', accountant, invoiceBody(undefined, estimate._id))
    expect(again.status, again.raw).toBe(409)
    expect(again.body.error.message).toContain(estimate.id)
  })

  it('is written on the estimate’s own trail', async () => {
    const job = await deliveredJob()
    const estimate = await estimateFor(job)
    const created = await send('POST', '/invoices', accountant, invoiceBody(job, estimate._id))
    expect(created.status, created.raw).toBe(201)
    const [entry] = await rows<{ after: { invoiceId?: string } }>(
      sql`select after from audit_log where entity = 'estimate' and entity_id = ${estimate._id} and reason = 'invoiced'`,
    )
    expect(entry?.after.invoiceId).toBe(created.body._id)
  })

  it('cannot be moved to another estimate by an edit', async () => {
    const job = await deliveredJob()
    const estimate = await estimateFor(job)
    const other = await estimateFor(job)
    const created = await send('POST', '/invoices', accountant, invoiceBody(job, estimate._id))
    await send('PATCH', `/invoices/${created.body.id}`, accountant, { estimateId: other._id, notes: 'moved' })
    expect(await invoicesOf(other._id)).toBe(0)
    expect(await invoicesOf(estimate._id)).toBe(1)
  })
})

describe('which estimate may be named', () => {
  it('refuses one that does not exist, and another organization’s the same way', async () => {
    const job = await deliveredJob()
    const otherOrg = ulid()
    const theirs = ulid()
    await rows(sql`insert into organizations (id, name, slug) values (${otherOrg}, 'Other Garage', ${`link-${otherOrg.slice(-8).toLowerCase()}`})`)
    await rows(sql`
      insert into estimates (id, org_id, code, customer_name, vehicle_label, status, total_halalas)
      values (${theirs}, ${otherOrg}, 'EST-THEIRS', 'Theirs', 'Theirs', 'approved', 23000)
    `)
    const missing = await send('POST', '/invoices', accountant, invoiceBody(job, ulid()))
    const foreign = await send('POST', '/invoices', accountant, invoiceBody(job, theirs))
    expect(missing.status, missing.raw).toBe(400)
    expect(foreign.status, foreign.raw).toBe(400)
    expect(missing.body.error.field).toBe('estimateId')
    expect(foreign.body.error.message).toBe(missing.body.error.message)
    expect(await invoicesOf(theirs)).toBe(0)
  })

  it('refuses one from another job card, or with the job card left out', async () => {
    const estimate = await estimateFor(await deliveredJob())
    for (const job of [await deliveredJob(), undefined]) {
      const res = await send('POST', '/invoices', accountant, invoiceBody(job, estimate._id))
      expect(res.status, res.raw).toBe(422)
      expect(res.body.error.field).toBe('estimateId')
    }
    expect(await invoicesOf(estimate._id)).toBe(0)
  })

  it('refuses one the customer has not approved', async () => {
    const job = await deliveredJob()
    const estimate = await estimateFor(job, { approve: false })
    const res = await send('POST', '/invoices', accountant, invoiceBody(job, estimate._id))
    expect(res.status, res.raw).toBe(422)
    expect(res.body.error.message).toContain(estimate.id)
    expect(await invoicesOf(estimate._id)).toBe(0)
  })
})

describe('what may be billed', () => {
  it('accepts less than was approved and refuses more, in both languages', async () => {
    const job = await deliveredJob()
    const estimate = await estimateFor(job)

    const above = await send('POST', '/invoices', accountant, invoiceBody(job, estimate._id, 20_001))
    expect(above.status, above.raw).toBe(409)
    expect(above.body.error.messages.en).toContain(estimate.id)
    expect(above.body.error.messages.ar).toContain(estimate.id)
    expect(await invoicesOf(estimate._id)).toBe(0)

    const below = await send('POST', '/invoices', accountant, invoiceBody(job, estimate._id, 15_000))
    expect(below.status, below.raw).toBe(201)
    expect(below.body.estimateId).toBe(estimate._id)
  })

  it('refuses a draft edited above the approved total, and leaves it as it was', async () => {
    const job = await deliveredJob()
    const estimate = await estimateFor(job)
    const draft = await send('POST', '/invoices', accountant, invoiceBody(job, estimate._id))
    const edited = await send('PATCH', `/invoices/${draft.body.id}`, accountant, { lines: [line(30_000)] })
    expect(edited.status, edited.raw).toBe(409)
    const read = await send('GET', `/invoices/${draft.body.id}`, accountant)
    expect(read.body.totalHalalas).toBe(23_000)
  })

  it('refuses to issue a draft whose discount code was taken off after approval', async () => {
    const code = `LINK${seq}${Date.now() % 100_000}`
    const made = await send('POST', '/discount-codes', owner, { code, label: 'Link', kind: 'percent', value: 1000 })
    expect(made.status, made.raw).toBe(201)
    const job = await deliveredJob()
    const estimate = await estimateFor(job, { code })
    const draft = await send('POST', `/estimates/${estimate._id}/invoice`, accountant, { dueDate: '2031-12-31' })
    expect(draft.status, draft.raw).toBe(201)
    const removed = await send('DELETE', `/invoices/${draft.body._id}/apply-discount-code`, advisor)
    expect(removed.status, removed.raw).toBe(200)

    const issued = await send('POST', `/invoices/${draft.body.id}/issue`, owner, {})
    expect(issued.status, issued.raw).toBe(409)
    expect(issued.body.error.message).toContain(estimate.id)
  })
})

describe('releasing the estimate (0201)', () => {
  it('lets a cancelled draft’s estimate be billed again, from either route', async () => {
    const job = await deliveredJob()
    const estimate = await estimateFor(job)
    const first = await send('POST', '/invoices', accountant, invoiceBody(job, estimate._id))
    expect((await send('PATCH', `/invoices/${first.body.id}`, accountant, { status: 'cancelled' })).status).toBe(200)
    const second = await send('POST', `/estimates/${estimate._id}/invoice`, accountant, { dueDate: '2031-12-31' })
    expect(second.status, second.raw).toBe(201)
    expect((await send('PATCH', `/invoices/${second.body.id}`, accountant, { status: 'cancelled' })).status).toBe(200)
    const third = await send('POST', '/invoices', accountant, invoiceBody(job, estimate._id))
    expect(third.status, third.raw).toBe(201)
  })

  it('keeps the index refusing a second live invoice when the routes are bypassed', async () => {
    const estimate = await estimateFor(undefined)
    const insert = (status: string) =>
      rows(sql`
        insert into invoices (id, org_id, branch_id, code, customer_name, estimate_id, due_date, status)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`LNK-${++seq}`}, 'Index', ${estimate._id}, '2031-12-31', ${status})
      `)
    await insert('cancelled')
    await insert('credited')
    await insert('unpaid')
    await expect(insert('draft')).rejects.toMatchObject({ cause: { constraint_name: 'invoices_estimate_once_idx' } })
  })

  it('spends a discount code once however often the estimate is billed again', async () => {
    const code = `AGAIN${seq}${Date.now() % 100_000}`
    const made = await send('POST', '/discount-codes', owner, { code, label: 'Again', kind: 'percent', value: 1000 })
    expect(made.status, made.raw).toBe(201)
    const job = await deliveredJob()
    const estimate = await estimateFor(job, { code })
    const body = { ...invoiceBody(job, estimate._id), discountHalalas: 2_000 }

    const first = await send('POST', '/invoices', accountant, body)
    expect(first.status, first.raw).toBe(201)
    expect((await send('PATCH', `/invoices/${first.body.id}`, accountant, { status: 'cancelled' })).status).toBe(200)
    const second = await send('POST', '/invoices', accountant, body)
    expect(second.status, second.raw).toBe(201)

    const used = await rows<{ invoice_id: string | null; estimate_id: string | null }>(sql`
      select r.invoice_id, r.estimate_id from discount_code_redemptions r
        join discount_codes c on c.id = r.discount_code_id where c.code = ${code}
    `)
    expect(used).toEqual([{ invoice_id: second.body._id, estimate_id: null }])
  })
})
