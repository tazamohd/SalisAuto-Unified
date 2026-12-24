/** FI6 — a bank account takes an opening balance:
 *  `PUT /accounting/bank-accounts/opening-balance`, and the balance it gives
 *  `GET /accounting/bank-accounts/summary`.
 *
 *  Before this the summary could say how each account moved and never what it
 *  held: there was nowhere to keep a balance, so Bank Account Management
 *  stopped at net movement for every account.
 *
 *  What this pins, in the order a reader would ask it:
 *   - the contract: every refusal with the field named, and nothing recorded;
 *   - who may: `accounting:e` — the accountant, not the owner, the manager or
 *     the front desk, and not a request with no token;
 *   - the balance, to the halala, read back out of PostgreSQL: the opening
 *     balance plus the lines dated after the as-of day, and only those;
 *   - an overdrawn account, opened overdrawn and driven overdrawn;
 *   - an account with no opening balance reports none; a new account with an
 *     opening balance and no lines is listed;
 *   - recording again replaces, keeps one row, and leaves both figures in the
 *     audit trail;
 *   - it posts nothing to the ledger;
 *   - a neighbouring organization records its own and never sees this one;
 *   - the table is tenant-isolated by policy, forced on every role;
 *   - a reader confined to a branch gets the opening balance and no balance,
 *     and the reason, never a sum over the lines they happen to see;
 *   - two changes at once are recorded one after the other, so each audit
 *     entry names the figure it really replaced. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { withTenant, type Principal } from '../src/db/tenant'
import { setOpeningBalance } from '../src/modules/bank/bank.service'
import { clearAccessCachesForTests } from '../src/security/user-access'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
let app: FastifyInstance
let admin: postgres.Sql

beforeAll(async () => {
  h = await startHarness()
  app = h.app
  admin = postgres(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL, { max: 1 })
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await h?.close()
})

const HOME = { orgId: SEED.orgId, branchId: SEED.mainBranchId }
const NEIGHBOUR = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

/* One person per role; `created_by` is 26 characters wide, so every subject
 * is cut to 26. */
const subjectOf = (role: string) => `01JBANKOPEN${role.padEnd(15, 'X').slice(0, 15)}`

function token(role: RoleId, org: { orgId: string; branchId: string } = HOME): Promise<string> {
  return h.token(role, { sub: subjectOf(role), ...org })
}

type Org = { orgId: string; branchId: string }

type Reply = { statusCode: number; body: string; json: () => unknown }

/** `PUT /accounting/bank-accounts/opening-balance` as `role` in `org`;
 *  `anonymous` sends no token. */
async function record(body: unknown, as: RoleId | 'anonymous' = 'accountant', org: Org = HOME): Promise<Reply> {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (as !== 'anonymous') headers.authorization = `Bearer ${await token(as, org)}`
  return app.inject({
    method: 'PUT',
    url: '/api/v1/accounting/bank-accounts/opening-balance',
    headers,
    payload: body as Record<string, unknown>,
  }) as Promise<Reply>
}

async function summary(org: Org = HOME): Promise<Reply> {
  return app.inject({
    method: 'GET',
    url: '/api/v1/accounting/bank-accounts/summary',
    headers: { authorization: `Bearer ${await token('accountant', org)}` },
  }) as Promise<Reply>
}

/** One statement line, written the way the import writes it. */
async function line(
  account: string | null,
  statementDate: string,
  amountHalalas: number,
  direction: 'credit' | 'debit',
  matched = false,
  orgId: string = SEED.orgId,
): Promise<string> {
  const id = ulid()
  await admin`insert into bank_statements
      (id, org_id, branch_id, statement_date, description, reference, bank_account, amount_halalas, direction, matched)
    values
      (${id}, ${orgId}, null, ${statementDate}, 'FI6 fixture', 'FI6', ${account}, ${amountHalalas}, ${direction}, ${matched})`
  return id
}

/** Platform-plane reads, so an assertion sees what was written rather than
 *  what a principal may see (FORCE RLS hides it from a plain `execute`). */
