/** `GET /invoices/default-due-date` — the due date the organization's default
 *  payment term (D-002, `finance.defaultPaymentTermId`) gives an invoice raised
 *  today.
 *
 *  The setting itself is read by `settings` and `accounting`; the people who
 *  raise invoices (`invoices:c`) mostly hold neither. This route answers them
 *  with the date alone, so what is proved here is who may ask, that an unset
 *  term is never answered with an invented date, and that the day is the
 *  organization's own. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { computeDueDate, type RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { defaultDueDate } from '../src/modules/invoices/invoice-due-default.service'
import { startHarness, SEED, type Harness } from './harness'

const TERMS_KEY = 'finance.defaultPaymentTermId'
const NET_7 = [{ valueType: 'balance', days: 7, endOfMonth: false }] as const

let h: Harness
let termId = ''

async function call(method: 'GET' | 'PUT' | 'POST' | 'DELETE', url: string, role: RoleId, payload?: object) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${await h.token(role)}` },
    ...(payload ? { payload } : {}),
  })
}

const read = (role: RoleId) => call('GET', '/invoices/default-due-date', role)

/** The rule itself, at a chosen instant, inside the seeded organization. */
async function dueAt(instant: string) {
  return h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return defaultDueDate(tx, SEED.orgId, new Date(instant))
  })
}

beforeAll(async () => {
  h = await startHarness()
  const res = await call('POST', '/accounting/payment-terms', 'accountant', { name: 'Net 7 (default)', lines: NET_7 })
  expect(res.statusCode, res.body).toBe(201)
  termId = (res.json() as { _id: string })._id
})

afterAll(async () => {
  await h?.close()
})

describe('the default due date of a new invoice', () => {
  beforeEach(async () => {
    const res = await call('PUT', `/org-decisions/${TERMS_KEY}`, 'owner', { value: termId })
    expect(res.statusCode, res.body).toBe(200)
  })

  it.each(['frontdesk', 'advisor', 'accountant'] as const)('gives %s the date the chosen term sets', async (role) => {
    const res = await read(role)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { invoiceDate: string; dueDate: string }
    expect(body.dueDate).toBe(computeDueDate(body.invoiceDate, { lines: [...NET_7] }))
    // The date alone: not the setting, the term's id or its name.
    expect(Object.keys(body).sort()).toEqual(['dueDate', 'invoiceDate'])
  })

  it.each(['technician', 'callcenter', 'customer'] as const)('refuses %s, who raises no invoices', async (role) => {
    expect((await read(role)).statusCode).toBe(403)
  })

  it('counts from the organization’s own day, not the UTC one', async () => {
    // 21:30 UTC is already the next day in Riyadh.
    expect(await dueAt('2026-12-24T21:30:00Z')).toEqual({ invoiceDate: '2026-12-25', dueDate: '2027-01-01' })
    expect(await dueAt('2026-12-24T20:30:00Z')).toEqual({ invoiceDate: '2026-12-24', dueDate: '2026-12-31' })
  })

  it('answers no due date when no term is set', async () => {
    expect((await call('DELETE', `/org-decisions/${TERMS_KEY}`, 'owner')).statusCode).toBe(200)
    const res = await read('frontdesk')
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ dueDate: null })
  })
})

/** A customer's own term comes before the organization's default, and the ledger
 *  takes the date the invoice carries. */
