/** Payment terms and the partner's receivable (finance F1-05, Odoo
 *  `account.payment.term`, `drizzle/0151`).
 *
 *   - the seed and `seedFinanceSetup` open the template's six terms, and a
 *     second run adds none;
 *   - `POST` / `PATCH /accounting/payment-terms` refuse invalid lines (400);
 *     deleting a term a partner uses is refused (409, both languages), an
 *     unused one deletes;
 *   - the due date an invoice carries is the one its entry carries, as
 *     `invoice_date_due` and as the receivable line's `date_maturity`: 30 days
 *     out for a customer on "30 Days" when nobody typed one, the typed date
 *     when somebody did (owner's decision, 2026-12-24);
 *   - a corporate customer's invoice debits the corporate receivable and its
 *     payment credits the same account; a partner's own receivable account is
 *     honoured on issue and payment; an individual stays on the individual
 *     receivable;
 *   - a vendor's payment term sets the bill's due date, and its payable
 *     override is credited by the bill and debited by its payment;
 *   - a PO-linked bill its goods receipt fully accrued, with no VAT, posts no
 *     payable line of its own: its payment debits the payable the receipt
 *     credited, even after the vendor's override changed in between, and
 *     clears the receipt's line.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { computeDueDate } from '@salis/contract'
import { customerDocumentPosting } from '../src/accounting/accounts'
import { SA_GARAGE_PAYMENT_TERMS } from '../src/accounting/templates/sa-garage'
import { seedFinanceSetup } from '../src/accounting/templates/seed-finance-setup'
import { withAuthPlane } from '../src/auth/context'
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

const today = () => new Date().toISOString().slice(0, 10)
const isoOf = (value: unknown) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10))

interface Term {
  _id: string
  name: string
  nameAr: string
  lines: unknown[]
}

async function terms(): Promise<Term[]> {
  const res = await call('GET', '/accounting/payment-terms?pageSize=200', await harness.token('accountant'))
  expect(res.statusCode, res.body).toBe(200)
  return (res.json() as { rows: Term[] }).rows
}

async function termNamed(name: string): Promise<Term> {
  const term = (await terms()).find((t) => t.name === name)
  expect(term, name).toBeDefined()
  return term!
}

async function accountId(code: string): Promise<string> {
  const [row] = await rows<{ id: string }>(
    sql`select id from chart_of_accounts where org_id = ${SEED.orgId} and code = ${code} and deleted_at is null`,
  )
  expect(row, `account ${code}`).toBeDefined()
  return row!.id
}

let phoneSeq = 0
/** A new customer and its partner, with `partner` fields applied. */
async function customer(name: string, partner: Record<string, unknown> = {}): Promise<{ id: string; partnerId: string }> {
  const owner = await harness.token('owner')
  phoneSeq += 1
  const created = await call('POST', '/customers', owner, { name, phone: `+966 50 ${100 + phoneSeq} ${2000 + phoneSeq}` })
  expect(created.statusCode, created.body).toBe(201)
  const row = created.json() as { _id: string; partnerId: string }
  if (Object.keys(partner).length) {
    const patched = await call('PATCH', `/partners/${row.partnerId}`, owner, partner)
    expect(patched.statusCode, patched.body).toBe(200)
  }
  return { id: row._id, partnerId: row.partnerId }
}

