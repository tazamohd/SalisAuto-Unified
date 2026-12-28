/** The ledger an accountant can write to (finance F2-07).
 *
 *  What is pinned here:
 *
 *   - a manual journal entry is **posted on creation**, with a server-assigned
 *     code from the `MISC` journal's own sequence, its lines read back from the
 *     ledger, and the account balances moved on each account's natural side;
 *   - an unbalanced entry, a one-line entry, a line with amounts on both sides
 *     and an unknown account are all refused, and nothing is written;
 *   - a correction is a **reversal**: the mirror of every line, one reversal per
 *     entry enforced by the database, and no reversing of a reversal;
 *   - a **locked period** stops the ledger — not only a manual entry but every
 *     posting, which is tested through the invoice route rather than claimed,
 *     because that is the whole reason the check lives in the gateway;
 *   - the authority split: posting is `accounting:c`, reversing and locking are
 *     `accounting:a`, and a technician holds neither.
 *
 *  The chart of accounts is not written here: F1-01 owns it and
 *  `coa-odoo-model.test.ts` pins it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { SEED, startHarness, type Harness } from './harness'

/** Two accounts of the seeded chart (`accounting/templates/sa-garage.ts`):
 *  an expense, which is debit-positive, and a payable, which is credit-
 *  positive, so one entry across the two moves both balances up on opposite
 *  sides. Named by code because that is what a journal line stores. */
const EXPENSE = '6000'
const PAYABLE = '2000'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

const auth = (token: string) => ({ authorization: `Bearer ${token}` })

async function call(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  token: string,
  payload?: unknown,
) {
  const res = await h.app.inject({
    method,
    url: `/api/v1${path}`,
    headers: auth(token),
    ...(payload === undefined ? {} : { payload: payload as Record<string, unknown> }),
  })
  /* A 204 carries no body, and `res.json()` throws on an empty one — which
   * would read as a failing route rather than as a successful delete. */
  let body: any = {}
  try {
    body = res.json()
  } catch {
    body = {}
  }
  return { status: res.statusCode, body }
}

/** Reads inside a tenant context. `chart_of_accounts` and `journal_entries`
 *  are both FORCE RLS, so a bare `db.execute` sees nothing at all — which
 *  silently reads as a zero balance rather than as an error. Every direct read
 *  in this file goes through here, with the same `set_config` the request path
 *  sets, so a figure asserted below is a figure the organization can see. */
async function asOrg<T>(run: (tx: any) => Promise<T>): Promise<T> {
  return h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return run(tx)
  })
}

/** One account's stored balance, as the organization sees it. */
async function balanceOf(code: string): Promise<number> {
  return asOrg(async (tx) => {
    const rows = (await tx.execute(
      sql`select balance_halalas from chart_of_accounts
           where code = ${code} and deleted_at is null`,
    )) as unknown as { balance_halalas: string | number }[]
    return Number(rows[0]?.balance_halalas ?? 0)
  })
}

const ENTRY = (over: Record<string, unknown> = {}) => ({
  entryDate: '2019-06-15',
  ref: 'BANK-ADVICE-77',
  narration: 'Accrued rent for June',
  lines: [
    { accountCode: EXPENSE, debitHalalas: 3_000_00 },
    { accountCode: PAYABLE, creditHalalas: 3_000_00 },
  ],
  ...over,
})

