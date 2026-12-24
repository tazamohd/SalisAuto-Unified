/** `GET /invoices/default-due-date` — the due date a new invoice starts from
 *  (audit 1.5.2, decision D-002 `finance.defaultPaymentTermId`).
 *
 *  - every role holding `invoices:c` reads it, including the two that can open
 *    neither the setting nor the payment terms (advisor, frontdesk), and a role
 *    without `invoices:c` cannot;
 *  - the organization's default term sets the date, and the customer's own term
 *    wins over it, as it does when the invoice is posted;
 *  - with no default, or one whose term was deleted, the answer is "none": the
 *    server suggests no date of its own;
 *  - "today" is the organization's day, not UTC's and not Riyadh's;
 *  - another organization's term or customer is never used.
 *
 *  Every date is counted from today, so nothing here expires.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { PERMS, computeDueDate, type PaymentTermLike, type RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { withTenant, type Principal } from '../src/db/tenant'
import { defaultDueDate } from '../src/modules/invoices/invoices.service'
import { SEED, startHarness, type Harness } from './harness'

const TERMS_KEY = 'finance.defaultPaymentTermId'
const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

let harness: Harness

function call(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, bearer: string, body?: object) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { payload: body } : {}),
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

const inDays = (days: number, endOfMonth = false): PaymentTermLike => ({
  lines: [{ valueType: 'balance', days, endOfMonth }],
})
const dayIn = (timeZone: string, at = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(at)

async function newTerm(days: number, overrides: Partial<typeof OTHER> = {}, endOfMonth = false): Promise<string> {
  const res = await call('POST', '/accounting/payment-terms', await harness.token('accountant', overrides), {
    name: `Term ${ulid()}`,
    lines: inDays(days, endOfMonth).lines,
  })
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

async function newCustomer(paymentTermId?: string, overrides: Partial<typeof OTHER> = {}): Promise<string> {
  const owner = await harness.token('owner', overrides)
  const created = await call('POST', '/customers', owner, {
    name: `Customer ${ulid()}`,
    phone: `+966 5${Math.floor(Math.random() * 1e8).toString().padStart(8, '0')}`,
  })
  expect(created.statusCode, created.body).toBe(201)
  const row = created.json() as { _id: string; partnerId: string }
  if (paymentTermId) {
    const patched = await call('PATCH', `/partners/${row.partnerId}`, owner, { paymentTermId })
    expect(patched.statusCode, patched.body).toBe(200)
  }
  return row._id
}

async function setDefault(termId: string, overrides: Partial<typeof OTHER> = {}) {
  const res = await call('PUT', `/org-decisions/${TERMS_KEY}`, await harness.token('accountant', overrides), { value: termId })
  expect(res.statusCode, res.body).toBe(200)
}

interface Suggestion {
  source: string
  today: string
  dueDate: string | null
}
async function suggested(role: RoleId, query = '', overrides: Partial<typeof OTHER> = {}): Promise<Suggestion> {
  const res = await call('GET', `/invoices/default-due-date${query}`, await harness.token(role, overrides))
  expect(res.statusCode, `${role}: ${res.body}`).toBe(200)
  return res.json() as Suggestion
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

beforeEach(async () => {
  await rows(sql`delete from org_decisions where key = ${TERMS_KEY}`)
})

describe('who may read the default due date', () => {
  it('serves every role that may create an invoice, and only those', async () => {
    const termId = await newTerm(45)
    await setDefault(termId)
    const mayCreate = (Object.keys(PERMS.invoices) as RoleId[]).filter((role) => PERMS.invoices[role].includes('c'))
    expect(mayCreate).toEqual(expect.arrayContaining(['owner', 'manager', 'advisor', 'accountant', 'frontdesk']))
    for (const role of mayCreate) {
      const body = await suggested(role)
      expect(body, role).toMatchObject({ source: 'organization', dueDate: computeDueDate(body.today, inDays(45)) })
    }
    for (const role of ['technician', 'callcenter', 'customer'] as const) {
      const res = await call('GET', '/invoices/default-due-date', await harness.token(role))
      expect(res.statusCode, role).toBe(403)
    }
  })

  it('reaches advisor and frontdesk, who can open neither the setting nor the terms', async () => {
    await setDefault(await newTerm(20))
    for (const role of ['advisor', 'frontdesk'] as const) {
      const bearer = await harness.token(role)
      expect((await call('GET', '/org-decisions', bearer)).statusCode, role).toBe(403)
      expect((await call('GET', '/accounting/payment-terms', bearer)).statusCode, role).toBe(403)
      const body = await suggested(role)
      expect(body.dueDate, role).toBe(computeDueDate(body.today, inDays(20)))
      /* The date and nothing else: no term, no name, no setting. */
      expect(Object.keys(body).sort()).toEqual(['dueDate', 'source', 'today'])
    }
  })
})

