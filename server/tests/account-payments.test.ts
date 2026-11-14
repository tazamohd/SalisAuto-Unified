/** Payments (finance F1-07, Odoo `account.payment`, `drizzle/0153`).
 *
 *   - a counter payment writes one `account_payments` row and posts it in
 *     Odoo's shape: cash is immediate (`paid`, Dr the cash journal's own
 *     account), a card waits on the outstanding receipts account
 *     (`in_process`, the invoice `in_payment`); the payment's receivable line
 *     is matched against the invoice's and both carry one matching number;
 *   - the Register Payment wizard (`POST /accounting/payments`) needs
 *     `accounting:c` and an Idempotency-Key, and pays a full, a partial and an
 *     excess amount; the excess, and a partner-only payment, stay open on the
 *     partner (on account);
 *   - the invoice detail lists the payments matched against it;
 *   - cancel (`accounting:e`) undoes the matches and reverses the payment's
 *     entry with a mirror entry; the posted entry is never updated; a counter
 *     payment and a canceled one cannot be canceled;
 *   - the list and the detail are the generic read-only collection.
 *
 *  Every figure is read back out of PostgreSQL on the auth plane.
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

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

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

const key = () => `pay-${crypto.randomUUID()}`

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

let phoneSeq = 0
async function customer(name: string, partner: Record<string, unknown> = {}): Promise<{ id: string; partnerId: string }> {
  const owner = await harness.token('owner')
  phoneSeq += 1
  const created = await call('POST', '/customers', owner, { name, phone: `+966 55 ${300 + phoneSeq} ${4000 + phoneSeq}` })
  expect(created.statusCode, created.body).toBe(201)
  const row = created.json() as { _id: string; partnerId: string }
  if (Object.keys(partner).length) {
    const patched = await call('PATCH', `/partners/${row.partnerId}`, owner, partner)
    expect(patched.statusCode, patched.body).toBe(200)
  }
  return { id: row._id, partnerId: row.partnerId }
}

/** Issues a SAR 100 + 15% VAT invoice (11,500 halalas) to the customer. */
async function issueInvoice(customerId: string, name: string): Promise<{ _id: string; totalHalalas: number }> {
  const owner = await harness.token('owner')
  const created = await call(
    'POST',
    '/invoices',
    owner,
    { customerId, customerName: name, dueDate: '2027-06-30', lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }] },
    key(),
  )
  expect(created.statusCode, created.body).toBe(201)
  const issued = await call('POST', `/invoices/${(created.json() as { _id: string })._id}/issue`, owner, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return issued.json() as { _id: string; totalHalalas: number }
}

async function counterPay(invoiceId: string, amountHalalas: number, method: string) {
  const res = await call('POST', `/invoices/${invoiceId}/payments`, await harness.token('accountant'), { amountHalalas, method }, key())
  expect(res.statusCode, res.body).toBe(201)
}

interface PaymentRow {
  id: string
  state: string
  amount_halalas: string
  move_id: string
  reversal_move_id: string | null
  journal_code: string
  source: string
  partner_id: string | null
}

async function paymentsOfInvoice(invoiceId: string): Promise<PaymentRow[]> {
  return rows<PaymentRow>(sql`
    select ap.id, ap.state, ap.amount_halalas, ap.move_id, ap.reversal_move_id, j.code as journal_code, ap.source, ap.partner_id
      from account_payments ap
      join account_journals j on j.id = ap.journal_id
     where ap.source = 'payment' and ap.source_id in (select id from payments where invoice_id = ${invoiceId})
     order by ap.created_at`)
}

async function paymentById(id: string): Promise<PaymentRow> {
  const [row] = await rows<PaymentRow>(sql`
    select ap.id, ap.state, ap.amount_halalas, ap.move_id, ap.reversal_move_id, j.code as journal_code, ap.source, ap.partner_id
      from account_payments ap join account_journals j on j.id = ap.journal_id where ap.id = ${id}`)
  expect(row, `payment ${id}`).toBeDefined()
  return row!
}

