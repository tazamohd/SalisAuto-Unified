/** RAC9 — a workshop with one accountant: the accountant records a supplier
 *  bill, the owner posts it, and the input VAT reaches the ledger and the
 *  VAT return exactly once.
 *
 *  `supplier-bills.test.ts` pins the register's rules one at a time. This file
 *  walks the reported bill (net 40.00, VAT 6.00) end to end and holds the
 *  `authority` the screens draw their buttons from to what the post route
 *  then does. Ledger figures are read back out of PostgreSQL. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ROLE_IDS, can } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { clearPermissionMatrixCacheForTests } from '../src/security/permission-matrix'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let supplierId = ''
let accountant = ''
let owner = ''

const OTHER_ACCOUNTANT = '01JUSERACCOUNTANTTWOXXXXX'
/** A tax point no seed row and no other test in this file shares a month with. */
let month = 0
let period = { billDate: '', from: '', to: '' }

function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: Record<string, unknown>) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { payload: body } : {}),
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

interface Bill {
  _id: string
  code: string
  status: string
}

interface Authority {
  ceilingHalalas: number | null
  canCreate: boolean
  canEdit: boolean
  canPost: boolean
  canPay: boolean
  payBlockedByImpersonation: boolean
  authoredDraftIds: string[]
}

