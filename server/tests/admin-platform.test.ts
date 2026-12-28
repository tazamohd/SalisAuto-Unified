/** Administration (BLK-013 wave 2, pack AH): the `[D]` decisions editor's
 *  catalog shape and undo, and the organization profile write. Each block
 *  proves the business rule, an RBAC refusal, and that one organization never
 *  reaches another's rows.
 */
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { withAuthPlane } from '../src/auth/context'
import { withTenant } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

type Json = Record<string, unknown>

function call(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  bearer: string,
  body?: unknown,
  version?: unknown,
) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(version === undefined ? {} : { 'if-match-version': String(version) }),
    },
    ...(body === undefined ? {} : { payload: body as object }),
  })
}

const other = () => h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JBBBBBBBBBBBBBBBBBBOWNER' })

/* ------------------------------------------------------ settings editor */

describe('org settings editor support', () => {
  it('describes each key’s input from its schema and says whether the caller may edit it', async () => {
    const res = await call('GET', '/org-decisions', await h.token('owner'))
    expect(res.statusCode).toBe(200)
    const rows = (res.json() as { rows: Json[] }).rows
    const fiscal = rows.find((r) => r.key === 'finance.fiscalYearStartMonth')
    /* owner holds accounting `vax` — may view, may not edit. */
    expect(fiscal).toMatchObject({ editable: false, input: { kind: 'integer', min: 1, max: 12, unit: 'month' } })
    const revenue = rows.find((r) => r.key === 'kpi.monthlyRevenueTargetHalalas')
    expect(revenue).toMatchObject({ editable: true, input: { kind: 'integer', min: 0, unit: 'halalas' } })
    const zone = rows.find((r) => r.key === 'bi.reportingTimeZone')
    expect(zone).toMatchObject({ input: { kind: 'text', format: 'timeZone' } })
    const waste = rows.find((r) => r.key === 'environment.monthlyWasteLimits')
    expect(waste).toMatchObject({ input: { kind: 'json' } })
    const gatePass = rows.find((r) => r.key === 'workshop.gatePassRequiresPayment')
    expect(gatePass).toMatchObject({ input: { kind: 'boolean' } })
  })

  it('returns a key to "not configured" on DELETE, audited, and only with the module’s edit grant', async () => {
    const accountant = await h.token('accountant')
    expect((await call('PUT', '/org-decisions/finance.fiscalYearStartMonth', accountant, { value: 4 })).statusCode).toBe(200)

    const refused = await call('DELETE', '/org-decisions/finance.fiscalYearStartMonth', await h.token('owner'))
    expect(refused.statusCode).toBe(403)

    const cleared = await call('DELETE', '/org-decisions/finance.fiscalYearStartMonth', accountant)
    expect(cleared.statusCode).toBe(200)
    expect(cleared.json()).toMatchObject({ configured: false, value: null })

    const audit = await withTenant(h.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'all' }, (tx) =>
      tx.execute(sql`select action from audit_log where entity = 'org_setting' and action = 'delete'`),
    )
    expect((audit as unknown as unknown[]).length).toBeGreaterThan(0)
  })

  it('cannot clear another organization’s value', async () => {
    const accountant = await h.token('accountant')
    await call('PUT', '/org-decisions/finance.fiscalYearStartMonth', accountant, { value: 7 })
    const otherAccountant = await h.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    await call('DELETE', '/org-decisions/finance.fiscalYearStartMonth', otherAccountant)
    const mine = ((await call('GET', '/org-decisions', accountant)).json() as { rows: Json[] }).rows
    expect(mine.find((r) => r.key === 'finance.fiscalYearStartMonth')).toMatchObject({ configured: true, value: 7 })
  })
})

/* ------------------------------------------------- organization profile */

describe('PATCH /organization', () => {
  it('lets the owner record the VAT and CR numbers, and GET /organization reads them back', async () => {
    const owner = await h.token('owner')
    const res = await call('PATCH', '/organization', owner, { vatNumber: '300000000000003', crNumber: '1010101010' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ vatNumber: '300000000000003', crNumber: '1010101010' })
    const read = (await call('GET', '/organization', owner)).json() as Json
    expect(read).toMatchObject({ vatNumber: '300000000000003', crNumber: '1010101010' })
  })

  it('stores ASCII digits when the numbers were typed in Arabic ones', async () => {
    const owner = await h.token('owner')
    const res = await call('PATCH', '/organization', owner, { vatNumber: ' ٣٠٠٠٠٠١١١٠٠٠٠٠٣ ', crNumber: '۴۰۳۰۰۰۰۰۰۱' })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ vatNumber: '300000111000003', crNumber: '4030000001' })
    const stored = await withAuthPlane(h.handle.db, (tx) =>
      tx.execute(sql`select vat_number, cr_number from organizations where id = ${SEED.orgId}`),
    )
    expect([...stored]).toEqual([{ vat_number: '300000111000003', cr_number: '4030000001' }])

    /* Another digit script does not loosen the format. */
    const bad = await call('PATCH', '/organization', owner, { vatNumber: '٢٠٠٠٠٠١١١٠٠٠٠٠٣' })
    expect(bad.statusCode).toBe(400)
  })

  it('refuses a malformed VAT number rather than stamping it on invoices', async () => {
    const res = await call('PATCH', '/organization', await h.token('owner'), { vatNumber: '12345' })
    expect(res.statusCode).toBe(400)
  })

  it('refuses a branch manager (admin view only) and a technician', async () => {
    expect((await call('PATCH', '/organization', await h.token('manager'), { name: 'X' })).statusCode).toBe(403)
    expect((await call('PATCH', '/organization', await h.token('technician'), { name: 'X' })).statusCode).toBe(403)
  })

  it('changes only the caller’s own organization', async () => {
    const before = (await call('GET', '/organization', await other())).json() as Json
    await call('PATCH', '/organization', await h.token('owner'), { name: 'Renamed Workshop' })
    const after = (await call('GET', '/organization', await other())).json() as Json
    expect(after.name).toBe(before.name)
  })
})

/* ------------------------------------------------------ platform console */
