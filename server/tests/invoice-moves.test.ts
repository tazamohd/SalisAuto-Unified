/** Invoices as moves (finance F1-06, Odoo `account.move` with `out_invoice` / `out_refund`).
 *
 *   - an issued invoice posts one income line per document line (name, quantity,
 *     part, tax), one tax line per tax pointing at its base line, a discount
 *     line on the discount role and the receivable line;
 *   - the entry's totals equal the old aggregate posting (income net of
 *     discount, tax, receivable) to the halala;
 *   - a credit note posts the mirror on the refund move;
 *   - the presenters expose `moveId`, `paymentState` and `residualHalalas`, and
 *     they move through a payment and a credit note;
 *   - a line whose tax rate differs from the 15 % header rate is refused (400,
 *     both languages), as is an income override without accounting rights.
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

interface InvoiceWire {
  _id: string
  totalHalalas: number
  subtotalHalalas: number
  taxHalalas: number
  moveId: string | null
  paymentState: string | null
  residualHalalas: number | null
  lines?: { _id: string; taxId?: string | null }[]
}

interface Line {
  id: string
  account_code: string
  debit: number
  credit: number
  name: string | null
  part_id: string | null
  quantity: number | null
  tax_id: string | null
  tax_base_line_id: string | null
}

async function postedLines(source: string, sourceId: string): Promise<{ entryId: string; moveType: string | null; lines: Line[] }> {
  const [entry] = await rows<{ id: string; move_type: string | null }>(
    sql`select id, move_type from journal_entries where source = ${source} and source_id = ${sourceId} and deleted_at is null`,
  )
  expect(entry, `${source} ${sourceId}`).toBeDefined()
  const lines = await rows<Omit<Line, 'debit' | 'credit' | 'quantity'> & { debit: string; credit: string; quantity: string | null }>(sql`
    select id, account_code, debit_halalas as debit, credit_halalas as credit, name, part_id, quantity, tax_id, tax_base_line_id
      from journal_lines where journal_entry_id = ${entry!.id} order by sort`)
  return {
    entryId: entry!.id,
    moveType: entry!.move_type,
    lines: lines.map((l) => ({ ...l, debit: Number(l.debit), credit: Number(l.credit), quantity: l.quantity === null ? null : Number(l.quantity) })),
  }
}

async function taxId(code: string): Promise<string> {
  const [row] = await rows<{ id: string }>(
    sql`select id from account_taxes where org_id = ${SEED.orgId} and code = ${code} and deleted_at is null`,
  )
  expect(row, code).toBeDefined()
  return row!.id
}

const LINES = [
  { description: 'Brake service', kind: 'labour', qty: 2, unitPriceHalalas: 10_000 },
  { description: 'Front brake pads', kind: 'part', qty: 1, unitPriceHalalas: 30_000, partSku: 'BP-FR-220' },
]

async function issued(extra: Record<string, unknown> = {}): Promise<InvoiceWire> {
  const owner = await harness.token('owner')
  const created = await call(
    'POST',
    '/invoices',
    owner,
    { customerName: 'Moves Customer', dueDate: '2027-06-30', lines: LINES, discountHalalas: 5_000, ...extra },
    crypto.randomUUID(),
  )
  expect(created.statusCode, created.body).toBe(201)
  const res = await call('POST', `/invoices/${(created.json() as { _id: string })._id}/issue`, owner, {})
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as InvoiceWire
}

describe('an issued invoice is a per-line move', () => {
  it('posts income lines, one tax line on its base, the discount and the receivable', async () => {
    const invoice = await issued()
    /* 2 × 100.00 + 300.00 = 500.00, less 50.00 = 450.00; VAT 67.50; total 517.50. */
    expect(invoice.subtotalHalalas).toBe(50_000)
    expect(invoice.taxHalalas).toBe(6_750)
    expect(invoice.totalHalalas).toBe(51_750)

    const { moveType, lines } = await postedLines('invoice', invoice._id)
    expect(moveType).toBe('out_invoice')
    const income = lines.filter((l) => l.credit > 0 && l.tax_base_line_id === null && l.account_code.startsWith('4') && l.account_code !== '4900')
    expect(income.map((l) => l.name)).toEqual(['Brake service', 'Front brake pads'])
    expect(income.map((l) => l.credit)).toEqual([20_000, 30_000])
    expect(income.map((l) => l.account_code)).toEqual(['4000', '4100'])
    expect(income.map((l) => l.quantity)).toEqual([2, 1])
    expect(income[0]!.part_id).toBeNull()
    expect(income[1]!.part_id).not.toBeNull()
    const [part] = await rows<{ id: string }>(
      sql`select id from parts where org_id = ${SEED.orgId} and sku = 'BP-FR-220' and deleted_at is null`,
    )
    expect(income[1]!.part_id).toBe(part!.id)

    const vat = await taxId('VAT15S')
    /* An income line names the tax that applies to it; the tax line names that tax and its base line. */
    for (const line of income) expect(line.tax_id).toBe(vat)
    const taxLines = lines.filter((l) => l.tax_base_line_id !== null)
    expect(taxLines).toHaveLength(1)
    expect(taxLines[0]).toMatchObject({ account_code: '2100', credit: 6_750, tax_id: vat })
    /* The tax line points at one of the income lines it was computed on. */
    expect(income.map((l) => l.id)).toContain(taxLines[0]!.tax_base_line_id)

    const discount = lines.filter((l) => l.account_code === '4900')
    expect(discount).toHaveLength(1)
    expect(discount[0]).toMatchObject({ debit: 5_000, credit: 0 })

    const receivable = lines.filter((l) => l.account_code === '1100')
    expect(receivable).toHaveLength(1)
    expect(receivable[0]).toMatchObject({ debit: 51_750, credit: 0 })
  })

  it('adds up to what the old aggregate posting carried, to the halala', async () => {
    const invoice = await issued()
    const { entryId, lines } = await postedLines('invoice', invoice._id)
    /* The old shape, computed here and not by the code under test: Dr receivable = total;
     * Cr income = subtotal − discount; Cr VAT = tax. */
    const aggregate = { receivable: invoice.totalHalalas, income: invoice.subtotalHalalas - 5_000, tax: invoice.taxHalalas }
    const sum = (pick: (l: Line) => boolean, side: 'debit' | 'credit') => lines.filter(pick).reduce((n, l) => n + l[side], 0)
    expect(sum((l) => l.account_code === '1100', 'debit')).toBe(aggregate.receivable)
    const incomeNet =
      sum((l) => l.account_code.startsWith('4'), 'credit') - sum((l) => l.account_code.startsWith('4'), 'debit')
    expect(incomeNet).toBe(aggregate.income)
    expect(sum((l) => l.tax_base_line_id !== null, 'credit')).toBe(aggregate.tax)
    const [head] = await rows<{ debit: string; credit: string }>(
      sql`select debit_halalas as debit, credit_halalas as credit from journal_entries where id = ${entryId}`,
    )
    expect(Number(head!.debit)).toBe(Number(head!.credit))
    /* The discount is a debit of its own, so the entry is the receivable plus that discount on each side. */
    expect(Number(head!.debit)).toBe(aggregate.receivable + 5_000)
  })

  it('an income account override and a tax are carried to the entry; an advisor cannot set the override', async () => {
    const accountant = await harness.token('accountant')
    const [parts] = await rows<{ id: string }>(
      sql`select id from chart_of_accounts where org_id = ${SEED.orgId} and code = '4100' and deleted_at is null`,
    )
    const withOverride = await call(
      'POST',
      '/invoices',
      accountant,
      {
        customerName: 'Override Customer',
        dueDate: '2027-06-30',
        lines: [{ description: 'Labour booked as parts', kind: 'labour', qty: 1, unitPriceHalalas: 10_000, incomeAccountId: parts!.id, taxId: await taxId('VAT15S') }],
      },
      crypto.randomUUID(),
    )
    expect(withOverride.statusCode, withOverride.body).toBe(201)
    const done = await call('POST', `/invoices/${(withOverride.json() as { _id: string })._id}/issue`, accountant, {})
    expect(done.statusCode, done.body).toBe(200)
    const { lines } = await postedLines('invoice', (done.json() as InvoiceWire)._id)
    expect(lines.find((l) => l.name === 'Labour booked as parts')).toMatchObject({ account_code: '4100', credit: 10_000 })

    const refused = await call(
      'POST',
      '/invoices',
      await harness.token('advisor'),
      {
        customerName: 'Override Customer',
        dueDate: '2027-06-30',
        lines: [{ description: 'x', kind: 'labour', qty: 1, unitPriceHalalas: 10_000, incomeAccountId: parts!.id }],
      },
      crypto.randomUUID(),
    )
    expect(refused.statusCode, refused.body).toBe(403)

    /* A receivable is not an income account, whatever the grant. */
    const [receivable] = await rows<{ id: string }>(
      sql`select id from chart_of_accounts where org_id = ${SEED.orgId} and code = '1100' and deleted_at is null`,
    )
    const wrongKind = await call(
      'POST',
      '/invoices',
      accountant,
      {
        customerName: 'Override Customer',
        dueDate: '2027-06-30',
        lines: [{ description: 'x', kind: 'labour', qty: 1, unitPriceHalalas: 10_000, incomeAccountId: receivable!.id }],
      },
      crypto.randomUUID(),
    )
    expect(wrongKind.statusCode, wrongKind.body).toBe(400)
    const kindError = (wrongKind.json() as { error: { field?: string; messages: { en: string; ar: string } } }).error
    expect(kindError.messages.en).toMatch(/must be an income account/)
    expect(kindError.messages.ar).toMatch(/الإيرادات/)
  })
})