async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(h.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

interface AccountRow {
  id: string
  version: number
  opening_balance_halalas: string
  opening_as_of: string
  created_by: string | null
  updated_by: string | null
  branch_id: string | null
}

async function accountsNamed(account: string, orgId: string): Promise<AccountRow[]> {
  return rows<AccountRow>(
    sql`select id, version, opening_balance_halalas::text as opening_balance_halalas,
               opening_as_of::text as opening_as_of, created_by, updated_by, branch_id
        from bank_accounts where org_id = ${orgId} and account = ${account} order by created_at`,
  )
}

interface AuditRow {
  action: string
  before: unknown
  after: unknown
  reason: string | null
  actor_role: string
}

async function auditOf(entityId: string): Promise<AuditRow[]> {
  const found = await rows<AuditRow & Record<string, unknown>>(
    sql`select action, before, after, reason, actor_role from audit_log
         where org_id = ${SEED.orgId} and entity = 'bank_account' and entity_id = ${entityId} order by ts`,
  )
  return found.map(({ action, before, after, reason, actor_role }) => ({
    action,
    before,
    after,
    reason,
    actor_role: String(actor_role),
  }))
}

/** The two figures that must not move when a balance is recorded. */
async function ledgerState(): Promise<{ entries: number; cashHalalas: number }> {
  const [row] = await rows<{ entries: number; cash: string }>(sql`
    select (select count(*)::int from journal_entries where org_id = ${SEED.orgId} and deleted_at is null) as entries,
           (select balance_halalas::text from chart_of_accounts
             where org_id = ${SEED.orgId} and code = '1000' and deleted_at is null)                        as cash
  `)
  return { entries: row!.entries, cashHalalas: Number(row!.cash) }
}

interface SummaryAccount {
  account: string | null
  lineCount: number
  matchedCount: number
  unmatchedCount: number
  creditHalalas: number
  debitHalalas: number
  netMovementHalalas: number
  matchedNetMovementHalalas: number
  unmatchedNetMovementHalalas: number
  firstStatementDate: string | null
  lastStatementDate: string | null
  openingBalanceHalalas: number | null
  openingAsOf: string | null
  movementSinceOpeningHalalas: number | null
  balanceHalalas: number | null
}

async function allAccounts(org: Org = HOME): Promise<SummaryAccount[]> {
  const res = await summary(org)
  expect(res.statusCode, res.body).toBe(200)
  return (res.json() as { accounts: SummaryAccount[] }).accounts
}

async function accountOf(label: string, org: Org = HOME): Promise<SummaryAccount> {
  const found = (await allAccounts(org)).find((a) => a.account === label)
  expect(found, `account "${label}" is on the summary`).toBeDefined()
  return found as SummaryAccount
}

const fieldOf = (res: Reply): string | undefined => (res.json() as { error?: { field?: string } }).error?.field

const opening = (account: string, openingBalanceHalalas: number, asOf: string) => ({ account, openingBalanceHalalas, asOf })

describe('PUT /accounting/bank-accounts/opening-balance · the contract', () => {
  it('refuses, naming the field, and records nothing', async () => {
    const LABEL = 'FI6 Refused'
    const refusals: [string, Record<string, unknown>, string][] = [
      ['no account', { openingBalanceHalalas: 100_000, asOf: '2026-11-01' }, 'account'],
      ['a blank account', opening('   ', 100_000, '2026-11-01'), 'account'],
      ['a label over 120 characters', opening('x'.repeat(121), 100_000, '2026-11-01'), 'account'],
      ['no balance', { account: LABEL, asOf: '2026-11-01' }, 'openingBalanceHalalas'],
      ['a fractional halala', opening(LABEL, 4500.5, '2026-11-01'), 'openingBalanceHalalas'],
      ['a balance sent as text', { account: LABEL, openingBalanceHalalas: '45000', asOf: '2026-11-01' }, 'openingBalanceHalalas'],
      ['a balance too large to be exact', opening(LABEL, 2 ** 53, '2026-11-01'), 'openingBalanceHalalas'],
      ['no day', { account: LABEL, openingBalanceHalalas: 100_000 }, 'asOf'],
      ['a day that does not exist', opening(LABEL, 100_000, '2026-02-30'), 'asOf'],
      ['a date-time', opening(LABEL, 100_000, '2026-11-01T00:00:00Z'), 'asOf'],
      ['a balance the caller computed', { ...opening(LABEL, 100_000, '2026-11-01'), balanceHalalas: 100_000 }, 'balanceHalalas'],
      ['the label under its import name', { ...opening(LABEL, 100_000, '2026-11-01'), bankAccount: LABEL }, 'bankAccount'],
    ]
    for (const [what, body, field] of refusals) {
      const res = await record(body)
      expect(res.statusCode, `${what}: ${res.body}`).toBe(400)
      expect(fieldOf(res), what).toBe(field)
    }
    expect(await accountsNamed(LABEL, SEED.orgId)).toEqual([])

    /* The same label under its own name is accepted, so the refusals above
     * are the fields' and not the label's. */
    const ok = await record(opening(LABEL, 100_000, '2026-11-01'))
    expect(ok.statusCode, ok.body).toBe(200)
  })

  it('trims the label, as the import does before it stores one', async () => {
    const res = await record(opening('  FI6 Trimmed  ', 100_000, '2026-11-01'))
    expect(res.statusCode, res.body).toBe(200)
    expect(await accountOf('FI6 Trimmed')).toMatchObject({ openingBalanceHalalas: 100_000 })
  })
})

describe('PUT /accounting/bank-accounts/opening-balance · who may', () => {
  it('is accounting:e: the accountant records; the owner, the manager and the front desk do not; no token is no one', async () => {
    const LABEL = 'FI6 Who may'
    for (const role of ['owner', 'manager', 'frontdesk'] as RoleId[]) {
      const res = await record(opening(LABEL, 100_000, '2026-11-01'), role)
      expect(res.statusCode, `${role}: ${res.body}`).toBe(403)
    }
    const anonymous = await record(opening(LABEL, 100_000, '2026-11-01'), 'anonymous')
    expect(anonymous.statusCode, anonymous.body).toBe(401)
    expect(await accountsNamed(LABEL, SEED.orgId)).toEqual([])

    const res = await record(opening(LABEL, 100_000, '2026-11-01'))
    expect(res.statusCode, res.body).toBe(200)

    /* The owner, who may not record one, may read the one recorded. */
    const read = await app.inject({
      method: 'GET',
      url: '/api/v1/accounting/bank-accounts/summary',
      headers: { authorization: `Bearer ${await token('owner')}` },
    })
    expect(read.statusCode).toBe(200)
    const row = ((read.json() as { accounts: SummaryAccount[] }).accounts).find((a) => a.account === LABEL)
    expect(row).toMatchObject({ openingBalanceHalalas: 100_000, openingAsOf: '2026-11-01', balanceHalalas: 100_000 })
  })
})

describe('the balance, to the halala', () => {
  const MAIN = 'FI6 Main'

  it('is the opening balance plus the lines dated after the as-of day, that day itself excluded', async () => {
    /* Three lines: 1,000,000 in, 250,000 out, 50,000 in. */
    await line(MAIN, '2026-11-01', 1_000_000, 'credit')
    await line(MAIN, '2026-11-03', 250_000, 'debit', true)
    await line(MAIN, '2026-11-05', 50_000, 'credit')

    /* Before any balance: the account reports none, and its movement is intact. */
    expect(await accountOf(MAIN)).toMatchObject({
      lineCount: 3,
      matchedCount: 1,
      unmatchedCount: 2,
      creditHalalas: 1_050_000,
      debitHalalas: 250_000,
      netMovementHalalas: 800_000,
      matchedNetMovementHalalas: -250_000,
      unmatchedNetMovementHalalas: 1_050_000,
      firstStatementDate: '2026-11-01',
      lastStatementDate: '2026-11-05',
      openingBalanceHalalas: null,
      openingAsOf: null,
      movementSinceOpeningHalalas: null,
      balanceHalalas: null,
    })

    /* Opening SAR 20,000.00 at the close of 31 October — so every line counts,
     * because the first line is dated the day after:
     * 2,000,000 + 1,000,000 − 250,000 + 50,000 = 2,800,000. */
    const res = await record(opening(MAIN, 2_000_000, '2026-10-31'))
    expect(res.statusCode, res.body).toBe(200)
    const after = await accountOf(MAIN)
    expect(after).toMatchObject({
      openingBalanceHalalas: 2_000_000,
      openingAsOf: '2026-10-31',
      movementSinceOpeningHalalas: 800_000,
      balanceHalalas: 2_800_000,
      /* The movement side is unchanged by a balance. */
      lineCount: 3,
      creditHalalas: 1_050_000,
      debitHalalas: 250_000,
      netMovementHalalas: 800_000,
    })

    /* The reply is the account's summary row, field for field. */
    expect(res.json()).toEqual(after)

    /* A later as-of day leaves the earlier lines out. At the close of
     * 3 November the balance already holds the 3 November debit, so only the
     * 5 November credit is movement: 2,000,000 + 50,000 = 2,050,000. */
    const later = await record(opening(MAIN, 2_000_000, '2026-11-03'))
    expect(later.statusCode, later.body).toBe(200)
    expect(await accountOf(MAIN)).toMatchObject({ openingAsOf: '2026-11-03', movementSinceOpeningHalalas: 50_000, balanceHalalas: 2_050_000 })

    /* An as-of day after the last line: the balance is the opening balance. */
    const future = await record(opening(MAIN, 2_000_000, '2026-12-01'))
    expect(future.statusCode, future.body).toBe(200)
    expect(await accountOf(MAIN)).toMatchObject({ openingAsOf: '2026-12-01', movementSinceOpeningHalalas: 0, balanceHalalas: 2_000_000 })
  })

  it('counts a line dated on the as-of day once, not twice', async () => {
    /* The opening balance holds at the CLOSE of its day, so that day's own
     * lines are already inside it. A line dated on the as-of day must not be
     * added to the balance a second time. */
    const LABEL = 'FI6 Same Day'
    await line(LABEL, '2026-11-04', 300_000, 'credit')
    await line(LABEL, '2026-11-05', 100_000, 'debit')

    /* At the close of 4 November the balance is 300,000: the credit is inside
     * it, so the movement since is the 5 November debit alone. */
    const res = await record(opening(LABEL, 300_000, '2026-11-04'))
    expect(res.statusCode, res.body).toBe(200)
    expect(await accountOf(LABEL)).toMatchObject({
      openingBalanceHalalas: 300_000,
      openingAsOf: '2026-11-04',
      /* The 4 November line is NOT counted again. */
      movementSinceOpeningHalalas: -100_000,
      balanceHalalas: 200_000,
    })

    /* The day before, both lines count: 300,000 + 300,000 − 100,000. */
    const before = await record(opening(LABEL, 300_000, '2026-11-03'))
    expect(before.statusCode, before.body).toBe(200)
    expect(await accountOf(LABEL)).toMatchObject({
      openingAsOf: '2026-11-03',
      movementSinceOpeningHalalas: 200_000,
      balanceHalalas: 500_000,
    })
  })

  it('is negative for an overdrawn account, whether it opened overdrawn or was driven there', async () => {
    await line('FI6 Driven', '2026-11-02', 300_000, 'debit')
    expect((await record(opening('FI6 Driven', 100_000, '2026-11-01'))).statusCode).toBe(200)
    expect(await accountOf('FI6 Driven')).toMatchObject({ openingBalanceHalalas: 100_000, movementSinceOpeningHalalas: -300_000, balanceHalalas: -200_000 })

    await line('FI6 Opened', '2026-11-02', 200_000, 'debit')
    expect((await record(opening('FI6 Opened', -500_000, '2026-11-01'))).statusCode).toBe(200)
    expect(await accountOf('FI6 Opened')).toMatchObject({ openingBalanceHalalas: -500_000, movementSinceOpeningHalalas: -200_000, balanceHalalas: -700_000 })
  })

  it('lists a new account given its balance before its first statement, with nothing but the balance', async () => {
    const res = await record(opening('FI6 New', 75_000, '2026-11-20'))
    expect(res.statusCode, res.body).toBe(200)
    expect(await accountOf('FI6 New')).toEqual({
      account: 'FI6 New',
      lineCount: 0,
      matchedCount: 0,
      unmatchedCount: 0,
      creditHalalas: 0,
      debitHalalas: 0,
      netMovementHalalas: 0,
      matchedNetMovementHalalas: 0,
      unmatchedNetMovementHalalas: 0,
      firstStatementDate: null,
      lastStatementDate: null,
      openingBalanceHalalas: 75_000,
      openingAsOf: '2026-11-20',
      movementSinceOpeningHalalas: 0,
      balanceHalalas: 75_000,
    })
  })

  it('joins on the label exactly: two labels that differ in case are two accounts', async () => {
    expect((await record(opening('FI6 Case', 10_000, '2026-11-01'))).statusCode).toBe(200)
    await line('FI6 case', '2026-11-02', 5_000, 'credit')
    expect(await accountOf('FI6 Case')).toMatchObject({ lineCount: 0, balanceHalalas: 10_000 })
    expect(await accountOf('FI6 case')).toMatchObject({ lineCount: 1, openingBalanceHalalas: null, balanceHalalas: null })
  })

  it('leaves the lines imported without an account label as they were, and with no balance', async () => {
    await line(null, '2026-11-04', 70_000, 'debit')
    const unlabelled = (await allAccounts()).find((a) => a.account === null)
    expect(unlabelled).toBeDefined()
    expect(unlabelled).toMatchObject({
      debitHalalas: expect.any(Number),
      openingBalanceHalalas: null,
      openingAsOf: null,
      movementSinceOpeningHalalas: null,
      balanceHalalas: null,
    })
    expect(unlabelled!.debitHalalas).toBeGreaterThanOrEqual(70_000)
  })

  it('holds for an account with more movement than a 32-bit integer of halalas', async () => {
    /* SAR 21,500,000.00 of credits: past the 2,147,483,647 an `int4` sum
     * fails on, which used to take the whole summary down with it. */
    await line('FI6 Large', '2026-11-06', 2_150_000_000, 'credit')
    expect((await record(opening('FI6 Large', 1_000_000_000, '2026-11-01'))).statusCode).toBe(200)
    expect(await accountOf('FI6 Large')).toMatchObject({
      creditHalalas: 2_150_000_000,
      openingBalanceHalalas: 1_000_000_000,
      movementSinceOpeningHalalas: 2_150_000_000,
      balanceHalalas: 3_150_000_000,
    })
  })
})

describe('recording again', () => {
  it('replaces the balance, keeps one row, and leaves both figures in the audit trail', async () => {
    const LABEL = 'FI6 Replaced'

    const first = await record(opening(LABEL, 1_234_567, '2026-11-01'))
    expect(first.statusCode, first.body).toBe(200)
    const [row] = await accountsNamed(LABEL, SEED.orgId)
    expect(row).toMatchObject({ opening_balance_halalas: '1234567', opening_as_of: '2026-11-01', version: 1, branch_id: null })
    expect(row!.created_by).toBe(subjectOf('accountant'))
    expect(row!.created_by).toHaveLength(26)
    expect(row!.updated_by).toBe(row!.created_by)

    /* The same balance again: still one row, the same figure. */
    const replay = await record(opening(LABEL, 1_234_567, '2026-11-01'))
    expect(replay.statusCode, replay.body).toBe(200)
    expect(await accountsNamed(LABEL, SEED.orgId)).toHaveLength(1)

    /* A different balance: the later one stands, on the same row. */
    const second = await record(opening(LABEL, 2_000_000, '2026-11-15'))
    expect(second.statusCode, second.body).toBe(200)
    const [after] = await accountsNamed(LABEL, SEED.orgId)
    expect(after!.id).toBe(row!.id)
    expect(after).toMatchObject({
      opening_balance_halalas: '2000000',
      opening_as_of: '2026-11-15',
      created_by: row!.created_by,
      updated_by: subjectOf('accountant'),
    })
    /* The database bumped the version on each write: once for the replay,
     * once for the replacement. */
    expect(after!.version).toBe(3)
    expect(await accountOf(LABEL)).toMatchObject({ openingBalanceHalalas: 2_000_000, openingAsOf: '2026-11-15', balanceHalalas: 2_000_000 })

    const audit = await auditOf(row!.id)
    expect(audit.map((entry) => entry.action)).toEqual(['create', 'update', 'update'])
    expect(audit[0]).toEqual({
      action: 'create',
      before: null,
      after: { account: LABEL, openingBalanceHalalas: 1_234_567, openingAsOf: '2026-11-01' },
      reason: `bank account ${LABEL} opening balance recorded`,
      actor_role: 'accountant',
    })
    /* The figure that was replaced is the point of the entry. */
    expect(audit[2]).toEqual({
      action: 'update',
      before: { openingBalanceHalalas: 1_234_567, openingAsOf: '2026-11-01' },
      after: { account: LABEL, openingBalanceHalalas: 2_000_000, openingAsOf: '2026-11-15' },
      reason: `bank account ${LABEL} opening balance replaced`,
      actor_role: 'accountant',
    })
  })

  it('posts nothing to the ledger', async () => {
    await line('FI6 Unposted', '2026-11-02', 400_000, 'credit')
    const before = await ledgerState()
    const res = await record(opening('FI6 Unposted', 9_000_000, '2026-11-01'))
    expect(res.statusCode, res.body).toBe(200)
    expect(await accountOf('FI6 Unposted')).toMatchObject({ balanceHalalas: 9_400_000 })
    expect(await ledgerState()).toEqual(before)
  })
})

describe('tenant isolation', () => {
  it('a neighbouring organization records its own balance for the same label, added to its own lines, and never sees this one', async () => {
    const LABEL = 'FI6 Shared Label'
    await line(LABEL, '2026-11-02', 100_000, 'credit', false, SEED.orgId)
    await line(LABEL, '2026-11-02', 700_000, 'credit', false, SEED.otherOrgId)

    const mine = await record(opening(LABEL, 1_000_000, '2026-11-01'))
    expect(mine.statusCode, mine.body).toBe(200)
    const theirs = await record(opening(LABEL, 5_000_000, '2026-11-01'), 'accountant', NEIGHBOUR)
    expect(theirs.statusCode, theirs.body).toBe(200)

    expect(await accountsNamed(LABEL, SEED.orgId)).toMatchObject([{ opening_balance_halalas: '1000000' }])
    expect(await accountsNamed(LABEL, SEED.otherOrgId)).toMatchObject([{ opening_balance_halalas: '5000000' }])

    /* Each organization's balance is added to its own lines only. */
    expect(await accountOf(LABEL)).toMatchObject({ lineCount: 1, balanceHalalas: 1_100_000 })
    expect(await accountOf(LABEL, NEIGHBOUR)).toMatchObject({ lineCount: 1, balanceHalalas: 5_700_000 })

    /* Two rows, two audit trails, one figure each. */
    const [mineRow] = await accountsNamed(LABEL, SEED.orgId)
    const [theirRow] = await accountsNamed(LABEL, SEED.otherOrgId)
    expect(mineRow!.id).not.toBe(theirRow!.id)
    expect((await auditOf(mineRow!.id)).map((entry) => entry.after)).toEqual([
      { account: LABEL, openingBalanceHalalas: 1_000_000, openingAsOf: '2026-11-01' },
    ])
  })

  it('keeps the table to its organization by policy, forced on every role', async () => {
    const policies = await admin`
      select policyname from pg_policies
      where schemaname = 'public' and tablename = 'bank_accounts'
      order by policyname`
    expect(policies.map((p) => p.policyname)).toEqual(['p_tenant', 'r_branch', 'r_external', 'r_self'])

    const table = await admin`select relrowsecurity, relforcerowsecurity from pg_class where relname = 'bank_accounts'`
    expect(table[0]).toMatchObject({ relrowsecurity: true, relforcerowsecurity: true })

    /* Through the API, a tenant's summary carries its own accounts only. */
    const theirs = (await allAccounts(NEIGHBOUR)).find((a) => a.account === 'FI6 Main')
    expect(theirs).toBeUndefined()
  })
})

describe('a reader who sees one branch', () => {
  const LABEL = 'FI6 Two Branches'
  const BRANCH_ONLY = 'FI6 One Branch'
  const UNOPENED = 'FI6 Branch Unopened'

  async function branchLine(account: string, branchId: string, amountHalalas: number): Promise<void> {
    await admin`insert into bank_statements
        (id, org_id, branch_id, statement_date, description, reference, bank_account, amount_halalas, direction)
      values
        (${ulid()}, ${SEED.orgId}, ${branchId}, '2026-11-02', 'FI6 fixture', 'FI6', ${account}, ${amountHalalas}, 'credit')`
  }

  async function accountAs(role: RoleId, label: string): Promise<SummaryAccount & { balanceWithheld?: string }> {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/accounting/bank-accounts/summary',
      headers: { authorization: `Bearer ${await token(role)}` },
    })
    expect(res.statusCode, res.body).toBe(200)
    const found = (res.json() as { accounts: SummaryAccount[] }).accounts.find((a) => a.account === label)
    expect(found, `"${label}" is on the ${role}'s summary`).toBeDefined()
    return found as SummaryAccount
  }

  beforeAll(async () => {
    const elsewhere = ulid()
    await admin`insert into branches (id, org_id, name) values (${elsewhere}, ${SEED.orgId}, 'FI6 second branch')`
    await branchLine(LABEL, SEED.mainBranchId, 100_000)
    await branchLine(LABEL, elsewhere, 700_000)
    await branchLine(BRANCH_ONLY, SEED.mainBranchId, 100_000)
    await branchLine(UNOPENED, SEED.mainBranchId, 100_000)
    for (const label of [LABEL, BRANCH_ONLY]) {
      expect((await record(opening(label, 1_000_000, '2026-11-01'))).statusCode).toBe(200)
    }
  })

  it('gets the opening balance and no balance, while the accountant and the owner get the whole sum', async () => {
    const manager = await accountAs('manager', LABEL)
    /* 1,100,000 is the wrong figure this used to report: the organization's
     * opening balance plus one branch's lines. */
    expect(manager).toMatchObject({
      openingBalanceHalalas: 1_000_000,
      openingAsOf: '2026-11-01',
      movementSinceOpeningHalalas: null,
      balanceHalalas: null,
      balanceWithheld: 'branch_scope',
      /* Their own branch's movement is theirs to read. */
      lineCount: 1,
      netMovementHalalas: 100_000,
    })
    for (const role of ['accountant', 'owner'] as RoleId[]) {
      const whole = await accountAs(role, LABEL)
      expect(whole).toMatchObject({ lineCount: 2, movementSinceOpeningHalalas: 800_000, balanceHalalas: 1_800_000 })
      expect(whole).not.toHaveProperty('balanceWithheld')
    }
  })

  it('is told the same thing when no line is hidden, so the answer does not say whether one is', async () => {
    const { account: _a, ...hidden } = await accountAs('manager', LABEL)
    const { account: _b, ...none } = await accountAs('manager', BRANCH_ONLY)
    expect(none).toEqual(hidden)
  })

  it('still reads "no opening balance" where none is recorded: that is not a withheld one', async () => {
    const row = await accountAs('manager', UNOPENED)
    expect(row).toMatchObject({ openingBalanceHalalas: null, openingAsOf: null, movementSinceOpeningHalalas: null, balanceHalalas: null })
    expect(row).not.toHaveProperty('balanceWithheld')
  })

  it('records an opening balance when it may, and is answered without a balance', async () => {
    /* An accountant the organization confines to their branch: `accounting:e`
     * with a branch's sight. */
    const policy = ulid()
    await admin`insert into org_access_policy (id, org_id, branch_confinement, updated_by)
      values (${policy}, ${SEED.orgId}, 'staff', ${subjectOf('owner')})`
    clearAccessCachesForTests()
    try {
      const res = await record(opening(LABEL, 1_000_050, '2026-11-01'))
      expect(res.statusCode, res.body).toBe(200)
      expect(res.json()).toMatchObject({
        account: LABEL,
        openingBalanceHalalas: 1_000_050,
        openingAsOf: '2026-11-01',
        movementSinceOpeningHalalas: null,
        balanceHalalas: null,
        balanceWithheld: 'branch_scope',
      })
      const fresh = await record(opening('FI6 Confined New', 5_000, '2026-11-01'))
      expect(fresh.statusCode, fresh.body).toBe(200)
      expect(fresh.json()).toMatchObject({ openingBalanceHalalas: 5_000, balanceHalalas: null, balanceWithheld: 'branch_scope' })
    } finally {
      await admin`delete from org_access_policy where id = ${policy}`
      clearAccessCachesForTests()
    }
    /* The write is the organization's: the owner reads the whole balance. */
    expect(await accountAs('owner', LABEL)).toMatchObject({ balanceHalalas: 1_800_050 })
  })
})