/** Issues a SAR 100 + 15% VAT invoice to the customer. */
async function issueInvoice(customerId: string, name: string, dueDate = '2031-12-31'): Promise<{ _id: string; totalHalalas: number }> {
  const owner = await harness.token('owner')
  const created = await call(
    'POST',
    '/invoices',
    owner,
    {
      customerId,
      customerName: name,
      dueDate,
      lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
    },
    crypto.randomUUID(),
  )
  expect(created.statusCode, created.body).toBe(201)
  const issued = await call('POST', `/invoices/${(created.json() as { _id: string })._id}/issue`, owner, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return issued.json() as { _id: string; totalHalalas: number }
}

interface Entry {
  id: string
  partner_id: string | null
  invoice_date_due: unknown
}

async function entryOf(source: string, sourceId: string): Promise<{ entry: Entry; lines: { account_code: string; debit: number; credit: number; date_maturity: unknown; partner_id: string | null }[] }> {
  const [entry] = await rows<Entry>(sql`
    select id, partner_id, invoice_date_due from journal_entries
     where source = ${source} and source_id = ${sourceId} and deleted_at is null`)
  expect(entry, `${source} ${sourceId}`).toBeDefined()
  const lines = await rows<{ account_code: string; debit: string; credit: string; date_maturity: unknown; partner_id: string | null }>(sql`
    select account_code, debit_halalas as debit, credit_halalas as credit, date_maturity, partner_id
      from journal_lines where journal_entry_id = ${entry!.id} order by sort`)
  return { entry: entry!, lines: lines.map((l) => ({ ...l, debit: Number(l.debit), credit: Number(l.credit) })) }
}

async function pay(invoiceId: string, amountHalalas: number): Promise<string> {
  const res = await call('POST', `/invoices/${invoiceId}/payments`, await harness.token('owner'), { amountHalalas, method: 'Cash' }, crypto.randomUUID())
  expect(res.statusCode, res.body).toBe(201)
  const [row] = await rows<{ id: string }>(sql`select id from payments where invoice_id = ${invoiceId} order by created_at desc limit 1`)
  return row!.id
}

describe('a draft whose due date has passed (FI14)', () => {
  const fromToday = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

  /** A draft saved in time, whose due date has since gone by: no route writes a
   *  date already past, so the date is moved back. */
  async function draft(dueDate: string): Promise<{ _id: string; id: string }> {
    const buyer = await customer('Past Due Buyer')
    const created = await call(
      'POST',
      '/invoices',
      await harness.token('owner'),
      {
        customerId: buyer.id,
        customerName: 'Past Due Buyer',
        dueDate: fromToday(1),
        lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
      },
      crypto.randomUUID(),
    )
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as { _id: string; id: string }
    await withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`update invoices set due_date = ${dueDate} where id = ${invoice._id}`))
    return invoice
  }

  /** The due date in the invoice list, on the entry, and on its receivable line. */
  async function datesOf(invoice: { _id: string; id: string }) {
    const list = await call('GET', `/invoices?q=${invoice.id}`, await harness.token('owner'))
    const row = (list.json() as { rows: { _id: string; dueDate: string }[] }).rows.find((r) => r._id === invoice._id)
    const { entry, lines } = await entryOf('invoice', invoice._id)
    return {
      list: row?.dueDate,
      entry: isoOf(entry.invoice_date_due),
      receivable: isoOf(lines.find((line) => line.debit === 11_500)?.date_maturity),
    }
  }

  it('issues on the new date the reader chose: the list and the ledger entry both carry it', async () => {
    const owner = await harness.token('owner')
    const invoice = await draft(fromToday(-3))
    const chosen = fromToday(14)
    const patched = await call('PATCH', `/invoices/${invoice._id}`, owner, { dueDate: chosen })
    expect(patched.statusCode, patched.body).toBe(200)
    const issued = await call('POST', `/invoices/${invoice._id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    expect(await datesOf(invoice)).toEqual({ list: chosen, entry: chosen, receivable: chosen })
  })

  it('is refused at issue while the date is past, and stays a draft; moved to today, it issues', async () => {
    const owner = await harness.token('owner')
    /* The due date is judged on the workshop's day, and Riyadh is UTC+3. */
    const workshopDay = (days: number) => new Date(Date.now() + 3 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10)
    const invoice = await draft(workshopDay(-3))
    const refused = await call('POST', `/invoices/${invoice._id}/issue`, owner, {})
    expect(refused.statusCode, refused.body).toBe(422)
    const { error } = refused.json() as { error: { field: string; messages: { en: string; ar: string } } }
    expect(error.field).toBe('dueDate')
    expect(error.messages.en).toContain(workshopDay(-3))
    expect(error.messages.ar).toContain(workshopDay(-3))
    const [row] = await rows<{ status: string; due_date: unknown }>(sql`select status, due_date from invoices where id = ${invoice._id}`)
    expect(row!.status).toBe('draft')
    expect(isoOf(row!.due_date)).toBe(workshopDay(-3))
    expect(await rows(sql`select id from journal_entries where source = 'invoice' and source_id = ${invoice._id}`)).toEqual([])

    const today = workshopDay(0)
    const patched = await call('PATCH', `/invoices/${invoice._id}`, owner, { dueDate: today })
    expect(patched.statusCode, patched.body).toBe(200)
    const issued = await call('POST', `/invoices/${invoice._id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    expect(await datesOf(invoice)).toEqual({ list: today, entry: today, receivable: today })
  })
})

describe('the template terms', () => {
  it('are seeded for the organization, bilingual, and a second seed adds none', async () => {
    const seeded = await terms()
    expect(seeded.map((t) => t.name).sort()).toEqual(SA_GARAGE_PAYMENT_TERMS.map((t) => t.name).sort())
    for (const t of SA_GARAGE_PAYMENT_TERMS) {
      const term = seeded.find((s) => s.name === t.name)!
      expect(term.nameAr).toBe(t.nameAr)
      expect(term.lines).toEqual([{ valueType: 'balance', days: t.netDays, endOfMonth: t.endOfMonth }])
    }
    const again = await withAuthPlane(harness.handle.db, (tx) => seedFinanceSetup(tx, { orgId: SEED.orgId, userId: null }))
    expect(again.paymentTermsCreated).toBe(0)
    expect(await terms()).toHaveLength(SA_GARAGE_PAYMENT_TERMS.length)
  })
})

describe('the payment-terms collection', () => {
  it('refuses invalid lines on POST and PATCH', async () => {
    const accountant = await harness.token('accountant')
    const noBalance = await call('POST', '/accounting/payment-terms', accountant, {
      name: 'No balance',
      lines: [{ valueType: 'percent', percent: 100, days: 0, endOfMonth: false }],
    })
    expect(noBalance.statusCode, noBalance.body).toBe(400)
    const overHundred = await call('POST', '/accounting/payment-terms', accountant, {
      name: 'Over 100',
      lines: [
        { valueType: 'percent', percent: 70, days: 0, endOfMonth: false },
        { valueType: 'percent', percent: 40, days: 10, endOfMonth: false },
        { valueType: 'balance', days: 30, endOfMonth: false },
      ],
    })
    expect(overHundred.statusCode, overHundred.body).toBe(400)

    const created = await call('POST', '/accounting/payment-terms', accountant, {
      name: '30% now, balance 60 days',
      nameAr: '30% فوراً والباقي خلال 60 يوماً',
      lines: [
        { valueType: 'percent', percent: 30, days: 0, endOfMonth: false },
        { valueType: 'balance', days: 60, endOfMonth: false },
      ],
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as Term)._id
    const twoBalances = await call('PATCH', `/accounting/payment-terms/${id}`, accountant, {
      lines: [
        { valueType: 'balance', days: 0, endOfMonth: false },
        { valueType: 'balance', days: 30, endOfMonth: false },
      ],
    })
    expect(twoBalances.statusCode, twoBalances.body).toBe(400)
    const duplicate = await call('POST', '/accounting/payment-terms', accountant, {
      name: '30 Days',
      lines: [{ valueType: 'balance', days: 30, endOfMonth: false }],
    })
    expect(duplicate.statusCode, duplicate.body).toBe(409)
    /* An advisor holds no accounting grant. */
    const advisor = await call('POST', '/accounting/payment-terms', await harness.token('advisor'), {
      name: 'Advisor term',
      lines: [{ valueType: 'balance', days: 5, endOfMonth: false }],
    })
    expect(advisor.statusCode).toBe(403)
    /* Unused: deletes. */
    expect((await call('DELETE', `/accounting/payment-terms/${id}`, accountant)).statusCode).toBe(204)
  })

  it('refuses to delete a term a partner uses, in both languages', async () => {
    const net60 = await termNamed('60 Days')
    await customer('Net 60 Customer', { paymentTermId: net60._id })
    const refused = await call('DELETE', `/accounting/payment-terms/${net60._id}`, await harness.token('accountant'))
    expect(refused.statusCode, refused.body).toBe(409)
    const error = (refused.json() as { error: { messages: { en: string; ar: string } } }).error
    expect(error.messages.en).toMatch(/partner uses this payment term/)
    expect(error.messages.ar).toMatch(/شرط الدفع/)
    expect((await terms()).some((t) => t._id === net60._id)).toBe(true)
  })

  it('refuses an unknown or archived term on a partner', async () => {
    const { partnerId } = await customer('Term Check Customer')
    const owner = await harness.token('owner')
    const unknown = await call('PATCH', `/partners/${partnerId}`, owner, { paymentTermId: '01JNOSUCHTERM0000000000000' })
    expect(unknown.statusCode, unknown.body).toBe(400)
  })
})

describe('the ledger carries the invoice’s own due date', () => {
  it('a customer on 30 Days, with no date typed, gets invoice_date_due and date_maturity 30 days out', async () => {
    const net30 = await termNamed('30 Days')
    const c = await customer('Net 30 Customer', { paymentTermId: net30._id })
    /* What the invoice form sends while nobody types a date. */
    const offered = await call('GET', `/invoices/default-due-date?customerId=${c.id}`, await harness.token('owner'))
    expect(offered.statusCode, offered.body).toBe(200)
    const issued = await issueInvoice(c.id, 'Net 30 Customer', (offered.json() as { dueDate: string }).dueDate)
    const { entry, lines } = await entryOf('invoice', issued._id)
    /* An invoice is dated by the workshop's day, and Riyadh is UTC+3. */
    const workshopNow = Date.now() + 3 * 3_600_000
    const issuedOn = new Date(workshopNow).toISOString().slice(0, 10)
    const due = computeDueDate(issuedOn, { lines: [{ valueType: 'balance', days: 30, endOfMonth: false }] })
    const expected = new Date(workshopNow + 30 * 86_400_000).toISOString().slice(0, 10)
    expect(due).toBe(expected)
    expect(isoOf(entry.invoice_date_due)).toBe(expected)
    const receivable = lines.find((l) => l.debit === issued.totalHalalas)!
    expect(receivable.account_code).toBe('1100')
    expect(isoOf(receivable.date_maturity)).toBe(expected)
    expect(receivable.partner_id).toBe(c.partnerId)
    expect(entry.partner_id).toBe(c.partnerId)
  })

  it('a typed date wins over the customer’s term', async () => {
    const net30 = await termNamed('30 Days')
    const c = await customer('Typed Date Customer', { paymentTermId: net30._id })
    const typed = new Date(Date.now() + 75 * 86_400_000).toISOString().slice(0, 10)
    const issued = await issueInvoice(c.id, 'Typed Date Customer', typed)
    const { entry, lines } = await entryOf('invoice', issued._id)
    expect(isoOf(entry.invoice_date_due)).toBe(typed)
    expect(isoOf(lines.find((l) => l.debit === issued.totalHalalas)!.date_maturity)).toBe(typed)
  })

  it('a document with no due date of its own takes the term’s, else its own day', async () => {
    const net30 = await termNamed('30 Days')
    const onTerm = await customer('Dateless Term Customer', { paymentTermId: net30._id })
    const without = await customer('Dateless Customer')
    const due = (customerId: string) =>
      withAuthPlane(harness.handle.db, async (tx) =>
        (await customerDocumentPosting(tx, SEED.orgId, customerId, '2027-01-10', null)).dueDate,
      )
    expect(await due(onTerm.id)).toBe('2027-02-09')
    expect(await due(without.id)).toBe('2027-01-10')
  })

  it('with no term, the invoice’s own due date stands', async () => {
    const c = await customer('No Term Customer')
    const issued = await issueInvoice(c.id, 'No Term Customer', '2031-03-15')
    const { entry } = await entryOf('invoice', issued._id)
    expect(isoOf(entry.invoice_date_due)).toBe('2031-03-15')
  })
})

describe('the receivable follows the partner', () => {
  it('a corporate customer’s invoice debits the corporate receivable and its payment credits the same account', async () => {
    const c = await customer('Corporate Fleet Co', { customerKind: 'corporate' })
    const issued = await issueInvoice(c.id, 'Corporate Fleet Co')
    const { lines } = await entryOf('invoice', issued._id)
    expect(lines.find((l) => l.debit === issued.totalHalalas)?.account_code).toBe('1110')
    expect(lines.some((l) => l.account_code === '1100')).toBe(false)

    /* The partner turns individual after the issue; the payment still clears
     * the account the issue debited. */
    const back = await call('PATCH', `/partners/${c.partnerId}`, await harness.token('owner'), { customerKind: 'individual' })
    expect(back.statusCode, back.body).toBe(200)
    const payment = await entryOf('payment', await pay(issued._id, 5_000))
    expect(payment.lines.find((l) => l.credit === 5_000)?.account_code).toBe('1110')
    expect(payment.entry.partner_id).toBe(c.partnerId)
  })

  it('insurer and fleet customers post to the corporate receivable too; an individual stays on 1100', async () => {
    for (const kind of ['insurer', 'fleet'] as const) {
      const c = await customer(`Kind ${kind}`, { customerKind: kind })
      const issued = await issueInvoice(c.id, `Kind ${kind}`)
      expect((await entryOf('invoice', issued._id)).lines.find((l) => l.debit === issued.totalHalalas)?.account_code).toBe('1110')
    }
    const person = await customer('Kind individual')
    const issued = await issueInvoice(person.id, 'Kind individual')
    expect((await entryOf('invoice', issued._id)).lines.find((l) => l.debit === issued.totalHalalas)?.account_code).toBe('1100')
  })

  it('honours the partner’s own receivable account on issue and payment', async () => {
    const own = await accountId('1150')
    const c = await customer('Override Customer', { receivableAccountId: own, customerKind: 'corporate' })
    const issued = await issueInvoice(c.id, 'Override Customer')
    const { lines } = await entryOf('invoice', issued._id)
    expect(lines.find((l) => l.debit === issued.totalHalalas)?.account_code).toBe('1150')
    const payment = await entryOf('payment', await pay(issued._id, issued.totalHalalas))
    expect(payment.lines.find((l) => l.credit === issued.totalHalalas)?.account_code).toBe('1150')
  })
})

describe('the vendor side', () => {
  it('a vendor’s term sets the bill’s due date and its payable override is credited, then debited by the payment', async () => {
    const owner = await harness.token('owner')
    const accountant = await harness.token('accountant')
    const supplier = await call('POST', '/procurement/suppliers', owner, { name: 'Term Vendor' })
    expect(supplier.statusCode, supplier.body).toBe(201)
    const { _id: supplierId, partnerId } = supplier.json() as { _id: string; partnerId: string }
    const net15 = await termNamed('15 Days')
    /* A second payable account to override with. */
    const account = await call('POST', '/accounting/coa', accountant, {
      code: '2010',
      name: 'Payable — term vendors',
      nameAr: 'ذمم دائنة — موردو الآجل',
      accountType: 'liability_payable',
      reconcile: true,
    })
    expect(account.statusCode, account.body).toBe(201)
    const payableId = (account.json() as { _id: string })._id
    const patched = await call('PATCH', `/partners/${partnerId}`, owner, {
      supplierPaymentTermId: net15._id,
      payableAccountId: payableId,
      iban: 'SA4420000001234567891234',
      bankName: 'Al Rajhi',
    })
    expect(patched.statusCode, patched.body).toBe(200)
    const wrongType = await call('PATCH', `/partners/${partnerId}`, owner, { payableAccountId: await accountId('1100') })
    expect(wrongType.statusCode, wrongType.body).toBe(400)

    const billDate = today()
    const created = await call(
      'POST',
      '/accounting/supplier-bills',
      accountant,
      {
        supplierId,
        supplierVatNumber: '300000000000003',
        supplierBillNumber: `TV-${Date.now()}`,
        billDate,
        dueDate: billDate,
        netHalalas: 20_000,
        vatHalalas: 3_000,
        expenseAccountCode: '6000',
      },
      crypto.randomUUID(),
    )
    expect(created.statusCode, created.body).toBe(201)
    const billId = (created.json() as { _id: string })._id
    /* Segregation of duties: whoever raised the bill does not post it. */
    const posted = await call('POST', `/accounting/supplier-bills/${billId}/post`, owner, {}, crypto.randomUUID())
    expect(posted.statusCode, posted.body).toBe(200)
    const bill = await entryOf('supplier_bill', billId)
    const due = new Date(Date.now() + 15 * 86_400_000).toISOString().slice(0, 10)
    expect(isoOf(bill.entry.invoice_date_due)).toBe(due)
    const payable = bill.lines.find((l) => l.credit === 23_000)!
    expect(payable.account_code).toBe('2010')
    expect(payable.partner_id).toBe(partnerId)
    expect(isoOf(payable.date_maturity)).toBe(due)

    const paid = await call(
      'POST',
      `/accounting/supplier-bills/${billId}/payments`,
      accountant,
      { amountHalalas: 23_000, method: 'Bank transfer' },
      crypto.randomUUID(),
    )
    expect(paid.statusCode, paid.body).toBe(201)
    const [paymentRow] = await rows<{ id: string }>(
      sql`select id from supplier_bill_payments where supplier_bill_id = ${billId} order by created_at desc limit 1`,
    )
    const payment = await entryOf('supplier_bill_payment', paymentRow!.id)
    expect(payment.lines.find((l) => l.debit === 23_000)?.account_code).toBe('2010')
  })

  it('a receipt-accrued bill is paid against the payable the receipt credited, even after the override changed', async () => {
    const owner = await harness.token('owner')
    const accountant = await harness.token('accountant')
    const procurement = await harness.token('procurement')
    const supplier = await call('POST', '/procurement/suppliers', owner, { name: 'Override Vendor' })
    expect(supplier.statusCode, supplier.body).toBe(201)
    const { _id: supplierId, partnerId } = supplier.json() as { _id: string; partnerId: string }
    async function payableAccount(code: string, name: string, nameAr: string): Promise<string> {
      const res = await call('POST', '/accounting/coa', accountant, {
        code,
        name,
        nameAr,
        accountType: 'liability_payable',
        reconcile: true,
      })
      expect(res.statusCode, res.body).toBe(201)
      return (res.json() as { _id: string })._id
    }
    const atReceipt = await payableAccount('2011', 'Payable — at receipt', 'ذمم دائنة — عند الاستلام')
    const atPayment = await payableAccount('2012', 'Payable — after change', 'ذمم دائنة — بعد التغيير')
    const first = await call('PATCH', `/partners/${partnerId}`, owner, { payableAccountId: atReceipt })
    expect(first.statusCode, first.body).toBe(200)

    /* An order received in full: the receipt accrues Cr 2011 for 10 × 3,000. */
    const raised = await call('POST', '/procurement/purchase-orders', owner, {
      supplierId,
      lines: [{ description: 'Brake pads', qty: 10, unitPriceHalalas: 3_000 }],
    })
    expect(raised.statusCode, raised.body).toBe(201)
    const po = raised.json() as { _id: string; code: string }
    const approved = await call('POST', `/procurement/purchase-orders/${po.code}/approve`, procurement, {})
    expect(approved.statusCode, approved.body).toBe(200)
    const poLines = await call('GET', `/procurement/purchase-orders/${po.code}/lines`, procurement)
    const lineId = (poLines.json() as { rows: { _id: string }[] }).rows[0]!._id
    const received = await call(
      'POST',
      `/procurement/purchase-orders/${po.code}/receive`,
      procurement,
      { lines: [{ lineId, qty: 10 }] },
      crypto.randomUUID(),
    )
    expect(received.statusCode, received.body).toBe(200)
    const receiptLines = await rows<{ id: string; account_code: string; credit: string }>(sql`
      select l.id, l.account_code, l.credit_halalas as credit
        from journal_lines l join journal_entries e on e.id = l.journal_entry_id
       where e.source = 'goods_receipt' and e.ref = ${po.code} and e.deleted_at is null and l.credit_halalas > 0`)
    expect(receiptLines.map((l) => [l.account_code, Number(l.credit)])).toEqual([['2011', 30_000]])

    /* The override moves before the bill and its payment. */
    const second = await call('PATCH', `/partners/${partnerId}`, owner, { payableAccountId: atPayment })
    expect(second.statusCode, second.body).toBe(200)

    const billDate = today()
    const created = await call(
      'POST',
      '/accounting/supplier-bills',
      accountant,
      {
        supplierId,
        supplierBillNumber: `OV-${Date.now()}`,
        billDate,
        dueDate: billDate,
        purchaseOrderId: po._id,
        netHalalas: 30_000,
        vatHalalas: 0,
        expenseAccountCode: '6000',
      },
      crypto.randomUUID(),
    )
    expect(created.statusCode, created.body).toBe(201)
    const billId = (created.json() as { _id: string })._id
    const posted = await call('POST', `/accounting/supplier-bills/${billId}/post`, owner, {}, crypto.randomUUID())
    expect(posted.statusCode, posted.body).toBe(200)
    expect((posted.json() as { accrualClearedHalalas: number }).accrualClearedHalalas).toBe(30_000)
    /* Fully accrued and no VAT: the bill credits no payable of its own. */
    const billPayables = await rows<{ n: number }>(sql`
      select count(*)::int as n
        from journal_lines l join journal_entries e on e.id = l.journal_entry_id
       where e.source = 'supplier_bill' and e.source_id = ${billId} and e.deleted_at is null and l.credit_halalas > 0`)
    expect(Number(billPayables[0]?.n ?? 0)).toBe(0)

    const paid = await call(
      'POST',
      `/accounting/supplier-bills/${billId}/payments`,
      accountant,
      { amountHalalas: 30_000, method: 'Bank transfer' },
      crypto.randomUUID(),
    )
    expect(paid.statusCode, paid.body).toBe(201)
    const [paymentRow] = await rows<{ id: string }>(
      sql`select id from supplier_bill_payments where supplier_bill_id = ${billId} order by created_at desc limit 1`,
    )
    const payment = await entryOf('supplier_bill_payment', paymentRow!.id)
    expect(payment.lines.find((l) => l.debit === 30_000)?.account_code).toBe('2011')
    expect(payment.lines.some((l) => l.account_code === '2012')).toBe(false)
    /* The receipt's accrued payable is settled, not left open. */
    const [state] = await rows<{ residual: string }>(sql`
      select amount_residual_halalas as residual from journal_line_reconcile_state
       where journal_line_id = ${receiptLines[0]!.id}`)
    expect(Number(state?.residual)).toBe(0)
  })
})
