/** Bank reconciliation (finance F2-10): the CSV import, the ranked match
 *  queue, and the two book-side targets `drizzle/0159` added.
 *
 *   - `POST /bank-statements/import` is all-or-nothing, refuses an unknown
 *     column by name, refuses a line it already holds and a line the file
 *     repeats, and has a dry run that needs only `accounting:v`;
 *   - `POST /bank-statements/sync` is a 503 in both languages, because no bank
 *     feed exists (register row G-21, docs/gov-access/bank-feed.md);
 *   - `GET /bank-statements/match-queue` ranks candidates, is direction-aware,
 *     offers only *posted* journal entries, and never offers a book entry a
 *     second time;
 *   - `POST /bank-statements/:id/match` records one match, is idempotent,
 *     refuses two targets, refuses a draft entry and refuses a book entry
 *     another line already holds — and **posts nothing to the general
 *     ledger**, which is asserted by counting `journal_entries` and reading
 *     the cash account's balance either side of a payment match, a
 *     journal-entry match, and both replays.
 *
 *  Every figure is read back out of PostgreSQL on the auth plane.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { BANK_STATEMENT_IMPORT_HEADER } from '@salis/contract'
import { BANK_MATCH_MIN_SCORE } from '@salis/contract/rules'
import { withAuthPlane } from '../src/auth/context'
import { postJournalEntry } from '../src/accounting/posting'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** The bank account label every line this suite writes carries, so a read can
 *  tell its own fixtures from the seed's five lines. */
