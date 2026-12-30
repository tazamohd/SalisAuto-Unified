/** Organization and branch settings (BLK-013, pack P) — `routes/org-settings.ts`
 *  over `org_settings` (drizzle/0035).
 *
 *  What these pin, in order: a fresh org reads as "not configured" rather than
 *  invented defaults; the admin read is gated on `settings:v`; the org row is
 *  created without a version and updated only with one (D6); validation names
 *  the field; only an org-wide scope writes the org row while a manager writes
 *  only their own branch's override, which carries only branch fields (D1/D2);
 *  effective values resolve branch → org → unset per field; a revert falls
 *  back to the org; another tenant sees none of it and reaches none of it
 *  (404, never 403); the RESTRICTIVE policies and partial unique indexes hold
 *  even when a query bypasses the route; and two racing first saves produce
 *  one row. There is no status column, so there is no transitions test.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ROLE_IDS, type RoleId } from '@salis/contract'
import { auditLog } from '../src/db/schema'
import { withTenant } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

type Opts = { branchId?: string | null; orgId?: string; sub?: string }
const tok = (role: RoleId, opts: Opts = {}) => h.token(role, opts)

async function call(
  method: 'GET' | 'PATCH' | 'DELETE',
  url: string,
  bearer: string | null,
  body?: unknown,
  version?: number,
) {
  const headers: Record<string, string> = {}
  if (bearer) headers.authorization = `Bearer ${bearer}`
  if (version !== undefined) headers['if-match-version'] = String(version)
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers,
    ...(body !== undefined ? { payload: body as object } : {}),
  })
}

function week(opens = '08:00', closes = '18:00') {
  return [0, 1, 2, 3, 4, 5, 6].map((day) =>
    day === 5
      ? { day, closed: true, opensAt: null, closesAt: null }
      : { day, closed: false, opensAt: opens, closesAt: closes },
  )
}

async function auditRows(entityId: string) {
  return h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
    )
    return tx
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entity, 'org_setting'), eq(auditLog.entityId, entityId)))
      .orderBy(auditLog.ts)
  })
}

const STAFF = ROLE_IDS.filter((r) => r !== 'customer' && r !== 'supplier' && r !== 'fleet_manager' && r !== 'insurer_assessor')

describe('fresh org: not configured, never invented', () => {
  it('every staff role reads effective settings as unset', async () => {
    for (const role of STAFF) {
      const res = await call('GET', '/org-settings/effective', await tok(role))
      expect(res.statusCode, `${role}: ${res.body}`).toBe(200)
      const body = res.json() as { settings: Record<string, unknown>; sources: Record<string, string> }
      expect(Object.values(body.settings).every((v) => v === null), role).toBe(true)
      expect(Object.values(body.sources).every((s) => s === 'unset'), role).toBe(true)
    }
  })

  it('customer and supplier logins are refused, anonymous is 401', async () => {
    expect((await call('GET', '/org-settings/effective', await tok('customer'))).statusCode).toBe(403)
    expect((await call('GET', '/org-settings/effective', await tok('supplier'))).statusCode).toBe(403)
    expect((await call('GET', '/org-settings/effective', null)).statusCode).toBe(401)
  })

  it('the admin read is gated on settings:v', async () => {
    const owner = await call('GET', '/org-settings', await tok('owner'))
    expect(owner.statusCode, owner.body).toBe(200)
    expect(owner.json()).toEqual({ org: null, branches: [] })
    for (const role of ['advisor', 'technician', 'accountant'] as const) {
      expect((await call('GET', '/org-settings', await tok(role))).statusCode, role).toBe(403)
    }
  })
})

describe('validation names the field', () => {
  const cases: [string, Record<string, unknown>, string][] = [
    ['six days of hours', { businessHours: week().slice(0, 6) }, 'businessHours'],
    ['closing before opening', { businessHours: week('18:00', '08:00') }, 'businessHours.0.closesAt'],
    ['a bad time zone', { timezone: 'Mars/Olympus' }, 'timezone'],
    ['a prefix with a space', { displayPrefixes: { invoice: 'inv 1' } }, 'displayPrefixes.invoice'],
    ['an unknown key', { vatRateBps: 1000 }, ''],
    ['orgId in the body', { orgId: SEED.otherOrgId }, 'orgId'],
    ['version in the body', { version: 9 }, ''],
  ]
  for (const [name, body, field] of cases) {
    it(`refuses ${name}`, async () => {
      const res = await call('PATCH', '/org-settings/org', await tok('owner'), body)
      expect(res.statusCode, res.body).toBe(400)
      const error = (res.json() as { error: { field?: string; message: string } }).error
      if (field) expect(error.field).toBe(field)
      else expect(error.message).toMatch(/unrecognized|set by the server/i)
    })
  }
})

describe('org row: create, update, version rules, audit', () => {
  let id = ''

  it('owner creates the org row with no version header (201, v1, audited)', async () => {
    const res = await call('PATCH', '/org-settings/org', await tok('owner'), {
      contactPhone: '+966 11 234 5678',
      businessHours: week(),
      notifyEmail: true,
      invoiceFooter: '  Thank you  ',
      timezone: 'Asia/Riyadh',
      displayPrefixes: { invoice: 'INV' },
    })
    expect(res.statusCode, res.body).toBe(201)
    const row = res.json() as Record<string, unknown>
    id = row._id as string
    expect(row._version).toBe(1)
    expect(row.branchId).toBeNull()
    expect(row.contactPhone).toBe('+966 11 234 5678')
    expect(row.invoiceFooter).toBe('Thank you')
    expect(row.notifySms).toBeNull()
    const audit = await auditRows(id)
    expect(audit.map((a) => a.action)).toEqual(['create'])
  })

  it('updates with the right version (200, v2, audit carries before and after)', async () => {
    const res = await call('PATCH', '/org-settings/org', await tok('owner'), { notifySms: false }, 1)
    expect(res.statusCode, res.body).toBe(200)
    const row = res.json() as Record<string, unknown>
    expect(row._version).toBe(2)
    expect(row.notifySms).toBe(false)
    expect(row.contactPhone).toBe('+966 11 234 5678')
    const audit = await auditRows(id)
    const update = audit.find((a) => a.action === 'update')!
    expect((update.before as { notifySms: unknown }).notifySms).toBeNull()
    expect((update.after as { notifySms: unknown }).notifySms).toBe(false)
  })

  it('a stale version is 409, and so is no version on an existing row', async () => {
    const stale = await call('PATCH', '/org-settings/org', await tok('owner'), { notifySms: true }, 1)
    expect(stale.statusCode).toBe(409)
    const missing = await call('PATCH', '/org-settings/org', await tok('owner'), { notifySms: true })
    expect(missing.statusCode).toBe(409)
  })

  it('null clears a field', async () => {
    const res = await call('PATCH', '/org-settings/org', await tok('owner'), { invoiceFooter: null }, 2)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().invoiceFooter).toBeNull()
  })
})

describe('who may write what (D1/D2)', () => {
  it('roles without settings:e are refused on the org row', async () => {
    for (const role of ['advisor', 'accountant', 'technician'] as const) {
      const res = await call('PATCH', '/org-settings/org', await tok(role), { notifySms: true })
      expect(res.statusCode, role).toBe(403)
    }
  })

  it('a manager may not change the org row', async () => {
    const res = await call('PATCH', '/org-settings/org', await tok('manager'), { notifySms: true }, 3)
    expect(res.statusCode).toBe(403)
  })

  it('a manager may not send org-only fields to their branch', async () => {
    const res = await call('PATCH', `/org-settings/branches/${SEED.mainBranchId}`, await tok('manager'), {
      invoiceTerms: 'Branch terms',
    })
    expect(res.statusCode).toBe(400)
  })

  it('a manager may not touch another branch', async () => {
    const res = await call('PATCH', `/org-settings/branches/${SEED.secondBranchId}`, await tok('manager'), {
      contactPhone: '+966 12 000 0000',
    })
    expect(res.statusCode).toBe(403)
  })

  it("a manager creates their own branch's override", async () => {
    const res = await call('PATCH', `/org-settings/branches/${SEED.mainBranchId}`, await tok('manager'), {
      contactPhone: '+966 12 999 8888',
    })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json().branchId).toBe(SEED.mainBranchId)
  })

  it('the manager admin read sees the org row and their own override', async () => {
    const res = await call('GET', '/org-settings', await tok('manager'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { org: { _id: string } | null; branches: { branchId: string }[] }
    expect(body.org).not.toBeNull()
    expect(body.branches.map((b) => b.branchId)).toEqual([SEED.mainBranchId])
  })
})

describe('effective resolution', () => {
  it('the main branch sees its own phone and the org hours', async () => {
    const res = await call('GET', '/org-settings/effective', await tok('advisor'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as {
      settings: Record<string, unknown>
      sources: Record<string, string>
      branchId: string
    }
    expect(body.branchId).toBe(SEED.mainBranchId)
    expect(body.settings.contactPhone).toBe('+966 12 999 8888')
    expect(body.sources.contactPhone).toBe('branch')
    expect(body.settings.businessHours).toEqual(week())
    expect(body.sources.businessHours).toBe('org')
    expect(body.sources.invoiceFooter).toBe('unset')
  })

  it('the second branch sees the org phone', async () => {
    const res = await call(
      'GET',
      '/org-settings/effective',
      await tok('advisor', { branchId: SEED.secondBranchId }),
    )
    const body = res.json() as { settings: Record<string, unknown>; sources: Record<string, string> }
    expect(body.settings.contactPhone).toBe('+966 11 234 5678')
    expect(body.sources.contactPhone).toBe('org')
  })

  it("a branch-scoped role may not ask for another branch's view", async () => {
    const res = await call('GET', `/org-settings/effective?branchId=${SEED.secondBranchId}`, await tok('advisor'))
    expect(res.statusCode).toBe(403)
  })

  it('an org-wide role may ask for any branch of its own org', async () => {
    const res = await call('GET', `/org-settings/effective?branchId=${SEED.mainBranchId}`, await tok('owner'))
    expect(res.statusCode).toBe(200)
    expect(res.json().sources.contactPhone).toBe('branch')
  })
})

describe('reverting a branch override', () => {
  it('needs the version, soft-deletes with an audit, and falls back to the org', async () => {
    const admin = (await call('GET', '/org-settings', await tok('owner'))).json() as {
      branches: { _id: string; _version: number; branchId: string }[]
    }
    const override = admin.branches.find((b) => b.branchId === SEED.mainBranchId)!

    const noVersion = await call('DELETE', `/org-settings/branches/${SEED.mainBranchId}`, await tok('manager'))
    expect(noVersion.statusCode).toBe(409)

    const res = await call(
      'DELETE',
      `/org-settings/branches/${SEED.mainBranchId}`,
      await tok('manager'),
      undefined,
      override._version,
    )
    expect(res.statusCode, res.body).toBe(204)
    expect((await auditRows(override._id)).map((a) => a.action)).toContain('delete')

    const effective = (await call('GET', '/org-settings/effective', await tok('advisor'))).json() as {
      settings: Record<string, unknown>
      sources: Record<string, string>
    }
    expect(effective.settings.contactPhone).toBe('+966 11 234 5678')
    expect(effective.sources.contactPhone).toBe('org')

    const again = await call('DELETE', `/org-settings/branches/${SEED.mainBranchId}`, await tok('manager'), undefined, 1)
    expect(again.statusCode).toBe(404)
  })

  it('a reverted branch can be overridden again', async () => {
    const res = await call('PATCH', `/org-settings/branches/${SEED.mainBranchId}`, await tok('owner'), {
      notifyEmail: false,
    })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json()._version).toBe(1)
  })
})

describe('cross-tenant isolation', () => {
  it("another org's owner sees none of this org's settings", async () => {
    const other = await tok('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const admin = await call('GET', '/org-settings', other)
    expect(admin.json()).toEqual({ org: null, branches: [] })
    const effective = (await call('GET', '/org-settings/effective', other)).json() as {
      sources: Record<string, string>
    }
    expect(Object.values(effective.sources).every((s) => s === 'unset')).toBe(true)
  })

  it("another org cannot reach this org's branch — 404, never 403", async () => {
    const other = await tok('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const patch = await call('PATCH', `/org-settings/branches/${SEED.mainBranchId}`, other, { notifySms: true })
    expect(patch.statusCode).toBe(404)
    const read = await call('GET', `/org-settings/effective?branchId=${SEED.mainBranchId}`, other)
    expect(read.statusCode).toBe(404)
  })
})

describe('database-level defence', () => {
  it('a branch-scoped principal cannot update the org row even bypassing the route', async () => {
    const manager = {
      userId: '01JUSERMANAGERXXXXXXXXXXXX',
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      role: 'manager' as const,
      scope: 'branch' as const,
    }
    const touched = (await withTenant(h.handle.db, manager, (tx) =>
      tx.execute(sql`update org_settings set contact_phone = 'x' where branch_id is null returning id`),
    )) as unknown as unknown[]
    expect(touched.length).toBe(0)

    // …yet it can still read the org defaults.
    const seen = (await withTenant(h.handle.db, manager, (tx) =>
      tx.execute(sql`select id from org_settings where branch_id is null and deleted_at is null`),
    )) as unknown as unknown[]
    expect(seen.length).toBe(1)
  })

  it('a second live org row is refused by the partial unique index', async () => {
    const owner = {
      userId: '01JUSEROWNERXXXXXXXXXXXXXX',
      orgId: SEED.orgId,
      branchId: null,
      role: 'owner' as const,
      scope: 'all' as const,
    }
    const error = await withTenant(h.handle.db, owner, (tx) =>
      tx.execute(sql`insert into org_settings (id, org_id) values ('01JSETTINGSDUPLICATEROW001', ${SEED.orgId})`),
    ).then(
      () => null,
      (caught: unknown) => caught as { code?: string; cause?: { code?: string } },
    )
    expect(error?.code ?? error?.cause?.code).toBe('23505')
  })

  it('org-only fields cannot land on a branch row', async () => {
    const owner = {
      userId: '01JUSEROWNERXXXXXXXXXXXXXX',
      orgId: SEED.orgId,
      branchId: null,
      role: 'owner' as const,
      scope: 'all' as const,
    }
    const error = await withTenant(h.handle.db, owner, (tx) =>
      tx.execute(
        sql`insert into org_settings (id, org_id, branch_id, invoice_terms) values ('01JSETTINGSORGONLYROW0001', ${SEED.orgId}, ${SEED.secondBranchId}, 'x')`,
      ),
    ).then(
      () => null,
      (caught: unknown) => caught as { code?: string; cause?: { code?: string } },
    )
    expect(error?.code ?? error?.cause?.code).toBe('23514')
  })
})

describe('concurrency', () => {
  it('two racing first saves produce one row and one 409', async () => {
    const other = await tok('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const [a, b] = await Promise.all([
      call('PATCH', '/org-settings/org', other, { notifyEmail: true }),
      call('PATCH', '/org-settings/org', other, { notifyEmail: false }),
    ])
    expect([a.statusCode, b.statusCode].sort()).toEqual([201, 409])
    const admin = (await call('GET', '/org-settings', other)).json() as { org: unknown }
    expect(admin.org).not.toBeNull()
  })
})