interface Line {
  id: string
  account_code: string
  debit: number
  credit: number
  residual: number | null
  matching_number: string | null
}

async function linesOf(entryId: string): Promise<Line[]> {
  const found = await rows<{ id: string; account_code: string; debit: string; credit: string; residual: string | null; matching_number: string | null }>(sql`
    select l.id, l.account_code, l.debit_halalas as debit, l.credit_halalas as credit,
           s.amount_residual_halalas as residual, s.matching_number
      from journal_lines l left join journal_line_reconcile_state s on s.journal_line_id = l.id
     where l.journal_entry_id = ${entryId} order by l.sort`)
  return found.map((l) => ({ ...l, debit: Number(l.debit), credit: Number(l.credit), residual: l.residual === null ? null : Number(l.residual) }))
}

async function invoiceEntry(invoiceId: string): Promise<string> {
  const [row] = await rows<{ id: string }>(sql`
    select id from journal_entries where source = 'invoice' and source_id = ${invoiceId} and deleted_at is null`)
  expect(row, `invoice entry ${invoiceId}`).toBeDefined()
  return row!.id
}

async function invoiceColumns(invoiceId: string): Promise<{ status: string; paid_halalas: number }> {
  const [row] = await rows<{ status: string; paid_halalas: string }>(sql`select status, paid_halalas from invoices where id = ${invoiceId}`)
  return { status: row!.status, paid_halalas: Number(row!.paid_halalas) }
}

async function twinOf(entryId: string): Promise<{ payment_state: string; residual: number }> {
  const [row] = await rows<{ payment_state: string; residual: string }>(sql`
    select payment_state, amount_residual_halalas as residual from journal_entry_payment_state where journal_entry_id = ${entryId}`)
  expect(row, `twin ${entryId}`).toBeDefined()
  return { payment_state: row!.payment_state, residual: Number(row!.residual) }
}

const receivableOf = (lines: Line[]) => lines.find((l) => l.account_code.startsWith('11'))!

describe('a counter payment is an account payment', () => {
  it('cash is immediate: paid, Dr the cash journal’s account, and matched against the invoice with one number', async () => {
    const c = await customer('AP Cash Customer')
    const invoice = await issueInvoice(c.id, 'AP Cash Customer')
    await counterPay(invoice._id, invoice.totalHalalas, 'Cash')

    const [payment] = await paymentsOfInvoice(invoice._id)
    expect(payment).toBeDefined()
    expect(payment!.state).toBe('paid')
    expect(payment!.journal_code).toMatch(/^CSH/)
    expect(Number(payment!.amount_halalas)).toBe(invoice.totalHalalas)
    expect(payment!.partner_id).toBe(c.partnerId)

    const paymentLines = await linesOf(payment!.move_id)
    expect(paymentLines.map((l) => [l.account_code, l.debit, l.credit])).toEqual([
      ['1000', invoice.totalHalalas, 0],
      ['1100', 0, invoice.totalHalalas],
    ])
    const invoiceLines = await linesOf(await invoiceEntry(invoice._id))
    const paid = receivableOf(paymentLines)
    const owed = receivableOf(invoiceLines)
    expect(paid.residual).toBe(0)
    expect(owed.residual).toBe(0)
    expect(paid.matching_number).toMatch(/^A\d{5}$/)
    expect(owed.matching_number).toBe(paid.matching_number)
    expect((await twinOf(await invoiceEntry(invoice._id))).payment_state).toBe('paid')
  })

  it('a card waits on the outstanding receipts account: in process, and the invoice in payment', async () => {
    const c = await customer('AP Card Customer')
    const invoice = await issueInvoice(c.id, 'AP Card Customer')
    await counterPay(invoice._id, invoice.totalHalalas, 'Mada')

    const [payment] = await paymentsOfInvoice(invoice._id)
    expect(payment!.state).toBe('in_process')
    expect(payment!.journal_code).toBe('MADA')
    const lines = await linesOf(payment!.move_id)
    expect(lines.map((l) => [l.account_code, l.debit, l.credit])).toEqual([
      ['1900', invoice.totalHalalas, 0],
      ['1100', 0, invoice.totalHalalas],
    ])
    expect((await twinOf(await invoiceEntry(invoice._id))).payment_state).toBe('in_payment')
  })

  it('a part payment leaves the invoice partial with the rest open', async () => {
    const c = await customer('AP Partial Counter')
    const invoice = await issueInvoice(c.id, 'AP Partial Counter')
    await counterPay(invoice._id, 4_000, 'Cash')
    const twin = await twinOf(await invoiceEntry(invoice._id))
    expect(twin.payment_state).toBe('partial')
    expect(twin.residual).toBe(invoice.totalHalalas - 4_000)
    const owed = receivableOf(await linesOf(await invoiceEntry(invoice._id)))
    expect(owed.residual).toBe(invoice.totalHalalas - 4_000)
    /* Odoo stamps a matching number on a full reconcile only. */
    expect(owed.matching_number).toBeNull()
  })
})

