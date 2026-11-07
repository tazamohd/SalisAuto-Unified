/** Bank statement import and the reconciliation match queue — Phase 3 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md, over HTTP against PostgreSQL.
 *
 *  What is pinned here:
 *
 *   - **the CSV import** writes the lines it accepted and nothing else: an
 *     unknown column, a malformed file, a bad row and a repeated row each
 *     refuse, and a refusal writes **no** line (the all-or-nothing promise);
 *   - **a dry run** reports and writes nothing, and needs only `accounting:v`;
 *   - **the live feed does not exist**: `POST /bank-statements/sync` answers
 *     503 with the refusal in both languages, from the port, with no endpoint
 *     anywhere;
 *   - **the match queue** ranks suggestions by the contract's own
 *     `scoreBankMatch`, is direction-aware (a withdrawal is never offered a
 *     receipt), excludes a book entry already matched elsewhere, and reports
 *     totals that are organization aggregates rather than sums of the page;
 *   - **the match extends to a payment and a journal entry** without loosening
 *     the tenant-scoped foreign keys, refuses a draft entry, refuses two
 *     targets at once, refuses a book entry another line already holds, and is
 *     idempotent;
 *   - **and it still posts nothing to the general ledger** for the two kinds
 *     this phase added, replays included — the entry count and 1000's balance
 *     are read back from `journal_entries` and `chart_of_accounts` rather than
 *     from the response. The receipt kind and the no-book-entry kind are held
 *     where they already were, in `tests/gl-coverage.test.ts`, which this
 *     phase did not change.
 *
 *  Every money and ledger figure is read back out of PostgreSQL on the auth
 *  plane, as `receivables.test.ts` does — not from the response the route
 *  produced.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { BANK_STATEMENT_IMPORT_HEADER } from '@salis/contract'
import { BANK_MATCH_MIN_SCORE } from '@salis/contract/rules'
import { withAuthPlane } from '../src/auth/context'
import { ACCOUNT } from '../src/accounting/posting'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const API = '/api/v1'
const freshKey = (prefix: string) => `${prefix}-${crypto.randomUUID()}`

function inject(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown, key?: string) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(key === undefined ? {} : { 'idempotency-key': key }),
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

const post = (url: string, bearer: string, body: unknown = {}, key?: string) =>
  inject('POST', url, bearer, body, key)
const get = (url: string, bearer: string) => inject('GET', url, bearer)

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function lineCount(): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n from bank_statements
         where org_id = ${SEED.orgId} and deleted_at is null`,
  )
  return Number(row?.n ?? 0)
}

async function journalCount(): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n from journal_entries where org_id = ${SEED.orgId} and deleted_at is null`,
  )
  return Number(row?.n ?? 0)
}

async function accountBalance(code: string): Promise<number> {
  const [row] = await rows<{ balance_halalas: string }>(
    sql`select balance_halalas from chart_of_accounts
         where code = ${code} and org_id = ${SEED.orgId} and deleted_at is null`,
  )
  return Number(row?.balance_halalas ?? 0)
}

/** One statement line as the database holds it, found by its description. */
async function storedLine(description: string) {
  const [row] = await rows<{
    id: string
    matched: boolean
    matched_receipt_id: string | null
    matched_payment_id: string | null
    matched_journal_entry_id: string | null
    amount_halalas: string
    direction: string
    bank_account: string | null
    reference: string | null
  }>(
    sql`select id, matched, matched_receipt_id, matched_payment_id, matched_journal_entry_id,
               amount_halalas, direction, bank_account, reference
          from bank_statements
         where org_id = ${SEED.orgId} and description = ${description} and deleted_at is null
         limit 1`,
  )
  return row
}

const csv = (...lines: string[]) => [BANK_STATEMENT_IMPORT_HEADER, ...lines].join('\n')

/* ============================================================ the import */

