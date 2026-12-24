/** Store credit, over HTTP against PostgreSQL (`drizzle/0192`).
 *
 *  A refund kept as credit, spent on an invoice, paid out, reversed and frozen;
 *  the refusals; and what the database itself refuses. Figures are read back
 *  out of PostgreSQL, not from the response.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { approvalCeilingHalalas, paymentMethod } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { withTenant } from '../src/db/tenant'
import { assertCanHoldCredit } from '../src/accounting/customer-credit'
import { listUnmatchedReceipts } from '../src/modules/bank/bank.repository'
import { SEED, presetOrgDecisions, startHarness, type Harness } from './harness'

const SWITCH = 'payments.storeCreditEnabled'
let harness: Harness
let owner: string

beforeAll(async () => {
  harness = await startHarness()
  await presetOrgDecisions(harness.env, { [SWITCH]: true })
  owner = await harness.token('owner')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const freshKey = () => `wallet-${crypto.randomUUID()}`

function post(url: string, body: unknown, options: { bearer?: string; key?: string | null } = {}) {
  const key = options.key === undefined ? freshKey() : options.key
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${options.bearer ?? owner}`,
      'content-type': 'application/json',
      ...(key === null ? {} : { 'idempotency-key': key }),
    },
    payload: body as Record<string, unknown>,
  })
}

const get = (url: string, bearer = owner) =>
  harness.app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })

function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function newCustomer(orgId: string = SEED.orgId): Promise<string> {
  const id = ulid()
  await rows(sql`insert into customers (id, org_id, branch_id, name, phone)
                 values (${id}, ${orgId}, ${orgId === SEED.orgId ? SEED.mainBranchId : null}, 'Credit Customer', ${`+9665${id.slice(-8)}`})`)
  return id
}

async function asAdmin(work: (db: postgres.Sql) => Promise<void>): Promise<void> {
  const admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  try {
    await work(admin)
  } finally {
    await admin.end({ timeout: 5 })
  }
}

/** An issued invoice for SAR 115 (100 + 15% VAT). */
async function invoiceFor(customerId: string | null, netHalalas = 10_000): Promise<string> {
  const created = await post('/invoices', {
    customerName: 'Credit Customer',
    ...(customerId ? { customerId } : {}),
    dueDate: '2026-12-31',
    lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: netHalalas }],
  })
  expect(created.statusCode, created.body).toBe(201)
  const id = (created.json() as { _id: string })._id
  const issued = await post(`/invoices/${id}/issue`, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return id
}

const pay = (invoiceId: string, amountHalalas: number, method = 'Store credit') =>
  post(`/invoices/${invoiceId}/payments`, { amountHalalas, method })

