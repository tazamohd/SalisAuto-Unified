/** Billing core (C3) end to end, over HTTP against PostgreSQL and the local
 *  Fatoora mock (`src/zatca/mock/fatoora.ts`, a real HTTP server started
 *  here; no real endpoint is called).
 *
 *  Not configured → GovAccessNotConfigured and the draft stays a draft; B2B
 *  clear; B2C report; rejected → fix → resubmit → cleared; a cleared invoice
 *  refused at the route AND in raw SQL; the credit-note cap; oldest-first and
 *  explicit allocation over the insurer remittance fixture (13,867.50 paying
 *  5,227.00 in full and 8,640.50 of 8,940.50, short pay 300.00 accepted as a
 *  credit note, KPIs); exposure and wouldExceed; issueForJob from a retail
 *  card; permissions; tenant isolation. */
import { randomBytes } from 'node:crypto'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { creditFromGross } from '@salis/contract/rules'
import type { BillingInvoiceView, BillingPaymentView, EstimateVersion, ExposureView, PartnerBillingKpis } from '@salis/contract'
import { loadIntegrationConfig } from '../src/integrations/config'
import { MockFatoora } from '../src/zatca/mock/fatoora'
import { withTenant, type Principal } from '../src/db/tenant'
import { insertUser, presetOrgDecisions, principalId, SEED, startHarness, type Harness } from './harness'
import { recordBefore } from './stage-records'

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

