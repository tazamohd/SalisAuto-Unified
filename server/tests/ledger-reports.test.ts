/** Trial balance by period and the General Ledger (finance F1-09, F2), and the
 *  finance roles that may read them.
 *
 *   - the General Ledger's running balance ends on the account's own balance
 *     (`chart_of_accounts.balance_halalas`, signed) when no `to` bound is
 *     given, for every account the trial balance lists;
 *   - an invoice and a cash payment move the receivable, the income and the
 *     cash account by exactly their amounts in a period that holds them, and
 *     not at all in a period before them;
 *   - the trial balance's period debits equal its credits, its rows drill into
 *     the ledger (same initial, same end), and group levels roll the accounts
 *     up into their groups;
 *   - Billing roles (front desk cashier, service advisor) are refused the
 *     journal entries, both reports and the chart; an Auditor reads and
 *     cannot post.
 *
 *  Figures are read back out of PostgreSQL on the auth plane. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { financeRoleOf, type GeneralLedger, type TrialBalancePeriod } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

type Method = 'GET' | 'POST' | 'PATCH'

function call(method: Method, url: string, bearer: string, body?: unknown, idem?: string) {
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

const key = () => `ledger-${crypto.randomUUID()}`

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function accountantToken() {
  return harness.token('accountant')
}

async function trialBalance(query = ''): Promise<TrialBalancePeriod> {
  const res = await call('GET', `/accounting/reports/trial-balance-by-period${query}`, await accountantToken())
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as TrialBalancePeriod
}

async function ledger(accountId: string, query = ''): Promise<GeneralLedger> {
  const res = await call('GET', `/accounting/reports/general-ledger?accountId=${accountId}${query}`, await accountantToken())
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as GeneralLedger
}

/** Account ids of the lines an entry posted, by code. */
async function entryAccounts(entryId: string): Promise<Map<string, { id: string; net: number }>> {
  const found = await rows<{ account_id: string; account_code: string; net: string }>(sql`
    select account_id, account_code, sum(debit_halalas - credit_halalas) as net
      from journal_lines where journal_entry_id = ${entryId} group by account_id, account_code`)
  return new Map(found.map((r) => [r.account_code, { id: r.account_id, net: Number(r.net) }]))
}

/* The workshop's day, which dates invoices and payments: Riyadh is UTC+3. */
const today = () => new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10)