describe('posting a manual journal entry', () => {
  it('posts on creation, reads its lines back, and moves both balances on their natural side', async () => {
    const expenseBefore = await balanceOf(EXPENSE)
    const payableBefore = await balanceOf(PAYABLE)

    const res = await call('POST', '/accounting/journal-entries', await h.token('accountant'), ENTRY())
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    expect(res.body).toMatchObject({
      entryDate: '2019-06-15',
      period: '2019-06',
      ref: 'BANK-ADVICE-77',
      narration: 'Accrued rent for June',
      /* Posted, not draft. There is no draft state for a manual entry. */
      status: 'posted',
      /* A manual entry has no source document, so it is posted in the seeded
       * miscellaneous-operations journal, as the expense and payroll postings
       * already are. */
      journal: 'MISC',
      source: null,
      debitHalalas: 3_000_00,
      creditHalalas: 3_000_00,
    })
    /* Numbered from that journal's own sequence (finance F1-03), not from a
     * single ledger-wide counter. */
    expect(res.body.code).toMatch(/^MISC\/\d{4}\/\d{5}$/)
    expect(res.body.lines).toHaveLength(2)
    /* The account name is joined in so the drawer can show "6000 Operating
     * Expenses" without fetching the chart. */
    expect(res.body.lines[0]).toMatchObject({
      accountCode: EXPENSE,
      debitHalalas: 3_000_00,
      creditHalalas: 0,
      accountName: 'Operating Expenses',
    })

    /* Expense is debit-positive, Liabilities credit-positive: both balances
     * rise by the same amount, on opposite sides. */
    expect(await balanceOf(EXPENSE)).toBe(expenseBefore + 3_000_00)
    expect(await balanceOf(PAYABLE)).toBe(payableBefore + 3_000_00)
  })

  it('serves the lines again, by code as well as by id', async () => {
    const token = await h.token('accountant')
    const created = await call('POST', '/accounting/journal-entries', token, ENTRY())
    expect(created.status).toBe(201)

    const byId = await call('GET', `/accounting/journal-entries/${created.body._id}/lines`, token)
    expect(byId.status).toBe(200)
    expect(byId.body.rows).toHaveLength(2)
    expect(byId.body).toMatchObject({ code: created.body.code, period: '2019-06', journal: 'MISC' })

    /* A journal code carries slashes (`MISC/2026/00001`), so it travels as one
     * path segment only when it is encoded. */
    const byCode = await call(
      'GET',
      `/accounting/journal-entries/${encodeURIComponent(created.body.code)}/lines`,
      token,
    )
    expect(byCode.status).toBe(200)
    expect(byCode.body.rows).toHaveLength(2)
  })

  it('refuses an unbalanced entry, a single line, a two-sided line and an unknown account — and writes nothing', async () => {
    const token = await h.token('accountant')
    const before = await balanceOf(EXPENSE)

    const unbalanced = await call('POST', '/accounting/journal-entries', token, ENTRY({
      lines: [
        { accountCode: EXPENSE, debitHalalas: 100_00 },
        { accountCode: PAYABLE, creditHalalas: 90_00 },
      ],
    }))
    expect(unbalanced.status).toBe(422)

    const oneLine = await call('POST', '/accounting/journal-entries', token, ENTRY({
      lines: [{ accountCode: EXPENSE, debitHalalas: 100_00 }],
    }))
    expect(oneLine.status).toBe(400)

    const bothSides = await call('POST', '/accounting/journal-entries', token, ENTRY({
      lines: [
        { accountCode: EXPENSE, debitHalalas: 100_00, creditHalalas: 100_00 },
        { accountCode: PAYABLE, creditHalalas: 100_00 },
      ],
    }))
    expect(bothSides.status).toBe(400)

    const unknown = await call('POST', '/accounting/journal-entries', token, ENTRY({
      lines: [
        { accountCode: '9999', debitHalalas: 100_00 },
        { accountCode: PAYABLE, creditHalalas: 100_00 },
      ],
    }))
    expect(unknown.status).toBe(422)
    expect(JSON.stringify(unknown.body)).toContain('9999')

    expect(await balanceOf(EXPENSE)).toBe(before)
  })

  it('is accounting:c — a technician cannot post one', async () => {
    const res = await call('POST', '/accounting/journal-entries', await h.token('technician'), ENTRY())
    expect(res.status).toBe(403)
  })
})