interface Presented {
  _id: string
  _version: number
  state: string
  amountHalalas: number
  matchedHalalas: number
  residualHalalas: number
  partnerId: string | null
  partnerName: string | null
  journalCode: string | null
  moveId: string | null
  reversalMoveId: string | null
}

async function wizard(body: Record<string, unknown>, idem: string | undefined = key(), role: 'accountant' | 'owner' | 'advisor' = 'accountant') {
  return call('POST', '/accounting/payments', await harness.token(role), body, idem)
}

describe('POST /accounting/payments · the Register Payment wizard', () => {
  it('refuses a role without accounting:c and a request without an Idempotency-Key', async () => {
    const c = await customer('AP Wizard Guard')
    const invoice = await issueInvoice(c.id, 'AP Wizard Guard')
    for (const role of ['advisor', 'owner'] as const) {
      const res = await wizard({ paymentType: 'inbound', invoiceIds: [invoice._id] }, key(), role)
      expect(res.statusCode, `${role}: ${res.body}`).toBe(403)
    }
    const res = await call('POST', '/accounting/payments', await harness.token('accountant'), { paymentType: 'inbound', invoiceIds: [invoice._id] })
    expect(res.statusCode, res.body).toBe(400)
    expect(res.json().error.field).toBe('Idempotency-Key')
    const [n] = await rows<{ n: number }>(sql`select count(*)::int as n from account_payments where source = 'register_payment' and partner_id = ${c.partnerId}`)
    expect(n!.n).toBe(0)
  })

  it('pays an invoice in full by default, and a replay of the same key is the same payment', async () => {
    const c = await customer('AP Wizard Full')
    const invoice = await issueInvoice(c.id, 'AP Wizard Full')
    const idem = key()
    const first = await wizard({ paymentType: 'inbound', invoiceIds: [invoice._id], method: 'Cash' }, idem)
    expect(first.statusCode, first.body).toBe(201)
    const replay = await wizard({ paymentType: 'inbound', invoiceIds: [invoice._id], method: 'Cash' }, idem)
    expect(replay.statusCode, replay.body).toBe(201)
    expect(replay.json()).toEqual(first.json())

    const presented = first.json() as Presented
    expect(presented.state).toBe('paid')
    expect(presented.amountHalalas).toBe(invoice.totalHalalas)
    expect(presented.matchedHalalas).toBe(invoice.totalHalalas)
    expect(presented.residualHalalas).toBe(0)
    expect(presented.partnerId).toBe(c.partnerId)
    expect(presented.partnerName).toBe('AP Wizard Full')
    const [n] = await rows<{ n: number }>(sql`select count(*)::int as n from account_payments where partner_id = ${c.partnerId}`)
    expect(n!.n).toBe(1)
    expect((await twinOf(await invoiceEntry(invoice._id))).payment_state).toBe('paid')
    expect(await invoiceColumns(invoice._id)).toEqual({ status: 'paid', paid_halalas: invoice.totalHalalas })

    /* The invoice detail lists the payment matched against it. */
    const detail = await call('GET', `/invoices/${invoice._id}`, await harness.token('accountant'))
    expect(detail.statusCode, detail.body).toBe(200)
    const matched = (detail.json() as { matchedPayments: { paymentId: string; amountHalalas: number }[] }).matchedPayments
    expect(matched).toEqual([expect.objectContaining({ paymentId: presented._id, amountHalalas: invoice.totalHalalas })])

    /* Nothing is left to pay. */
    const again = await wizard({ paymentType: 'inbound', invoiceIds: [invoice._id] })
    expect(again.statusCode, again.body).toBe(422)
    expect(again.json().error.messages.ar).toBeTruthy()
  })

  it('pays part of an invoice: the invoice is partial', async () => {
    const c = await customer('AP Wizard Part')
    const invoice = await issueInvoice(c.id, 'AP Wizard Part')
    const res = await wizard({ paymentType: 'inbound', invoiceIds: [invoice._id], amountHalalas: 5_000, method: 'Cash' })
    expect(res.statusCode, res.body).toBe(201)
    const twin = await twinOf(await invoiceEntry(invoice._id))
    expect(twin.payment_state).toBe('partial')
    expect(twin.residual).toBe(invoice.totalHalalas - 5_000)
    /* The invoice's own figures say the same as the ledger. */
    expect(await invoiceColumns(invoice._id)).toEqual({ status: 'partial', paid_halalas: 5_000 })
  })

  it('refuses a tender that is not a method code: no silent fall-back to cash', async () => {
    const c = await customer('AP Wizard Tender')
    const invoice = await issueInvoice(c.id, 'AP Wizard Tender')
    const res = await wizard({ paymentType: 'inbound', invoiceIds: [invoice._id], method: 'Visa ' })
    expect(res.statusCode, res.body).toBe(400)
    expect(res.json()).toMatchObject({ error: { field: 'method' } })
    expect(await invoiceColumns(invoice._id)).toEqual({ status: 'unpaid', paid_halalas: 0 })
  })

  it('pays two invoices oldest first and leaves an excess open on the partner', async () => {
    const c = await customer('AP Wizard Excess')
    const a = await issueInvoice(c.id, 'AP Wizard Excess')
    const b = await issueInvoice(c.id, 'AP Wizard Excess')
    const total = a.totalHalalas + b.totalHalalas
    const res = await wizard({ paymentType: 'inbound', invoiceIds: [a._id, b._id], amountHalalas: total + 2_500, method: 'Bank transfer' })
    expect(res.statusCode, res.body).toBe(201)
    const presented = res.json() as Presented
    expect(presented.state).toBe('in_process')
    expect(presented.journalCode).toBe('BNK1')
    expect(presented.matchedHalalas).toBe(total)
    expect(presented.residualHalalas).toBe(2_500)
    expect((await twinOf(await invoiceEntry(a._id))).payment_state).toBe('in_payment')
    expect((await twinOf(await invoiceEntry(b._id))).payment_state).toBe('in_payment')
    const lines = await linesOf(presented.moveId!)
    expect(lines.map((l) => l.account_code)).toEqual(['1900', '1100'])
  })

  it('takes a payment on account from a partner alone, and refuses documents of two partners', async () => {
    const c = await customer('AP On Account')
    const res = await wizard({ paymentType: 'inbound', partnerId: c.partnerId, amountHalalas: 30_000, method: 'Cash' })
    expect(res.statusCode, res.body).toBe(201)
    const presented = res.json() as Presented
    expect(presented.matchedHalalas).toBe(0)
    expect(presented.residualHalalas).toBe(30_000)

    const noAmount = await wizard({ paymentType: 'inbound', partnerId: c.partnerId })
    expect(noAmount.statusCode, noAmount.body).toBe(422)

    const other = await customer('AP Other Partner')
    const mine = await issueInvoice(c.id, 'AP On Account')
    const theirs = await issueInvoice(other.id, 'AP Other Partner')
    const mixed = await wizard({ paymentType: 'inbound', invoiceIds: [mine._id, theirs._id] })
    expect(mixed.statusCode, mixed.body).toBe(422)
    expect(mixed.json().error.messages).toEqual(expect.objectContaining({ en: expect.any(String), ar: expect.any(String) }))
  })

  it('refuses an invoice paid outbound (400) and a draft invoice (422)', async () => {
    const c = await customer('AP Wizard Refusals')
    const invoice = await issueInvoice(c.id, 'AP Wizard Refusals')
    const outbound = await wizard({ paymentType: 'outbound', invoiceIds: [invoice._id] })
    expect(outbound.statusCode, outbound.body).toBe(400)
    const draft = await call(
      'POST',
      '/invoices',
      await harness.token('owner'),
      { customerId: c.id, customerName: 'AP Wizard Refusals', dueDate: '2027-06-30', lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }] },
      key(),
    )
    const refused = await wizard({ paymentType: 'inbound', invoiceIds: [(draft.json() as { _id: string })._id] })
    expect(refused.statusCode, refused.body).toBe(422)
  })
})

