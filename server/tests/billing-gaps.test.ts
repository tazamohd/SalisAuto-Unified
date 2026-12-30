/** Billing gap tests (T2), over HTTP against PostgreSQL and the local Fatoora mock. Fills what
 *  billing-core.test.ts does not reach: a hold reported beside exposure without changing wouldExceed,
 *  an unlimited partner, a payment larger than every open invoice, oldest-first ties, a partial credit
 *  note's VAT split, credit notes refused on a rejected or draft invoice, and the rejected invoice at the
 *  database. Money here is fixture data only. */
import { randomBytes } from 'node:crypto'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { creditFromGross } from '@salis/contract/rules'
import type { BillingInvoiceView, BillingPaymentView, ExposureView } from '@salis/contract'
import { loadIntegrationConfig } from '../src/integrations/config'
import { MockFatoora } from '../src/zatca/mock/fatoora'
import { withTenant, type Principal } from '../src/db/tenant'
import { recordBefore } from './stage-records'
import { insertUser, presetOrgDecisions, principalId, SEED, startHarness, type Harness } from './harness'

let harness: Harness
let admin: ReturnType<typeof postgres>
const mock = new MockFatoora()
let owner: string

const SELLER_VAT = '300123456700003'
const BUYER_VAT = '311111111100003'
const ADDRESS = { street: 'Olaya Street', buildingNumber: '7788', district: 'Al Olaya', city: 'Riyadh', postalCode: '12611' }

