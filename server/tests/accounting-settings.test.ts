/** Accounting → Configuration: default accounts and journals (finance F1-03).
 *
 *   - `GET /accounting/settings` shows every role with its account, opening
 *     the template's defaults for an organization that has none yet;
 *     `PATCH` remaps a role, refuses an account of another organization (400)
 *     and is refused to a role without `accounting:e` (403);
 *   - a technician reads neither (403);
 *   - journals and settings are isolated between organizations by RLS;
 *   - a branch-scoped user sees the organization's journals and its own
 *     branch's cash journal, and no other branch's;
 *   - the journal writer: a branch only on a cash journal, live accounts of
 *     the organization only, and no code change once the journal has
 *     numbered an entry (409, both languages).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ACCOUNT_ROLE_VALUES } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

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

const otherOrgOwner = () => harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

interface SettingsWire {
  _id: string
  incomeLabourAccountId: string | null
  roles: { role: string; accountId: string | null; accountCode: string | null }[]
}

interface JournalWire {
  _id: string
  code: string
  type: string
  branchId: string | null
}

async function journals(token: string): Promise<JournalWire[]> {
  const res = await call('GET', '/accounting/journals?pageSize=200', token)
  expect(res.statusCode, res.body).toBe(200)
  return (res.json() as { rows: JournalWire[] }).rows
}

describe('GET / PATCH /accounting/settings', () => {
  it('shows every role, the template defaults opened on first read', async () => {
    const res = await call('GET', '/accounting/settings', await harness.token('accountant'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as SettingsWire
    expect(body.roles.map((r) => r.role)).toEqual(ACCOUNT_ROLE_VALUES)
    for (const role of body.roles) expect(role.accountCode, role.role).not.toBeNull()
    expect(body.roles.find((r) => r.role === 'madaClearing')?.accountCode).toBe('1020')
  })

  it('remaps a role, and unmaps one with null', async () => {
    const accountant = await harness.token('accountant')
    const [parts] = await rows<{ id: string }>(
      sql`select id from chart_of_accounts where org_id = ${SEED.orgId} and code = '4100'`,
    )
    const remapped = await call('PATCH', '/accounting/settings', accountant, { incomeLabourAccountId: parts!.id })
    expect(remapped.statusCode, remapped.body).toBe(200)
    expect((remapped.json() as SettingsWire).roles.find((r) => r.role === 'incomeLabour')?.accountCode).toBe('4100')

    const cleared = await call('PATCH', '/accounting/settings', accountant, { suspenseAccountId: null })
    expect(cleared.statusCode, cleared.body).toBe(200)
    expect((cleared.json() as SettingsWire).roles.find((r) => r.role === 'suspense')?.accountId).toBeNull()

    const [audit] = await rows<{ n: number }>(
      sql`select count(*)::int as n from audit_log where org_id = ${SEED.orgId} and entity = 'company_accounting_settings'`,
    )
    expect(audit!.n).toBe(2)
  })

  it('refuses an account of another organization, an unknown key, and an unknown id (400)', async () => {
    const accountant = await harness.token('accountant')
    /* The other organization's books open on its own first read. */
    const theirs = await call('GET', '/accounting/settings', await otherOrgOwner())
    expect(theirs.statusCode, theirs.body).toBe(200)
    const foreign = (theirs.json() as SettingsWire).incomeLabourAccountId
    expect(foreign).toBeTruthy()

    const refused = await call('PATCH', '/accounting/settings', accountant, { incomeLabourAccountId: foreign })
    expect(refused.statusCode, refused.body).toBe(400)
    expect((await call('PATCH', '/accounting/settings', accountant, { revenueAccountId: foreign })).statusCode).toBe(400)
    expect(
      (await call('PATCH', '/accounting/settings', accountant, { incomeLabourAccountId: '01JZZZZZZZZZZZZZZZZZZZZZZZ' }))
        .statusCode,
    ).toBe(400)
  })

  it('is refused to a technician (403), and PATCH to a role without accounting:e', async () => {
    const technician = await harness.token('technician')
    expect((await call('GET', '/accounting/settings', technician)).statusCode).toBe(403)
    expect((await call('PATCH', '/accounting/settings', technician, {})).statusCode).toBe(403)
    expect((await call('PATCH', '/accounting/settings', await harness.token('manager'), {})).statusCode).toBe(403)
  })
})

