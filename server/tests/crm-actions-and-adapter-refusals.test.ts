/** The CRM actions that move money between records, and the external
 *  adapters this build ships unconfigured.
 *
 *  - Converting a lead carries its value into the new opportunity to the
 *    halala, once; renewing a fleet contract writes the new contract value and
 *    term and nothing it was not given.
 *  - Campaign dispatch, OBD rescan / clear-codes and the customer-approval OTP
 *    each depend on an external service. Unconfigured, each refuses with 503
 *    (§40) — and because the refusal happens inside the transaction, nothing
 *    the action would have written survives: no status flip, no reading, no
 *    audit row claiming a message went out.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

beforeAll(async () => {
  /* The refusals this file asserts are the default configuration's. Pin the
   * transports so a developer's server/.env (OTP_TRANSPORT=log) cannot make
   * the default lane issue codes where this expects the honest 503. */
  process.env.OTP_TRANSPORT = 'unconfigured'
  process.env.MESSAGING_TRANSPORT = 'unconfigured'
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('POST /crm/leads/:id/convert', () => {
  it('carries the lead value into one opportunity, idempotently', async () => {
    const lead = expectStatus(
      await api('advisor').post('/api/v1/crm/leads', undefined, {
        name: 'Fleet prospect',
        company: 'Najd Logistics',
        valueHalalas: 12_345_678,
        score: 60,
      }),
      201,
    )
    expectStatus(await api('frontdesk').post('/api/v1/crm/leads/:id/convert', { id: lead._id }, {}), 403)
    expectStatus(await api('advisor', OTHER).post('/api/v1/crm/leads/:id/convert', { id: lead._id }, {}), 404)

    const converted = await api('advisor').post('/api/v1/crm/leads/:id/convert', { id: lead._id }, { ownerName: 'Sara' })
    const opportunity = expectStatus(converted, 201)
    expect(opportunity).toMatchObject({ name: 'Fleet prospect', owner: 'Sara', prob: '60%' })
    expect(opportunity.value).toBe(lead.value)

    const again = await api('advisor').post('/api/v1/crm/leads/:id/convert', { id: lead._id }, {})
    expect(expectStatus(again, 200)._id).toBe(opportunity._id)
    const read = expectStatus(await api('advisor').get('/api/v1/crm/leads/:id', { id: lead._id }), 200)
    expect(read.stage).toBe('converted')
    expect(await auditFor(api('owner'), lead._id, 'transition')).toHaveLength(1)
  })
})

describe('POST /fleets/:id/renew', () => {
  it('writes the new term and value, and refuses a view-only role and another tenant', async () => {
    const fleet = expectStatus(
      await api('manager').post('/api/v1/fleets', undefined, {
        name: 'Renewal Fleet',
        contractStatus: 'expired',
        contractValueHalalas: 5_000_000,
        contactName: 'Hamad',
      }),
      201,
    )
    expectStatus(
      await api('technician').post('/api/v1/fleets/:id/renew', { id: fleet._id }, { contractEndDate: '2027-12-31' }),
      403,
    )
    expectStatus(
      await api('manager', OTHER).post('/api/v1/fleets/:id/renew', { id: fleet._id }, { contractEndDate: '2027-12-31' }),
      404,
    )
    expectStatus(await api('manager').post('/api/v1/fleets/:id/renew', { id: fleet._id }, {}), 400)

    const renewed = await api('manager').post('/api/v1/fleets/:id/renew', { id: fleet._id }, {
      contractEndDate: '2027-12-31',
      contractValueHalalas: 6_250_000,
    })
    expect(expectStatus(renewed, 200)).toMatchObject({
      contract: 'active',
      contractValueHalalas: 6_250_000,
      contact: 'Hamad',
      name: 'Renewal Fleet',
    })
  })
})

describe('unconfigured adapters refuse honestly and write nothing', () => {
  it('campaign dispatch: 503, and the campaign is still a draft', async () => {
    const campaign = expectStatus(
      await api('manager').post('/api/v1/crm/campaigns', undefined, { name: 'Unsent SMS', type: 'sms' }),
      201,
    )
    const sent = await api('manager').post('/api/v1/crm/campaigns/:id/send', { id: campaign._id }, {})
    expect(sent.status, sent.text).toBe(503)
    const read = expectStatus(await api('manager').get('/api/v1/crm/campaigns/:id', { id: campaign._id }), 200)
    expect(read.status).toBe(campaign.status)
    expect(read._version).toBe(campaign._version)
  })

  it('OBD rescan and clear-codes: 503, and the device and its readings are unchanged', async () => {
    const [device] = expectStatus(await api('manager').get('/api/v1/diagnostics/devices'), 200).rows as { _id: string; _version: number }[]
    const before = expectStatus(await api('manager').get('/api/v1/diagnostics/devices/:id/readings', { id: device!._id }), 200)
    for (const pattern of ['/api/v1/diagnostics/devices/:id/rescan', '/api/v1/diagnostics/devices/:id/clear-codes']) {
      const refused = await api('manager').post(pattern, { id: device!._id }, {})
      expect(refused.status, `${pattern}: ${refused.text}`).toBe(503)
    }
    const after = expectStatus(await api('manager').get('/api/v1/diagnostics/devices/:id/readings', { id: device!._id }), 200)
    expect(after).toEqual(before)
    const reread = expectStatus(await api('manager').get('/api/v1/diagnostics/devices/:id', { id: device!._id }), 200)
    expect(reread._version).toBe(device!._version)
    /* The refusal is not a way round the grant or the tenant. */
    expectStatus(await api('parts').post('/api/v1/diagnostics/devices/:id/rescan', { id: device!._id }, {}), 403)
    expectStatus(await api('manager', OTHER).post('/api/v1/diagnostics/devices/:id/rescan', { id: device!._id }, {}), 404)
  })

  it('customer-approval OTP: 503, no audit row claims a code was sent, no signature', async () => {
    const [customer] = expectStatus(await api('advisor').get('/api/v1/customers'), 200).rows as { _id: string; phone: string }[]
    expect(customer!.phone).toBeTruthy()
    const estimate = expectStatus(
      await api('advisor').post('/api/v1/estimates', undefined, {
        customerId: customer!._id,
        customerName: 'OTP Customer',
        vehicleLabel: 'GMC Yukon 2020',
        lines: [{ description: 'Alignment', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
      }),
      201,
    )
    const requested = await api('advisor').post('/api/v1/estimates/:id/request-approval-otp', { id: estimate.id }, {})
    expect(requested.status, requested.text).toBe(503)
    expect(await auditFor(api('owner'), estimate._id, 'command')).toHaveLength(0)
    const read = expectStatus(await api('advisor').get('/api/v1/estimates/:id', { id: estimate.id }), 200)
    expect(read).toMatchObject({ customerSignedAt: null, status: 'draft' })
    expectStatus(await api('technician').post('/api/v1/estimates/:id/request-approval-otp', { id: estimate.id }, {}), 403)
  })
})
