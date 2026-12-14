/** Four money routes no suite called: opening an organization's books, the
 *  commission rules and their statement, releasing a discount code from a
 *  draft invoice, and replacing the permission matrix that decides who may do
 *  any of it. The matrix runs last — it changes what every role may do. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
import { OTHER } from './endpoint-fixtures'
import { client, expectStatus } from './route-client'

const MISSING = '01JDZZZZZZZZZZZZZZZZZZZZZZ'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('opening balances', () => {
  const AMOUNT = 1_250_000
  const entry = (credit: string, creditHalalas = AMOUNT) => ({
    entryDate: '2026-01-01',
    ref: 'TB-2025-12-31',
    narration: 'Balances brought forward',
    lines: [
      { accountCode: '1000', debitHalalas: AMOUNT },
      { accountCode: credit, creditHalalas },
    ],
  })

  it('opens the books once, with a balanced entry, by a principal who may administer them', async () => {
    const path = '/api/v1/accounting/opening-balances'
    const before = expectStatus(await api('accountant').get('/api/v1/accounting/opening-balances'), 200)
    expect(before).toMatchObject({ chartProvisioned: true, posted: false, entry: null })
    const equity = before.balances.find((row: { accountCode: string }) => row.accountCode.startsWith('3')).accountCode
    expectStatus(await api('advisor').get(path), 403)

    /* A bookkeeping grant alone does not open the books. */
    expectStatus(await api('accountant').post('/api/v1/accounting/opening-balances', undefined, entry(equity)), 403)
    expectStatus(await api('test').post(path, undefined, entry(equity, AMOUNT - 1)), 400)
    expectStatus(await api('test').post(path, undefined, entry('1000')), 400)

    const opened = await api('test').post(path, undefined, entry(equity))
    expect([200, 201], opened.text).toContain(opened.status)
    const after = expectStatus(await api('accountant').get(path), 200)
    expect(after.posted).toBe(true)
    expect(after.entry).toMatchObject({ entryDate: '2026-01-01', totalDebitHalalas: AMOUNT, totalCreditHalalas: AMOUNT })
    expect(after.entry.lines.map((line: { accountCode: string }) => line.accountCode)).toEqual(['1000', equity])

    expectStatus(await api('test').post(path, undefined, entry(equity)), 409)
    expect(expectStatus(await api('accountant', OTHER).get(path), 200).posted).toBe(false)
  })
})

describe('commission rules', () => {
  const RULE = {
    name: 'Labour, five percent',
    earnerRole: 'technician',
    scope: 'role',
    type: 'percentage',
    rateBps: 500,
    base: 'labour',
    trigger: 'paid',
  }

  it('are written by HR, read by whoever may, and never left without a rate', async () => {
    expectStatus(await api('manager').post('/api/v1/commissions/rules', undefined, RULE), 403)
    expectStatus(await api('hr').post('/api/v1/commissions/rules', undefined, { ...RULE, rateBps: undefined }), 400)
    const rule = expectStatus(await api('hr').post('/api/v1/commissions/rules', undefined, RULE), 201)
    expect(rule).toMatchObject({ name: RULE.name, rateBps: 500, fixedHalalas: null })

    const { rows } = expectStatus(await api('manager').get('/api/v1/commissions/rules'), 200)
    expect(rows.map((row: { _id: string }) => row._id)).toContain(rule._id)
    expectStatus(await api('advisor').get('/api/v1/commissions/rules'), 403)

    const raised = await api('hr').patch('/api/v1/commissions/rules/:id', { id: rule._id }, { rateBps: 750 })
    expect(expectStatus(raised, 200)).toMatchObject({ _id: rule._id, rateBps: 750, name: RULE.name })
    expectStatus(await api('hr').patch('/api/v1/commissions/rules/:id', { id: rule._id }, { rateBps: null }), 400)
    expectStatus(await api('manager').patch('/api/v1/commissions/rules/:id', { id: rule._id }, { rateBps: 1 }), 403)
    expectStatus(await api('hr', OTHER).patch('/api/v1/commissions/rules/:id', { id: rule._id }, { rateBps: 1 }), 404)
    expectStatus(await api('hr').patch('/api/v1/commissions/rules/:id', { id: MISSING }, { rateBps: 1 }), 404)
  })

  it('answer a month at a time', async () => {
    expectStatus(await api('hr').get('/api/v1/commissions/statement'), 400)
    expectStatus(await api('advisor').get('/api/v1/commissions/statement', undefined, { query: { period: '2026-11' } }), 403)
    const statement = await api('accountant').get('/api/v1/commissions/statement', undefined, { query: { period: '2020-01' } })
    expect(expectStatus(statement, 200)).toEqual({ period: '2020-01', rows: [] })
  })
})

