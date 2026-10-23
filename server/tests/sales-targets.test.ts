/** Sales targets (V5-10 — Sales Management).
 *
 *  What is pinned:
 *   - the target is authored (period + goal); its code is server-assigned
 *     (TGT-NNNN) and no client-supplied status or figure is accepted;
 *   - one target per organization per period — a twin is refused, a backwards
 *     period is refused, a non-positive goal is refused;
 *   - the achievement beside each target is the organization's invoiced sales
 *     over the target's own period, by tax point (issued_at, Riyadh local
 *     days), excluding the statuses that are not a sale — the same exclusion
 *     the VAT return uses — so a draft, a cancelled, a rejected and an invoice
 *     outside the period do not count;
 *   - a target is editable in place under an optimistic version lock, and
 *     soft-deleted;
 *   - another organization sees none of it, and a cross-tenant id is a 404;
 *   - the grant is `invoices`: a role without it is refused, a viewer reads but
 *     cannot record.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'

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
  return { status: res.statusCode, body: res.statusCode === 204 ? null : (res.json() as any) }
}

/** Inserts an invoice straight into the organization under the platform scope,
 *  the way budgets.test.ts seeds a ledger movement — the sales-targets route
 *  only reads invoices, so a real row is all the achievement needs. */
async function seedInvoice(opts: { status: string; totalHalalas: number; issuedAt: string; orgId?: string; branchId?: string | null }) {
  await h.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.execute(sql`
      insert into invoices (id, org_id, branch_id, code, customer_name, due_date, status, total_halalas, issued_at)
      values (
        ${ulid()}, ${opts.orgId ?? SEED.orgId}, ${opts.branchId ?? SEED.mainBranchId},
        ${'INV-' + Math.random().toString(36).slice(2, 10)}, 'Test customer', ${opts.issuedAt.slice(0, 10)},
        ${opts.status}, ${opts.totalHalalas}, ${opts.issuedAt}
      )`)
  })
}

describe('recording a target', () => {
  it('creates a target with a server-assigned code and a zero achievement before any sale', async () => {
    const res = await call('POST', '/sales-targets', await h.token('owner'), {
      periodStart: '2047-01-01',
      periodEnd: '2047-12-31',
      targetHalalas: 200_00,
      notes: 'FY2047 goal',
    })
    expect(res.status, JSON.stringify(res.body)).toBe(201)
    expect(res.body).toMatchObject({
      code: 'TGT-0001',
      periodStart: '2047-01-01',
      periodEnd: '2047-12-31',
      targetHalalas: 200_00,
      achievementHalalas: 0,
      varianceHalalas: -200_00,
      notes: 'FY2047 goal',
    })
  })

  it('refuses a twin period, a backwards period, a non-positive goal and an unknown field', async () => {
    const token = await h.token('owner')
    const twin = await call('POST', '/sales-targets', token, {
      periodStart: '2047-01-01',
      periodEnd: '2047-12-31',
      targetHalalas: 100_00,
    })
    expect(twin.status).toBe(409)
    const backwards = await call('POST', '/sales-targets', token, {
      periodStart: '2048-12-31',
      periodEnd: '2048-01-01',
      targetHalalas: 100_00,
    })
    expect(backwards.status).toBe(400)
    const zero = await call('POST', '/sales-targets', token, {
      periodStart: '2049-01-01',
      periodEnd: '2049-12-31',
      targetHalalas: 0,
    })
    expect(zero.status).toBe(400)
    const unknown = await call('POST', '/sales-targets', token, {
      periodStart: '2050-01-01',
      periodEnd: '2050-12-31',
      targetHalalas: 100_00,
      status: 'met',
    })
    expect(unknown.status).toBe(400)
  })
})