describe('the due date for a customer', () => {
  const NET_45 = [{ valueType: 'balance', days: 45, endOfMonth: false }] as const
  const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }
  let ownTerm = ''
  let withTerm = ''
  let withoutTerm = ''

  const send = async (
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    url: string,
    role: RoleId,
    payload?: object,
    overrides: Partial<typeof OTHER> = {},
  ) =>
    h.app.inject({
      method,
      url: `/api/v1${url}`,
      headers: { authorization: `Bearer ${await h.token(role, overrides)}`, 'idempotency-key': ulid() },
      ...(payload ? { payload } : {}),
    })
  const readFor = (customerId: string, role: RoleId = 'frontdesk') =>
    send('GET', `/invoices/default-due-date?customerId=${customerId}`, role)

  async function newCustomer(phone: string, paymentTermId?: string, overrides: Partial<typeof OTHER> = {}) {
    const created = await send('POST', '/customers', 'owner', { name: `Due Date ${phone}`, phone }, overrides)
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as { _id: string; partnerId: string }
    if (paymentTermId) {
      const patched = await send('PATCH', `/partners/${row.partnerId}`, 'owner', { paymentTermId }, overrides)
      expect(patched.statusCode, patched.body).toBe(200)
    }
    return row._id
  }

  const setDefault = async () => {
    const res = await call('PUT', `/org-decisions/${TERMS_KEY}`, 'owner', { value: termId })
    expect(res.statusCode, res.body).toBe(200)
  }

  beforeAll(async () => {
    const res = await call('POST', '/accounting/payment-terms', 'accountant', { name: 'Net 45 (customer)', lines: NET_45 })
    expect(res.statusCode, res.body).toBe(201)
    ownTerm = (res.json() as { _id: string })._id
    withTerm = await newCustomer('+966 50 911 0001', ownTerm)
    withoutTerm = await newCustomer('+966 50 911 0002')
  })

  beforeEach(setDefault)
  afterEach(() => {
    vi.useRealTimers()
  })

  it.each(['frontdesk', 'advisor', 'accountant'] as const)('gives %s the date the customer’s own term sets', async (role) => {
    const res = await readFor(withTerm, role)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { invoiceDate: string; dueDate: string }
    expect(body.dueDate).toBe(computeDueDate(body.invoiceDate, { lines: [...NET_45] }))
    // Still the dates alone: no term, no customer.
    expect(Object.keys(body).sort()).toEqual(['dueDate', 'invoiceDate'])
  })

  it('refuses a role that raises no invoices before looking for the customer', async () => {
    expect((await readFor(withTerm, 'technician')).statusCode).toBe(403)
    expect((await readFor(ulid(), 'technician')).statusCode).toBe(403)
  })

  it('gives a customer without a term the organization’s default', async () => {
    const res = await readFor(withoutTerm)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual((await read('frontdesk')).json())
    expect((res.json() as { dueDate: string | null }).dueDate).not.toBeNull()
  })

  it('needs no default for a customer with a term, and invents none for one without', async () => {
    expect((await call('DELETE', `/org-decisions/${TERMS_KEY}`, 'owner')).statusCode).toBe(200)
    const own = (await readFor(withTerm)).json() as { invoiceDate: string; dueDate: string }
    expect(own.dueDate).toBe(computeDueDate(own.invoiceDate, { lines: [...NET_45] }))
    expect((await readFor(withoutTerm)).json()).toMatchObject({ dueDate: null })
  })

  it('answers 404 alike for an unknown, a deleted and another organization’s customer', async () => {
    const deleted = await newCustomer('+966 50 911 0003', ownTerm)
    expect((await send('DELETE', `/customers/${deleted}`, 'owner')).statusCode).toBeLessThan(300)
    const foreign = await newCustomer('+966 50 911 0004', undefined, OTHER)
    const unknown = await readFor(ulid())
    expect(unknown.statusCode, unknown.body).toBe(404)
    for (const id of [deleted, foreign]) {
      const res = await readFor(id)
      expect(res.statusCode, res.body).toBe(404)
      expect((res.json() as { message: string }).message).toBe((unknown.json() as { message: string }).message)
    }
    // It is there for its own organization, so the 404 above is isolation.
    const theirs = await send('GET', `/invoices/default-due-date?customerId=${foreign}`, 'frontdesk', undefined, OTHER)
    expect(theirs.statusCode, theirs.body).toBe(200)
  })

  it.each(['', 'not-an-id'])('refuses the customer id "%s" as a bad request', async (id) => {
    expect((await readFor(id)).statusCode).toBe(400)
  })

  it('counts the customer’s term from the organization’s own day', async () => {
    const at = (instant: string) =>
      h.handle.db.transaction(async (tx) => {
        await tx.execute(
          sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
        )
        return defaultDueDate(tx, SEED.orgId, new Date(instant), withTerm)
      })
    expect(await at('2026-12-24T20:59:59Z')).toEqual({ invoiceDate: '2026-12-24', dueDate: '2027-02-07' })
    expect(await at('2026-12-24T21:00:00Z')).toEqual({ invoiceDate: '2026-12-25', dueDate: '2027-02-08' })
  })

  it('names the billed customer on the estimate, whose term is not the job card’s', async () => {
    const jobCardId = ulid()
    await withAuthPlane(h.handle.db, async (tx) => {
      await tx.execute(sql`
        insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, stage)
        values (${jobCardId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'DUE00001', ${withoutTerm}, 'Card Customer', 'Nissan Patrol', 'general', 'in_progress', 'delivery')`)
    })
    const created = await send('POST', '/estimates', 'advisor', {
      jobCardId,
      customerId: withTerm,
      customerName: 'Billed Customer',
      vehicleLabel: 'Nissan Patrol 2022',
      lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as { _id: string })._id
    expect((await send('PATCH', `/estimates/${id}`, 'advisor', { status: 'sent' })).statusCode).toBe(200)
    const approved = await send('POST', `/estimates/${id}/approve`, 'owner', {})
    expect(approved.statusCode, approved.body).toBe(200)

    // What the delivery desk reads, and the date it then asks for.
    const listed = await send('GET', `/estimates?filter[jobCardId]=${jobCardId}`, 'frontdesk')
    expect(listed.statusCode, listed.body).toBe(200)
    const { rows } = listed.json() as { rows: { _id: string; customerId: string }[] }
    expect(rows.map((row) => [row._id, row.customerId])).toEqual([[id, withTerm]])
    const { invoiceDate, dueDate } = (await readFor(rows[0]!.customerId)).json() as { invoiceDate: string; dueDate: string }
    expect(dueDate).toBe(computeDueDate(invoiceDate, { lines: [...NET_45] }))

    const invoiced = await send('POST', `/estimates/${id}/invoice`, 'owner', { dueDate })
    expect(invoiced.statusCode, invoiced.body).toBe(201)
    const [invoice] = await withAuthPlane(
      h.handle.db,
      async (tx) =>
        (await tx.execute(
          sql`select customer_id as customer, due_date::text as due from invoices where estimate_id = ${id}`,
        )) as unknown as Record<string, string>[],
    )
    expect(invoice).toEqual({ customer: withTerm, due: dueDate })
  })

  it.each([
    ['their own term', () => withTerm],
    ['the default', () => withoutTerm],
  ])('puts the same date on the invoice and in the ledger for a customer on %s', async (_name, customerOf) => {
    /* Midday in Riyadh: the ledger dates an entry by the UTC day, which is the
     * organization's day except between 21:00 and midnight UTC. */
    const noon = new Date()
    noon.setUTCHours(9, 0, 0, 0)
    vi.useFakeTimers({ toFake: ['Date'], now: noon })
    const { dueDate } = (await readFor(customerOf())).json() as { dueDate: string }
    const created = await send('POST', '/invoices', 'owner', {
      customerId: customerOf(),
      customerName: 'Due Date Customer',
      dueDate,
      lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as { _id: string })._id
    const issued = await send('POST', `/invoices/${id}/issue`, 'owner', {})
    expect(issued.statusCode, issued.body).toBe(200)

    const booked = await withAuthPlane(
      h.handle.db,
      async (tx) =>
        (await tx.execute(sql`
          select i.due_date::text as invoice, e.invoice_date_due::text as entry, l.date_maturity::text as receivable
            from invoices i
            join journal_entries e on e.source = 'invoice' and e.source_id = i.id and e.deleted_at is null
            join journal_lines l on l.journal_entry_id = e.id and l.debit_halalas = i.total_halalas
           where i.id = ${id}`)) as unknown as Record<string, string>[],
    )
    expect(booked).toEqual([{ invoice: dueDate, entry: dueDate, receivable: dueDate }])
  })
})
