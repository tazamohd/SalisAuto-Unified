/** Taxes and VAT-return grids (finance F1-06, Odoo `account.tax`, `drizzle/0151`).
 *
 *   - the seed and `seedFinanceSetup` open the template's five taxes with their
 *     accounts, bilingual, and the six VAT-return grids; a second run adds none;
 *   - `POST` / `PATCH /accounting/taxes` refuse a bad account (400) and a
 *     duplicate code (409), both in English and Arabic;
 *   - a tax a document line names is not deleted (409, both languages); an
 *     unused one deletes;
 *   - `accounting/tax-grids` is read-only;
 *   - another organization sees none of it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { SA_GARAGE_TAXES, SA_GARAGE_TAX_GRIDS } from '../src/accounting/templates/sa-garage'
import { seedFinanceSetup } from '../src/accounting/templates/seed-finance-setup'
import { withAuthPlane } from '../src/auth/context'
import { withTenant } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown, idem?: string) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(idem ? { 'idempotency-key': idem } : {}),
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

/** The statement as an owner of `orgId` sees it: through the tenant context
 *  and so through row-level security. */
async function rowsAs<T>(orgId: string, statement: ReturnType<typeof sql>): Promise<T[]> {
  return withTenant(
    harness.handle.db,
    { userId: SEED.systemUserId, orgId, branchId: null, role: 'owner', scope: 'all' },
    async (tx) => (await tx.execute(statement)) as unknown as T[],
  )
}

interface Tax {
  _id: string
  code: string
  name: string
  nameAr: string | null
  typeTaxUse: string
  amountType: string
  amountBps: number
  treatment: string
  accountId: string | null
  accountCode: string | null
  refundAccountId: string | null
  active: boolean
}

async function taxes(bearer?: string): Promise<Tax[]> {
  const res = await call('GET', '/accounting/taxes?pageSize=200', bearer ?? (await harness.token('accountant')))
  expect(res.statusCode, res.body).toBe(200)
  return (res.json() as { rows: Tax[] }).rows
}

async function accountId(code: string): Promise<string> {
  const [row] = await rows<{ id: string }>(
    sql`select id from chart_of_accounts where org_id = ${SEED.orgId} and code = ${code} and deleted_at is null`,
  )
  expect(row, `account ${code}`).toBeDefined()
  return row!.id
}

let codeSeq = 0
const freshCode = () => `T${Date.now().toString(36).slice(-6)}${(codeSeq += 1)}`.slice(0, 16)

const body = (extra: Record<string, unknown> = {}) => ({
  code: freshCode(),
  name: 'Test tax',
  nameAr: 'ضريبة اختبار',
  typeTaxUse: 'sale',
  amountType: 'percent',
  amountBps: 500,
  treatment: 'standard',
  ...extra,
})

describe('the template taxes', () => {
  it('are seeded for the organization, bilingual, with their accounts, and a second seed adds none', async () => {
    const seeded = await taxes()
    expect(seeded.map((t) => t.code).sort()).toEqual(SA_GARAGE_TAXES.map((t) => t.code).sort())
    for (const t of SA_GARAGE_TAXES) {
      const tax = seeded.find((s) => s.code === t.code)!
      expect(tax.name).toBe(t.name)
      expect(tax.nameAr).toBe(t.nameAr)
      expect(tax.typeTaxUse).toBe(t.use)
      expect(tax.amountBps).toBe(t.rateBasisPoints)
      expect(tax.treatment).toBe(t.treatment)
      /* The demo organization keeps its fixture chart, so a template account the fixture lacks (1400) leaves the tax
       * without one; where the account exists the tax names it. */
      const [account] = t.accountCode
        ? await rows<{ id: string }>(sql`select id from chart_of_accounts where org_id = ${SEED.orgId} and code = ${t.accountCode} and deleted_at is null and not deprecated`)
        : []
      expect(tax.accountId).toBe(account?.id ?? null)
      expect(tax.accountCode).toBe(account ? t.accountCode : null)
    }
    const again = await withAuthPlane(harness.handle.db, (tx) => seedFinanceSetup(tx, { orgId: SEED.orgId, userId: null }))
    expect(again.taxesCreated).toBe(0)
    expect(await taxes()).toHaveLength(SA_GARAGE_TAXES.length)
  })

  it('link the VAT-return grids, which the read-only collection serves in both languages', async () => {
    const res = await call('GET', '/accounting/tax-grids?pageSize=200', await harness.token('accountant'))
    expect(res.statusCode, res.body).toBe(200)
    const grids = (res.json() as { rows: { code: string; name: string; nameAr: string | null; kind: string }[] }).rows
    expect(grids.map((g) => g.code).sort()).toEqual(SA_GARAGE_TAX_GRIDS.map((g) => g.code).sort())
    for (const g of grids) {
      expect(g.name).toBeTruthy()
      expect(g.nameAr).toBeTruthy()
    }
    const [links] = await rows<{ n: number }>(
      sql`select count(*)::int as n from account_tax_grids where org_id = ${SEED.orgId}`,
    )
    expect(links!.n).toBe(SA_GARAGE_TAXES.reduce((sum, t) => sum + t.grids.length, 0))

    const accountant = await harness.token('accountant')
    expect((await call('POST', '/accounting/tax-grids', accountant, { code: 'X', name: 'X' })).statusCode).toBeGreaterThanOrEqual(400)
    expect((await call('DELETE', `/accounting/tax-grids/${(res.json() as { rows: { _id: string }[] }).rows[0]!._id}`, accountant)).statusCode).toBeGreaterThanOrEqual(400)
  })
})