/** A paid invoice, credited in full, its refund not yet given. */
async function refundableNote(customerId: string | null, netHalalas = 10_000): Promise<string> {
  const invoiceId = await invoiceFor(customerId, netHalalas)
  expect((await pay(invoiceId, netHalalas * 1.15, 'Cash')).statusCode).toBe(201)
  const draft = await post(`/invoices/${invoiceId}/credit-notes`, { reasonCode: 'returned', reason: 'Returned' })
  expect(draft.statusCode, draft.body).toBe(201)
  const id = (draft.json() as { _id: string })._id
  const issued = await post(`/credit-notes/${id}/issue`, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return id
}

const refund = (noteId: string, method = 'Store credit') => post(`/credit-notes/${noteId}/refund`, { method })

async function customerWithCredit(netHalalas = 10_000): Promise<string> {
  const customerId = await newCustomer()
  const res = await refund(await refundableNote(customerId, netHalalas))
  expect(res.statusCode, res.body).toBe(201)
  return customerId
}

interface WalletFacts {
  balance: number
  status: string
  movements: { id: string; kind: string; amount: number; after: number; source: string; entry: string }[]
}

async function walletOf(customerId: string): Promise<WalletFacts | null> {
  const [wallet] = await rows<{ id: string; balance_halalas: string; status: string }>(
    sql`select id, balance_halalas, status from customer_wallets where customer_id = ${customerId}`,
  )
  if (!wallet) return null
  const moves = await rows<Record<string, string>>(
    sql`select * from wallet_movements where wallet_id = ${wallet.id} order by created_at, id`,
  )
  return {
    balance: Number(wallet.balance_halalas),
    status: wallet.status,
    movements: moves.map((m) => ({
      id: m.id!,
      kind: m.kind!,
      amount: Number(m.amount_halalas),
      after: Number(m.balance_after_halalas),
      source: m.source!,
      entry: m.journal_entry_id!,
    })),
  }
}

async function entryLines(entryId: string): Promise<Record<string, [number, number]>> {
  const lines = await rows<{ account_code: string; debit_halalas: string; credit_halalas: string }>(
    sql`select account_code, debit_halalas, credit_halalas from journal_lines where journal_entry_id = ${entryId}`,
  )
  return Object.fromEntries(lines.map((l) => [l.account_code, [Number(l.debit_halalas), Number(l.credit_halalas)]]))
}

/** Wallets, their movements and account 2310 must always say the same. */
async function expectBooksAgree() {
  const [row] = await rows<{ wallets: string; moves: string; ledger: string }>(sql`
    select (select coalesce(sum(balance_halalas), 0) from customer_wallets where org_id = ${SEED.orgId}) as wallets,
           (select coalesce(sum(amount_halalas), 0) from wallet_movements where org_id = ${SEED.orgId}) as moves,
           (select coalesce(sum(credit_halalas - debit_halalas), 0) from journal_lines
             where org_id = ${SEED.orgId} and account_code = '2310') as ledger`)
  expect(row!.moves).toBe(row!.wallets)
  expect(row!.ledger).toBe(row!.wallets)
}

describe('keeping a refund as store credit', () => {
  it('moves the debt from refunds payable to store credit, and touches no cash', async () => {
    const customerId = await customerWithCredit()
    const wallet = await walletOf(customerId)
    expect(wallet).toMatchObject({ balance: 11_500, status: 'active' })
    expect(wallet!.movements).toMatchObject([{ kind: 'refund_credit', amount: 11_500, after: 11_500, source: 'credit_note_refund' }])
    expect(await entryLines(wallet!.movements[0]!.entry)).toEqual({ 2300: [11_500, 0], 2310: [0, 11_500] })
    await expectBooksAgree()
  })

  it('opens the account as a current liability and maps the role', async () => {
    await customerWithCredit()
    const [account] = await rows<Record<string, unknown>>(sql`
      select a.code, a.account_type, a.reconcile from company_accounting_settings s
        join chart_of_accounts a on a.id = s.customer_credit_account_id where s.org_id = ${SEED.orgId}`)
    expect(account).toEqual({ code: '2310', account_type: 'liability_current', reconcile: false })
  })

  it('refuses a document with no customer record and leaves the note refundable', async () => {
    const noteId = await refundableNote(null)
    const res = await refund(noteId)
    expect(res.statusCode).toBe(422)
    expect(res.json().error.messages.ar).toBeTruthy()
    expect((await refund(noteId, 'Cash')).statusCode).toBe(201)
  })

  it('grants once for one Idempotency-Key', async () => {
    const customerId = await newCustomer()
    const noteId = await refundableNote(customerId)
    const key = freshKey()
    const send = () => post(`/credit-notes/${noteId}/refund`, { method: 'Store credit' }, { key })
    expect((await send()).statusCode).toBe(201)
    expect((await send()).statusCode).toBe(201)
    expect((await walletOf(customerId))!.movements).toHaveLength(1)
  })
})

describe('paying an invoice with store credit', () => {
  it('settles the invoice against the liability, in the general journal', async () => {
    const customerId = await customerWithCredit()
    const invoiceId = await invoiceFor(customerId)
    const res = await pay(invoiceId, 4_000)
    expect(res.statusCode, res.body).toBe(201)
    const wallet = await walletOf(customerId)
    expect(wallet!.balance).toBe(7_500)
    const spend = wallet!.movements[1]!
    expect(spend).toMatchObject({ kind: 'spend', amount: -4_000, after: 7_500, source: 'payment' })
    expect(await entryLines(spend.entry)).toEqual({ 2310: [4_000, 0], 1100: [0, 4_000] })
    const [journal] = await rows<{ code: string }>(
      sql`select j.code from journal_entries e join account_journals j on j.id = e.journal_id where e.id = ${spend.entry}`,
    )
    expect(journal!.code).toBe('MISC')
    const [invoice] = await rows<{ paid_halalas: string }>(sql`select paid_halalas from invoices where id = ${invoiceId}`)
    expect(Number(invoice!.paid_halalas)).toBe(4_000)
    await expectBooksAgree()
  })

  it('refuses more than the balance and records nothing', async () => {
    const customerId = await customerWithCredit()
    expect((await pay(await invoiceFor(customerId), 4_000)).statusCode).toBe(201)
    const invoiceId = await invoiceFor(customerId)
    const res = await pay(invoiceId, 11_500)
    expect(res.statusCode).toBe(422)
    expect(res.json().error.field).toBe('amountHalalas')
    expect((await walletOf(customerId))!.balance).toBe(7_500)
    expect(await rows(sql`select 1 from payments where invoice_id = ${invoiceId}`)).toHaveLength(0)
  })

  it("never spends one customer's credit on another's invoice", async () => {
    await customerWithCredit()
    expect((await pay(await invoiceFor(await newCustomer()), 100)).statusCode).toBe(422)
  })

  it('two payments at once cannot spend the same credit', async () => {
    const customerId = await customerWithCredit()
    const [a, b] = [await invoiceFor(customerId), await invoiceFor(customerId)]
    const results = await Promise.all([pay(a, 11_500), pay(b, 11_500)])
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 422])
    expect((await walletOf(customerId))!.balance).toBe(0)
    await expectBooksAgree()
  })

  it('is not a tender a supplier or a debit note accepts', () => {
    expect(paymentMethod.safeParse('Store credit').success).toBe(false)
  })
})

