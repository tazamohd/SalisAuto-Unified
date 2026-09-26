/** Debit notes (ZATCA 383) over HTTP against PostgreSQL, for an org that is
 *  not onboarded to Phase 2 (the ZATCA path is in `zatca-e2e.test.ts`).
 *
 *  What is pinned: the server prices the note; only an issued tax invoice
 *  takes one (a paid one included — the case a separate receivable exists
 *  for); issue posts the receivable once and freezes the note; the invoice is
 *  never touched; payments are idempotent, capped at the balance and posted;
 *  the approval ceiling applies to the invoice's running debit total; the
 *  lifecycle refuses what it should; and another tenant sees nothing. Money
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
    const byAccount = Object.fromEntries(lines.map((l) => [l.account_code, l]))
    expect(Number(byAccount['1100']?.debit_halalas)).toBe(draft.totalHalalas)
    expect(Number(byAccount['4000']?.credit_halalas)).toBe(draft.subtotalHalalas)
    expect(Number(byAccount['2100']?.credit_halalas)).toBe(draft.taxHalalas)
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
    const cash = await rows<{ debit: string }>(sql`
      select coalesce(sum(l.debit_halalas), 0) as debit
        from journal_entries e join journal_lines l on l.journal_entry_id = e.id
       where e.source = 'debit_note_payment' and l.account_code = '1000'
         and e.source_id in (select id from debit_note_payments where debit_note_id = ${note._id})`)
    expect(Number(cash[0]!.debit)).toBe(note.totalHalalas)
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