describe('importing a statement as a CSV', () => {
  it('writes every accepted line, with the account named once for the file', async () => {
    const accountant = await harness.token('accountant')
    const before = await lineCount()

    const res = await post('/bank-statements/import', accountant, {
      bankAccount: 'SNB Current 1000',
      csv: csv(
        '2026-08-03,Transfer in — Al Faisal Fleet,TRF-2026/0041,,184000,credit',
        '2026-08-04,"Monthly account fee, charged",FEE-0801,,5000,debit',
      ),
    })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json()).toMatchObject({ dryRun: false, rows: 2, valid: 2, imported: 2, errors: [] })
    expect(await lineCount()).toBe(before + 2)

    const credit = await storedLine('Transfer in — Al Faisal Fleet')
    expect(credit).toBeDefined()
    expect(Number(credit!.amount_halalas)).toBe(184_000)
    expect(credit!.direction).toBe('credit')
    expect(credit!.bank_account).toBe('SNB Current 1000')
    expect(credit!.matched).toBe(false)
    expect(credit!.matched_payment_id).toBeNull()
    expect(credit!.matched_journal_entry_id).toBeNull()

    /* The RFC 4180 reader the contract already owns: a quoted field with a
     * comma in it stays one field. A `split(',')` would have made this a
     * seven-column row and the import would have refused a correct file. */
    const fee = await storedLine('Monthly account fee, charged')
    expect(fee).toBeDefined()
    expect(fee!.direction).toBe('debit')
  })

  it('takes the account from the row when the row names one', async () => {
    const accountant = await harness.token('accountant')
    const res = await post('/bank-statements/import', accountant, {
      bankAccount: 'SNB Current 1000',
      csv: csv('2026-08-05,Second account deposit,DEP-7,Rajhi Current 2000,61000,credit'),
    })
    expect(res.statusCode, res.body).toBe(201)
    expect((await storedLine('Second account deposit'))!.bank_account).toBe('Rajhi Current 2000')
  })

  it('refuses the whole file when one row is bad, and writes nothing', async () => {
    const accountant = await harness.token('accountant')
    const before = await lineCount()
    const res = await post('/bank-statements/import', accountant, {
      bankAccount: 'SNB Current 1000',
      csv: csv(
        '2026-08-06,Good line,OK-1,,10000,credit',
        '2026-08-07,Bad direction,OK-2,,10000,sideways',
      ),
    })
    expect(res.statusCode, res.body).toBe(422)
    const body = res.json() as { imported: number; errors: { line: number; column: string | null }[] }
    expect(body.imported).toBe(0)
    expect(body.errors).toHaveLength(1)
    expect(body.errors[0]!.line).toBe(3)
    expect(body.errors[0]!.column).toBe('direction')
    expect(await lineCount()).toBe(before)
    expect(await storedLine('Good line')).toBeUndefined()
  })

  it('refuses an unknown column by name rather than guessing at the bank layout', async () => {
    const accountant = await harness.token('accountant')
    const res = await post('/bank-statements/import', accountant, {
      csv: ['Date,Narrative,Debit,Credit', '03/08/2026,TRANSFER,,1840.00'].join('\n'),
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().error.message).toContain('unknown column "Date"')
    expect(res.json().error.message).toContain('statementDate')
  })

  it('refuses a malformed CSV with the line, and never half-reads it', async () => {
    const accountant = await harness.token('accountant')
    const res = await post('/bank-statements/import', accountant, {
      bankAccount: 'SNB Current 1000',
      csv: csv('2026-08-08,"never closed,X-1,,1000,credit'),
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().error.message).toContain('CSV line 2')
  })

  it('refuses a line it already holds, so a statement imported twice stays once', async () => {
    const accountant = await harness.token('accountant')
    const file = {
      bankAccount: 'SNB Current 1000',
      csv: csv('2026-08-09,Repeatable deposit,REP-1,,33000,credit'),
    }
    expect((await post('/bank-statements/import', accountant, file)).statusCode).toBe(201)
    const after = await lineCount()

    const again = await post('/bank-statements/import', accountant, file)
    expect(again.statusCode, again.body).toBe(422)
    expect((again.json() as { errors: { message: string }[] }).errors[0]!.message).toBe(
      'this statement line is already imported',
    )
    expect(await lineCount()).toBe(after)
  })

  it('refuses a file that repeats itself, naming the second line', async () => {
    const accountant = await harness.token('accountant')
    const before = await lineCount()
    const res = await post('/bank-statements/import', accountant, {
      bankAccount: 'SNB Current 1000',
      csv: csv('2026-08-10,Twice over,TW-1,,9000,debit', '2026-08-10,Twice over,TW-1,,9000,debit'),
    })
    expect(res.statusCode).toBe(422)
    const errors = (res.json() as { errors: { line: number; message: string }[] }).errors
    expect(errors).toHaveLength(1)
    expect(errors[0]!.line).toBe(3)
    expect(errors[0]!.message).toBe('this statement line is already in the file')
    expect(await lineCount()).toBe(before)
  })

  it('refuses a header with no lines rather than reporting a successful import of nothing', async () => {
    const accountant = await harness.token('accountant')
    const res = await post('/bank-statements/import', accountant, {
      bankAccount: 'SNB Current 1000',
      csv: BANK_STATEMENT_IMPORT_HEADER,
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().error.field).toBe('csv')
  })

  it('refuses a row with no account anywhere', async () => {
    const accountant = await harness.token('accountant')
    const res = await post('/bank-statements/import', accountant, {
      csv: csv('2026-08-11,Accountless,NA-1,,1000,credit'),
    })
    expect(res.statusCode).toBe(422)
    expect((res.json() as { errors: { column: string | null }[] }).errors[0]!.column).toBe('bankAccount')
  })

  it('dry-runs on `accounting:v` alone, reports, and writes nothing', async () => {
    /* The manager holds `accounting: vx` in the generated matrix — sight of
     * the books and no write. A dry run is a read of a file the user already
     * has, so it is theirs; the import itself is not. */
    const manager = await harness.token('manager')
    const before = await lineCount()
    const dry = await post('/bank-statements/import?dryRun=true', manager, {
      bankAccount: 'SNB Current 1000',
      csv: csv('2026-08-12,Would be imported,DRY-1,,7000,credit', '2026-08-13,Would not,DRY-2,,0,credit'),
    })
    expect(dry.statusCode, dry.body).toBe(200)
    expect(dry.json()).toMatchObject({ dryRun: true, rows: 2, valid: 1, imported: 0 })
    expect(await lineCount()).toBe(before)
    expect(await storedLine('Would be imported')).toBeUndefined()

    const real = await post('/bank-statements/import', manager, {
      bankAccount: 'SNB Current 1000',
      csv: csv('2026-08-12,Would be imported,DRY-1,,7000,credit'),
    })
    expect(real.statusCode).toBe(403)
    expect(await lineCount()).toBe(before)
  })

  it('is invisible to a role with no sight of the books at all', async () => {
    const technician = await harness.token('technician')
    const res = await post('/bank-statements/import?dryRun=true', technician, {
      bankAccount: 'SNB Current 1000',
      csv: csv('2026-08-14,Nope,NO-1,,1000,credit'),
    })
    expect(res.statusCode).toBe(403)
  })
})

/* ========================================================== the live feed */

describe('a live bank feed', () => {
  it('answers 503 from the port, in both languages, with no endpoint called', async () => {
    const accountant = await harness.token('accountant')
    const res = await post('/bank-statements/sync', accountant, {})
    expect(res.statusCode).toBe(503)
    const error = res.json().error as { code: string; message: string; messages?: { en: string; ar: string } }
    expect(error.code).toBe('external_dependency_unavailable')
    expect(error.message).toContain('No bank feed is connected')
    expect(error.messages?.ar).toContain('البنك')
    /* And it is a refusal, not an empty success: nothing claims the bank
     * reported no movements. */
    expect(res.json().accounts).toBeUndefined()
  })

  it('does not become available to a bigger grant', async () => {
    for (const role of ['owner', 'manager', 'accountant'] as const) {
      const res = await post('/bank-statements/sync', await harness.token(role), {})
      expect([403, 503]).toContain(res.statusCode)
      expect(res.statusCode).not.toBe(200)
    }
  })
})

/* ========================================================= the match queue */

describe('the match queue', () => {
  it('suggests the receipt whose amount and date agree, best first, with its reasons', async () => {
    const accountant = await harness.token('accountant')
    /* A receipt to be found, and a decoy of the same amount a week and a half
     * away — far enough out of the date window to score on the amount alone,
     * so it is suggestable but must rank below. */
    const target = await makeReceipt('2026-08-20', 212_500, 'RCT-TARGET')
    const decoy = await makeReceipt('2026-09-15', 212_500, 'RCT-DECOY')

    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv('2026-08-20,Queue — exact receipt,RCT-TARGET,,212500,credit'),
        })
      ).statusCode,
    ).toBe(201)

    const queue = await get('/bank-statements/match-queue', accountant)
    expect(queue.statusCode, queue.body).toBe(200)
    const body = queue.json() as QueueBody
    expect(body.minScore).toBe(BANK_MATCH_MIN_SCORE)

    const line = body.rows.find((row) => row.description === 'Queue — exact receipt')
    expect(line).toBeDefined()
    const ids = line!.suggestions.map((s) => s.id)
    expect(ids[0]).toBe(target)
    expect(ids).toContain(decoy)
    expect(ids.indexOf(target)).toBeLessThan(ids.indexOf(decoy))

    const best = line!.suggestions[0]!
    expect(best.kind).toBe('receipt')
    expect(best.score).toBe(100)
    expect(best.confidence).toBe('high')
    expect(best.reasons).toEqual(['amount_exact', 'same_day', 'reference_exact'])
    expect(best.amountDeltaHalalas).toBe(0)
    expect(best.dayGap).toBe(0)
  })

  it('never offers a receipt or a customer payment for money leaving the account', async () => {
    const accountant = await harness.token('accountant')
    await makeReceipt('2026-08-21', 77_700, 'RCT-OUT')
    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv('2026-08-21,Queue — withdrawal,RCT-OUT,,77700,debit'),
        })
      ).statusCode,
    ).toBe(201)

    const line = await queueLine('Queue — withdrawal')
    expect(line.suggestions.every((s) => s.kind === 'journal_entry')).toBe(true)
  })

  it('suggests a payment on account — the credit Phase 2 made recordable', async () => {
    const accountant = await harness.token('accountant')
    const recorded = await post(
      '/accounting/customer-payments',
      accountant,
      {
        customerName: 'Al Faisal Fleet',
        amountHalalas: 341_000,
        method: 'Bank Transfer',
        receivedOn: '2026-08-22',
        reference: 'TRF-99001',
      },
      freshKey('cpay'),
    )
    expect(recorded.statusCode, recorded.body).toBe(201)
    const paymentId = (recorded.json() as { payment: { _id: string } }).payment._id

    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv('2026-08-22,Queue — payment on account,TRF-99001,,341000,credit'),
        })
      ).statusCode,
    ).toBe(201)

    const line = await queueLine('Queue — payment on account')
    const suggestion = line.suggestions.find((s) => s.id === paymentId)
    expect(suggestion, JSON.stringify(line.suggestions)).toBeDefined()
    expect(suggestion!.kind).toBe('payment')
    expect(suggestion!.score).toBe(100)
  })

  it('suggests a posted journal entry on the side its cash leg moved, and never a draft', async () => {
    const accountant = await harness.token('accountant')
    const spent = await post('/accounting/journal-entries', accountant, {
      entryDate: '2026-08-23',
      narration: 'Bank charge — August',
      ref: 'FEE-0823',
      lines: [
        { accountCode: ACCOUNT.operatingExpenses, debitHalalas: 4_250 },
        { accountCode: ACCOUNT.cash, creditHalalas: 4_250 },
      ],
    })
    expect(spent.statusCode, spent.body).toBe(201)
    const spentId = (spent.json() as { _id?: string; id?: string })._id ?? (spent.json() as { id: string }).id

    const draftId = await makeDraftEntry('2026-08-23', 4_250, 'DRAFT-0823')

    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv('2026-08-23,Queue — bank charge,FEE-0823,,4250,debit'),
        })
      ).statusCode,
    ).toBe(201)

    const debitLine = await queueLine('Queue — bank charge')
    expect(debitLine.suggestions.map((s) => s.id)).toContain(spentId)
    /* A draft entry has moved nothing, so it is not a candidate at all — not a
     * low-scoring one. */
    expect(debitLine.suggestions.map((s) => s.id)).not.toContain(draftId)

    /* And the same entry is not offered for a deposit: its cash leg was a
     * credit, so money left. */
    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv('2026-08-23,Queue — wrong way round,FEE-0823,,4250,credit'),
        })
      ).statusCode,
    ).toBe(201)
    const creditLine = await queueLine('Queue — wrong way round')
    expect(creditLine.suggestions.map((s) => s.id)).not.toContain(spentId)
  })

  it('stops offering a book entry once another line holds it', async () => {
    const accountant = await harness.token('accountant')
    const receipt = await makeReceipt('2026-08-24', 158_000, 'RCT-ONCE')
    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv(
            '2026-08-24,Queue — once only A,RCT-ONCE,,158000,credit',
            '2026-08-24,Queue — once only B,RCT-ONCE,,158000,credit',
          ),
        })
      ).statusCode,
    ).toBe(201)

    expect((await queueLine('Queue — once only B')).suggestions.map((s) => s.id)).toContain(receipt)

    const first = await storedLine('Queue — once only A')
    const matched = await post(`/bank-statements/${first!.id}/match`, accountant, { receiptId: receipt })
    expect(matched.statusCode, matched.body).toBe(200)

    expect((await queueLine('Queue — once only B')).suggestions.map((s) => s.id)).not.toContain(receipt)
  })

  it('reports totals over the whole organization, not over the page', async () => {
    const accountant = await harness.token('accountant')
    const body = (await get('/bank-statements/match-queue', accountant)).json() as QueueBody

    const [truth] = await rows<{
      open_count: number
      matched_count: number
      open_credit: string
      open_debit: string
    }>(sql`select count(*) filter (where matched = false)::int                   as open_count,
                  count(*) filter (where matched = true)::int                    as matched_count,
                  coalesce(sum(amount_halalas) filter
                    (where matched = false and direction = 'credit'), 0)::bigint as open_credit,
                  coalesce(sum(amount_halalas) filter
                    (where matched = false and direction = 'debit'), 0)::bigint  as open_debit
             from bank_statements
            where org_id = ${SEED.orgId} and deleted_at is null`)

    expect(body.totals.openCount).toBe(Number(truth!.open_count))
    expect(body.totals.matchedCount).toBe(Number(truth!.matched_count))
    expect(body.totals.openCreditHalalas).toBe(Number(truth!.open_credit))
    expect(body.totals.openDebitHalalas).toBe(Number(truth!.open_debit))
    /* The page is the open lines only, so the open count is the one figure the
     * rows could also have produced — the matched count is the proof the
     * totals are not a sum of what was returned. */
    expect(body.totals.matchedCount).toBeGreaterThan(0)
    expect(body.rows.every((row) => row.direction === 'credit' || row.direction === 'debit')).toBe(true)
  })

  it('is refused to a role with no sight of the books', async () => {
    expect((await get('/bank-statements/match-queue', await harness.token('technician'))).statusCode).toBe(403)
  })
})

