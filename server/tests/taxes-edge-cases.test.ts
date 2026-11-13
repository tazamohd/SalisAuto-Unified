/** Tax cases F1-06 left untested (finance F1-09 cleanup).
 *
 *   - several taxes on one document, server-side: an issued invoice with two
 *     15 % sale taxes posts one tax line per tax, each carrying its own tax
 *     and pointing at the first income line of that tax, the header tax split
 *     by base, the entry balanced;
 *   - a zero-priced first line of a tax: the zero line is not written, and the
 *     tax line, whose base is the tax's first income line, names none
 *     (`posting.ts`);
 *   - the default-tax path for an organization with no taxes seeds the
 *     template once and returns `VAT15S` for every line that names no tax.
 *
 *  Figures are read back out of PostgreSQL. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { assertIncomeAccounts, assertUsableAccounts, resolveLineTaxIds } from '../src/accounting/taxes'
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

function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown, idem?: string) {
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

interface Line {
  id: string
  debit: number
  credit: number
  tax_id: string | null
  tax_base_line_id: string | null
}

async function postedLines(invoiceId: string): Promise<Line[]> {
  const found = await rows<{ id: string; debit: string; credit: string; tax_id: string | null; tax_base_line_id: string | null }>(sql`
    select l.id, l.debit_halalas as debit, l.credit_halalas as credit, l.tax_id, l.tax_base_line_id
      from journal_lines l join journal_entries e on e.id = l.journal_entry_id
     where e.source = 'invoice' and e.source_id = ${invoiceId} and e.deleted_at is null
     order by l.sort`)
  return found.map((l) => ({ ...l, debit: Number(l.debit), credit: Number(l.credit) }))
}

async function taxIdOf(code: string): Promise<{ id: string; accountId: string | null }> {
  const [row] = await rows<{ id: string; account_id: string | null }>(
    sql`select id, account_id from account_taxes where org_id = ${SEED.orgId} and code = ${code} and deleted_at is null`,
  )
  expect(row, code).toBeDefined()
  return { id: row!.id, accountId: row!.account_id }
}

async function issue(lines: Record<string, unknown>[]): Promise<{ _id: string; taxHalalas: number }> {
  const owner = await harness.token('owner')
  const created = await call('POST', '/invoices', owner, { customerName: 'Tax Edge Customer', dueDate: '2027-06-30', lines }, crypto.randomUUID())
  expect(created.statusCode, created.body).toBe(201)
  const res = await call('POST', `/invoices/${(created.json() as { _id: string })._id}/issue`, owner, {})
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as { _id: string; taxHalalas: number }
}

let secondTaxId: string
let standardTaxId: string

beforeAll(async () => {
  const standard = await taxIdOf('VAT15S')
  standardTaxId = standard.id
  const created = await call('POST', '/accounting/taxes', await harness.token('accountant'), {
    code: `V15B${Date.now().toString(36).slice(-5)}`,
    name: 'VAT 15% (second)',
    nameAr: 'ضريبة القيمة المضافة 15% (ثانية)',
    typeTaxUse: 'sale',
    amountType: 'percent',
    amountBps: 1500,
    treatment: 'standard',
    accountId: standard.accountId,
  })
  expect(created.statusCode, created.body).toBe(201)
  secondTaxId = (created.json() as { _id: string })._id
})

describe('several taxes on one document', () => {
  it('posts one tax line per tax on its own base, the header tax split by base', async () => {
    const invoice = await issue([
      { description: 'Labour A', kind: 'labour', qty: 1, unitPriceHalalas: 10_000, taxId: standardTaxId },
      { description: 'Labour B', kind: 'labour', qty: 1, unitPriceHalalas: 30_000, taxId: secondTaxId },
      { description: 'Labour C', kind: 'labour', qty: 1, unitPriceHalalas: 10_000, taxId: secondTaxId },
    ])
    expect(invoice.taxHalalas).toBe(7_500)
    const lines = await postedLines(invoice._id)
    const taxLines = lines.filter((l) => l.tax_base_line_id !== null)
    expect(taxLines).toHaveLength(2)
    const byTax = new Map(taxLines.map((l) => [l.tax_id, l]))
    /* Bases 100.00 and 400.00 of 500.00: 15.00 and 60.00 of the 75.00 header tax. */
    expect(byTax.get(standardTaxId)?.credit).toBe(1_500)
    expect(byTax.get(secondTaxId)?.credit).toBe(6_000)
    const income = lines.filter((l) => l.credit > 0 && l.tax_base_line_id === null && l.tax_id !== null)
    expect(income.map((l) => l.credit)).toEqual([10_000, 30_000, 10_000])
    const firstOf = (taxId: string) => income.find((l) => l.tax_id === taxId)!.id
    expect(byTax.get(standardTaxId)?.tax_base_line_id).toBe(firstOf(standardTaxId))
    expect(byTax.get(secondTaxId)?.tax_base_line_id).toBe(firstOf(secondTaxId))
    expect(lines.reduce((s, l) => s + l.debit, 0)).toBe(lines.reduce((s, l) => s + l.credit, 0))
  })
})

