/** An invoice ZATCA rejected can be cancelled and billed again (ZATCA-3),
 *  against the local Fatoora mock: its row serves the reasons, and the cancel
 *  releases the job card and the estimate it held. */
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { MockFatoora } from '../src/zatca/mock/fatoora'
import type { Harness } from './harness'
import { approvedEstimate, customerWith, dayFromNow, deliveredJob, rowsOf, startOnboarded, type Send } from './zatca/company-invoices'

let harness: Harness
let mock: MockFatoora
let send: Send
let customerId: string
let jobCardId: string
let estimateId: string
let rejected: string

const REASON = 'buyer address incomplete'
const raise = () => send('POST', `/estimates/${estimateId}/invoice`, 'accountant', { jobCardId, dueDate: dayFromNow(30) })

beforeAll(async () => {
  ;({ harness, mock, send } = await startOnboarded())
  customerId = await customerWith(send, {
    vatNumber: '311111111100003',
    street: 'Test Street',
    buildingNumber: '7788',
    district: 'Test District',
    city: 'Riyadh',
    postalCode: '12611',
  })
  jobCardId = await deliveredJob(harness)
  estimateId = await approvedEstimate(send, { customerId, jobCardId })
  const draft = await raise()
  expect(draft.status, draft.raw).toBe(201)
  rejected = draft.body._id
  mock.failNext('/invoices/clearance/single', {
    status: 400,
    body: {
      clearanceStatus: 'NOT_CLEARED',
      validationResults: { status: 'ERROR', errorMessages: [{ code: 'BR-KSA-17', message: REASON }] },
    },
  })
  const issued = await send('POST', `/invoices/${rejected}/issue`, 'accountant', {})
  expect(issued.body, issued.raw).toMatchObject({ status: 'rejected', zatcaStatus: 'rejected' })
}, 120_000)

afterAll(async () => {
  await harness?.close()
  await mock?.stop()
})

const cancel = (role: 'advisor' | 'accountant', body: object) => send('POST', `/zatca/invoices/${rejected}/cancel`, role, body)

describe('a rejected invoice', () => {
  it('serves the reasons to staff, and not to the customer it bills', async () => {
    const row = await send('GET', `/invoices/${rejected}`, 'accountant')
    expect(row.body.zatcaErrors).toHaveLength(1)
    expect(row.body.zatcaErrors[0]).toContain(REASON)

    const own = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/invoices/${rejected}`,
      headers: { authorization: `Bearer ${await harness.token('customer', { customerId })}` },
    })
    expect(own.statusCode, own.body).toBe(200)
    expect(own.json()).toMatchObject({ zatcaErrors: [] })
  })

  it('holds its job card until it is cancelled', async () => {
    expect((await raise()).status).toBe(409)
  })

  it('is cancelled only with invoices:e and a reason', async () => {
    expect((await cancel('advisor', { reason: 'Wrong address' })).status).toBe(403)
    expect((await cancel('accountant', { reason: '  ' })).status).toBe(400)
    const done = await cancel('accountant', { reason: 'Wrong address' })
    expect(done.body, done.raw).toMatchObject({ status: 'cancelled', zatcaStatus: 'rejected' })
    const [audit] = await rowsOf<{ reason: string }>(
      harness,
      sql`select reason from audit_log where entity_id = ${rejected} and action = 'transition' order by ts desc limit 1`,
    )
    expect(audit!.reason).toBe('Wrong address')
    expect((await send('GET', `/invoices/${rejected}`, 'accountant')).body.zatcaErrors).toHaveLength(1)
  })

  it('leaves the same job card and estimate free to be invoiced again, and the new one clears', async () => {
    const again = await raise()
    expect(again.status, again.raw).toBe(201)
    expect(again.body._id).not.toBe(rejected)
    expect(again.body.jobCardId).toBe(jobCardId)
    const issued = await send('POST', `/invoices/${again.body._id}/issue`, 'accountant', {})
    expect(issued.body, issued.raw).toMatchObject({ status: 'unpaid', zatcaStatus: 'cleared', zatcaErrors: [] })
  })
})