describe('paying credit out', () => {
  const cashOut = (customerId: string, body: Record<string, unknown>, options: { bearer?: string; key?: string | null } = {}) =>
    post(`/customers/${customerId}/wallet/cash-out`, { method: 'Cash', ...body }, options)

  it('reduces the debt and takes the money from cash', async () => {
    const customerId = await customerWithCredit()
    const res = await cashOut(customerId, { amountHalalas: 5_000 })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json()).toMatchObject({ balanceHalalas: 6_500, movements: [{ kind: 'cash_out', amountHalalas: -5_000, reversed: false }, {}] })
    const move = (await walletOf(customerId))!.movements[1]!
    const lines = await entryLines(move.entry)
    expect(lines['2310']).toEqual([5_000, 0])
    expect(lines['1000']).toEqual([0, 5_000])
    await expectBooksAgree()
  })

  it('needs a key, a real balance, a strict body and the grant', async () => {
    const customerId = await customerWithCredit()
    expect((await cashOut(customerId, { amountHalalas: 100 }, { key: null })).statusCode).toBe(400)
    expect((await cashOut(customerId, { amountHalalas: 11_501 })).statusCode).toBe(422)
    expect((await cashOut(customerId, { amountHalalas: 0 })).statusCode).toBe(400)
    expect((await cashOut(customerId, { amountHalalas: 100, paidOn: '2020-01-01' })).statusCode).toBe(400)
    expect((await cashOut(customerId, { amountHalalas: 100, method: 'Mada' })).statusCode).toBe(400)
    expect((await cashOut(customerId, { amountHalalas: 100 }, { bearer: await harness.token('technician') })).statusCode).toBe(403)
    expect((await walletOf(customerId))!.balance).toBe(11_500)
  })

  it('counts the whole day against the approval ceiling, so it cannot be split', async () => {
    const manager = await harness.token('manager')
    const ceiling = approvalCeilingHalalas('manager')!
    /* With VAT this is more than the ceiling. */
    const customerId = await customerWithCredit(ceiling)
    expect((await cashOut(customerId, { amountHalalas: ceiling }, { bearer: manager })).statusCode).toBe(201)
    const second = await cashOut(customerId, { amountHalalas: 1 }, { bearer: manager })
    expect(second.json().error.code).toBe('approval_required')
    expect((await cashOut(customerId, { amountHalalas: 1 })).statusCode).toBe(201)
  })

  it("reversing an earlier day's pay-out does not raise today's ceiling", async () => {
    const manager = await harness.token('manager')
    const ceiling = approvalCeilingHalalas('manager')!
    const customerId = await customerWithCredit(ceiling * 2)
    expect((await cashOut(customerId, { amountHalalas: ceiling }, { bearer: manager })).statusCode).toBe(201)
    const movementId = (await walletOf(customerId))!.movements[1]!.id
    /* Movements are append-only, so only the table's owner can age one. */
    await asAdmin(async (db) => {
      await db`alter table wallet_movements disable trigger user`
      await db`update wallet_movements set business_date = business_date - 1 where id = ${movementId}`
      await db`alter table wallet_movements enable trigger user`
    })
    const reversed = await post(`/customers/${customerId}/wallet/movements/${movementId}/reverse`, { reason: 'Returned' }, { bearer: manager })
    expect(reversed.statusCode, reversed.body).toBe(201)
    expect((await cashOut(customerId, { amountHalalas: ceiling }, { bearer: manager })).statusCode).toBe(201)
    expect((await cashOut(customerId, { amountHalalas: 1 }, { bearer: manager })).json().error.code).toBe('approval_required')
  })

  it("refuses a branch manager reversing another branch's pay-out, in words", async () => {
    const customerId = await customerWithCredit()
    const [other] = await rows<{ id: string }>(
      sql`select id from branches where org_id = ${SEED.orgId} and id <> ${SEED.mainBranchId} and deleted_at is null limit 1`,
    )
    /* A customer of the whole workshop, whom every branch sees. */
    await rows(sql`update customers set branch_id = null where id = ${customerId}`)
    expect((await cashOut(customerId, { amountHalalas: 100 })).statusCode).toBe(201)
    const movementId = (await walletOf(customerId))!.movements[1]!.id
    const url = `/customers/${customerId}/wallet/movements/${movementId}/reverse`
    const elsewhere = await harness.token('manager', { branchId: other!.id })
    const refused = await post(url, { reason: 'Mistake' }, { bearer: elsewhere })
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json().error.messages.ar).toContain('فرع آخر')
    expect((await walletOf(customerId))!.balance).toBe(11_400)
  })

  it('takes cash from a named drawer, and a bank transfer from none', async () => {
    const customerId = await customerWithCredit()
    const noBranch = await harness.token('owner', { branchId: null })
    expect((await cashOut(customerId, { amountHalalas: 100 }, { bearer: noBranch })).statusCode).toBe(422)
    const transfer = await cashOut(customerId, { amountHalalas: 100, method: 'Bank transfer' }, { bearer: noBranch })
    expect(transfer.statusCode, transfer.body).toBe(201)
  })

  it('is reversed once, by a manager with a reason, back into the same till', async () => {
    const customerId = await customerWithCredit()
    await cashOut(customerId, { amountHalalas: 5_000 })
    const movementId = (await walletOf(customerId))!.movements[1]!.id
    const url = `/customers/${customerId}/wallet/movements/${movementId}/reverse`
    expect((await post(url, { reason: 'Mistake' }, { bearer: await harness.token('advisor') })).statusCode).toBe(403)
    expect((await post(url, { reason: '  ' })).statusCode).toBe(400)
    const res = await post(url, { reason: 'Wrong customer' })
    expect(res.statusCode, res.body).toBe(201)
    const wallet = (await walletOf(customerId))!
    expect(wallet.balance).toBe(11_500)
    const lines = await entryLines(wallet.movements[2]!.entry)
    expect(lines['1000']).toEqual([5_000, 0])
    expect(lines['2310']).toEqual([0, 5_000])
    expect((await post(url, { reason: 'Again' })).statusCode).toBe(409)
    expect((await post(`/customers/${customerId}/wallet/movements/${wallet.movements[0]!.id}/reverse`, { reason: 'No' })).statusCode).toBe(422)
    await expectBooksAgree()
  })
})

