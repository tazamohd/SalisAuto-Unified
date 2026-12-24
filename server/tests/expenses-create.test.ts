/** FI11 — `POST /accounting/expenses`: the create the expenses lifecycle was
 *  missing.
 *
 *  Before this the `expenses` collection was read-only through the generic
 *  router and nothing recorded one, so the only expense rows were the seeded
 *  ones and approve / pay had nothing a user had entered to work on.
 *
 *  What this pins, in the order a reader would ask it:
 *   - the contract: every field, and every refusal with the field named;
 *   - the row: `pending`, with the organization's next EXP number, and an
 *     audit entry;
 *   - the ledger: nothing at the create, exactly once at approval by someone
 *     else, exactly once at payment — the figures to the halala and the
 *     account balances before and after;
 *   - who may: `accounting:c` to record, never the recorder to approve;
 *   - a retry with the same key is not a second expense;
 *   - a tenant that held expenses before the counter existed is numbered past
 *     them (the 0192 resync).
 *
 *  The seeded organization is the tenant: it holds EXP-0041…0045, which is
 *  exactly the case a fresh counter would collide with. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
let admin: postgres.Sql

beforeAll(async () => {
  h = await startHarness()
  admin = postgres(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL, { max: 1 })
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await h?.close()
})

/* One person per role, so segregation of duties is between people and not
 * between role names: whoever records an expense is never whoever approves.
 * `created_by` is 26 characters wide, so every subject is cut to 26. */
const subjectOf = (who: string) => `01JEXPENSECREATE${who}`.padEnd(26, 'X').slice(0, 26)

async function token(role: RoleId, who: string): Promise<string> {
  return h.token(role, { sub: subjectOf(who) })
}

const recorder = () => token('accountant', 'recorder')
const approver = () => token('owner', 'approver')

/** The code after `EXP-0046` is `EXP-0047`: never reset, four digits. */
function nextCode(code: string): string {
  return `EXP-${String(Number(code.slice(4)) + 1).padStart(4, '0')}`
}

function call(method: 'GET' | 'POST', url: string, bearer: string, payload: unknown = {}, headers: Record<string, string> = {}) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json', ...headers },
    payload: payload as Record<string, unknown>,
  })
}

/** The field a refusal names, from the envelope: a 400 carries it under
 *  `error`, so a form can point at the input. */
function fieldOf(res: { json(): unknown }): string | undefined {
  return (res.json() as { error?: { field?: string } }).error?.field
}

const EXPENSE = {
  expenseDate: '2026-12-01',
  category: 'Office Supplies',
  vendor: 'Jarir Bookstore',
  amountHalalas: 45_000,
} as const

/** Platform-plane reads, so an assertion sees what was written rather than
 *  what a principal may see (FORCE RLS hides it from a plain `execute`). */
async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(h.handle.db, async (tx) => {
    return (await tx.execute(statement)) as unknown as T[]
  })
}

interface ExpenseRow {
  id: string
  code: string
  status: string
  amount_halalas: string
  expense_date: string
  category: string | null
  vendor: string | null
  created_by: string
}

async function expenseByCode(code: string): Promise<ExpenseRow | undefined> {
  const [row] = await rows<ExpenseRow>(
    sql`select id, code, status, amount_halalas, expense_date::text as expense_date, category, vendor, created_by
          from expenses where org_id = ${SEED.orgId} and code = ${code}`,
  )
  return row
}

async function journalCount(): Promise<number> {
  const [row] = await rows<{ n: number }>(sql`select count(*)::int as n from journal_entries where org_id = ${SEED.orgId}`)
  return Number(row?.n ?? 0)
}

async function entries(source: string, expenseId: string): Promise<{ id: string; entry_date: string }[]> {
  return rows<{ id: string; entry_date: string }>(
    sql`select id, entry_date::text as entry_date from journal_entries
         where org_id = ${SEED.orgId} and source = ${source} and source_id = ${expenseId} and deleted_at is null`,
  )
}

