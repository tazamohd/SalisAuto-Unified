/** Matching (finance F1-07, Odoo `account.partial.reconcile` /
 *  `account.full.reconcile`, `server/src/accounting/reconcile.ts`).
 *
 *   - `reconcileLines` matches one partner's lines on one reconcilable
 *     account, credits oldest first; one partial per pair; a group whose
 *     residuals all reach zero gets one matching number (`A00001`, …) on every
 *     line and partial, and each new full match takes the next number;
 *   - lines on a non-reconcilable account, on different accounts or of
 *     different partners are refused (422, both languages);
 *   - `unreconcilePartial` soft-deletes the partial, gives its amount back to
 *     both lines and clears the group's number;
 *   - nothing here updates a posted `journal_lines` row: only the mutable
 *     twins move.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { reconcileLines, unreconcilePartial } from '../src/accounting/reconcile'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { ApiError } from '../src/http/errors'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const principal = () => systemPrincipal(SEED.orgId, SEED.systemUserId)
const key = () => `rec-${crypto.randomUUID()}`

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

let phoneSeq = 0
async function customer(name: string): Promise<{ id: string; partnerId: string }> {
  phoneSeq += 1
  const created = await call('POST', '/customers', await harness.token('owner'), { name, phone: `+966 56 ${400 + phoneSeq} ${5000 + phoneSeq}` })
  expect(created.statusCode, created.body).toBe(201)
  const row = created.json() as { _id: string; partnerId: string }
  return { id: row._id, partnerId: row.partnerId }
}

/** A SAR 100 + VAT invoice; returns its receivable line. */
async function invoiceLine(c: { id: string }, name: string): Promise<string> {
  const owner = await harness.token('owner')
  const created = await call(
    'POST',
    '/invoices',
    owner,
    { customerId: c.id, customerName: name, dueDate: '2027-06-30', lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }] },
    key(),
  )
  expect(created.statusCode, created.body).toBe(201)
  const id = (created.json() as { _id: string })._id
  expect((await call('POST', `/invoices/${id}/issue`, owner, {})).statusCode).toBe(200)
  const [line] = await rows<{ id: string }>(sql`
    select l.id from journal_lines l
      join journal_entries e on e.id = l.journal_entry_id
      join journal_line_reconcile_state s on s.journal_line_id = l.id
     where e.source = 'invoice' and e.source_id = ${id} and l.debit_halalas > 0`)
  return line!.id
}

/** An on-account cash payment; returns its receivable (credit) line and its cash line. */
async function onAccount(partnerId: string, amountHalalas: number): Promise<{ receivable: string; cash: string }> {
  const res = await call('POST', '/accounting/payments', await harness.token('accountant'), { paymentType: 'inbound', partnerId, amountHalalas, method: 'Cash' }, key())
  expect(res.statusCode, res.body).toBe(201)
  const moveId = (res.json() as { moveId: string }).moveId
  const lines = await rows<{ id: string; sort: number }>(sql`select id, sort from journal_lines where journal_entry_id = ${moveId} order by sort`)
  return { cash: lines[0]!.id, receivable: lines[1]!.id }
}

async function stateOf(lineId: string): Promise<{ residual: number; number: string | null }> {
  const [row] = await rows<{ residual: string; matching_number: string | null }>(sql`
    select amount_residual_halalas as residual, matching_number from journal_line_reconcile_state where journal_line_id = ${lineId}`)
  return { residual: Number(row!.residual), number: row!.matching_number }
}

async function refusal(run: () => Promise<unknown>): Promise<ApiError> {
  try {
    await run()
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError)
    return error as ApiError
  }
  throw new Error('expected a refusal')
}

