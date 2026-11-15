/** Finance F1-02 — sign-up e2e (§8): a brand-new tenant can do real accounting
 *  at once.
 *
 *  `POST /auth/register` → the new owner reads the seeded chart and groups →
 *  customer → vehicle → job card → invoice → issue → payment → the ledger holds
 *  balanced, posted entries on template accounts only → seeding that
 *  organization again creates nothing.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { seedFinanceSetup } from '../src/accounting/templates/seed-finance-setup'
import { SA_GARAGE_ACCOUNTS, SA_GARAGE_GROUPS } from '../src/accounting/templates/sa-garage'
import { resetDatabase } from './harness'
import { idemKey } from './route-client'

let app: FastifyInstance
let handle: DbHandle
let env: Env

let token = ''
let orgId = ''
let userId = ''

async function call(method: 'GET' | 'POST', url: string, body?: unknown, headers: Record<string, string> = {}) {
  const response = await app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  return response
}

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('a fresh tenant, from sign-up to a paid invoice', () => {
  let invoiceId = ''

  it('registers an organization whose books are already open', async () => {
    const response = await call('POST', '/auth/register', {
      name: 'Faisal Al-Otaibi',
      email: `faisal-${Date.now()}@example.sa`,
      password: 'Sup3r-Secret-Passw0rd!',
      organizationName: 'Otaibi Garage',
    })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json()
    token = body.accessToken
    orgId = body.user.orgId
    userId = body.user.id
    expect(body.user.role).toBe('owner')
  })

  it('records how many accounts the sign-up created in the organization audit entry', async () => {
    const rows = await withAuthPlane(handle.db, async (tx) =>
      (await tx.execute(
        sql`select after from audit_log where org_id = ${orgId} and entity = 'organization' and action = 'create'`,
      )) as unknown as { after: { financeAccounts: number } }[],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]!.after.financeAccounts).toBe(SA_GARAGE_ACCOUNTS.length)
  })

  it('lists the template chart and its groups to the new owner', async () => {
    const coa = await call('GET', '/accounting/coa?pageSize=200')
    expect(coa.statusCode, coa.body).toBe(200)
    const accounts = coa.json().rows as { code: string; nameAr: string }[]
    expect(accounts).toHaveLength(SA_GARAGE_ACCOUNTS.length)
    expect(accounts.map((a) => a.code).sort()).toEqual(SA_GARAGE_ACCOUNTS.map((a) => a.code).sort())
    expect(accounts.every((a) => a.nameAr.length > 0)).toBe(true)

    const groups = await call('GET', '/accounting/account-groups?pageSize=200')
    expect(groups.statusCode, groups.body).toBe(200)
    expect(groups.json().rows).toHaveLength(SA_GARAGE_GROUPS.length)
  })

  it('creates a customer, a vehicle, a job card and an issued, paid invoice', async () => {
    const customer = await call('POST', '/customers', { name: 'Khalid Al-Mutairi', phone: '+966 55 123 9876' })
    expect(customer.statusCode, customer.body).toBe(201)
    const customerId = customer.json()._id as string

    const vehicle = await call('POST', '/vehicles', {
      plate: 'ABC 1234',
      makeModel: 'Toyota Camry 2022',
      customerId,
      ownerName: 'Khalid Al-Mutairi',
    })
    expect(vehicle.statusCode, vehicle.body).toBe(201)
    const vehicleId = vehicle.json()._id as string

    const job = await call('POST', '/jobs', {
      customerId,
      customerName: 'Khalid Al-Mutairi',
      vehicleId,
      vehicleLabel: 'Toyota Camry 2022',
      service: 'maintenance',
    })
    expect(job.statusCode, job.body).toBe(201)
    const jobCardId = job.json()._id as string

    /* An invoice is raised once the job has reached delivery. Getting there
     * through the API needs a customer-signed estimate (repair) and a QC pass —
     * the workshop flow, not what this package is about — so the stage is set
     * directly, as a fixture, on the new tenant's own job card. */
    await withAuthPlane(handle.db, (tx) =>
      tx.execute(sql`update job_cards set stage = 'delivery', status = 'completed' where id = ${jobCardId} and org_id = ${orgId}`),
    )

    const invoice = await call(
      'POST',
      '/invoices',
      {
        customerId,
        customerName: 'Khalid Al-Mutairi',
        jobCardId,
        vehicleId,
        dueDate: '2026-12-31',
        lines: [{ description: 'Oil change labour', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
      },
      { 'idempotency-key': idemKey('inv') },
    )
    expect(invoice.statusCode, invoice.body).toBe(201)
    invoiceId = invoice.json()._id as string
    expect(invoice.json().totalHalalas).toBe(23_000)

    /* Issuing needs the organization's VAT registration number — set in
     * organization settings in the product; set directly here. */
    await withAuthPlane(handle.db, (tx) =>
      tx.execute(sql`update organizations set vat_number = '300000000000003' where id = ${orgId}`),
    )

    const issued = await call('POST', `/invoices/${invoiceId}/issue`)
    expect(issued.statusCode, issued.body).toBe(200)

    const paid = await call(
      'POST',
      `/invoices/${invoiceId}/payments`,
      { amountHalalas: 23_000, method: 'Cash' },
      { 'idempotency-key': idemKey('pay') },
    )
    expect(paid.statusCode, paid.body).toBe(201)
    expect(paid.json().invoice).toMatchObject({ status: 'paid', balanceHalalas: 0 })
  })

  it('posts balanced entries, and only to template accounts', async () => {
    const { entries, lines } = await withAuthPlane(handle.db, async (tx) => ({
      entries: (await tx.execute(
        sql`select id, status, source from journal_entries where org_id = ${orgId}`,
      )) as unknown as { id: string; status: string; source: string }[],
      lines: (await tx.execute(
        sql`select journal_entry_id, account_code, debit_halalas, credit_halalas from journal_lines where org_id = ${orgId}`,
      )) as unknown as { journal_entry_id: string; account_code: string; debit_halalas: string; credit_halalas: string }[],
    }))
    const posted = entries.filter((e) => e.status === 'posted')
    expect(posted.length).toBeGreaterThanOrEqual(2)

    const templateCodes = new Set(SA_GARAGE_ACCOUNTS.map((a) => a.code))
    for (const line of lines) expect(templateCodes.has(line.account_code), line.account_code).toBe(true)
    for (const entry of posted) {
      const mine = lines.filter((l) => l.journal_entry_id === entry.id)
      expect(mine.length).toBeGreaterThanOrEqual(2)
      const debit = mine.reduce((s, l) => s + Number(l.debit_halalas), 0)
      const credit = mine.reduce((s, l) => s + Number(l.credit_halalas), 0)
      expect(debit, `entry ${entry.id} (${entry.source})`).toBe(credit)
      expect(debit).toBeGreaterThan(0)
    }
  })

  it('seeds nothing a second time', async () => {
    const again = await withAuthPlane(handle.db, (tx) => seedFinanceSetup(tx, { orgId, userId }))
    expect(again).toEqual({ groupsCreated: 0, accountsCreated: 0, journalsCreated: 0, rolesMapped: 0, paymentTermsCreated: 0, taxesCreated: 0, taxesWithoutAccount: 0, methodLinesCreated: 0 })
  })
})