describe('General Ledger', () => {
  let invoiceEntryId: string
  let paymentEntryId: string

  beforeAll(async () => {
    const owner = await harness.token('owner')
    const created = await call('POST', '/customers', owner, { name: 'Ledger Customer', phone: '+966 55 812 4410' })
    expect(created.statusCode, created.body).toBe(201)
    const customerId = (created.json() as { _id: string })._id
    const invoice = await call(
      'POST',
      '/invoices',
      owner,
      { customerId, customerName: 'Ledger Customer', dueDate: '2027-06-30', lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }] },
      key(),
    )
    expect(invoice.statusCode, invoice.body).toBe(201)
    const invoiceId = (invoice.json() as { _id: string })._id
    const issued = await call('POST', `/invoices/${invoiceId}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const paid = await call('POST', `/invoices/${invoiceId}/payments`, await accountantToken(), { amountHalalas: 23_000, method: 'Cash' }, key())
    expect(paid.statusCode, paid.body).toBe(201)

    const [inv] = await rows<{ id: string }>(sql`
      select id from journal_entries where source = 'invoice' and source_id = ${invoiceId} and deleted_at is null`)
    invoiceEntryId = inv!.id
    const [pay] = await rows<{ id: string }>(sql`
      select je.id from journal_entries je
        join payments p on p.id = je.source_id
       where je.source = 'payment' and p.invoice_id = ${invoiceId} and je.deleted_at is null`)
    paymentEntryId = pay!.id
  })

  it('ends its running balance on the account balance for every account in the trial balance', async () => {
    const tb = await trialBalance()
    expect(tb.accounts.length).toBeGreaterThan(0)
    for (const row of tb.accounts) {
      const gl = await ledger(row.accountId)
      expect(gl.closingHalalas, row.code).toBe(gl.accountBalanceHalalas)
      expect(gl.openingHalalas, row.code).toBe(row.initialHalalas)
      expect(gl.closingHalalas, row.code).toBe(row.endHalalas)
      const last = gl.lines.at(-1)
      if (last && !gl.truncated) expect(last.balanceHalalas, row.code).toBe(gl.closingHalalas)
      const [stored] = await rows<{ balance: string; type: string }>(sql`
        select balance_halalas as balance, type from chart_of_accounts where id = ${row.accountId}`)
      const natural = Number(stored!.balance)
      const signed = stored!.type === 'Assets' || stored!.type === 'Expense' ? natural : -natural
      expect(gl.accountBalanceHalalas, row.code).toBe(signed)
    }
  })

  it('walks the running balance item by item from the opening balance', async () => {
    const accounts = await entryAccounts(invoiceEntryId)
    const receivable = [...accounts.values()].find((a) => a.net > 0)!
    const gl = await ledger(receivable.id)
    let running = gl.openingHalalas
    for (const line of gl.lines) {
      running += line.debitHalalas - line.creditHalalas
      expect(line.balanceHalalas).toBe(running)
    }
    expect(gl.lines.some((l) => l.entryId === invoiceEntryId)).toBe(true)
    expect(gl.lines.some((l) => l.entryId === paymentEntryId)).toBe(true)
    expect(gl.lineCount).toBe(gl.lines.length)
  })

  it('moves each account by exactly the entry amounts inside the period, and not before it', async () => {
    const invoiceAccounts = await entryAccounts(invoiceEntryId)
    const paymentAccounts = await entryAccounts(paymentEntryId)
    const day = today()
    const touched = new Map<string, number>()
    for (const m of [invoiceAccounts, paymentAccounts]) {
      for (const a of m.values()) touched.set(a.id, (touched.get(a.id) ?? 0) + a.net)
    }
    for (const [accountId, net] of touched) {
      const all = await ledger(accountId)
      const before = await ledger(accountId, `&to=2000-01-01`)
      const inPeriod = await ledger(accountId, `&from=${day}&to=${day}`)
      const ours = inPeriod.lines.filter((l) => l.entryId === invoiceEntryId || l.entryId === paymentEntryId)
      expect(ours.reduce((s, l) => s + l.debitHalalas - l.creditHalalas, 0)).toBe(net)
      expect(before.lines.some((l) => l.entryId === invoiceEntryId)).toBe(false)
      /* With no end date the ledger ends on the account's own balance. */
      expect(all.closingHalalas).toBe(all.accountBalanceHalalas)
    }
  })

  it('refuses an unknown account and a reversed range', async () => {
    const token = await accountantToken()
    const missing = await call('GET', '/accounting/reports/general-ledger?accountId=01JUNKNOWNACCOUNT00000000', token)
    expect(missing.statusCode).toBe(404)
    const reversed = await call('GET', '/accounting/reports/general-ledger?accountId=x&from=2026-02-01&to=2026-01-01', token)
    expect(reversed.statusCode).toBe(400)
    const noAccount = await call('GET', '/accounting/reports/general-ledger', token)
    expect(noAccount.statusCode).toBe(400)
  })
})

describe('Trial balance by period', () => {
  it('balances its period columns and its end balances', async () => {
    const tb = await trialBalance(`?from=${today()}&to=${today()}`)
    expect(tb.totals.debitHalalas).toBe(tb.totals.creditHalalas)
    const sum = (k: 'initialHalalas' | 'debitHalalas' | 'creditHalalas' | 'endHalalas') =>
      tb.accounts.reduce((s, a) => s + a[k], 0)
    expect(sum('debitHalalas')).toBe(tb.totals.debitHalalas)
    expect(sum('endHalalas')).toBe(tb.totals.endHalalas)
    for (const a of tb.accounts) {
      expect(a.endHalalas).toBe(a.initialHalalas + a.debitHalalas - a.creditHalalas)
    }
  })

  it('puts everything before an early period into the initial balance', async () => {
    const all = await trialBalance()
    const later = await trialBalance(`?from=2999-01-01`)
    const endAll = new Map(all.accounts.map((a) => [a.accountId, a.endHalalas]))
    for (const a of later.accounts) {
      expect(a.debitHalalas).toBe(0)
      expect(a.creditHalalas).toBe(0)
      expect(a.initialHalalas).toBe(endAll.get(a.accountId) ?? 0)
    }
  })

  it('rolls accounts up into their groups at each level', async () => {
    const groups = await rows<{ id: string }>(sql`
      select id from account_groups where org_id = (select org_id from chart_of_accounts limit 1) and deleted_at is null`)
    expect(groups.length, 'the seeded organization has account groups').toBeGreaterThan(0)
    const flat = await trialBalance()
    expect(flat.groups).toEqual([])
    expect(flat.accounts.every((a) => a.groupId === null)).toBe(true)
    for (const level of [1, 2]) {
      const tb = await trialBalance(`?groupLevel=${level}`)
      expect(tb.groupLevel).toBe(level)
      for (const g of tb.groups) {
        const members = tb.accounts.filter((a) => a.groupId === g.groupId)
        expect(members.length).toBe(g.accountCount)
        expect(members.reduce((s, a) => s + a.endHalalas, 0)).toBe(g.endHalalas)
        expect(members.reduce((s, a) => s + a.debitHalalas, 0)).toBe(g.debitHalalas)
        expect(g.depth).toBeLessThanOrEqual(level)
      }
      expect(tb.totals).toEqual(flat.totals)
    }
    const top = await trialBalance('?groupLevel=1')
    expect(top.groups.length).toBeGreaterThan(0)
    expect(top.groups.every((g) => g.depth === 1)).toBe(true)
  })

  it('refuses a bad group level', async () => {
    const res = await call('GET', '/accounting/reports/trial-balance-by-period?groupLevel=99', await accountantToken())
    expect(res.statusCode).toBe(400)
  })
})

describe('Finance roles', () => {
  it('refuses a cashier (front desk, Billing) every journal entry and ledger read', async () => {
    expect(financeRoleOf('frontdesk')).toBe('billing')
    const cashier = await harness.token('frontdesk')
    for (const url of [
      '/accounting/journal-entries',
      '/accounting/reports/trial-balance-by-period',
      '/accounting/reports/general-ledger?accountId=x',
      '/accounting/reports/trial-balance',
      '/accounting/coa',
      '/accounting/journals',
    ]) {
      const res = await call('GET', url, cashier)
      expect(res.statusCode, url).toBe(403)
    }
  })

  it('still lets the cashier read the invoices (Billing)', async () => {
    const cashier = await harness.token('frontdesk')
    const res = await call('GET', '/invoices', cashier)
    expect(res.statusCode, res.body).toBe(200)
  })

  it('refuses the service advisor (Billing) the journal entries too', async () => {
    expect(financeRoleOf('advisor')).toBe('billing')
    const res = await call('GET', '/accounting/journal-entries', await harness.token('advisor'))
    expect(res.statusCode).toBe(403)
  })

  it('lets an Auditor read the reports and refuses the wizard', async () => {
    expect(financeRoleOf('manager')).toBe('auditor')
    const auditor = await harness.token('manager')
    const tb = await call('GET', '/accounting/reports/trial-balance-by-period', auditor)
    expect(tb.statusCode, tb.body).toBe(200)
    expect((tb.json() as TrialBalancePeriod).branchScoped).toBe(true)
    const wizard = await call('POST', '/accounting/payments', auditor, { paymentType: 'inbound', amountHalalas: 100 }, key())
    expect(wizard.statusCode).toBe(403)
  })
})