/** One entry's lines by account: the debit and the credit on each. */
async function linesOf(entryId: string): Promise<Record<string, { debit: number; credit: number }>> {
  const lines = await rows<{ account_code: string; debit: string; credit: string }>(
    sql`select account_code, sum(debit_halalas)::text as debit, sum(credit_halalas)::text as credit
          from journal_lines where journal_entry_id = ${entryId} and deleted_at is null
         group by account_code`,
  )
  return Object.fromEntries(lines.map((l) => [l.account_code, { debit: Number(l.debit), credit: Number(l.credit) }]))
}

/** Every expense of the tenant, live and soft-deleted: a refusal or a retry
 *  that left one behind shows here whatever its status. */
async function expenseCount(): Promise<number> {
  const [row] = await rows<{ n: number }>(sql`select count(*)::int as n from expenses where org_id = ${SEED.orgId}`)
  return Number(row?.n ?? 0)
}

async function balances(codes: readonly string[]): Promise<Record<string, number>> {
  const rows_ = await rows<{ code: string; balance_halalas: string }>(
    sql`select code, balance_halalas from chart_of_accounts
         where org_id = ${SEED.orgId} and code in (${sql.join(codes.map((c) => sql`${c}`), sql`, `)}) and deleted_at is null`,
  )
  return Object.fromEntries(rows_.map((r) => [r.code, Number(r.balance_halalas)]))
}

async function auditActions(expenseId: string): Promise<string[]> {
  const found = await rows<{ action: string }>(
    sql`select action from audit_log where org_id = ${SEED.orgId} and entity = 'expense' and entity_id = ${expenseId} order by ts`,
  )
  return found.map((a) => a.action)
}

interface Presented {
  _id: string
  id: string
  status: string
  date: string
  category: string
  vendor: string
  amount: string
}

describe('POST /accounting/expenses · the contract', () => {
  it('refuses, naming the field: a status, an unknown field, and money that is not a positive whole number of halalas', async () => {
    const bearer = await recorder()
    const before = await journalCount()
    const rowsBefore = await expenseCount()
    const refusals: [string, Record<string, unknown>, string][] = [
      ['status', { ...EXPENSE, status: 'paid' }, 'status'],
      ['a VAT', { ...EXPENSE, vatHalalas: 6_750 }, 'vatHalalas'],
      ['a description', { ...EXPENSE, description: 'Pens' }, 'description'],
      ['a zero amount', { ...EXPENSE, amountHalalas: 0 }, 'amountHalalas'],
      ['a negative amount', { ...EXPENSE, amountHalalas: -45_000 }, 'amountHalalas'],
      ['a fractional halala', { ...EXPENSE, amountHalalas: 45_000.5 }, 'amountHalalas'],
      ['an amount sent as text', { ...EXPENSE, amountHalalas: '45000' }, 'amountHalalas'],
      ['an amount too large to be exact', { ...EXPENSE, amountHalalas: 2 ** 53 }, 'amountHalalas'],
      ['a day that does not exist', { ...EXPENSE, expenseDate: '2026-02-30' }, 'expenseDate'],
      ['a date-time', { ...EXPENSE, expenseDate: '2026-12-01T00:00:00Z' }, 'expenseDate'],
      ['no category', { ...EXPENSE, category: '   ' }, 'category'],
      ['a blank vendor', { ...EXPENSE, vendor: '   ' }, 'vendor'],
      ['a category over 120 characters', { ...EXPENSE, category: 'x'.repeat(121) }, 'category'],
    ]
    for (const [what, payload, field] of refusals) {
      const res = await call('POST', '/accounting/expenses', bearer, payload)
      expect(res.statusCode, `${what}: ${res.body}`).toBe(400)
      expect(fieldOf(res), what).toBe(field)
    }
    expect(await journalCount()).toBe(before)
    expect(await expenseCount()).toBe(rowsBefore)
  })

  it('refuses a role without accounting:c, before touching anything', async () => {
    for (const role of ['manager', 'technician'] as const) {
      const res = await call('POST', '/accounting/expenses', await token(role, role), EXPENSE)
      expect(res.statusCode, `${role}: ${res.body}`).toBe(403)
    }
    /* The first expense recorded in this file. The tenant holds EXP-0041…0045
     * from the seed and its counter learned them (0192), so this is 46 and
     * not 1 — the 46th from a fresh counter would have collided on
     * expenses_org_code_idx. */
    const next = await call('POST', '/accounting/expenses', await recorder(), EXPENSE)
    expect(next.statusCode, next.body).toBe(201)
    expect((next.json() as Presented).id).toBe('EXP-0046')
  })
})