describe('a tax whose rate differs from the header rate is refused', () => {
  it('answers 400 in both languages for a 5 % sale tax, and for a purchase tax', async () => {
    const accountant = await harness.token('accountant')
    const five = await call('POST', '/accounting/taxes', accountant, {
      code: `V5${Date.now().toString(36).slice(-6)}`,
      name: 'Five percent',
      nameAr: 'خمسة بالمئة',
      typeTaxUse: 'sale',
      amountType: 'percent',
      amountBps: 500,
      treatment: 'standard',
    })
    expect(five.statusCode, five.body).toBe(201)
    const refused = await call(
      'POST',
      '/invoices',
      await harness.token('owner'),
      {
        customerName: 'Rate Customer',
        dueDate: '2027-06-30',
        lines: [{ description: 'x', kind: 'labour', qty: 1, unitPriceHalalas: 10_000, taxId: (five.json() as { _id: string })._id }],
      },
      crypto.randomUUID(),
    )
    expect(refused.statusCode, refused.body).toBe(400)
    const error = (refused.json() as { error: { messages: { en: string; ar: string } } }).error
    expect(error.messages.en).toMatch(/15/)
    expect(error.messages.ar).toMatch(/15/)

    const purchase = await call(
      'POST',
      '/invoices',
      await harness.token('owner'),
      {
        customerName: 'Rate Customer',
        dueDate: '2027-06-30',
        lines: [{ description: 'x', kind: 'labour', qty: 1, unitPriceHalalas: 10_000, taxId: await taxId('VAT15P') }],
      },
      crypto.randomUUID(),
    )
    expect(purchase.statusCode, purchase.body).toBe(400)
  })
})