describe('POST /accounting/payments/:id/cancel', () => {
  it('undoes the matches with a mirror entry, never an update of the posted one', async () => {
    const c = await customer('AP Cancel')
    const invoice = await issueInvoice(c.id, 'AP Cancel')
    const res = await wizard({ paymentType: 'inbound', invoiceIds: [invoice._id], method: 'Cash' })
    expect(res.statusCode, res.body).toBe(201)
    const presented = res.json() as Presented
    const before = await linesOf(presented.moveId!)
    const [entryBefore] = await rows<{ updated_at: unknown; version: number }>(sql`select updated_at, version from journal_entries where id = ${presented.moveId}`)

    const noKey = await call('POST', `/accounting/payments/${presented._id}/cancel`, await harness.token('accountant'), {})
    expect(noKey.statusCode, noKey.body).toBe(400)
    const advisor = await call('POST', `/accounting/payments/${presented._id}/cancel`, await harness.token('advisor'), {}, key())
    expect(advisor.statusCode, advisor.body).toBe(403)

    const canceled = await call('POST', `/accounting/payments/${presented._id}/cancel`, await harness.token('accountant'), {}, key())
    expect(canceled.statusCode, canceled.body).toBe(200)
    const after = canceled.json() as Presented
    expect(after.state).toBe('canceled')
    expect(after.reversalMoveId).toBeTruthy()

    const payment = await paymentById(presented._id)
    expect(payment.state).toBe('canceled')
    /* The posted entry's lines are as they were; only their mutable twins moved. */
    const linesAfter = await linesOf(presented.moveId!)
    expect(linesAfter.map((l) => [l.id, l.account_code, l.debit, l.credit])).toEqual(before.map((l) => [l.id, l.account_code, l.debit, l.credit]))
    const [entryAfter] = await rows<{ updated_at: unknown; version: number }>(sql`select updated_at, version from journal_entries where id = ${presented.moveId}`)
    expect(entryAfter).toEqual(entryBefore)

    const reversal = await linesOf(payment.reversal_move_id!)
    expect(reversal.map((l) => [l.account_code, l.debit, l.credit])).toEqual(before.map((l) => [l.account_code, l.credit, l.debit]))
    const [reversalEntry] = await rows<{ source: string; reversed_entry_id: string | null }>(sql`
      select source, reversed_entry_id from journal_entries where id = ${payment.reversal_move_id}`)
    expect(reversalEntry!.source).toBe('account_payment_cancel')
    expect(reversalEntry!.reversed_entry_id).toBe(presented.moveId)

    /* The invoice is open again, and the payment's receivable line is matched
     * with its reversal instead. */
    const twin = await twinOf(await invoiceEntry(invoice._id))
    expect(twin.payment_state).toBe('not_paid')
    expect(twin.residual).toBe(invoice.totalHalalas)
    expect(receivableOf(linesAfter).residual).toBe(0)
    expect(receivableOf(reversal).residual).toBe(0)

    expect(await invoiceColumns(invoice._id)).toEqual({ status: 'unpaid', paid_halalas: 0 })

    const twice = await call('POST', `/accounting/payments/${presented._id}/cancel`, await harness.token('accountant'), {}, key())
    expect(twice.statusCode, twice.body).toBe(409)
  })

  it('reopens an invoice the counter finished: part by the wizard, the rest at the counter, the wizard part cancelled', async () => {
    const c = await customer('AP Cancel Mixed')
    const invoice = await issueInvoice(c.id, 'AP Cancel Mixed')
    const res = await wizard({ paymentType: 'inbound', invoiceIds: [invoice._id], amountHalalas: 4_000, method: 'Cash' })
    expect(res.statusCode, res.body).toBe(201)
    await counterPay(invoice._id, invoice.totalHalalas - 4_000, 'Cash')
    expect(await invoiceColumns(invoice._id)).toEqual({ status: 'paid', paid_halalas: invoice.totalHalalas })
    expect((await twinOf(await invoiceEntry(invoice._id))).residual).toBe(0)

    const canceled = await call('POST', `/accounting/payments/${(res.json() as Presented)._id}/cancel`, await harness.token('accountant'), {}, key())
    expect(canceled.statusCode, canceled.body).toBe(200)
    /* The wizard's part is owed again, and the invoice says so in its own
     * columns: the counter can collect it. */
    const twin = await twinOf(await invoiceEntry(invoice._id))
    expect(twin.payment_state).toBe('partial')
    expect(twin.residual).toBe(4_000)
    expect(await invoiceColumns(invoice._id)).toEqual({ status: 'partial', paid_halalas: invoice.totalHalalas - 4_000 })
    await counterPay(invoice._id, 4_000, 'Cash')
    expect(await invoiceColumns(invoice._id)).toEqual({ status: 'paid', paid_halalas: invoice.totalHalalas })
    expect((await twinOf(await invoiceEntry(invoice._id))).payment_state).toBe('paid')
  })

  it('refuses to cancel a counter payment: it is corrected on its document', async () => {
    const c = await customer('AP Cancel Counter')
    const invoice = await issueInvoice(c.id, 'AP Cancel Counter')
    await counterPay(invoice._id, 1_000, 'Cash')
    const [payment] = await paymentsOfInvoice(invoice._id)
    const res = await call('POST', `/accounting/payments/${payment!.id}/cancel`, await harness.token('accountant'), {}, key())
    expect(res.statusCode, res.body).toBe(409)
    expect(res.json().error.messages.ar).toBeTruthy()
    expect((await paymentById(payment!.id)).state).toBe('paid')
  })
})

