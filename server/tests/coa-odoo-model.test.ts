/** Finance F1-01 — the chart of accounts in Odoo's model (`drizzle/0147`).
 *
 *  What is pinned:
 *   - the fixture chart arrives with Odoo account types: the receivable is
 *     `asset_receivable` and reconcilable, and `type` is still the class;
 *   - an accountant creates accounts through the generic collection route,
 *     `type` is derived from `accountType` by the database, and an unknown
 *     account type is refused;
 *   - account groups are created, an account placed in one lists its group;
 *   - an account the ledger has used is not deleted (409, both languages),
 *     and one a live budget names keeps its code (409, both languages);
 *   - `postJournalEntry` refuses an archived account and a code that only an
 *     account group covers;
 *   - another organization reads none of this organization's groups;
 *   - a technician cannot create an account;
 *   - a posted line is still immutable (0106) after the migration.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { postJournalEntry, type PostingLine } from '../src/accounting/posting'
import { withAuthPlane } from '../src/auth/context'
import { ApiError } from '../src/http/errors'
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

async function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, token: string, payload?: unknown) {
  const res = await h.app.inject({
    method,
    url: `/api/v1${path}`,
    headers: auth(token),
    ...(payload === undefined ? {} : { payload: payload as Record<string, unknown> }),
  })
  return { status: res.statusCode, body: res.body ? (res.json() as any) : null }
}

/** Posts through `postJournalEntry` in one org-wide transaction, as the
 *  budgets and statements suites do, and returns the refusal if there was one. */
async function post(lines: PostingLine[]): Promise<ApiError | null> {
  try {
    await h.handle.db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
      )
      await postJournalEntry(
        tx as never,
        { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'owner', scope: 'all' } as never,
        { journal: 'MISC', entryDate: '2026-01-15', ref: null, narration: 'coa test', source: 'test', sourceId: ulid(), lines },
      )
    })
    return null
  } catch (error) {
    if (error instanceof ApiError) return error
    throw error
  }
}