describe('a credit note is the mirror on the refund move', () => {
  it('posts Dr income, Cr discount, Dr tax on the tax refund account, Cr receivable', async () => {
    const invoice = await issued()
    const accountant = await harness.token('accountant')
    const created = await call('POST', `/invoices/${invoice._id}/credit-notes`, accountant, { reasonCode: 'cancellation', reason: 'Supply cancelled' }, crypto.randomUUID())
    expect(created.statusCode, created.body).toBe(201)
    const draft = created.json() as InvoiceWire
    const done = await call('POST', `/credit-notes/${draft._id}/issue`, accountant, {})
    expect(done.statusCode, done.body).toBe(200)

    const { moveType, lines } = await postedLines('credit_note', draft._id)
    expect(moveType).toBe('out_refund')
    const income = lines.filter((l) => l.debit > 0 && l.tax_base_line_id === null && l.account_code.startsWith('4') && l.account_code !== '4900')
    expect(income.map((l) => l.debit)).toEqual([20_000, 30_000])
    expect(lines.find((l) => l.account_code === '4900')).toMatchObject({ credit: 5_000 })
    const tax = lines.find((l) => l.tax_base_line_id !== null)!
    expect(tax).toMatchObject({ account_code: '2100', debit: 6_750, tax_id: await taxId('VAT15S') })
    expect(tax.tax_base_line_id).toBe(income[0]!.id)
    expect(lines.find((l) => l.account_code === '1100')).toMatchObject({ credit: 51_750 })
    expect((done.json() as InvoiceWire).moveId).not.toBeNull()

    /* The note's own twin: applied in full to the unpaid invoice, so nothing is
     * left on it and the presenter says so (orchestrator fix, F1-06 review). */
    const shown = (await call('GET', `/credit-notes/${draft._id}`, accountant)).json() as InvoiceWire
    expect(shown.moveId).toBe((done.json() as InvoiceWire).moveId)
    expect(shown.paymentState).toBe('paid')
    expect(shown.residualHalalas).toBe(0)
  })

  it('posts the tax line on the tax’s refund account when one is set', async () => {
    const vat = await taxId('VAT15S')
    const [refunds] = await rows<{ id: string }>(
      sql`select id from chart_of_accounts where org_id = ${SEED.orgId} and code = '2300' and deleted_at is null`,
    )
    await rows(sql`update account_taxes set refund_account_id = ${refunds!.id} where id = ${vat}`)
    try {
      const invoice = await issued()
      const accountant = await harness.token('accountant')
      const created = await call('POST', `/invoices/${invoice._id}/credit-notes`, accountant, { reasonCode: 'cancellation', reason: 'Supply cancelled' }, crypto.randomUUID())
      expect(created.statusCode, created.body).toBe(201)
      const draft = created.json() as InvoiceWire
      const done = await call('POST', `/credit-notes/${draft._id}/issue`, accountant, {})
      expect(done.statusCode, done.body).toBe(200)
      const { lines } = await postedLines('credit_note', draft._id)
      expect(lines.find((l) => l.tax_base_line_id !== null)).toMatchObject({ account_code: '2300', debit: 6_750, tax_id: vat })
      expect(lines.some((l) => l.account_code === '2100')).toBe(false)
    } finally {
      await rows(sql`update account_taxes set refund_account_id = null where id = ${vat}`)
    }
  })
})