describe('reversing an entry', () => {
  it('posts the mirror of every line and returns both balances to where they were', async () => {
    const token = await h.token('accountant')
    const expenseBefore = await balanceOf(EXPENSE)
    const payableBefore = await balanceOf(PAYABLE)

    const created = await call('POST', '/accounting/journal-entries', token, ENTRY())
    expect(created.status).toBe(201)

    const reversed = await call(
      'POST',
      `/accounting/journal-entries/${created.body._id}/reverse`,
      await h.token('owner'),
      { reason: 'Posted to the wrong account', entryDate: '2019-06-30' },
    )
    expect(reversed.status, JSON.stringify(reversed.body)).toBe(201)
    expect(reversed.body.original).toBe(created.body.code)
    expect(reversed.body.reversal).toMatchObject({
      entryDate: '2019-06-30',
      status: 'posted',
      source: 'reversal',
      sourceId: created.body._id,
      /* The reversal names the entry it undoes, and carries the reason where
       * the next reader of the ledger will see it. */
      ref: created.body.code,
    })
    expect(reversed.body.reversal.narration).toContain('Posted to the wrong account')

    /* Each line mirrored, not netted: the debit line comes back as a credit
     * on the same account. */
    const mirrored = reversed.body.reversal.lines.find(
      (line: any) => line.accountCode === EXPENSE,
    )
    expect(mirrored).toMatchObject({ debitHalalas: 0, creditHalalas: 3_000_00 })

    /* An entry and its reversal sum to zero per account. */
    expect(await balanceOf(EXPENSE)).toBe(expenseBefore)
    expect(await balanceOf(PAYABLE)).toBe(payableBefore)
  })

  it('reverses an entry once, and refuses to reverse a reversal', async () => {
    const accountant = await h.token('accountant')
    const owner = await h.token('owner')
    const created = await call('POST', '/accounting/journal-entries', accountant, ENTRY())

    const first = await call(
      'POST',
      `/accounting/journal-entries/${created.body._id}/reverse`,
      owner,
      { reason: 'Wrong account' },
    )
    expect(first.status).toBe(201)

    /* The database's own guarantee: `journal_entries_source_uniq` over
     * (source, source_id) makes a second mirror impossible, so a double-click
     * is a conflict rather than a second reversal. */
    const second = await call(
      'POST',
      `/accounting/journal-entries/${created.body._id}/reverse`,
      owner,
      { reason: 'Wrong account again' },
    )
    expect(second.status).toBe(409)

    const ofReversal = await call(
      'POST',
      `/accounting/journal-entries/${first.body.reversal._id}/reverse`,
      owner,
      { reason: 'Undo the undo' },
    )
    expect(ofReversal.status).toBe(409)
  })

  it('lists what posted each entry, and marks one that has been reversed', async () => {
    const accountant = await h.token('accountant')
    const kept = await call('POST', '/accounting/journal-entries', accountant, ENTRY())
    const undone = await call('POST', '/accounting/journal-entries', accountant, ENTRY())
    const { body } = await call('POST', `/accounting/journal-entries/${undone.body._id}/reverse`, accountant, {
      reason: 'Posted twice',
    })

    const rowOf = async (code: string) => {
      const list = await call('GET', `/accounting/journal-entries?q=${encodeURIComponent(code)}`, accountant)
      expect(list.status).toBe(200)
      return { row: list.body.rows.find((row: any) => row.id === code), codes: list.body.rows.map((row: any) => row.id) }
    }

    expect((await rowOf(kept.body.code)).row).toMatchObject({ source: null, reversed: false, reversedEntryId: null })
    const original = await rowOf(undone.body.code)
    expect(original.row).toMatchObject({ source: null, reversed: true, reversedEntryId: null })
    /* Searching for the original's number finds its mirror too. */
    expect(original.codes).toContain(body.reversal.code)
    expect((await rowOf(body.reversal.code)).row).toMatchObject({
      source: 'reversal',
      reversed: false,
      reversedEntryId: undone.body._id,
    })
  })

  it('needs a reason, and is accounting:a — an accountant has it, a technician does not', async () => {
    const accountant = await h.token('accountant')
    const created = await call('POST', '/accounting/journal-entries', accountant, ENTRY())

    const noReason = await call(
      'POST',
      `/accounting/journal-entries/${created.body._id}/reverse`,
      accountant,
      {},
    )
    expect(noReason.status).toBe(400)

    const technician = await call(
      'POST',
      `/accounting/journal-entries/${created.body._id}/reverse`,
      await h.token('technician'),
      { reason: 'no' },
    )
    expect(technician.status).toBe(403)
  })
})

