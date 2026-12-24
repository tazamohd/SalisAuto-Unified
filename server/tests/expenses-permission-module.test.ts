/** The `expenses` permission module (FI11, task 1.8.2).
 *
 *  Expenses have a permission module of their own, split from `accounting`
 *  the way `insurance` was (F-034). The owner's decision of 17 December is
 *  that the owner records expenses and **nothing more**: the owner's cell on
 *  `expenses` is `accounting`'s cell plus `c`, and the owner's cell on
 *  `accounting` is untouched, so the owner still holds no `c` there.
 *
 *  This file proves that one decision from both ends:
 *
 *   - the owner CAN record an expense, approve one and see the board;
 *   - the owner still CANNOT post a journal entry, open a supplier bill or
 *     register a payment — the three ledger writes `accounting:c` gates;
 *   - approving and paying an expense keep exactly the rights they had
 *     before the split: the owner approves, only the accountant pays.
 *
 *  It is a separate file from `expenses-create.test.ts` on purpose: that file
 *  is the ten tests the earlier pass wrote, and this one must not change a
 *  line of them. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { sql } from 'drizzle-orm'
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
 * between role names: whoever records an expense is never whoever approves
 * it. `created_by` is 26 characters wide, so every subject is cut to 26. */
const subjectOf = (who: string) => `01JEXPMODULE${who}`.padEnd(26, 'X').slice(0, 26)

async function token(role: RoleId, who: string): Promise<string> {
  return h.token(role, { sub: subjectOf(who) })
}

const owner = () => token('owner', 'owner')
const accountant = () => token('accountant', 'accountant')

const EXPENSE = {
  expenseDate: '2026-12-01',
  category: 'Office Supplies',
  vendor: 'Jarir Bookstore',
  amountHalalas: 45_000,
} as const

function call(method: 'GET' | 'POST', url: string, bearer: string, payload: unknown = {}) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: payload as Record<string, unknown>,
  })
}

/** Platform-plane reads, so an assertion sees what was written rather than
 *  what a principal may see (FORCE RLS hides it from a plain `execute`). */
async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(h.handle.db, async (tx) => {
    return (await tx.execute(statement)) as unknown as T[]
  })
}

async function expenseCount(): Promise<number> {
  const [row] = await rows<{ n: number }>(sql`select count(*)::int as n from expenses where org_id = ${SEED.orgId}`)
  return Number(row?.n ?? 0)
}

async function journalCount(): Promise<number> {
  const [row] = await rows<{ n: number }>(sql`select count(*)::int as n from journal_entries where org_id = ${SEED.orgId}`)
  return Number(row?.n ?? 0)
}

interface Presented {
  _id: string
  id: string
  status: string
  amount: string
}

describe('the expenses module · the owner records an expense', () => {
  it('accepts the owner\'s record, and records it', async () => {
    const before = await expenseCount()
    const res = await call('POST', '/accounting/expenses', await owner(), EXPENSE)
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json()).toMatchObject({ status: 'pending' })
    expect(await expenseCount()).toBe(before + 1)
  })

  it('still refuses the roles that never held the right, before touching anything', async () => {
    const before = await expenseCount()
    for (const role of ['manager', 'technician', 'advisor', 'frontdesk'] as RoleId[]) {
      const res = await call('POST', '/accounting/expenses', await token(role, role), EXPENSE)
      expect(res.statusCode, `${role}: ${res.body}`).toBe(403)
    }
    expect(await expenseCount()).toBe(before)
  })

  it('lets the owner read the board', async () => {
    const res = await call('GET', '/accounting/expenses/summary', await owner())
    expect(res.statusCode, res.body).toBe(200)
  })
})

describe('the expenses module · the owner still holds no ledger authority', () => {
  it('cannot post a journal entry', async () => {
    const before = await journalCount()
    const res = await call('POST', '/accounting/journal-entries', await owner(), {
      entryDate: '2026-12-01',
      narration: 'FI11 owner must not post this',
      lines: [],
    })
    expect(res.statusCode, res.body).toBe(403)
    expect(await journalCount()).toBe(before)
  })

  it('cannot create a supplier bill', async () => {
    const res = await call('POST', '/accounting/supplier-bills', await owner(), {
      billDate: '2026-12-01',
      vendor: 'Jarir Bookstore',
      lines: [],
    })
    expect(res.statusCode, res.body).toBe(403)
  })

  it('cannot register a payment', async () => {
    const res = await call('POST', '/accounting/payments', await owner(), {
      paymentDate: '2026-12-01',
      amountHalalas: 45_000,
      method: 'cash',
    })
    expect(res.statusCode, res.body).toBe(403)
  })

  it('the accountant, who does hold accounting:c, still may', async () => {
    /* The control for the three refusals above: the refusal is the owner's
     * grant and not the route refusing everybody. */
    const res = await call('POST', '/accounting/payments', await accountant(), {
      paymentDate: '2026-12-01',
      amountHalalas: 45_000,
      method: 'cash',
    })
    expect(res.statusCode, res.body).not.toBe(403)
  })
})

describe('the expenses module · approving and paying keep their rights', () => {
  it('the owner approves an expense someone else recorded; the accountant pays it', async () => {
    const created = await call('POST', '/accounting/expenses', await accountant(), EXPENSE)
    expect(created.statusCode, created.body).toBe(201)
    const expense = created.json() as Presented

    /* The owner approves: it held accounting:a before the split and holds
     * expenses:a now. */
    const approved = await call('POST', `/accounting/expenses/${expense._id}/approve`, await owner())
    expect(approved.statusCode, approved.body).toBe(200)
    expect(approved.json()).toMatchObject({ status: 'approved' })

    /* Only the accountant pays: the owner's grant on expenses is vax — it
     * authorises, it does not operate — exactly as it was on accounting. */
    const paidByOwner = await call('POST', `/accounting/expenses/${expense._id}/pay`, await owner())
    expect(paidByOwner.statusCode, paidByOwner.body).toBe(403)

    const paid = await call('POST', `/accounting/expenses/${expense._id}/pay`, await accountant())
    expect(paid.statusCode, paid.body).toBe(200)
    expect(paid.json()).toMatchObject({ status: 'paid' })
  })

  it('the owner may not record and approve the same expense', async () => {
    /* Segregation of duties is about people, not role names: the owner who
     * recorded it may not approve it, whoever holds the grant. */
    const created = await call('POST', '/accounting/expenses', await owner(), EXPENSE)
    expect(created.statusCode, created.body).toBe(201)
    const expense = created.json() as Presented

    const approved = await call('POST', `/accounting/expenses/${expense._id}/approve`, await owner())
    expect(approved.statusCode, approved.body).toBe(403)
  })
})
