/** S3-T4 — credit notes and refunds, over HTTP against PostgreSQL.
 *
 *  `PATCH /invoices/:id` told users to "raise a credit note instead" and no
 *  route existed; `checkRefund` had no caller. These cases pin what now
 *  exists: partial and full credits priced from the invoice's own figures,
 *  over-credit refused (including by two competing drafts, and concurrently),
 *  the GL reversal balanced and on the right accounts, the refund liability
 *  and its idempotent payout, the approval ceilings, and tenant isolation.
 *
 *  Every ledger and money figure is read back out of PostgreSQL on the auth
 *  plane (as `ledger-posting.test.ts` does), not from the response.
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

const freshKey = (prefix: string) => `${prefix}-${crypto.randomUUID()}`

function post(url: string, bearer: string, body: unknown, key?: string) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      'content-type': 'application/json',
      ...(key === undefined ? {} : { 'idempotency-key': key }),
    },
    payload: (body ?? {}) as Record<string, unknown>,
  })
}

function get(url: string, bearer: string) {
  return harness.app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function accountBalance(code: string): Promise<number> {
  const [row] = await rows<{ balance_halalas: string }>(
    sql`select balance_halalas from chart_of_accounts where code = ${code} and org_id = ${SEED.orgId} and deleted_at is null`,
  )
  return Number(row?.balance_halalas ?? 0)
}

interface Entry {
  id: string
  lines: Map<string, { debit: number; credit: number }>
  debit: number
  credit: number
}

async function entriesFor(source: string, sourceId: string): Promise<Entry[]> {
  const heads = await rows<{ id: string; debit_halalas: string; credit_halalas: string }>(
    sql`select id, debit_halalas, credit_halalas from journal_entries
         where source = ${source} and source_id = ${sourceId} and deleted_at is null`,
  )
  const out: Entry[] = []
  for (const head of heads) {
    const lines = await rows<{ account_code: string; debit_halalas: string; credit_halalas: string }>(
      sql`select account_code, debit_halalas, credit_halalas from journal_lines where journal_entry_id = ${head.id}`,
    )
    out.push({
      id: head.id,
      debit: Number(head.debit_halalas),
      credit: Number(head.credit_halalas),
      /* F1-06: a document posts one income line per document line, so several lines can share an account. */
      lines: lines.reduce((acc, l) => {
        const prev = acc.get(l.account_code) ?? { debit: 0, credit: 0 }
        acc.set(l.account_code, { debit: prev.debit + Number(l.debit_halalas), credit: prev.credit + Number(l.credit_halalas) })
        return acc
      }, new Map<string, { debit: number; credit: number }>()),
    })
  }
  return out
}

