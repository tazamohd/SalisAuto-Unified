/** Fields a role is not given, on the read and on the write.
 *
 *   - Partners: the ledger account, payment term and credit limit need sight
 *     of accounting to read and a write (or approve) grant on it to change;
 *     the VAT and CR numbers go to whoever raises invoices, runs suppliers or
 *     keeps the books — so the front desk and the advisor keep them and the
 *     call centre does not. Refused on the single, create and bulk paths.
 *   - Parts: a technician is given stock, never a price, in any response that
 *     carries a part.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'
import { testPlate } from './plates'

let harness: Harness
let owner: string
let partnerId: string
let version = 0
const VAT = '310122393500003'
const CR = '1010123456'

function call(method: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, bearer: string, body?: unknown, extraHeaders: Record<string, string> = {}) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...extraHeaders,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

function expectLocalizedRefusal(response: { statusCode: number; body: string; json: () => unknown }) {
  expect(response.statusCode, response.body).toBe(403)
  const { error } = response.json() as { error: { messages?: { en?: string; ar?: string } } }
  expect(error.messages?.en).toBeTruthy()
  expect(error.messages?.ar).toMatch(/[\u0600-\u06FF]/)
}

async function ownTechnicianId(): Promise<string> {
  const rows = (await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`
      select id from technicians
      where org_id = ${SEED.orgId} and user_id = ${SEED.techUserId} and deleted_at is null limit 1
    `),
  )) as unknown as Array<{ id: string }>
  return rows[0]!.id
}

const partnerAs = async (role: RoleId) => {
  const response = await call('GET', `/partners/${partnerId}`, await harness.token(role))
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Record<string, unknown>
}

beforeAll(async () => {
  harness = await startHarness()
  owner = await harness.token('owner')
  const customer = await call('POST', '/customers', owner, { name: 'Field Access Customer', phone: '+966 55 811 2233' })
  expect(customer.statusCode, customer.body).toBe(201)
  partnerId = (customer.json() as { partnerId: string }).partnerId
  const saved = await call('PATCH', `/partners/${partnerId}`, owner, {
    vatNumber: VAT,
    crNumber: CR,
    creditLimitHalalas: 750_000,
    customerKind: 'corporate',
  })
  expect(saved.statusCode, saved.body).toBe(200)
  version = (saved.json() as { _version: number })._version
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('partners · read', () => {
  it('gives the call centre neither the accounting nor the registration fields', async () => {
    const row = await partnerAs('callcenter')
    expect(row.name).toBe('Field Access Customer')
    for (const field of [
      'creditLimitHalalas',
      'receivableAccountId',
      'paymentTermId',
      'payableAccountId',
      'supplierPaymentTermId',
      'vatNumber',
      'crNumber',
    ]) {
      expect(row[field], field).toBeNull()
    }
    const body = (await call('GET', '/partners?pageSize=200', await harness.token('callcenter'))).body
    expect(body).not.toContain(VAT)
    expect(body).not.toContain('750000')
  })

  it.each(['advisor', 'frontdesk'] as const)('gives the %s the VAT number but not the credit limit', async (role) => {
    const row = await partnerAs(role)
    expect(row.vatNumber).toBe(VAT)
    expect(row.crNumber).toBe(CR)
    expect(row.creditLimitHalalas).toBeNull()
  })

  it.each(['owner', 'manager', 'accountant'] as const)('gives the %s both', async (role) => {
    const row = await partnerAs(role)
    expect(row.vatNumber).toBe(VAT)
    expect(row.creditLimitHalalas).toBe(750_000)
  })

  it('does not confirm a VAT number through the search or the history', async () => {
    const found = async (role: RoleId) =>
      ((await call('GET', `/partners?q=${VAT}`, await harness.token(role))).json() as { rows: unknown[] }).rows.length
    expect(await found('advisor')).toBe(1)
    expect(await found('callcenter')).toBe(0)
    const history = await call('GET', `/partners/${partnerId}/history`, await harness.token('callcenter'))
    expect(history.body).not.toContain(VAT)
    expect(history.body).not.toContain('750000')
  })
})

describe('partners · write', () => {
  const denied: ReadonlyArray<[RoleId, string, Record<string, unknown>]> = [
    ['callcenter', 'the credit limit', { creditLimitHalalas: 9_000_000 }],
    ['callcenter', 'clearing the credit limit', { creditLimitHalalas: null }],
    ['callcenter', 'the receivable account', { receivableAccountId: null }],
    ['callcenter', 'the payment term', { paymentTermId: null }],
    ['callcenter', 'the VAT number', { vatNumber: '399999999900003' }],
    ['callcenter', 'the CR number', { crNumber: '1010999999' }],
    ['callcenter', 'the customer kind', { customerKind: 'fleet' }],
    ['callcenter', 'the IBAN', { iban: null }],
    ['advisor', 'the credit limit', { creditLimitHalalas: 9_000_000 }],
    ['frontdesk', 'the credit limit', { creditLimitHalalas: 9_000_000 }],
    ['manager', 'the credit limit', { creditLimitHalalas: 9_000_000 }],
  ]

  it.each(denied)('refuses the %s %s, single and bulk', async (role, _what, patch) => {
    const bearer = await harness.token(role)
    if (role !== 'manager') {
      expectLocalizedRefusal(await call('PATCH', `/partners/${partnerId}`, bearer, patch))
    } else {
      expect((await call('PATCH', `/partners/${partnerId}`, bearer, patch)).statusCode).toBe(403)
    }
    expect((await call('POST', '/partners/bulk-update', bearer, { ids: [partnerId], patch })).statusCode).toBe(403)
    const row = await partnerAs('owner')
    expect(row).toMatchObject({ _version: version, creditLimitHalalas: 750_000, vatNumber: VAT, customerKind: 'corporate' })
  })

  it('refuses the call centre a new partner carrying them, and allows one without', async () => {
    const bearer = await harness.token('callcenter')
    expectLocalizedRefusal(
      await call('POST', '/partners', bearer, { kind: 'customer', name: 'Limit On Create', creditLimitHalalas: 1 }),
    )
    expectLocalizedRefusal(await call('POST', '/partners', bearer, { kind: 'customer', name: 'Vat On Create', vatNumber: VAT }))
    const plain = await call('POST', '/partners', bearer, { kind: 'customer', name: 'Plain Partner' })
    expect(plain.statusCode, plain.body).toBe(201)
  })

  it('keeps the address for the call centre and the VAT number for the desk', async () => {
    const address = await call('PATCH', `/partners/${partnerId}`, await harness.token('callcenter'), { city: 'Riyadh' })
    expect(address.statusCode, address.body).toBe(200)
    for (const role of ['frontdesk', 'advisor'] as const) {
      const vat = await call('PATCH', `/partners/${partnerId}`, await harness.token(role), { vatNumber: VAT })
      expect(vat.statusCode, vat.body).toBe(200)
      expect((vat.json() as { creditLimitHalalas: unknown }).creditLimitHalalas).toBeNull()
    }
  })
})

describe('partners · bank details', () => {
  const IBAN = 'SA0380000000608010167519'
  let vendorId: string

  beforeAll(async () => {
    const vendor = await call('POST', '/partners', owner, { kind: 'vendor', name: 'Bank Rule Vendor', iban: IBAN, bankName: 'Al Rajhi' })
    expect(vendor.statusCode, vendor.body).toBe(201)
    vendorId = (vendor.json() as { _id: string })._id
  })

  it.each([{ iban: 'SA4420000001234567891234' }, { iban: null }, { bankName: 'Another Bank' }])(
    'refuses procurement %j, single and bulk',
    async (patch) => {
      const procurement = await harness.token('procurement')
      expectLocalizedRefusal(await call('PATCH', `/partners/${vendorId}`, procurement, patch))
      expect((await call('POST', '/partners/bulk-update', procurement, { ids: [vendorId], patch })).statusCode).toBe(403)
      const kept = (await call('GET', `/partners/${vendorId}`, owner)).json()
      expect(kept).toMatchObject({ iban: IBAN, bankName: 'Al Rajhi' })
    },
  )

  it('refuses procurement a new supplier partner carrying them, and still allows the rest', async () => {
    const procurement = await harness.token('procurement')
    expectLocalizedRefusal(await call('POST', '/partners', procurement, { kind: 'vendor', name: 'With Iban', iban: IBAN }))
    const saved = await call('PATCH', `/partners/${vendorId}`, procurement, { city: 'Riyadh', vatNumber: VAT })
    expect(saved.statusCode, saved.body).toBe(200)
  })

  it('lets the accountant change them on a supplier, and nothing else', async () => {
    const accountant = await harness.token('accountant')
    const saved = await call('PATCH', `/partners/${vendorId}`, accountant, { bankName: 'Riyad Bank' })
    expect(saved.statusCode, saved.body).toBe(200)
    expect(saved.json()).toMatchObject({ iban: IBAN, bankName: 'Riyad Bank' })
    for (const patch of [{ city: 'Jeddah' }, { bankName: 'X', city: 'Jeddah' }, { bankName: 'X', kind: 'both' }, {}]) {
      expect((await call('PATCH', `/partners/${vendorId}`, accountant, patch)).statusCode, JSON.stringify(patch)).toBe(403)
    }
    expect((await call('POST', '/partners/bulk-update', accountant, { ids: [vendorId], patch: { bankName: 'X' } })).statusCode).toBe(403)
    expect((await call('POST', '/partners', accountant, { kind: 'vendor', name: 'New', iban: IBAN })).statusCode).toBe(403)
    /* The one made in `beforeAll` is a customer, not a supplier. */
    expect((await call('PATCH', `/partners/${partnerId}`, accountant, { bankName: 'X' })).statusCode).toBe(403)
    const history = (await call('GET', `/partners/${vendorId}/history`, owner)).body
    expect(history).toContain('Riyad Bank')
  })

  it('leaves the manager, who edits no supplier, without it', async () => {
    const manager = await harness.token('manager')
    expect((await call('PATCH', `/partners/${vendorId}`, manager, { bankName: 'X' })).statusCode).toBe(403)
    expect((await call('PATCH', `/partners/${partnerId}`, manager, { bankName: 'X' })).statusCode).toBe(403)
    const vendor = { kind: 'vendor', name: 'Manager made' }
    expect((await call('POST', '/partners', manager, { ...vendor, iban: IBAN })).statusCode).toBe(403)
    expect((await call('POST', '/partners', manager, vendor)).statusCode).toBe(201)
  })

  it('lets the owner, who sees them, set them', async () => {
    const saved = await call('PATCH', `/partners/${vendorId}`, owner, { bankName: 'Al Rajhi', iban: IBAN })
    expect(saved.statusCode, saved.body).toBe(200)
    expect(saved.json()).toMatchObject({ iban: IBAN })
  })
})

