/** The supplier portal's own data (BLK-013 wave 2, pack AE), and the
 *  `external` scope that until 0032 narrowed a supplier by branch and by
 *  nothing else.
 *
 *  Before this, a supplier login holding `procurement: v` read every purchase
 *  order, requisition and competing network quotation in its branch — the
 *  "own-scope filtering is handled server-side" comment on `SupplierPortal.tsx`
 *  described something that did not exist. `r_external`
 *  (`drizzle/0059_portal_scopes.sql`) now narrows a supplier to the supplier
 *  its login *is* (`users.supplier_id` → `app_supplier()`), and denies every
 *  other table by default. This file proves it with a second supplier of the
 *  same workshop — the neighbour a cross-tenant test cannot stand in for — and
 *  checks the deny-by-default structurally, so a table a later migration adds
 *  without deciding what a supplier may see fails here.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { purchaseOrderLines, purchaseOrders, suppliers, users } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

const aljazira = { userId: '', supplierId: '', sentPoId: '', draftPoId: ulid() }
const gulf = { userId: ulid(), supplierId: '', poId: ulid() }
const unlinkedUserId = ulid()

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

async function supplierIdOf(code: string): Promise<string> {
  const [row] = await asPlatform((tx) =>
    tx.select({ id: suppliers.id }).from(suppliers)
      .where(and(eq(suppliers.orgId, SEED.orgId), eq(suppliers.code, code))).limit(1),
  )
  if (!row) throw new Error(`no seeded supplier ${code}`)
  return row.id
}

async function purchaseOrder(id: string, code: string, supplierId: string, supplierName: string, status: string) {
  await asPlatform(async (tx) => {
    await tx.insert(purchaseOrders).values({
      id, orgId: SEED.orgId, branchId: SEED.mainBranchId, code, supplierId, supplierName, status,
      subtotalHalalas: 10000, taxHalalas: 1500, totalHalalas: 11500,
    })
    await tx.insert(purchaseOrderLines).values({
      id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, purchaseOrderId: id,
      description: 'Portal test line', qty: 4, unitPriceHalalas: 2500,
    })
  })
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  aljazira.supplierId = await supplierIdOf('SUP-0001')
  gulf.supplierId = await supplierIdOf('SUP-0002')
  const [login] = await asPlatform((tx) =>
    tx.select({ id: users.id, supplierId: users.supplierId }).from(users).where(eq(users.email, 'supplier@aljazira.sa')).limit(1),
  )
  if (login?.supplierId !== aljazira.supplierId) throw new Error('the seed does not link the supplier login to SUP-0001')
  aljazira.userId = login.id

  const [seededPo] = await asPlatform((tx) =>
    tx.select({ id: purchaseOrders.id }).from(purchaseOrders).where(eq(purchaseOrders.code, 'PO-0001')).limit(1),
  )
  aljazira.sentPoId = seededPo!.id

  await asPlatform((tx) =>
    tx.insert(users).values([
      { id: gulf.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, email: 'orders.portal@gulfspare.sa', name: 'Gulf Spare', role: 'supplier', supplierId: gulf.supplierId },
      { id: unlinkedUserId, orgId: SEED.orgId, branchId: SEED.mainBranchId, email: 'nobody.portal@supplier.sa', name: 'Unlinked', role: 'supplier' },
    ]),
  )
  await purchaseOrder(gulf.poId, 'PO-PORTAL-G', gulf.supplierId, 'Gulf Spare Co.', 'sent')
  await purchaseOrder(aljazira.draftPoId, 'PO-PORTAL-D', aljazira.supplierId, 'Al Jazira Auto Parts', 'draft')
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const asAljazira = () => harness.token('supplier', { sub: aljazira.userId })
const asGulf = () => harness.token('supplier', { sub: gulf.userId })
const asUnlinked = () => harness.token('supplier', { sub: unlinkedUserId })
const asNeighbour = () => harness.token('supplier', { sub: aljazira.userId, orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

function externalPrincipal(userId: string): Principal {
  return { userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'supplier', scope: 'external' }
}

interface Overview {
  supplier: { id: string; code: string } | null
  purchaseOrders: Array<{ id: string; code: string; status: string; totalHalalas: number; lines: number }>
  ordersByStatus: Array<{ status: string; orders: number; totalHalalas: number }>
  openRequests: Array<{ code: string; addressedToYou: boolean }>
  quotations: Array<{ code: string; unitPriceHalalas: number }>
}

describe('who may call the supplier portal', () => {
  it('refuses staff who hold the portal module but are not a supplier', async () => {
    for (const role of ['owner', 'manager', 'parts', 'procurement'] as const) {
      expect((await call('GET', '/portal/supplier/overview', await harness.token(role))).statusCode, role).toBe(403)
    }
  })

  it('refuses staff-only roles and the other portals', async () => {
    for (const role of ['accountant', 'hr', 'technician', 'customer'] as const) {
      expect((await call('GET', '/portal/supplier/overview', await harness.token(role))).statusCode, role).toBe(403)
    }
  })
})

describe('a supplier sees its own business and nobody else’s', () => {
  it('reads its own directory row and the orders sent to it', async () => {
    const body = (await call('GET', '/portal/supplier/overview', await asAljazira())).json() as Overview
    expect(body.supplier?.id).toBe(aljazira.supplierId)
    const codes = body.purchaseOrders.map((o) => o.code)
    expect(codes).toContain('PO-0001')
    expect(codes).not.toContain('PO-PORTAL-G')
    /* A draft is the workshop's own paperwork until it is sent. */
    expect(codes).not.toContain('PO-PORTAL-D')
    const po = body.purchaseOrders.find((o) => o.code === 'PO-0001')!
    expect(po.lines).toBe(2)
    /* The status totals are the server's, over the same visible rows. */
    const total = body.ordersByStatus.reduce((sum, s) => sum + s.totalHalalas, 0)
    expect(total).toBe(body.purchaseOrders.reduce((sum, o) => sum + o.totalHalalas, 0))
  })

  it('shows the other supplier of the same workshop only its own order', async () => {
    const body = (await call('GET', '/portal/supplier/overview', await asGulf())).json() as Overview
    expect(body.supplier?.id).toBe(gulf.supplierId)
    expect(body.purchaseOrders.map((o) => o.code)).toEqual(['PO-PORTAL-G'])
  })

  it('never shows a competitor’s quotation, but does show a broadcast request to quote on', async () => {
    const mine = (await call('GET', '/portal/supplier/overview', await asAljazira())).json() as Overview
    const theirs = (await call('GET', '/portal/supplier/overview', await asGulf())).json() as Overview
    const mineCodes = new Set(mine.quotations.map((q) => q.code))
    for (const quote of theirs.quotations) expect(mineCodes.has(quote.code)).toBe(false)
    /* NRQ-0003 was broadcast to the whole network and is still open. */
    expect(mine.openRequests.map((r) => r.code)).toContain('NRQ-0003')
    expect(theirs.openRequests.map((r) => r.code)).toContain('NRQ-0003')
  })

  it('is narrowed on the generic collections too — the same policy, not the route', async () => {
    const bearer = await asAljazira()
    const orders = (await call('GET', '/procurement/purchase-orders', bearer)).json() as { rows: Array<{ _id: string }> }
    const ids = orders.rows.map((r) => r._id)
    expect(ids).toContain(aljazira.sentPoId)
    expect(ids).not.toContain(gulf.poId)
    /* By id: 404, never 403 — a 403 would confirm Gulf's order exists. */
    expect((await call('GET', `/procurement/purchase-orders/${gulf.poId}`, bearer)).statusCode).toBe(404)
    /* Requisitions are the workshop's internal budget; a supplier sees none. */
    const reqs = (await call('GET', '/procurement/requisitions', bearer)).json() as { rows: unknown[] }
    expect(reqs.rows).toHaveLength(0)
  })

  it('narrows by RLS alone, with no predicate naming the supplier', async () => {
    const counts = async (userId: string) => {
      const [row] = (await withTenant(harness.handle.db, externalPrincipal(userId), (tx) =>
        tx.execute(sql`select
            (select count(*)::int from suppliers) as suppliers,
            (select count(*)::int from purchase_orders) as orders,
            (select count(*)::int from customers) as customers,
            (select count(*)::int from employees) as employees,
            (select count(*)::int from users) as users`),
      )) as unknown as { suppliers: number; orders: number; customers: number; employees: number; users: number }[]
      return row!
    }
    expect(await counts(aljazira.userId)).toEqual({ suppliers: 1, orders: 1, customers: 0, employees: 0, users: 1 })
    expect(await counts(gulf.userId)).toEqual({ suppliers: 1, orders: 1, customers: 0, employees: 0, users: 1 })
    expect(await counts(unlinkedUserId)).toEqual({ suppliers: 0, orders: 0, customers: 0, employees: 0, users: 1 })
  })

  it('shows an unlinked supplier login an empty portal, never a full one', async () => {
    const body = (await call('GET', '/portal/supplier/overview', await asUnlinked())).json() as Overview
    expect(body.supplier).toBeNull()
    expect(body.purchaseOrders).toHaveLength(0)
    expect(body.quotations).toHaveLength(0)
  })

  it('shows another organization’s supplier nothing at all', async () => {
    const body = (await call('GET', '/portal/supplier/overview', await asNeighbour())).json() as Overview
    expect(body.supplier).toBeNull()
    expect(body.purchaseOrders).toHaveLength(0)
    expect(body.openRequests).toHaveLength(0)
    expect(body.quotations).toHaveLength(0)
  })
})

describe('the deny-by-default rule itself', () => {
  const plumbing = ['audit_log', 'idempotency_keys', 'organizations']

  it('covers every table row-level security is enabled on', async () => {
    const rows = (await asPlatform((tx) =>
      tx.execute(sql`
        select c.relname as table_name
          from pg_class c
          join pg_namespace n on n.oid = c.relnamespace
         where c.relrowsecurity
           and c.relkind = 'r'
           and n.nspname = current_schema()
           and not exists (
             select 1 from pg_policy p where p.polrelid = c.oid and p.polname = 'r_external')
         order by 1`),
    )) as unknown as { table_name: string }[]
    /* A table here is one a supplier principal is not narrowed on. */
    expect(rows.map((r) => r.table_name)).toEqual(plumbing.slice().sort())
  })
})