describe('freezing', () => {
  it('stops spending and paying out, still receives refunds, and is audited', async () => {
    const customerId = await customerWithCredit()
    const freeze = (bearer?: string) => post(`/customers/${customerId}/wallet/freeze`, { reason: 'Disputed' }, { bearer })
    expect((await freeze(await harness.token('advisor'))).statusCode).toBe(403)
    expect((await freeze()).json().status).toBe('frozen')
    expect((await pay(await invoiceFor(customerId), 100)).statusCode).toBe(422)
    expect((await post(`/customers/${customerId}/wallet/cash-out`, { amountHalalas: 100, method: 'Cash' })).statusCode).toBe(422)
    expect((await refund(await refundableNote(customerId))).statusCode).toBe(201)
    expect((await walletOf(customerId))!.balance).toBe(23_000)
    expect((await post(`/customers/${customerId}/wallet/unfreeze`, { reason: 'Settled' })).json().status).toBe('active')
    expect((await pay(await invoiceFor(customerId), 100)).statusCode).toBe(201)
    const audit = await rows<{ reason: string }>(sql`
      select reason from audit_log where entity = 'customer_wallet' and action = 'transition'
         and entity_id = (select id from customer_wallets where customer_id = ${customerId}) order by id`)
    expect(audit.map((a) => a.reason)).toEqual(['Disputed', 'Settled'])
  })
})

