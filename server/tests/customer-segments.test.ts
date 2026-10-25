/** Saved customer segments over HTTP against PostgreSQL (V5-SEG).
 *
 *  Pinned: every criterion matches exactly the customers it should and none it
 *  should not (including the edges: never-visited, draft invoices, wildcard
 *  characters in a keyword, a withdrawn or switched-off consent); membership and
 *  audience are different answers; the audience needs the export grant and is
 *  audited; a stored count is a snapshot that refresh retakes; a stale save is a
 *  409; a legacy typed-rule segment is listed but never pretends to be
 *  computed; and another tenant sees none of it.
 *
 *  Customers are inserted directly (a segment reads real customer rows), and
 *  each test gives its customers a total-spend band no other test and no seed
 *  row uses, then adds that band to its criteria — so a count here is a count of
 *  this test's customers and nobody else's.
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

const asPlatform = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]) => withAuthPlane(harness.handle.db, fn)
const exec = (statement: ReturnType<typeof sql>) => asPlatform(async (tx) => (await tx.execute(statement)) as unknown as Array<Record<string, unknown>>)

function call(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

const otherOwner = () => harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

/** Each test takes the next band: customers spend `BAND * 100 + n` halalas, so
 *  a criterion of `minTotalSpentHalalas: BAND * 100` selects them alone. */
let bandCounter = 0
const nextBand = () => {
  bandCounter += 1
  return 7_000_000 + bandCounter * 1_000
}

let seq = 0
interface Customer {
  id: string
  phone: string
}
async function customer(
  band: number,
  opts: { orgId?: string; branchId?: string; type?: 'individual' | 'fleet'; vehicles?: number; lastVisitDaysAgo?: number | null; email?: string | null; spend?: number } = {},
): Promise<Customer> {
  seq += 1
  const id = ulid()
  const phone = `+9665${String(band).padStart(7, '0')}${String(seq).padStart(3, '0')}`
  const lastVisit = opts.lastVisitDaysAgo == null ? null : new Date(Date.now() - opts.lastVisitDaysAgo * 86_400_000).toISOString()
  await exec(
    sql`insert into customers (id, org_id, branch_id, name, phone, email, type, vehicle_count, total_spent_halalas, last_visit_at)
        values (${id}, ${opts.orgId ?? SEED.orgId}, ${opts.branchId ?? SEED.mainBranchId}, ${`Seg ${band}-${seq}`}, ${phone},
                ${opts.email === undefined ? null : opts.email}, ${opts.type ?? 'individual'}, ${opts.vehicles ?? 0},
                ${opts.spend ?? band * 100 + seq}, ${lastVisit})`,
  )
  return { id, phone }
}

async function invoiceLine(customerId: string, description: string, opts: { status?: string; monthsAgo?: number; descriptionAr?: string } = {}) {
  const invoiceId = ulid()
  const when = new Date(Date.now() - (opts.monthsAgo ?? 0) * 30 * 86_400_000).toISOString()
  seq += 1
  await exec(
    sql`insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, due_date, status, created_at)
        values (${invoiceId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`SEGINV-${seq}-${invoiceId.slice(-5)}`}, ${customerId}, 'Seg', '2026-12-31', ${opts.status ?? 'unpaid'}, ${when})`,
  )
  await exec(
    sql`insert into invoice_lines (id, org_id, branch_id, invoice_id, description, description_ar, kind, qty, unit_price_halalas, sort)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${invoiceId}, ${description}, ${opts.descriptionAr ?? null}, 'labour', 1, 10000, 0)`,
  )
}

async function consent(customerId: string, channel: 'sms' | 'email' | 'whatsapp', decision: 'granted' | 'withdrawn', secondsAgo: number) {
  await exec(
    sql`insert into marketing_consent_records (id, org_id, branch_id, customer_id, channel, decision, policy_version, locale, created_at)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${customerId}, ${channel}, ${decision}, '2026-01', 'en',
                ${new Date(Date.now() - secondsAgo * 1000).toISOString()})`,
  )
}

async function preview(criteria: Record<string, unknown>, role: 'owner' | 'manager' | 'advisor' = 'owner') {
  const res = await call('POST', '/crm/customer-segments/preview', await harness.token(role), { criteria })
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as { count: number; reachable: { email: number; sms: number; whatsapp: number }; sample: Array<{ customerId: string; marketingChannels: string[] }> }
}