async function creditEntriesForInvoice(invoiceId: string): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n from journal_entries
         where source = 'credit_note'
           and source_id in (select id from credit_notes where invoice_id = ${invoiceId})`,
  )
  return Number(row?.n ?? 0)
}

async function invoiceRow(id: string) {
  const [row] = await rows<{
    status: string
    total_halalas: string
    paid_halalas: string
    credited_halalas: string
    credit_applied_halalas: string
  }>(sql`select status, total_halalas, paid_halalas, credited_halalas, credit_applied_halalas from invoices where id = ${id}`)
  return {
    status: row!.status,
    total: Number(row!.total_halalas),
    paid: Number(row!.paid_halalas),
    credited: Number(row!.credited_halalas),
    creditApplied: Number(row!.credit_applied_halalas),
  }
}

interface InvoiceWire {
  _id: string
  code: string
  status: string
  subtotalHalalas: number
  discountHalalas: number
  taxHalalas: number
  totalHalalas: number
  balanceHalalas: number
  creditedHalalas: number
}

interface CreditNoteWire {
  _id: string
  code: string
  status: string
  subtotalHalalas: number
  discountHalalas: number
  taxHalalas: number
  totalHalalas: number
  appliedToReceivableHalalas: number
  refundableHalalas: number
  refundedHalalas: number
  refundBalanceHalalas: number
  zatca: { documentTypeCode: number; billingReference: string; reasonCode: string; reason: string }
  lines: { invoiceLineId: string; qty: number }[]
}

const DEFAULT_LINES = [
  { description: 'Brake pads', kind: 'part', qty: 3, unitPriceHalalas: 3333 },
  { description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 1001 },
]

/** An issued invoice (owner by default: unlimited ceiling) and its lines. */
async function issuedInvoice(
  opts: { lines?: unknown[]; discountHalalas?: number; bearer?: string; customerId?: string } = {},
): Promise<{ invoice: InvoiceWire; lineIds: string[] }> {
  const bearer = opts.bearer ?? (await harness.token('owner'))
  const created = await post(
    '/invoices',
    bearer,
    {
      customerName: 'Credit Test Customer',
      ...(opts.customerId ? { customerId: opts.customerId } : {}),
      dueDate: '2026-12-31',
      lines: opts.lines ?? DEFAULT_LINES,
      discountHalalas: opts.discountHalalas ?? 500,
    },
    freshKey('inv'),
  )
  expect(created.statusCode, created.body).toBe(201)
  const draft = created.json() as InvoiceWire
  const issued = await post(`/invoices/${draft._id}/issue`, bearer, {})
  expect(issued.statusCode, issued.body).toBe(200)
  const lines = await get(`/invoices/${draft._id}/lines`, bearer)
  const lineIds = (lines.json() as { rows: { _id: string }[] }).rows.map((r) => r._id)
  /* The invoice presenter carries the INV code as `id`. */
  const body = issued.json() as InvoiceWire & { id: string }
  return { invoice: { ...body, code: body.id }, lineIds }
}

async function pay(invoiceId: string, amountHalalas: number) {
  const owner = await harness.token('owner')
  const res = await post(`/invoices/${invoiceId}/payments`, owner, { amountHalalas, method: 'Cash' }, freshKey('pay'))
  expect(res.statusCode, res.body).toBe(201)
}

async function draftCredit(invoiceId: string, body: Record<string, unknown> = {}, bearer?: string) {
  return post(
    `/invoices/${invoiceId}/credit-notes`,
    bearer ?? (await harness.token('accountant')),
    { reasonCode: 'returned', reason: 'Customer returned the part', ...body },
  )
}

describe('partial and full credit on an unpaid invoice', () => {
  it('a partial credit reduces the balance, keeps the status, and posts the reversal', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, lineIds } = await issuedInvoice()
    expect(invoice.totalHalalas).toBe(12075)

    const before = {
      ar: await accountBalance('1100'),
      revenue: await accountBalance('4100'),
      vat: await accountBalance('2100'),
    }

    const created = await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[0], qty: 1 }] }, accountant)
    expect(created.statusCode, created.body).toBe(201)
    const draft = created.json() as CreditNoteWire
    expect(draft.status).toBe('draft')
    expect(draft.code).toMatch(/^CN-\d{4}-\d{4}$/)
    expect(draft.zatca.documentTypeCode).toBe(381)
    expect(draft.zatca.billingReference).toBe(invoice.code)
    /* The worked vector: 1 × 33.33 of an 11000/500/1575 invoice. */
    expect(draft.totalHalalas).toBe(3658)
    expect(draft.taxHalalas).toBe(477)

    const issued = await post(`/credit-notes/${draft._id}/issue`, accountant, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const cn = issued.json() as CreditNoteWire
    expect(cn.status).toBe('issued')
    expect(cn.appliedToReceivableHalalas).toBe(3658)
    expect(cn.refundableHalalas).toBe(0)

    const read = await get(`/invoices/${invoice._id}`, accountant)
    const after = read.json() as InvoiceWire
    expect(after.status).toBe('unpaid')
    expect(after.creditedHalalas).toBe(3658)
    expect(after.balanceHalalas).toBe(12075 - 3658)

    const db = await invoiceRow(invoice._id)
    expect(db).toMatchObject({ status: 'unpaid', credited: 3658, creditApplied: 3658 })

    const [entry, ...extra] = await entriesFor('credit_note', cn._id)
    expect(extra).toHaveLength(0)
    expect(entry!.debit).toBe(entry!.credit)
    /* The credited line is a part line, so its income reverses on the parts account (F1-06 per-line posting). */
    expect(entry!.lines.get('4100')).toEqual({ debit: 3333, credit: 0 })
    /* The invoice discount's share of that line reverses on the discount account: 3333 − 152 = 3181 net. */
    expect(entry!.lines.get('4900')).toEqual({ debit: 0, credit: 152 })
    expect(entry!.lines.get('2100')).toEqual({ debit: 477, credit: 0 })
    expect(entry!.lines.get('1100')).toEqual({ debit: 0, credit: 3658 })
    expect(entry!.lines.has('2300')).toBe(false)

    expect(await accountBalance('1100')).toBe(before.ar - 3658)
    expect(await accountBalance('4100')).toBe(before.revenue - 3333)
    expect(await accountBalance('2100')).toBe(before.vat - 477)

    const audit = await rows<{ action: string; entity: string }>(
      sql`select action, entity from audit_log
           where (entity = 'credit_note' and entity_id = ${cn._id})
              or (entity = 'invoice' and entity_id = ${invoice._id} and action = 'transition')`,
    )
    const actions = audit.map((a) => `${a.entity}:${a.action}`).sort()
    expect(actions).toEqual(['credit_note:create', 'credit_note:issue', 'invoice:transition'])
  })

  it('a full credit (no lines = everything) makes the invoice credited and closes it', async () => {
    const accountant = await harness.token('accountant')
    const { invoice } = await issuedInvoice()

    const created = await draftCredit(invoice._id, { reasonCode: 'cancellation', reason: 'Supply cancelled' })
    expect(created.statusCode, created.body).toBe(201)
    const cn = created.json() as CreditNoteWire
    expect(cn.totalHalalas).toBe(invoice.totalHalalas)
    expect(cn.taxHalalas).toBe(invoice.taxHalalas)
    expect(cn.lines).toHaveLength(2)

    const issued = await post(`/credit-notes/${cn._id}/issue`, accountant, {})
    expect(issued.statusCode, issued.body).toBe(200)

    const after = (await get(`/invoices/${invoice._id}`, accountant)).json() as InvoiceWire
    expect(after.status).toBe('credited')
    expect(after.balanceHalalas).toBe(0)

    const payment = await post(
      `/invoices/${invoice._id}/payments`,
      await harness.token('owner'),
      { amountHalalas: 100, method: 'Cash' },
      freshKey('pay'),
    )
    expect(payment.statusCode).toBe(422)

    const again = await draftCredit(invoice._id)
    expect(again.statusCode).toBe(422)
    expect(again.json().error.message).toMatch(/fully credited/)

    const summary = await get(`/invoices/${invoice._id}/credit-notes`, accountant)
    expect(summary.statusCode, summary.body).toBe(200)
    const body = summary.json() as {
      rows: CreditNoteWire[]
      creditable: { remainingCreditableHalalas: number; balanceHalalas: number; lines: { remainingQty: number }[] }
    }
    expect(body.rows).toHaveLength(1)
    expect(body.creditable.remainingCreditableHalalas).toBe(0)
    expect(body.creditable.balanceHalalas).toBe(0)
    expect(body.creditable.lines.every((l) => l.remainingQty === 0)).toBe(true)
  })

  it('successive partial credits sum to the invoice exactly and then refuse more', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, lineIds } = await issuedInvoice()
    const totals: number[] = []
    for (const lines of [
      [{ invoiceLineId: lineIds[0], qty: 1 }],
      [{ invoiceLineId: lineIds[0], qty: 2 }],
      [{ invoiceLineId: lineIds[1], qty: 1 }],
    ]) {
      const created = await draftCredit(invoice._id, { lines })
      expect(created.statusCode, created.body).toBe(201)
      const issued = await post(`/credit-notes/${(created.json() as CreditNoteWire)._id}/issue`, accountant, {})
      expect(issued.statusCode, issued.body).toBe(200)
      totals.push((issued.json() as CreditNoteWire).totalHalalas)
    }
    expect(totals).toEqual([3658, 7318, 1099])
    const db = await invoiceRow(invoice._id)
    expect(db.credited).toBe(db.total)
    expect(db.status).toBe('credited')
  })
})

describe('over-credit is refused', () => {
  it('refuses more than the remaining quantity, a foreign line, a duplicate line, and an unissued invoice', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, lineIds } = await issuedInvoice()
    const { lineIds: otherLines } = await issuedInvoice()

    const first = await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[0], qty: 2 }] })
    expect(first.statusCode).toBe(201)
    expect((await post(`/credit-notes/${(first.json() as CreditNoteWire)._id}/issue`, accountant, {})).statusCode).toBe(200)

    const over = await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[0], qty: 1.001 }] })
    expect(over.statusCode).toBe(422)
    expect(over.json().error.field).toBe('lines.0.qty')
    expect(over.json().error.message).toMatch(/1 left to credit/)

    const foreign = await draftCredit(invoice._id, { lines: [{ invoiceLineId: otherLines[0], qty: 1 }] })
    expect(foreign.statusCode).toBe(400)
    expect(foreign.json().error.field).toBe('lines.0.invoiceLineId')

    const duplicate = await draftCredit(invoice._id, {
      lines: [
        { invoiceLineId: lineIds[1], qty: 0.5 },
        { invoiceLineId: lineIds[1], qty: 0.5 },
      ],
    })
    expect(duplicate.statusCode).toBe(400)

    const noReason = await draftCredit(invoice._id, { reason: '' })
    expect(noReason.statusCode).toBe(400)

    /* A draft invoice cannot be credited — it is edited or cancelled. */
    const owner = await harness.token('owner')
    const draftInv = await post(
      '/invoices',
      owner,
      { customerName: 'Draft', dueDate: '2026-12-31', lines: DEFAULT_LINES },
      freshKey('inv'),
    )
    const onDraft = await draftCredit((draftInv.json() as InvoiceWire)._id)
    expect(onDraft.statusCode).toBe(422)
    expect(onDraft.json().error.message).toMatch(/Only an issued invoice/)

    /* Only the first note (2 × L1, credited first: 6666 − 303 + 954) issued;
     * every refusal above wrote nothing. */
    const db = await invoiceRow(invoice._id)
    expect(db.credited).toBe(7317)
  })

  it('two drafts each for the full quantity: the first issues, the second is refused', async () => {
    const accountant = await harness.token('accountant')
    const { invoice } = await issuedInvoice()
    const a = (await draftCredit(invoice._id)).json() as CreditNoteWire
    const b = (await draftCredit(invoice._id)).json() as CreditNoteWire
    expect(a.totalHalalas).toBe(invoice.totalHalalas)
    expect(b.totalHalalas).toBe(invoice.totalHalalas)

    expect((await post(`/credit-notes/${a._id}/issue`, accountant, {})).statusCode).toBe(200)
    const second = await post(`/credit-notes/${b._id}/issue`, accountant, {})
    expect(second.statusCode).toBe(422)

    const db = await invoiceRow(invoice._id)
    expect(db.credited).toBe(db.total)
    expect(await creditEntriesForInvoice(invoice._id)).toBe(1)
    const [bRow] = await rows<{ status: string }>(sql`select status from credit_notes where id = ${b._id}`)
    expect(bRow!.status).toBe('draft')
  })

  it('issued concurrently: exactly one 200 and one 422, one journal entry', async () => {
    const accountant = await harness.token('accountant')
    const { invoice } = await issuedInvoice()
    const a = (await draftCredit(invoice._id)).json() as CreditNoteWire
    const b = (await draftCredit(invoice._id)).json() as CreditNoteWire

    const results = await Promise.all([
      post(`/credit-notes/${a._id}/issue`, accountant, {}),
      post(`/credit-notes/${b._id}/issue`, accountant, {}),
    ])
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 422])
    expect(await creditEntriesForInvoice(invoice._id)).toBe(1)
    const db = await invoiceRow(invoice._id)
    expect(db.credited).toBe(db.total)
  })

  it('issuing twice is 409; an issued note is final; a cancelled draft cannot issue', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, lineIds } = await issuedInvoice()
    const a = (await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[1], qty: 1 }] })).json() as CreditNoteWire
    expect((await post(`/credit-notes/${a._id}/issue`, accountant, {})).statusCode).toBe(200)
    const twice = await post(`/credit-notes/${a.code}/issue`, accountant, {})
    expect(twice.statusCode).toBe(409)
    expect(await creditEntriesForInvoice(invoice._id)).toBe(1)

    const cancelIssued = await post(`/credit-notes/${a._id}/cancel`, accountant, {})
    expect(cancelIssued.statusCode).toBe(422)
    expect(cancelIssued.json().error.message).toMatch(/issued is final/)

    const b = (await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[0], qty: 1 }] })).json() as CreditNoteWire
    const cancelled = await post(`/credit-notes/${b._id}/cancel`, accountant, {})
    expect(cancelled.statusCode, cancelled.body).toBe(200)
    expect((cancelled.json() as CreditNoteWire).status).toBe('cancelled')
    expect((await post(`/credit-notes/${b._id}/cancel`, accountant, {})).statusCode).toBe(409)
    const issueCancelled = await post(`/credit-notes/${b._id}/issue`, accountant, {})
    expect(issueCancelled.statusCode).toBe(422)
    expect(issueCancelled.json().error.message).toMatch(/cancelled is final/)

    const db = await invoiceRow(invoice._id)
    expect(db.credited).toBe(1098)
  })
})

describe('credits on paid invoices, and refunds', () => {
  it('a paid invoice stays paid; its credit is a refund liability paid out once per key', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, lineIds } = await issuedInvoice()
    await pay(invoice._id, invoice.totalHalalas)
    const cashBefore = await accountBalance('1000')

    const draft = (await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[0], qty: 1 }] })).json() as CreditNoteWire
    const issued = await post(`/credit-notes/${draft._id}/issue`, accountant, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const cn = issued.json() as CreditNoteWire
    expect(cn.appliedToReceivableHalalas).toBe(0)
    expect(cn.refundableHalalas).toBe(3658)

    const db = await invoiceRow(invoice._id)
    expect(db).toMatchObject({ status: 'paid', credited: 3658, creditApplied: 0 })

    const [entry] = await entriesFor('credit_note', cn._id)
    expect(entry!.lines.get('2300')).toEqual({ debit: 0, credit: 3658 })
    expect(entry!.lines.has('1100')).toBe(false)
    expect(entry!.debit).toBe(entry!.credit)

    const [account] = await rows<{ branch_id: string | null; type: string; balance_halalas: string }>(
      sql`select branch_id, type, balance_halalas from chart_of_accounts where code = '2300' and org_id = ${SEED.orgId}`,
    )
    expect(account!.branch_id).toBeNull()
    expect(account!.type).toBe('Liabilities')
    const liabilityAfterIssue = Number(account!.balance_halalas)

    /* Money out needs a key. */
    const noKey = await post(`/credit-notes/${cn._id}/refund`, accountant, { amountHalalas: 1000, method: 'Cash' })
    expect(noKey.statusCode).toBe(400)
    expect(noKey.json().error.field).toBe('Idempotency-Key')

    const key = freshKey('refund')
    const first = await post(`/credit-notes/${cn._id}/refund`, accountant, { amountHalalas: 1000, method: 'Cash' }, key)
    expect(first.statusCode, first.body).toBe(201)
    const replay = await post(`/credit-notes/${cn._id}/refund`, accountant, { amountHalalas: 1000, method: 'Cash' }, key)
    expect(replay.statusCode).toBe(201)
    /* Stored as jsonb, so key order may differ; the content may not. */
    expect(replay.json()).toEqual(first.json())

    const refunds = await rows<{ id: string }>(sql`select id from credit_note_refunds where credit_note_id = ${cn._id}`)
    expect(refunds).toHaveLength(1)
    const refundEntries = await entriesFor('credit_note_refund', refunds[0]!.id)
    expect(refundEntries).toHaveLength(1)
    expect(refundEntries[0]!.lines.get('2300')).toEqual({ debit: 1000, credit: 0 })
    expect(refundEntries[0]!.lines.get('1000')).toEqual({ debit: 0, credit: 1000 })
    expect(await accountBalance('1000')).toBe(cashBefore - 1000)
    expect(await accountBalance('2300')).toBe(liabilityAfterIssue - 1000)

    const conflictBody = await post(`/credit-notes/${cn._id}/refund`, accountant, { amountHalalas: 999, method: 'Cash' }, key)
    expect(conflictBody.statusCode).toBe(409)
    expect(conflictBody.json().error.code).toBe('idempotency_conflict')

    const over = await post(
      `/credit-notes/${cn._id}/refund`,
      accountant,
      { amountHalalas: 2659, method: 'Cash' },
      freshKey('refund'),
    )
    expect(over.statusCode).toBe(422)
    expect(over.json().error.field).toBe('amountHalalas')

    /* No amount = the remainder. */
    const rest = await post(`/credit-notes/${cn._id}/refund`, accountant, { method: 'Cash' }, freshKey('refund'))
    expect(rest.statusCode, rest.body).toBe(201)
    const restBody = rest.json() as { refund: { amountHalalas: number }; creditNote: CreditNoteWire }
    expect(restBody.refund.amountHalalas).toBe(2658)
    expect(restBody.creditNote.refundBalanceHalalas).toBe(0)

    const third = await post(`/credit-notes/${cn._id}/refund`, accountant, { method: 'Cash' }, freshKey('refund'))
    expect(third.statusCode).toBe(422)
    expect(await accountBalance('2300')).toBe(liabilityAfterIssue - 3658)

    const [stored] = await rows<{ refunded_halalas: string }>(sql`select refunded_halalas from credit_notes where id = ${cn._id}`)
    expect(Number(stored!.refunded_halalas)).toBe(3658)
  })

  it('a partly paid invoice, fully credited: applied = outstanding, refundable = paid, credited', async () => {
    const accountant = await harness.token('accountant')
    const { invoice } = await issuedInvoice()
    await pay(invoice._id, 4000)

    const draft = (await draftCredit(invoice._id)).json() as CreditNoteWire
    const issued = await post(`/credit-notes/${draft._id}/issue`, accountant, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const cn = issued.json() as CreditNoteWire
    expect(cn.appliedToReceivableHalalas).toBe(invoice.totalHalalas - 4000)
    expect(cn.refundableHalalas).toBe(4000)

    const [entry] = await entriesFor('credit_note', cn._id)
    expect(entry!.lines.get('1100')).toEqual({ debit: 0, credit: invoice.totalHalalas - 4000 })
    expect(entry!.lines.get('2300')).toEqual({ debit: 0, credit: 4000 })

    expect(await invoiceRow(invoice._id)).toMatchObject({
      status: 'credited',
      credited: invoice.totalHalalas,
      creditApplied: invoice.totalHalalas - 4000,
      paid: 4000,
    })

    const over = await post(
      `/credit-notes/${cn._id}/refund`,
      accountant,
      { amountHalalas: 4001, method: 'Cash' },
      freshKey('refund'),
    )
    expect(over.statusCode).toBe(422)
    const exact = await post(`/credit-notes/${cn._id}/refund`, accountant, { method: 'Cash' }, freshKey('refund'))
    expect(exact.statusCode, exact.body).toBe(201)
    expect((exact.json() as { refund: { amountHalalas: number } }).refund.amountHalalas).toBe(4000)
  })

  it('after a partial credit, a payment is capped at total − credit and then settles to paid', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const { invoice, lineIds } = await issuedInvoice()
    const draft = (await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[1], qty: 1 }] })).json() as CreditNoteWire
    /* L2 credited FIRST: s 1001, d round(45.5) = 46, n 955, t round(143.25)
     * = 143 — 1098. In the worked vector L2 is credited last and absorbs the
     * telescoped remainder, 1099. Both are correct; that is the point. */
    expect(draft.totalHalalas).toBe(1098)
    expect((await post(`/credit-notes/${draft._id}/issue`, accountant, {})).statusCode).toBe(200)

    const full = await post(
      `/invoices/${invoice._id}/payments`,
      owner,
      { amountHalalas: invoice.totalHalalas, method: 'Cash' },
      freshKey('pay'),
    )
    expect(full.statusCode).toBe(422)

    const exact = await post(
      `/invoices/${invoice._id}/payments`,
      owner,
      { amountHalalas: invoice.totalHalalas - 1098, method: 'Cash' },
      freshKey('pay'),
    )
    expect(exact.statusCode, exact.body).toBe(201)
    expect(await invoiceRow(invoice._id)).toMatchObject({
      status: 'paid',
      paid: invoice.totalHalalas - 1098,
      creditApplied: 1098,
    })
    const read = (await get(`/invoices/${invoice._id}`, accountant)).json() as InvoiceWire
    expect(read.balanceHalalas).toBe(0)
  })
})

describe('RBAC and the approval ceiling', () => {
  it('advisor and frontdesk may neither credit nor refund', async () => {
    const accountant = await harness.token('accountant')
    const { invoice } = await issuedInvoice()
    await pay(invoice._id, invoice.totalHalalas)
    for (const role of ['advisor', 'frontdesk'] as const) {
      const bearer = await harness.token(role)
      const res = await draftCredit(invoice._id, {}, bearer)
      expect(res.statusCode, role).toBe(403)
    }
    const cn = (await draftCredit(invoice._id)).json() as CreditNoteWire
    expect((await post(`/credit-notes/${cn._id}/issue`, accountant, {})).statusCode).toBe(200)
    for (const role of ['advisor', 'frontdesk'] as const) {
      const bearer = await harness.token(role)
      const res = await post(`/credit-notes/${cn._id}/refund`, bearer, { method: 'Cash' }, freshKey('refund'))
      expect(res.statusCode, role).toBe(403)
      expect((await post(`/credit-notes/${cn._id}/issue`, bearer, {})).statusCode, role).toBe(403)
      expect((await post(`/credit-notes/${cn._id}/cancel`, bearer, {})).statusCode, role).toBe(403)
    }
    const [row] = await rows<{ refunded_halalas: string }>(sql`select refunded_halalas from credit_notes where id = ${cn._id}`)
    expect(Number(row!.refunded_halalas)).toBe(0)
  })

  it('an accountant cannot issue a credit above 25,000 SAR; the owner can', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const { invoice } = await issuedInvoice({
      lines: [{ description: 'Engine', kind: 'part', qty: 1, unitPriceHalalas: 3_000_000 }],
      discountHalalas: 0,
    })
    expect(invoice.totalHalalas).toBe(3_450_000)
    const cn = (await draftCredit(invoice._id, {}, accountant)).json() as CreditNoteWire

    const refused = await post(`/credit-notes/${cn._id}/issue`, accountant, {})
    expect(refused.statusCode).toBe(403)
    expect(refused.json().error.code).toBe('approval_required')
    const [row] = await rows<{ status: string }>(sql`select status from credit_notes where id = ${cn._id}`)
    expect(row!.status).toBe('draft')
    expect(await creditEntriesForInvoice(invoice._id)).toBe(0)
    expect((await invoiceRow(invoice._id)).credited).toBe(0)

    expect((await post(`/credit-notes/${cn._id}/issue`, owner, {})).statusCode).toBe(200)
    expect((await invoiceRow(invoice._id)).status).toBe('credited')
  })

  it('an accountant cannot refund 34,500 SAR but can refund 20,000 SAR', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const { invoice } = await issuedInvoice({
      lines: [{ description: 'Engine', kind: 'part', qty: 1, unitPriceHalalas: 3_000_000 }],
      discountHalalas: 0,
    })
    await pay(invoice._id, invoice.totalHalalas)
    const cn = (await draftCredit(invoice._id, {}, owner)).json() as CreditNoteWire
    expect((await post(`/credit-notes/${cn._id}/issue`, owner, {})).statusCode).toBe(200)

    const tooMuch = await post(
      `/credit-notes/${cn._id}/refund`,
      accountant,
      { amountHalalas: 3_450_000, method: 'Bank transfer' },
      freshKey('refund'),
    )
    expect(tooMuch.statusCode).toBe(403)
    expect(tooMuch.json().error.code).toBe('approval_required')
    const [none] = await rows<{ n: number }>(sql`select count(*)::int as n from credit_note_refunds where credit_note_id = ${cn._id}`)
    expect(Number(none!.n)).toBe(0)

    const within = await post(
      `/credit-notes/${cn._id}/refund`,
      accountant,
      { amountHalalas: 2_000_000, method: 'Bank transfer' },
      freshKey('refund'),
    )
    expect(within.statusCode, within.body).toBe(201)
  })
})

describe('the approval ceiling is cumulative per invoice, not per request', () => {
  /* An accountant's ceiling is SAR 25,000 (2,500,000 halalas). A per-request
   * check let the same role walk round it by splitting: several refunds on one
   * note, several notes on one invoice, or several notes each refunded. Each
   * case below is refused on the step that takes the RUNNING total over the
   * ceiling, leaves nothing written, and the owner can then complete it. */
  const ENGINE = [{ description: 'Engine', kind: 'part', qty: 2, unitPriceHalalas: 1_500_000 }]

  it('two sub-ceiling refunds on one note: the second is refused', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const { invoice } = await issuedInvoice({ lines: ENGINE, discountHalalas: 0 })
    expect(invoice.totalHalalas).toBe(3_450_000)
    await pay(invoice._id, invoice.totalHalalas)
    const cn = (await draftCredit(invoice._id, {}, owner)).json() as CreditNoteWire
    expect((await post(`/credit-notes/${cn._id}/issue`, owner, {})).statusCode).toBe(200)

    const first = await post(
      `/credit-notes/${cn._id}/refund`,
      accountant,
      { amountHalalas: 2_000_000, method: 'Bank transfer' },
      freshKey('refund'),
    )
    expect(first.statusCode, first.body).toBe(201)
    /* 2,000,000 + 1,000,000 > 2,500,000, though 1,000,000 alone is not. */
    const second = await post(
      `/credit-notes/${cn._id}/refund`,
      accountant,
      { amountHalalas: 1_000_000, method: 'Bank transfer' },
      freshKey('refund'),
    )
    expect(second.statusCode, second.body).toBe(403)
    expect(second.json().error.code).toBe('approval_required')
    const [row] = await rows<{ refunded_halalas: string; n: number }>(sql`
      select refunded_halalas,
             (select count(*)::int from credit_note_refunds where credit_note_id = ${cn._id}) as n
        from credit_notes where id = ${cn._id}`)
    expect(Number(row!.refunded_halalas)).toBe(2_000_000)
    expect(Number(row!.n)).toBe(1)

    const byOwner = await post(
      `/credit-notes/${cn._id}/refund`,
      owner,
      { amountHalalas: 1_000_000, method: 'Bank transfer' },
      freshKey('refund'),
    )
    expect(byOwner.statusCode, byOwner.body).toBe(201)
  })

  it('two sub-ceiling notes on one invoice: the second is refused at issue', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const { invoice, lineIds } = await issuedInvoice({ lines: ENGINE, discountHalalas: 0 })

    const one = (await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[0], qty: 1 }] }, accountant))
      .json() as CreditNoteWire
    expect(one.totalHalalas).toBe(1_725_000)
    const two = (await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[0], qty: 1 }] }, accountant))
      .json() as CreditNoteWire
    expect(two.totalHalalas).toBe(1_725_000)

    expect((await post(`/credit-notes/${one._id}/issue`, accountant, {})).statusCode).toBe(200)
    /* 1,725,000 already credited + 1,725,000 > 2,500,000. */
    const refused = await post(`/credit-notes/${two._id}/issue`, accountant, {})
    expect(refused.statusCode, refused.body).toBe(403)
    expect(refused.json().error.code).toBe('approval_required')
    const [draft] = await rows<{ status: string }>(sql`select status from credit_notes where id = ${two._id}`)
    expect(draft!.status).toBe('draft')
    expect(await creditEntriesForInvoice(invoice._id)).toBe(1)
    expect((await invoiceRow(invoice._id)).credited).toBe(1_725_000)

    expect((await post(`/credit-notes/${two._id}/issue`, owner, {})).statusCode).toBe(200)
    expect(await invoiceRow(invoice._id)).toMatchObject({ status: 'credited', credited: 3_450_000 })
  })

  it('refunds across two notes on one invoice share the running total', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const { invoice, lineIds } = await issuedInvoice({ lines: ENGINE, discountHalalas: 0 })
    await pay(invoice._id, invoice.totalHalalas)
    const notes: CreditNoteWire[] = []
    for (let i = 0; i < 2; i += 1) {
      const cn = (await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[0], qty: 1 }] }, owner))
        .json() as CreditNoteWire
      expect((await post(`/credit-notes/${cn._id}/issue`, owner, {})).statusCode).toBe(200)
      notes.push(cn)
    }
    const first = await post(`/credit-notes/${notes[0]!._id}/refund`, accountant, { method: 'Cash' }, freshKey('refund'))
    expect(first.statusCode, first.body).toBe(201)
    const second = await post(`/credit-notes/${notes[1]!._id}/refund`, accountant, { method: 'Cash' }, freshKey('refund'))
    expect(second.statusCode, second.body).toBe(403)
    expect(second.json().error.code).toBe('approval_required')
    const [n] = await rows<{ n: number }>(
      sql`select count(*)::int as n from credit_note_refunds where invoice_id = ${invoice._id}`,
    )
    expect(Number(n!.n)).toBe(1)
  })
})

describe('reports net off issued credit notes', () => {
  interface TaxReturnWire {
    invoiceCount: number
    taxableSalesHalalas: number
    grossSalesHalalas: number
    outputVatHalalas: number
    invoicedOutputVatHalalas: number
    creditNoteCount: number
    creditNoteVatHalalas: number
  }
  async function taxReturn(from: string, to: string): Promise<TaxReturnWire> {
    const res = await get(`/accounting/tax/return?from=${from}&to=${to}`, await harness.token('accountant'))
    expect(res.statusCode, res.body).toBe(200)
    return res.json() as TaxReturnWire
  }
  /* The API cannot back-date a tax point — that is the point of it — so the
   * test moves issued_at on the auth plane into 2024, a year nothing else in
   * this file issues in, as vat-return.test.ts does with 2025. */
  async function moveTaxPoint(table: 'invoices' | 'credit_notes', id: string, at: string) {
    await rows(sql`update ${sql.raw(table)} set issued_at = ${at}::timestamptz where id = ${id}`)
  }

  it('the VAT return subtracts a credit note in the period of ITS tax point, not the invoice’s', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, lineIds } = await issuedInvoice()
    const cn = (await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[0], qty: 1 }] })).json() as CreditNoteWire
    expect((await post(`/credit-notes/${cn._id}/issue`, accountant, {})).statusCode).toBe(200)
    await moveTaxPoint('invoices', invoice._id, '2024-03-10T10:00:00+03:00')
    await moveTaxPoint('credit_notes', cn._id, '2024-04-05T10:00:00+03:00')

    const march = await taxReturn('2024-03-01', '2024-03-31')
    expect(march).toMatchObject({
      invoiceCount: 1,
      outputVatHalalas: invoice.taxHalalas,
      taxableSalesHalalas: invoice.subtotalHalalas - invoice.discountHalalas,
      grossSalesHalalas: invoice.totalHalalas,
      creditNoteCount: 0,
    })
    /* April holds only the adjustment: a negative output VAT, not clamped. */
    const april = await taxReturn('2024-04-01', '2024-04-30')
    expect(april).toMatchObject({
      invoiceCount: 0,
      invoicedOutputVatHalalas: 0,
      creditNoteCount: 1,
      creditNoteVatHalalas: cn.taxHalalas,
      outputVatHalalas: -cn.taxHalalas,
      taxableSalesHalalas: -(cn.subtotalHalalas - cn.discountHalalas),
      grossSalesHalalas: -cn.totalHalalas,
    })
    const both = await taxReturn('2024-03-01', '2024-04-30')
    expect(both.outputVatHalalas).toBe(invoice.taxHalalas - cn.taxHalalas)
  })

  it('a fully credited invoice nets to zero VAT in its period, matching the GL', async () => {
    const accountant = await harness.token('accountant')
    const { invoice } = await issuedInvoice()
    const vatBefore = await accountBalance('2100')
    const cn = (await draftCredit(invoice._id)).json() as CreditNoteWire
    expect((await post(`/credit-notes/${cn._id}/issue`, accountant, {})).statusCode).toBe(200)
    expect((await invoiceRow(invoice._id)).status).toBe('credited')
    expect(vatBefore - (await accountBalance('2100'))).toBe(invoice.taxHalalas)
    await moveTaxPoint('invoices', invoice._id, '2024-05-10T10:00:00+03:00')
    await moveTaxPoint('credit_notes', cn._id, '2024-05-12T10:00:00+03:00')

    const may = await taxReturn('2024-05-01', '2024-05-31')
    expect(may).toMatchObject({
      invoiceCount: 1,
      creditNoteCount: 1,
      invoicedOutputVatHalalas: invoice.taxHalalas,
      outputVatHalalas: 0,
      taxableSalesHalalas: 0,
      grossSalesHalalas: 0,
    })
  })

  it('the invoice summary’s outstanding is total − paid − credit applied', async () => {
    const accountant = await harness.token('accountant')
    interface Summary {
      outstandingHalalas: number
      creditedHalalas: number
      byStatus: { status: string; outstandingHalalas: number }[]
    }
    const summary = async () => {
      const res = await get('/invoices/summary', accountant)
      expect(res.statusCode, res.body).toBe(200)
      return res.json() as Summary
    }

    const before = await summary()
    const { invoice, lineIds } = await issuedInvoice()
    const part = (await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[0], qty: 1 }] })).json() as CreditNoteWire
    expect((await post(`/credit-notes/${part._id}/issue`, accountant, {})).statusCode).toBe(200)
    const afterPartial = await summary()
    expect(afterPartial.outstandingHalalas - before.outstandingHalalas).toBe(12075 - 3658)
    expect(afterPartial.creditedHalalas - before.creditedHalalas).toBe(3658)

    const { invoice: second } = await issuedInvoice()
    const full = (await draftCredit(second._id)).json() as CreditNoteWire
    expect((await post(`/credit-notes/${full._id}/issue`, accountant, {})).statusCode).toBe(200)
    const afterFull = await summary()
    /* A fully credited invoice owes nothing, so it adds nothing outstanding. */
    expect(afterFull.outstandingHalalas).toBe(afterPartial.outstandingHalalas)
    /* And no credited invoice anywhere in this file is reported as owed. */
    const credited = afterFull.byStatus.find((row) => row.status === 'credited')
    expect(credited?.outstandingHalalas).toBe(0)
  })
})

describe('tenant isolation', () => {
  it('another organization gets 404 on every credit-note route and changes nothing', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, lineIds } = await issuedInvoice()
    await pay(invoice._id, 5000)
    const cn = (await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[0], qty: 1 }] })).json() as CreditNoteWire
    expect((await post(`/credit-notes/${cn._id}/issue`, accountant, {})).statusCode).toBe(200)
    const draft = (await draftCredit(invoice._id, { lines: [{ invoiceLineId: lineIds[1], qty: 1 }] })).json() as CreditNoteWire

    const countAll = async () => {
      const [row] = await rows<{ notes: number; lines: number; refunds: number }>(sql`
        select (select count(*)::int from credit_notes) as notes,
               (select count(*)::int from credit_note_lines) as lines,
               (select count(*)::int from credit_note_refunds) as refunds`)
      return row
    }
    const before = await countAll()

    const intruder = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await draftCredit(invoice._id, {}, intruder)).statusCode).toBe(404)
    expect((await post(`/credit-notes/${draft._id}/issue`, intruder, {})).statusCode).toBe(404)
    expect((await post(`/credit-notes/${draft._id}/cancel`, intruder, {})).statusCode).toBe(404)
    expect(
      (await post(`/credit-notes/${cn._id}/refund`, intruder, { method: 'Cash' }, freshKey('refund'))).statusCode,
    ).toBe(404)
    expect((await get(`/credit-notes/${cn._id}`, intruder)).statusCode).toBe(404)
    expect((await get(`/credit-notes/${cn.code}`, intruder)).statusCode).toBe(404)
    expect((await get(`/invoices/${invoice._id}/credit-notes`, intruder)).statusCode).toBe(404)

    expect(await countAll()).toEqual(before)
    const [draftRow] = await rows<{ status: string }>(sql`select status from credit_notes where id = ${draft._id}`)
    expect(draftRow!.status).toBe('draft')

    /* And RLS itself, not only the routes: under the other org's context the
     * tables hold nothing of org A's. */
    const { withTenant } = await import('../src/db/tenant')
    const visible = await withTenant(
      harness.handle.db,
      { userId: '01JUSERXXXXXXXXXXXXXXXXXX1', orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, role: 'owner', scope: 'all' },
      async (tx) => (await tx.execute(sql`select count(*)::int as n from credit_notes`)) as unknown as { n: number }[],
    )
    expect(Number(visible[0]!.n)).toBe(0)

    /* The owning org still reads it. */
    expect((await get(`/credit-notes/${cn._id}`, accountant)).statusCode).toBe(200)
  })

  it('a customer (self scope) cannot read credit notes, even on their own invoice', async () => {
    const [customer] = await rows<{ id: string }>(
      sql`select id from customers where org_id = ${SEED.orgId} and name = 'Ahmed Al-Rashid' limit 1`,
    )
    const [login] = await rows<{ id: string }>(sql`select id from users where email = 'ahmed@example.sa' limit 1`)
    const accountant = await harness.token('accountant')
    const { invoice } = await issuedInvoice({ customerId: customer!.id })
    const cn = (await draftCredit(invoice._id)).json() as CreditNoteWire
    expect((await post(`/credit-notes/${cn._id}/issue`, accountant, {})).statusCode).toBe(200)

    const portal = await harness.token('customer', { customerId: customer!.id, sub: login!.id })
    expect((await get(`/credit-notes/${cn._id}`, portal)).statusCode).toBe(404)
    const list = await get(`/invoices/${invoice._id}/credit-notes`, portal)
    if (list.statusCode === 200) {
      expect((list.json() as { rows: unknown[] }).rows).toHaveLength(0)
    } else {
      expect(list.statusCode).toBe(404)
    }
    expect((await draftCredit(invoice._id, {}, portal)).statusCode).toBe(403)
  })
})