describe('the presenters expose the move and its payment state', () => {
  it('reports moveId, paymentState and residual, and moves them through a payment and a credit note', async () => {
    const invoice = await issued()
    const owner = await harness.token('owner')
    expect(invoice.moveId).not.toBeNull()
    expect(invoice.paymentState).toBe('not_paid')
    expect(invoice.residualHalalas).toBe(51_750)

    const paid = await call('POST', `/invoices/${invoice._id}/payments`, owner, { amountHalalas: 20_000, method: 'Cash' }, crypto.randomUUID())
    expect(paid.statusCode, paid.body).toBe(201)
    const partial = (await call('GET', `/invoices/${invoice._id}`, owner)).json() as InvoiceWire
    expect(partial.paymentState).toBe('partial')
    expect(partial.residualHalalas).toBe(31_750)

    const rest = await call('POST', `/invoices/${invoice._id}/payments`, owner, { amountHalalas: 31_750, method: 'Cash' }, crypto.randomUUID())
    expect(rest.statusCode, rest.body).toBe(201)
    const settled = (await call('GET', `/invoices/${invoice._id}`, owner)).json() as InvoiceWire
    expect(settled.paymentState).toBe('paid')
    expect(settled.residualHalalas).toBe(0)

    const list = (await call('GET', '/invoices?pageSize=200', owner)).json() as { rows: InvoiceWire[] }
    expect(list.rows.find((r) => r._id === invoice._id)).toMatchObject({ moveId: invoice.moveId, paymentState: 'paid', residualHalalas: 0 })
  })

  it('shows a draft invoice with no move yet', async () => {
    const owner = await harness.token('owner')
    const created = await call('POST', '/invoices', owner, { customerName: 'Draft Customer', dueDate: '2027-06-30', lines: LINES }, crypto.randomUUID())
    expect(created.statusCode, created.body).toBe(201)
    expect(created.json()).toMatchObject({ moveId: null, paymentState: null, residualHalalas: null })
  })
})