describe('validation', () => {
  it('refuses empty criteria, unknown keys, impossible ranges and bad values', async () => {
    const owner = await harness.token('owner')
    const bad: Array<[string, unknown]> = [
      ['no criteria', {}],
      ['unknown key', { minTotalSpentHalalas: 100, sql: '1=1' }],
      ['min above max', { minTotalSpentHalalas: 500, maxTotalSpentHalalas: 100 }],
      ['zero days', { noVisitForDays: 0 }],
      ['unknown type', { customerType: 'vip' }],
      ['empty keyword', { servicedKeyword: { text: '  ' } }],
      ['keyword extra key', { servicedKeyword: { text: 'brake', regex: true } }],
      ['unknown channel', { marketingConsentOn: 'telegram' }],
    ]
    for (const [label, criteria] of bad) {
      const res = await call('POST', '/crm/customer-segments/preview', owner, { criteria })
      expect(res.statusCode, `${label}: ${res.body}`).toBe(400)
    }
    expect((await call('POST', '/crm/customer-segments', owner, { name: '', criteria: { minVehicleCount: 1 } })).statusCode).toBe(400)
    expect((await call('POST', '/crm/customer-segments', owner, { name: 'x', criteria: { minVehicleCount: 1 }, expectedVersion: 1 })).statusCode).toBe(400)
  })
})

describe('who may do what', () => {
  it('lets roles with the crm module read and preview, and keeps the rest out', async () => {
    for (const role of ['owner', 'manager', 'advisor'] as const) {
      expect((await call('GET', '/crm/customer-segments', await harness.token(role))).statusCode, role).toBe(200)
    }
    for (const role of ['technician', 'frontdesk', 'accountant', 'parts'] as const) {
      expect((await call('GET', '/crm/customer-segments', await harness.token(role))).statusCode, role).toBe(403)
      expect((await call('POST', '/crm/customer-segments/preview', await harness.token(role), { criteria: { minVehicleCount: 1 } })).statusCode, role).toBe(403)
    }
  })

  it('needs create, edit, delete and export grants for their own routes', async () => {
    const band = nextBand()
    const owner = await harness.token('owner')
    const created = await call('POST', '/crm/customer-segments', owner, { name: `Grants ${band}`, criteria: { minTotalSpentHalalas: band * 100 } })
    expect(created.statusCode, created.body).toBe(201)
    const { id, version } = created.json() as { id: string; version: number }
    const advisor = await harness.token('advisor') // crm: vce — no delete, no export
    expect((await call('DELETE', `/crm/customer-segments/${id}`, advisor)).statusCode).toBe(403)
    expect((await call('GET', `/crm/customer-segments/${id}/audience?channel=sms`, advisor)).statusCode).toBe(403)
    expect((await call('PUT', `/crm/customer-segments/${id}`, advisor, { name: `Grants ${band} b`, criteria: { minTotalSpentHalalas: band * 100 }, expectedVersion: version })).statusCode).toBe(200)
    const manager = await harness.token('manager') // crm: vcedx
    expect((await call('GET', `/crm/customer-segments/${id}/audience?channel=sms`, manager)).statusCode).toBe(200)
  })
})

