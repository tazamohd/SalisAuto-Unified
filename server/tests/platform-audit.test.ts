/** DEF-010: a superadmin acting through ordinary tenant endpoints is audited,
 *  and audited in the right organization's log.
 *
 *  `superadmin` carries the `platform` scope, which every tenant RLS policy
 *  admits (`isolation.test.ts` documents that hole deliberately). Before this
 *  fix:
 *
 *   - its writes to another tenant's rows were audited under the superadmin's
 *     *home* org — the tenant whose data changed had no record, and the home
 *     org's log (read by its own owner) gained another tenant's before/after;
 *   - its reads were not audited at all.
 *
 *  Home org = SEED.orgId (the superadmin's token), target org = SEED.otherOrgId. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { writeAudit } from '../src/audit/audit'
import { customers, invoices } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
const neighbour = { customerId: '', invoiceId: '', invoiceCode: '' }
const home = { customerId: '' }

beforeAll(async () => {
  harness = await startHarness()
  await withAuthPlane(harness.handle.db, async (tx) => {
    const [otherCustomer] = await tx
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.orgId, SEED.otherOrgId))
      .limit(1)
    const [otherInvoice] = await tx
      .select({ id: invoices.id, code: invoices.code })
      .from(invoices)
      .where(eq(invoices.orgId, SEED.otherOrgId))
      .limit(1)
    const [ownCustomer] = await tx
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.orgId, SEED.orgId))
      .limit(1)
    neighbour.customerId = otherCustomer?.id ?? ''
    neighbour.invoiceId = otherInvoice?.id ?? ''
    neighbour.invoiceCode = otherInvoice?.code ?? ''
    home.customerId = ownCustomer?.id ?? ''
  })
  /* Otherwise every test below could pass for want of a record to act on. */
  expect(neighbour.customerId).not.toBe('')
  expect(neighbour.invoiceId).not.toBe('')
  expect(home.customerId).not.toBe('')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

interface AuditRow {
  org_id: string
  branch_id: string | null
  actor_role: string
  action: string
  entity: string
  entity_id: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  request_id: string | null
}

/** Every audit row a request wrote, across all orgs (read on the platform plane). */
async function auditRowsFor(requestId: string): Promise<AuditRow[]> {
  return withAuthPlane(harness.handle.db, async (tx) =>
    (await tx.execute(sql`
      select org_id, branch_id, actor_role, action, entity, entity_id, before, after, request_id
        from audit_log where request_id = ${requestId} order by ts, id`)) as unknown as AuditRow[],
  )
}

/** Every audit row in `orgId` whose payload or id mentions `needle`. */
async function mentionsIn(orgId: string, needle: string): Promise<number> {
  const [row] = await withAuthPlane(harness.handle.db, async (tx) =>
    (await tx.execute(sql`
      select count(*)::int as n from audit_log
       where org_id = ${orgId}
         and (entity_id = ${needle} or before::text like ${'%' + needle + '%'}
              or after::text like ${'%' + needle + '%'})`)) as unknown as { n: number }[],
  )
  return row?.n ?? 0
}

function inject(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown, extra: Record<string, string> = {}) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...extra,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const superadmin = () => harness.token('superadmin')

