/** Audit H4/B1 — duplicates by spelling.
 *
 *  The live audit created one customer as `0500000001` and a second as
 *  `+966500000001`, one vehicle as `AUDIT 0001` and a second as `audit 0001`,
 *  one part as `AUDIT-BP-01` and a second as `audit-bp-01`, and every pair was
 *  accepted: the unique indexes compared the raw strings. `drizzle/0170`
 *  stores a canonical column beside each (phone → E.164, plate and SKU →
 *  upper case with whitespace collapsed) with a partial unique index per
 *  tenant, and `src/writers.ts` refuses the duplicate first with a 409 in
 *  both languages on the field's own control. These tests pin the exact pairs
 *  the audit named, that the refusal covers update as well as create, and
 *  that genuinely distinct values still create fine.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { customers, parts, vehicles } from '../src/db/schema'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { startHarness, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle
let owner = ''

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  owner = await harness.token('owner')
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, payload?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(payload !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(payload !== undefined ? { payload: JSON.stringify(payload) } : {}),
  })
}

const body = <T = Record<string, unknown>>(payload: string): T => JSON.parse(payload) as T

interface ErrorEnvelope {
  error: { code: string; message: string; field?: string; messages?: { en: string; ar: string } }
}

/** The refusal the audit asked for: 409, the field named, both languages. */
function expectBilingualConflict(payload: string, statusCode: number, field: string) {
  expect(statusCode, payload).toBe(409)
  const { error } = body<ErrorEnvelope>(payload)
  expect(error.code).toBe('conflict')
  expect(error.field).toBe(field)
  expect(error.messages?.en).toBeTruthy()
  expect(error.messages?.ar).toBeTruthy()
  /* Arabic, not transliterated English: the string carries Arabic letters. */
  expect(error.messages?.ar).toMatch(/[؀-ۿ]/)
}

describe('customer phones are one identity across spellings (H4 pair 1)', () => {
  it('refuses +966500000001 after 0500000001, and stores E.164 beside the raw value', async () => {
    const first = await call('POST', '/customers', owner, { name: 'Audit Phone A', phone: '0500000001' })
    expect(first.statusCode, first.payload).toBe(201)

    const [stored] = await withAuthPlane(admin.db, (tx) =>
      tx
        .select({ raw: customers.phone, normalized: customers.phoneNormalized })
        .from(customers)
        .where(eq(customers.id, String(body(first.payload)._id)))
        .limit(1),
    )
    expect(stored?.raw).toBe('0500000001')
    expect(stored?.normalized).toBe('+966500000001')

    const duplicate = await call('POST', '/customers', owner, { name: 'Audit Phone B', phone: '+966500000001' })
    expectBilingualConflict(duplicate.payload, duplicate.statusCode, 'phone')

    /* Spacing and punctuation do not make it a new number either. */
    const spaced = await call('POST', '/customers', owner, { name: 'Audit Phone C', phone: '+966 50 000 0001' })
    expectBilingualConflict(spaced.payload, spaced.statusCode, 'phone')
  })

  it('refuses an update that collides and accepts a distinct number', async () => {
    const other = await call('POST', '/customers', owner, { name: 'Audit Phone D', phone: '0500000002' })
    expect(other.statusCode, other.payload).toBe(201)
    const id = String(body(other.payload)._id)

    const collide = await call('PATCH', `/customers/${id}`, owner, { phone: '+966500000001' })
    expectBilingualConflict(collide.payload, collide.statusCode, 'phone')

    /* An edit that keeps the phone untouched still saves. */
    const rename = await call('PATCH', `/customers/${id}`, owner, { name: 'Audit Phone D renamed', phone: '0500000002' })
    expect(rename.statusCode, rename.payload).toBe(200)
  })
})

describe('vehicle plates are one identity across case and spacing (H4 pair 2)', () => {
  it("refuses 'audit 0001' after 'AUDIT 0001', and accepts a distinct plate", async () => {
    const first = await call('POST', '/vehicles', owner, { plate: 'AUDIT 0001', makeModel: 'Audit Car 1' })
    expect(first.statusCode, first.payload).toBe(201)

    const [stored] = await withAuthPlane(admin.db, (tx) =>
      tx
        .select({ raw: vehicles.plate, normalized: vehicles.plateNormalized })
        .from(vehicles)
        .where(eq(vehicles.id, String(body(first.payload)._id)))
        .limit(1),
    )
    expect(stored?.raw).toBe('AUDIT 0001')
    expect(stored?.normalized).toBe('AUDIT 0001')

    const duplicate = await call('POST', '/vehicles', owner, { plate: 'audit 0001', makeModel: 'Audit Car 2' })
    expectBilingualConflict(duplicate.payload, duplicate.statusCode, 'plate')

    /* Collapsed whitespace is the same plate too. */
    const spaced = await call('POST', '/vehicles', owner, { plate: ' audit   0001 ', makeModel: 'Audit Car 3' })
    expectBilingualConflict(spaced.payload, spaced.statusCode, 'plate')

    const distinct = await call('POST', '/vehicles', owner, { plate: 'AUDIT 0002', makeModel: 'Audit Car 4' })
    expect(distinct.statusCode, distinct.payload).toBe(201)

    const collide = await call('PATCH', `/vehicles/${String(body(distinct.payload)._id)}`, owner, { plate: 'Audit 0001' })
    expectBilingualConflict(collide.payload, collide.statusCode, 'plate')
  })
})

describe('part SKUs are one identity across case (H4 pair 3)', () => {
  it("refuses 'audit-bp-01' after 'AUDIT-BP-01', exact repeats, and accepts a distinct SKU", async () => {
    const first = await call('POST', '/inventory', owner, {
      name: 'Audit brake pad',
      sku: 'AUDIT-BP-01',
      priceHalalas: 1840,
      openingStock: 0,
      reorderLevel: 0,
      backorderable: false,
    })
    expect(first.statusCode, first.payload).toBe(201)

    const [stored] = await withAuthPlane(admin.db, (tx) =>
      tx
        .select({ raw: parts.sku, normalized: parts.skuNormalized })
        .from(parts)
        .where(eq(parts.id, String(body(first.payload)._id)))
        .limit(1),
    )
    expect(stored?.raw).toBe('AUDIT-BP-01')
    expect(stored?.normalized).toBe('AUDIT-BP-01')

    const lower = await call('POST', '/inventory', owner, {
      name: 'Audit brake pad again',
      sku: 'audit-bp-01',
      priceHalalas: 1840,
      openingStock: 0,
      reorderLevel: 0,
      backorderable: false,
    })
    expectBilingualConflict(lower.payload, lower.statusCode, 'sku')

    /* The exact repeat the audit found already blocked stays blocked. */
    const exact = await call('POST', '/inventory', owner, {
      name: 'Audit brake pad thrice',
      sku: 'AUDIT-BP-01',
      priceHalalas: 1840,
      openingStock: 0,
      reorderLevel: 0,
      backorderable: false,
    })
    expect(exact.statusCode, exact.payload).toBe(409)

    const distinct = await call('POST', '/inventory', owner, {
      name: 'Audit oil filter',
      sku: 'AUDIT-OF-01',
      priceHalalas: 900,
      openingStock: 0,
      reorderLevel: 0,
      backorderable: false,
    })
    expect(distinct.statusCode, distinct.payload).toBe(201)

    const collide = await call('PATCH', `/inventory/${String(body(distinct.payload)._id)}`, owner, { sku: 'Audit-BP-01' })
    expectBilingualConflict(collide.payload, collide.statusCode, 'sku')
  })
})