describe('GET /accounting/payments · the generic read-only collection', () => {
  it('lists and reads payments with an id and a version, and takes no generic write', async () => {
    const c = await customer('AP List')
    await wizard({ paymentType: 'inbound', partnerId: c.partnerId, amountHalalas: 1_200, method: 'Cash' })
    const token = await harness.token('accountant')
    const list = await call('GET', `/accounting/payments?filter[partnerId]=${c.partnerId}`, token)
    expect(list.statusCode, list.body).toBe(200)
    const found = (list.json() as { rows: Presented[] }).rows
    expect(found).toHaveLength(1)
    expect(typeof found[0]!._id).toBe('string')
    expect(typeof found[0]!._version).toBe('number')
    const detail = await call('GET', `/accounting/payments/${found[0]!._id}`, token)
    expect(detail.statusCode, detail.body).toBe(200)
    expect((detail.json() as Presented).amountHalalas).toBe(1_200)

    const patch = await call('PATCH', `/accounting/payments/${found[0]!._id}`, token, { memo: 'changed' })
    expect([404, 405]).toContain(patch.statusCode)
    const del = await call('DELETE', `/accounting/payments/${found[0]!._id}`, token)
    expect([404, 405]).toContain(del.statusCode)
  })

  it('serves nothing of another organization', async () => {
    const token = await harness.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const list = await call('GET', '/accounting/payments?pageSize=200', token)
    expect(list.statusCode, list.body).toBe(200)
    expect((list.json() as { rows: Presented[] }).rows.map((r) => r.partnerName)).not.toContain('AP List')
  })
})

