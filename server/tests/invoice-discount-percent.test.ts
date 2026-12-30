/** A percentage discount on a typed invoice (`POST /invoices`
 *  `discountPercent`). The form always sent it and the server used to drop it,
 *  so the customer was billed in full. The server now turns it into halalas and
 *  applies the greater of the percentage and the fixed amount, before VAT. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'

let harness: Harness
let accountant: string

beforeAll(async () => {
  harness = await startHarness()
  accountant = await harness.token('accountant')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function create(discount: Record<string, unknown>) {
  const res = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/invoices',
    headers: { authorization: `Bearer ${accountant}`, 'content-type': 'application/json' },
    payload: {
      customerName: 'Percent Customer',
      dueDate: '2031-12-31',
      lines: [{ description: 'Front brake pads', kind: 'part', qty: 1, unitPriceHalalas: 20_000 }],
      ...discount,
    },
  })
  return { status: res.statusCode, raw: res.body, body: res.json() }
}

describe('a percentage discount on a typed invoice', () => {
  it.each([
    ['a percentage alone', { discountPercent: 12.5 }, 2_500, 2_625, 20_125],
    ['a percentage worth more than the amount', { discountHalalas: 1_000, discountPercent: 12.5 }, 2_500, 2_625, 20_125],
    ['an amount worth more than the percentage', { discountHalalas: 5_000, discountPercent: 12.5 }, 5_000, 2_250, 17_250],
    ['no discount', {}, 0, 3_000, 23_000],
  ])('stores the discount, VAT and total for %s', async (_name, discount, off, tax, total) => {
    const created = await create(discount)
    expect(created.status, created.raw).toBe(201)
    expect(created.body).toMatchObject({
      subtotalHalalas: 20_000,
      discountHalalas: off,
      taxHalalas: tax,
      totalHalalas: total,
    })
  })

  it.each([-1, 100.5, 12.345])('refuses %d percent', async (discountPercent) => {
    const refused = await create({ discountPercent })
    expect(refused.status, refused.raw).toBeGreaterThanOrEqual(400)
    expect(refused.status).toBeLessThan(500)
    expect(refused.raw).toContain('discountPercent')
  })
})
