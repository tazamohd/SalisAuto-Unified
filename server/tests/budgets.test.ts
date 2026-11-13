/** Budgets (BLK-013 wave 2, pack AA — Budget-Management).
 *
 *  What is pinned:
 *   - the lifecycle is `BUDGET_TRANSITIONS`, enforced server-side: a step not
 *     in the table is a 422, whatever the caller holds;
 *   - approval is the existing approval authority — `accounting:a`, the role's
 *     SAR ceiling against the budgeted amount, and the submitter may not
 *     approve — and every lifecycle timestamp is derived, never accepted;
 *   - only a draft can be edited;
 *   - the actual beside each budget is the posted ledger's movement on that
 *     account over the budget's own dates — the same figure the statements
 *     endpoint reports for that account and period;
 *   - another organization sees none of it, and a cross-tenant id is a 404.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { postJournalEntry } from '../src/accounting/posting'
import { SEED, startHarness, type Harness } from './harness'

/* The demo chart's codes the default-account roles resolve to (finance
 * F1-03 removed the `ACCOUNT` constant; postings name roles now). */
const ACCOUNT = {
  cash: '1000',
  accountsReceivable: '1100',
  inventory: '1200',
  accountsPayable: '2000',
  vatPayable: '2100',
  revenue: '4000',
  operatingExpenses: '6000',
} as const

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

const auth = (token: string) => ({ authorization: `Bearer ${token}` })

async function call(method: 'GET' | 'POST' | 'PATCH', path: string, token: string, payload?: unknown) {
  const res = await h.app.inject({
    method,
    url: `/api/v1${path}`,
    headers: auth(token),
    ...(payload === undefined ? {} : { payload: payload as Record<string, unknown> }),
  })
  return { status: res.statusCode, body: res.json() as any }
}

const ACCOUNTANT_B = '01JACCOUNTANTBBBBBBBBBBBB2'

async function postExpense(entryDate: string, halalas: number) {
  await h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    await postJournalEntry(
      tx as never,
      { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'owner', scope: 'all' } as never,
      {
        journal: 'MISC',
        entryDate,
        ref: null,
        narration: 'budget test expense',
        source: 'test',
        sourceId: ulid(),
        lines: [
          { accountCode: ACCOUNT.operatingExpenses, debitHalalas: halalas },
          { accountCode: ACCOUNT.cash, creditHalalas: halalas },
        ],
      },
    )
  })
}

describe('recording a draft', () => {
  it('creates a draft with a server-assigned code and no lifecycle stamps', async () => {
    const res = await call('POST', '/budgets', await h.token('accountant'), {
      accountCode: ACCOUNT.operatingExpenses,
      periodStart: '2019-01-01',
      periodEnd: '2019-12-31',
      amountHalalas: 500_00,
      notes: 'Operating costs, 2019',
    })
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    expect(res.body).toMatchObject({
      code: 'BUD-0001',
      status: 'draft',
      accountCode: ACCOUNT.operatingExpenses,
      accountName: 'Operating Expenses',
      accountType: 'Expense',
      amountHalalas: 500_00,
      submittedAt: null,
      approvedAt: null,
      closedAt: null,
    })
  })

  it('refuses an account the chart does not have, a second budget for the same account and dates, and a backwards period', async () => {
    const token = await h.token('accountant')
    const unknown = await call('POST', '/budgets', token, {
      accountCode: '9999',
      periodStart: '2019-01-01',
      periodEnd: '2019-12-31',
      amountHalalas: 100_00,
    })
    expect(unknown.status).toBe(422)
    const twin = await call('POST', '/budgets', token, {
      accountCode: ACCOUNT.operatingExpenses,
      periodStart: '2019-01-01',
      periodEnd: '2019-12-31',
      amountHalalas: 100_00,
    })
    expect(twin.status).toBe(409)
    const backwards = await call('POST', '/budgets', token, {
      accountCode: ACCOUNT.revenue,
      periodStart: '2019-12-31',
      periodEnd: '2019-01-01',
      amountHalalas: 100_00,
    })
    expect(backwards.status).toBe(400)
  })

  it('does not accept a status or a lifecycle timestamp from the client', async () => {
    const res = await call('POST', '/budgets', await h.token('accountant'), {
      accountCode: ACCOUNT.revenue,
      periodStart: '2019-01-01',
      periodEnd: '2019-12-31',
      amountHalalas: 100_00,
      status: 'approved',
      approvedAt: '2019-01-01T00:00:00Z',
    })
    expect(res.status).toBe(400)
  })

  /* Codex review: BUD-NNNN was `count(*) + 1`, so simultaneous creates read
   * the same count, proposed the same code, and all but one died on
   * budgets_org_code_idx. The code now comes from `document_sequences`, whose
   * upsert row lock serializes allocators until commit. */
  it('numbers concurrent creates distinctly — every one is recorded', async () => {
    const token = await h.token('accountant')
    const years = [2040, 2041, 2042, 2043, 2044, 2045]
    const results = await Promise.all(
      years.map((year) =>
        call('POST', '/budgets', token, {
          accountCode: ACCOUNT.operatingExpenses,
          periodStart: `${year}-01-01`,
          periodEnd: `${year}-12-31`,
          amountHalalas: 100_00,
        }),
      ),
    )
    expect(results.map((r) => r.status), JSON.stringify(results.map((r) => r.body))).toEqual(years.map(() => 201))
    const codes = results.map((r) => r.body.code as string)
    expect(new Set(codes).size).toBe(years.length)
    for (const code of codes) expect(code).toMatch(/^BUD-\d{4,}$/)
  })

  it('continues above a BUD code written outside the generator once the counters are resynced', async () => {
    await h.handle.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.execute(sql`
        insert into budgets (id, org_id, code, account_id, account_code, period_start, period_end, amount_halalas)
        select ${ulid()}, ${SEED.orgId}, 'BUD-0900', id, code, '2050-01-01', '2050-12-31', 100
          from chart_of_accounts where org_id = ${SEED.orgId} and code = ${ACCOUNT.revenue}`)
      await tx.execute(sql`select document_sequences_resync()`)
    })
    const next = await call('POST', '/budgets', await h.token('accountant'), {
      accountCode: ACCOUNT.revenue,
      periodStart: '2051-01-01',
      periodEnd: '2051-12-31',
      amountHalalas: 100_00,
    })
    expect(next.status, JSON.stringify(next.body)).toBe(201)
    expect(next.body.code).toBe('BUD-0901')
  })
})