describe('the taxes collection', () => {
  it('creates and edits a tax, and refuses a bad account in both languages', async () => {
    const accountant = await harness.token('accountant')
    const created = await call('POST', '/accounting/taxes', accountant, body({ accountId: await accountId('2100') }))
    expect(created.statusCode, created.body).toBe(201)
    const tax = created.json() as Tax
    expect(tax.accountCode).toBe('2100')

    const patched = await call('PATCH', `/accounting/taxes/${tax._id}`, accountant, { name: 'Renamed', amountBps: 700 })
    expect(patched.statusCode, patched.body).toBe(200)
    expect(patched.json()).toMatchObject({ name: 'Renamed', amountBps: 700 })

    const missing = await call('POST', '/accounting/taxes', accountant, body({ accountId: '01ZZZZZZZZZZZZZZZZZZZZZZZZ' }))
    expect(missing.statusCode, missing.body).toBe(400)
    const error = (missing.json() as { error: { messages: { en: string; ar: string } } }).error
    expect(error.messages.en).toMatch(/No such account/)
    expect(error.messages.ar).toMatch(/حساب/)

    const overHundred = await call('POST', '/accounting/taxes', accountant, body({ amountBps: 10_001 }))
    expect(overHundred.statusCode, overHundred.body).toBe(400)
  })

  it('refuses a duplicate code (409, both languages) and a user without an accounting grant', async () => {
    const accountant = await harness.token('accountant')
    const duplicate = await call('POST', '/accounting/taxes', accountant, body({ code: 'VAT15S' }))
    expect(duplicate.statusCode, duplicate.body).toBe(409)
    const error = (duplicate.json() as { error: { messages: { en: string; ar: string } } }).error
    expect(error.messages.en).toMatch(/already/)
    expect(error.messages.ar).toMatch(/الرمز|بالفعل/)

    const advisor = await call('POST', '/accounting/taxes', await harness.token('advisor'), body())
    expect(advisor.statusCode).toBe(403)
  })

  it('deletes an unused tax but refuses one a document line names (409, both languages)', async () => {
    const owner = await harness.token('accountant')
    const unused = await call('POST', '/accounting/taxes', owner, body())
    expect(unused.statusCode, unused.body).toBe(201)
    expect((await call('DELETE', `/accounting/taxes/${(unused.json() as Tax)._id}`, owner)).statusCode).toBe(204)

    const vat = (await taxes(owner)).find((t) => t.code === 'VAT15S')!
    const invoice = await call(
      'POST',
      '/invoices',
      await harness.token('owner'),
      {
        customerName: 'Tax Delete Customer',
        dueDate: '2027-06-30',
        lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000, taxId: vat._id }],
      },
      crypto.randomUUID(),
    )
    expect(invoice.statusCode, invoice.body).toBe(201)
    const refused = await call('DELETE', `/accounting/taxes/${vat._id}`, owner)
    expect(refused.statusCode, refused.body).toBe(409)
    const error = (refused.json() as { error: { messages: { en: string; ar: string } } }).error
    expect(error.messages.en).toMatch(/cannot be deleted/)
    expect(error.messages.ar).toMatch(/ضريبة/)
    expect((await taxes(owner)).some((t) => t.code === 'VAT15S')).toBe(true)
  })
})

describe('isolation', () => {
  it('another organization sees its own taxes only, and cannot read or change ours', async () => {
    const other = await harness.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const theirs = await taxes(other)
    const ours = await taxes()
    const ourIds = new Set(ours.map((t) => t._id))
    expect(theirs.some((t) => ourIds.has(t._id))).toBe(false)
    const mine = ours[0]!
    expect((await call('GET', `/accounting/taxes/${mine._id}`, other)).statusCode).toBe(404)
    expect((await call('PATCH', `/accounting/taxes/${mine._id}`, other, { name: 'Hijacked' })).statusCode).toBe(404)
    expect((await call('DELETE', `/accounting/taxes/${mine._id}`, other)).statusCode).toBe(404)
  })

  it('the grids and the tax-to-grid links are the organization’s own, under row-level security', async () => {
    const other = await harness.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const theirs = (await call('GET', '/accounting/tax-grids?pageSize=200', other)).json() as { rows: { _id: string }[] }
    const ours = (await call('GET', '/accounting/tax-grids?pageSize=200', await harness.token('accountant'))).json() as { rows: { _id: string }[] }
    expect(ours.rows.length).toBeGreaterThan(0)
    const ourIds = new Set(ours.rows.map((g) => g._id))
    expect(theirs.rows.some((g) => ourIds.has(g._id))).toBe(false)
    expect((await call('GET', `/accounting/tax-grids/${ours.rows[0]!._id}`, other)).statusCode).toBe(404)
    /* The link table has no route; the policy is what keeps the other tenant out. */
    const [seen] = await rowsAs<{ n: string }>(
      SEED.otherOrgId,
      sql`select count(*)::text as n from account_tax_grids where org_id = ${SEED.orgId}`,
    )
    expect(seen?.n).toBe('0')
  })
})