describe('reconcileLines', () => {
  it('matches two payments against one invoice and stamps one number on the whole group', async () => {
    const c = await customer('Rec Group')
    const invoice = await invoiceLine(c, 'Rec Group')
    const first = await onAccount(c.partnerId, 4_000)
    const second = await onAccount(c.partnerId, 7_500)
    const linesBefore = await rows(sql`select id, debit_halalas, credit_halalas, account_id from journal_lines where id in (${invoice}, ${first.receivable}, ${second.receivable}) order by id`)

    const result = await withTenant(harness.handle.db, principal(), (tx) => reconcileLines(tx, principal(), [invoice, first.receivable, second.receivable]))
    expect(result.partials.map((p) => [p.debitLineId, p.creditLineId, p.amountHalalas])).toEqual([
      [invoice, first.receivable, 4_000],
      [invoice, second.receivable, 7_500],
    ])
    expect(result.matchingNumbers).toHaveLength(1)
    const number = result.matchingNumbers[0]!
    expect(number).toMatch(/^A\d{5}$/)
    for (const line of [invoice, first.receivable, second.receivable]) {
      expect(await stateOf(line)).toEqual({ residual: 0, number })
    }
    const partials = await rows<{ full_reconcile_number: string | null }>(sql`
      select full_reconcile_number from journal_line_partial_reconciles where debit_line_id = ${invoice} and deleted_at is null`)
    expect(partials.map((p) => p.full_reconcile_number)).toEqual([number, number])
    /* The posted lines themselves did not move. */
    expect(await rows(sql`select id, debit_halalas, credit_halalas, account_id from journal_lines where id in (${invoice}, ${first.receivable}, ${second.receivable}) order by id`)).toEqual(linesBefore)

    /* The next full match takes the next number. */
    const d = await customer('Rec Next')
    const next = await invoiceLine(d, 'Rec Next')
    const pay = await onAccount(d.partnerId, 11_500)
    const again = await withTenant(harness.handle.db, principal(), (tx) => reconcileLines(tx, principal(), [next, pay.receivable]))
    expect(Number(again.matchingNumbers[0]!.slice(1))).toBeGreaterThan(Number(number.slice(1)))
  })

  it('leaves a partial match unnumbered with the rest open', async () => {
    const c = await customer('Rec Partial')
    const invoice = await invoiceLine(c, 'Rec Partial')
    const pay = await onAccount(c.partnerId, 3_000)
    const result = await withTenant(harness.handle.db, principal(), (tx) => reconcileLines(tx, principal(), [invoice, pay.receivable]))
    expect(result.matchingNumbers).toEqual([])
    expect(await stateOf(invoice)).toEqual({ residual: 11_500 - 3_000, number: null })
    expect(await stateOf(pay.receivable)).toEqual({ residual: 0, number: null })
  })

  it('refuses a non-reconcilable line, lines of different accounts and lines of different partners', async () => {
    const c = await customer('Rec Refuse A')
    const other = await customer('Rec Refuse B')
    const invoice = await invoiceLine(c, 'Rec Refuse A')
    const mine = await onAccount(c.partnerId, 1_000)
    const theirs = await onAccount(other.partnerId, 1_000)

    for (const lines of [
      [invoice, mine.cash],
      [invoice, theirs.receivable],
    ]) {
      const error = await refusal(() => withTenant(harness.handle.db, principal(), (tx) => reconcileLines(tx, principal(), lines)))
      expect(error.status).toBe(422)
      expect(error.messages?.ar).toBeTruthy()
    }
    expect((await stateOf(invoice)).residual).toBe(11_500)
  })
})

describe('unreconcilePartial', () => {
  it('gives the amount back to both lines and clears the group’s number', async () => {
    const c = await customer('Rec Undo')
    const invoice = await invoiceLine(c, 'Rec Undo')
    const first = await onAccount(c.partnerId, 5_000)
    const second = await onAccount(c.partnerId, 6_500)
    const result = await withTenant(harness.handle.db, principal(), (tx) => reconcileLines(tx, principal(), [invoice, first.receivable, second.receivable]))
    expect(result.matchingNumbers).toHaveLength(1)

    const undone = result.partials.find((p) => p.creditLineId === second.receivable)!
    await withTenant(harness.handle.db, principal(), (tx) => unreconcilePartial(tx, principal(), undone.id))

    expect(await stateOf(invoice)).toEqual({ residual: 6_500, number: null })
    expect(await stateOf(first.receivable)).toEqual({ residual: 0, number: null })
    expect(await stateOf(second.receivable)).toEqual({ residual: -6_500, number: null })
    const [gone] = await rows<{ deleted_at: unknown }>(sql`select deleted_at from journal_line_partial_reconciles where id = ${undone.id}`)
    expect(gone!.deleted_at).not.toBeNull()
  })
})
