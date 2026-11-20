/** DEF-007 — `POST /estimates/:id/invoice` runs the DF-002 stage guard.
 *
 *  The route copies the estimate's `jobCardId` onto the invoice it raises, so
 *  it makes the same link `POST /invoices` makes — and it used to skip the
 *  `checkInvoiceable` guard that route runs, so an approved estimate became an
 *  invoice against a job still on the ramp. Both routes now share one helper
 *  (`assertJobInvoiceable`, routes/invoices.ts). Pinned here: a pre-delivery
 *  job is refused 422 `rule_violated` on `jobCardId` with the rule's own
 *  sentence, before any insert (no invoice row, no INV number consumed); a job
 *  at delivery or invoiced is raised as before.
 *
 *  Job cards are inserted directly on the platform plane, the
 *  delivery-signoff.test.ts pattern: a job opens at check-in and reaching
 *  delivery through the stage machine would need the whole QC flow, which is
 *  not what is under test.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function post(url: string, bearer: string, body: unknown = {}) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: body as Record<string, unknown>,
  })
}

function patch(url: string, bearer: string, body: unknown = {}) {
  return harness.app.inject({
    method: 'PATCH',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: body as Record<string, unknown>,
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

let jobSeq = 0

async function jobAt(stage: string): Promise<string> {
  const id = ulid()
  const code = `D7${String(++jobSeq).padStart(6, '0')}`
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, 'DEF-007 Fixture', 'Nissan Patrol', 'general', 'in_progress', ${stage})
    `)
  })
  return id
}

/** Raised by the advisor against `jobCardId`, approved by the owner — two
 *  real actors, so the approval's segregation of duties is satisfied. */
async function approvedEstimateFor(jobCardId: string): Promise<{ _id: string; code: string }> {
  const advisor = await harness.token('advisor')
  const created = await post('/estimates', advisor, {
    jobCardId,
    customerName: 'DEF-007 Customer',
    vehicleLabel: 'Nissan Patrol 2022',
    lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 40_000 }],
  })
  expect(created.statusCode, created.body).toBe(201)
  const estimate = created.json() as { _id: string; id: string }
  /* SAL-11: the quote is put forward before it can be decided, so the estimate
   * is sent before the owner approves it. */
  const sent = await patch(`/estimates/${estimate._id}`, advisor, { status: 'sent' })
  expect(sent.statusCode, sent.body).toBe(200)
  const approved = await post(`/estimates/${estimate._id}/approve`, await harness.token('owner'), {})
  expect(approved.statusCode, approved.body).toBe(200)
  return { _id: estimate._id, code: estimate.id }
}

async function invoicesFor(estimateId: string): Promise<number> {
  const [row] = await rows<{ n: number }>(sql`select count(*)::int as n from invoices where estimate_id = ${estimateId}`)
  return Number(row?.n ?? 0)
}

async function invSequence(): Promise<number> {
  const [row] = await rows<{ v: string | null }>(
    sql`select max(last_value)::text as v from document_sequences where org_id = ${SEED.orgId} and doc_type = 'INV'`,
  )
  return Number(row?.v ?? 0)
}

describe('DEF-007: POST /estimates/:id/invoice runs checkInvoiceable when a job card is linked', () => {
  it('refuses an approved estimate against a job still at check-in, writing nothing', async () => {
    const job = await jobAt('checkin')
    const estimate = await approvedEstimateFor(job)
    const before = await invSequence()

    const res = await post(`/estimates/${estimate.code}/invoice`, await harness.token('accountant'), { dueDate: '2031-12-31' })
    expect(res.statusCode, res.body).toBe(422)
    const body = res.json() as { error: { code: string; field: string; message: string } }
    expect(body.error).toMatchObject({ code: 'rule_violated', field: 'jobCardId' })
    expect(body.error.message).toMatch(/reach delivery/)

    expect(await invoicesFor(estimate._id)).toBe(0)
    /* Refused before the insert: no INV number was spent on it. */
    expect(await invSequence()).toBe(before)
  })

  it('refuses every stage short of delivery', async () => {
    for (const stage of ['diagnosis', 'repair', 'qc']) {
      const estimate = await approvedEstimateFor(await jobAt(stage))
      const res = await post(`/estimates/${estimate.code}/invoice`, await harness.token('accountant'), { dueDate: '2031-12-31' })
      expect(res.statusCode, `${stage}: ${res.body}`).toBe(422)
      expect(await invoicesFor(estimate._id)).toBe(0)
    }
  })

  it('raises the invoice once the job has reached delivery, or is already invoiced', async () => {
    for (const stage of ['delivery', 'invoiced']) {
      const job = await jobAt(stage)
      const estimate = await approvedEstimateFor(job)
      const res = await post(`/estimates/${estimate.code}/invoice`, await harness.token('accountant'), { dueDate: '2031-12-31' })
      expect(res.statusCode, `${stage}: ${res.body}`).toBe(201)
      expect(res.json()).toMatchObject({ status: 'draft', estimateId: estimate._id })
      expect(await invoicesFor(estimate._id)).toBe(1)
    }
  })

  it('leaves POST /invoices refusing a pre-delivery job exactly as before (the shared helper)', async () => {
    const job = await jobAt('checkin')
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/invoices',
      headers: { authorization: `Bearer ${await harness.token('accountant')}`, 'content-type': 'application/json' },
      payload: {
        customerName: 'DF-002 Customer',
        jobCardId: job,
        dueDate: '2031-12-31',
        lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 1_000 }],
      },
    })
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json()).toMatchObject({ error: { code: 'rule_violated', field: 'jobCardId' } })
  })
})
