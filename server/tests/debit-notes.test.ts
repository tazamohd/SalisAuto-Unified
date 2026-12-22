/** Debit notes (ZATCA 383) over HTTP against PostgreSQL, for an org that is
 *  not onboarded to Phase 2 (the ZATCA path is in `zatca-e2e.test.ts`).
 *
 *  What is pinned: the server prices the note; only an issued tax invoice
 *  takes one (a paid one included — the case a separate receivable exists
 *  for); issue posts the receivable once and freezes the note; the invoice is
 *  never touched; payments are idempotent, capped at the balance and posted;
 *  the approval ceiling applies to the invoice's running debit total; the
 *  lifecycle refuses what it should; an issued note is reduced only by a
 *  credit note that references it, whose effects land on the debit note and
 *  never on the invoice; and another tenant sees nothing. Money
 *  is read back from PostgreSQL, not from responses. */
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { withAuthPlane } from '../src/auth/context'
import { SEED, ceilingHalalas, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const key = (p: string) => `${p}-${crypto.randomUUID()}`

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

async function issuedInvoice(opts: { issue?: boolean } = {}): Promise<{ _id: string; id: string; version: number }> {
  const owner = await harness.token('owner')
  const created = await call(
    'POST',
    '/invoices',
    owner,
    {
      customerName: 'Debit Test Customer',
      dueDate: '2026-12-31',
      lines: [{ description: 'Brake pads', kind: 'part', qty: 2, unitPriceHalalas: 18_500 }],
    },
    key('inv'),
  )
  expect(created.statusCode, created.body).toBe(201)
  const draft = created.json() as { _id: string; id: string; _version: number }
  if (opts.issue === false) return { _id: draft._id, id: draft.id, version: draft._version }
  const issued = await call('POST', `/invoices/${draft._id}/issue`, owner, {})
  expect(issued.statusCode, issued.body).toBe(200)
  const body = issued.json() as { _id: string; id: string; _version: number }
  return { _id: body._id, id: body.id, version: body._version }
}

const EXTRA = {
  reasonCode: 'additional_supply',
  reason: 'Brake fluid flush done on the same visit',
  lines: [
    { description: 'Brake fluid', kind: 'part', qty: 1.5, unitPriceHalalas: 3_333 },
    { description: 'Labour — flush', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 },
  ],
}

interface NoteWire {
  _id: string
  id: string
  status: string
  subtotalHalalas: number
  taxHalalas: number
  totalHalalas: number
  paidHalalas: number
  balanceHalalas: number
  zatca: { documentTypeCode: number; billingReference: string; status: string | null }
}

async function journal(source: string, sourceId: string) {
  return rows<{ account_code: string; debit_halalas: string; credit_halalas: string; branch_id: string | null }>(sql`
    select l.account_code, l.debit_halalas, l.credit_halalas, e.branch_id
      from journal_entries e join journal_lines l on l.journal_entry_id = e.id
     where e.source = ${source} and e.source_id = ${sourceId}`)
}

/** Journal lines summed per account: a document posts one income line per document line (F1-06). */
function sumByAccount(lines: Array<{ account_code: string; debit_halalas: string; credit_halalas: string }>) {
  const out: Record<string, { debit: number; credit: number }> = {}
  for (const l of lines) {
    const prev = out[l.account_code] ?? { debit: 0, credit: 0 }
    out[l.account_code] = { debit: prev.debit + Number(l.debit_halalas), credit: prev.credit + Number(l.credit_halalas) }
  }
  return out
}

/** Net income across every 4xxx account (parts, labour and discount lines): what the old single 4000 line carried. */
function incomeNet(byAccount: Record<string, { debit: number; credit: number }>, side: 'debit' | 'credit') {
  const other = side === 'debit' ? 'credit' : 'debit'
  return Object.entries(byAccount)
    .filter(([code]) => code.startsWith('4'))
    .reduce((sum, [, v]) => sum + v[side] - v[other], 0)
}

describe('drafting', () => {
  it('prices the note on the server and references the invoice', async () => {
    const invoice = await issuedInvoice()
    const res = await call('POST', `/invoices/${invoice._id}/debit-notes`, await harness.token('owner'), {
      ...EXTRA,
      totalHalalas: 1, // ignored: the client never sends a total
    })
    expect(res.statusCode, res.body).toBe(201)
    const note = res.json() as NoteWire
    /* 1.5 × 33.33 = 49.995 → 50.00 (rounded once over the exact sum), + 100.00 */
    expect(note.subtotalHalalas).toBe(4_999 + 10_000 + 1)
    expect(note.taxHalalas).toBe(Math.round(15_000 * 0.15))
    expect(note.totalHalalas).toBe(15_000 + 2_250)
    expect(note).toMatchObject({ status: 'draft', paidHalalas: 0 })
    expect(note.id).toMatch(/^DN-\d{4}-\d{4}$/)
    expect(note.zatca).toMatchObject({ documentTypeCode: 383, billingReference: invoice.id })
  })

  it('refuses a draft invoice, and a malformed body', async () => {
    const owner = await harness.token('owner')
    const draft = await issuedInvoice({ issue: false })
    expect((await call('POST', `/invoices/${draft._id}/debit-notes`, owner, EXTRA)).statusCode).toBe(422)
    const issued = await issuedInvoice()
    expect((await call('POST', `/invoices/${issued._id}/debit-notes`, owner, { ...EXTRA, reason: '' })).statusCode).toBe(400)
    expect((await call('POST', `/invoices/${issued._id}/debit-notes`, owner, { ...EXTRA, lines: [] })).statusCode).toBe(400)
  })

  it('needs invoices:e — frontdesk (vc) and technician are refused', async () => {
    const invoice = await issuedInvoice()
    for (const role of ['frontdesk', 'technician'] as const) {
      const res = await call('POST', `/invoices/${invoice._id}/debit-notes`, await harness.token(role), EXTRA)
      expect(res.statusCode, role).toBe(403)
    }
  })
})

describe('issuing', () => {
  it('posts the receivable once, freezes the note, and leaves the invoice alone', async () => {
    const owner = await harness.token('owner')
    const invoice = await issuedInvoice()
    const [before] = await rows<{ version: number; total_halalas: string }>(
      sql`select version, total_halalas from invoices where id = ${invoice._id}`,
    )
    const draft = (await call('POST', `/invoices/${invoice._id}/debit-notes`, owner, EXTRA)).json() as NoteWire
    const res = await call('POST', `/debit-notes/${draft.id}/issue`, owner, {})
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ status: 'issued', zatca: { status: null } })

    const lines = await journal('debit_note', draft._id)
    const byAccount = sumByAccount(lines)
    expect(byAccount['1100']?.debit).toBe(draft.totalHalalas)
    expect(incomeNet(byAccount, 'credit')).toBe(draft.subtotalHalalas)
    expect(byAccount['2100']?.credit).toBe(draft.taxHalalas)
    expect(lines.every((l) => l.branch_id === SEED.mainBranchId)).toBe(true)

    expect((await call('POST', `/debit-notes/${draft.id}/issue`, owner, {})).statusCode).toBe(409)
    expect((await call('POST', `/debit-notes/${draft.id}/cancel`, owner, {})).statusCode).toBe(422)
    expect(await journal('debit_note', draft._id)).toHaveLength(lines.length)

    const [after] = await rows<{ version: number; total_halalas: string }>(
      sql`select version, total_halalas from invoices where id = ${invoice._id}`,
    )
    expect(after).toEqual(before)
  })

  it('a paid invoice still takes a debit note', async () => {
    const owner = await harness.token('owner')
    const invoice = await issuedInvoice()
    const [inv] = await rows<{ total_halalas: string }>(sql`select total_halalas from invoices where id = ${invoice._id}`)
    const pay = await call('POST', `/invoices/${invoice._id}/payments`, owner, { amountHalalas: Number(inv!.total_halalas), method: 'Cash' }, key('pay'))
    expect(pay.statusCode, pay.body).toBe(201)
    const draft = await call('POST', `/invoices/${invoice._id}/debit-notes`, owner, EXTRA)
    expect(draft.statusCode, draft.body).toBe(201)
    expect((await call('POST', `/debit-notes/${(draft.json() as NoteWire).id}/issue`, owner, {})).statusCode).toBe(200)
  })

  it('applies the approval ceiling to the invoice’s running debit total', async () => {
    const accountant = await harness.token('accountant')
    const ceiling = ceilingHalalas('accountant') as number
    const invoice = await issuedInvoice()
    /* Two notes, each under the ceiling, together over it. */
    const half = { ...EXTRA, lines: [{ description: 'Extra work', kind: 'labour', qty: 1, unitPriceHalalas: Math.floor((ceiling * 0.6) / 1.15) }] }
    const first = (await call('POST', `/invoices/${invoice._id}/debit-notes`, accountant, half)).json() as NoteWire
    expect((await call('POST', `/debit-notes/${first.id}/issue`, accountant, {})).statusCode).toBe(200)
    const second = (await call('POST', `/invoices/${invoice._id}/debit-notes`, accountant, half)).json() as NoteWire
    const refused = await call('POST', `/debit-notes/${second.id}/issue`, accountant, {})
    expect(refused.statusCode, refused.body).toBe(403)
    const [row] = await rows<{ status: string }>(sql`select status from debit_notes where id = ${second._id}`)
    expect(row!.status).toBe('draft')
  })

  it('a draft can be cancelled, and then never issued', async () => {
    const owner = await harness.token('owner')
    const invoice = await issuedInvoice()
    const draft = (await call('POST', `/invoices/${invoice._id}/debit-notes`, owner, EXTRA)).json() as NoteWire
    expect((await call('POST', `/debit-notes/${draft.id}/cancel`, owner, {})).json()).toMatchObject({ status: 'cancelled' })
    expect((await call('POST', `/debit-notes/${draft.id}/issue`, owner, {})).statusCode).toBe(422)
    expect(await journal('debit_note', draft._id)).toHaveLength(0)
  })
})