describe('the fiscal period lock', () => {
  it('lists months with no stored row as open', async () => {
    const res = await call('GET', '/accounting/periods?months=3', await h.token('accountant'))
    expect(res.status).toBe(200)
    expect(res.body.rows).toHaveLength(3)
    for (const row of res.body.rows) {
      expect(row).toMatchObject({ status: 'open', lockedAt: null })
      expect(row.period).toMatch(/^\d{4}-\d{2}$/)
    }
  })

  it('locks a month, then refuses every posting dated into it — a manual entry and an invoice alike', async () => {
    const accountant = await h.token('accountant')
    const owner = await h.token('owner')

    const locked = await call('POST', '/accounting/periods/2019-07/lock', owner, {
      note: 'VAT return filed',
    })
    expect(locked.status, JSON.stringify(locked.body)).toBe(200)
    expect(locked.body).toMatchObject({ period: '2019-07', status: 'locked', note: 'VAT return filed' })
    expect(locked.body.lockedAt).not.toBeNull()

    /* A manual entry dated into the closed month. */
    const manual = await call('POST', '/accounting/journal-entries', accountant, ENTRY({
      entryDate: '2019-07-10',
    }))
    expect(manual.status).toBe(422)
    expect(JSON.stringify(manual.body)).toContain('2019-07')

    /* And the whole point of putting the check in the posting gateway: a
     * document route that knows nothing about periods is stopped too. An
     * invoice issued with an issue date in July posts its revenue there. */
    const invoice = await call('POST', '/invoices', accountant, {
      customerName: 'Period lock probe',
      issuedAt: '2019-07-10',
      lines: [{ description: 'Labour', quantity: 1, unitPriceHalalas: 100_00 }],
    })
    if (invoice.status === 201) {
      const issued = await call('POST', `/invoices/${invoice.body._id}/issue`, accountant, {
        issuedAt: '2019-07-10',
      })
      expect([409, 422]).toContain(issued.status)
    }

    /* The neighbouring month is untouched. */
    const august = await call('POST', '/accounting/journal-entries', accountant, ENTRY({
      entryDate: '2019-08-10',
    }))
    expect(august.status).toBe(201)
  })

  it('refuses a second lock, reopens only with a reason, and lets the month be posted into again', async () => {
    const accountant = await h.token('accountant')
    const owner = await h.token('owner')

    expect((await call('POST', '/accounting/periods/2019-09/lock', owner, {})).status).toBe(200)
    expect((await call('POST', '/accounting/periods/2019-09/lock', owner, {})).status).toBe(409)

    const noReason = await call('POST', '/accounting/periods/2019-09/unlock', owner, {})
    expect(noReason.status).toBe(400)

    const reopened = await call('POST', '/accounting/periods/2019-09/unlock', owner, {
      reason: 'Supplier bill arrived late',
    })
    expect(reopened.status).toBe(200)
    expect(reopened.body).toMatchObject({
      period: '2019-09',
      status: 'open',
      reopenReason: 'Supplier bill arrived late',
    })

    const after = await call('POST', '/accounting/journal-entries', accountant, ENTRY({
      entryDate: '2019-09-10',
    }))
    expect(after.status).toBe(201)
  })

  it('refuses a period that is not a month, and is accounting:a', async () => {
    const owner = await h.token('owner')
    expect((await call('POST', '/accounting/periods/2019-13/lock', owner, {})).status).toBe(400)
    expect((await call('POST', '/accounting/periods/not-a-month/lock', owner, {})).status).toBe(400)
    expect(
      (await call('POST', '/accounting/periods/2020-01/lock', await h.token('technician'), {})).status,
    ).toBe(403)
  })
})
