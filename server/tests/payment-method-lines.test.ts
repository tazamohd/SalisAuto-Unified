/** Payment method lines (finance F1-07, Odoo `account.payment.method.line`,
 *  `drizzle/0153`, `server/src/writers/payment-writers.ts`,
 *  `server/src/accounting/payment-methods.ts`).
 *
 *   - the seed opens the template's lines: cash in and out on each branch's
 *     cash journal (immediate, on the journal's own account), the card methods
 *     in on MADA and transfer and cheque in and out on BNK1 (outstanding);
 *   - `/accounting/payment-method-lines` takes writes from `accounting:c` only;
 *     a second line for the same journal, method and direction is refused
 *     (409), a foreign journal or an unknown branch is refused (400), both in
 *     two languages;
 *   - a branch line wins over the organization's line for a payment made in
 *     that branch, and a line with its own account is immediate (`paid`);
 *   - a line a payment names cannot be deleted (409); an unused one deletes.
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

const key = () => `pml-${crypto.randomUUID()}`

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

async function journalId(code: string, orgId: string = SEED.orgId): Promise<string> {
  const [row] = await rows<{ id: string }>(sql`select id from account_journals where org_id = ${orgId} and code = ${code} and deleted_at is null`)
  expect(row, `journal ${code}`).toBeDefined()
  return row!.id
}

/** The main branch's cash journal's own account (the seeded chart's
 *  "Cash & Bank"), and its code. */
async function bankAccount(): Promise<{ id: string; code: string }> {
  const [row] = await rows<{ id: string; code: string }>(sql`
    select a.id, a.code from account_journals j join chart_of_accounts a on a.id = j.default_account_id
     where j.org_id = ${SEED.orgId} and j.code = 'CSH1' and j.deleted_at is null`)
  expect(row, 'CSH1 account').toBeDefined()
  return row!
}

interface LineRow {
  _id: string
  journalId: string
  methodCode: string
  paymentType: string
  paymentAccountId: string | null
}

describe('the template’s lines', () => {
  it('are seeded on the organization’s journals', async () => {
    const res = await call('GET', '/accounting/payment-method-lines?pageSize=200', await harness.token('accountant'))
    expect(res.statusCode, res.body).toBe(200)
    const lines = (res.json() as { rows: LineRow[] }).rows
    const journals = await rows<{ id: string; code: string; default_account_id: string | null }>(sql`
      select id, code, default_account_id from account_journals where org_id = ${SEED.orgId} and deleted_at is null`)
    const codeOf = new Map(journals.map((j) => [j.id, j.code]))
    const summary = lines.map((l) => `${codeOf.get(l.journalId)} ${l.methodCode} ${l.paymentType}`).sort()
    expect(summary).toEqual(
      [
        'BNK1 Bank Transfer inbound',
        'BNK1 Bank Transfer outbound',
        'BNK1 Bank transfer inbound',
        'BNK1 Bank transfer outbound',
        'BNK1 Cheque inbound',
        'BNK1 Cheque outbound',
        'CSH1 Cash inbound',
        'CSH1 Cash outbound',
        'CSH2 Cash inbound',
        'CSH2 Cash outbound',
        'MADA Credit inbound',
        'MADA Mada inbound',
        'MADA Mastercard inbound',
        'MADA Visa inbound',
      ].sort(),
    )
    /* Cash names its journal's own account; every other line waits on the
     * outstanding account of its direction. */
    for (const line of lines) {
      const journal = journals.find((j) => j.id === line.journalId)!
      expect(line.paymentAccountId, `${journal.code} ${line.methodCode}`).toBe(line.methodCode === 'Cash' ? journal.default_account_id : null)
    }
  })
})

