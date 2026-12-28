/** Postings resolve their accounts by role and number in a journal (finance
 *  F1-03).
 *
 *  Through the real routes, on the demo organization (whose default-account
 *  settings are seeded from the template on first use):
 *
 *   - an invoice issue posts to the settings' receivable and income accounts,
 *     in journal INV, numbered `INV/<year>/NNNNN`;
 *   - remapping labour income through `PATCH /accounting/settings` moves the
 *     next invoice with it;
 *   - an unmapped role refuses the posting with `rule_violated` naming it;
 *   - every automatic posting carries a `journal_id` and that journal's
 *     sequence code — one assertion per source. Payments land in the journal
 *     of their tender: the branch cash journal, MADA for cards, BNK1 for a
 *     transfer.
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

const key = (prefix: string) => `${prefix}-${crypto.randomUUID()}`

function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown, idem?: string) {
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

interface Posted {
  code: string
  journal: string | null
  accounts: Map<string, { debit: number; credit: number }>
}

/** The one entry a source posted, with its journal's code and its lines by
 *  account code. */
async function postedBy(source: string, sourceId: string): Promise<Posted> {
  const found = await rows<{ id: string; code: string; journal: string | null }>(sql`
    select e.id, e.code, j.code as journal
      from journal_entries e left join account_journals j on j.id = e.journal_id
     where e.org_id = ${SEED.orgId} and e.source = ${source} and e.source_id = ${sourceId} and e.deleted_at is null`)
  expect(found, `${source} ${sourceId}`).toHaveLength(1)
  const entry = found[0]!
  const lines = await rows<{ account_code: string; debit: string; credit: string }>(sql`
    select account_code, sum(debit_halalas) as debit, sum(credit_halalas) as credit
      from journal_lines where journal_entry_id = ${entry.id} group by account_code`)
  return {
    code: entry.code,
    journal: entry.journal,
    accounts: new Map(lines.map((l) => [l.account_code, { debit: Number(l.debit), credit: Number(l.credit) }])),
  }
}

/** The entry is in `journal` and numbered from that journal's sequence. */
function expectJournal(posted: Posted, journal: string): void {
  expect(posted.journal).toBe(journal)
  expect(posted.code).toMatch(new RegExp(`^${journal}/\\d{4}/\\d{5}$`))
}

async function accountId(code: string): Promise<string> {
  const [row] = await rows<{ id: string }>(
    sql`select id from chart_of_accounts where org_id = ${SEED.orgId} and code = ${code} and deleted_at is null`,
  )
  expect(row, `account ${code}`).toBeDefined()
  return row!.id
}

interface Settings {
  receivableIndividualAccountId: string | null
  incomeLabourAccountId: string | null
  outputVatAccountId: string | null
  roles: { role: string; accountCode: string | null; label: string; labelAr: string }[]
}

async function settings(): Promise<Settings> {
  const res = await call('GET', '/accounting/settings', await harness.token('accountant'))
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as Settings
}

async function patchSettings(body: Record<string, string | null>) {
  return call('PATCH', '/accounting/settings', await harness.token('accountant'), body)
}

/** A draft invoice (2 × SAR 185 labour + 15% VAT), issued unless told not to. Each line posts on the role of its kind (F1-06),
 *  so labour keeps these tests on the labour-income role; the VAT line takes its tax's own account. */