describe('POST /accounting/expenses · the row', () => {
  it('records a pending expense under the organization’s next EXP number', async () => {
    const first = await call('POST', '/accounting/expenses', await recorder(), EXPENSE)
    expect(first.statusCode, first.body).toBe(201)
    const code = (first.json() as Presented).id
    expect(code).toMatch(/^EXP-\d{4}$/)
    expect(first.json()).toMatchObject({ status: 'pending', category: 'Office Supplies', vendor: 'Jarir Bookstore' })

    /* The next one is one past it, whoever recorded the ones before. */
    const second = await call('POST', '/accounting/expenses', await recorder(), { ...EXPENSE, amountHalalas: 12_345 })
    expect(second.statusCode, second.body).toBe(201)
    expect((second.json() as Presented).id).toBe(nextCode(code))
  })

  it('stores what was sent, exactly, and presents it in the collection’s own shape', async () => {
    const bearer = await recorder()
    const res = await call('POST', '/accounting/expenses', bearer, EXPENSE)
    expect(res.statusCode, res.body).toBe(201)
    const presented = res.json() as Presented
    const code = presented.id

    const stored = await expenseByCode(code)
    expect(stored).toMatchObject({
      code,
      status: 'pending',
      amount_halalas: '45000',
      expense_date: '2026-12-01',
      category: 'Office Supplies',
      vendor: 'Jarir Bookstore',
    })
    /* Whoever recorded it, for the approval's segregation of duties. */
    expect(stored?.created_by).toBe(subjectOf('recorder'))
    /* The screen reads the design's shape: the code as the id, a US date, a
     * SAR string in the collection's own format, which writes a whole riyal
     * without its decimals: `45000` halalas is SAR 450. */
    expect(presented).toMatchObject({ id: code, status: 'pending', date: 'Dec 1, 2026', amount: '450 SAR' })
    expect(presented._id).toBe(stored?.id)
  })

  it('a vendor is optional: an expense with none is recorded with no vendor', async () => {
    const { vendor: _vendor, ...withoutVendor } = EXPENSE
    const res = await call('POST', '/accounting/expenses', await recorder(), withoutVendor)
    expect(res.statusCode, res.body).toBe(201)
    expect(await expenseByCode((res.json() as Presented).id)).toMatchObject({ vendor: null })
  })

  it('writes the audit entry a lifecycle action gets', async () => {
    const res = await call('POST', '/accounting/expenses', await recorder(), EXPENSE)
    expect(res.statusCode, res.body).toBe(201)
    const stored = await expenseByCode((res.json() as Presented).id)
    expect(await auditActions(stored!.id)).toEqual(['create'])
  })

  it('is numbered within its own organization: the neighbour starts its own series', async () => {
    const neighbour = await h.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const res = await call('POST', '/accounting/expenses', neighbour, EXPENSE)
    expect(res.statusCode, res.body).toBe(201)
    const code = (res.json() as Presented).id
    expect(code).toMatch(/^EXP-\d{4}$/)
    const [mine] = await rows<{ n: number }>(
      sql`select count(*)::int as n from expenses where org_id = ${SEED.orgId} and code = ${code}`,
    )
    expect(mine?.n).toBe(0)
  })
})