describe('writes', () => {
  it('refuses a role without accounting:c, a duplicate line, a foreign journal and an unknown branch', async () => {
    const mada = await journalId('MADA')
    const body = { journalId: mada, methodCode: 'Mada', paymentType: 'inbound', name: 'Mada again' }
    const advisor = await call('POST', '/accounting/payment-method-lines', await harness.token('advisor'), body)
    expect(advisor.statusCode, advisor.body).toBe(403)

    const accountant = await harness.token('accountant')
    const duplicate = await call('POST', '/accounting/payment-method-lines', accountant, body)
    expect(duplicate.statusCode, duplicate.body).toBe(409)
    expect(duplicate.json().error.messages.ar).toBeTruthy()

    const foreign = await call('POST', '/accounting/payment-method-lines', accountant, { ...body, journalId: await journalId('MADA', SEED.otherOrgId), methodCode: 'manual' })
    expect(foreign.statusCode, foreign.body).toBe(400)
    expect(foreign.json().error.field).toBe('journalId')

    const branch = await call('POST', '/accounting/payment-method-lines', accountant, { ...body, lineBranchId: SEED.otherBranchId })
    expect(branch.statusCode, branch.body).toBe(400)
    expect(branch.json().error.field).toBe('lineBranchId')
    expect(branch.json().error.messages.ar).toBeTruthy()
  })

  it('a branch line wins for a payment made in that branch, and its own account makes it immediate', async () => {
    const accountant = await harness.token('accountant')
    const bank = await bankAccount()
    const created = await call('POST', '/accounting/payment-method-lines', accountant, {
      journalId: await journalId('MADA'),
      methodCode: 'Visa',
      paymentType: 'inbound',
      name: 'Visa straight to bank',
      nameAr: 'فيزا إلى البنك مباشرة',
      paymentAccountId: bank.id,
      lineBranchId: SEED.mainBranchId,
    })
    expect(created.statusCode, created.body).toBe(201)
    const line = created.json() as LineRow

    const owner = await harness.token('owner', { branchId: SEED.mainBranchId })
    const invoice = await call(
      'POST',
      '/invoices',
      owner,
      { customerName: 'PML Branch Customer', dueDate: '2027-06-30', lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }] },
      key(),
    )
    expect(invoice.statusCode, invoice.body).toBe(201)
    const invoiceId = (invoice.json() as { _id: string })._id
    expect((await call('POST', `/invoices/${invoiceId}/issue`, owner, {})).statusCode).toBe(200)
    const paid = await call('POST', `/invoices/${invoiceId}/payments`, await harness.token('accountant', { branchId: SEED.mainBranchId }), { amountHalalas: 2_000, method: 'Visa' }, key())
    expect(paid.statusCode, paid.body).toBe(201)

    const [payment] = await rows<{ id: string; payment_method_line_id: string; state: string; move_id: string }>(sql`
      select id, payment_method_line_id, state, move_id from account_payments
       where source = 'payment' and source_id in (select id from payments where invoice_id = ${invoiceId})`)
    expect(payment!.payment_method_line_id).toBe(line._id)
    expect(payment!.state).toBe('paid')
    const [debit] = await rows<{ account_code: string }>(sql`
      select account_code from journal_lines where journal_entry_id = ${payment!.move_id} and debit_halalas > 0`)
    expect(debit!.account_code).toBe(bank.code)

    /* The line now has a payment: it cannot be deleted, only archived. */
    const del = await call('DELETE', `/accounting/payment-method-lines/${line._id}`, accountant)
    expect(del.statusCode, del.body).toBe(409)
    expect(del.json().error.messages.ar).toBeTruthy()
    const archived = await call('PATCH', `/accounting/payment-method-lines/${line._id}`, accountant, { active: false })
    expect(archived.statusCode, archived.body).toBe(200)
    expect((archived.json() as { active: boolean; lineBranchId: string | null })).toEqual(
      expect.objectContaining({ active: false, lineBranchId: SEED.mainBranchId }),
    )
  })

  it('deletes an unused line', async () => {
    const accountant = await harness.token('accountant')
    const created = await call('POST', '/accounting/payment-method-lines', accountant, {
      journalId: await journalId('BNK1'),
      methodCode: 'manual',
      paymentType: 'outbound',
      name: 'Manual out',
    })
    expect(created.statusCode, created.body).toBe(201)
    const del = await call('DELETE', `/accounting/payment-method-lines/${(created.json() as LineRow)._id}`, accountant)
    expect([200, 204]).toContain(del.statusCode)
  })
})
