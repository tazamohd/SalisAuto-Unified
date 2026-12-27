/** S2-T6 — the VAT return reports a filing period by tax point, at the rate
 *  that was charged, and does not invent input VAT.
 *
 *  `finance-reports.test.ts` proves the headline equality (output VAT = the
 *  sum of charged VAT) and tenant isolation. This file pins the four things
 *  that used to be wrong:
 *
 *  - the period filtered `created_at`, so an invoice drafted in one month and
 *    issued in the next was reported in the month it was drafted;
 *  - the `to` bound compared a timestamp with a bare date — midnight at the
 *    *start* of the day — so nearly all of the last day fell out of the period,
 *    and the dates were UTC days rather than Saudi ones;
 *  - the echoed rate came from the env, which invoice pricing never reads;
 *  - input VAT was a hardcoded 0, and the net payable was computed from it.
 *
 *  The periods are in 2025 on purpose: the seed stamps every issued_at with
 *  the day it runs, so a 2025 window holds only what these tests put there.
 *  Tax points are moved by writing `issued_at` directly on the auth plane —
 *  the API has no way to back-date an issue, which is the point of it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const auth = (token: string) => ({ headers: { authorization: `Bearer ${token}` } })

interface TaxReturn {
  range: { from: string | null; to: string | null }
  taxPoint: string
  taxPointTimeZone: string
  rateBps: number
  rateSource: string
  invoiceCount: number
  taxableSalesHalalas: number
  grossSalesHalalas: number
  outputVatHalalas: number
  inputVatModelled: boolean
  inputVatStatus: string
  inputVatReason: string
  inputVatHalalas: number | null
  netVatPayableHalalas: number | null
}

async function taxReturn(query = ''): Promise<TaxReturn> {
  const token = await harness.token('accountant')
  const res = await harness.app.inject({ method: 'GET', url: `/api/v1/accounting/tax/return${query}`, ...auth(token) })
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as TaxReturn
}

/** A draft invoice through the API: SAR 1,000 net, SAR 150 VAT. */
async function draft(): Promise<{ _id: string; taxHalalas: number }> {
  const token = await harness.token('accountant')
  const res = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/invoices',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    payload: {
      customerName: 'VAT Return Customer',
      dueDate: '2026-12-31',
      lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
    },
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as { _id: string; taxHalalas: number }
}