describe('the lifecycle', () => {
  it('edits a draft, then walks draft → submitted → approved → closed under approval authority', async () => {
    const accountant = await h.token('accountant')
    const list = await call('GET', '/budgets', accountant)
    const draft = (list.body.rows as any[]).find((b) => b.code === 'BUD-0001')

    /* A stale version is refused; the current one edits. */
    expect((await call('PATCH', `/budgets/${draft.id}`, accountant, { amountHalalas: 600_00, version: draft.version + 5 })).status).toBe(409)
    const edited = await call('PATCH', `/budgets/${draft.id}`, accountant, { amountHalalas: 600_00, version: draft.version })
    expect(edited.status, JSON.stringify(edited.body)).toBe(200)
    expect(edited.body.amountHalalas).toBe(600_00)

    /* Skipping a step is not in the table. */
    const skip = await call('POST', `/budgets/${draft.id}/transition`, accountant, { to: 'approved' })
    expect(skip.status).toBe(422)

    const submitted = await call('POST', `/budgets/${draft.id}/transition`, accountant, { to: 'submitted' })
    expect(submitted.status, JSON.stringify(submitted.body)).toBe(200)
    expect(submitted.body.status).toBe('submitted')
    expect(submitted.body.submittedAt).toEqual(expect.any(String))

    /* Past draft, the figure is frozen. */
    const late = await call('PATCH', `/budgets/${draft.id}`, accountant, { amountHalalas: 1_00, version: submitted.body.version })
    expect(late.status).toBe(409)

    /* Segregation of duties: the submitter may not approve. */
    const self = await call('POST', `/budgets/${draft.id}/transition`, accountant, { to: 'approved' })
    expect(self.status).toBe(403)

    /* A manager holds accounting:v but no approval authority on it. */
    const manager = await call('POST', `/budgets/${draft.id}/transition`, await h.token('manager'), { to: 'approved' })
    expect(manager.status).toBe(403)

    const approved = await call('POST', `/budgets/${draft.id}/transition`, await h.token('owner'), { to: 'approved' })
    expect(approved.status, JSON.stringify(approved.body)).toBe(200)
    expect(approved.body.status).toBe('approved')
    expect(approved.body.approvedAt).toEqual(expect.any(String))
    expect(approved.body.approvedBy).not.toBe(submitted.body.submittedBy)

    const closed = await call('POST', `/budgets/${draft.id}/transition`, accountant, { to: 'closed' })
    expect(closed.status).toBe(200)
    expect(closed.body.closedAt).toEqual(expect.any(String))

    /* Closed is terminal. */
    expect((await call('POST', `/budgets/${draft.id}/transition`, accountant, { to: 'draft', reason: 'x' })).status).toBe(422)
  })

  it('holds an approval to the role’s SAR ceiling against the budgeted amount', async () => {
    const accountant = await h.token('accountant')
    /* SAR 30,000 — above the accountant's SAR 25,000 ceiling. */
    const big = await call('POST', '/budgets', accountant, {
      accountCode: ACCOUNT.revenue,
      periodStart: '2019-01-01',
      periodEnd: '2019-06-30',
      amountHalalas: 30_000_00,
    })
    expect(big.status).toBe(201)
    await call('POST', `/budgets/${big.body.id}/transition`, accountant, { to: 'submitted' })

    /* A different accountant: not the submitter, so SoD passes — and the
     * ceiling refuses. */
    const other = await h.token('accountant', { sub: ACCOUNTANT_B })
    const refused = await call('POST', `/budgets/${big.body.id}/transition`, other, { to: 'approved' })
    expect(refused.status).toBe(403)
    expect(refused.body.error?.code ?? refused.body.code).toBe('approval_required')

    /* Returning it needs a reason. */
    expect((await call('POST', `/budgets/${big.body.id}/transition`, other, { to: 'draft' })).status).toBe(400)
    const returned = await call('POST', `/budgets/${big.body.id}/transition`, other, { to: 'draft', reason: 'Split by quarter.' })
    expect(returned.status).toBe(200)
    expect(returned.body).toMatchObject({ status: 'draft', submittedAt: null, submittedBy: null })
  })
})