describe('POST /accounting/expenses · the ledger', () => {
  it('posts nothing at the create; approval by someone else posts Dr 6000 / Cr 2000 once; payment posts Dr 2000 / Cr 1000 once', async () => {
    const creator = await recorder()
    const before = await balances(['1000', '2000', '6000'])
    const count = await journalCount()

    const created = await call('POST', '/accounting/expenses', creator, EXPENSE)
    expect(created.statusCode, created.body).toBe(201)
    const stored = await expenseByCode((created.json() as Presented).id)
    const id = stored!.id
    expect(await journalCount()).toBe(count)
    expect(await entries('expense_approval', id)).toHaveLength(0)
    expect(await entries('expense_payment', id)).toHaveLength(0)
    expect(await balances(['1000', '2000', '6000'])).toEqual(before)

    /* The recorder cannot approve their own expense, and it cannot be paid
     * while it is pending. */
    const own = await call('POST', `/accounting/expenses/${id}/approve`, creator)
    expect(own.statusCode, own.body).toBe(403)
    const early = await call('POST', `/accounting/expenses/${id}/pay`, creator)
    expect(early.statusCode, early.body).toBe(409)
    expect(await journalCount()).toBe(count)

    /* Approval, by someone else: the expense recognised against payables, on
     * the day it was incurred. */
    const approved = await call('POST', `/accounting/expenses/${id}/approve`, await approver())
    expect(approved.statusCode, approved.body).toBe(200)
    expect((approved.json() as { status: string }).status).toBe('approved')
    const recognition = await entries('expense_approval', id)
    expect(recognition).toHaveLength(1)
    expect(recognition[0]!.entry_date).toBe('2026-12-01')
    expect(await linesOf(recognition[0]!.id)).toEqual({ '6000': { debit: 45_000, credit: 0 }, '2000': { debit: 0, credit: 45_000 } })
    expect(await balances(['1000', '2000', '6000'])).toEqual({ '1000': before['1000'], '2000': before['2000']! + 45_000, '6000': before['6000']! + 45_000 })

    /* Payment: the payable settled from cash. */
    const paid = await call('POST', `/accounting/expenses/${id}/pay`, creator)
    expect(paid.statusCode, paid.body).toBe(200)
    expect((paid.json() as { status: string }).status).toBe('paid')
    const settlement = await entries('expense_payment', id)
    expect(settlement).toHaveLength(1)
    expect(await linesOf(settlement[0]!.id)).toEqual({ '2000': { debit: 45_000, credit: 0 }, '1000': { debit: 0, credit: 45_000 } })
    expect(await balances(['1000', '2000', '6000'])).toEqual({ '1000': before['1000']! - 45_000, '2000': before['2000'], '6000': before['6000']! + 45_000 })

    /* A third move is refused, and nothing posts twice. */
    expect((await call('POST', `/accounting/expenses/${id}/approve`, await approver())).statusCode).toBe(409)
    expect((await call('POST', `/accounting/expenses/${id}/pay`, creator)).statusCode).toBe(409)
    expect(await journalCount()).toBe(count + 2)
    expect(await entries('expense_approval', id)).toHaveLength(1)
    expect(await entries('expense_payment', id)).toHaveLength(1)
    expect(await auditActions(id)).toEqual(['create', 'approve', 'pay'])
  })

  it('counts the new expense as pending on the board’s summary', async () => {
    const summary = async () => {
      const res = await call('GET', '/accounting/expenses/summary', await recorder())
      expect(res.statusCode, res.body).toBe(200)
      return res.json() as { total: number; pending: number }
    }
    const before = await summary()
    expect((await call('POST', '/accounting/expenses', await recorder(), EXPENSE)).statusCode).toBe(201)
    expect(await summary()).toMatchObject({ total: before.total + 1, pending: before.pending + 1 })
  })
})