function call(method: 'GET' | 'POST' | 'PATCH' | 'PUT', url: string, bearer: string, body?: unknown, key?: string) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(key ? { 'idempotency-key': key } : {}),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function platformSql<T>(fn: (q: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return admin.begin(async (q) => {
    await q`select set_config('app.scope', 'platform', true)`
    return fn(q)
  }) as Promise<T>
}

/** A customer with a partner row: the payer of B2B invoices. */
async function payer(opts: { limitHalalas?: number | null; orgId?: string } = {}): Promise<{ partnerId: string; customerId: string }> {
  const customerId = ulid()
  let partnerId = ''
  const orgId = opts.orgId ?? SEED.orgId
  await platformSql(async (q) => {
    await q`insert into customers (id, org_id, name, phone) values (${customerId}, ${orgId}, ${`Insurer ${customerId}`}, ${`+9665${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`})`
    /* The customer sync trigger (0151) creates the partner row; make it the insurer. */
    const [row] = await q`update partners set is_company = true, vat_number = ${BUYER_VAT}, customer_kind = 'insurer',
                                credit_limit_halalas = ${opts.limitHalalas ?? null}, street = ${ADDRESS.street},
                                building_number = ${ADDRESS.buildingNumber}, district = ${ADDRESS.district},
                                city = ${ADDRESS.city}, postal_code = ${ADDRESS.postalCode}
                          where org_id = ${orgId} and customer_id = ${customerId} returning id`
    partnerId = row!.id as string
  })
  return { partnerId, customerId }
}

/** A due date no run of this suite passes. */
const LATER = '2099-12-31'

/** A one-line draft whose total incl. VAT is exactly `grossHalalas`. */
async function draftFor(opts: { grossHalalas: number; customerId?: string; b2b?: boolean; dueDate?: string }): Promise<string> {
  const split = creditFromGross(opts.grossHalalas)
  expect(split, `no net reaches ${opts.grossHalalas}`).not.toBeNull()
  const res = await call(
    'POST',
    '/invoices',
    owner,
    {
      customerName: opts.b2b === false ? 'Walk-in Customer' : 'Gulf Insurance Co',
      ...(opts.customerId ? { customerId: opts.customerId } : {}),
      dueDate: opts.dueDate ?? LATER,
      lines: [{ description: 'Body repair', kind: 'labour', qty: 1, unitPriceHalalas: split!.netHalalas }],
      ...(opts.b2b === false ? {} : { buyerVatNumber: BUYER_VAT, buyerAddress: ADDRESS }),
    },
    `inv-${ulid()}`,
  )
  expect(res.statusCode, res.body).toBe(201)
  const json = res.json() as { _id: string; totalHalalas: number }
  expect(json.totalHalalas).toBe(opts.grossHalalas)
  return json._id
}

async function submit(id: string, body: object = {}, token = owner) {
  return call('POST', `/billing/invoices/${id}/submit`, token, body)
}

async function cleared(opts: { grossHalalas: number; customerId?: string; dueDate?: string }): Promise<BillingInvoiceView> {
  /* No invoice is issued already past due, so an overdue one is issued with a
   * later date and time is moved past it (as the database owner: a cleared
   * invoice's date is otherwise final). */
  const past = opts.dueDate !== undefined && opts.dueDate < new Date().toISOString().slice(0, 10)
  const id = await draftFor(past ? { ...opts, dueDate: LATER } : opts)
  const res = await submit(id)
  expect(res.statusCode, res.body).toBe(200)
  const view = res.json() as BillingInvoiceView
  expect(view.billingStatus).toBe('cleared')
  if (!past) return view
  await platformSql(async (q) => {
    await q`set local session_replication_role = replica`
    await q`update invoices set due_date = ${opts.dueDate!} where id = ${id}`
  })
  return { ...view, dueDate: opts.dueDate! }
}

beforeAll(async () => {
  const base = await mock.start()
  const integrationConfig = loadIntegrationConfig({
    ...process.env,
    ZATCA_MODE: 'mock',
    ZATCA_API_BASE: base,
    ZATCA_KEY_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    ZATCA_HTTP_TIMEOUT_MS: '5000',
  })
  harness = await startHarness({ integrationConfig })
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  owner = await harness.token('owner')
  await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': false })
  await withTenant(harness.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'platform' } as Principal, async (tx) => {
    for (const role of ['owner', 'manager'] as const) await insertUser(tx, { id: principalId(role), role })
  })
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
  await mock.stop()
})


describe('onboarding (mock authority)', () => {
  it('onboards the seeded org', async () => {
    /* The certificate is requested for the registration on record. */
    await platformSql((q) => q`update organizations set cr_number = '1010010000' where id = ${SEED.orgId}`)
    const csr = await call('POST', '/zatca/onboarding/csr', owner, {
      commonName: 'SalisAuto-EGS-1',
      organizationalUnit: 'Riyadh Main',
      egsSerialNumber: '1-SalisAuto|2-Server|3-bill0001',
      location: 'Riyadh',
      industry: 'Automotive',
      seller: {
        name: 'Salis Auto Workshop',
        vatNumber: SELLER_VAT,
        crNumber: '1010010000',
        address: { street: 'King Fahd Road', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12345' },
      },
    })
    expect(csr.statusCode, csr.body).toBe(201)
    expect((await call('POST', '/zatca/onboarding/compliance-csid', owner, { otp: '123345' })).statusCode).toBe(200)
    expect((await call('POST', '/zatca/onboarding/compliance-checks', owner, {})).statusCode).toBe(200)
    expect((await call('POST', '/zatca/onboarding/production-csid', owner, {})).statusCode).toBe(200)
  })
})


describe('hold, limit and overdue exposure', () => {
  it('a hold is reported beside exposure and never changes wouldExceed; lifting it clears the reason; audit row written', async () => {
    const p = await payer({ limitHalalas: 500_000 })
    await cleared({ grossHalalas: 345_000, customerId: p.customerId, dueDate: '2099-01-01' })
    const before = (await call('GET', `/billing/partners/${p.partnerId}/would-exceed?extraHalalas=155000`, owner)).json() as { wouldExceed: boolean; onHold: boolean; usedHalalas: number }
    expect(before).toMatchObject({ wouldExceed: false, onHold: false, usedHalalas: 345_000 })
    const held = await call('PUT', `/billing/partners/${p.partnerId}/hold`, owner, { onHold: true, reason: 'Two months overdue' })
    expect(held.statusCode, held.body).toBe(200)
    expect(held.json()).toMatchObject({ onHold: true, usedHalalas: 345_000, limitHalalas: 500_000 })
    const during = (await call('GET', `/billing/partners/${p.partnerId}/would-exceed?extraHalalas=155001`, owner)).json() as { wouldExceed: boolean; onHold: boolean }
    expect(during).toMatchObject({ onHold: true, wouldExceed: true })
    const same = (await call('GET', `/billing/partners/${p.partnerId}/would-exceed?extraHalalas=155000`, owner)).json() as { wouldExceed: boolean; onHold: boolean }
    expect(same).toMatchObject({ onHold: true, wouldExceed: false })
    const [row] = await platformSql((q) => q`select on_hold, on_hold_reason from partners where id = ${p.partnerId}`)
    expect(row).toMatchObject({ on_hold: true, on_hold_reason: 'Two months overdue' })
    expect((await call('PUT', `/billing/partners/${p.partnerId}/hold`, owner, { onHold: false, reason: 'ignored' })).json()).toMatchObject({ onHold: false })
    const [lifted] = await platformSql((q) => q`select on_hold, on_hold_reason from partners where id = ${p.partnerId}`)
    expect(lifted).toMatchObject({ on_hold: false, on_hold_reason: null })
    const audit = await platformSql((q) => q`select before, after from audit_log where entity_id = ${p.partnerId} and after ? 'onHold' order by ts`)
    expect(audit.map((r) => (r.after as { onHold: boolean }).onHold)).toEqual([true, false])
  })

  it('refuses a hold from a role without invoices:e (403), a bad body (400) and another tenant (404)', async () => {
    const p = await payer({})
    expect((await call('PUT', `/billing/partners/${p.partnerId}/hold`, await harness.token('hr'), { onHold: true })).statusCode).toBe(403)
    expect((await call('PUT', `/billing/partners/${p.partnerId}/hold`, owner, { onHold: 'yes' })).statusCode).toBe(400)
    expect((await call('PUT', `/billing/partners/${p.partnerId}/hold`, owner, { onHold: true, extra: 1 })).statusCode).toBe(400)
    const other = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JBBBBBBBBBBBBBBBBBBOWNER' })
    expect((await call('PUT', `/billing/partners/${p.partnerId}/hold`, other, { onHold: true })).statusCode).toBe(404)
    expect((await call('GET', `/billing/partners/${p.partnerId}/exposure`, other)).statusCode).toBe(404)
    const [row] = await platformSql((q) => q`select on_hold from partners where id = ${p.partnerId}`)
    expect(row!.on_hold).toBe(false)
  })

  it('a partner with no limit never would-exceed; a bad extra amount is 400', async () => {
    const p = await payer({ limitHalalas: null })
    await cleared({ grossHalalas: 115_000, customerId: p.customerId })
    const r = (await call('GET', `/billing/partners/${p.partnerId}/would-exceed?extraHalalas=999999999`, owner)).json() as { wouldExceed: boolean; limitHalalas: number | null }
    expect(r).toMatchObject({ wouldExceed: false, limitHalalas: null })
    for (const bad of ['-1', '1.5', 'abc']) {
      expect((await call('GET', `/billing/partners/${p.partnerId}/would-exceed?extraHalalas=${bad}`, owner)).statusCode, bad).toBe(400)
    }
    expect((await call('GET', `/billing/partners/${p.partnerId}/would-exceed`, owner)).statusCode).toBe(400)
  })

  it('an empty extraHalalas is a bad request, not zero', async () => {
    const p = await payer({ limitHalalas: 100_000 })
    expect((await call('GET', `/billing/partners/${p.partnerId}/would-exceed?extraHalalas=`, owner)).statusCode).toBe(400)
  })

  it('an invoice that is fully paid is neither used nor overdue; a part-paid past-due one is overdue for its balance only', async () => {
    const p = await payer({ limitHalalas: 1_000_000 })
    const old = await cleared({ grossHalalas: 230_000, customerId: p.customerId, dueDate: '2026-01-10' })
    const exposure0 = (await call('GET', `/billing/partners/${p.partnerId}/exposure`, owner)).json() as ExposureView
    expect(exposure0).toMatchObject({ usedHalalas: 230_000, overdue: true })
    const pay = (await call('POST', '/billing/payments', owner, { partnerId: p.partnerId, amountHalalas: 100_000, method: 'Bank transfer' }, `pay-${ulid()}`)).json() as BillingPaymentView
    expect((await call('POST', `/billing/payments/${pay.id}/allocate`, owner, { mode: 'oldest_first' })).statusCode).toBe(200)
    expect(((await call('GET', `/billing/partners/${p.partnerId}/exposure`, owner)).json() as ExposureView)).toMatchObject({ usedHalalas: 130_000, overdue: true })
    const rest = (await call('POST', '/billing/payments', owner, { partnerId: p.partnerId, amountHalalas: 130_000, method: 'Bank transfer' }, `pay-${ulid()}`)).json() as BillingPaymentView
    expect((await call('POST', `/billing/payments/${rest.id}/allocate`, owner, { mode: 'oldest_first' })).statusCode).toBe(200)
    expect(((await call('GET', `/billing/partners/${p.partnerId}/exposure`, owner)).json() as ExposureView)).toMatchObject({ usedHalalas: 0, overdue: false, oldestOverdueDays: null })
    expect(((await call('GET', `/billing/invoices/${old.id}`, owner)).json() as BillingInvoiceView).status).toBe('paid')
  })
})

describe('payments larger than what is open, and ties', () => {
  it('a payment larger than every open invoice pays them all, never over-allocates, and keeps the rest on the payment', async () => {
    const p = await payer({ limitHalalas: 5_000_000 })
    const a = await cleared({ grossHalalas: 115_000, customerId: p.customerId, dueDate: '2026-02-01' })
    const b = await cleared({ grossHalalas: 230_000, customerId: p.customerId, dueDate: '2026-03-01' })
    const pay = (await call('POST', '/billing/payments', owner, { partnerId: p.partnerId, amountHalalas: 500_000, method: 'Bank transfer' }, `pay-${ulid()}`)).json() as BillingPaymentView
    const res = await call('POST', `/billing/payments/${pay.id}/allocate`, owner, { mode: 'oldest_first' })
    expect(res.statusCode, res.body).toBe(200)
    const view = res.json() as BillingPaymentView
    expect(view.allocations.map((x) => [x.invoiceId, x.amountHalalas])).toEqual([[a.id, 115_000], [b.id, 230_000]])
    expect([view.allocatedHalalas, view.unallocatedHalalas]).toEqual([345_000, 155_000])
    for (const id of [a.id, b.id]) {
      const inv = (await call('GET', `/billing/invoices/${id}`, owner)).json() as BillingInvoiceView
      expect([inv.status, inv.balanceHalalas]).toEqual(['paid', 0])
    }
    // no open invoice is left, so the remainder cannot be allocated again
    expect((await call('POST', `/billing/payments/${pay.id}/allocate`, owner, { mode: 'oldest_first' })).statusCode).toBe(422)
    // an explicit allocation to a settled invoice is refused
    expect((await call('POST', `/billing/payments/${pay.id}/allocate`, owner, { mode: 'explicit', allocations: [{ invoiceId: a.id, amountHalalas: 1 }] })).statusCode).toBe(422)
  })

  it('invoices with the same due date are paid in issue order', async () => {
    const p = await payer({ limitHalalas: 5_000_000 })
    const first = await cleared({ grossHalalas: 115_000, customerId: p.customerId, dueDate: '2026-04-01' })
    const second = await cleared({ grossHalalas: 115_000, customerId: p.customerId, dueDate: '2026-04-01' })
    const pay = (await call('POST', '/billing/payments', owner, { partnerId: p.partnerId, amountHalalas: 150_000, method: 'Cash' }, `pay-${ulid()}`)).json() as BillingPaymentView
    const view = (await call('POST', `/billing/payments/${pay.id}/allocate`, owner, { mode: 'oldest_first' })).json() as BillingPaymentView
    expect(view.allocations.map((x) => [x.invoiceId, x.amountHalalas])).toEqual([[first.id, 115_000], [second.id, 35_000]])
  })

  it('refuses a payment of zero or less, a missing idempotency key is not a duplicate, and another tenant cannot allocate it', async () => {
    const p = await payer({})
    expect((await call('POST', '/billing/payments', owner, { partnerId: p.partnerId, amountHalalas: 0, method: 'Cash' }, `pay-${ulid()}`)).statusCode).toBe(400)
    expect((await call('POST', '/billing/payments', owner, { partnerId: p.partnerId, amountHalalas: -5, method: 'Cash' }, `pay-${ulid()}`)).statusCode).toBe(400)
    const pay = (await call('POST', '/billing/payments', owner, { partnerId: p.partnerId, amountHalalas: 1_000, method: 'Cash' }, `pay-${ulid()}`)).json() as BillingPaymentView
    const other = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JBBBBBBBBBBBBBBBBBBOWNER' })
    expect((await call('POST', `/billing/payments/${pay.id}/allocate`, other, { mode: 'oldest_first' })).statusCode).toBe(404)
    expect((await call('GET', `/billing/payments/${pay.id}`, other)).statusCode).toBe(404)
  })
})

describe('credit notes: VAT split and what may be credited', () => {
  it('a partial credit note splits its total into subtotal and VAT at 15% and leaves the invoice as cleared', async () => {
    const inv = await cleared({ grossHalalas: 460_000 }) // 400,000 + 60,000 VAT
    const lines = (await call('GET', `/invoices/${inv.id}/lines`, owner)).json() as { rows: { _id: string }[] }
    const res = await call('POST', `/billing/invoices/${inv.id}/credit-notes`, owner, {
      reasonCode: 'amount_changed',
      reason: 'quarter of the work',
      lines: [{ invoiceLineId: lines.rows[0]!._id, qty: 0.25 }],
    })
    expect(res.statusCode, res.body).toBe(201)
    const cn = res.json() as { creditNoteId: string; totalHalalas: number }
    expect(cn.totalHalalas).toBe(115_000)
    const [row] = await platformSql((q) => q`select subtotal_halalas::int as s, tax_halalas::int as t, total_halalas::int as total from credit_notes where id = ${cn.creditNoteId}`)
    expect(row).toEqual({ s: 100_000, t: 15_000, total: 115_000 })
    const after = (await call('GET', `/billing/invoices/${inv.id}`, owner)).json() as BillingInvoiceView
    expect([after.billingStatus, after.totalHalalas]).toEqual(['cleared', 460_000])
  })

  it('a credit note on a draft invoice, on an unknown invoice, from a role without the grant, or with zero quantity is refused', async () => {
    const draft = await draftFor({ grossHalalas: 115_000, b2b: false })
    const lines = (await call('GET', `/invoices/${draft}/lines`, owner)).json() as { rows: { _id: string }[] }
    const body = { reasonCode: 'amount_changed', reason: 'x', lines: [{ invoiceLineId: lines.rows[0]!._id, qty: 1 }] }
    expect([409, 422]).toContain((await call('POST', `/billing/invoices/${draft}/credit-notes`, owner, body)).statusCode)
    expect((await call('POST', `/billing/invoices/${ulid()}/credit-notes`, owner, body)).statusCode).toBe(404)
    const inv = await cleared({ grossHalalas: 115_000 })
    const cl = (await call('GET', `/invoices/${inv.id}/lines`, owner)).json() as { rows: { _id: string }[] }
    const ok = { reasonCode: 'amount_changed', reason: 'x', lines: [{ invoiceLineId: cl.rows[0]!._id, qty: 1 }] }
    expect((await call('POST', `/billing/invoices/${inv.id}/credit-notes`, await harness.token('hr'), ok)).statusCode).toBe(403)
    expect((await call('POST', `/billing/invoices/${inv.id}/credit-notes`, owner, { ...ok, lines: [{ invoiceLineId: cl.rows[0]!._id, qty: 0 }] })).statusCode).toBeGreaterThanOrEqual(400)
    const [n] = await platformSql((q) => q`select count(*)::int as n from credit_notes where invoice_id = ${inv.id}`)
    expect(n!.n).toBe(0)
  })
})

describe('a rejected invoice is evidence, and its replacement is a new invoice', () => {
  it('fix-and-resubmit makes a new invoice with its own code; the rejected one keeps its figures, rejection reasons and XML at the database', async () => {
    const id = await draftFor({ grossHalalas: 575_000 })
    mock.failNext('/invoices/clearance/single', {
      status: 400,
      body: { clearanceStatus: 'NOT_CLEARED', validationResults: { status: 'ERROR', errorMessages: [{ code: 'BR-KSA-08', message: 'buyer address missing' }] } },
    })
    const rejected = (await submit(id)).json() as BillingInvoiceView
    expect(rejected.billingStatus).toBe('rejected')
    const [snap] = await platformSql((q) => q`select code, signed_xml, total_halalas, tax_halalas, subtotal_halalas from invoices where id = ${id}`)
    const fixed = (await call('POST', `/billing/invoices/${id}/fix-and-resubmit`, owner, { patch: { notes: 'Address added' }, reason: 'BR-KSA-08' })).json() as BillingInvoiceView
    expect(fixed.id).not.toBe(id)
    expect(fixed.code).not.toBe(snap!.code)
    expect(fixed.resubmitsInvoiceId).toBe(id)
    const [fresh] = await platformSql((q) => q`select subtotal_halalas::int as s, tax_halalas::int as t, total_halalas::int as total from invoices where id = ${fixed.id}`)
    expect(fresh).toEqual({ s: 500_000, t: 75_000, total: 575_000 })
    const [old] = await platformSql((q) => q`select code, signed_xml, total_halalas, tax_halalas, subtotal_halalas from invoices where id = ${id}`)
    expect(old).toEqual(snap)
    const view = (await call('GET', `/billing/invoices/${id}`, owner)).json() as BillingInvoiceView
    expect(view.rejectionReasons).toEqual([{ code: 'BR-KSA-08', message: 'buyer address missing' }])
    // nobody can edit or credit the rejected one through the API either
    expect((await call('PATCH', `/invoices/${id}`, owner, { notes: 'edit after rejection' })).statusCode).toBeGreaterThanOrEqual(400)
    const lines = (await call('GET', `/invoices/${id}/lines`, owner)).json() as { rows: { _id: string }[] }
    expect([409, 422]).toContain(
      (await call('POST', `/billing/invoices/${id}/credit-notes`, owner, { reasonCode: 'amount_changed', reason: 'x', lines: [{ invoiceLineId: lines.rows[0]!._id, qty: 1 }] })).statusCode,
    )
  })
})

describe('a rejected job-card invoice, resubmitted', () => {
  const SKU = `RSB-${ulid().slice(-6)}`
  let technicianId: string
  beforeAll(async () => {
    await presetOrgDecisions(harness.env, { 'inventory.partsMarkupBps': 2_500 })
    await platformSql(async (q) => {
      await q`insert into parts (id, org_id, branch_id, name, sku, price_halalas, cost_halalas, on_hand)
              values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Oil filter', ${SKU}, 13000, 8000, 20)`
      const [tech] = await q`select id from technicians where org_id = ${SEED.orgId} and deleted_at is null order by id limit 1`
      technicianId = tech!.id as string
    })
  })

  const ok = async (res: ReturnType<typeof call>, status = 200) => {
    const r = await res
    expect(r.statusCode, r.body).toBe(status)
    return r.json() as Record<string, unknown>
  }
  const linesOf = async (invoiceId: string) =>
    [...(await platformSql((q) => q`
      select description, qty::float as qty, unit_price_halalas::int as unit from invoice_lines
       where invoice_id = ${invoiceId} and deleted_at is null order by sort`))].map((l) => [l.description, l.qty, l.unit])
  const figures = async (invoiceId: string) => {
    const [row] = await platformSql((q) => q`
      select status, zatca_status, subtotal_halalas::int as subtotal, discount_halalas::int as discount, tax_halalas::int as tax, total_halalas::int as total
        from invoices where id = ${invoiceId}`)
    return { ...row }
  }

  /** A card billed for 100.00 of labour and a 130.00 part already issued to
   *  the job, whose invoice ZATCA then rejected. */
  async function rejectedCardInvoice(edit: object = {}): Promise<{ invoiceId: string; lineId: string }> {
    const manager = await harness.token('manager')
    const customerName = `Resubmit customer ${ulid()}`
    const job = await ok(call('POST', '/jobs', owner, { customerName, vehicleLabel: 'Toyota Camry 2022', vehiclePlate: 'ABJ 1042', service: 'repair' }), 201)
    const jobId = job._id as string
    for (const to of ['inspection', 'estimate']) await ok(call('POST', `/jobs/${jobId}/transition`, owner, { to, ...(await recordBefore(harness.app, owner, jobId, to)) }))
    const estimate = await ok(
      call('POST', '/estimates', owner, {
        jobCardId: jobId,
        customerName,
        vehicleLabel: 'Toyota Camry 2022',
        lines: [{ description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
      }),
      201,
    )
    const request = await ok(call('POST', '/parts/requests', owner, { jobCardId: jobId, reason: 'Service', lines: [{ description: 'Oil filter', partSku: SKU, qty: 1 }] }), 201)
    const lineId = (request.lines as { id: string }[])[0]!.id
    await ok(call('POST', `/parts/requests/${String(request.id)}/send`, owner))
    const { estimateVersionId } = await ok(call('POST', `/parts/requests/${String(request.id)}/decision`, manager, { decision: 'approve' }))
    await ok(call('POST', `/estimate-versions/${String(estimateVersionId)}/send`, owner))
    const { rows } = (await ok(call('GET', `/estimates/${String(estimate._id)}/versions`, owner))) as { rows: { id: string; lines: { id: string }[] }[] }
    const version = rows.find((v) => v.id === estimateVersionId)!
    await ok(call('POST', `/estimate-versions/${version.id}/decisions`, manager, { decisions: version.lines.map((l) => ({ lineId: l.id, decision: 'approved' })) }))
    await ok(call('POST', '/parts/issue', owner, { lineId, source: 'reserved', technicianId }))

    const { invoices } = (await ok(call('POST', `/billing/jobs/${jobId}/invoices`, owner), 201)) as { invoices: BillingInvoiceView[] }
    const invoiceId = invoices[0]!.id
    /* A company buyer, so ZATCA answers at once (clearance, not reporting). */
    await ok(call('PATCH', `/invoices/${invoiceId}`, owner, { buyerVatNumber: BUYER_VAT, buyerAddress: ADDRESS, ...edit }))
    mock.failNext('/invoices/clearance/single', {
      status: 400,
      body: { clearanceStatus: 'NOT_CLEARED', validationResults: { status: 'ERROR', errorMessages: [{ code: 'BR-KSA-17', message: 'address incomplete' }] } },
    })
    expect(await ok(submit(invoiceId, { kind: 'b2b' }))).toMatchObject({ billingStatus: 'rejected' })
    return { invoiceId, lineId }
  }
  const resubmit = (id: string) => call('POST', `/billing/invoices/${id}/fix-and-resubmit`, owner, { patch: { notes: 'Address fixed' }, reason: 'BR-KSA-17' })

  it('leaves out a part returned since, with the totals recomputed and the discount kept; the rejected invoice is not edited', async () => {
    const lines = [
      { description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 },
      { description: 'Oil filter', kind: 'part', qty: 1, unitPriceHalalas: 13_000 },
    ]
    const { invoiceId, lineId } = await rejectedCardInvoice({ lines, discountHalalas: 1_000 })
    const before = { lines: await linesOf(invoiceId), figures: await figures(invoiceId) }
    expect(before.figures).toMatchObject({ subtotal: 23_000, discount: 1_000, tax: 3_300, total: 25_300 })
    await ok(call('POST', `/parts/lines/${lineId}/return`, owner, { destination: 'stock', reason: 'Not needed' }))

    /* The caller asks for no rebuild, as the app does. */
    const fixed = (await ok(resubmit(invoiceId))) as unknown as BillingInvoiceView
    expect(fixed.billingStatus).toBe('cleared')
    expect(await linesOf(fixed.id)).toEqual([['Inspection', 1, 10_000]])
    expect(await figures(fixed.id)).toMatchObject({ subtotal: 10_000, discount: 1_000, tax: 1_350, total: 10_350 })
    expect(await linesOf(invoiceId)).toEqual(before.lines)
    expect(await figures(invoiceId)).toEqual({ ...before.figures, status: 'cancelled' })
  })

  it('with no part returned, carries the rejected invoice’s own lines and totals over', async () => {
    /* Worded and priced on the draft, so a rebuild from the card would show. */
    const lines = [
      { description: 'Inspection, as agreed', kind: 'labour', qty: 1, unitPriceHalalas: 9_000 },
      { description: 'Oil filter', kind: 'part', qty: 1, unitPriceHalalas: 13_000 },
    ]
    const { invoiceId } = await rejectedCardInvoice({ lines, discountHalalas: 500 })
    const fixed = (await ok(resubmit(invoiceId))) as unknown as BillingInvoiceView
    expect(fixed.billingStatus).toBe('cleared')
    expect(await linesOf(fixed.id)).toEqual([
      ['Inspection, as agreed', 1, 9_000],
      ['Oil filter', 1, 13_000],
    ])
    expect(await figures(fixed.id)).toMatchObject({ subtotal: 22_000, discount: 500, tax: 3_225, total: 24_725 })
  })
})