describe('two changes at once', () => {
  const principalOf = (who: string): Principal => ({
    userId: subjectOf(who),
    orgId: SEED.orgId,
    branchId: SEED.mainBranchId,
    role: 'accountant',
    scope: 'all',
  })

  /** Runs two `setOpeningBalance` transactions that overlap: the first has
   *  written and not committed when the second starts, and commits only once
   *  PostgreSQL reports the second waiting on it. */
  async function overlap(label: string, first: number, second: number): Promise<void> {
    let written!: () => void
    let release!: () => void
    const hasWritten = new Promise<void>((resolve) => (written = resolve))
    const mayCommit = new Promise<void>((resolve) => (release = resolve))

    const one = withTenant(h.handle.db, principalOf('first'), async (tx) => {
      await setOpeningBalance(tx, principalOf('first'), opening(label, first, '2026-11-02'))
      written()
      await mayCommit
    })
    await Promise.race([hasWritten, one])
    const two = withTenant(h.handle.db, principalOf('second'), (tx) =>
      setOpeningBalance(tx, principalOf('second'), opening(label, second, '2026-11-03')),
    )
    try {
      await expect
        .poll(
          async () => {
            const [row] = await admin<{ n: number }[]>`
              select count(*)::int as n from pg_stat_activity
               where datname = current_database() and wait_event_type = 'Lock'`
            return row!.n
          },
          { timeout: 10_000, interval: 20 },
        )
        .toBe(1)
    } finally {
      release()
      await Promise.allSettled([one, two])
    }
    await one
    await two
  }

  const entryFor = (audit: AuditRow[], openingBalanceHalalas: number): AuditRow => {
    const found = audit.filter((e) => (e.after as { openingBalanceHalalas: number }).openingBalanceHalalas === openingBalanceHalalas)
    expect(found).toHaveLength(1)
    return found[0]!
  }

  it('replacing: the second names the figure the first left, not the one before it', async () => {
    const LABEL = 'FI6 Overlap Replace'
    expect((await record(opening(LABEL, 100_000, '2026-11-01'))).statusCode).toBe(200)
    await overlap(LABEL, 200_000, 300_000)

    const [row, ...rest] = await accountsNamed(LABEL, SEED.orgId)
    expect(rest).toEqual([])
    expect(row).toMatchObject({ opening_balance_halalas: '300000', opening_as_of: '2026-11-03', version: 3 })
    const audit = await auditOf(row!.id)
    expect(audit).toHaveLength(3)
    expect(entryFor(audit, 200_000)).toMatchObject({ action: 'update', before: { openingBalanceHalalas: 100_000, openingAsOf: '2026-11-01' } })
    expect(entryFor(audit, 300_000)).toMatchObject({ action: 'update', before: { openingBalanceHalalas: 200_000, openingAsOf: '2026-11-02' } })
  })

  it('first recording: one creates, the other replaces what it created and says so', async () => {
    const LABEL = 'FI6 Overlap First'
    await overlap(LABEL, 200_000, 300_000)

    const [row, ...rest] = await accountsNamed(LABEL, SEED.orgId)
    expect(rest).toEqual([])
    expect(row).toMatchObject({ opening_balance_halalas: '300000', version: 2 })
    const audit = await auditOf(row!.id)
    expect(audit).toHaveLength(2)
    expect(entryFor(audit, 200_000)).toMatchObject({ action: 'create', before: null })
    expect(entryFor(audit, 300_000)).toMatchObject({ action: 'update', before: { openingBalanceHalalas: 200_000, openingAsOf: '2026-11-02' } })
  })
})
