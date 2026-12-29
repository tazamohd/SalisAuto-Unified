/** A company customer's invoice can be issued (ZATCA-2), against the local
 *  Fatoora mock: the buyer's VAT number and address come from the customer's
 *  partner record, so the invoice is standard and clears. */
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { MockFatoora } from '../src/zatca/mock/fatoora'
import type { Harness } from './harness'
import { approvedEstimate, customerWith, dayFromNow, deliveredJob, rowsOf, startOnboarded, type Send } from './zatca/company-invoices'

let harness: Harness
let mock: MockFatoora
let send: Send

beforeAll(async () => {
  ;({ harness, mock, send } = await startOnboarded())
}, 120_000)

afterAll(async () => {
  await harness?.close()
  await mock?.stop()
})

const VAT = '311111111100003'
const ADDRESS = { street: 'Test Street', buildingNumber: '7788', district: 'Test District', city: 'Riyadh', postalCode: '12611' }
const body = (customerId: string, extra: object = {}) => ({
  customerId,
  customerName: 'Company Buyer',
  dueDate: dayFromNow(30),
  lines: [{ description: 'Oil service', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
  ...extra,
})

describe('a company with a full address', () => {
  it('invoiced from the form, issues as standard and clears', async () => {
    const customerId = await customerWith(send, { vatNumber: VAT, ...ADDRESS })
    const draft = await send('POST', '/invoices', 'accountant', body(customerId))
    expect(draft.body, draft.raw).toMatchObject({ buyerVatNumber: VAT, buyerAddress: { ...ADDRESS, country: 'SA' } })

    const issued = await send('POST', `/invoices/${draft.body._id}/issue`, 'accountant', {})
    expect(issued.body, issued.raw).toMatchObject({ status: 'unpaid', zatcaProfile: 'standard', zatcaStatus: 'cleared' })
    const [row] = await rowsOf<{ signed_xml: string }>(harness, sql`select signed_xml from invoices where id = ${draft.body._id}`)
    expect(row!.signed_xml).toContain(VAT)
    expect(row!.signed_xml).toContain('Test Street')
  })

  it('invoiced from an estimate, issues as standard and clears', async () => {
    const customerId = await customerWith(send, { vatNumber: VAT, ...ADDRESS })
    const estimate = await approvedEstimate(send, { customerId, jobCardId: await deliveredJob(harness) })
    const draft = await send('POST', `/estimates/${estimate}/invoice`, 'accountant', { dueDate: dayFromNow(30) })
    expect(draft.status, draft.raw).toBe(201)
    const issued = await send('POST', `/invoices/${draft.body._id}/issue`, 'accountant', {})
    expect(issued.body, issued.raw).toMatchObject({ status: 'unpaid', zatcaProfile: 'standard', zatcaStatus: 'cleared' })
  })
})

describe('a company with an incomplete address', () => {
  it('is refused in both languages naming the address, and clears once it is added', async () => {
    const { postalCode: _missing, ...partial } = ADDRESS
    const customerId = await customerWith(send, { vatNumber: VAT, ...partial })
    const estimate = await approvedEstimate(send, { customerId })
    const draft = await send('POST', `/estimates/${estimate}/invoice`, 'accountant', { dueDate: dayFromNow(30) })
    expect(draft.body, draft.raw).toMatchObject({ buyerVatNumber: VAT, buyerAddress: null })

    const refused = await send('POST', `/invoices/${draft.body._id}/issue`, 'accountant', {})
    expect(refused.status, refused.raw).toBe(422)
    expect(refused.body.error).toMatchObject({ code: 'rule_violated', field: 'buyerAddress' })
    expect(refused.body.error.messages.en).toMatch(/national address/)
    expect(refused.body.error.messages.ar).toMatch(/العنوان الوطني/)

    const patched = await send('PATCH', `/invoices/${draft.body._id}`, 'accountant', { buyerAddress: ADDRESS })
    expect(patched.body, patched.raw).toMatchObject({ buyerAddress: ADDRESS })
    const issued = await send('POST', `/invoices/${draft.body._id}/issue`, 'accountant', {})
    expect(issued.body, issued.raw).toMatchObject({ status: 'unpaid', zatcaStatus: 'cleared' })
  })
})

describe('a customer with no VAT number', () => {
  it('stays simplified and is reported', async () => {
    const customerId = await customerWith(send, ADDRESS)
    const draft = await send('POST', '/invoices', 'accountant', body(customerId))
    expect(draft.body, draft.raw).toMatchObject({ buyerVatNumber: null, buyerAddress: null })
    const issued = await send('POST', `/invoices/${draft.body._id}/issue`, 'accountant', {})
    expect(issued.body, issued.raw).toMatchObject({ status: 'unpaid', zatcaProfile: 'simplified' })
    /* Reporting runs in the background, after the answer. */
    await expect
      .poll(async () => (await send('GET', `/invoices/${draft.body._id}`, 'accountant')).body.zatcaStatus, { timeout: 10_000 })
      .toBe('reported')
  })
})