/* The generic reversal route (`POST /accounting/journal-entries/:id/reverse`,
 * finance F2-07) is tested in `ledger.test.ts` on manual entries. These two
 * cases need a partner and a payment, which this file already builds, and they
 * are about what the route does to an entry some *other* code has already
 * reversed or has stamped with a counterparty. */
describe('the generic reversal route meets the payment and partner machinery', () => {
  it('refuses to reverse a payment entry that cancelling has already mirrored', async () => {
    const c = await customer('AP Reverse After Cancel')
    const invoice = await issueInvoice(c.id, 'AP Reverse After Cancel')
    const res = await wizard({ paymentType: 'inbound', invoiceIds: [invoice._id], method: 'Cash' })
    expect(res.statusCode, res.body).toBe(201)
    const presented = res.json() as Presented

    const canceled = await call('POST', `/accounting/payments/${presented._id}/cancel`, await harness.token('accountant'), {}, key())
    expect(canceled.statusCode, canceled.body).toBe(200)

    /* The cancel's mirror carries `source = 'account_payment_cancel'`, so the
     * pair the generic route would claim — ('reversal', move id) — is still
     * free in `journal_entries_source_uniq`. Nothing but the route's own read
     * of `reversed_entry_id` stands between this and a second credit for the
     * same money. */
    const again = await call(
      'POST',
      `/accounting/journal-entries/${presented.moveId}/reverse`,
      await harness.token('owner'),
      { reason: 'Reverse what cancelling already reversed' },
    )
    expect(again.statusCode, again.body).toBe(409)
    expect(again.body).toContain('already been reversed')

    /* And the ledger is where the cancel left it: one mirror, not two. */
    const [{ n }] = await rows<{ n: number }>(sql`
      select count(*)::int as n from journal_entries
       where reversed_entry_id = ${presented.moveId} and deleted_at is null`)
    expect(n).toBe(1)
  })

  it('carries the counterparty onto the mirror, header and lines alike', async () => {
    const c = await customer('AP Reverse Partner')
    const invoice = await issueInvoice(c.id, 'AP Reverse Partner')
    const entryId = await invoiceEntry(invoice._id)

    const reversed = await call(
      'POST',
      `/accounting/journal-entries/${entryId}/reverse`,
      await harness.token('owner'),
      { reason: 'Issued against the wrong customer' },
    )
    expect(reversed.statusCode, reversed.body).toBe(201)
    const mirrorId = (reversed.json() as { reversal: { _id: string } }).reversal._id

    const [header] = await rows<{ partner_id: string | null }>(sql`
      select partner_id from journal_entries where id = ${mirrorId}`)
    expect(header!.partner_id).toBe(c.partnerId)

    /* Every line that named the customer still names them. `on-account.ts`
     * finds a customer's open items by `journal_lines.partner_id`, so a
     * receivable reversed without it would stay open on the customer's
     * account while the account balance said it was cleared. */
    const original = await rows<{ account_code: string; partner_id: string | null }>(sql`
      select account_code, partner_id from journal_lines
       where journal_entry_id = ${entryId} and deleted_at is null order by sort`)
    const mirror = await rows<{ account_code: string; partner_id: string | null }>(sql`
      select account_code, partner_id from journal_lines
       where journal_entry_id = ${mirrorId} and deleted_at is null order by sort`)
    expect(mirror.map((l) => [l.account_code, l.partner_id])).toEqual(
      original.map((l) => [l.account_code, l.partner_id]),
    )
    expect(mirror.some((l) => l.partner_id === c.partnerId)).toBe(true)
  })
})