describe('superadmin writes are audited under the target org', () => {
  it('files a PATCH to another tenant’s record in that tenant’s log, not the home org’s', async () => {
    /* The neighbouring garage's owner creates a department of its own… */
    const neighbourOwner = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const created = await inject('POST', '/admin/departments', neighbourOwner, { name: 'Neighbour Body Shop' })
    expect(created.statusCode, created.body).toBe(201)
    const department = created.json() as { _id: string; _version: number }

    /* …and the platform operator edits it through the ordinary tenant route. */
    const patched = await inject(
      'PATCH',
      `/admin/departments/${department._id}`,
      await superadmin(),
      { head: 'Platform-set head' },
      { 'if-match-version': String(department._version) },
    )
    expect(patched.statusCode, patched.body).toBe(200)

    const rows = await auditRowsFor(patched.headers['x-request-id'] as string)
    const update = rows.find((row) => row.action === 'update')
    expect(update).toMatchObject({
      org_id: SEED.otherOrgId,
      actor_role: 'superadmin',
      entity: 'department',
      entity_id: department._id,
    })
    /* Filed under the record's own branch (null here), never the superadmin's
     * home branch, which means nothing in the neighbour's books. */
    expect(update?.branch_id).not.toBe(SEED.mainBranchId)
    /* And nothing about the neighbour's department landed in the home log. */
    expect(await mentionsIn(SEED.orgId, department._id)).toBe(0)
    /* Nor in what the home tenant's own staff read: its owner's /audit-log. */
    const homeLog = await inject('GET', '/audit-log?pageSize=200', await harness.token('owner'))
    expect(homeLog.statusCode, homeLog.body).toBe(200)
    expect(homeLog.body).not.toContain(department._id)
  })

  it('resolves the target org by lookup when the payload is a summary rather than a row', async () => {
    const principal: Principal = {
      userId: '01JUSERSUPERADMINXXXXXXXXX',
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      role: 'superadmin',
      scope: 'platform',
    }
    const requestId = `def010-summary-${Date.now()}`
    await withTenant(harness.handle.db, principal, (tx) =>
      writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'customer',
        entityId: neighbour.customerId,
        after: { event: 'summary-only payload' },
        requestId,
      }),
    )
    const [row] = await auditRowsFor(requestId)
    expect(row?.org_id).toBe(SEED.otherOrgId)
  })

  it('still files a tenant actor’s write under its own org', async () => {
    const owner = await harness.token('owner')
    const created = await inject('POST', '/admin/departments', owner, { name: 'Home Detailing' })
    expect(created.statusCode, created.body).toBe(201)
    const [row] = await auditRowsFor(created.headers['x-request-id'] as string)
    expect(row).toMatchObject({ org_id: SEED.orgId, branch_id: SEED.mainBranchId, action: 'create' })
  })

  it('refuses to pair another tenant’s branch with the home org on staff creation', async () => {
    const response = await inject('POST', '/admin/staff', await superadmin(), {
      name: 'Cross Tenant',
      email: `cross-tenant-${Date.now()}@salisauto.sa`,
      role: 'parts',
      mode: 'direct',
      branchId: SEED.otherBranchId,
    })
    expect(response.statusCode, response.body).toBe(400)
    expect(response.json().error.field).toBe('branchId')
  })
})

describe('customer portal grant is pinned to the caller’s org', () => {
  /* No route lets a superadmin reach this today (it holds customers:v, the
   * route needs e), so the service is called directly: were the grant ever
   * opened to it, another tenant's customer must not be paired with a login
   * stamped with the home org. */
  it('refuses another tenant’s customer for a platform principal', async () => {
    const principal: Principal = {
      userId: '01JUSERSUPERADMINXXXXXXXXX',
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      role: 'superadmin',
      scope: 'platform',
    }
    await expect(
      harness.app.auth.service.grantCustomerPortalAccess(principal, neighbour.customerId, {}),
    ).rejects.toThrow('That customer does not exist.')
  })
})

describe('a superadmin can pin a branch list to its own org', () => {
  /* AdvancedSettings' "Settings for" picker asks for filter[orgId] = the
   * signed-in org (A6 minor). Without it a platform principal's branch list
   * is every tenant's. */
  it('narrows GET /branches to one org with filter[orgId]', async () => {
    const bearer = await superadmin()
    const all = await inject('GET', '/branches?pageSize=200', bearer)
    expect(all.statusCode, all.body).toBe(200)
    const allIds = (all.json() as { rows: { _id: string }[] }).rows.map((row) => row._id)
    expect(allIds).toContain(SEED.otherBranchId)

    const pinned = await inject('GET', `/branches?pageSize=200&filter[orgId]=${SEED.orgId}`, bearer)
    expect(pinned.statusCode, pinned.body).toBe(200)
    const pinnedIds = (pinned.json() as { rows: { _id: string }[] }).rows.map((row) => row._id)
    expect(pinnedIds).toContain(SEED.mainBranchId)
    expect(pinnedIds).not.toContain(SEED.otherBranchId)
  })
})

