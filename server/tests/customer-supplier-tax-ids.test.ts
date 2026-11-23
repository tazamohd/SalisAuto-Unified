/** Tax identity on the two trading masters (live audit M4 / M12, `drizzle/0176`).
 *
 *  - A supplier's VAT registration number and CR round-trip through the
 *    collection boundary — the figures an input-VAT claim is made against.
 *  - A customer's VAT/CR round-trip the same way, and the list's type filter
 *    answers from the stored `type` column, so "Corporate" on the Customers
 *    screen is the database's answer, not the page's.
 *  - A malformed VAT (not 15 digits `3…3`) or CR (not 10 digits) is refused
 *    with the field named, on create and on update, for both masters —
 *    the same `vatNumber`/`crNumber` validators partners and supplier bills
 *    already use.
 *  - Absent stays null: the columns are nullable on purpose, and a PATCH that
 *    does not name them leaves them alone.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'

let harness: Harness

const VAT = '300123456789013' // 15 digits, starts and ends with 3
const VAT2 = '310987654321003'
const CR = '1010123456' // 10 digits

let seq = 0
const freshPhone = () => `+9665${String(Date.now() % 100_000_000).padStart(8, '0').slice(0, 7)}${(seq += 1) % 10}`

async function call(
  method: 'GET' | 'POST' | 'PATCH',
  url: string,
  body?: Record<string, unknown>,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const response = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${await harness.token('owner')}` },
    payload: body,
  })
  return { status: response.statusCode, json: response.json() as Record<string, unknown> }
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('supplier VAT and CR (M4)', () => {
  it('round-trips vatNumber and crNumber through create, read and update', async () => {
    const created = await call('POST', '/procurement/suppliers', {
      name: 'Tax Ids Supplier',
      vatNumber: VAT,
      crNumber: CR,
    })
    expect(created.status, JSON.stringify(created.json)).toBe(201)
    expect(created.json.vatNumber).toBe(VAT)
    expect(created.json.crNumber).toBe(CR)

    const id = created.json._id as string
    const read = await call('GET', `/procurement/suppliers/${id}`)
    expect(read.status).toBe(200)
    expect(read.json.vatNumber).toBe(VAT)
    expect(read.json.crNumber).toBe(CR)

    const patched = await call('PATCH', `/procurement/suppliers/${id}`, { vatNumber: VAT2 })
    expect(patched.status, JSON.stringify(patched.json)).toBe(200)
    expect(patched.json.vatNumber).toBe(VAT2)
    /* A PATCH that does not name crNumber leaves it alone. */
    expect(patched.json.crNumber).toBe(CR)
  })

  it('a supplier created without them reads null, not empty string', async () => {
    const created = await call('POST', '/procurement/suppliers', { name: 'No Tax Ids Yet' })
    expect(created.status, JSON.stringify(created.json)).toBe(201)
    expect(created.json.vatNumber).toBeNull()
    expect(created.json.crNumber).toBeNull()
  })

  it('refuses a malformed VAT number, naming the field', async () => {
    const created = await call('POST', '/procurement/suppliers', {
      name: 'Bad VAT Supplier',
      vatNumber: '1234567890123', // 13 digits, wrong shape
    })
    expect(created.status).toBe(400)
    const error = created.json.error as { field?: string; message: string }
    expect(error.field).toBe('vatNumber')
    expect(error.message).toBe('not a VAT number')
  })

  it('refuses a malformed CR number, naming the field', async () => {
    const created = await call('POST', '/procurement/suppliers', {
      name: 'Bad CR Supplier',
      crNumber: '12345', // not 10 digits
    })
    expect(created.status).toBe(400)
    const error = created.json.error as { field?: string; message: string }
    expect(error.field).toBe('crNumber')
    expect(error.message).toBe('not a CR number')
  })
})

describe('customer type, VAT and CR (M12)', () => {
  it('round-trips a corporate customer with vatNumber and crNumber', async () => {
    const created = await call('POST', '/customers', {
      name: 'Riyadh Logistics Co',
      phone: freshPhone(),
      type: 'fleet',
      vatNumber: VAT,
      crNumber: CR,
    })
    expect(created.status, JSON.stringify(created.json)).toBe(201)
    expect(created.json.type).toBe('fleet')
    expect(created.json.vatNumber).toBe(VAT)
    expect(created.json.crNumber).toBe(CR)

    const id = created.json._id as string
    const patched = await call('PATCH', `/customers/${id}`, { vatNumber: VAT2 })
    expect(patched.status, JSON.stringify(patched.json)).toBe(200)
    expect(patched.json.vatNumber).toBe(VAT2)
    expect(patched.json.crNumber).toBe(CR)
  })

  it('an individual carries null tax identity by default', async () => {
    const created = await call('POST', '/customers', {
      name: 'Walk-in Individual',
      phone: freshPhone(),
    })
    expect(created.status, JSON.stringify(created.json)).toBe(201)
    expect(created.json.type).toBe('individual')
    expect(created.json.vatNumber).toBeNull()
    expect(created.json.crNumber).toBeNull()
  })

  it('refuses a malformed customer VAT number on create and update', async () => {
    const bad = await call('POST', '/customers', {
      name: 'Bad VAT Co',
      phone: freshPhone(),
      type: 'fleet',
      vatNumber: '399999999999999999', // too long
    })
    expect(bad.status).toBe(400)
    const error = bad.json.error as { field?: string; message: string }
    expect(error.field).toBe('vatNumber')
    expect(error.message).toBe('not a VAT number')

    const created = await call('POST', '/customers', { name: 'Fix Later Co', phone: freshPhone(), type: 'fleet' })
    expect(created.status).toBe(201)
    const patched = await call('PATCH', `/customers/${created.json._id as string}`, { crNumber: 'ABC1234567' })
    expect(patched.status).toBe(400)
    const patchError = patched.json.error as { field?: string; message: string }
    expect(patchError.field).toBe('crNumber')
    expect(patchError.message).toBe('not a CR number')
  })

  it('the list type filter answers from the stored column', async () => {
    const corporate = await call('POST', '/customers', {
      name: 'Filterable Fleet Co',
      phone: freshPhone(),
      type: 'fleet',
      vatNumber: VAT,
      crNumber: CR,
    })
    expect(corporate.status).toBe(201)
    const individual = await call('POST', '/customers', { name: 'Filterable Person', phone: freshPhone() })
    expect(individual.status).toBe(201)

    const fleets = await call('GET', '/customers?filter[type]=fleet&pageSize=200')
    expect(fleets.status).toBe(200)
    const fleetRows = fleets.json.rows as { _id: string; type: string }[]
    expect(fleetRows.every((row) => row.type === 'fleet')).toBe(true)
    expect(fleetRows.some((row) => row._id === (corporate.json._id as string))).toBe(true)
    expect(fleetRows.some((row) => row._id === (individual.json._id as string))).toBe(false)

    const individuals = await call('GET', '/customers?filter[type]=individual&pageSize=200')
    expect(individuals.status).toBe(200)
    const individualRows = individuals.json.rows as { _id: string; type: string }[]
    expect(individualRows.every((row) => row.type === 'individual')).toBe(true)
    expect(individualRows.some((row) => row._id === (individual.json._id as string))).toBe(true)
  })
})