/* =============================================================== the match */

describe('recording a match', () => {
  it('matches a payment and a journal entry, and posts nothing either time', async () => {
    const accountant = await harness.token('accountant')

    const recorded = await post(
      '/accounting/customer-payments',
      accountant,
      {
        customerName: 'Cash Walk-in',
        amountHalalas: 55_000,
        method: 'Bank Transfer',
        receivedOn: '2026-08-25',
      },
      freshKey('cpay'),
    )
    expect(recorded.statusCode, recorded.body).toBe(201)
    const paymentId = (recorded.json() as { payment: { _id: string } }).payment._id

    const entry = await post('/accounting/journal-entries', accountant, {
      entryDate: '2026-08-25',
      narration: 'Standing order — rent',
      ref: 'SO-0825',
      lines: [
        { accountCode: ACCOUNT.operatingExpenses, debitHalalas: 120_000 },
        { accountCode: ACCOUNT.cash, creditHalalas: 120_000 },
      ],
    })
    expect(entry.statusCode, entry.body).toBe(201)
    const entryId = (entry.json() as { _id?: string; id?: string })._id ?? (entry.json() as { id: string }).id

    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv(
            '2026-08-25,Match — to a payment,MP-1,,55000,credit',
            '2026-08-25,Match — to an entry,SO-0825,,120000,debit',
          ),
        })
      ).statusCode,
    ).toBe(201)

    /* The two figures a match must not move, read from the ledger itself. */
    const entriesBefore = await journalCount()
    const cashBefore = await accountBalance(ACCOUNT.cash)

    const toPayment = await storedLine('Match — to a payment')
    const paid = await post(`/bank-statements/${toPayment!.id}/match`, accountant, { paymentId })
    expect(paid.statusCode, paid.body).toBe(200)
    expect(paid.json()).toMatchObject({ matched: true, matchKind: 'payment', matchedReceiptId: null })

    const toEntry = await storedLine('Match — to an entry')
    const booked = await post(`/bank-statements/${toEntry!.id}/match`, accountant, { journalEntryId: entryId })
    expect(booked.statusCode, booked.body).toBe(200)
    expect(booked.json()).toMatchObject({ matched: true, matchKind: 'journal_entry' })

    /* Read back from PostgreSQL, not from the responses above. */
    const storedPayment = await storedLine('Match — to a payment')
    expect(storedPayment!.matched_payment_id).toBe(paymentId)
    expect(storedPayment!.matched_receipt_id).toBeNull()
    expect(storedPayment!.matched_journal_entry_id).toBeNull()
    const storedEntry = await storedLine('Match — to an entry')
    expect(storedEntry!.matched_journal_entry_id).toBe(entryId)

    /* **The documented invariant.** A match is a reconciliation fact, not an
     * economic event: the payment debited 1000 when the money arrived and the
     * entry credited it when it was posted, and matching must add neither an
     * entry nor a halala. */
    expect(await journalCount()).toBe(entriesBefore)
    expect(await accountBalance(ACCOUNT.cash)).toBe(cashBefore)

    /* Idempotent, for both kinds: a replay after a dropped response settles to
     * the same state and still posts nothing. */
    expect((await post(`/bank-statements/${toPayment!.id}/match`, accountant, { paymentId })).statusCode).toBe(200)
    expect(
      (await post(`/bank-statements/${toEntry!.id}/match`, accountant, { journalEntryId: entryId })).statusCode,
    ).toBe(200)
    expect(await journalCount()).toBe(entriesBefore)
    expect(await accountBalance(ACCOUNT.cash)).toBe(cashBefore)
  })

  it('refuses a draft journal entry — a draft has moved no money', async () => {
    const accountant = await harness.token('accountant')
    const draftId = await makeDraftEntry('2026-08-26', 31_000, 'DRAFT-0826')
    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv('2026-08-26,Match — to a draft,DR-1,,31000,debit'),
        })
      ).statusCode,
    ).toBe(201)
    const line = await storedLine('Match — to a draft')
    const res = await post(`/bank-statements/${line!.id}/match`, accountant, { journalEntryId: draftId })
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json().error.field).toBe('journalEntryId')
    expect((await storedLine('Match — to a draft'))!.matched).toBe(false)
  })

  it('refuses two book entries for one line', async () => {
    const accountant = await harness.token('accountant')
    const receipt = await makeReceipt('2026-08-27', 12_000, 'RCT-TWO')
    const recorded = await post(
      '/accounting/customer-payments',
      accountant,
      { customerName: 'Two Targets', amountHalalas: 12_000, method: 'Cash', receivedOn: '2026-08-27' },
      freshKey('cpay'),
    )
    const paymentId = (recorded.json() as { payment: { _id: string } }).payment._id
    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv('2026-08-27,Match — two targets,TT-1,,12000,credit'),
        })
      ).statusCode,
    ).toBe(201)
    const line = await storedLine('Match — two targets')
    const res = await post(`/bank-statements/${line!.id}/match`, accountant, { receiptId: receipt, paymentId })
    expect(res.statusCode).toBe(400)
    expect((await storedLine('Match — two targets'))!.matched).toBe(false)
  })

  it('refuses a book entry another line already holds', async () => {
    const accountant = await harness.token('accountant')
    const receipt = await makeReceipt('2026-08-28', 44_000, 'RCT-CLASH')
    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv(
            '2026-08-28,Match — clash first,CL-1,,44000,credit',
            '2026-08-28,Match — clash second,CL-2,,44000,credit',
          ),
        })
      ).statusCode,
    ).toBe(201)
    const first = await storedLine('Match — clash first')
    expect((await post(`/bank-statements/${first!.id}/match`, accountant, { receiptId: receipt })).statusCode).toBe(200)
    const second = await storedLine('Match — clash second')
    const res = await post(`/bank-statements/${second!.id}/match`, accountant, { receiptId: receipt })
    expect(res.statusCode, res.body).toBe(409)
    expect((await storedLine('Match — clash second'))!.matched).toBe(false)
  })

  it('cannot name another organization’s payment, and says 404 rather than leaking it', async () => {
    const accountant = await harness.token('accountant')
    /* A payment that genuinely exists, in the other seeded organization. RLS
     * hides it, so the route reads it as absent; the composite foreign key
     * would refuse it too, which is why this is a 404 with a kind in it and
     * not a constraint violation. */
    const foreign = await foreignPaymentId()
    expect(foreign).toBeDefined()
    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv('2026-08-29,Match — foreign payment,FP-1,,21000,credit'),
        })
      ).statusCode,
    ).toBe(201)
    const line = await storedLine('Match — foreign payment')
    const res = await post(`/bank-statements/${line!.id}/match`, accountant, { paymentId: foreign! })
    expect(res.statusCode).toBe(404)
    expect((await storedLine('Match — foreign payment'))!.matched).toBe(false)
  })

  it('still needs `accounting:e`, which the owner does not hold', async () => {
    const accountant = await harness.token('accountant')
    expect(
      (
        await post('/bank-statements/import', accountant, {
          bankAccount: 'SNB Current 1000',
          csv: csv('2026-08-30,Match — authority,AU-1,,8000,credit'),
        })
      ).statusCode,
    ).toBe(201)
    const line = await storedLine('Match — authority')
    /* Not a regression: `accounting:e` has gated this action since it existed,
     * and the matrix gives the owner `vax`. Bank reconciliation is
     * bookkeeping. */
    expect((await post(`/bank-statements/${line!.id}/match`, await harness.token('owner'), {})).statusCode).toBe(403)
    expect((await storedLine('Match — authority'))!.matched).toBe(false)
  })
})