describe('DELETE /invoices/:id/apply-discount-code', () => {
  it('takes the code off a draft invoice and gives its redemption back', async () => {
    const code = `REL${Date.now() % 1_000_000}`
    expectStatus(
      await api('owner').post('/api/v1/discount-codes', undefined, {
        code,
        label: 'Release check',
        kind: 'fixed',
        value: 1000,
        maxRedemptions: 1,
      }),
      201,
    )
    const draft = async () =>
      expectStatus(
        await api('advisor').post('/api/v1/invoices', undefined, {
          customerName: 'Discount Release Customer',
          dueDate: '2026-12-31',
          lines: [{ description: 'Brake discs', kind: 'part', qty: 1, unitPriceHalalas: 20_000 }],
        }),
        201,
      )._id as string
    const id = await draft()
    const other = await draft()
    const apply = (invoice: string) =>
      api('advisor').post('/api/v1/invoices/:id/apply-discount-code', { id: invoice }, { code })

    expect(expectStatus(await apply(id), 200).discountHalalas).toBe(1000)
    expectStatus(await apply(other), 409)

    expectStatus(await api('hr').delete('/api/v1/invoices/:id/apply-discount-code', { id }), 403)
    expectStatus(await api('advisor', OTHER).delete('/api/v1/invoices/:id/apply-discount-code', { id }), 404)
    const released = await api('advisor').delete('/api/v1/invoices/:id/apply-discount-code', { id })
    expect(expectStatus(released, 200)).toEqual({ invoiceId: id, discountCodeId: null, discountHalalas: 0 })

    /* The single use is spendable again. */
    expectStatus(await apply(other), 200)
  })
})

describe('the permission matrix, replaced whole', () => {
  it('is refused when any cell is wrong, and is otherwise what the module then reads', async () => {
    const path = '/api/v1/admin/rbac-matrix/bulk'
    const owner = api('owner')
    expectStatus(await api('manager').post(path, undefined, { matrix: { crm: { advisor: 'v' } } }), 403)
    expectStatus(await owner.post(path, undefined, {}), 400)
    expectStatus(await owner.post(path, undefined, { matrix: { nowhere: { advisor: 'v' } } }), 400)
    expectStatus(await owner.post(path, undefined, { matrix: { crm: { nobody: 'v' } } }), 400)

    const replaced = await owner.post('/api/v1/admin/rbac-matrix/bulk', undefined, { matrix: { crm: { advisor: 'vc' } } })
    expect(expectStatus(replaced, 200)).toEqual({ cellCount: 1 })

    const crm = expectStatus(await owner.get('/api/v1/admin/rbac-matrix/:module', { module: 'crm' }), 200)
    expect(crm.module).toBe('crm')
    expect(crm.roles.advisor).toBe('vc')
    expectStatus(await owner.get('/api/v1/admin/rbac-matrix/:module', { module: 'nowhere' }), 400)
    expectStatus(await api('advisor').get('/api/v1/admin/rbac-matrix/:module', { module: 'crm' }), 403)
  })
})