async function invoice(opts: { issue?: boolean } = {}): Promise<{ _id: string; totalHalalas: number }> {
  const owner = await harness.token('owner')
  const created = await call(
    'POST',
    '/invoices',
    owner,
    {
      customerName: 'Journal Test Customer',
      dueDate: '2031-12-31',
      lines: [{ description: 'Brake service', kind: 'labour', qty: 2, unitPriceHalalas: 18_500 }],
    },
    key('inv'),
  )
  expect(created.statusCode, created.body).toBe(201)
  const draft = created.json() as { _id: string }
  if (opts.issue === false) return { _id: draft._id, totalHalalas: 0 }
  const issued = await call('POST', `/invoices/${draft._id}/issue`, owner, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return issued.json() as { _id: string; totalHalalas: number }
}

describe('invoice issue resolves its accounts from the settings', () => {
  it('posts Dr the receivable and Cr the income account the settings name, in INV', async () => {
    const before = await settings()
    const byRole = new Map(before.roles.map((r) => [r.role, r.accountCode]))
    expect(byRole.get('receivableIndividual')).toBe('1100')
    expect(byRole.get('incomeLabour')).toBe('4000')
    expect(before.roles.find((r) => r.role === 'incomeLabour')).toMatchObject({ label: 'Labour income', labelAr: 'إيرادات العمالة' })

    const issued = await invoice()
    const posted = await postedBy('invoice', issued._id)
    expectJournal(posted, 'INV')
    expect(posted.accounts.get('1100')?.debit).toBe(issued.totalHalalas)
    expect(posted.accounts.get('4000')?.credit).toBe(37_000)
    expect(posted.accounts.get('2100')?.credit).toBe(issued.totalHalalas - 37_000)
  })

  it('moves the next invoice when labour income is remapped through PATCH /accounting/settings', async () => {
    const parts = await accountId('4100')
    const labour = (await settings()).incomeLabourAccountId
    const patched = await patchSettings({ incomeLabourAccountId: parts })
    expect(patched.statusCode, patched.body).toBe(200)
    expect((patched.json() as Settings).incomeLabourAccountId).toBe(parts)

    const issued = await invoice()
    const posted = await postedBy('invoice', issued._id)
    expect(posted.accounts.get('4100')?.credit).toBe(37_000)
    expect(posted.accounts.has('4000')).toBe(false)

    expect((await patchSettings({ incomeLabourAccountId: labour })).statusCode).toBe(200)
  })

  it('refuses a posting whose role is unmapped, naming the role, and posts nothing', async () => {
    const labour = (await settings()).incomeLabourAccountId
    expect((await patchSettings({ incomeLabourAccountId: null })).statusCode).toBe(200)

    const draft = await invoice({ issue: false })
    const refused = await call('POST', `/invoices/${draft._id}/issue`, await harness.token('owner'), {})
    expect(refused.statusCode, refused.body).toBe(422)
    const error = (refused.json() as { error: { code: string; message: string } }).error
    expect(error.code).toBe('rule_violated')
    expect(error.message).toMatch(/No default account is configured for incomeLabour\./)
    expect(await rows(sql`select id from journal_entries where source = 'invoice' and source_id = ${draft._id}`)).toEqual([])

    expect((await patchSettings({ incomeLabourAccountId: labour })).statusCode).toBe(200)
  })

  it('a tax with no account of its own posts on the outputVat role, and is refused when that role is unmapped', async () => {
    const owner = await harness.token('owner')
    const accountant = await harness.token('accountant')
    const noAccount = await call(
      'POST',
      '/accounting/taxes',
      accountant,
      { code: `NOACC-${crypto.randomUUID().slice(0, 6)}`, name: 'Fifteen, no account', nameAr: 'خمسة عشر بلا حساب', typeTaxUse: 'sale', amountType: 'percent', amountBps: 1500, treatment: 'standard' },
      key('tax'),
    )
    expect(noAccount.statusCode, noAccount.body).toBe(201)
    const taxId = (noAccount.json() as { _id: string })._id
    const lines = [{ description: 'Brake service', kind: 'labour', qty: 2, unitPriceHalalas: 18_500, taxId }]

    const posted = await call('POST', '/invoices', owner, { customerName: 'Journal Test Customer', dueDate: '2031-12-31', lines }, key('inv'))
    expect(posted.statusCode, posted.body).toBe(201)
    const issued = await call('POST', `/invoices/${(posted.json() as { _id: string })._id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const entry = await postedBy('invoice', (issued.json() as { _id: string })._id)
    expect(entry.accounts.get('2100')?.credit).toBe(5_550)

    const vat = (await settings()).outputVatAccountId
    expect((await patchSettings({ outputVatAccountId: null })).statusCode).toBe(200)
    const draft = await call('POST', '/invoices', owner, { customerName: 'Journal Test Customer', dueDate: '2031-12-31', lines }, key('inv'))
    expect(draft.statusCode, draft.body).toBe(201)
    const refused = await call('POST', `/invoices/${(draft.json() as { _id: string })._id}/issue`, owner, {})
    expect(refused.statusCode, refused.body).toBe(422)
    expect((refused.json() as { error: { message: string } }).error.message).toMatch(/No default account is configured for outputVat\./)
    expect((await patchSettings({ outputVatAccountId: vat })).statusCode).toBe(200)
  })
})

describe('every automatic posting carries a journal and its sequence number', () => {
  async function pay(invoiceId: string, method: string, amountHalalas: number): Promise<string> {
    const res = await call(
      'POST',
      `/invoices/${invoiceId}/payments`,
      await harness.token('owner'),
      { amountHalalas, method },
      key('pay'),
    )
    expect(res.statusCode, res.body).toBe(201)
    const [row] = await rows<{ id: string }>(
      sql`select id from payments where invoice_id = ${invoiceId} and method = ${method} order by created_at desc limit 1`,
    )
    return row!.id
  }

  it('invoice payments: cash in the branch cash journal, cards in MADA, a transfer in BNK1', async () => {
    const issued = await invoice()
    const cash = await postedBy('payment', await pay(issued._id, 'Cash', 10_000))
    expectJournal(cash, 'CSH1')
    expect(cash.accounts.get('1000')?.debit).toBe(10_000)

    const card = await postedBy('payment', await pay(issued._id, 'Mada', 10_000))
    expectJournal(card, 'MADA')
    /* Finance F1-07: a card or a transfer posts through its journal's payment
     * method line, which names no account, so the money waits on outstanding
     * receipts (1900) until the bank statement clears it — Odoo's shape. Before
     * F1-07 it went straight to the mada clearing (1020) or the bank (1010). */
    expect(card.accounts.get('1900')?.debit).toBe(10_000)

    const transfer = await postedBy('payment', await pay(issued._id, 'Bank transfer', 10_000))
    expectJournal(transfer, 'BNK1')
    expect(transfer.accounts.get('1900')?.debit).toBe(10_000)
    expect(transfer.accounts.get('1100')?.credit).toBe(10_000)
  })

  it('a credit note reverses in INV', async () => {
    const issued = await invoice()
    const accountant = await harness.token('accountant')
    const draft = await call('POST', `/invoices/${issued._id}/credit-notes`, accountant, {
      reasonCode: 'returned',
      reason: 'Customer returned the part',
    })
    expect(draft.statusCode, draft.body).toBe(201)
    const noteId = (draft.json() as { _id: string })._id
    const done = await call('POST', `/credit-notes/${noteId}/issue`, accountant, {})
    expect(done.statusCode, done.body).toBe(200)
    expectJournal(await postedBy('credit_note', noteId), 'INV')
  })

  it('a debit note posts in INV', async () => {
    const issued = await invoice()
    const owner = await harness.token('owner')
    const draft = await call('POST', `/invoices/${issued._id}/debit-notes`, owner, {
      reasonCode: 'additional_supply',
      reason: 'Brake fluid flush done on the same visit',
      lines: [{ description: 'Labour — flush', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
    })
    expect(draft.statusCode, draft.body).toBe(201)
    const note = draft.json() as { id: string; _id: string }
    const done = await call('POST', `/debit-notes/${note.id}/issue`, owner, {})
    expect(done.statusCode, done.body).toBe(200)
    expectJournal(await postedBy('debit_note', note._id), 'INV')
  })

  describe('purchases', () => {
    let supplierId = ''
    let n = 0

    beforeAll(async () => {
      const res = await call('POST', '/procurement/suppliers', await harness.token('owner'), { name: 'Journal Parts Co' })
      expect(res.statusCode, res.body).toBe(201)
      supplierId = (res.json() as { _id: string })._id
    })

    it('a supplier bill posts in BILL and its bank payment in BNK1', async () => {
      const accountant = await harness.token('accountant')
      const created = await call('POST', '/accounting/supplier-bills', accountant, {
        supplierId,
        supplierBillNumber: `JRN-${(n += 1)}-${Date.now()}`,
        billDate: '2025-02-01',
        dueDate: '2031-03-03',
        netHalalas: 100_000,
        vatHalalas: 15_000,
        supplierVatNumber: '300000000000003',
      })
      expect(created.statusCode, created.body).toBe(201)
      const bill = created.json() as { _id: string }
      const posted = await call('POST', `/accounting/supplier-bills/${bill._id}/post`, await harness.token('owner'), {})
      expect(posted.statusCode, posted.body).toBe(200)
      const entry = await postedBy('supplier_bill', bill._id)
      expectJournal(entry, 'BILL')
      expect(entry.accounts.get('1400')?.debit).toBe(15_000)
      expect(entry.accounts.get('2000')?.credit).toBe(115_000)

      const paid = await call(
        'POST',
        `/accounting/supplier-bills/${bill._id}/payments`,
        accountant,
        { amountHalalas: 115_000, method: 'Bank transfer' },
        key('bill-pay'),
      )
      expect(paid.statusCode, paid.body).toBe(201)
      const [payment] = await rows<{ id: string }>(
        sql`select id from supplier_bill_payments where supplier_bill_id = ${bill._id}`,
      )
      const settled = await postedBy('supplier_bill_payment', payment!.id)
      expectJournal(settled, 'BNK1')
      /* F1-07: a transfer to a supplier waits on outstanding payments (2900)
       * until the bank statement clears it; before F1-07 it credited 1010. */
      expect(settled.accounts.get('2900')?.credit).toBe(115_000)
    })

    it('a goods receipt posts in BILL', async () => {
      const owner = await harness.token('owner')
      const procurement = await harness.token('procurement')
      const raised = await call('POST', '/procurement/purchase-orders', owner, {
        supplierId,
        lines: [{ description: 'Brake pads', qty: 2, unitPriceHalalas: 5_000 }],
      })
      expect(raised.statusCode, raised.body).toBe(201)
      const po = raised.json() as { code: string }
      expect((await call('POST', `/procurement/purchase-orders/${po.code}/approve`, procurement, {})).statusCode).toBe(200)
      const lines = await call('GET', `/procurement/purchase-orders/${po.code}/lines`, procurement)
      const lineId = (lines.json() as { rows: { _id: string }[] }).rows[0]!._id
      const received = await call(
        'POST',
        `/procurement/purchase-orders/${po.code}/receive`,
        procurement,
        { lines: [{ lineId, qty: 2 }] },
        key('recv'),
      )
      expect(received.statusCode, received.body).toBe(200)
      const [receipt] = await rows<{ source_id: string }>(sql`
        select source_id from journal_entries
         where org_id = ${SEED.orgId} and source = 'goods_receipt' and ref = ${po.code}`)
      const entry = await postedBy('goods_receipt', receipt!.source_id)
      expectJournal(entry, 'BILL')
      expect(entry.accounts.get('2000')?.credit).toBe(10_000)
    })
  })

  it('a payroll run posts in MISC', async () => {
    const hr = await harness.token('hr')
    const run = await call('POST', '/payroll/runs', hr, { period: '2022-05' })
    expect(run.statusCode, run.body).toBe(201)
    const runId = (run.json() as { _id: string })._id
    const employees = await call('GET', '/employees?pageSize=1', hr)
    const employeeId = (employees.json() as { rows: { _id: string }[] }).rows[0]!._id
    const line = await call('POST', '/payroll/lines', hr, { payrollRunId: runId, employeeId, grossHalalas: 500_000 })
    expect(line.statusCode, line.body).toBe(201)
    const posted = await call('POST', `/payroll/runs/${runId}/post`, await harness.token('owner'), {})
    expect(posted.statusCode, posted.body).toBe(200)
    const entry = await postedBy('payroll_run', runId)
    expectJournal(entry, 'MISC')
    expect(entry.code).toMatch(/^MISC\/2022\//)
  })

  it('an insurance claim: the approval in INV, the settlement in MISC', async () => {
    const accountant = await harness.token('accountant')
    const policies = await call('GET', '/insurance-policies?pageSize=1', accountant)
    const policyId = (policies.json() as { rows: { _id: string }[] }).rows[0]!._id
    const submitted = await call('POST', '/insurance-claims', accountant, {
      policyId,
      amountClaimedHalalas: 50_000,
      incidentDate: '2026-07-15',
      description: 'Rear bumper.',
    })
    expect(submitted.statusCode, submitted.body).toBe(201)
    const claimId = (submitted.json() as { _id: string })._id
    const approved = await call('POST', `/insurance-claims/${claimId}/approve`, await harness.token('owner'), {
      approvedAmountHalalas: 40_000,
    })
    expect(approved.statusCode, approved.body).toBe(200)
    expectJournal(await postedBy('insurance_claim_approval', claimId), 'INV')
    const paid = await call('POST', `/insurance-claims/${claimId}/pay`, accountant, {})
    expect(paid.statusCode, paid.body).toBe(200)
    expectJournal(await postedBy('insurance_claim_settlement', claimId), 'MISC')
  })

  it('an expense: approval and payment in MISC', async () => {
    const accountant = await harness.token('accountant')
    const [expense] = await rows<{ id: string }>(
      sql`select id from expenses where org_id = ${SEED.orgId} and code = 'EXP-0044'`,
    )
    expect((await call('POST', '/accounting/expenses/EXP-0044/approve', accountant, {})).statusCode).toBe(200)
    expectJournal(await postedBy('expense_approval', expense!.id), 'MISC')
    expect((await call('POST', `/accounting/expenses/${expense!.id}/pay`, accountant, {})).statusCode).toBe(200)
    expectJournal(await postedBy('expense_payment', expense!.id), 'MISC')
  })

  it('shows the journal on the journal-entries list, and legacy entries as such', async () => {
    const res = await call('GET', '/accounting/journal-entries?pageSize=200', await harness.token('accountant'))
    expect(res.statusCode, res.body).toBe(200)
    const listed = (res.json() as { rows: { id: string; journal: string; journalAr: string }[] }).rows
    const legacy = listed.filter((r) => r.id.startsWith('JE-'))
    expect(legacy.length).toBeGreaterThan(0)
    for (const row of legacy) expect(row).toMatchObject({ journal: 'Legacy JE', journalAr: 'قيد قديم' })
    const journaled = listed.filter((r) => !r.id.startsWith('JE-'))
    expect(journaled.length).toBeGreaterThan(0)
    for (const row of journaled) expect(row.id.startsWith(`${row.journal}/`)).toBe(true)
  })
})