describe('parts · a technician is given no price', () => {
  const PRICE = 123_457
  let part: { _id: string; sku: string }
  let technician: string

  beforeAll(async () => {
    technician = await harness.token('technician', { sub: SEED.techUserId })
    const created = await call('POST', '/inventory', owner, {
      sku: 'FLD-ACC-1',
      name: 'Field Access Side Mirror',
      onHand: 4,
      costHalalas: 90_000,
      priceHalalas: PRICE,
    })
    expect(created.statusCode, created.body).toBe(201)
    part = created.json() as typeof part
  })

  it('in the list, the search and the record', async () => {
    for (const url of ['/inventory?pageSize=200', '/inventory?q=FLD-ACC-1']) {
      const { rows } = (await call('GET', url, technician)).json() as { rows: Array<Record<string, unknown>> }
      expect(rows.length).toBeGreaterThan(0)
      for (const row of rows) expect([row.price, row.priceHalalas, row.costHalalas]).toEqual([null, null, null])
    }
    const record = (await call('GET', `/inventory/${part._id}`, technician)).json() as Record<string, unknown>
    expect(record).toMatchObject({ price: null, priceHalalas: null })
    expect(record.stock).toEqual(expect.any(Number))
  })

  it('in its history, nor by ranking the list on it', async () => {
    const changed = await call('PATCH', `/inventory/${part._id}`, owner, { priceHalalas: PRICE + 1 })
    expect(changed.statusCode, changed.body).toBe(200)
    const history = await call('GET', `/inventory/${part._id}/history`, technician)
    expect(history.body).not.toContain(String(PRICE))
    expectLocalizedRefusal(await call('GET', '/inventory?sort=priceHalalas:desc', technician))
  })

  it('in the value of a stock movement in its history', async () => {
    const moved = await call(
      'POST',
      `/inventory/${part._id}/movement`,
      owner,
      { type: 'in', qty: 3, reason: 'Count' },
      { 'idempotency-key': 'field-access-movement' },
    )
    expect(moved.statusCode, moved.body).toBe(200)
    const seen = (await call('GET', `/inventory/${part._id}/history`, owner)).body
    expect(seen).toMatch(/"valuedHalalas":\d/)
    const history = await call('GET', `/inventory/${part._id}/history`, technician)
    expect(history.body).toContain('movement')
    expect(history.body).not.toMatch(/"valuedHalalas":\d/)
  })

  it('in the pricing pages, which are refused', async () => {
    expectLocalizedRefusal(await call('GET', '/predictive/pricing', technician))
    expectLocalizedRefusal(await call('GET', `/predictive/pricing/${part._id}/history`, technician))
    expect((await call('GET', '/predictive/pricing', await harness.token('advisor'))).statusCode).toBe(200)
  })

  it('in a diagnostic report’s parts, a damage draft or a recommendation', async () => {
    const opened = await call('POST', '/jobs', owner, {
      customerName: 'Field Access',
      vehiclePlate: testPlate(), vehicleLabel: 'Toyota Camry',
      service: 'repair',
      assignedTechId: await ownTechnicianId(),
    })
    expect(opened.statusCode, opened.body).toBe(201)
    const job = opened.json() as { _id: string }

    const diagnosed = await call('POST', `/job-cards/${job._id}/diagnostic-parts`, owner, {
      partSku: part.sku,
      description: 'Side mirror',
      qty: 1,
      priceHalalas: PRICE,
      stock: 'in',
    })
    expect(diagnosed.statusCode, diagnosed.body).toBe(201)
    const diagRows = (await call('GET', `/diagnostics/parts?filter[jobCardId]=${job._id}`, technician)).json().rows
    expect(diagRows).toHaveLength(1)
    expect(diagRows[0]).toMatchObject({ part: part.sku, price: null })

    const drafted = await call('POST', '/ai/damage-assessments', owner, {
      jobCardId: job._id,
      observations: [{ zone: 'side_mirror', type: 'broken', severity: 'severe' }],
    })
    expect(drafted.statusCode, drafted.body).toBe(201)
    expect(drafted.json().draft.lines.some((l: { unitPriceHalalas: number | null }) => l.unitPriceHalalas !== null)).toBe(true)
    const seen = (await call('GET', `/ai/damage-assessments?jobCardId=${job._id}`, technician)).json().data
    expect(seen).toHaveLength(1)
    expect(seen[0].draft.lines.every((l: { unitPriceHalalas: number | null }) => l.unitPriceHalalas === null)).toBe(true)

    const estimated = await call('POST', '/estimates', owner, {
      jobCardId: job._id,
      customerName: 'Field Access',
      vehicleLabel: 'Toyota Camry',
      lines: [{ description: 'Side mirror', kind: 'part', qty: 1, unitPriceHalalas: PRICE, partSku: part.sku }],
    })
    expect(estimated.statusCode, estimated.body).toBe(201)
    const recommended = await call('GET', `/ai/recommend/parts?jobCardId=${job._id}`, technician)
    expect(recommended.statusCode, recommended.body).toBe(200)
    /* The estimate above is the history the recommendation is drawn from. */
    expect(recommended.json().recommendations.length).toBeGreaterThan(0)
    for (const row of recommended.json().recommendations) expect(row.priceHalalas).toBeNull()
  })

  it('while the advisor and the parts desk still read it', async () => {
    for (const role of ['advisor', 'parts', 'manager'] as const) {
      const record = (await call('GET', `/inventory/${part._id}`, await harness.token(role))).json() as Record<string, unknown>
      expect(record.priceHalalas, role).toBe(PRICE + 1)
      expect(record.price, role).toBeTruthy()
    }
  })
})