describe('target against achievement', () => {
  it('sums only the invoiced sales inside the period, by tax point, excluding non-sale statuses', async () => {
    /* Inside the 2047 period: a paid and an unpaid invoice count. */
    await seedInvoice({ status: 'paid', totalHalalas: 100_00, issuedAt: '2047-06-01T09:00:00Z' })
    await seedInvoice({ status: 'unpaid', totalHalalas: 50_00, issuedAt: '2047-09-01T09:00:00Z' })
    /* Not a sale: a draft, a cancelled and a rejected — all excluded. */
    await seedInvoice({ status: 'draft', totalHalalas: 999_00, issuedAt: '2047-03-01T09:00:00Z' })
    await seedInvoice({ status: 'cancelled', totalHalalas: 999_00, issuedAt: '2047-03-01T09:00:00Z' })
    await seedInvoice({ status: 'rejected', totalHalalas: 999_00, issuedAt: '2047-03-01T09:00:00Z' })
    /* A real sale, but in the next year — outside the period. */
    await seedInvoice({ status: 'paid', totalHalalas: 777_00, issuedAt: '2048-02-01T09:00:00Z' })

    const { status, body } = await call('GET', '/sales-targets', await h.token('owner'))
    expect(status).toBe(200)
    const fy = (body.rows as any[]).find((r) => r.code === 'TGT-0001')
    expect(fy.achievementHalalas).toBe(150_00)
    expect(fy.varianceHalalas).toBe(150_00 - 200_00)
    expect(body.achievementScope).toBe('organization')
    expect(body.saleStatusesExcluded).toEqual(['draft', 'cancelled', 'pending_clearance', 'rejected'])
  })
})

describe('editing and deleting', () => {
  it('edits in place under an optimistic version lock, then soft-deletes', async () => {
    const owner = await h.token('owner')
    const list = await call('GET', '/sales-targets', owner)
    const target = (list.body.rows as any[]).find((r) => r.code === 'TGT-0001')

    /* A stale version is refused; the current one edits. */
    expect((await call('PATCH', `/sales-targets/${target.id}`, owner, { targetHalalas: 120_00, version: target.version + 5 })).status).toBe(409)
    const edited = await call('PATCH', `/sales-targets/${target.id}`, owner, { targetHalalas: 120_00, version: target.version })
    expect(edited.status, JSON.stringify(edited.body)).toBe(200)
    expect(edited.body.targetHalalas).toBe(120_00)
    /* Achievement is unchanged by an edit to the goal — it is still derived. */
    expect(edited.body.achievementHalalas).toBe(150_00)

    const del = await call('DELETE', `/sales-targets/${target.id}`, owner)
    expect(del.status).toBe(204)
    const after = await call('GET', '/sales-targets', owner)
    expect((after.body.rows as any[]).some((r) => r.code === 'TGT-0001')).toBe(false)
  })
})

describe('isolation and refusal', () => {
  it('shows another organization none of it, and answers its writes on our ids with 404', async () => {
    const owner = await h.token('owner')
    const mine = await call('POST', '/sales-targets', owner, {
      periodStart: '2060-01-01',
      periodEnd: '2060-12-31',
      targetHalalas: 10_00,
    })
    expect(mine.status).toBe(201)
    const id = mine.body.id

    const other = await h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const theirs = await call('GET', '/sales-targets', other)
    expect(theirs.status).toBe(200)
    expect((theirs.body.rows as any[]).some((r) => r.id === id)).toBe(false)
    expect((await call('PATCH', `/sales-targets/${id}`, other, { targetHalalas: 1_00, version: 1 })).status).toBe(404)
    expect((await call('DELETE', `/sales-targets/${id}`, other)).status).toBe(404)
  })

  it('refuses a role without the invoices grant, and lets a viewer read but not record', async () => {
    /* Technician holds no `invoices` grant at all. */
    const tech = await h.token('technician')
    expect((await call('GET', '/sales-targets', tech)).status).toBe(403)
    expect(
      (await call('POST', '/sales-targets', tech, { periodStart: '2061-01-01', periodEnd: '2061-12-31', targetHalalas: 1_00 })).status,
    ).toBe(403)

    /* Call-centre holds `invoices:v` only — reads, no create. */
    const viewer = await h.token('callcenter')
    expect((await call('GET', '/sales-targets', viewer)).status).toBe(200)
    expect(
      (await call('POST', '/sales-targets', viewer, { periodStart: '2062-01-01', periodEnd: '2062-12-31', targetHalalas: 1_00 })).status,
    ).toBe(403)
  })
})