describe('criteria', () => {
  it('customer type, spend band, vehicles', async () => {
    const band = nextBand()
    await customer(band, { type: 'fleet', vehicles: 5, spend: band * 100 + 10 })
    await customer(band, { type: 'fleet', vehicles: 1, spend: band * 100 + 20 })
    await customer(band, { type: 'individual', vehicles: 5, spend: band * 100 + 30 })
    const inBand = { minTotalSpentHalalas: band * 100, maxTotalSpentHalalas: band * 100 + 99 }
    expect((await preview(inBand)).count).toBe(3)
    expect((await preview({ ...inBand, customerType: 'fleet' })).count).toBe(2)
    expect((await preview({ ...inBand, minVehicleCount: 5 })).count).toBe(2)
    expect((await preview({ ...inBand, customerType: 'fleet', minVehicleCount: 5 })).count).toBe(1)
    expect((await preview({ minTotalSpentHalalas: band * 100 + 25, maxTotalSpentHalalas: band * 100 + 99 })).count).toBe(1)
  })

  it('no visit for N days: older than N matches; recent and never-visited do not', async () => {
    const band = nextBand()
    await customer(band, { lastVisitDaysAgo: 400 })
    await customer(band, { lastVisitDaysAgo: 91 })
    await customer(band, { lastVisitDaysAgo: 30 })
    await customer(band, { lastVisitDaysAgo: null })
    const inBand = { minTotalSpentHalalas: band * 100, maxTotalSpentHalalas: band * 100 + 99 }
    expect((await preview({ ...inBand, noVisitForDays: 90 })).count).toBe(2)
    expect((await preview({ ...inBand, noVisitForDays: 200 })).count).toBe(1)
    expect((await preview(inBand)).count).toBe(4)
  })

  it('invoiced-for keyword: English or Arabic, billed invoices only, literal text, optional look-back', async () => {
    const band = nextBand()
    const brake = await customer(band)
    const draft = await customer(band)
    const arabic = await customer(band)
    const old = await customer(band)
    const underscore = await customer(band)
    await invoiceLine(brake.id, 'Brake pad replacement')
    await invoiceLine(draft.id, 'Brake pad replacement', { status: 'draft' })
    await invoiceLine(arabic.id, 'Service', { descriptionAr: 'تغيير فحمات الفرامل' })
    await invoiceLine(old.id, 'Brake disc', { monthsAgo: 14 })
    await invoiceLine(underscore.id, 'abc service')
    const inBand = { minTotalSpentHalalas: band * 100, maxTotalSpentHalalas: band * 100 + 99 }

    expect((await preview({ ...inBand, servicedKeyword: { text: 'brake' } })).count).toBe(2) // brake + old; draft excluded
    expect((await preview({ ...inBand, servicedKeyword: { text: 'BRAKE', withinMonths: 6 } })).count).toBe(1)
    expect((await preview({ ...inBand, servicedKeyword: { text: 'فحمات' } })).count).toBe(1)
    /* `_` and `%` are plain characters: neither is a wildcard. */
    expect((await preview({ ...inBand, servicedKeyword: { text: 'a_c' } })).count).toBe(0)
    expect((await preview({ ...inBand, servicedKeyword: { text: 'abc' } })).count).toBe(1)
    expect((await preview({ ...inBand, servicedKeyword: { text: '%' } })).count).toBe(0)
    expect((await preview({ ...inBand, servicedKeyword: { text: "x'; drop table customers; --" } })).count).toBe(0)
    expect(((await exec(sql`select count(*)::int as n from customers`))[0] as { n: number }).n).toBeGreaterThan(0)
  })

  it('marketing consent: newest decision wins, a switch-off wins over a grant, a tie is withdrawn', async () => {
    const band = nextBand()
    const granted = await customer(band)
    const withdrawn = await customer(band)
    const regranted = await customer(band)
    const switchedOff = await customer(band)
    const never = await customer(band)
    const tied = await customer(band)
    await consent(tied.id, 'sms', 'granted', 100)
    await consent(tied.id, 'sms', 'withdrawn', 100) // the record cannot say which came last
    await consent(granted.id, 'sms', 'granted', 100)
    await consent(withdrawn.id, 'sms', 'granted', 200)
    await consent(withdrawn.id, 'sms', 'withdrawn', 100)
    await consent(regranted.id, 'sms', 'granted', 300)
    await consent(regranted.id, 'sms', 'withdrawn', 200)
    await consent(regranted.id, 'sms', 'granted', 100)
    await consent(switchedOff.id, 'sms', 'granted', 100)
    await exec(
      sql`insert into customer_notification_preferences (id, org_id, branch_id, customer_id, channel, event, enabled)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${switchedOff.id}, 'sms', 'marketing', false)`,
    )
    const inBand = { minTotalSpentHalalas: band * 100, maxTotalSpentHalalas: band * 100 + 99 }
    const result = await preview(inBand)
    expect(result.count).toBe(6)
    expect(result.reachable.sms).toBe(2) // granted + regranted
    expect(result.reachable.email).toBe(0)
    expect((await preview({ ...inBand, marketingConsentOn: 'sms' })).count).toBe(2)
    expect((await preview({ ...inBand, marketingConsentOn: 'whatsapp' })).count).toBe(0)
    const listed = result.sample.filter((s) => s.marketingChannels.includes('sms')).map((s) => s.customerId).sort()
    expect(listed).toEqual([granted.id, regranted.id].sort())
    expect(never.id).toBeTruthy()
  })
})