describe('which term sets the date', () => {
  it('suggests no date when the organization has set no default', async () => {
    expect(await suggested('advisor')).toEqual({ source: 'none', today: dayIn('Asia/Riyadh'), dueDate: null })
  })

  it('follows an end-of-month term through the same calculation', async () => {
    await setDefault(await newTerm(0, {}, true))
    const body = await suggested('owner')
    expect(body.dueDate).toBe(computeDueDate(body.today, inDays(0, true)))
  })

  it("uses the customer's own term over the organization's, as posting does", async () => {
    await setDefault(await newTerm(45))
    const own = await newCustomer(await newTerm(7))
    const plain = await newCustomer()

    const body = await suggested('frontdesk', `?customerId=${own}`)
    expect(body).toMatchObject({ source: 'customer', dueDate: computeDueDate(body.today, inDays(7)) })
    expect(await suggested('frontdesk', `?customerId=${plain}`)).toMatchObject({
      source: 'organization',
      dueDate: computeDueDate(body.today, inDays(45)),
    })

    /* The same customer's invoice, raised on the suggested date and issued:
     * the ledger's due date comes from the same term. */
    const owner = await harness.token('owner')
    const created = await call('POST', '/invoices', owner, {
      customerId: own,
      customerName: 'Own term',
      dueDate: body.dueDate,
      lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as { _id: string })._id
    const issued = await call('POST', `/invoices/${id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const [entry] = await rows<{ posted: string; due: string }>(sql`
      select invoice_date::text as posted, invoice_date_due::text as due from journal_entries
       where source = 'invoice' and source_id = ${id} and deleted_at is null`)
    expect(entry!.due).toBe(computeDueDate(entry!.posted, inDays(7)))
  })

  it('keeps a retired default in force, as the settings screen shows it, and drops a deleted one', async () => {
    const termId = await newTerm(12)
    await setDefault(termId)
    const accountant = await harness.token('accountant')
    const retired = await call('PATCH', `/accounting/payment-terms/${termId}`, accountant, { active: false })
    expect(retired.statusCode, retired.body).toBe(200)
    const body = await suggested('advisor')
    expect(body).toMatchObject({ source: 'organization', dueDate: computeDueDate(body.today, inDays(12)) })

    const deleted = await call('DELETE', `/accounting/payment-terms/${termId}`, accountant)
    expect(deleted.statusCode, deleted.body).toBeLessThan(300)
    expect(await suggested('advisor')).toMatchObject({ source: 'none', dueDate: null })
  })

  it('refuses a customer id that is not one', async () => {
    const res = await call('GET', '/invoices/default-due-date?customerId=nope', await harness.token('advisor'))
    expect(res.statusCode).toBe(400)
  })
})

describe("the organization's own day", () => {
  /* One instant, two calendar days: 22:00 UTC is already the next day in
   * Riyadh and still the same day in London, summer or winter. */
  const utcDay = new Date().toISOString().slice(0, 10)
  const instant = new Date(`${utcDay}T22:00:00Z`)
  const nextDay = computeDueDate(utcDay, inDays(1))

  const at = async () => {
    const principal: Principal = {
      userId: ulid(),
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      role: 'advisor',
      scope: 'branch',
    }
    return withTenant(harness.handle.db, principal, (tx) => defaultDueDate(tx, SEED.orgId, null, instant))
  }

  it("counts from Riyadh's day when no zone is set and from the organization's when one is", async () => {
    await setDefault(await newTerm(10))
    expect(await at()).toEqual({ source: 'organization', today: nextDay, dueDate: computeDueDate(nextDay, inDays(10)) })

    const owner = await harness.token('owner')
    const saved = await call('PATCH', '/org-settings/org', owner, { timezone: 'Europe/London' })
    expect(saved.statusCode, saved.body).toBeLessThan(300)
    expect(await at()).toEqual({ source: 'organization', today: utcDay, dueDate: computeDueDate(utcDay, inDays(10)) })
    expect((await suggested('advisor')).today).toBe(dayIn('Europe/London'))
  })
})

describe('tenant isolation', () => {
  it("never answers with another organization's default", async () => {
    await setDefault(await newTerm(60, OTHER), OTHER)
    expect(await suggested('advisor')).toMatchObject({ source: 'none', dueDate: null })
    const theirs = await suggested('advisor', '', OTHER)
    expect(theirs).toMatchObject({ source: 'organization', dueDate: computeDueDate(theirs.today, inDays(60)) })
  })

  it("ignores another organization's term id stored in this organization's setting", async () => {
    const foreign = await newTerm(60, OTHER)
    await rows(sql`
      insert into org_decisions (id, org_id, key, value)
      values (${ulid()}, ${SEED.orgId}, ${TERMS_KEY}, ${JSON.stringify(foreign)}::jsonb)`)
    expect(await suggested('advisor')).toMatchObject({ source: 'none', dueDate: null })
  })

  it("does not read another organization's customer, and says nothing that confirms it exists", async () => {
    await setDefault(await newTerm(45))
    const foreign = await newCustomer(await newTerm(3, OTHER), OTHER)
    const forForeign = await suggested('advisor', `?customerId=${foreign}`)
    expect(forForeign).toEqual(await suggested('advisor', `?customerId=${ulid()}`))
    expect(forForeign.source).toBe('organization')
  })
})
