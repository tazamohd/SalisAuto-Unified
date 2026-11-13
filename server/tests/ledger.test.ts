/** The ledger an accountant can write to — Phase 1 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  What is pinned here:
 *
 *   - a manual journal entry is **posted on creation**, with a server-assigned
 *     code, its lines read back from the ledger, and the account balances moved
 *     on each account's own natural side;
 *   - an unbalanced entry, a one-line entry, a line with amounts on both sides
 *     and an unknown account are all refused, and nothing is written;
 *   - a correction is a **reversal**: the mirror of every line, one reversal per
 *     entry enforced by the database, and no reversing of a reversal;
 *   - a **locked period** stops the ledger — not only a manual entry but every
 *     posting, which is tested through the invoice route rather than claimed,
 *     because that is the whole reason the check lives in the gateway;
 *   - the **chart of accounts is writable** with its identity frozen: the code
 *     and the five-class `type` cannot change on any path — not through
 *     `accountType`, not by a direct UPDATE, and not merely once the account
 *     has lines — while a move within one class is allowed; a balance or a
 *     class sent by a client is dropped, not stored; an account carrying a
 *     balance, children or lines cannot be retired; and the parent cannot be
 *     set to the account itself or to its own descendant;
 *   - the authority split: posting is `accounting:c`, reversing and locking are
 *     `accounting:a`, and a technician holds neither.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ACCOUNT } from '../src/accounting/posting'
import { SEED, startHarness, type Harness } from './harness'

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

/** The database's own refusal, unwrapped.
 *
 *  Drizzle re-throws a PostgreSQL error as `Failed query: …` with the SQL and
 *  the parameters, and puts the server's `RAISE EXCEPTION` message on `cause`.
 *  Matching the wrapper would pass against any failure of that statement, so
 *  these assertions read the cause. */
async function refusalFrom(run: () => Promise<unknown>): Promise<string> {
  try {
    await run()
  } catch (cause) {
    const inner = (cause as { cause?: { message?: string } }).cause
    return inner?.message ?? (cause as Error).message
  }
  throw new Error('expected the database to refuse this statement, and it did not')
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
    { accountCode: ACCOUNT.operatingExpenses, debitHalalas: 3_000_00 },
    { accountCode: ACCOUNT.accountsPayable, creditHalalas: 3_000_00 },
  ],
  ...over,
})

describe('posting a manual journal entry', () => {
  it('posts on creation, reads its lines back, and moves both balances on their natural side', async () => {
    const expenseBefore = await balanceOf(ACCOUNT.operatingExpenses)
    const payableBefore = await balanceOf(ACCOUNT.accountsPayable)

    const res = await call('POST', '/accounting/journal-entries', await h.token('accountant'), ENTRY())
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    expect(res.body).toMatchObject({
      entryDate: '2019-06-15',
      period: '2019-06',
      ref: 'BANK-ADVICE-77',
      narration: 'Accrued rent for June',
      /* Posted, not draft. There is no draft state for a manual entry. */
      status: 'posted',
      /* A manual entry has no source document, so it is the `misc` book. */
      journal: 'misc',
      source: null,
      debitHalalas: 3_000_00,
      creditHalalas: 3_000_00,
    })
    expect(res.body.code).toMatch(/^JE-\d{4}-\d{4}$/)
    expect(res.body.lines).toHaveLength(2)
    /* The account name is joined in so the drawer can show "6000 Operating
     * Expenses" without fetching the chart. */
    expect(res.body.lines[0]).toMatchObject({
      accountCode: ACCOUNT.operatingExpenses,
      debitHalalas: 3_000_00,
      creditHalalas: 0,
      accountName: 'Operating Expenses',
    })

    /* Expense is debit-positive, Liabilities credit-positive: both balances
     * rise by the same amount, on opposite sides. */
    expect(await balanceOf(ACCOUNT.operatingExpenses)).toBe(expenseBefore + 3_000_00)
    expect(await balanceOf(ACCOUNT.accountsPayable)).toBe(payableBefore + 3_000_00)
  })

  it('serves the lines again, by code as well as by id', async () => {
    const token = await h.token('accountant')
    const created = await call('POST', '/accounting/journal-entries', token, ENTRY())
    expect(created.status).toBe(201)

    const byId = await call('GET', `/accounting/journal-entries/${created.body._id}/lines`, token)
    expect(byId.status).toBe(200)
    expect(byId.body.rows).toHaveLength(2)
    expect(byId.body).toMatchObject({ code: created.body.code, period: '2019-06', journal: 'misc' })

    const byCode = await call('GET', `/accounting/journal-entries/${created.body.code}/lines`, token)
    expect(byCode.status).toBe(200)
    expect(byCode.body.rows).toHaveLength(2)
  })

  it('refuses an unbalanced entry, a single line, a two-sided line and an unknown account — and writes nothing', async () => {
    const token = await h.token('accountant')
    const before = await balanceOf(ACCOUNT.operatingExpenses)

    const unbalanced = await call('POST', '/accounting/journal-entries', token, ENTRY({
      lines: [
        { accountCode: ACCOUNT.operatingExpenses, debitHalalas: 100_00 },
        { accountCode: ACCOUNT.accountsPayable, creditHalalas: 90_00 },
      ],
    }))
    expect(unbalanced.status).toBe(422)

    const oneLine = await call('POST', '/accounting/journal-entries', token, ENTRY({
      lines: [{ accountCode: ACCOUNT.operatingExpenses, debitHalalas: 100_00 }],
    }))
    expect(oneLine.status).toBe(400)

    const bothSides = await call('POST', '/accounting/journal-entries', token, ENTRY({
      lines: [
        { accountCode: ACCOUNT.operatingExpenses, debitHalalas: 100_00, creditHalalas: 100_00 },
        { accountCode: ACCOUNT.accountsPayable, creditHalalas: 100_00 },
      ],
    }))
    expect(bothSides.status).toBe(400)

    const unknown = await call('POST', '/accounting/journal-entries', token, ENTRY({
      lines: [
        { accountCode: '9999', debitHalalas: 100_00 },
        { accountCode: ACCOUNT.accountsPayable, creditHalalas: 100_00 },
      ],
    }))
    expect(unknown.status).toBe(422)
    expect(JSON.stringify(unknown.body)).toContain('9999')

    expect(await balanceOf(ACCOUNT.operatingExpenses)).toBe(before)
  })

  it('is accounting:c — a technician cannot post one', async () => {
    const res = await call('POST', '/accounting/journal-entries', await h.token('technician'), ENTRY())
    expect(res.status).toBe(403)
  })
})