async function platformRows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(h.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

describe('the fixture chart carries Odoo account types', () => {
  it('1100 is a reconcilable receivable and still in the Assets class', async () => {
    const [row] = await platformRows<{ account_type: string; reconcile: boolean; type: string }>(
      sql`select account_type, reconcile, type from chart_of_accounts where org_id = ${SEED.orgId} and code = '1100'`,
    )
    expect(row).toEqual({ account_type: 'asset_receivable', reconcile: true, type: 'Assets' })
  })

  it('a raw insert that names only `type` gets that class’s default account type', async () => {
    const id = ulid()
    await platformRows(
      sql`insert into chart_of_accounts (id, org_id, code, name, type) values (${id}, ${SEED.orgId}, 'T-RAW-1', 'Raw', 'Liabilities')`,
    )
    const [row] = await platformRows<{ account_type: string; type: string }>(
      sql`select account_type, type from chart_of_accounts where id = ${id}`,
    )
    expect(row).toEqual({ account_type: 'liability_current', type: 'Liabilities' })
  })
})

describe('creating accounts', () => {
  it('an accountant creates one; the class is derived, not sent', async () => {
    const res = await call('POST', '/accounting/coa', await h.token('accountant'), {
      code: '1310',
      name: 'Workshop Equipment',
      nameAr: 'معدات الورشة',
      accountType: 'asset_fixed',
      type: 'Expense',
      balanceHalalas: 999_00,
    })
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    expect(res.body).toMatchObject({
      code: '1310',
      nameAr: 'معدات الورشة',
      accountType: 'asset_fixed',
      type: 'Assets',
      balanceHalalas: 0,
      reconcile: false,
      deprecated: false,
    })
  })

  it('refuses an account type Odoo does not have', async () => {
    const res = await call('POST', '/accounting/coa', await h.token('accountant'), {
      code: '1320',
      name: 'Bad type',
      accountType: 'asset',
    })
    expect(res.status).toBe(400)
  })

  it('a technician cannot create one', async () => {
    const res = await call('POST', '/accounting/coa', await h.token('technician'), {
      code: '1330',
      name: 'Not theirs',
      accountType: 'asset_current',
    })
    expect(res.status).toBe(403)
  })
})

describe('account groups', () => {
  it('an account created in a group lists its group', async () => {
    const token = await h.token('accountant')
    const group = await call('POST', '/accounting/account-groups', token, {
      codePrefixStart: '15',
      codePrefixEnd: '15',
      name: 'Prepaid',
      nameAr: 'مدفوعات مقدمة',
    })
    expect(group.status, JSON.stringify(group.body)).toBe(201)
    const groupId = group.body._id as string

    const account = await call('POST', '/accounting/coa', token, {
      code: '1510',
      name: 'Prepaid Rent',
      accountType: 'asset_prepayments',
      groupId,
    })
    expect(account.status, JSON.stringify(account.body)).toBe(201)

    const listed = await call('GET', `/accounting/coa?filter[groupId]=${groupId}`, token)
    expect(listed.status).toBe(200)
    expect(listed.body.rows.map((r: { code: string; groupId: string }) => [r.code, r.groupId])).toEqual([
      ['1510', groupId],
    ])

    /* A group that still holds an account is not deleted. */
    const refused = await call('DELETE', `/accounting/account-groups/${groupId}`, token)
    expect(refused.status).toBe(409)
    expect(refused.body.error.messages.ar).toBeTruthy()
  })

  it('another organization reads none of them', async () => {
    const mine = await call('GET', '/accounting/account-groups', await h.token('accountant'))
    expect(mine.body.rows.length).toBeGreaterThan(0)

    const other = await h.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const theirs = await call('GET', '/accounting/account-groups', other)
    expect(theirs.status).toBe(200)
    expect(theirs.body.rows).toEqual([])
    const direct = await call('GET', `/accounting/account-groups/${mine.body.rows[0]._id}`, other)
    expect(direct.status).toBe(404)
  })
})

describe('the ledger and the chart', () => {
  it('an account with journal lines is not deleted, and the refusal is in both languages', async () => {
    const token = await h.token('accountant')
    const created = await call('POST', '/accounting/coa', token, {
      code: '1610',
      name: 'Petty Cash Float',
      accountType: 'asset_cash',
    })
    expect(created.status).toBe(201)
    expect(await post([
      { accountCode: '1610', debitHalalas: 50_00 },
      { accountCode: ACCOUNT.cash, creditHalalas: 50_00 },
    ])).toBeNull()

    const refused = await call('DELETE', `/accounting/coa/${created.body._id}`, token)
    expect(refused.status).toBe(409)
    expect(refused.body.error.code).toBe('conflict')
    expect(refused.body.error.messages.en).toMatch(/journal lines/)
    expect(refused.body.error.messages.ar).toMatch(/قيود/)

    /* … while an unused account is. */
    const unused = await call('POST', '/accounting/coa', token, { code: '1620', name: 'Unused', accountType: 'asset_current' })
    expect((await call('DELETE', `/accounting/coa/${unused.body._id}`, token)).status).toBe(204)
  })

  it('an account a live budget names keeps its code; the refusal is in both languages', async () => {
    const token = await h.token('accountant')
    const created = await call('POST', '/accounting/coa', token, {
      code: '5610',
      name: 'Workshop Consumables',
      accountType: 'expense',
    })
    expect(created.status, JSON.stringify(created.body)).toBe(201)
    const budget = await h.app.inject({
      method: 'POST',
      url: '/api/v1/budgets',
      headers: { ...auth(token), 'idempotency-key': `coa-budget-${ulid()}` },
      payload: { accountCode: '5610', periodStart: '2026-01-01', periodEnd: '2026-12-31', amountHalalas: 500_000 },
    })
    expect(budget.statusCode, budget.body).toBe(201)

    const renamed = await call('PATCH', `/accounting/coa/${created.body._id}`, token, { code: '5611' })
    expect(renamed.status).toBe(409)
    expect(renamed.body.error.messages.en).toMatch(/budget/)
    expect(renamed.body.error.messages.ar).toMatch(/موازنة/)

    /* The name is not what the budget joins on, so it still changes. */
    const retitled = await call('PATCH', `/accounting/coa/${created.body._id}`, token, { name: 'Consumables' })
    expect(retitled.status, JSON.stringify(retitled.body)).toBe(200)
  })

  it('a posted line is still immutable after the migration', async () => {
    await expect(
      platformRows(
        sql`update journal_lines set debit_halalas = debit_halalas + 1 where org_id = ${SEED.orgId} and account_code = '1610'`,
      ),
    ).rejects.toSatisfy((error: unknown) => {
      let current = error as { code?: string; cause?: unknown } | undefined
      for (let depth = 0; current && depth < 5; depth += 1) {
        if (current.code === '42501') return true
        current = current.cause as typeof current
      }
      return false
    })
  })

  it('refuses posting to an archived account', async () => {
    const token = await h.token('accountant')
    const created = await call('POST', '/accounting/coa', token, {
      code: '1630',
      name: 'Old Bank',
      accountType: 'asset_cash',
    })
    const archived = await call('PATCH', `/accounting/coa/${created.body._id}`, token, { deprecated: true })
    expect(archived.status, JSON.stringify(archived.body)).toBe(200)
    expect(archived.body.deprecated).toBe(true)

    const refusal = await post([
      { accountCode: '1630', debitHalalas: 10_00 },
      { accountCode: ACCOUNT.cash, creditHalalas: 10_00 },
    ])
    expect(refusal?.code).toBe('rule_violated')
    expect(refusal?.message).toMatch(/1630 is archived/)
  })

  it('refuses posting to a code only an account group covers, naming the group', async () => {
    const token = await h.token('accountant')
    const group = await call('POST', '/accounting/account-groups', token, {
      codePrefixStart: '77',
      codePrefixEnd: '77',
      name: 'Suspense Heading',
    })
    expect(group.status).toBe(201)
    const refusal = await post([
      { accountCode: '7700', debitHalalas: 10_00 },
      { accountCode: ACCOUNT.cash, creditHalalas: 10_00 },
    ])
    expect(refusal?.code).toBe('rule_violated')
    expect(refusal?.message).toMatch(/Suspense Heading/)
  })
})