describe('the switch', () => {
  it('off: no granting or spending, but credit already owed can be paid out', async () => {
    const customerId = await customerWithCredit()
    const noteId = await refundableNote(customerId)
    const invoiceId = await invoiceFor(customerId)
    await presetOrgDecisions(harness.env, { [SWITCH]: false })
    try {
      expect((await refund(noteId)).statusCode).toBe(422)
      expect((await pay(invoiceId, 100)).statusCode).toBe(422)
      expect((await get(`/customers/${customerId}/wallet`)).json()).toMatchObject({ enabled: false, balanceHalalas: 11_500 })
      expect((await post(`/customers/${customerId}/wallet/cash-out`, { amountHalalas: 100, method: 'Cash' })).statusCode).toBe(201)
    } finally {
      await presetOrgDecisions(harness.env, { [SWITCH]: true })
    }
  })
})

describe('keeping the ledger and the wallets together', () => {
  it('refuses to reverse a wallet entry or write to the account by hand', async () => {
    const customerId = await customerWithCredit()
    const entryId = (await walletOf(customerId))!.movements[0]!.entry
    const bearer = await harness.token('accountant')
    const reversed = await post(`/accounting/journal-entries/${entryId}/reverse`, { reason: 'Try' }, { bearer })
    expect(reversed.statusCode, reversed.body).toBe(422)
    const manual = await post('/accounting/journal-entries', {
      entryDate: '2026-06-01',
      narration: 'By hand',
      lines: [
        { accountCode: '2310', debitHalalas: 100 },
        { accountCode: '1000', creditHalalas: 100 },
      ],
    }, { bearer })
    expect(manual.statusCode, manual.body).toBe(422)
  })

  it('refuses to move the role to another account while credit is owed', async () => {
    await customerWithCredit()
    const [other] = await rows<{ id: string }>(
      sql`select id from chart_of_accounts where org_id = ${SEED.orgId} and code = '2300'`,
    )
    const res = await harness.app.inject({
      method: 'PATCH',
      url: '/api/v1/accounting/settings',
      headers: { authorization: `Bearer ${await harness.token('accountant')}`, 'content-type': 'application/json' },
      payload: { customerCreditAccountId: other!.id },
    })
    expect(res.statusCode, res.body).toBe(422)
  })

  it('keeps the account for wallets alone', async () => {
    await customerWithCredit()
    const bearer = await harness.token('accountant')
    const [credit] = await rows<{ id: string }>(sql`select id from chart_of_accounts where org_id = ${SEED.orgId} and code = '2310'`)
    const role = await harness.app.inject({
      method: 'PATCH',
      url: '/api/v1/accounting/settings',
      headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
      payload: { suspenseAccountId: credit!.id },
    })
    expect(role.statusCode, role.body).toBe(422)
    const principal = { userId: ulid(), orgId: SEED.orgId, branchId: null, role: 'owner' as const, scope: 'all' as const }
    const taken = withTenant(harness.handle.db, principal, (tx) => assertCanHoldCredit(tx, SEED.orgId, credit!.id))
    await expect(taken).rejects.toThrow(/no entries/)
  })

  it('never offers a store-credit receipt to a bank line', async () => {
    const customerId = await customerWithCredit()
    const invoiceId = await invoiceFor(customerId)
    expect((await pay(invoiceId, 100)).statusCode).toBe(201)
    const [receipt] = await rows<{ id: string }>(
      sql`select r.id from receipts r join invoices i on i.code = r.invoice_code and i.org_id = r.org_id where i.id = ${invoiceId}`,
    )
    const principal = { userId: ulid(), orgId: SEED.orgId, branchId: null, role: 'owner' as const, scope: 'all' as const }
    const offered = await withTenant(harness.handle.db, principal, (tx) => listUnmatchedReceipts(tx, 1000))
    expect(offered.length).toBeGreaterThan(0)
    expect(offered.map((r) => r.id)).not.toContain(receipt!.id)
  })

  it('refuses credit for a deleted customer', async () => {
    const customerId = await newCustomer()
    const noteId = await refundableNote(customerId)
    const removed = await harness.app.inject({ method: 'DELETE', url: `/api/v1/customers/${customerId}`, headers: { authorization: `Bearer ${owner}` } })
    expect(removed.statusCode, removed.body).toBeLessThan(300)
    expect((await refund(noteId)).statusCode).toBe(422)
    expect((await refund(noteId, 'Cash')).statusCode).toBe(201)
  })

  it('refuses to delete a customer who is owed credit', async () => {
    const customerId = await customerWithCredit()
    const remove = () =>
      harness.app.inject({ method: 'DELETE', url: `/api/v1/customers/${customerId}`, headers: { authorization: `Bearer ${owner}` } })
    expect((await remove()).statusCode).toBe(422)
    await post(`/customers/${customerId}/wallet/cash-out`, { amountHalalas: 11_500, method: 'Cash' })
    expect((await remove()).statusCode).toBeLessThan(300)
  })
})