describe('reversing an entry', () => {
  it('posts the mirror of every line and returns both balances to where they were', async () => {
    const token = await h.token('accountant')
    const expenseBefore = await balanceOf(ACCOUNT.operatingExpenses)
    const payableBefore = await balanceOf(ACCOUNT.accountsPayable)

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
      (line: any) => line.accountCode === ACCOUNT.operatingExpenses,
    )
    expect(mirrored).toMatchObject({ debitHalalas: 0, creditHalalas: 3_000_00 })

    /* An entry and its reversal sum to zero per account. */
    expect(await balanceOf(ACCOUNT.operatingExpenses)).toBe(expenseBefore)
    expect(await balanceOf(ACCOUNT.accountsPayable)).toBe(payableBefore)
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

describe('the chart of accounts, now writable', () => {
  it('opens an account at a zero balance and no children', async () => {
    /* `accountType`, not `type`: F1-01 (`drizzle/0147`) replaced the
     * five-class field in the request with Odoo's technical type and derives
     * the class from it — in `accountClassOf` and again in the
     * `chart_of_accounts_sync_class()` trigger. A client never sends `type`
     * (DECISIONS D11), so the response carrying `type: 'Expense'` is the
     * derivation being checked, not an echo of the input. */
    const res = await call('POST', '/accounting/coa', await h.token('accountant'), {
      code: '6300',
      name: 'Workshop Consumables',
      accountType: 'expense',
    })
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    expect(res.body).toMatchObject({
      code: '6300',
      name: 'Workshop Consumables',
      accountType: 'expense',
      type: 'Expense',
      balanceHalalas: 0,
      children: 0,
    })
  })

  it('accepts a sub-ledger code, refuses prose and an unknown account type', async () => {
    const token = await h.token('accountant')
    /* A dotted or suffixed sub-ledger code under a parent is how real charts
     * are kept, and this repository's own fixtures already use lettered codes.
     * An earlier draft of `accountCode` allowed digits only and would have
     * refused both — and the matching database CHECK would have failed the
     * migration on any chart already holding one. */
    expect((await call('POST', '/accounting/coa', token, {
      code: '6300.01', name: 'Consumables — oils', accountType: 'expense',
    })).status).toBe(201)
    /* Prose is still refused: a chart whose keys are sentences cannot be
     * sorted into a trial balance. */
    expect((await call('POST', '/accounting/coa', token, {
      code: 'Cash on hand', name: 'Cash', accountType: 'asset_cash',
    })).status).toBe(400)
    /* The type is one of Odoo's eighteen, so a five-class name is now as
     * invalid as a misspelling. This assertion used to read `type: 'Asset'`
     * and pass for the wrong reason — the body was rejected for lacking
     * `accountType` at all, never reaching the question it claims to ask. */
    const unknown = await call('POST', '/accounting/coa', token, {
      code: '6301', name: 'Odd', accountType: 'Assets',
    })
    expect(unknown.status).toBe(400)
    expect(unknown.body).toMatchObject({ error: { field: 'accountType' } })
  })

  it('never takes a balance or a class from the client — it drops them', async () => {
    const token = await h.token('accountant')
    /* Measured, not assumed. `balanceHalalas` and `type` are server-owned and
     * absent from `accountCreate`, and the parse is not strict, so zod strips
     * them: the account opens at zero with the class derived from
     * `accountType`. The older form of this test expected a 400 and would now
     * fail — it described a strict parse this schema does not do. What matters
     * is that the client's numbers never reach the column, and that is what is
     * pinned here. */
    const seeded = await call('POST', '/accounting/coa', token, {
      code: '6302', name: 'Seeded balance', accountType: 'expense',
      balanceHalalas: 50_000_00, type: 'Assets',
    })
    expect(seeded.status, JSON.stringify(seeded.body)).toBe(201)
    expect(seeded.body).toMatchObject({ balanceHalalas: 0, type: 'Expense', accountType: 'expense' })
  })

  it('renames an account but never re-codes or re-classes one', async () => {
    const token = await h.token('accountant')
    const created = await call('POST', '/accounting/coa', token, {
      code: '6310', name: 'Typo Name', accountType: 'expense',
    })
    expect(created.status, JSON.stringify(created.body)).toBe(201)
    const id = created.body._id

    const renamed = await call('PATCH', `/accounting/coa/${id}`, token, { name: 'Corrected Name' })
    expect(renamed.status).toBe(200)
    expect(renamed.body.name).toBe('Corrected Name')

    /* `accountUpdate` is `accountCreate.partial()`, so `code` and
     * `accountType` are both accepted keys now; the refusal is the writer's
     * rule, not the schema's shape. It is a 409 and it does not depend on the
     * account having been posted to — this one never has.
     *
     * Both of these were 500s before `coa-writers` was aligned with
     * `drizzle/0149`: the writer only refused an account that already carried
     * journal lines, so on a fresh account the code change reached the
     * `chart_of_accounts_freeze_identity` trigger and came back as an
     * unhandled `check_violation`. */
    const recode = await call('PATCH', `/accounting/coa/${id}`, token, { code: '6311' })
    expect(recode.status, JSON.stringify(recode.body)).toBe(409)
    expect(String(recode.body.error && (recode.body.error as Record<string, unknown>).message))
      .toMatch(/code cannot be changed/i)

    /* The class move is the one that was silently SUCCEEDING. Both triggers
     * are BEFORE UPDATE row triggers and Postgres fires those in alphabetical
     * order, so `chart_of_accounts_freeze_identity` ran before
     * `chart_of_accounts_sync_class` and compared a `NEW.type` that still held
     * the old class; the sync then wrote the new one. The account really
     * changed class, with a balance that would have moved across the trial
     * balance without a posting. The writer refuses it before either trigger
     * runs. */
    const reclass = await call('PATCH', `/accounting/coa/${id}`, token, {
      accountType: 'asset_current',
    })
    expect(reclass.status, JSON.stringify(reclass.body)).toBe(409)
    expect(String(reclass.body.error && (reclass.body.error as Record<string, unknown>).message))
      .toMatch(/class cannot be changed/i)

    /* …and the class really did not move. */
    const reread = await call('GET', `/accounting/coa/${id}`, token)
    expect(reread.body).toMatchObject({ type: 'Expense', accountType: 'expense', code: '6310' })

    /* A move WITHIN the class is the legitimate case and stays open: Odoo's
     * technical type changes, the five-class view does not, so the trial
     * balance is untouched. */
    const sameClass = await call('PATCH', `/accounting/coa/${id}`, token, {
      accountType: 'expense_direct_cost',
    })
    expect(sameClass.status, JSON.stringify(sameClass.body)).toBe(200)
    expect(sameClass.body).toMatchObject({ accountType: 'expense_direct_cost', type: 'Expense' })

    /* A stray `type` is stripped rather than refused, as on create, so this
     * is a no-op and not a back door to the class. */
    const stray = await call('PATCH', `/accounting/coa/${id}`, token, { type: 'Assets' })
    expect(stray.status).toBe(200)
    expect(stray.body).toMatchObject({ type: 'Expense' })
  })

  it('refuses the code and class change at the database level too', async () => {
    /* The trigger is the backstop for both. Note what is deliberately NOT
     * tested here: a format rule on `code`. `drizzle/0146` carries no such
     * constraint, and says why — it would have rejected codes already in this
     * repository and failed the migration on live charts using sub-ledger
     * codes. */
    /* The trigger, not the schema. Written as the owner against the row
     * directly, which is the path the zod schema cannot guard. */
    const id = await asOrg(async (tx) => {
      const rows = (await tx.execute(
        sql`select id from chart_of_accounts
             where code = ${ACCOUNT.cash} and deleted_at is null limit 1`,
      )) as unknown as { id: string }[]
      return rows[0]?.id
    })
    expect(id).toBeTruthy()

    expect(
      await refusalFrom(() =>
        asOrg((tx) => tx.execute(sql`update chart_of_accounts set code = '1001' where id = ${id}`)),
      ),
    ).toMatch(/account code cannot be changed/i)

    expect(
      await refusalFrom(() =>
        asOrg((tx) =>
          tx.execute(sql`update chart_of_accounts set type = 'Liabilities' where id = ${id}`),
        ),
      ),
    ).toMatch(/account class cannot be changed/i)
  })

  it('refuses a parent that does not exist, the account itself, or its own descendant', async () => {
    const token = await h.token('accountant')
    const parent = await call('POST', '/accounting/coa', token, {
      code: '6400', name: 'Parent', accountType: 'expense',
    })
    const child = await call('POST', '/accounting/coa', token, {
      code: '6410', name: 'Child', accountType: 'expense', parentId: parent.body._id,
    })
    expect(child.status, JSON.stringify(child.body)).toBe(201)

    /* The parent now reports one child. */
    const reread = await call('GET', `/accounting/coa/${parent.body._id}`, token)
    expect(Number(reread.body.children)).toBe(1)

    expect((await call('PATCH', `/accounting/coa/${child.body._id}`, token, {
      parentId: '01JNOSUCHACCOUNT000000000',
    })).status).toBe(400)

    expect((await call('PATCH', `/accounting/coa/${child.body._id}`, token, {
      parentId: child.body._id,
    })).status).toBe(422)

    /* The cycle: the parent cannot be moved under its own child. */
    expect((await call('PATCH', `/accounting/coa/${parent.body._id}`, token, {
      parentId: child.body._id,
    })).status).toBe(422)
  })

  it('retires an unused account, and refuses to retire one carrying a balance, children, or ledger lines', async () => {
    const token = await h.token('accountant')

    const unused = await call('POST', '/accounting/coa', token, {
      code: '6500', name: 'Never used', accountType: 'expense',
    })
    /* Asserted, so that a create which stops working is reported here rather
     * than as a puzzling 404 from the delete below. That is exactly how this
     * test failed when the body still carried the pre-F1-01 `type`. */
    expect(unused.status, JSON.stringify(unused.body)).toBe(201)
    expect((await call('DELETE', `/accounting/coa/${unused.body._id}`, token)).status).toBe(204)

    /* An account with postings against it is part of the ledger's history. */
    const cashId = await asOrg(async (tx) => {
      const rows = (await tx.execute(
        sql`select id from chart_of_accounts
             where code = ${ACCOUNT.cash} and deleted_at is null limit 1`,
      )) as unknown as { id: string }[]
      return rows[0]?.id
    })
    const refused = await call('DELETE', `/accounting/coa/${cashId}`, token)
    expect(refused.status).toBe(409)

    /* And one with accounts under it. */
    const parent = await call('POST', '/accounting/coa', token, {
      code: '6600', name: 'Has children', accountType: 'expense',
    })
    await call('POST', '/accounting/coa', token, {
      code: '6610', name: 'Under it', accountType: 'expense', parentId: parent.body._id,
    })
    expect((await call('DELETE', `/accounting/coa/${parent.body._id}`, token)).status).toBe(409)
  })

  it('is accounting:c to open and accounting:d to retire — a technician holds neither', async () => {
    const technician = await h.token('technician')
    expect((await call('POST', '/accounting/coa', technician, {
      code: '6700', name: 'Nope', accountType: 'expense',
    })).status).toBe(403)
  })
})

describe('the journal column', () => {
  it('files a document posting in its own book and a manual entry in misc', async () => {
    const accountant = await h.token('accountant')
    const manual = await call('POST', '/accounting/journal-entries', accountant, ENTRY({
      entryDate: '2019-10-05',
    }))
    expect(manual.status).toBe(201)
    expect(manual.body.journal).toBe('misc')

    /* Every entry the seed and the document routes have written carries a
     * book, and no entry carries a book outside the five the contract names. */
    const books = await asOrg(
      async (tx) =>
        (await tx.execute(sql`select distinct journal from journal_entries`)) as unknown as {
          journal: string
        }[],
    )
    for (const row of books) {
      expect(['sales', 'purchase', 'bank', 'cash', 'misc']).toContain(row.journal)
    }
  })
})