/* ================================================================ fixtures */

interface QueueSuggestion {
  id: string
  kind: 'receipt' | 'payment' | 'journal_entry'
  score: number
  confidence: string
  reasons: string[]
  amountDeltaHalalas: number
  dayGap: number
}

interface QueueBody {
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
  rows: { _id: string; description: string; direction: string; suggestions: QueueSuggestion[] }[]
}

async function queueLine(description: string) {
  const res = await get('/bank-statements/match-queue', await harness.token('accountant'))
  expect(res.statusCode, res.body).toBe(200)
  const line = (res.json() as QueueBody).rows.find((row) => row.description === description)
  expect(line, `the queue holds a line called "${description}"`).toBeDefined()
  return line!
}

/** A receipt, written straight into the tenant.
 *
 *  Not through a route: a receipt comes from settling an invoice, and raising
 *  an invoice of a chosen amount on a chosen date to get one receipt of a known
 *  amount would post four entries this suite then has to reason about. The
 *  reconciliation only ever reads the receipt row.
 */
async function makeReceipt(onDate: string, amountHalalas: number, code: string): Promise<string> {
  const id = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`
      insert into receipts (id, org_id, branch_id, created_by, updated_by, code, receipt_date,
                            customer_name, invoice_code, method, amount_halalas, status)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${SEED.systemUserId}, ${SEED.systemUserId},
              ${code}, ${onDate}, 'Reconciliation fixture', ${code}, 'Bank Transfer',
              ${amountHalalas}, 'cleared')
    `)
  })
  return id
}