describe('superadmin reads through tenant endpoints are audited', () => {
  it('records a detail read in the owning org’s log only', async () => {
    const response = await inject('GET', `/customers/${neighbour.customerId}`, await superadmin())
    expect(response.statusCode, response.body).toBe(200)

    const rows = await auditRowsFor(response.headers['x-request-id'] as string)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      org_id: SEED.otherOrgId,
      action: 'read',
      entity: 'customer',
      entity_id: neighbour.customerId,
      actor_role: 'superadmin',
    })
    expect(rows[0]?.after).toMatchObject({ route: 'GET /api/v1/customers/:id' })
  })

  it('splits a cross-tenant list into one read per org, each carrying only its own ids', async () => {
    const response = await inject('GET', '/customers?pageSize=200', await superadmin())
    expect(response.statusCode, response.body).toBe(200)

    const rows = await auditRowsFor(response.headers['x-request-id'] as string)
    const byOrg = new Map(rows.map((row) => [row.org_id, row]))
    expect(rows.every((row) => row.action === 'read' && row.entity === 'customer')).toBe(true)

    const theirs = byOrg.get(SEED.otherOrgId)
    const ours = byOrg.get(SEED.orgId)
    expect(theirs?.after?.ids).toContain(neighbour.customerId)
    expect(theirs?.after?.ids).not.toContain(home.customerId)
    expect(ours?.after?.ids).toContain(home.customerId)
    expect(ours?.after?.ids).not.toContain(neighbour.customerId)
  })

  it('attributes a custom sub-resource read by its record’s owner', async () => {
    const response = await inject('GET', `/invoices/${neighbour.invoiceId}/lines`, await superadmin())
    expect(response.statusCode, response.body).toBe(200)
    const rows = await auditRowsFor(response.headers['x-request-id'] as string)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      org_id: SEED.otherOrgId,
      action: 'read',
      entity: 'invoice',
      entity_id: neighbour.invoiceId,
    })
  })

  it('files an aggregate read under the actor’s org with no other tenant’s identifiers', async () => {
    const response = await inject('GET', '/invoices/summary', await superadmin())
    expect(response.statusCode, response.body).toBe(200)
    const rows = await auditRowsFor(response.headers['x-request-id'] as string)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ org_id: SEED.orgId, action: 'read', entity_id: null })
    expect(rows[0]?.after).toMatchObject({ attribution: 'actor_org', route: 'GET /api/v1/invoices/summary' })
  })

  it('splits a cross-tenant export into one export row per org and adds no duplicate read', async () => {
    const response = await inject('GET', '/customers/export', await superadmin())
    /* superadmin holds customers:v only — no export. The refusal writes nothing. */
    expect(response.statusCode).toBe(403)
    expect(await auditRowsFor(response.headers['x-request-id'] as string)).toHaveLength(0)

    /* `notifications` is on the dashboard module, where superadmin holds `x`. */
    const exported = await inject('GET', '/notifications/export', await superadmin())
    expect(exported.statusCode, exported.body).toBe(200)
    const rows = await auditRowsFor(exported.headers['x-request-id'] as string)
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((row) => row.action === 'export')).toBe(true)
    expect(new Set(rows.map((row) => row.org_id)).size).toBe(rows.length)
  })

  it('records the query parameter names, never their values', async () => {
    const needle = 'Zz-def010-needle'
    const response = await inject('GET', `/customers?pageSize=200&q=${encodeURIComponent('a')}&sort=name`, await superadmin())
    expect(response.statusCode, response.body).toBe(200)
    const rows = await auditRowsFor(response.headers['x-request-id'] as string)
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.after?.queryKeys).toEqual(['pageSize', 'q', 'sort'])
      expect(row.after).not.toHaveProperty('query')
    }
    /* An aggregate's actor-org row carries names only, too. */
    const summary = await inject('GET', `/invoices/summary?q=${needle}`, await superadmin())
    const [aggregate] = await auditRowsFor(summary.headers['x-request-id'] as string)
    expect(JSON.stringify(aggregate)).not.toContain(needle)
  })

  it('audits HEAD like GET, since it runs the same handler', async () => {
    const response = await harness.app.inject({
      method: 'HEAD',
      url: `/api/v1/customers/${neighbour.customerId}`,
      headers: { authorization: `Bearer ${await superadmin()}` },
    })
    expect(response.statusCode).toBe(200)
    const rows = await auditRowsFor(response.headers['x-request-id'] as string)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ org_id: SEED.otherOrgId, action: 'read', entity_id: neighbour.customerId })
  })

  it('files a read by a business code several tenants share with each of them, not a guess', async () => {
    const shared = `INV-DEF010-${Date.now()}`
    let homeInvoiceId = ''
    let homeInvoiceCode = ''
    await withAuthPlane(harness.handle.db, async (tx) => {
      const [own] = await tx
        .select({ id: invoices.id, code: invoices.code })
        .from(invoices)
        .where(eq(invoices.orgId, SEED.orgId))
        .limit(1)
      homeInvoiceId = own?.id ?? ''
      homeInvoiceCode = own?.code ?? ''
      await tx.update(invoices).set({ code: shared }).where(eq(invoices.id, homeInvoiceId))
      await tx.update(invoices).set({ code: shared }).where(eq(invoices.id, neighbour.invoiceId))
    })
    expect(homeInvoiceId).not.toBe('')
    try {
      const response = await inject('GET', `/invoices/${shared}/lines`, await superadmin())
      expect(response.statusCode, response.body).toBe(200)
      const rows = await auditRowsFor(response.headers['x-request-id'] as string)
      expect(rows.map((row) => row.org_id).sort()).toEqual([SEED.orgId, SEED.otherOrgId].sort())
      expect(rows.every((row) => row.after?.attribution === 'ambiguous_code')).toBe(true)
      /* The id always names exactly one owner. */
      const byId = await inject('GET', `/invoices/${neighbour.invoiceId}/lines`, await superadmin())
      const [one, ...rest] = await auditRowsFor(byId.headers['x-request-id'] as string)
      expect(rest).toHaveLength(0)
      expect(one?.org_id).toBe(SEED.otherOrgId)
    } finally {
      await withAuthPlane(harness.handle.db, async (tx) => {
        await tx.update(invoices).set({ code: neighbour.invoiceCode }).where(eq(invoices.id, neighbour.invoiceId))
        await tx.update(invoices).set({ code: homeInvoiceCode }).where(eq(invoices.id, homeInvoiceId))
      })
    }
  })

  it('does not audit a tenant principal’s ordinary reads', async () => {
    const response = await inject('GET', `/customers/${home.customerId}`, await harness.token('owner'))
    expect(response.statusCode, response.body).toBe(200)
    expect(await auditRowsFor(response.headers['x-request-id'] as string)).toHaveLength(0)
  })

  it('does not audit a refused or missing platform read', async () => {
    const response = await inject('GET', '/customers/01JNOSUCHCUSTOMERXXXXXXXXX', await superadmin())
    expect(response.statusCode).toBe(404)
    expect(await auditRowsFor(response.headers['x-request-id'] as string)).toHaveLength(0)
  })
})

