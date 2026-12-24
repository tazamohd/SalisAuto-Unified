/** `GET /invoices/default-due-date` — the due date the organization's default
 *  payment term (D-002, `finance.defaultPaymentTermId`) gives an invoice raised
 *  today.
 *
 *  The setting itself is read by `settings` and `accounting`; the people who
 *  raise invoices (`invoices:c`) mostly hold neither. This route answers them
 *  with the date alone, so what is proved here is who may ask, that an unset
 *  term is never answered with an invented date, and that the day is the
 *  organization's own. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { computeDueDate, type RoleId } from '@salis/contract'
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