describe('saved segments', () => {
  it('counts on create, refuses a duplicate name, and a refresh retakes the snapshot', async () => {
    const band = nextBand()
    const owner = await harness.token('owner')
    await customer(band)
    await customer(band)
    const criteria = { minTotalSpentHalalas: band * 100, maxTotalSpentHalalas: band * 100 + 99 }
    const created = await call('POST', '/crm/customer-segments', owner, { name: `Band ${band}`, criteria })
    expect(created.statusCode, created.body).toBe(201)
    const view = created.json() as { id: string; memberCount: number; countedAt: string; summary: { en: string; ar: string }; criteria: unknown; legacyRules: unknown }
    expect(view.memberCount).toBe(2)
    expect(view.countedAt).toBeTruthy()
    expect(view.summary.en).toContain('spent at least')
    expect(view.summary.ar).toContain('إنفاق')
    expect(view.legacyRules).toBeNull()

    expect((await call('POST', '/crm/customer-segments', owner, { name: `  band ${band}  `, criteria })).statusCode).toBe(409)

    await customer(band)
    const stored = (await call('GET', '/crm/customer-segments', owner)).json() as { rows: Array<{ id: string; memberCount: number }> }
    expect(stored.rows.find((r) => r.id === view.id)?.memberCount).toBe(2) // a snapshot, not live
    const detail = (await call('GET', `/crm/customer-segments/${view.id}`, owner)).json() as { live: { count: number } }
    expect(detail.live.count).toBe(3)
    const refreshed = await call('POST', `/crm/customer-segments/${view.id}/refresh`, owner)
    expect(refreshed.statusCode).toBe(200)
    expect((refreshed.json() as { memberCount: number }).memberCount).toBe(3)
  })

  it('pages the members and rejects a stale save', async () => {
    const band = nextBand()
    const owner = await harness.token('owner')
    for (let i = 0; i < 5; i += 1) await customer(band)
    const criteria = { minTotalSpentHalalas: band * 100, maxTotalSpentHalalas: band * 100 + 99 }
    const created = (await call('POST', '/crm/customer-segments', owner, { name: `Paged ${band}`, criteria })).json() as { id: string; version: number }

    const page1 = (await call('GET', `/crm/customer-segments/${created.id}/members?page=1&pageSize=2`, owner)).json() as { total: number; rows: unknown[] }
    const page3 = (await call('GET', `/crm/customer-segments/${created.id}/members?page=3&pageSize=2`, owner)).json() as { rows: unknown[] }
    expect(page1.total).toBe(5)
    expect(page1.rows).toHaveLength(2)
    expect(page3.rows).toHaveLength(1)

    const stale = await call('PUT', `/crm/customer-segments/${created.id}`, owner, { name: `Paged ${band} v2`, criteria, expectedVersion: created.version + 5 })
    expect(stale.statusCode).toBe(409)
    const missing = await call('PUT', `/crm/customer-segments/${created.id}`, owner, { name: `Paged ${band} v2`, criteria })
    expect(missing.statusCode).toBe(409)
    const ok = await call('PUT', `/crm/customer-segments/${created.id}`, owner, { name: `Paged ${band} v2`, criteria: { ...criteria, minVehicleCount: 1 }, expectedVersion: created.version })
    expect(ok.statusCode, ok.body).toBe(200)
    expect(ok.json()).toMatchObject({ memberCount: 0, version: created.version + 1 })
  })

  it('soft-deletes, and a deleted segment is gone', async () => {
    const band = nextBand()
    const owner = await harness.token('owner')
    const created = (await call('POST', '/crm/customer-segments', owner, { name: `Gone ${band}`, criteria: { minTotalSpentHalalas: band * 100 } })).json() as { id: string }
    expect((await call('DELETE', `/crm/customer-segments/${created.id}`, owner)).statusCode).toBe(204)
    expect((await call('GET', `/crm/customer-segments/${created.id}`, owner)).statusCode).toBe(404)
    expect((await call('DELETE', `/crm/customer-segments/${created.id}`, owner)).statusCode).toBe(404)
    /* The name is free again. */
    expect((await call('POST', '/crm/customer-segments', owner, { name: `Gone ${band}`, criteria: { minTotalSpentHalalas: band * 100 } })).statusCode).toBe(201)
  })

  it('lists a legacy typed-rule segment without pretending it is computed, and converts it on save', async () => {
    const owner = await harness.token('owner')
    const legacy = await exec(sql`select id from segments where criteria is null and org_id = ${SEED.orgId} and deleted_at is null limit 1`)
    const id = String(legacy[0]?.id)
    expect(id).toHaveLength(26)
    const listed = (await call('GET', '/crm/customer-segments', owner)).json() as { rows: Array<{ id: string; criteria: unknown; legacyRules: string | null; summary: unknown; countedAt: unknown; version: number }> }
    const row = listed.rows.find((r) => r.id === id)
    expect(row).toMatchObject({ criteria: null, summary: null, countedAt: null })
    expect((await call('GET', `/crm/customer-segments/${id}/members`, owner)).statusCode).toBe(422)
    expect((await call('GET', `/crm/customer-segments/${id}/audience?channel=sms`, owner)).statusCode).toBe(422)
    const detail = (await call('GET', `/crm/customer-segments/${id}`, owner)).json() as { live: unknown }
    expect(detail.live).toBeNull()

    const band = nextBand()
    const converted = await call('PUT', `/crm/customer-segments/${id}`, owner, { name: `Converted ${band}`, criteria: { minTotalSpentHalalas: band * 100 }, expectedVersion: row?.version })
    expect(converted.statusCode, converted.body).toBe(200)
    expect(converted.json()).toMatchObject({ legacyRules: null, countedAt: expect.any(String) })
  })
})