describe('ZATCA not configured for the tenant', () => {
  it('answers GovAccessNotConfigured in both languages and leaves the invoice a draft', async () => {
    const id = await draftFor({ grossHalalas: 115_000 })
    const res = await submit(id)
    expect(res.statusCode, res.body).toBe(503)
    const error = (res.json() as { error: { code: string; messages: { en: string; ar: string } } }).error
    expect(error.code).toBe('external_dependency_unavailable')
    expect(error.messages.en).toMatch(/ZATCA/)
    expect(error.messages.ar).toMatch(/فاتورة/)
    const view = (await call('GET', `/billing/invoices/${id}`, owner)).json() as BillingInvoiceView
    expect(view.billingStatus).toBe('draft')
    expect(view.status).toBe('draft')
  })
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

describe('kind and the billing status', () => {
  it('clears a B2B invoice: kind b2b, standard profile', async () => {
    const view = await cleared({ grossHalalas: 230_000 })
    expect(view.kind).toBe('b2b')
    const [row] = await platformSql((q) => q`select invoice_kind, zatca_profile, zatca_status from invoices where id = ${view.id}`)
    expect(row).toMatchObject({ invoice_kind: 'b2b', zatca_profile: 'standard', zatca_status: 'cleared' })
  })

  it('reports a B2C invoice: sending, then cleared once the authority has it', async () => {
    const id = await draftFor({ grossHalalas: 57_500, b2b: false })
    const res = await submit(id)
    expect(res.statusCode, res.body).toBe(200)
    const sent = res.json() as BillingInvoiceView
    expect(sent.kind).toBe('b2c')
    expect(['sending', 'cleared']).toContain(sent.billingStatus)
    /* Reporting runs after the commit on the service's own timer; drain it
     * here until it lands, whichever of the two gets to it first. */
    let after = (await call('GET', `/billing/invoices/${id}`, owner)).json() as BillingInvoiceView
    const seen: string[] = []
    for (let i = 0; i < 20 && after.billingStatus !== 'cleared'; i += 1) {
      await platformSql((q) => q`update zatca_submissions set next_attempt_at = now() where document_id = ${id} and status = 'pending'`)
      const drain = await call('POST', '/zatca/submissions/drain', owner, {})
      expect(drain.statusCode, drain.body).toBe(200)
      seen.push(drain.body)
      await new Promise((resolve) => setTimeout(resolve, 50))
      after = (await call('GET', `/billing/invoices/${id}`, owner)).json() as BillingInvoiceView
    }
    expect(after.billingStatus, seen.join('\n')).toBe('cleared')
    expect(after.zatcaStatus).toBe('reported')
  })

  it('refuses kind b2b on a draft with no buyer VAT number', async () => {
    const id = await draftFor({ grossHalalas: 11_500, b2b: false })
    const res = await submit(id, { kind: 'b2b' })
    expect(res.statusCode, res.body).toBe(422)
    expect((res.json() as { error: { field: string } }).error.field).toBe('buyerVatNumber')
  })

  it('rejected → fix → resubmit → cleared; the rejected invoice is voided, never edited', async () => {
    const id = await draftFor({ grossHalalas: 345_000 })
    mock.failNext('/invoices/clearance/single', {
      status: 400,
      body: {
        clearanceStatus: 'NOT_CLEARED',
        validationResults: { status: 'ERROR', errorMessages: [{ code: 'BR-KSA-17', message: 'seller address incomplete' }] },
      },
    })
    const res = await submit(id)
    expect(res.statusCode, res.body).toBe(200)
    const rejected = res.json() as BillingInvoiceView
    expect(rejected.billingStatus).toBe('rejected')
    expect(rejected.rejectionReasons).toEqual([{ code: 'BR-KSA-17', message: 'seller address incomplete' }])
    const [before] = await platformSql((q) => q`select signed_xml, total_halalas from invoices where id = ${id}`)

    /* Submitting it again is refused; fix-and-resubmit is the way. */
    expect((await submit(id)).statusCode).toBe(409)
    const fixed = await call('POST', `/billing/invoices/${id}/fix-and-resubmit`, owner, {
      patch: { notes: 'Seller address completed' },
      reason: 'ZATCA BR-KSA-17',
    })
    expect(fixed.statusCode, fixed.body).toBe(200)
    const view = fixed.json() as BillingInvoiceView
    expect(view.billingStatus).toBe('cleared')
    expect(view.resubmitsInvoiceId).toBe(id)
    expect(view.totalHalalas).toBe(345_000)
    const [old] = await platformSql((q) => q`select status, zatca_status, signed_xml, total_halalas from invoices where id = ${id}`)
    expect(old).toMatchObject({ status: 'cancelled', zatca_status: 'rejected', signed_xml: before!.signed_xml, total_halalas: before!.total_halalas })

    /* Only a rejected invoice takes fix-and-resubmit. */
    const again = await call('POST', `/billing/invoices/${view.id}/fix-and-resubmit`, owner, { patch: {}, reason: 'no' })
    expect(again.statusCode).toBe(409)
  })
})

describe('a cleared invoice is final', () => {
  let invoiceId: string

  beforeAll(async () => {
    invoiceId = (await cleared({ grossHalalas: 460_000 })).id
  })

  it('the route refuses an edit and a second submit', async () => {
    const patch = await call('PATCH', `/invoices/${invoiceId}`, owner, { notes: 'changed' })
    expect(patch.statusCode).toBe(409)
    expect((await submit(invoiceId)).statusCode).toBe(409)
  })

  it('the database refuses any business column, the lines and a delete, even for the owner', async () => {
    for (const statement of [
      `update invoices set total_halalas = total_halalas + 1 where id = '${invoiceId}'`,
      `update invoices set notes = 'tampered' where id = '${invoiceId}'`,
      `update invoices set status = 'draft' where id = '${invoiceId}'`,
      `update invoices set invoice_kind = 'b2c', buyer_vat_number = null where id = '${invoiceId}'`,
      `update invoice_lines set unit_price_halalas = 1 where invoice_id = '${invoiceId}'`,
      `delete from invoice_lines where invoice_id = '${invoiceId}'`,
      `delete from invoices where id = '${invoiceId}'`,
    ]) {
      await expect(platformSql((q) => q.unsafe(statement)), statement).rejects.toThrow()
    }
  })

  it('still lets the settlement bookkeeping move (rolled back here)', async () => {
    const sentinel = new Error('rollback')
    await expect(
      platformSql(async (q) => {
        await q.unsafe(`update invoices set status = 'overdue' where id = '${invoiceId}'`)
        throw sentinel
      }),
    ).rejects.toBe(sentinel)
  })

  it('a credit note is the correction: capped at what is left, original untouched', async () => {
    const lines = (await call('GET', `/invoices/${invoiceId}/lines`, owner)).json() as { rows: { _id: string; qty: number }[] }
    const lineId = lines.rows[0]!._id
    const over = await call('POST', `/billing/invoices/${invoiceId}/credit-notes`, owner, {
      reasonCode: 'amount_changed',
      reason: 'too much',
      lines: [{ invoiceLineId: lineId, qty: 2 }],
    })
    expect(over.statusCode, over.body).toBe(422)

    const [before] = await platformSql((q) => q`select total_halalas, signed_xml from invoices where id = ${invoiceId}`)
    const half = await call('POST', `/billing/invoices/${invoiceId}/credit-notes`, owner, {
      reasonCode: 'amount_changed',
      reason: 'half the work',
      lines: [{ invoiceLineId: lineId, qty: 0.5 }],
    })
    expect(half.statusCode, half.body).toBe(201)
    expect(half.json()).toMatchObject({ status: 'issued', zatcaStatus: 'cleared', totalHalalas: 230_000 })
    const [after] = await platformSql((q) => q`select total_halalas, signed_xml, credited_halalas from invoices where id = ${invoiceId}`)
    expect(after).toMatchObject({ total_halalas: before!.total_halalas, signed_xml: before!.signed_xml, credited_halalas: '230000' })

    /* The rest is creditable once, and no more. */
    const rest = await call('POST', `/billing/invoices/${invoiceId}/credit-notes`, owner, {
      reasonCode: 'amount_changed',
      reason: 'the rest',
      lines: [{ invoiceLineId: lineId, qty: 0.6 }],
    })
    expect(rest.statusCode, rest.body).toBe(422)
  })
})

describe('the insurer remittance (oldest first, short pay, KPIs)', () => {
  let partnerId: string
  const ids: Record<string, string> = {}

  beforeAll(async () => {
    const p = await payer()
    partnerId = p.partnerId
    ids.a = (await cleared({ grossHalalas: 522_700, customerId: p.customerId, dueDate: '2026-09-01' })).id
    ids.b = (await cleared({ grossHalalas: 894_050, customerId: p.customerId, dueDate: '2026-09-15' })).id
    /* 3,115.00 is not a reachable total at 15% VAT on a whole-halala net
     * (270,869 → 3,114.99; 270,870 → 3,115.01), so that bucket is two
     * invoices of 1,002.00 + 2,113.00 due the same day. */
    ids.c = (await cleared({ grossHalalas: 100_200, customerId: p.customerId, dueDate: '2026-10-01' })).id
    ids.c2 = (await cleared({ grossHalalas: 211_300, customerId: p.customerId, dueDate: '2026-10-01' })).id
    ids.d = (await cleared({ grossHalalas: 1_248_000, customerId: p.customerId, dueDate: '2026-10-15' })).id
  })

  it('allocates 13,867.50 oldest first: 5,227.00 in full, 8,640.50 of 8,940.50', async () => {
    const paid = await call('POST', '/billing/payments', owner, { partnerId, amountHalalas: 1_386_750, method: 'Bank transfer', reference: 'REM-1' }, `pay-${ulid()}`)
    expect(paid.statusCode, paid.body).toBe(201)
    const payment = paid.json() as BillingPaymentView
    expect(payment.unallocatedHalalas).toBe(1_386_750)
    const res = await call('POST', `/billing/payments/${payment.id}/allocate`, owner, { mode: 'oldest_first' })
    expect(res.statusCode, res.body).toBe(200)
    const view = res.json() as BillingPaymentView
    expect(view.allocations.map((a) => [a.invoiceId, a.amountHalalas])).toEqual([
      [ids.a, 522_700],
      [ids.b, 864_050],
    ])
    expect(view.unallocatedHalalas).toBe(0)
    const a = (await call('GET', `/billing/invoices/${ids.a}`, owner)).json() as BillingInvoiceView
    const b = (await call('GET', `/billing/invoices/${ids.b}`, owner)).json() as BillingInvoiceView
    expect([a.status, a.balanceHalalas]).toEqual(['paid', 0])
    expect([b.status, b.balanceHalalas]).toEqual(['partial', 30_000])
    /* Nothing is left to allocate. */
    expect((await call('POST', `/billing/payments/${payment.id}/allocate`, owner, { mode: 'oldest_first' })).statusCode).toBe(422)
  })

  it('accepting the 300.00 short pay issues a 300.00 credit note through ZATCA; the invoice is untouched', async () => {
    const [before] = await platformSql((q) => q`select total_halalas, signed_xml from invoices where id = ${ids.b}`)
    const res = await call('POST', `/billing/invoices/${ids.b}/short-pay`, owner, {
      receivedHalalas: 864_050,
      reason: 'Insurer approved fewer labour hours',
      resolution: 'accept',
    })
    expect(res.statusCode, res.body).toBe(201)
    const sp = res.json() as { shortfallHalalas: number; creditNoteId: string; resolution: string }
    expect(sp).toMatchObject({ shortfallHalalas: 30_000, resolution: 'accept' })
    const [cn] = await platformSql((q) => q`select total_halalas, tax_halalas, subtotal_halalas, status, zatca_status from credit_notes where id = ${sp.creditNoteId}`)
    expect(cn).toMatchObject({ total_halalas: '30000', subtotal_halalas: '26087', tax_halalas: '3913', status: 'issued', zatca_status: 'cleared' })
    const [after] = await platformSql((q) => q`select total_halalas, signed_xml, status from invoices where id = ${ids.b}`)
    expect(after).toMatchObject({ total_halalas: before!.total_halalas, signed_xml: before!.signed_xml, status: 'paid' })
  })

  it('KPIs: invoiced 29,762.50 · received 13,867.50 · short-paid 300.00 · outstanding 15,595.00', async () => {
    const kpis = (await call('GET', `/billing/partners/${partnerId}/kpis`, owner)).json() as PartnerBillingKpis
    expect(kpis).toEqual({
      partnerId,
      invoicedHalalas: 2_976_250,
      receivedHalalas: 1_386_750,
      shortPaidHalalas: 30_000,
      outstandingHalalas: 1_559_500,
    })
  })

  it('a disputed short pay opens a dispute instead, resolved later by a credit note', async () => {
    const res = await call('POST', `/billing/invoices/${ids.c}/short-pay`, owner, {
      receivedHalalas: 0,
      reason: 'Work not done',
      resolution: 'dispute',
      reasonCode: 'not_done',
    })
    expect(res.statusCode, res.body).toBe(201)
    const sp = res.json() as { disputeId: string; shortfallHalalas: number }
    expect(sp.shortfallHalalas).toBe(100_200)
    const resolved = await call('POST', `/billing/disputes/${sp.disputeId}/resolve`, owner, {
      outcome: 'credit_note',
      note: 'Agreed one item was not done',
      creditHalalas: 11_500,
    })
    expect(resolved.statusCode, resolved.body).toBe(200)
    expect(resolved.json()).toMatchObject({ status: 'resolved', outcome: 'credit_note', reasonCode: 'not_done' })
    expect((await call('POST', `/billing/disputes/${sp.disputeId}/resolve`, owner, { outcome: 'no_change', note: 'x' })).statusCode).toBe(409)
  })
})

describe('explicit allocation, exposure and wouldExceed', () => {
  let partnerId: string
  let first: string
  let second: string

  beforeAll(async () => {
    const p = await payer({ limitHalalas: 1_000_000 })
    partnerId = p.partnerId
    first = (await cleared({ grossHalalas: 230_000, customerId: p.customerId, dueDate: '2026-01-10' })).id
    second = (await cleared({ grossHalalas: 345_000, customerId: p.customerId, dueDate: '2099-01-10' })).id
  })

  it('exposure: used, limit, overdue and the oldest overdue days', async () => {
    const res = await call('GET', `/billing/partners/${partnerId}/exposure`, owner)
    expect(res.statusCode, res.body).toBe(200)
    const view = res.json() as ExposureView
    expect(view).toMatchObject({ usedHalalas: 575_000, limitHalalas: 1_000_000, onHold: false, overdue: true })
    expect(view.oldestOverdueDays).toBeGreaterThan(0)
    const under = (await call('GET', `/billing/partners/${partnerId}/would-exceed?extraHalalas=425000`, owner)).json() as { wouldExceed: boolean }
    const over = (await call('GET', `/billing/partners/${partnerId}/would-exceed?extraHalalas=425001`, owner)).json() as { wouldExceed: boolean }
    expect([under.wouldExceed, over.wouldExceed]).toEqual([false, true])
    const held = await call('PUT', `/billing/partners/${partnerId}/hold`, owner, { onHold: true, reason: 'overdue' })
    expect((held.json() as ExposureView).onHold).toBe(true)
  })

  it('explicit: pays exactly what is listed and keeps the rest on the payment; never over-allocates', async () => {
    const paid = await call('POST', '/billing/payments', owner, { partnerId, amountHalalas: 300_000, method: 'Bank transfer' }, `pay-${ulid()}`)
    const payment = paid.json() as BillingPaymentView
    const tooMuch = await call('POST', `/billing/payments/${payment.id}/allocate`, owner, {
      mode: 'explicit',
      allocations: [{ invoiceId: first, amountHalalas: 230_001 }],
    })
    expect(tooMuch.statusCode, tooMuch.body).toBe(422)
    const pastPayment = await call('POST', `/billing/payments/${payment.id}/allocate`, owner, {
      mode: 'explicit',
      allocations: [
        { invoiceId: first, amountHalalas: 200_000 },
        { invoiceId: second, amountHalalas: 100_001 },
      ],
    })
    expect(pastPayment.statusCode, pastPayment.body).toBe(422)
    const ok = await call('POST', `/billing/payments/${payment.id}/allocate`, owner, {
      mode: 'explicit',
      allocations: [{ invoiceId: second, amountHalalas: 100_000 }],
    })
    expect(ok.statusCode, ok.body).toBe(200)
    const view = ok.json() as BillingPaymentView
    expect([view.allocatedHalalas, view.unallocatedHalalas]).toEqual([100_000, 200_000])
    const exposure = (await call('GET', `/billing/partners/${partnerId}/exposure`, owner)).json() as ExposureView
    expect(exposure.usedHalalas).toBe(475_000)
    /* The database holds the line too: no allocation past the payment. */
    await expect(
      platformSql((q) => q`insert into payment_allocations (id, org_id, payment_id, invoice_id, amount_halalas, mode)
                           values (${ulid()}, ${SEED.orgId}, ${payment.id}, ${first}, 200001, 'explicit')`),
    ).rejects.toThrow()
  })

  it('a counter payment keeps working and is one direct allocation', async () => {
    const id = await draftFor({ grossHalalas: 11_500, b2b: false })
    expect((await submit(id)).statusCode).toBe(200)
    const pay = await call('POST', `/invoices/${id}/payments`, owner, { amountHalalas: 11_500, method: 'Cash' }, `pay-${ulid()}`)
    expect(pay.statusCode, pay.body).toBe(201)
    const rows = await platformSql((q) => q`select amount_halalas, mode from payment_allocations where invoice_id = ${id}`)
    expect(rows.map((r) => [Number(r.amount_halalas), r.mode])).toEqual([[11_500, 'direct']])
  })
})

describe('issueForJob (retail)', () => {
  it('makes one B2C draft of the approved, non-rework lines once the card can be released', async () => {
    const manager = await harness.token('manager')
    const customerName = `Billing customer ${ulid()}`
    const created = await call('POST', '/jobs', owner, { customerName, vehicleLabel: 'Toyota Camry 2022', vehiclePlate: 'ABJ 1042', service: 'repair' })
    const jobId = (created.json() as { _id: string })._id
    for (const to of ['inspection', 'estimate']) expect((await call('POST', `/jobs/${jobId}/transition`, owner, { to, ...(await recordBefore(harness.app, owner, jobId, to)) })).statusCode).toBe(200)
    const estimate = await call('POST', '/estimates', owner, {
      jobCardId: jobId,
      customerName,
      vehicleLabel: 'Toyota Camry 2022',
      lines: [{ description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
    })
    const estimateId = (estimate.json() as { _id: string })._id
    const version = (
      await call('POST', `/estimates/${estimateId}/versions`, owner, {
        lines: [
          { type: 'labour', description: 'Fit pads', qty: 2, unitHalalas: 15_000 },
          { type: 'part', description: 'Wiper', qty: 1, unitHalalas: 5_000 },
        ],
      })
    ).json() as EstimateVersion
    const sent = (await call('POST', `/estimate-versions/${version.id}/send`, owner)).json() as EstimateVersion
    const decided = await call('POST', `/estimate-versions/${sent.id}/decisions`, manager, {
      decisions: [
        { lineId: sent.lines[0]!.id, decision: 'approved' },
        { lineId: sent.lines[1]!.id, decision: 'rejected', reason: 'not wanted' },
      ],
    })
    expect(decided.statusCode, decided.body).toBe(200)

    const res = await call('POST', `/billing/jobs/${jobId}/invoices`, owner)
    expect(res.statusCode, res.body).toBe(201)
    const { invoices } = res.json() as { invoices: BillingInvoiceView[] }
    expect(invoices).toHaveLength(1)
    expect(invoices[0]).toMatchObject({ kind: 'b2c', billingStatus: 'draft', totalHalalas: 34_500, customerName })
    /* Once per card. */
    expect((await call('POST', `/billing/jobs/${jobId}/invoices`, owner)).statusCode).toBe(409)
  })
})

describe('permissions and tenant isolation', () => {
  it('refuses a role without the grant', async () => {
    const tech = await harness.token('technician')
    const id = await draftFor({ grossHalalas: 11_500 })
    expect((await submit(id, {}, tech)).statusCode).toBe(403)
    expect((await call('POST', '/billing/payments', tech, { partnerId: ulid(), amountHalalas: 1, method: 'Cash' }, `pay-${ulid()}`)).statusCode).toBe(403)
    expect((await call('POST', `/billing/invoices/${id}/short-pay`, tech, { receivedHalalas: 0, reason: 'x', resolution: 'accept' })).statusCode).toBe(403)
  })

  it('another org sees none of it', async () => {
    const id = (await cleared({ grossHalalas: 115_000 })).id
    const { partnerId } = await payer()
    const other = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await call('GET', `/billing/invoices/${id}`, other)).statusCode).toBe(404)
    expect((await call('POST', `/billing/invoices/${id}/submit`, other, {})).statusCode).toBe(404)
    expect((await call('GET', `/billing/partners/${partnerId}/exposure`, other)).statusCode).toBe(404)
    expect((await call('POST', `/billing/invoices/${id}/short-pay`, other, { receivedHalalas: 0, reason: 'x', resolution: 'dispute' })).statusCode).toBe(404)
  })

  it('every new table is under row security', async () => {
    const rows = await platformSql((q) => q`select relname, relrowsecurity, relforcerowsecurity from pg_class
                                             where relname in ('payment_allocations','short_pays','invoice_disputes') order by relname`)
    expect(rows.map((r) => [r.relname, r.relrowsecurity, r.relforcerowsecurity])).toEqual([
      ['invoice_disputes', true, true],
      ['payment_allocations', true, true],
      ['short_pays', true, true],
    ])
  })
})

describe('review round: credit caps, settlements, the fix patch and exposure', () => {
  it('B1: the cap counts every issued credit of both kinds — a line credit after an amount credit cannot pass the invoice', async () => {
    const view = await cleared({ grossHalalas: 230_000 })
    const disputed = await call('POST', `/billing/invoices/${view.id}/short-pay`, owner, { receivedHalalas: 0, reason: 'Contested', resolution: 'dispute', reasonCode: 'billed_twice' })
    const disputeId = (disputed.json() as { disputeId: string }).disputeId
    const settled = await call('POST', `/billing/disputes/${disputeId}/resolve`, owner, { outcome: 'credit_note', note: 'Half agreed', creditHalalas: 115_000 })
    expect(settled.statusCode, settled.body).toBe(200)
    const lines = (await call('GET', `/invoices/${view.id}/lines`, owner)).json() as { rows: { _id: string }[] }
    /* The line itself is uncredited, so only the invoice-wide cap stops this. */
    const full = await call('POST', `/billing/invoices/${view.id}/credit-notes`, owner, { reasonCode: 'amount_changed', reason: 'all of it', lines: [{ invoiceLineId: lines.rows[0]!._id, qty: 1 }] })
    expect(full.statusCode, full.body).toBe(422)
    expect((full.json() as { error: { messages: { ar: string } } }).error.messages.ar).toMatch(/المتبقي/)
    const half = await call('POST', `/billing/invoices/${view.id}/credit-notes`, owner, { reasonCode: 'amount_changed', reason: 'the rest', lines: [{ invoiceLineId: lines.rows[0]!._id, qty: 0.5 }] })
    expect(half.statusCode, half.body).toBe(201)
  })

  it('B2: a draft credit note counts against what an amount credit may take; one dispute settles once', async () => {
    const view = await cleared({ grossHalalas: 230_000 })
    const draft = await call('POST', `/invoices/${view.id}/credit-notes`, owner, { reasonCode: 'cancellation', reason: 'Draft for the whole invoice' })
    expect(draft.statusCode, draft.body).toBe(201)
    const accept = await call('POST', `/billing/invoices/${view.id}/short-pay`, owner, { receivedHalalas: 200_000, reason: 'Short', resolution: 'accept' })
    expect(accept.statusCode, accept.body).toBe(422)

    const other = await cleared({ grossHalalas: 230_000 })
    const disputed = await call('POST', `/billing/invoices/${other.id}/short-pay`, owner, { receivedHalalas: 0, reason: 'Contested', resolution: 'dispute', reasonCode: 'not_done' })
    const disputeId = (disputed.json() as { disputeId: string }).disputeId
    const body = { outcome: 'credit_note', note: 'Settled', creditHalalas: 11_500 }
    const results = await Promise.all([
      call('POST', `/billing/disputes/${disputeId}/resolve`, owner, body),
      call('POST', `/billing/disputes/${disputeId}/resolve`, owner, body),
    ])
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409])
    const [n] = await platformSql((q) => q`select count(*)::int as n from credit_notes where invoice_id = ${other.id} and status = 'issued'`)
    expect(n!.n).toBe(1)
  })

  it('B3: fix-and-resubmit takes header and buyer fields only; lines are rebuilt, never typed', async () => {
    const id = await draftFor({ grossHalalas: 115_000 })
    mock.failNext('/invoices/clearance/single', {
      status: 400,
      body: { clearanceStatus: 'NOT_CLEARED', validationResults: { status: 'ERROR', errorMessages: [{ code: 'BR-KSA-17', message: 'seller address incomplete' }] } },
    })
    expect(((await submit(id)).json() as BillingInvoiceView).billingStatus).toBe('rejected')
    const typed = await call('POST', `/billing/invoices/${id}/fix-and-resubmit`, owner, {
      patch: { lines: [{ description: 'Cheaper', kind: 'labour', qty: 1, unitPriceHalalas: 1 }] },
      reason: 'try',
    })
    expect(typed.statusCode).toBe(400)
    expect((await call('POST', `/billing/invoices/${id}/fix-and-resubmit`, owner, { patch: { discountHalalas: 100 }, reason: 'try' })).statusCode).toBe(400)
    /* Not a job-card invoice: there is nothing to rebuild from. */
    const rebuild = await call('POST', `/billing/invoices/${id}/fix-and-resubmit`, owner, { patch: { rebuildLines: true }, reason: 'try' })
    expect(rebuild.statusCode, rebuild.body).toBe(422)
    const fixed = await call('POST', `/billing/invoices/${id}/fix-and-resubmit`, owner, { patch: { notes: 'Address fixed', dueDate: LATER }, reason: 'BR-KSA-17' })
    expect(fixed.statusCode, fixed.body).toBe(200)
    expect(fixed.json()).toMatchObject({ billingStatus: 'cleared', totalHalalas: 115_000 })
  })

  it('B4: exposure counts an issued invoice still awaiting clearance', async () => {
    const p = await payer({ limitHalalas: 1_000_000 })
    const id = await draftFor({ grossHalalas: 230_000, customerId: p.customerId })
    mock.failNext('/invoices/clearance/single', { status: 503 })
    const sent = await submit(id)
    expect(sent.statusCode, sent.body).toBe(200)
    expect((sent.json() as BillingInvoiceView).billingStatus).toBe('sending')
    const exposure = (await call('GET', `/billing/partners/${p.partnerId}/exposure`, owner)).json() as ExposureView
    expect(exposure.usedHalalas).toBe(230_000)
  })
})