describe('the day-end close', () => {
  it('keeps store credit out of cash, and takes a cash pay-out off the drawer', async () => {
    const day = async () => {
      const [row] = await rows<{ d: string }>(sql`select to_char((now() at time zone 'Asia/Riyadh')::date, 'YYYY-MM-DD') as d`)
      return (await get(`/daily-close?date=${row!.d}`, await harness.token('manager'))).json().expected as Record<string, number>
    }
    const customerId = await customerWithCredit()
    const invoiceId = await invoiceFor(customerId)
    const before = await day()
    const manager = await harness.token('manager')
    await post(`/invoices/${invoiceId}/payments`, { amountHalalas: 3_000, method: 'Store credit' }, { bearer: manager })
    const spent = await day()
    /* The payment date is UTC's; the close reads Riyadh's day. Only the cash is compared across it. */
    expect(spent.cashHalalas).toBe(before.cashHalalas)
    await post(`/customers/${customerId}/wallet/cash-out`, { amountHalalas: 2_000, method: 'Cash' }, { bearer: manager })
    expect((await day()).cashHalalas).toBe(before.cashHalalas! - 2_000)
  })
})

describe('who can see it', () => {
  it('staff of another workshop get a 404, and a customer without credit reads as zero', async () => {
    const theirs = await newCustomer(SEED.otherOrgId)
    expect((await get(`/customers/${theirs}/wallet`)).statusCode).toBe(404)
    const mine = await newCustomer()
    expect((await get(`/customers/${mine}/wallet`)).json()).toMatchObject({ balanceHalalas: 0, status: 'active', movements: [] })
    expect((await get(`/customers/${mine}/wallet`, await harness.token('technician'))).statusCode).toBe(403)
  })

  it('a customer reads their own balance, without staff notes', async () => {
    const customerId = await customerWithCredit()
    const own = await get('/customer-app/wallet', await harness.token('customer', { customerId }))
    expect(own.statusCode, own.body).toBe(200)
    expect(own.json()).toMatchObject({ balanceTracked: true, credit: { enabled: true, balanceHalalas: 11_500, status: 'active' } })
    expect(own.json().credit.movements[0]).not.toHaveProperty('note')
    const without = await get('/customer-app/wallet', await harness.token('customer', { customerId: await newCustomer() }))
    expect(without.json()).toMatchObject({ balanceTracked: false, credit: null })
  })
})

describe('what the database refuses', () => {
  const asSelf = (customerId: string) => ({
    userId: ulid(), orgId: SEED.orgId, branchId: null, role: 'customer', scope: 'self', customerId,
  }) as unknown as Parameters<typeof withTenant>[1]

  it('a customer sees only their own rows and can write none', async () => {
    const [mine, other] = [await customerWithCredit(), await customerWithCredit()]
    const seen = await withTenant(harness.handle.db, asSelf(mine), async (tx) =>
      (await tx.execute(sql`select customer_id from customer_wallets union all select customer_id from wallet_movements`)) as unknown as { customer_id: string }[],
    )
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.map((r) => r.customer_id)).not.toContain(other)
    expect(new Set(seen.map((r) => r.customer_id))).toEqual(new Set([mine]))
    await expect(
      withTenant(harness.handle.db, asSelf(mine), (tx) => tx.execute(sql`update customer_wallets set balance_halalas = 999999`)),
    ).rejects.toThrow()
    expect((await walletOf(mine))!.balance).toBe(11_500)
  })

  /* As the owner of the tables: the application role lacks the grants too. */
  it.each([
    ['editing a movement', `update wallet_movements set note = 'x'`, /append-only/],
    ['deleting a movement', `delete from wallet_movements`, /append-only/],
    ['emptying the movements', `truncate wallet_movements`, /append-only/],
    ['deleting a wallet', `delete from customer_wallets`, /append-only/],
    ['a negative balance', `update customer_wallets set balance_halalas = -1`, /balance_non_negative/],
  ])('%s', async (_name, statement, reason) => {
    await customerWithCredit()
    const admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
    try {
      await expect(admin.unsafe(statement)).rejects.toThrow(reason)
    } finally {
      await admin.end({ timeout: 5 })
    }
  })
})