describe('a technician is given no price from the rest of the job', () => {
  const PRICE = 765_431
  /** The figure as halalas, as SAR, and as a page prints it. */
  const SHOWN = ['765431', '7654.31', '7,654.31']
  let technician: string
  let jobId: string
  let estimateRef: string
  let cannedId: string

  const withoutPrice = (response: { statusCode: number; body: string }) => {
    expect(response.statusCode, response.body).toBe(200)
    for (const figure of SHOWN) expect(response.body).not.toContain(figure)
  }
  const withPrice = (response: { statusCode: number; body: string }) => {
    expect(response.statusCode, response.body).toBe(200)
    expect(SHOWN.some((figure) => response.body.includes(figure)), response.body.slice(0, 400)).toBe(true)
  }

  beforeAll(async () => {
    technician = await harness.token('technician', { sub: SEED.techUserId })
    const opened = await call('POST', '/jobs', owner, {
      customerName: 'Price Leak',
      vehiclePlate: testPlate(), vehicleLabel: 'Kia Cerato',
      service: 'repair',
      assignedTechId: await ownTechnicianId(),
    })
    expect(opened.statusCode, opened.body).toBe(201)
    jobId = (opened.json() as { _id: string })._id
    const line = { description: 'Gearbox labour', kind: 'labour', qty: 1, unitPriceHalalas: PRICE }
    const estimated = await call('POST', '/estimates', owner, {
      jobCardId: jobId,
      customerName: 'Price Leak',
      vehicleLabel: 'Kia Cerato',
      lines: [line],
    })
    expect(estimated.statusCode, estimated.body).toBe(201)
    estimateRef = (estimated.json() as { id: string }).id
    const canned = await call('POST', '/canned-jobs', owner, { name: 'Gearbox Package', lines: [line] })
    expect(canned.statusCode, canned.body).toBe(201)
    cannedId = (canned.json() as { _id: string })._id
    const labour = await call('POST', `/job-cards/${jobId}/diagnostic-labour`, owner, {
      task: 'Gearbox',
      hours: 1,
      rateHalalas: PRICE,
    })
    expect(labour.statusCode, labour.body).toBe(201)
  }, 120_000)

  it('in a printed estimate, which is refused whole', async () => {
    const body = { kind: 'estimate', locale: 'en', record: estimateRef }
    withPrice(await call('POST', '/branded-documents/preview', owner, body))
    expectLocalizedRefusal(await call('POST', '/branded-documents/preview', technician, body))
    expectLocalizedRefusal(await call('GET', '/branded-documents?kind=estimate', technician))
    const archived = await call('POST', '/branded-documents', owner, body)
    expect(archived.statusCode, archived.body).toBe(201)
    expectLocalizedRefusal(await call('GET', `/branded-documents/${(archived.json() as { id: string }).id}/file`, technician))
  })

  it('in a printed job card, which has none and stays open', async () => {
    withoutPrice(await call('POST', '/branded-documents/preview', technician, { kind: 'job-card', locale: 'en', record: jobId }))
  })

  it('in a package, its lines or its history', async () => {
    for (const url of ['/canned-jobs?pageSize=200', `/canned-jobs/${cannedId}`, `/canned-jobs/${cannedId}/lines`]) {
      withPrice(await call('GET', url, owner))
      withoutPrice(await call('GET', url, technician))
    }
    expect((await call('GET', `/canned-jobs/${cannedId}/history`, technician)).body).not.toContain(SHOWN[0])
  })

  it('in the diagnostic labour or the workshop report’s totals', async () => {
    const url = `/diagnostics/labour?filter[jobCardId]=${jobId}`
    withPrice(await call('GET', url, owner))
    withoutPrice(await call('GET', url, technician))
    const report = async (bearer: string) => (await call('GET', '/reports/workshop', bearer)).json().diagnostics
    expect((await report(owner)).subtotalHalalas).toBeGreaterThanOrEqual(PRICE)
    expect(await report(technician)).toMatchObject({ subtotalHalalas: null, taxHalalas: null, totalHalalas: null })
  })

  it('in an inspection finding the customer has been asked to pay for', async () => {
    const found = await call('POST', `/job-cards/${jobId}/inspection-findings`, technician, {
      category: 'Drivetrain',
      item: 'Gearbox',
      severity: 'monitor',
    })
    expect(found.statusCode, found.body).toBe(201)
    const id = (found.json() as { _id: string })._id
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`update inspection_findings set customer_price_halalas = ${PRICE} where org_id = ${SEED.orgId} and id = ${id}`),
    )
    const url = `/inspection-findings?filter[jobCardId]=${jobId}`
    withPrice(await call('GET', url, owner))
    withoutPrice(await call('GET', url, technician))
  })

  it('by ranking estimates or packages on it', async () => {
    for (const url of ['/estimates?sort=totalHalalas:desc', '/canned-jobs?sort=priceHalalas:desc']) {
      expect((await call('GET', url, owner)).statusCode, url).toBe(200)
      expectLocalizedRefusal(await call('GET', url, technician))
    }
  })

  it('and may not mark or unmark a card as a comeback', async () => {
    expectLocalizedRefusal(await call('PUT', `/jobs/${jobId}/comeback`, technician, { redoesJobCardId: null }))
    expect((await call('PUT', `/jobs/${jobId}/comeback`, owner, { redoesJobCardId: null })).statusCode).toBe(200)
  })
})