async function issued(): Promise<{ _id: string; taxHalalas: number }> {
  const invoice = await draft()
  const token = await harness.token('accountant')
  const res = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/invoices/${invoice._id}/issue`,
    headers: { authorization: `Bearer ${token}` },
  })
  expect(res.statusCode, res.body).toBe(200)
  expect(invoice.taxHalalas).toBe(15_000)
  return invoice
}

/** Moves an invoice's timestamps on the auth plane. Only the columns named
 *  are touched. */
async function stamp(id: string, set: { issuedAt?: string; createdAt?: string }) {
  await withAuthPlane(harness.handle.db, async (tx) => {
    if (set.issuedAt) await tx.execute(sql`update invoices set issued_at = ${set.issuedAt}::timestamptz where id = ${id}`)
    if (set.createdAt) await tx.execute(sql`update invoices set created_at = ${set.createdAt}::timestamptz where id = ${id}`)
  })
}

/* Every instant below is pinned to 2025, never to the wall clock. The route
 * reads `from`/`to` as Asia/Riyadh days (UTC+3), so a "today" computed in UTC
 * disagrees with the route's today for the three hours from 21:00Z to 24:00Z,
 * and a test built on it would fail for part of every day whatever the code
 * did. April 2025 is used by this test alone. */
describe('GET /accounting/tax/return · the period is the tax point', () => {
  it('reports an invoice in the month it was issued, not the month it was created', async () => {
    const empty = await taxReturn('?from=2025-03-01&to=2025-03-31')
    expect(empty.invoiceCount).toBe(0)
    const aprilBefore = await taxReturn('?from=2025-04-01&to=2025-04-30')
    expect(aprilBefore.invoiceCount).toBe(0)

    /* Issued in March 2025, created in April 2025. */
    const march = await issued()
    await stamp(march._id, { issuedAt: '2025-03-15T09:00:00Z', createdAt: '2025-04-10T09:00:00Z' })

    const inMarch = await taxReturn('?from=2025-03-01&to=2025-03-31')
    expect(inMarch.taxPoint).toBe('issuedAt')
    expect(inMarch.invoiceCount).toBe(1)
    expect(inMarch.outputVatHalalas).toBe(march.taxHalalas)

    /* Its creation date (April) does not put it in April's period. */
    const april = await taxReturn('?from=2025-04-01&to=2025-04-30')
    expect(april.invoiceCount).toBe(0)
    expect(april.outputVatHalalas).toBe(0)

    /* The mirror image: created in March 2025, issued in April 2025. March
     * excludes it; April gains exactly its VAT. */
    const late = await issued()
    await stamp(late._id, { issuedAt: '2025-04-20T09:00:00Z', createdAt: '2025-03-10T09:00:00Z' })
    const marchAgain = await taxReturn('?from=2025-03-01&to=2025-03-31')
    expect(marchAgain.invoiceCount).toBe(1)
    expect(marchAgain.outputVatHalalas).toBe(march.taxHalalas)

    const aprilAgain = await taxReturn('?from=2025-04-01&to=2025-04-30')
    expect(aprilAgain.invoiceCount).toBe(1)
    expect(aprilAgain.outputVatHalalas).toBe(late.taxHalalas)
  })

  it('includes the whole of the `to` day', async () => {
    const invoice = await issued()
    /* 20:00 UTC on 31 May is 23:00 Riyadh, still 31 May. */
    await stamp(invoice._id, { issuedAt: '2025-05-31T20:00:00Z' })

    const may = await taxReturn('?from=2025-05-01&to=2025-05-31')
    expect(may.invoiceCount).toBe(1)
    expect(may.outputVatHalalas).toBe(invoice.taxHalalas)

    /* And a single-day window on that date alone holds it too. */
    const lastDay = await taxReturn('?from=2025-05-31&to=2025-05-31')
    expect(lastDay.invoiceCount).toBe(1)
  })

  it('reads period dates as Riyadh days, not UTC days', async () => {
    const invoice = await issued()
    /* 22:30 UTC on 30 June is 01:30 Riyadh on 1 July: a July supply. */
    await stamp(invoice._id, { issuedAt: '2025-06-30T22:30:00Z' })

    const june = await taxReturn('?from=2025-06-01&to=2025-06-30')
    expect(june.taxPointTimeZone).toBe('Asia/Riyadh')
    expect(june.invoiceCount).toBe(0)

    const july = await taxReturn('?from=2025-07-01&to=2025-07-31')
    expect(july.invoiceCount).toBe(1)
    expect(july.outputVatHalalas).toBe(invoice.taxHalalas)
  })

  it('leaves a draft out even when it carries a back-dated tax point', async () => {
    const invoice = await draft()
    await stamp(invoice._id, { issuedAt: '2025-08-10T09:00:00Z' })
    const august = await taxReturn('?from=2025-08-01&to=2025-08-31')
    expect(august.invoiceCount).toBe(0)
    expect(august.outputVatHalalas).toBe(0)
  })

  it('refuses a date that has the right shape but is not on the calendar', async () => {
    const token = await harness.token('accountant')
    for (const query of ['?from=2026-02-30', '?to=2025-13-01', '?from=2025-04-31']) {
      const res = await harness.app.inject({
        method: 'GET',
        url: `/api/v1/accounting/tax/return${query}`,
        ...auth(token),
      })
      expect(res.statusCode, `${query}: ${res.body}`).toBe(400)
      expect(res.json().error.code).toBe('bad_request')
    }
    /* A leap day is a real date. */
    const leap = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/accounting/tax/return?from=2024-02-29&to=2024-02-29',
      ...auth(token),
    })
    expect(leap.statusCode, leap.body).toBe(200)
  })
})

describe('GET /accounting/tax/return · rate and input VAT', () => {
  it('echoes the contract rate the VAT was charged at, whatever the env says', async () => {
    const before = await taxReturn()
    expect(before.rateBps).toBe(1500)
    expect(before.rateSource).toBe('contract-standard-rate')

    /* The same object app.ts handed the route as `deps.env`. Changing it is
     * what an operator editing VAT_RATE_BPS would do; the return must not
     * relabel VAT already charged at 15% as charged at 5%. */
    const env = harness.env as { VAT_RATE_BPS: number }
    const original = env.VAT_RATE_BPS
    env.VAT_RATE_BPS = 500
    try {
      const after = await taxReturn()
      expect(after.rateBps).toBe(1500)
      expect(after.outputVatHalalas).toBe(before.outputVatHalalas)
      expect(after.invoiceCount).toBe(before.invoiceCount)
    } finally {
      env.VAT_RATE_BPS = original
    }
  })

  /* BLK-013 pack S: input VAT is recorded now, on posted supplier bills. With
   * none in the period it is a recorded zero — not null — and the net payable
   * is computable. The caveat still names what contributes nothing. */
  it('reports input VAT as recorded from supplier bills, with a net payable', async () => {
    const ret = await taxReturn('?from=2024-01-01&to=2024-01-31')
    expect(ret.inputVatModelled).toBe(true)
    expect(ret.inputVatStatus).toBe('recorded')
    expect(ret.inputVatReason).toMatch(/supplier bills/)
    expect(ret.inputVatHalalas).toBe(0)
    expect(ret.netVatPayableHalalas).toBe(ret.outputVatHalalas)
  })
})

/* ── BLK-013 pack S: accounts payable & refunds ──
 *
 * Input VAT from supplier bills, by the bill's own tax point (bill_date).
 * May 2024 is used by this block alone. Only bills on the books count —
 * posted, partially paid, paid — so a draft and a void bill dated in the
 * period contribute nothing, nor does a bill dated outside it, nor a
 * neighbouring organization's bill. */
describe('input VAT from posted supplier bills', () => {
  const VAT_NO = '300000000000003'
  let n = 0

  async function inject(method: 'GET' | 'POST', url: string, token: string, payload?: unknown) {
    return harness.app.inject({
      method,
      url: `/api/v1${url}`,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      payload: (payload ?? {}) as Record<string, unknown>,
    })
  }

  async function supplier(token: string): Promise<string> {
    const res = await inject('POST', '/procurement/suppliers', token, { name: `VAT Supplier ${++n}` })
    expect(res.statusCode, res.body).toBe(201)
    return (res.json() as { _id: string })._id
  }

  async function bill(token: string, supplierId: string, billDate: string, vatHalalas: number): Promise<string> {
    const res = await inject('POST', '/accounting/supplier-bills', token, {
      supplierId,
      supplierBillNumber: `VAT-${++n}`,
      billDate,
      dueDate: billDate,
      netHalalas: vatHalalas * 10,
      vatHalalas,
      supplierVatNumber: VAT_NO,
    })
    expect(res.statusCode, res.body).toBe(201)
    return (res.json() as { _id: string })._id
  }

  async function postBill(token: string, id: string) {
    const res = await inject('POST', `/accounting/supplier-bills/${id}/post`, token)
    expect(res.statusCode, res.body).toBe(200)
  }

  it('sums the VAT of posted bills dated in the period, and nothing else', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const supplierId = await supplier(owner)

    const counted = await bill(accountant, supplierId, '2024-05-10', 3_000)
    await postBill(owner, counted)
    /* A partially paid bill is still on the books. */
    const partPaid = await bill(accountant, supplierId, '2024-05-31', 500)
    await postBill(owner, partPaid)
    const paid = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/accounting/supplier-bills/${partPaid}/payments`,
      headers: {
        authorization: `Bearer ${accountant}`,
        'content-type': 'application/json',
        'idempotency-key': `vat-part-${crypto.randomUUID()}`,
      },
      payload: { method: 'Cash', amountHalalas: 100 },
    })
    expect(paid.statusCode, paid.body).toBe(201)
    expect(paid.json()).toMatchObject({ bill: { status: 'partially_paid' } })
    /* A draft and a void bill in the period. */
    await bill(accountant, supplierId, '2024-05-12', 1_000)
    const voided = await bill(accountant, supplierId, '2024-05-13', 2_000)
    await postBill(owner, voided)
    const v = await inject('POST', `/accounting/supplier-bills/${voided}/void`, owner, { reason: 'Issued in error' })
    expect(v.statusCode, v.body).toBe(200)
    /* A posted bill outside the period. */
    const june = await bill(accountant, supplierId, '2024-06-01', 4_000)
    await postBill(owner, june)
    /* A neighbour's posted bill in the period. Written on the platform plane:
     * the neighbour has no seeded chart of accounts, so it cannot post through
     * the API, and the ledger is not what this asserts — the return's RLS is. */
    const neighbourOwner = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`
        insert into suppliers (id, org_id, branch_id, code, name)
        values ('01JBBBBBBBBBBBBBBBBBBSUP01', ${SEED.otherOrgId}, ${SEED.otherBranchId}, 'SUP-N-0001', 'Neighbour Supplier')`)
      await tx.execute(sql`
        insert into supplier_bills (id, org_id, branch_id, code, supplier_id, supplier_name, supplier_vat_number,
                                    supplier_bill_number, bill_date, due_date, status, net_halalas, vat_halalas,
                                    gross_halalas, posted_at)
        values ('01JBBBBBBBBBBBBBBBBBBBIL01', ${SEED.otherOrgId}, ${SEED.otherBranchId}, 'BILL-2024-0001',
                '01JBBBBBBBBBBBBBBBBBBSUP01', 'Neighbour Supplier', ${VAT_NO}, 'N-1', '2024-05-15', '2024-05-15',
                'posted', 90000, 9000, 99000, now())`)
    })

    const may = (await taxReturn('?from=2024-05-01&to=2024-05-31')) as TaxReturn & {
      supplierBillCount: number
      inputTaxablePurchasesHalalas: number
      inputVatSource: string
    }
    expect(may.inputVatSource).toBe('supplier-bills-by-bill-date')
    expect(may.supplierBillCount).toBe(2)
    expect(may.inputVatHalalas).toBe(3_500)
    expect(may.inputTaxablePurchasesHalalas).toBe(35_000)
    expect(may.netVatPayableHalalas).toBe(may.outputVatHalalas - 3_500)

    const juneReturn = await taxReturn('?from=2024-06-01&to=2024-06-30')
    expect(juneReturn.inputVatHalalas).toBe(4_000)

    /* The neighbour's own return sees only its own bill. */
    const res = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/accounting/tax/return?from=2024-05-01&to=2024-05-31',
      ...auth(neighbourOwner),
    })
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as TaxReturn).inputVatHalalas).toBe(9_000)
  })

  /* RAC9: net 40.00, VAT 6.00, recorded by the accountant, posted by the
   * owner, who holds accounting:a and neither c nor e. */
  it('rises by exactly the bill’s VAT, with account 1400, when the owner posts the accountant’s bill', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const supplierId = await supplier(owner)
    const day = new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10)
    const period = `?from=${day}&to=${day}`
    const inputVatAccount = async () => {
      const res = await harness.app.inject({ method: 'GET', url: '/api/v1/accounting/coa?pageSize=200', ...auth(owner) })
      expect(res.statusCode, res.body).toBe(200)
      const row = (res.json() as { rows: { code: string; balanceHalalas: number }[] }).rows.find((a) => a.code === '1400')
      return row?.balanceHalalas ?? 0
    }

    const id = await bill(accountant, supplierId, day, 600)
    const before = { vat: (await taxReturn(period)).inputVatHalalas ?? 0, account: await inputVatAccount() }

    /* Whoever recorded the bill may not post it, and a refusal moves nothing. */
    const own = await inject('POST', `/accounting/supplier-bills/${id}/post`, accountant)
    expect(own.statusCode, own.body).toBe(403)
    expect((await taxReturn(period)).inputVatHalalas).toBe(before.vat)

    await postBill(owner, id)
    expect((await taxReturn(period)).inputVatHalalas).toBe(before.vat + 600)
    expect(await inputVatAccount()).toBe(before.account + 600)
  })
})
/* ── end pack S ── */