describe('payments', () => {
  async function issuedNote(): Promise<NoteWire> {
    const owner = await harness.token('owner')
    const invoice = await issuedInvoice()
    const draft = (await call('POST', `/invoices/${invoice._id}/debit-notes`, owner, EXTRA)).json() as NoteWire
    return (await call('POST', `/debit-notes/${draft.id}/issue`, owner, {})).json() as NoteWire
  }

  it('require an Idempotency-Key, and only an issued note takes one', async () => {
    const owner = await harness.token('owner')
    const note = await issuedNote()
    expect((await call('POST', `/debit-notes/${note.id}/payments`, owner, { method: 'Cash' })).statusCode).toBe(400)
    const invoice = await issuedInvoice()
    const draft = (await call('POST', `/invoices/${invoice._id}/debit-notes`, owner, EXTRA)).json() as NoteWire
    expect((await call('POST', `/debit-notes/${draft.id}/payments`, owner, { method: 'Cash' }, key('p'))).statusCode).toBe(422)
  })

  it('are capped at the balance, posted, and a replay pays nothing twice', async () => {
    const owner = await harness.token('owner')
    const note = await issuedNote()
    const over = await call('POST', `/debit-notes/${note.id}/payments`, owner, { amountHalalas: note.totalHalalas + 1, method: 'Cash' }, key('p'))
    expect(over.statusCode).toBe(422)

    const k = key('p')
    const part = await call('POST', `/debit-notes/${note.id}/payments`, owner, { amountHalalas: 5_000, method: 'Mada' }, k)
    expect(part.statusCode, part.body).toBe(201)
    const replay = await call('POST', `/debit-notes/${note.id}/payments`, owner, { amountHalalas: 5_000, method: 'Mada' }, k)
    expect(replay.statusCode).toBe(201)
    expect(replay.json()).toEqual(part.json())

    const rest = await call('POST', `/debit-notes/${note.id}/payments`, owner, { method: 'Cash' }, key('p'))
    expect(rest.statusCode, rest.body).toBe(201)
    expect((rest.json() as { debitNote: NoteWire }).debitNote).toMatchObject({ paidHalalas: note.totalHalalas, balanceHalalas: 0 })
    expect((await call('POST', `/debit-notes/${note.id}/payments`, owner, { method: 'Cash' }, key('p'))).statusCode).toBe(422)

    const [paid] = await rows<{ paid_halalas: string; n: number }>(sql`
      select d.paid_halalas, (select count(*)::int from debit_note_payments p where p.debit_note_id = d.id) as n
        from debit_notes d where d.id = ${note._id}`)
    expect(Number(paid!.paid_halalas)).toBe(note.totalHalalas)
    expect(paid!.n).toBe(2)
    /* Finance F1-07: each tender posts through its payment method line — the
     * cash to the cash journal's own account, the mada payment to outstanding
     * receipts until the bank statement clears it (before F1-07 both went to
     * cash in the INV journal). */
    const byAccount = await rows<{ code: string; debit: string }>(sql`
      select l.account_code as code, coalesce(sum(l.debit_halalas), 0) as debit
        from journal_entries e join journal_lines l on l.journal_entry_id = e.id
       where e.source = 'debit_note_payment' and l.debit_halalas > 0
         and e.source_id in (select id from debit_note_payments where debit_note_id = ${note._id})
       group by l.account_code order by l.account_code`)
    expect(byAccount.map((r) => [r.code, Number(r.debit)])).toEqual([
      ['1000', note.totalHalalas - 5_000],
      ['1900', 5_000],
    ])
  })
})