describe('the audience', () => {
  it('lists only consented customers with an address for the channel, audits the export, and refuses a bad channel', async () => {
    const band = nextBand()
    const owner = await harness.token('owner')
    const a = await customer(band, { email: 'a@example.com' })
    const b = await customer(band, { email: null })
    const c = await customer(band, { email: 'c@example.com' })
    await consent(a.id, 'email', 'granted', 50)
    await consent(a.id, 'sms', 'granted', 50)
    await consent(b.id, 'email', 'granted', 50) // consented but no e-mail address on file
    await consent(b.id, 'sms', 'granted', 50)
    await consent(c.id, 'email', 'granted', 90)
    await consent(c.id, 'email', 'withdrawn', 10) // withdrew since
    const criteria = { minTotalSpentHalalas: band * 100, maxTotalSpentHalalas: band * 100 + 99 }
    const created = (await call('POST', '/crm/customer-segments', owner, { name: `Aud ${band}`, criteria })).json() as { id: string }

    const email = (await call('GET', `/crm/customer-segments/${created.id}/audience?channel=email`, owner)).json() as { matched: number; consented: number; recipients: Array<{ customerId: string; address: string }> }
    expect(email.matched).toBe(3)
    expect(email.consented).toBe(1)
    expect(email.recipients).toEqual([{ customerId: a.id, name: expect.any(String), address: 'a@example.com' }])

    const sms = (await call('GET', `/crm/customer-segments/${created.id}/audience?channel=sms`, owner)).json() as { consented: number; recipients: Array<{ address: string }> }
    expect(sms.consented).toBe(2)
    expect(sms.recipients.map((r) => r.address).sort()).toEqual([a.phone, b.phone].sort())

    expect((await call('GET', `/crm/customer-segments/${created.id}/audience`, owner)).statusCode).toBe(400)
    expect((await call('GET', `/crm/customer-segments/${created.id}/audience?channel=pigeon`, owner)).statusCode).toBe(400)

    const audited = await exec(sql`select after from audit_log where entity = 'segment' and entity_id = ${created.id} and after->>'command' = 'audience'`)
    expect(audited.length).toBeGreaterThanOrEqual(2)
    expect(JSON.stringify(audited)).not.toContain('a@example.com')
  })
})

describe('another tenant', () => {
  it('sees none of it, and its customers are never counted', async () => {
    const band = nextBand()
    const owner = await harness.token('owner')
    await customer(band)
    const theirs = await customer(band, { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect(theirs.id).toBeTruthy()
    const criteria = { minTotalSpentHalalas: band * 100, maxTotalSpentHalalas: band * 100 + 99 }
    const mine = (await call('POST', '/crm/customer-segments', owner, { name: `Mine ${band}`, criteria })).json() as { id: string; memberCount: number }
    expect(mine.memberCount).toBe(1)

    const other = await otherOwner()
    const sees = (await call('GET', '/crm/customer-segments', other)).json() as { rows: Array<{ id: string }> }
    expect(sees.rows.map((r) => r.id)).not.toContain(mine.id)
    for (const path of [`/crm/customer-segments/${mine.id}`, `/crm/customer-segments/${mine.id}/members`, `/crm/customer-segments/${mine.id}/audience?channel=sms`]) {
      expect((await call('GET', path, other)).statusCode, path).toBe(404)
    }
    expect((await call('PUT', `/crm/customer-segments/${mine.id}`, other, { name: 'x', criteria, expectedVersion: 1 })).statusCode).toBe(404)
    expect((await call('DELETE', `/crm/customer-segments/${mine.id}`, other)).statusCode).toBe(404)
    /* Their own preview over the same band counts only their customer. */
    const theirPreview = (await call('POST', '/crm/customer-segments/preview', other, { criteria })).json() as { count: number }
    expect(theirPreview.count).toBe(1)
  })
})