describe('budget against actual', () => {
  it('reports the posted movement on the account over the budget’s own period', async () => {
    await postExpense('2019-05-01', 300_00)
    await postExpense('2020-02-01', 999_00) // outside the 2019 budget
    const token = await h.token('accountant')
    const { status, body } = await call('GET', '/budgets?year=2019', token)
    expect(status).toBe(200)
    const opex = (body.rows as any[]).find((b) => b.code === 'BUD-0001')
    expect(opex.actualHalalas).toBe(300_00)
    expect(opex.varianceHalalas).toBe(300_00 - 600_00)

    /* The same figure the statements endpoint reports for the account. */
    const st = await call('GET', '/accounting/reports/statements?from=2019-01-01&to=2019-12-31', token)
    const account = (st.body.accounts as any[]).find((a) => a.code === ACCOUNT.operatingExpenses)
    expect(opex.actualHalalas).toBe(account.movementHalalas)

    /* Approved and closed budgets are what the approved totals cover. */
    expect(body.totals.approvedBudgetHalalas).toBe(600_00)
    expect(body.totals.approvedActualHalalas).toBe(300_00)
  })

  it('filters to budgets whose period overlaps the one asked for', async () => {
    const { body } = await call('GET', '/budgets?year=2021', await h.token('accountant'))
    expect(body.rows).toEqual([])
  })
})

describe('isolation and refusal', () => {
  it('shows another organization none of it, and answers its writes on our ids with 404', async () => {
    const mine = await call('GET', '/budgets', await h.token('accountant'))
    const id = (mine.body.rows as any[])[0].id
    const other = await h.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const theirs = await call('GET', '/budgets', other)
    expect(theirs.status).toBe(200)
    expect(theirs.body.rows).toEqual([])
    expect((await call('PATCH', `/budgets/${id}`, other, { amountHalalas: 1_00, version: 1 })).status).toBe(404)
    expect((await call('POST', `/budgets/${id}/transition`, other, { to: 'submitted' })).status).toBe(404)
  })

  it('refuses roles without accounting', async () => {
    for (const role of ['technician', 'advisor', 'customer'] as const) {
      const token = await h.token(role)
      expect((await call('GET', '/budgets', token)).status, role).toBe(403)
      expect(
        (await call('POST', '/budgets', token, {
          accountCode: ACCOUNT.revenue,
          periodStart: '2022-01-01',
          periodEnd: '2022-12-31',
          amountHalalas: 1_00,
        })).status,
        role,
      ).toBe(403)
    }
  })

  it('lets a viewer read but not record', async () => {
    /* The manager holds accounting `vx`: reads, no `c`. */
    const manager = await h.token('manager')
    expect((await call('GET', '/budgets', manager)).status).toBe(200)
    const create = await call('POST', '/budgets', manager, {
      accountCode: ACCOUNT.revenue,
      periodStart: '2022-01-01',
      periodEnd: '2022-12-31',
      amountHalalas: 1_00,
    })
    expect(create.status).toBe(403)
  })
})