describe('POST /accounting/expenses · a retry is not a second expense', () => {
  const KEY = 'expense-create-retry-0001'

  it('with an Idempotency-Key, a retry returns the first response and records one expense', async () => {
    const bearer = await recorder()
    const first = await call('POST', '/accounting/expenses', bearer, EXPENSE, { 'idempotency-key': KEY })
    expect(first.statusCode, first.body).toBe(201)
    const again = await call('POST', '/accounting/expenses', bearer, EXPENSE, { 'idempotency-key': KEY })
    expect(again.statusCode, again.body).toBe(201)
    expect(again.json()).toEqual(first.json())
    const [row] = await rows<{ n: number }>(
      sql`select count(*)::int as n from expenses where org_id = ${SEED.orgId} and code = ${(first.json() as Presented).id}`,
    )
    expect(row?.n).toBe(1)
  })

  it('the same key with a different body is a 409, not a second expense', async () => {
    const bearer = await recorder()
    const res = await call('POST', '/accounting/expenses', bearer, { ...EXPENSE, amountHalalas: 46_000 }, { 'idempotency-key': KEY })
    expect(res.statusCode, res.body).toBe(409)
  })

  it('a malformed key is refused before anything is recorded', async () => {
    const bearer = await recorder()
    const before = await expenseCount()
    /* The key is 8–128 characters (`idempotencyKey`, the contract): one too
     * short and one too long are both refused, naming the header. */
    for (const key of ['short', 'x'.repeat(129)]) {
      const res = await call('POST', '/accounting/expenses', bearer, EXPENSE, { 'idempotency-key': key })
      expect(res.statusCode, res.body).toBe(400)
      expect(fieldOf(res)).toBe('Idempotency-Key')
    }
    expect(await expenseCount()).toBe(before)
  })

  it('without a key, a double submission records two visible pending rows', async () => {
    const bearer = await recorder()
    const first = await call('POST', '/accounting/expenses', bearer, EXPENSE)
    const second = await call('POST', '/accounting/expenses', bearer, EXPENSE)
    expect(first.statusCode).toBe(201)
    expect(second.statusCode).toBe(201)
    expect((second.json() as Presented).id).not.toBe((first.json() as Presented).id)
  })
})

describe('POST /accounting/expenses · a tenant numbered before the counter existed', () => {
  it('the resync teaches the counter the codes already there, so the next is past them', async () => {
    /* A code written outside the generator — the way the seed and the import
     * write theirs — above everything the counter knows. */
    const id = ulid()
    await admin`insert into expenses (id, org_id, branch_id, code, expense_date, category, amount_halalas, status)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, 'EXP-0100', '2026-11-30', 'Fuel', 30_000, 'pending')`

    /* What 0192 runs, with the scope it runs under. */
    await admin.begin(async (tx) => {
      await tx`select set_config('app.scope', 'platform', true)`
      await tx`select document_sequences_resync()`
    })

    const [counter] = await rows<{ last_value: number }>(
      sql`select last_value from document_sequences where org_id = ${SEED.orgId} and doc_type = 'EXP' and period = 0`,
    )
    expect(Number(counter?.last_value)).toBe(100)

    const res = await call('POST', '/accounting/expenses', await recorder(), EXPENSE)
    expect(res.statusCode, res.body).toBe(201)
    expect((res.json() as Presented).id).toBe('EXP-0101')
  })
})

describe('POST /accounting/expenses · tenant isolation', () => {
  it('a neighbouring organization cannot approve the expense, and is told it does not exist', async () => {
    const created = await call('POST', '/accounting/expenses', await recorder(), EXPENSE)
    expect(created.statusCode, created.body).toBe(201)
    const stored = await expenseByCode((created.json() as Presented).id)

    const neighbour = await h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const res = await call('POST', `/accounting/expenses/${stored!.id}/approve`, neighbour)
    expect(res.statusCode, res.body).toBe(404)
    expect(await entries('expense_approval', stored!.id)).toHaveLength(0)
  })
})
