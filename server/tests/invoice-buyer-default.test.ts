/** The buyer a new invoice starts with (ZATCA-2): what is taken from the
 *  customer's partner record, what is not, and who may read it. This API runs in
 *  `ZATCA_MODE=off`, so it also pins that issuing there is unchanged. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { approvedEstimate, customerWith, dayFromNow, senderFor } from './zatca/company-invoices'

let harness: Harness
const send = senderFor(() => harness)

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)
afterAll(async () => {
  await harness?.close()
})

const VAT = '311111111100003'
const OTHER_VAT = '322222222200003'
const ADDRESS = { street: 'Test Street', buildingNumber: '7788', district: 'Test District', city: 'Riyadh', postalCode: '12611' }

const create = (customerId: string, extra: object = {}) =>
  send('POST', '/invoices', 'frontdesk', {
    customerId,
    customerName: 'Company Buyer',
    dueDate: dayFromNow(30),
    lines: [{ description: 'Oil service', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
    ...extra,
  })

describe('what the invoice carries', () => {
  it('fills both for someone without accounting access', async () => {
    const customerId = await customerWith(send, { vatNumber: VAT, ...ADDRESS })
    expect((await create(customerId)).body).toMatchObject({ buyerVatNumber: VAT, buyerAddress: ADDRESS })
  })

  it('takes a part recorded only in Arabic', async () => {
    const { street: _english, ...rest } = ADDRESS
    const customerId = await customerWith(send, { vatNumber: VAT, ...rest, streetAr: 'شارع الاختبار' })
    expect((await create(customerId)).body.buyerAddress).toMatchObject({ street: 'شارع الاختبار', city: 'Riyadh' })
  })

  it.each(['street', 'buildingNumber', 'district', 'city', 'postalCode'] as const)('leaves the address out when %s is missing', async (part) => {
    const customerId = await customerWith(send, { vatNumber: VAT, ...ADDRESS, [part]: null })
    expect((await create(customerId)).body).toMatchObject({ buyerVatNumber: VAT, buyerAddress: null })
  })

  it('keeps what was sent, and never pairs a typed VAT number with the customer’s address', async () => {
    const customerId = await customerWith(send, { vatNumber: VAT, ...ADDRESS })
    expect((await create(customerId, { buyerVatNumber: OTHER_VAT })).body).toMatchObject({
      buyerVatNumber: OTHER_VAT,
      buyerAddress: null,
    })
    const typed = { ...ADDRESS, street: 'Another Street' }
    expect((await create(customerId, { buyerVatNumber: VAT, buyerAddress: typed })).body).toMatchObject({ buyerAddress: typed })
    expect((await create(customerId, { buyerVatNumber: null, buyerAddress: null })).body).toMatchObject({
      buyerVatNumber: null,
      buyerAddress: null,
    })
  })

  it('fills an invoice raised from an estimate, and what was sent still wins', async () => {
    const customerId = await customerWith(send, { vatNumber: VAT, ...ADDRESS })
    const raise = async (extra: object) =>
      (await send('POST', `/estimates/${await approvedEstimate(send, { customerId })}/invoice`, 'accountant', { dueDate: dayFromNow(30), ...extra })).body
    expect(await raise({})).toMatchObject({ buyerVatNumber: VAT, buyerAddress: ADDRESS })
    expect(await raise({ buyerVatNumber: OTHER_VAT })).toMatchObject({ buyerVatNumber: OTHER_VAT, buyerAddress: null })
  })

  it('still issues a company invoice with no address while the mode is off', async () => {
    const customerId = await customerWith(send, { vatNumber: VAT })
    const draft = await create(customerId)
    const issued = await send('POST', `/invoices/${draft.body._id}/issue`, 'accountant', {})
    expect(issued.status, issued.raw).toBe(200)
    expect(issued.body).toMatchObject({ status: 'unpaid', zatcaStatus: null, zatcaProfile: null, buyerVatNumber: VAT })
    expect(issued.body.qrCode).toBeTruthy()
  })
})

describe('GET /invoices/default-buyer', () => {
  it('gives whoever raises invoices the parts on record, and refuses who does not', async () => {
    const customerId = await customerWith(send, { vatNumber: VAT, ...ADDRESS, postalCode: null, crNumber: '1010010000' })
    const url = `/invoices/default-buyer?customerId=${customerId}`
    expect((await send('GET', url, 'frontdesk')).body).toEqual({
      buyerVatNumber: VAT,
      ...ADDRESS,
      postalCode: null,
      additionalNumber: null,
    })
    for (const role of ['technician', 'callcenter', 'customer'] as const) {
      expect((await send('GET', url, role)).status, role).toBe(403)
    }
  })

  it('answers 404 for another organization’s customer', async () => {
    const customerId = await customerWith(send, { vatNumber: VAT, ...ADDRESS })
    const res = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/invoices/default-buyer?customerId=${customerId}`,
      headers: { authorization: `Bearer ${await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })}` },
    })
    expect(res.statusCode).toBe(404)
  })
})