describe('a zero-priced first line of a tax', () => {
  it('writes no line for it, and no tax line for a tax whose only line is free', async () => {
    const invoice = await issue([
      { description: 'Free inspection', kind: 'labour', qty: 1, unitPriceHalalas: 0, taxId: secondTaxId },
      { description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 20_000, taxId: standardTaxId },
    ])
    const lines = await postedLines(invoice._id)
    /* The zero line is dropped; its tax has no base amount and so no tax line. */
    expect(lines.some((l) => l.debit === 0 && l.credit === 0)).toBe(false)
    expect(lines.filter((l) => l.tax_id === secondTaxId)).toEqual([])
    const tax = lines.find((l) => l.tax_id === standardTaxId && l.tax_base_line_id !== null)
    expect(tax?.credit).toBe(3_000)
  })

  it('still balances when the zero line is the first of a tax that has other lines', async () => {
    const invoice = await issue([
      { description: 'Free check', kind: 'labour', qty: 1, unitPriceHalalas: 0, taxId: standardTaxId },
      { description: 'Alignment', kind: 'labour', qty: 1, unitPriceHalalas: 20_000, taxId: standardTaxId },
    ])
    const lines = await postedLines(invoice._id)
    const tax = lines.filter((l) => l.tax_id === standardTaxId && l.credit === 3_000)
    expect(tax).toHaveLength(1)
    expect(tax[0]!.credit).toBe(3_000)
    /* The tax line's base is the tax's first income line, which here is the
     * zero line that was never written, so it names none (`posting.ts`). */
    expect(tax[0]!.tax_base_line_id).toBeNull()
    expect(lines.reduce((s, l) => s + l.debit, 0)).toBe(lines.reduce((s, l) => s + l.credit, 0))
  })
})

interface Seen {
  before: number
  ids: string[]
  live: { id: string; code: string }[]
  again: string[]
  after: number
}

describe('the default tax of an organization with no taxes', () => {
  it('seeds the template once and fills every line that names none with VAT15S', async () => {
    const principal = { userId: SEED.systemUserId, orgId: SEED.otherOrgId, branchId: null, role: 'owner' as const, scope: 'all' as const }
    /* Everything happens in one transaction that is rolled back, so the other
     * organization keeps its taxes for the suites that follow. */
    const ROLLBACK = new Error('rollback')
    const holder: { seen?: Seen } = {}
    await withTenant(harness.handle.db, principal, async (tx) => {
      await tx.execute(sql`update account_taxes set deleted_at = now() where org_id = ${SEED.otherOrgId} and deleted_at is null`)
      const [before] = (await tx.execute(
        sql`select count(*)::int as n from account_taxes where org_id = ${SEED.otherOrgId} and deleted_at is null`,
      )) as unknown as { n: number }[]
      const ids = await resolveLineTaxIds(tx, principal, [{}, { taxId: null }, {}])
      const live = (await tx.execute(
        sql`select id, code from account_taxes where org_id = ${SEED.otherOrgId} and deleted_at is null`,
      )) as unknown as { id: string; code: string }[]
      const again = await resolveLineTaxIds(tx, principal, [{}])
      const after = (await tx.execute(
        sql`select count(*)::int as n from account_taxes where org_id = ${SEED.otherOrgId} and deleted_at is null`,
      )) as unknown as { n: number }[]
      holder.seen = { before: before!.n, ids, live, again, after: after[0]!.n }
      throw ROLLBACK
    }).catch((error: unknown) => {
      if (error !== ROLLBACK) throw error
    })
    expect(holder.seen).toBeDefined()
    const { before, ids, live, again, after } = holder.seen!
    expect(before).toBe(0)
    const vat = live.find((t) => t.code === 'VAT15S')
    expect(vat).toBeDefined()
    expect(ids).toEqual([vat!.id, vat!.id, vat!.id])
    expect(again).toEqual([vat!.id])
    expect(after).toBe(live.length)
    const [kept] = await rows<{ n: number }>(
      sql`select count(*)::int as n from account_taxes where org_id = ${SEED.otherOrgId} and deleted_at is null`,
    )
    expect(kept!.n).toBeGreaterThan(0)
  })
})

describe('a tax account named by an empty id', () => {
  it('is refused on its field, while an income override left empty keeps the product account', async () => {
    const principal = { userId: SEED.systemUserId, orgId: SEED.otherOrgId, branchId: null, role: 'owner' as const, scope: 'all' as const }
    const outcome = await withTenant(harness.handle.db, principal, async (tx) => {
      const refused = await assertUsableAccounts(tx, SEED.otherOrgId, [{ field: 'refundAccountId', id: '' }]).then(
        () => null,
        (error: unknown) => error as { code?: string; field?: string },
      )
      await assertIncomeAccounts(tx, SEED.otherOrgId, ['', null, undefined])
      return refused
    })
    expect(outcome).toMatchObject({ code: 'bad_request', field: 'refundAccountId' })
  })
})