describe('tenancy', () => {
  it('another org cannot read, issue or pay a note — 404, never 403', async () => {
    const owner = await harness.token('owner')
    const invoice = await issuedInvoice()
    const draft = (await call('POST', `/invoices/${invoice._id}/debit-notes`, owner, EXTRA)).json() as NoteWire
    const other = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: null })
    expect((await call('GET', `/debit-notes/${draft.id}`, other)).statusCode).toBe(404)
    expect((await call('POST', `/debit-notes/${draft.id}/issue`, other, {})).statusCode).toBe(404)
    expect((await call('POST', `/debit-notes/${draft.id}/payments`, other, { method: 'Cash' }, key('p'))).statusCode).toBe(404)
    expect((await call('POST', `/invoices/${invoice._id}/debit-notes`, other, EXTRA)).statusCode).toBe(404)
  })

  it('lists an invoice’s notes with the issued total', async () => {
    const owner = await harness.token('owner')
    const invoice = await issuedInvoice()
    const a = (await call('POST', `/invoices/${invoice._id}/debit-notes`, owner, EXTRA)).json() as NoteWire
    await call('POST', `/debit-notes/${a.id}/issue`, owner, {})
    await call('POST', `/invoices/${invoice._id}/debit-notes`, owner, EXTRA)
    const list = await call('GET', `/invoices/${invoice._id}/debit-notes`, owner)
    expect(list.json()).toMatchObject({ debitedHalalas: a.totalHalalas })
    expect((list.json() as { rows: unknown[] }).rows).toHaveLength(2)
  })
})