/* October and November 2025 are used by this block alone. */
describe('debit notes and their reversals', () => {
  interface Wire {
    _id: string
    id: string
    taxHalalas: number
    subtotalHalalas: number
  }
  async function post(url: string, payload: unknown): Promise<Wire> {
    const token = await harness.token('owner')
    const res = await harness.app.inject({
      method: 'POST',
      url: `/api/v1${url}`,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      payload: payload as Record<string, unknown>,
    })
    expect(res.statusCode, res.body).toBeLessThan(300)
    return res.json() as Wire
  }
  async function stampNote(table: 'debit_notes' | 'credit_notes', id: string, issuedAt: string) {
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`update ${sql.raw(table)} set issued_at = ${issuedAt}::timestamptz where id = ${id}`)
    })
  }

  it('a debit note adds output VAT in its own period, and its reversal takes it off in the reversal’s', async () => {
    const invoice = await issued()
    await stamp(invoice._id, { issuedAt: '2025-09-20T09:00:00Z' })

    const draftDn = await post(`/invoices/${invoice._id}/debit-notes`, {
      reasonCode: 'additional_supply',
      reason: 'Extra labour on the same job',
      lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
    })
    const dn = await post(`/debit-notes/${draftDn.id}/issue`, {})
    expect(dn.taxHalalas).toBe(3_000)
    await stampNote('debit_notes', dn._id, '2025-10-10T09:00:00Z')

    const october = (await taxReturn('?from=2025-10-01&to=2025-10-31')) as TaxReturn & { debitNoteCount: number; debitNoteVatHalalas: number }
    expect(october.invoiceCount).toBe(0)
    expect(october).toMatchObject({ debitNoteCount: 1, debitNoteVatHalalas: 3_000, outputVatHalalas: 3_000, taxableSalesHalalas: 20_000 })

    const draftCn = await post(`/debit-notes/${dn.id}/credit-notes`, { reasonCode: 'cancellation', reason: 'Labour was not done' })
    const cn = await post(`/credit-notes/${draftCn.id}/issue`, {})
    await stampNote('credit_notes', cn._id, '2025-11-05T09:00:00Z')

    const november = await taxReturn('?from=2025-11-01&to=2025-11-30')
    expect(november.outputVatHalalas).toBe(-3_000)
    expect(november.taxableSalesHalalas).toBe(-20_000)

    /* Over both months the debit note and its full reversal net to nothing. */
    const both = await taxReturn('?from=2025-10-01&to=2025-11-30')
    expect(both.outputVatHalalas).toBe(0)
    expect(both.taxableSalesHalalas).toBe(0)
  })
})