describe('the target org can see the platform operator’s acts on its data', () => {
  it('shows up in the neighbour owner’s GET /audit-log', async () => {
    const read = await inject('GET', `/customers/${neighbour.customerId}`, await superadmin())
    expect(read.statusCode).toBe(200)
    const neighbourOwner = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const log = await inject('GET', '/audit-log?pageSize=50', neighbourOwner)
    expect(log.statusCode, log.body).toBe(200)
    const body = JSON.stringify(log.json())
    expect(body).toContain(neighbour.customerId)
    expect(body).toContain('superadmin')
  })
})

/* Guard for the lookup: every entity the platform-read hook can name resolves
 * to a tenant, so a record read is never silently mis-filed. */
describe('entity lookup', () => {
  it('finds the owner of a record by id and by business code', async () => {
    const { lookupEntityTenant } = await import('../src/audit/target')
    await withAuthPlane(harness.handle.db, async (tx) => {
      expect(await lookupEntityTenant(tx, 'invoice', neighbour.invoiceId)).toMatchObject({
        orgId: SEED.otherOrgId,
      })
      expect(await lookupEntityTenant(tx, 'invoice', neighbour.invoiceCode)).toMatchObject({
        orgId: SEED.otherOrgId,
      })
      expect(await lookupEntityTenant(tx, 'organization', SEED.otherOrgId)).toEqual({
        orgId: SEED.otherOrgId,
        branchId: null,
      })
      expect(await lookupEntityTenant(tx, 'no_such_entity', neighbour.invoiceId)).toBeNull()
    })
  })
})