describe('reversal by credit note', () => {
  const REVERSE = { reasonCode: 'cancellation', reason: 'Flush was not needed after all' }

  interface CreditWire {
    _id: string
    id: string
    status: string
    invoiceId: string | null
    debitNoteId: string | null
    debitNoteCode: string | null
    totalHalalas: number
    taxHalalas: number
    appliedToReceivableHalalas: number
    refundableHalalas: number
    zatca: { documentTypeCode: number; billingReference: string }
  }

  async function issuedNote(): Promise<NoteWire & { invoiceId: string; lines: { _id: string }[] }> {
    const owner = await harness.token('owner')
    const invoice = await issuedInvoice()
    const draft = (await call('POST', `/invoices/${invoice._id}/debit-notes`, owner, EXTRA)).json() as NoteWire
    const issued = await call('POST', `/debit-notes/${draft.id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    return { ...(issued.json() as NoteWire & { lines: { _id: string }[] }), invoiceId: invoice._id }
  }

  async function debitRow(id: string) {
    const [row] = await rows<{ credited_halalas: string; credit_applied_halalas: string; paid_halalas: string; status: string }>(
      sql`select credited_halalas, credit_applied_halalas, paid_halalas, status from debit_notes where id = ${id}`,
    )
    return {
      credited: Number(row!.credited_halalas),
      applied: Number(row!.credit_applied_halalas),
      paid: Number(row!.paid_halalas),
      status: row!.status,
    }
  }

  it('fully reverses an unpaid note: its balance goes to zero, the reversal posts, the invoice is untouched', async () => {
    const owner = await harness.token('owner')
    const dn = await issuedNote()
    const [invBefore] = await rows<Record<string, unknown>>(
      sql`select version, status, credited_halalas, credit_applied_halalas from invoices where id = ${dn.invoiceId}`,
    )

    const drafted = await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, REVERSE)
    expect(drafted.statusCode, drafted.body).toBe(201)
    const cn = drafted.json() as CreditWire
    expect(cn).toMatchObject({
      status: 'draft',
      invoiceId: null,
      debitNoteId: dn._id,
      debitNoteCode: dn.id,
      totalHalalas: dn.totalHalalas,
      zatca: { documentTypeCode: 381, billingReference: dn.id },
    })
    expect(cn.id).toMatch(/^CN-\d{4}-\d{4}$/)

    const issued = await call('POST', `/credit-notes/${cn.id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    expect(issued.json()).toMatchObject({ status: 'issued', appliedToReceivableHalalas: dn.totalHalalas, refundableHalalas: 0 })

    expect(await debitRow(dn._id)).toEqual({ credited: dn.totalHalalas, applied: dn.totalHalalas, paid: 0, status: 'issued' })
    const read = (await call('GET', `/debit-notes/${dn.id}`, owner)).json() as NoteWire
    expect(read.balanceHalalas).toBe(0)

    const lines = await journal('credit_note', cn._id)
    const byAccount = sumByAccount(lines)
    expect(incomeNet(byAccount, 'debit')).toBe(dn.subtotalHalalas)
    expect(byAccount['2100']?.debit).toBe(dn.taxHalalas)
    expect(byAccount['1100']?.credit).toBe(dn.totalHalalas)
    expect(byAccount['2300']).toBeUndefined()

    const [invAfter] = await rows<Record<string, unknown>>(
      sql`select version, status, credited_halalas, credit_applied_halalas from invoices where id = ${dn.invoiceId}`,
    )
    expect(invAfter).toEqual(invBefore)

    /* Nothing left: no further reversal, no payment, and a second issue is a conflict. */
    expect((await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, REVERSE)).statusCode).toBe(422)
    expect((await call('POST', `/debit-notes/${dn.id}/payments`, owner, { method: 'Cash' }, key('p'))).statusCode).toBe(422)
    expect((await call('POST', `/credit-notes/${cn.id}/issue`, owner, {})).statusCode).toBe(409)
    expect(await journal('credit_note', cn._id)).toHaveLength(lines.length)

    const list = (await call('GET', `/debit-notes/${dn.id}/credit-notes`, owner)).json() as {
      creditedHalalas: number
      balanceHalalas: number
      rows: CreditWire[]
    }
    expect(list).toMatchObject({ creditedHalalas: dn.totalHalalas, balanceHalalas: 0 })
    expect(list.rows.map((r) => r.id)).toEqual([cn.id])
  })

  it('reverses part of a note by quantity, and refuses more than was billed', async () => {
    const owner = await harness.token('owner')
    const dn = await issuedNote()
    const labour = dn.lines[1]!._id
    const part = await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, {
      ...REVERSE,
      lines: [{ debitNoteLineId: labour, qty: 0.5 }],
    })
    expect(part.statusCode, part.body).toBe(201)
    const cn = part.json() as CreditWire
    expect(cn.totalHalalas).toBe(5_000 + 750)
    expect((await call('POST', `/credit-notes/${cn.id}/issue`, owner, {})).statusCode).toBe(200)
    expect(await debitRow(dn._id)).toMatchObject({ credited: 5_750, applied: 5_750 })

    const over = await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, {
      ...REVERSE,
      lines: [{ debitNoteLineId: labour, qty: 0.75 }],
    })
    expect(over.statusCode, over.body).toBe(422)
    const foreign = await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, {
      ...REVERSE,
      lines: [{ debitNoteLineId: '01JZZZZZZZZZZZZZZZZZZZZZZZ', qty: 1 }],
    })
    expect(foreign.statusCode).toBe(400)
    const twice = await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, {
      ...REVERSE,
      lines: [
        { debitNoteLineId: labour, qty: 0.25 },
        { debitNoteLineId: labour, qty: 0.25 },
      ],
    })
    expect(twice.statusCode).toBe(400)

    /* "Omit lines" reverses exactly what is left: the parts line and half the labour. */
    const rest = (await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, REVERSE)).json() as CreditWire
    expect((await call('POST', `/credit-notes/${rest.id}/issue`, owner, {})).statusCode).toBe(200)
    expect(await debitRow(dn._id)).toMatchObject({ credited: dn.totalHalalas, applied: dn.totalHalalas })
  })

  it('a paid note reverses into a refund owed, paid back from the debit note’s own money', async () => {
    const owner = await harness.token('owner')
    const dn = await issuedNote()
    const paid = await call('POST', `/debit-notes/${dn.id}/payments`, owner, { amountHalalas: 10_000, method: 'Cash' }, key('p'))
    expect(paid.statusCode, paid.body).toBe(201)

    const cn = (await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, REVERSE)).json() as CreditWire
    const issued = await call('POST', `/credit-notes/${cn.id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const outstanding = dn.totalHalalas - 10_000
    expect(issued.json()).toMatchObject({ appliedToReceivableHalalas: outstanding, refundableHalalas: 10_000 })
    expect(await debitRow(dn._id)).toEqual({ credited: dn.totalHalalas, applied: outstanding, paid: 10_000, status: 'issued' })

    const lines = await journal('credit_note', cn._id)
    const byAccount = sumByAccount(lines)
    expect(byAccount['1100']?.credit).toBe(outstanding)
    expect(byAccount['2300']?.credit).toBe(10_000)

    expect((await call('POST', `/credit-notes/${cn.id}/refund`, owner, { method: 'Cash' })).statusCode).toBe(400)
    const k = key('r')
    const refund = await call('POST', `/credit-notes/${cn.id}/refund`, owner, { method: 'Cash' }, k)
    expect(refund.statusCode, refund.body).toBe(201)
    expect((refund.json() as { creditNote: { refundedHalalas: number } }).creditNote.refundedHalalas).toBe(10_000)
    expect((await call('POST', `/credit-notes/${cn.id}/refund`, owner, { method: 'Cash' }, k)).json()).toEqual(refund.json())
    expect((await call('POST', `/credit-notes/${cn.id}/refund`, owner, { method: 'Cash' }, key('r'))).statusCode).toBe(422)

    const [r] = await rows<{ debit_note_id: string; invoice_id: string | null }>(
      sql`select debit_note_id, invoice_id from credit_note_refunds where credit_note_id = ${cn._id}`,
    )
    expect(r).toEqual({ debit_note_id: dn._id, invoice_id: null })
    const cash = await rows<{ account_code: string; debit_halalas: string; credit_halalas: string }>(sql`
      select l.account_code, l.debit_halalas, l.credit_halalas
        from journal_entries e join journal_lines l on l.journal_entry_id = e.id
       where e.source = 'credit_note_refund'
         and e.source_id in (select id from credit_note_refunds where credit_note_id = ${cn._id})`)
    expect(cash.find((l) => l.account_code === '1000')?.credit_halalas).toBe('10000')
    expect(cash.find((l) => l.account_code === '2300')?.debit_halalas).toBe('10000')
  })

  it('only an issued debit note is reversed', async () => {
    const owner = await harness.token('owner')
    const invoice = await issuedInvoice()
    const draft = (await call('POST', `/invoices/${invoice._id}/debit-notes`, owner, EXTRA)).json() as NoteWire
    expect((await call('POST', `/debit-notes/${draft.id}/credit-notes`, owner, REVERSE)).statusCode).toBe(422)
    await call('POST', `/debit-notes/${draft.id}/cancel`, owner, {})
    expect((await call('POST', `/debit-notes/${draft.id}/credit-notes`, owner, REVERSE)).statusCode).toBe(422)
  })

  it('needs invoices:e, and another org sees nothing — 404', async () => {
    const owner = await harness.token('owner')
    const dn = await issuedNote()
    for (const role of ['frontdesk', 'technician'] as const) {
      expect((await call('POST', `/debit-notes/${dn.id}/credit-notes`, await harness.token(role), REVERSE)).statusCode, role).toBe(403)
    }
    const cn = (await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, REVERSE)).json() as CreditWire
    const other = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: null })
    expect((await call('POST', `/debit-notes/${dn.id}/credit-notes`, other, REVERSE)).statusCode).toBe(404)
    expect((await call('GET', `/debit-notes/${dn.id}/credit-notes`, other)).statusCode).toBe(404)
    expect((await call('POST', `/credit-notes/${cn.id}/issue`, other, {})).statusCode).toBe(404)
    expect((await call('GET', `/credit-notes/${cn.id}`, other)).statusCode).toBe(404)
    expect((await call('GET', `/credit-notes/${cn.id}`, owner)).json()).toMatchObject({ debitNoteCode: dn.id })
  })

  it('the credit-note list finds a reversal by its debit note, and judges its standing as the issue route will', async () => {
    const owner = await harness.token('owner')
    const accountant = await harness.token('accountant')
    const ceiling = ceilingHalalas('accountant') as number
    const invoice = await issuedInvoice()
    /* One line worth about 1.5× the accountant's ceiling (VAT included). */
    const big = { ...EXTRA, lines: [{ description: 'Engine work', kind: 'labour', qty: 1, unitPriceHalalas: Math.floor((ceiling * 1.5) / 1.15) }] }
    const dnDraft = (await call('POST', `/invoices/${invoice._id}/debit-notes`, owner, big)).json() as NoteWire & { lines: { _id: string }[] }
    const dn = (await call('POST', `/debit-notes/${dnDraft.id}/issue`, owner, {})).json() as NoteWire & { lines: { _id: string }[] }
    const half = { ...REVERSE, lines: [{ debitNoteLineId: dn.lines[0]!._id, qty: 0.5 }] }
    const first = (await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, half)).json() as CreditWire
    expect((await call('POST', `/credit-notes/${first.id}/issue`, owner, {})).statusCode).toBe(200)

    /* The rest is under the ceiling on its own, over it with what is already reversed. */
    const rest = (await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, REVERSE)).json() as CreditWire
    expect(rest.totalHalalas).toBeLessThan(ceiling)
    const list = await call('GET', `/credit-notes?q=${encodeURIComponent(dn.id)}`, accountant)
    expect(list.statusCode, list.body).toBe(200)
    const rows = (list.json() as { rows: (CreditWire & { standing: { issueWithinCeiling: boolean } })[] }).rows
    expect(rows.map((r) => r.id).sort()).toEqual([first.id, rest.id].sort())
    expect(rows.find((r) => r.id === rest.id)!.standing.issueWithinCeiling).toBe(false)
    expect((await call('POST', `/credit-notes/${rest.id}/issue`, accountant, {})).statusCode).toBe(403)
  })

  it('the database refuses a credit note that names both an invoice and a debit note, or neither', async () => {
    const owner = await harness.token('owner')
    const dn = await issuedNote()
    const cn = (await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, REVERSE)).json() as CreditWire
    const attempt = (statement: ReturnType<typeof sql>) =>
      rows(statement).then(
        () => 'ok',
        (err: { cause?: { constraint_name?: string } }) => err.cause?.constraint_name ?? String(err),
      )
    expect(
      await attempt(sql`update credit_notes set invoice_id = ${dn.invoiceId}, invoice_code = 'X', invoice_issued_at = now() where id = ${cn._id}`),
    ).toBe('credit_notes_one_reference')
    expect(
      await attempt(sql`update credit_notes set debit_note_id = null, debit_note_code = null, debit_note_issued_at = null where id = ${cn._id}`),
    ).toBe('credit_notes_one_reference')
  })

  it('the database keeps a reversal inside its tenant and its debit note, and freezes it once issued', async () => {
    const owner = await harness.token('owner')
    const dn = await issuedNote()
    const otherDn = await issuedNote()
    const cn = (await call('POST', `/debit-notes/${dn.id}/credit-notes`, owner, REVERSE)).json() as CreditWire
    const failure = (statement: ReturnType<typeof sql>) =>
      rows(statement).then(
        () => 'ok',
        (err: { cause?: { constraint_name?: string; message?: string } }) => err.cause?.constraint_name ?? err.cause?.message ?? String(err),
      )

    /* Another org's row cannot name this org's debit note: the FK is (org_id, id).
     *  Which of the note's composite keys refuses the move first is Postgres's
     *  choice and not the point — every name here is a composite, tenant-scoped
     *  key, so the assertion is "refused by one of them", not "refused by that
     *  one". `credit_note_lines_credit_note_fk` joined the set in `drizzle/0187`,
     *  which converted the note→lines reference from a single-column key; it now
     *  covers the row more tightly than the two that were here before. */
    expect(await failure(sql`update credit_notes set org_id = ${SEED.otherOrgId} where id = ${cn._id}`)).toMatch(
      /credit_notes_debit_note_fk|credit_note_lines_debit_note_line_fk|credit_note_lines_credit_note_fk/,
    )
    /* A line may only credit a line of the note's own debit note. */
    const [foreignLine] = await rows<{ id: string }>(sql`select id from debit_note_lines where debit_note_id = ${otherDn._id} limit 1`)
    expect(await failure(sql`update credit_note_lines set debit_note_line_id = ${foreignLine!.id} where credit_note_id = ${cn._id}`)).toMatch(
      /not on the debit note/,
    )

    expect((await call('POST', `/credit-notes/${cn.id}/issue`, owner, {})).statusCode).toBe(200)
    expect(await failure(sql`update credit_notes set debit_note_code = 'DN-FORGED' where id = ${cn._id}`)).toMatch(/is issued/)
    expect(await failure(sql`update credit_notes set debit_note_id = ${otherDn._id} where id = ${cn._id}`)).toMatch(/is issued/)
    const [line] = await rows<{ id: string }>(sql`select id from debit_note_lines where debit_note_id = ${dn._id} order by sort desc limit 1`)
    expect(await failure(sql`update credit_note_lines set debit_note_line_id = ${line!.id} where credit_note_id = ${cn._id} and debit_note_line_id <> ${line!.id}`)).toMatch(
      /issued note/,
    )
  })
})