/** A draft journal entry with no lines.
 *
 *  Written directly because there is no route that produces one: every posting
 *  path in this product posts. A draft is exactly the row the match must
 *  refuse, and `journal_lines_balanced` does not constrain an entry with no
 *  lines.
 */
async function makeDraftEntry(onDate: string, amountHalalas: number, code: string): Promise<string> {
  const id = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`
      insert into journal_entries (id, org_id, branch_id, created_by, updated_by, code, entry_date,
                                   ref, narration, debit_halalas, credit_halalas, status, journal)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${SEED.systemUserId}, ${SEED.systemUserId},
              ${code}, ${onDate}, ${code}, 'Draft fixture', ${amountHalalas}, ${amountHalalas},
              'draft', 'misc')
    `)
  })
  return id
}

/** A payment belonging to the other seeded organization, created here so the
 *  isolation assertion is about a row that really exists. */
async function foreignPaymentId(): Promise<string | undefined> {
  const id = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`
      insert into payments (id, org_id, branch_id, created_by, updated_by, invoice_id, customer_id,
                            paid_on, method, amount_halalas, allocated_halalas)
      values (${id}, ${SEED.otherOrgId}, ${SEED.otherBranchId}, ${SEED.systemUserId}, ${SEED.systemUserId},
              null, null, '2026-08-29', 'Bank Transfer', 21000, 0)
    `)
  })
  return id
}