describe('isolation', () => {
  it('keeps each organization to its own journals and settings', async () => {
    const ours = await journals(await harness.token('accountant'))
    const theirs = await journals(await otherOrgOwner())
    expect(ours.map((j) => j.code).sort()).toEqual(['BILL', 'BNK1', 'CSH1', 'CSH2', 'INV', 'MADA', 'MISC'])
    expect(theirs.map((j) => j.code).sort()).toEqual(['BILL', 'BNK1', 'CSH1', 'INV', 'MADA', 'MISC'])
    const ourIds = new Set(ours.map((j) => j._id))
    for (const j of theirs) expect(ourIds.has(j._id)).toBe(false)

    const a = (await call('GET', '/accounting/settings', await harness.token('accountant'))).json() as SettingsWire
    const b = (await call('GET', '/accounting/settings', await otherOrgOwner())).json() as SettingsWire
    expect(a._id).not.toBe(b._id)
    expect(a.roles.find((r) => r.role === 'cash')?.accountId).not.toBe(b.roles.find((r) => r.role === 'cash')?.accountId)
  })

  it('shows a branch-scoped user the organization’s journals and its own cash journal only', async () => {
    const jeddah = await journals(await harness.token('manager', { branchId: SEED.secondBranchId }))
    const riyadh = await journals(await harness.token('manager', { branchId: SEED.mainBranchId }))
    const cashOf = (list: JournalWire[]) => list.filter((j) => j.type === 'cash')
    expect(cashOf(jeddah)).toEqual([expect.objectContaining({ code: 'CSH2', branchId: SEED.secondBranchId })])
    expect(cashOf(riyadh)).toEqual([expect.objectContaining({ code: 'CSH1', branchId: SEED.mainBranchId })])
    for (const list of [jeddah, riyadh]) {
      expect(list.filter((j) => j.type !== 'cash').map((j) => j.code).sort()).toEqual(['BILL', 'BNK1', 'INV', 'MADA', 'MISC'])
    }
  })
})

describe('the journal writer', () => {
  it('creates a cash journal for a branch, and refuses a branch on any other type', async () => {
    const accountant = await harness.token('accountant')
    const cash = await call('POST', '/accounting/journals', accountant, {
      code: 'CSH9',
      name: 'Petty Cash',
      nameAr: 'النثرية',
      type: 'cash',
      cashBranchId: SEED.secondBranchId,
    })
    expect(cash.statusCode, cash.body).toBe(201)
    expect(cash.json()).toMatchObject({ code: 'CSH9', branchId: SEED.secondBranchId, active: true })

    const sale = await call('POST', '/accounting/journals', accountant, {
      code: 'INV2',
      name: 'Second Sales',
      type: 'sale',
      cashBranchId: SEED.secondBranchId,
    })
    expect(sale.statusCode, sale.body).toBe(400)
  })

  it('refuses another organization’s account as a journal default (400)', async () => {
    const theirs = (await call('GET', '/accounting/settings', await otherOrgOwner())).json() as SettingsWire
    const res = await call('POST', '/accounting/journals', await harness.token('accountant'), {
      code: 'BNK9',
      name: 'Other Bank',
      type: 'bank',
      defaultAccountId: theirs.roles.find((r) => r.role === 'bank')?.accountId,
    })
    expect(res.statusCode, res.body).toBe(400)
  })

  it('keeps a journal’s code once it has numbered an entry (409, both languages), and lets it change before', async () => {
    const accountant = await harness.token('accountant')
    const created = await call('POST', '/accounting/journals', accountant, { code: 'MSC2', name: 'Adjustments', type: 'general' })
    expect(created.statusCode, created.body).toBe(201)
    const journal = created.json() as { _id: string }
    const renamed = await call('PATCH', `/accounting/journals/${journal._id}`, accountant, { code: 'MSC3' })
    expect(renamed.statusCode, renamed.body).toBe(200)

    const all = await journals(accountant)
    const inv = all.find((j) => j.code === 'INV')!
    await rows(sql`insert into journal_sequences (org_id, journal_id, year, next_number) values (${SEED.orgId}, ${inv._id}, 2026, 2)
                   on conflict do nothing`)
    const refused = await call('PATCH', `/accounting/journals/${inv._id}`, accountant, { code: 'SALE' })
    expect(refused.statusCode, refused.body).toBe(409)
    const error = (refused.json() as { error: { message: string; messages?: { en: string; ar: string } } }).error
    expect(error.message).toMatch(/cannot change/)
    expect(error.messages?.ar).toMatch(/لا يمكن تغييره/)
  })

  it('does not delete a journal', async () => {
    const accountant = await harness.token('accountant')
    const inv = (await journals(accountant)).find((j) => j.code === 'INV')!
    const res = await harness.app.inject({
      method: 'DELETE',
      url: `/api/v1/accounting/journals/${inv._id}`,
      headers: { authorization: `Bearer ${accountant}` },
    })
    expect([404, 405]).toContain(res.statusCode)
  })
})