let billNo = 0
async function recordBill(bearer = accountant): Promise<Bill> {
  const res = await call('POST', '/accounting/supplier-bills', bearer, {
    supplierId,
    supplierBillNumber: `RAC9-${++billNo}`,
    supplierVatNumber: '300000000000003',
    billDate: period.billDate,
    dueDate: '2031-03-03',
    netHalalas: 4_000,
    vatHalalas: 600,
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Bill
}

const postBill = (id: string, bearer: string) => call('POST', `/accounting/supplier-bills/${id}/post`, bearer, {})

async function statusOf(id: string): Promise<string> {
  const [row] = await rows<{ status: string }>(sql`select status from supplier_bills where id = ${id}`)
  return row!.status
}

async function journalOf(id: string) {
  const lines = await rows<{ entry: string; code: string; debit: string; credit: string }>(sql`
    select e.id as entry, l.account_code as code, l.debit_halalas as debit, l.credit_halalas as credit
      from journal_entries e join journal_lines l on l.journal_entry_id = e.id
     where e.source = 'supplier_bill' and e.source_id = ${id} and e.deleted_at is null
     order by l.account_code`)
  return {
    entries: new Set(lines.map((line) => line.entry)).size,
    lines: lines.map((line) => ({ code: line.code, debit: Number(line.debit), credit: Number(line.credit) })),
  }
}

async function balance(code: string): Promise<number> {
  const [row] = await rows<{ balance: string }>(
    sql`select balance_halalas as balance from chart_of_accounts
         where org_id = ${SEED.orgId} and code = ${code} and deleted_at is null`,
  )
  return Number(row?.balance ?? 0)
}

async function returnedInputVat(): Promise<number | null> {
  const res = await call('GET', `/accounting/tax/return?from=${period.from}&to=${period.to}`, accountant)
  expect(res.statusCode, res.body).toBe(200)
  return (res.json() as { inputVatHalalas: number | null }).inputVatHalalas
}

async function authorityOf(bearer: string): Promise<Authority> {
  const res = await call('GET', '/accounting/payables/summary', bearer)
  expect(res.statusCode, res.body).toBe(200)
  return (res.json() as { authority: Authority }).authority
}

const EXPECTED_LINES = [
  { code: '1400', debit: 600, credit: 0 },
  { code: '2000', debit: 0, credit: 4_600 },
  { code: '6000', debit: 4_000, credit: 0 },
]

beforeAll(async () => {
  harness = await startHarness()
  accountant = await harness.token('accountant')
  owner = await harness.token('owner')
  const res = await call('POST', '/procurement/suppliers', owner, { name: 'Gulf Parts Trading' })
  expect(res.statusCode, res.body).toBe(201)
  supplierId = (res.json() as { _id: string })._id
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

beforeEach(() => {
  const mm = String(++month).padStart(2, '0')
  period = { billDate: `2024-${mm}-10`, from: `2024-${mm}-01`, to: `2024-${mm}-28` }
})

describe('RAC9 · one accountant records, the owner posts', () => {
  it('moves the bill to posted with Dr 6000 40.00, Dr 1400 6.00, Cr 2000 46.00, and the VAT return claims 6.00', async () => {
    const vatBefore = await balance('1400')
    const bill = await recordBill()
    expect(bill.status).toBe('draft')
    expect(await balance('1400')).toBe(vatBefore)
    expect(await returnedInputVat()).toBe(0)

    const refused = await postBill(bill._id, accountant)
    expect(refused.statusCode, refused.body).toBe(403)
    expect(await statusOf(bill._id)).toBe('draft')
    expect(await journalOf(bill._id)).toEqual({ entries: 0, lines: [] })

    const posted = await postBill(bill._id, owner)
    expect(posted.statusCode, posted.body).toBe(200)
    expect(posted.json()).toMatchObject({ status: 'posted', netHalalas: 4_000, vatHalalas: 600, grossHalalas: 4_600 })
    expect(await journalOf(bill._id)).toEqual({ entries: 1, lines: EXPECTED_LINES })
    expect((await balance('1400')) - vatBefore).toBe(600)
    expect(await returnedInputVat()).toBe(600)
  })

  it('refuses a second post with 409 and leaves one journal and one VAT claim', async () => {
    const bill = await recordBill()
    expect((await postBill(bill._id, owner)).statusCode).toBe(200)
    const again = await postBill(bill._id, owner)
    expect(again.statusCode, again.body).toBe(409)
    expect(await journalOf(bill._id)).toEqual({ entries: 1, lines: EXPECTED_LINES })
    expect(await returnedInputVat()).toBe(600)
  })

  it('posts once under concurrent requests from two people', async () => {
    const vatBefore = await balance('1400')
    const bill = await recordBill()
    const colleague = await harness.token('accountant', { sub: OTHER_ACCOUNTANT })
    const results = await Promise.all(
      [owner, colleague, owner, colleague, owner, colleague].map((bearer) => postBill(bill._id, bearer)),
    )
    expect(results.map((res) => res.statusCode).sort()).toEqual([200, 409, 409, 409, 409, 409])
    expect(await journalOf(bill._id)).toEqual({ entries: 1, lines: EXPECTED_LINES })
    expect((await balance('1400')) - vatBefore).toBe(600)
  })
})

describe('RAC9 · who the API refuses', () => {
  it('answers 403 to every same-tenant role without accounting:a, and 404 across tenants', async () => {
    const bill = await recordBill()
    /* Read from the matrix, so a role added later is covered without an edit
     * here; the count stops the filter from silently emptying. */
    const refusedRoles = ROLE_IDS.filter((role) => !can('accounting', 'a', role))
    expect(refusedRoles).toHaveLength(12)
    for (const role of refusedRoles) {
      const res = await postBill(bill._id, await harness.token(role))
      expect(res.statusCode, `${role}: ${res.body}`).toBe(403)
    }
    const neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await postBill(bill._id, neighbour)).statusCode).toBe(404)
    expect(await statusOf(bill._id)).toBe('draft')
    expect(await journalOf(bill._id)).toEqual({ entries: 0, lines: [] })
  })
})

describe('RAC9 · the reported authority matches what the post route does', () => {
  it('lists a draft under whoever recorded or ever edited it, and nobody else', async () => {
    const bill = await recordBill()
    const editor = await harness.token('accountant', { sub: OTHER_ACCOUNTANT })
    expect((await authorityOf(accountant)).authoredDraftIds).toContain(bill._id)
    expect((await authorityOf(editor)).authoredDraftIds).not.toContain(bill._id)

    /* The editor's change is then overwritten, so only the audit trail knows. */
    for (const bearer of [editor, accountant]) {
      const edited = await call('PATCH', `/accounting/supplier-bills/${bill._id}`, bearer, { notes: 'checked' })
      expect(edited.statusCode, edited.body).toBe(200)
    }
    expect((await authorityOf(editor)).authoredDraftIds).toContain(bill._id)
    expect((await postBill(bill._id, editor)).statusCode).toBe(403)

    expect(await authorityOf(owner)).toMatchObject({ canPost: true, canEdit: false, ceilingHalalas: null })
    expect((await authorityOf(owner)).authoredDraftIds).not.toContain(bill._id)
    expect((await postBill(bill._id, owner)).statusCode).toBe(200)
    /* Posted, so it is no longer a draft anyone is barred from. */
    expect((await authorityOf(accountant)).authoredDraftIds).not.toContain(bill._id)
  })

  it("never lists another tenant's draft, even one the same user id authored", async () => {
    const bill = await recordBill()
    /* The accountant's own subject, in the other organization: only the tenant
     * boundary separates it from the bill. */
    const twin = await harness.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await authorityOf(accountant)).authoredDraftIds).toContain(bill._id)
    expect((await authorityOf(twin)).authoredDraftIds).toEqual([])
  })

  it('withdraws payment, and only payment, from an impersonated owner, as the routes do', async () => {
    const payable = await recordBill()
    expect((await postBill(payable._id, owner)).statusCode).toBe(200)
    const draft = await recordBill()
    expect(await authorityOf(owner)).toMatchObject({ canPay: true, payBlockedByImpersonation: false })

    const userId = async (email: string) => {
      const [row] = await rows<{ id: string }>(sql`select id from users where email = ${email}`)
      return row!.id
    }
    const operator = await harness.token('superadmin', { sub: await userId('admin@salisauto.com') })
    const started = await call('POST', '/platform/impersonation', operator, {
      userId: await userId('owner@salisauto.sa'),
      reason: 'INC-4821 — cannot post a supplier bill',
      minutes: 15,
    })
    expect(started.statusCode, started.body).toBe(201)
    const acting = (started.json() as { accessToken: string }).accessToken

    expect(await authorityOf(acting)).toMatchObject({ canPay: false, canPost: true, payBlockedByImpersonation: true })
    const paid = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/accounting/supplier-bills/${payable._id}/payments`,
      headers: { authorization: `Bearer ${acting}`, 'idempotency-key': 'rac9-impersonated-pay' },
      payload: { method: 'Cash', amountHalalas: 100 },
    })
    expect(paid.statusCode, paid.body).toBe(403)
    expect(paid.json()).toMatchObject({ error: { code: 'impersonation_blocked' } })
    expect(await statusOf(payable._id)).toBe('posted')
    /* Posting carries no such guard, so the reported authority keeps it. */
    expect((await postBill(draft._id, acting)).statusCode).toBe(200)
  })

  it("follows this organization's matrix overrides, and still bars an owner who recorded the bill", async () => {
    const setGrant = async (role: string, actions: string) => {
      const res = await call('POST', '/admin/rbac-matrix', owner, { module: 'accounting', role, actions })
      expect(res.statusCode, res.body).toBe(201)
    }
    try {
      await setGrant('accountant', 'vce')
      expect(await authorityOf(accountant)).toMatchObject({ canPost: false, canEdit: true, authoredDraftIds: [] })

      await setGrant('owner', 'vcax')
      expect(await authorityOf(owner)).toMatchObject({ canCreate: true, canPost: true })
      const bill = await recordBill(owner)
      expect((await authorityOf(owner)).authoredDraftIds).toContain(bill._id)
      const refused = await postBill(bill._id, owner)
      expect(refused.statusCode, refused.body).toBe(403)
      expect(await journalOf(bill._id)).toEqual({ entries: 0, lines: [] })
    } finally {
      await rows(sql`delete from rbac_matrix where org_id = ${SEED.orgId}`)
      clearPermissionMatrixCacheForTests()
    }
  })
})