const ACCOUNT = 'F2-10 Test Account'

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function lineCount(): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n from bank_statements where bank_account = ${ACCOUNT} and deleted_at is null`,
  )
  return row!.n
}

/** `journal_entries` and the cash account's balance in one read — the two
 *  figures a match must not move. */
async function ledgerState(): Promise<{ entries: number; cashHalalas: number }> {
  const [row] = await rows<{ entries: number; cash: string | number }>(sql`
    select (select count(*)::int from journal_entries where org_id = ${SEED.orgId} and deleted_at is null) as entries,
           (select balance_halalas from chart_of_accounts
             where org_id = ${SEED.orgId} and code = '1000' and deleted_at is null)                        as cash
  `)
  return { entries: row!.entries, cashHalalas: Number(row!.cash) }
}

interface CsvLine {
  statementDate: string
  description: string
  reference: string
  amountHalalas: number
  direction: 'credit' | 'debit'
}

function csv(lines: CsvLine[], account: string | null = ACCOUNT): string {
  const body = lines.map((line) =>
    [
      line.statementDate,
      line.description,
      line.reference,
      account ?? '',
      String(line.amountHalalas),
      line.direction,
    ].join(','),
  )
  return [BANK_STATEMENT_IMPORT_HEADER, ...body].join('\n')
}

function importCsv(
  text: string,
  options: { role?: 'accountant' | 'owner' | 'frontdesk'; dryRun?: boolean; bankAccount?: string } = {},
) {
  return api(options.role ?? 'accountant').post(
    '/api/v1/bank-statements/import',
    undefined,
    { csv: text, ...(options.bankAccount ? { bankAccount: options.bankAccount } : {}) },
    options.dryRun ? { query: { dryRun: 'true' } } : undefined,
  )
}

interface QueueSuggestion {
  id: string
  kind: 'receipt' | 'account_payment' | 'journal_entry'
  code: string | null
  label: string
  amountHalalas: number
  score: number
  confidence: string
  reasons: string[]
}

interface QueueRow {
  _id: string
  statementDate: string
  reference: string | null
  bankAccount: string | null
  amountHalalas: number
  direction: 'credit' | 'debit'
  suggestions: QueueSuggestion[]
}

interface Queue {
  minScore: number
  suggestionLimit: number
  totals: {
    openCount: number
    matchedCount: number
    openCreditHalalas: number
    openDebitHalalas: number
  }
  linesWithSuggestions: number
  truncated: boolean
  rows: QueueRow[]
}

async function queue(): Promise<Queue> {
  return expectStatus(await api('accountant').get('/api/v1/bank-statements/match-queue'), 200) as Queue
}

/** One line of this suite's own, by the reference it was imported with. */
async function mine(reference: string): Promise<QueueRow> {
  const found = (await queue()).rows.find((row) => row.reference === reference)
  expect(found, `the queue carries the line ${reference}`).toBeTruthy()
  return found!
}

/** A posted entry through the real gateway, so its lines, its balances and its
 *  status are the ones a route would see. */
async function postEntry(
  entryDate: string,
  ref: string,
  lines: { accountCode: string; debitHalalas?: number; creditHalalas?: number }[],
): Promise<string> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return postJournalEntry(
      tx as never,
      { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'owner', scope: 'all' } as never,
      {
        journal: 'MISC',
        entryDate,
        ref,
        narration: `F2-10 ${ref}`,
        source: 'test',
        sourceId: ulid(),
        lines: lines.map((line) => ({
          accountCode: line.accountCode,
          debitHalalas: line.debitHalalas ?? 0,
          creditHalalas: line.creditHalalas ?? 0,
          narration: null,
        })),
      } as never,
    ) as Promise<string>
  })
}

/* ======================================================= the import =========== */

describe('POST /bank-statements/import', () => {
  it('refuses an unknown column by name, and names the accepted set', async () => {
    const before = await lineCount()
    const reply = await importCsv('statementDate,description,amount\n2026-05-01,Fee,1200')
    const body = expectStatus(reply, 400)
    expect(body.error.field).toBe('csv')
    expect(body.error.message).toContain('amount')
    expect(body.error.message).toContain('amountHalalas')
    expect(await lineCount()).toBe(before)
  })

  it('dry-runs on accounting:v alone, writing nothing, where the write needs accounting:c', async () => {
    const before = await lineCount()
    const text = csv([
      { statementDate: '2026-05-01', description: 'Dry run one', reference: 'F210-DRY-1', amountHalalas: 25_000, direction: 'credit' },
      { statementDate: '2026-05-02', description: 'Dry run two', reference: 'F210-DRY-2', amountHalalas: 1_200, direction: 'debit' },
    ])
    /* The owner holds `accounting: vax` and not `c`. */
    expect(expectStatus(await importCsv(text, { role: 'owner', dryRun: true }), 200)).toMatchObject({
      dryRun: true,
      rows: 2,
      valid: 2,
      imported: 0,
      errors: [],
    })
    expectStatus(await importCsv(text, { role: 'owner' }), 403)
    expect(await lineCount()).toBe(before)
  })

  it('writes every line of a good file, and takes the account once for the whole file', async () => {
    const before = await lineCount()
    const text = csv(
      [
        { statementDate: '2026-05-04', description: 'Transfer in', reference: 'F210-IN-1', amountHalalas: 480_000, direction: 'credit' },
        { statementDate: '2026-05-05', description: 'Bank charge', reference: 'F210-FEE-1', amountHalalas: 2_500, direction: 'debit' },
      ],
      null,
    )
    expect(expectStatus(await importCsv(text, { bankAccount: ACCOUNT }), 201)).toMatchObject({
      dryRun: false,
      rows: 2,
      valid: 2,
      imported: 2,
      errors: [],
    })
    expect(await lineCount()).toBe(before + 2)
    const [row] = await rows<{ bank_account: string; matched: boolean; match_targets: number }>(sql`
      select bank_account,
             matched,
             (matched_receipt_id is not null)::int + (matched_account_payment_id is not null)::int
               + (matched_journal_entry_id is not null)::int as match_targets
        from bank_statements where reference = 'F210-IN-1'
    `)
    expect(row).toMatchObject({ bank_account: ACCOUNT, matched: false, match_targets: 0 })
  })

  it('refuses a line it already holds, and a line the file repeats, writing nothing either way', async () => {
    const before = await lineCount()
    const again = csv([
      { statementDate: '2026-05-04', description: 'Transfer in', reference: 'F210-IN-1', amountHalalas: 480_000, direction: 'credit' },
      { statementDate: '2026-05-09', description: 'Genuinely new', reference: 'F210-NEW-1', amountHalalas: 9_900, direction: 'credit' },
    ])
    const held = expectStatus(await importCsv(again), 422)
    expect(held).toMatchObject({ imported: 0, rows: 2, valid: 1 })
    expect(held.errors).toHaveLength(1)
    expect(held.errors[0]).toMatchObject({ line: 2, message: 'this statement line is already imported' })
    /* The one good line of a refused file is not written. */
    expect(await lineCount()).toBe(before)

    const twice: CsvLine = {
      statementDate: '2026-05-11',
      description: 'Same fee twice',
      reference: 'F210-TWICE',
      amountHalalas: 5_000,
      direction: 'debit',
    }
    const repeated = expectStatus(await importCsv(csv([twice, twice])), 422)
    expect(repeated.errors[0]).toMatchObject({ line: 3, message: 'this statement line is already in the file' })
    expect(await lineCount()).toBe(before)
  })

  it('refuses a bad row without writing the good ones, and refuses a header with no lines', async () => {
    const before = await lineCount()
    const text = [
      BANK_STATEMENT_IMPORT_HEADER,
      `2026-05-12,Good line,F210-GOOD-1,${ACCOUNT},7700,credit`,
      `2026-05-13,Bad direction,F210-BAD-1,${ACCOUNT},7700,sideways`,
    ].join('\n')
    const refused = expectStatus(await importCsv(text), 422)
    expect(refused.imported).toBe(0)
    expect(refused.errors.some((error: { line: number }) => error.line === 3)).toBe(true)
    expect(await lineCount()).toBe(before)

    const empty = expectStatus(await importCsv(BANK_STATEMENT_IMPORT_HEADER), 400)
    expect(empty.error.field).toBe('csv')
  })
})

/* ========================================================== the feed ========== */

describe('POST /bank-statements/sync', () => {
  it('refuses with 503 in both languages, because no bank feed is configured', async () => {
    const body = expectStatus(await api('accountant').post('/api/v1/bank-statements/sync', undefined), 503)
    expect(body.error.code).toBe('external_dependency_unavailable')
    expect(body.error.messages.en).toMatch(/\S/)
    /* Arabic, not an English string copied into the Arabic slot. */
    expect(body.error.messages.ar).toMatch(/[؀-ۿ]/)
    expect(body.error.messages.ar).not.toBe(body.error.messages.en)
  })

  it('needs accounting:c, like the import it stands in for', async () => {
    expectStatus(await api('frontdesk').post('/api/v1/bank-statements/sync', undefined), 403)
    expectStatus(await api('owner').post('/api/v1/bank-statements/sync', undefined), 403)
  })
})

/* ==================================================== the match queue ========= */

describe('GET /bank-statements/match-queue', () => {
  it('carries the ranking floor, the candidate ceiling and org-wide totals', async () => {
    const body = await queue()
    expect(body.minScore).toBe(BANK_MATCH_MIN_SCORE)
    expect(body.suggestionLimit).toBeGreaterThan(0)
    expect(body.truncated).toBe(false)
    expect(body.rows.length).toBe(body.totals.openCount)

    const [totals] = await rows<{ open: number; matched: number; credit: string; debit: string }>(sql`
      select count(*) filter (where matched = false)::int                                        as open,
             count(*) filter (where matched = true)::int                                          as matched,
             coalesce(sum(amount_halalas) filter (where matched = false and direction = 'credit'), 0)::bigint as credit,
             coalesce(sum(amount_halalas) filter (where matched = false and direction = 'debit'), 0)::bigint  as debit
        from bank_statements where org_id = ${SEED.orgId} and deleted_at is null
    `)
    expect(body.totals.openCount).toBe(totals!.open)
    expect(body.totals.matchedCount).toBe(totals!.matched)
    expect(body.totals.openCreditHalalas).toBe(Number(totals!.credit))
    expect(body.totals.openDebitHalalas).toBe(Number(totals!.debit))

    /* Newest first, the same order `registry.ts` gives the `bankStatements`
     * collection — so the page the screen's board draws is inside the window
     * this queue returns and every selectable line carries its ranking. */
    const dates = body.rows.map((row) => row.statementDate)
    expect(dates).toEqual([...dates].sort().reverse())
  })

  it('offers a receipt to a credit line and never to a debit line', async () => {
    const [receipt] = await rows<{ id: string; amount_halalas: string; receipt_date: string; code: string }>(
      sql`select id, amount_halalas, receipt_date, code from receipts
           where org_id = ${SEED.orgId} and deleted_at is null order by receipt_date limit 1`,
    )
    expect(receipt, 'the seed carries a receipt').toBeTruthy()
    const amount = Number(receipt!.amount_halalas)
    const on = String(receipt!.receipt_date)

    expectStatus(
      await importCsv(
        csv([
          { statementDate: on, description: 'Deposit matching a receipt', reference: 'F210-RCPT-IN', amountHalalas: amount, direction: 'credit' },
          { statementDate: on, description: 'Withdrawal of the same size', reference: 'F210-RCPT-OUT', amountHalalas: amount, direction: 'debit' },
        ]),
      ),
      201,
    )

    const credit = await mine('F210-RCPT-IN')
    const offered = credit.suggestions.find((s) => s.id === receipt!.id)
    expect(offered, 'the receipt is offered to the credit line').toBeTruthy()
    expect(offered!.kind).toBe('receipt')
    /* The amount and the day both agree: 60 + 25. */
    expect(offered!.score).toBeGreaterThanOrEqual(85)
    expect(offered!.reasons).toContain('amount_exact')
    expect(offered!.reasons).toContain('same_day')

    const debit = await mine('F210-RCPT-OUT')
    expect(debit.suggestions.some((s) => s.kind === 'receipt')).toBe(false)
  })

  it('offers an inbound payment to a credit line and an outbound one to a debit line', async () => {
    const inbound = await payment('inbound', 123_400, 'F2-10 Inbound')
    const outbound = await payment('outbound', 98_700, 'F2-10 Outbound')

    expectStatus(
      await importCsv(
        csv([
          { statementDate: inbound.date, description: 'Money in', reference: 'F210-PAY-IN', amountHalalas: inbound.amount, direction: 'credit' },
          { statementDate: outbound.date, description: 'Money out', reference: 'F210-PAY-OUT', amountHalalas: outbound.amount, direction: 'debit' },
        ]),
      ),
      201,
    )

    const credit = await mine('F210-PAY-IN')
    expect(credit.suggestions.map((s) => s.id)).toContain(inbound.id)
    expect(credit.suggestions.map((s) => s.id)).not.toContain(outbound.id)

    const debit = await mine('F210-PAY-OUT')
    expect(debit.suggestions.map((s) => s.id)).toContain(outbound.id)
    expect(debit.suggestions.map((s) => s.id)).not.toContain(inbound.id)
  })

  it('offers a posted journal entry on its cash direction, and never a draft one', async () => {
    /* A bank charge: the cash account is credited, so only a debit line. */
    const fee = await postEntry('2026-06-02', 'F210-JE-FEE', [
      { accountCode: '6000', debitHalalas: 3_300 },
      { accountCode: '1000', creditHalalas: 3_300 },
    ])

    /* A draft entry, written directly: the posting gateway only ever posts, so
     * a draft can exist in the books but must never be offered — it has moved
     * no money, and reconciling to it would assert that it had. */
    const draftId = ulid()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`
        insert into journal_entries (id, org_id, branch_id, code, entry_date, ref, narration,
                                     debit_halalas, credit_halalas, status)
        values (${draftId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'JE-F210-DRAFT', '2026-06-02',
                'F210-JE-DRAFT', 'F2-10 draft', 3300, 3300, 'draft')`),
    )
    /* Both legs in one statement: the ledger's balance check is a constraint
     * trigger, so a half-written entry is refused at statement end — which is
     * the point of it, and the reason this fixture cannot be built one line at
     * a time. */
    const draftExpenseLine = ulid()
    const draftCashLine = ulid()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`
        insert into journal_lines (id, org_id, branch_id, journal_entry_id, account_id, account_code,
                                   debit_halalas, credit_halalas, sort)
        select case when a.code = '6000' then ${draftExpenseLine} else ${draftCashLine} end,
               ${SEED.orgId}, ${SEED.mainBranchId}, ${draftId}, a.id, a.code,
               case when a.code = '6000' then 3300 else 0 end,
               case when a.code = '6000' then 0 else 3300 end,
               case when a.code = '6000' then 1 else 2 end
          from chart_of_accounts a
         where a.org_id = ${SEED.orgId} and a.code in ('6000', '1000')`),
    )

    expectStatus(
      await importCsv(
        csv([
          { statementDate: '2026-06-02', description: 'Charge on the account', reference: 'F210-JE-DEBIT', amountHalalas: 3_300, direction: 'debit' },
          { statementDate: '2026-06-02', description: 'Credit of the same size', reference: 'F210-JE-CREDIT', amountHalalas: 3_300, direction: 'credit' },
        ]),
      ),
      201,
    )

    const debit = await mine('F210-JE-DEBIT')
    expect(debit.suggestions.map((s) => s.id)).toContain(fee)
    expect(debit.suggestions.map((s) => s.id)).not.toContain(draftId)

    /* The same entry is not offered the other way: its cash leg went one way. */
    const credit = await mine('F210-JE-CREDIT')
    expect(credit.suggestions.map((s) => s.id)).not.toContain(fee)
    expect(credit.suggestions.map((s) => s.id)).not.toContain(draftId)
  })

  it('stops offering a book entry once a line holds it', async () => {
    const paid = await payment('inbound', 77_700, 'F2-10 Used Once')
    expectStatus(
      await importCsv(
        csv([
          { statementDate: paid.date, description: 'First sight', reference: 'F210-ONCE-A', amountHalalas: paid.amount, direction: 'credit' },
          { statementDate: paid.date, description: 'Second sight', reference: 'F210-ONCE-B', amountHalalas: paid.amount, direction: 'credit' },
        ]),
      ),
      201,
    )
    const first = await mine('F210-ONCE-A')
    expect((await mine('F210-ONCE-B')).suggestions.map((s) => s.id)).toContain(paid.id)

    expectStatus(
      await api('accountant').post('/api/v1/bank-statements/:id/match', { id: first._id }, { accountPaymentId: paid.id }),
      200,
    )
    expect((await mine('F210-ONCE-B')).suggestions.map((s) => s.id)).not.toContain(paid.id)
  })
})

/** A payment on account through the Register Payment wizard, read back so the
 *  fixture's date and amount are the ones the books hold rather than the ones
 *  this file guessed.
 *
 *  **The method matters, and `Cash` is the default here for a reason.** Only a
 *  method line that carries a payment account clears immediately
 *  (`templates/seed-finance-setup.ts` gives one to the `Cash` line and to no
 *  other): that payment posts to the journal's own liquid account and is
 *  `paid`. Every other seeded method — `Bank transfer`, `Cheque`, `Mada` —
 *  posts to the organization's outstanding receipts/payments account and stays
 *  `in_process` until the bank clears it, so no bank line can be reconciled to
 *  it and the route refuses one. The refusal has its own test below; these
 *  fixtures want a payment whose money really is on the bank account. */
async function payment(
  paymentType: 'inbound' | 'outbound',
  amountHalalas: number,
  name: string,
  method = 'Cash',
): Promise<{ id: string; amount: number; date: string }> {
  const customer = expectStatus(
    await api('owner').post('/api/v1/customers', undefined, { name, phone: `+966 55 ${700 + amountHalalas % 200} ${1000 + (amountHalalas % 8000)}` }),
    201,
  ) as { _id: string; partnerId: string }
  if (paymentType === 'outbound') {
    expectStatus(await api('owner').patch('/api/v1/partners/:id', { id: customer.partnerId }, { kind: 'both' }), 200)
  }
  const created = expectStatus(
    await api('accountant').post(
      '/api/v1/accounting/payments',
      undefined,
      { paymentType, partnerId: customer.partnerId, amountHalalas, method },
      { headers: { 'idempotency-key': idemKey('f210') } },
    ),
    201,
  ) as { _id: string }
  const [row] = await rows<{ id: string; amount_halalas: string; payment_date: string; state: string }>(
    sql`select id, amount_halalas, payment_date, state from account_payments where id = ${created._id}`,
  )
  expect(row!.state, 'the fixture payment has moved money').not.toBe('draft')
  return { id: row!.id, amount: Number(row!.amount_halalas), date: String(row!.payment_date) }
}

/* ========================================================== the match ======== */

describe('POST /bank-statements/:id/match', () => {
  it('records a payment and a posted entry, posts nothing, and replays as a no-op', async () => {
    const paid = await payment('inbound', 64_300, 'F2-10 Match Payment')
    const entry = await postEntry('2026-06-10', 'F210-JE-MATCH', [
      { accountCode: '6000', debitHalalas: 4_100 },
      { accountCode: '1000', creditHalalas: 4_100 },
    ])
    expectStatus(
      await importCsv(
        csv([
          { statementDate: paid.date, description: 'Payment to reconcile', reference: 'F210-M-PAY', amountHalalas: paid.amount, direction: 'credit' },
          { statementDate: '2026-06-10', description: 'Entry to reconcile', reference: 'F210-M-JE', amountHalalas: 4_100, direction: 'debit' },
        ]),
      ),
      201,
    )
    const payLine = await mine('F210-M-PAY')
    const entryLine = await mine('F210-M-JE')

    const before = await ledgerState()

    const matchedPayment = expectStatus(
      await api('accountant').post('/api/v1/bank-statements/:id/match', { id: payLine._id }, { accountPaymentId: paid.id }),
      200,
    )
    expect(matchedPayment).toMatchObject({
      matched: true,
      matchedReceiptId: null,
      matchedAccountPaymentId: paid.id,
      matchedJournalEntryId: null,
      matchKind: 'account_payment',
    })

    const matchedEntry = expectStatus(
      await api('accountant').post('/api/v1/bank-statements/:id/match', { id: entryLine._id }, { journalEntryId: entry }),
      200,
    )
    expect(matchedEntry).toMatchObject({
      matched: true,
      matchedAccountPaymentId: null,
      matchedJournalEntryId: entry,
      matchKind: 'journal_entry',
    })

    /* The replay of each is the same row, not a second stamp. */
    for (const [id, body] of [
      [payLine._id, { accountPaymentId: paid.id }],
      [entryLine._id, { journalEntryId: entry }],
    ] as const) {
      const replay = expectStatus(await api('accountant').post('/api/v1/bank-statements/:id/match', { id }, body), 200)
      expect(replay.matched).toBe(true)
    }

    /* **The no-op.** Two matches and two replays moved no money. */
    expect(await ledgerState()).toEqual(before)
  })

  it('refuses two book entries at once, a draft entry, and an entry another line holds', async () => {
    const paid = await payment('inbound', 51_900, 'F2-10 Match Refusals')
    expectStatus(
      await importCsv(
        csv([
          { statementDate: paid.date, description: 'Refusals one', reference: 'F210-R-A', amountHalalas: paid.amount, direction: 'credit' },
          { statementDate: paid.date, description: 'Refusals two', reference: 'F210-R-B', amountHalalas: paid.amount, direction: 'credit' },
        ]),
      ),
      201,
    )
    const a = await mine('F210-R-A')
    const b = await mine('F210-R-B')

    const [receipt] = await rows<{ id: string }>(
      sql`select id from receipts where org_id = ${SEED.orgId} and deleted_at is null order by receipt_date limit 1`,
    )
    const two = expectStatus(
      await api('accountant').post(
        '/api/v1/bank-statements/:id/match',
        { id: a._id },
        { accountPaymentId: paid.id, receiptId: receipt!.id },
      ),
      400,
    )
    expect(two.error.message).toMatch(/not two/i)

    const [draft] = await rows<{ id: string }>(
      sql`select id from journal_entries where org_id = ${SEED.orgId} and status = 'draft' limit 1`,
    )
    expect(draft, 'the draft entry written earlier in this file').toBeTruthy()
    const refusedDraft = expectStatus(
      await api('accountant').post('/api/v1/bank-statements/:id/match', { id: a._id }, { journalEntryId: draft!.id }),
      422,
    )
    expect(refusedDraft.error.field).toBe('journalEntryId')

    /* Neither refusal left the line matched. */
    const [still] = await rows<{ matched: boolean }>(sql`select matched from bank_statements where id = ${a._id}`)
    expect(still!.matched).toBe(false)

    expectStatus(await api('accountant').post('/api/v1/bank-statements/:id/match', { id: a._id }, { accountPaymentId: paid.id }), 200)
    const clash = expectStatus(
      await api('accountant').post('/api/v1/bank-statements/:id/match', { id: b._id }, { accountPaymentId: paid.id }),
      409,
    )
    expect(clash.error.message).toMatch(/already reconciled/i)
  })

  it('refuses a payment that moved no money, and a target no row holds', async () => {
    expectStatus(await importCsv(csv([{ statementDate: '2026-06-20', description: 'Nothing yet', reference: 'F210-NOBODY', amountHalalas: 1_000, direction: 'credit' }])), 201)
    const line = await mine('F210-NOBODY')

    expectStatus(
      await api('accountant').post('/api/v1/bank-statements/:id/match', { id: line._id }, { accountPaymentId: '01JZZZZZZZZZZZZZZZZZZZZZZZ' }),
      404,
    )

    /* A canceled payment: `POST /accounting/payments/:id/cancel` reverses it,
     * and a reversed payment is not a bank movement any more. */
    const paid = await payment('inbound', 42_100, 'F2-10 Cancelled')
    expectStatus(
      await api('accountant').post('/api/v1/accounting/payments/:id/cancel', { id: paid.id }, {}, { headers: { 'idempotency-key': idemKey('f210c') } }),
      200,
    )
    const refused = expectStatus(
      await api('accountant').post('/api/v1/bank-statements/:id/match', { id: line._id }, { accountPaymentId: paid.id }),
      422,
    )
    expect(refused.error.field).toBe('accountPaymentId')
    const [still] = await rows<{ matched: boolean }>(sql`select matched from bank_statements where id = ${line._id}`)
    expect(still!.matched).toBe(false)
  })

  it('is the accountant’s write: the owner and the front desk cannot reconcile', async () => {
    const line = await mine('F210-NOBODY')
    for (const role of ['owner', 'frontdesk'] as const) {
      expectStatus(await api(role).post('/api/v1/bank-statements/:id/match', { id: line._id }, {}), 403)
    }
  })
})

/* ======================================== the database holds the same rule ==== */

describe('bank_statements_one_book_side_check (drizzle/0159)', () => {
  it('refuses a row naming two book sides, whatever writes it', async () => {
    const [receipt] = await rows<{ id: string }>(
      sql`select id from receipts where org_id = ${SEED.orgId} and deleted_at is null limit 1`,
    )
    const [entry] = await rows<{ id: string }>(
      sql`select id from journal_entries where org_id = ${SEED.orgId} and status = 'posted' limit 1`,
    )
    const failure: unknown = await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`
        insert into bank_statements (id, org_id, branch_id, statement_date, description, reference,
                                     bank_account, amount_halalas, direction, matched,
                                     matched_receipt_id, matched_journal_entry_id)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, '2026-06-25', 'Two sides',
                'F210-TWO-SIDES', ${ACCOUNT}, 1000, 'credit', true, ${receipt!.id}, ${entry!.id})`),
    ).then(
      () => null,
      (error: unknown) => error,
    )
    expect(failure, 'the insert is refused').toBeInstanceOf(Error)
    /* By name, so this cannot pass on some other constraint. The driver's own
     * error is the `cause` of the one the query builder throws. */
    const cause = (failure as { cause?: { constraint_name?: string } }).cause
    expect(cause?.constraint_name ?? String(failure)).toBe('bank_statements_one_book_side_check')

    const [written] = await rows<{ n: number }>(
      sql`select count(*)::int as n from bank_statements where reference = 'F210-TWO-SIDES'`,
    )
    expect(written!.n).toBe(0)
  })
})

/* ====================================== the review round on #277 ============= */

/** Seven findings from the review bot, each verified before it was fixed and
 *  each pinned here. They fall into three groups: what the importer accepts
 *  (a date that is not a day, a fingerprint a delimiter can forge), what may
 *  be offered as a book side (money still on an outstanding account, a payment
 *  and its own posting counted twice, candidates starved by a ceiling applied
 *  before the exclusion), and what two accountants can do at the same moment. */
describe('the import, after the review round', () => {
  it('refuses a statement date that is not a real calendar day, by row', async () => {
    const before = await lineCount()
    const reply = await importCsv(
      csv([
        { statementDate: '2026-05-06', description: 'Good row', reference: 'F210-CAL-OK', amountHalalas: 1_000, direction: 'credit' },
        { statementDate: '2026-02-30', description: 'No such day', reference: 'F210-CAL-BAD', amountHalalas: 2_000, direction: 'credit' },
        { statementDate: '2026-13-01', description: 'No such month', reference: 'F210-CAL-WORSE', amountHalalas: 3_000, direction: 'debit' },
      ]),
    )
    /* 422 with a row report — not the 500 a date-range error out of the
     * duplicate read would have produced, which named no row at all. */
    const body = expectStatus(reply, 422)
    const errors = body.errors as { line: number; column: string | null; message: string }[]
    expect(errors.map((e) => e.line)).toEqual([3, 4])
    expect(errors.every((e) => e.column === 'statementDate')).toBe(true)
    expect(errors[0]!.message).toContain('calendar day')
    /* All-or-nothing: the good row did not land either. */
    expect(await lineCount()).toBe(before)
  })

  it('does not read a delimiter in a reference as the end of a field', async () => {
    const before = await lineCount()
    /* Joined on `|`, these two lines are the same string — reference `FEE|001`
     * with description `Monthly charge`, and reference `FEE` with description
     * `001|Monthly charge` — so the file was refused as repeating itself.
     * They are two different movements and both belong in the books. */
    const reply = await importCsv(
      `${BANK_STATEMENT_IMPORT_HEADER}\n` +
        `2026-05-07,Monthly charge,FEE|001,${ACCOUNT},4_400,debit\n`.replace('4_400', '4400') +
        `2026-05-07,001|Monthly charge,FEE,${ACCOUNT},4400,debit`,
    )
    const body = expectStatus(reply, 201)
    expect(body.imported).toBe(2)
    expect(await lineCount()).toBe(before + 2)

    const [held] = await rows<{ n: number }>(
      sql`select count(*)::int as n from bank_statements
           where bank_account = ${ACCOUNT} and statement_date = '2026-05-07' and deleted_at is null`,
    )
    expect(held!.n).toBe(2)
  })
})

describe('what may be offered as a book side, after the review round', () => {
  it('refuses a payment whose money is still on an outstanding account, and never offers it', async () => {
    /* `Bank transfer` is not an immediate method in the seeded setup: the
     * payment posts to outstanding receipts and stays `in_process` until the
     * bank clears it. Its cash never reached the bank account, so a statement
     * line reconciled to it would read as settled over books that had not
     * moved. */
    const waiting = await payment('inbound', 44_100, 'F2-10 Still Waiting', 'Bank transfer')
    const [state] = await rows<{ state: string; cash: number }>(sql`
      select p.state                                                as state,
             (select count(*)::int from journal_lines jl
                join chart_of_accounts a on a.org_id = jl.org_id and a.id = jl.account_id
               where jl.journal_entry_id = p.move_id and a.account_type = 'asset_cash') as cash
        from account_payments p where p.id = ${waiting.id}
    `)
    expect(state!.state).toBe('in_process')
    expect(state!.cash, 'its posting touched no liquid account').toBe(0)

    expectStatus(
      await importCsv(
        csv([
          { statementDate: waiting.date, description: 'Transfer in', reference: 'F210-OUTSTANDING', amountHalalas: waiting.amount, direction: 'credit' },
        ]),
      ),
      201,
    )
    const line = await mine('F210-OUTSTANDING')
    expect(line.suggestions.some((s) => s.id === waiting.id)).toBe(false)

    const refused = expectStatus(
      await api('accountant').post('/api/v1/bank-statements/:id/match', { id: line._id }, { accountPaymentId: waiting.id }),
      422,
    )
    expect(refused.error.field).toBe('accountPaymentId')
    expect(refused.error.message).toContain('outstanding')

    const [after] = await rows<{ matched: boolean }>(
      sql`select matched from bank_statements where id = ${line._id}`,
    )
    expect(after!.matched).toBe(false)
  })

  it('offers a cleared payment once, not also as its own posting', async () => {
    const paid = await payment('inbound', 58_800, 'F2-10 One Movement')
    const [move] = await rows<{ move_id: string }>(
      sql`select move_id from account_payments where id = ${paid.id}`,
    )
    expect(move!.move_id, 'the payment posted an entry').toBeTruthy()

    expectStatus(
      await importCsv(
        csv([
          { statementDate: paid.date, description: 'One movement', reference: 'F210-ONE-MOVEMENT', amountHalalas: paid.amount, direction: 'credit' },
        ]),
      ),
      201,
    )
    const line = await mine('F210-ONE-MOVEMENT')
    /* The payment is offered; the entry it posted is not a second candidate. */
    expect(line.suggestions.some((s) => s.kind === 'account_payment' && s.id === paid.id)).toBe(true)
    expect(line.suggestions.some((s) => s.id === move!.move_id)).toBe(false)

    /* And naming that entry directly is refused, with the payment named as
     * what to use instead — otherwise one booked movement settles two bank
     * movements. */
    const refused = expectStatus(
      await api('accountant').post('/api/v1/bank-statements/:id/match', { id: line._id }, { journalEntryId: move!.move_id }),
      422,
    )
    expect(refused.error.field).toBe('journalEntryId')
    expect(refused.error.message).toContain('payment')

    expectStatus(
      await api('accountant').post('/api/v1/bank-statements/:id/match', { id: line._id }, { accountPaymentId: paid.id }),
      200,
    )
  })

  it('bounds the candidate ceiling on eligible rows, not on historical ones', async () => {
    /* A thousand receipts, every one of them already reconciled, inserted
     * directly: through the API this would be a thousand round trips for a
     * fixture whose only job is to fill the ceiling. Then one new receipt,
     * newer than all of them.
     *
     * With the exclusion applied after `limit`, the candidate read returned
     * these thousand and discarded every one, so the new receipt — and every
     * receipt a tenant books from then on — was never suggested again.
     *
     * The filler dates are deliberately far in the past: the read takes the
     * oldest `CANDIDATE_LIMIT` rows, so the fillers only fill that window if
     * every one of them is older than the receipt this test is looking for. */
    const stamp = ulid().slice(-8)
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`
        insert into receipts (id, org_id, branch_id, code, receipt_date, customer_name, method, amount_halalas, status)
        select 'F210CEIL' || ${stamp} || lpad(n::text, 9, '0'), ${SEED.orgId}, ${SEED.mainBranchId},
               'RC-' || ${stamp} || '-' || lpad(n::text, 4, '0'), date '2020-01-01' + n,
               'Ceiling filler', 'Cash', 1234, 'cleared'
          from generate_series(1, 1000) as n
      `)
      await tx.execute(sql`
        insert into bank_statements (id, org_id, branch_id, statement_date, description, reference,
                                     bank_account, amount_halalas, direction, matched, matched_receipt_id, matched_at)
        select 'F210CLIN' || ${stamp} || lpad(n::text, 9, '0'), ${SEED.orgId}, ${SEED.mainBranchId},
               date '2020-01-01' + n, 'Ceiling filler line', 'CEIL-' || ${stamp} || '-' || lpad(n::text, 4, '0'),
               'F2-10 Ceiling', 1234, 'credit', true,
               'F210CEIL' || ${stamp} || lpad(n::text, 9, '0'), now()
          from generate_series(1, 1000) as n
      `)
    })

    /* The new receipt goes in the same way, because `POST /receipts` only
     * writes a receipt against an invoice and this fixture is about the
     * candidate read, not about invoicing. */
    const freshId = `F210FRESH${stamp}`
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`
        insert into receipts (id, org_id, branch_id, code, receipt_date, customer_name, method, amount_halalas, status)
        values (${freshId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`RC-${stamp}-NEW`}, '2026-08-01',
                'F2-10 After The Ceiling', 'Cash', 31700, 'cleared')`),
    )

    expectStatus(
      await importCsv(
        csv([
          { statementDate: '2026-08-01', description: 'After the ceiling', reference: 'F210-CEILING', amountHalalas: 31_700, direction: 'credit' },
        ]),
      ),
      201,
    )
    const line = await mine('F210-CEILING')
    expect(line.suggestions.some((s) => s.kind === 'receipt' && s.id === freshId)).toBe(true)
  })
})

describe('two accountants at the same moment', () => {
  it('lets exactly one of two concurrent matches of the same payment through', async () => {
    const paid = await payment('inbound', 67_200, 'F2-10 Race')
    expectStatus(
      await importCsv(
        csv([
          { statementDate: paid.date, description: 'Race one', reference: 'F210-RACE-A', amountHalalas: paid.amount, direction: 'credit' },
          { statementDate: paid.date, description: 'Race two', reference: 'F210-RACE-B', amountHalalas: paid.amount, direction: 'credit' },
        ]),
      ),
      201,
    )
    const a = await mine('F210-RACE-A')
    const b = await mine('F210-RACE-B')

    /* Both requests in flight at once, against two different lines and one
     * payment. Each holds only its own line `FOR UPDATE`, so without a lock on
     * the thing they contend for — the payment — neither sees the other and
     * both commit, settling two bank movements from one booked movement. */
    const [first, second] = await Promise.all([
      api('accountant').post('/api/v1/bank-statements/:id/match', { id: a._id }, { accountPaymentId: paid.id }),
      api('accountant').post('/api/v1/bank-statements/:id/match', { id: b._id }, { accountPaymentId: paid.id }),
    ])
    const statuses = [first.status, second.status].sort()
    expect(statuses).toEqual([200, 409])

    const [held] = await rows<{ n: number }>(
      sql`select count(*)::int as n from bank_statements
           where matched_account_payment_id = ${paid.id} and deleted_at is null`,
    )
    expect(held!.n).toBe(1)
  })

  it('has the database behind the lock, by index name', async () => {
    const found = await rows<{ indexname: string }>(sql`
      select indexname from pg_indexes
       where tablename = 'bank_statements' and indexname like 'bank_statements_matched_%_uidx'
       order by indexname
    `)
    expect(found.map((row) => row.indexname)).toEqual([
      'bank_statements_matched_account_payment_uidx',
      'bank_statements_matched_journal_entry_uidx',
    ])

    /* And it refuses the second row even when nothing takes the lock: two
     * lines, one entry, written straight past the route. */
    const entry = await postEntry('2026-06-26', 'F210-INDEX', [
      { accountCode: '1000', debitHalalas: 9_900 },
      { accountCode: '4000', creditHalalas: 9_900 },
    ])
    const insert = (reference: string) =>
      withAuthPlane(harness.handle.db, (tx) =>
        tx.execute(sql`
          insert into bank_statements (id, org_id, branch_id, statement_date, description, reference,
                                       bank_account, amount_halalas, direction, matched, matched_journal_entry_id, matched_at)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, '2026-06-26', 'Index backstop', ${reference},
                  ${ACCOUNT}, 9900, 'credit', true, ${entry}, now())`),
      )
    await insert('F210-INDEX-A')
    const failure = await insert('F210-INDEX-B').then(
      () => null,
      (error: unknown) => error,
    )
    expect(failure, 'the second row is refused').toBeInstanceOf(Error)
    const cause = (failure as { cause?: { constraint_name?: string } }).cause
    expect(cause?.constraint_name ?? String(failure)).toBe('bank_statements_matched_journal_entry_uidx')
  })
})
