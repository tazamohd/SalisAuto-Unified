/** Endpoint coverage — the `inventory`-module collections' generic routes.
 *
 *  Reorder rules (the bulk pair), warehouse zones (DELETE), workshop tools
 *  (DELETE and the bulk pair) and the read-only tool checkout log (detail and
 *  export). The rules behind them — one live rule per part, the zone
 *  lifecycle, checkout/return writing the log — are pinned by
 *  reorder-procurement, warehouse-zones and admin-remainder; this file pins the
 *  uniform routes nothing else exercised.
 *
 *  Grants (`packages/contract/src/rbac.ts`, module `inventory`): owner, manager
 *  and parts `vcedax`, procurement `vcex`, accountant `vx`, advisor and
 *  technician `v`, frontdesk/hr/qc nothing. So procurement edits but cannot
 *  delete, accountant exports but cannot edit, advisor reads but cannot
 *  export. Another organization's row is a 404, never a 403.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
type Json = Record<string, unknown>

const tok = (role: RoleId) => h.token(role)
const foreignOwner = () => h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function created(res: Awaited<ReturnType<typeof call>>): Promise<Json> {
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Json
}

async function q<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(h.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function deletedAt(table: string, id: string): Promise<string | null> {
  const rows = await q<{ deleted_at: string | null }>(sql`select deleted_at from ${sql.identifier(table)} where id = ${id}`)
  expect(rows.length).toBe(1)
  return rows[0]!.deleted_at
}

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

/* ================================================================ reorder rules */

describe('reorder rules — the bulk pair', () => {
  /** Live parts of this tenant that carry no live rule yet (one rule per part). */
  async function freeParts(n: number): Promise<string[]> {
    const rows = await q<{ id: string }>(sql`
      select p.id from parts p
       where p.org_id = ${SEED.orgId} and p.deleted_at is null
         and not exists (select 1 from reorder_rules r where r.part_id = p.id and r.deleted_at is null)
       order by p.id limit ${n}`)
    expect(rows.length).toBe(n)
    return rows.map((r) => r.id)
  }

  async function rule(bearer: string, partId: string): Promise<Json> {
    return created(await call('POST', '/reorder-rules', bearer, { partId, reorderPoint: 5, reorderQty: 10 }))
  }

  it('POST /reorder-rules/bulk-update patches every rule, deriving pausedAt; 400/403/404 refusals', async () => {
    const parts = await tok('parts')
    const [pa, pb] = await freeParts(2)
    const a = await rule(parts, pa!)
    const b = await rule(parts, pb!)
    /* procurement holds `e` on inventory. */
    const res = await call('POST', '/reorder-rules/bulk-update', await tok('procurement'), {
      ids: [a._id, b._id],
      patch: { reorderQty: 24, status: 'paused' },
    })
    expect(res.statusCode, res.body).toBe(200)
    for (const row of [a, b]) {
      const read = (await call('GET', `/reorder-rules/${String(row._id)}`, parts)).json() as Json
      expect(read).toMatchObject({ reorderQty: 24, status: 'paused' })
      expect(typeof read.pausedAt).toBe('string')
    }

    expect((await call('POST', '/reorder-rules/bulk-update', parts, { ids: [a._id], patch: { reorderQty: 0 } })).statusCode).toBe(400)
    expect((await call('POST', '/reorder-rules/bulk-update', parts, { ids: [], patch: { reorderQty: 3 } })).statusCode).toBe(400)
    expect((await call('POST', '/reorder-rules/bulk-update', await tok('technician'), { ids: [a._id], patch: { reorderQty: 3 } })).statusCode).toBe(403)
    expect((await call('POST', '/reorder-rules/bulk-update', await foreignOwner(), { ids: [a._id], patch: { reorderQty: 3 } })).statusCode).toBe(404)
    expect(((await call('GET', `/reorder-rules/${String(a._id)}`, parts)).json() as Json).reorderQty).toBe(24)
  })

  it('POST /reorder-rules/bulk-delete soft-deletes for parts; procurement (no d) 403; another tenant 404', async () => {
    const parts = await tok('parts')
    const [pa] = await freeParts(1)
    const a = await rule(parts, pa!)
    expect((await call('POST', '/reorder-rules/bulk-delete', parts, { ids: [12] })).statusCode).toBe(400)
    expect((await call('POST', '/reorder-rules/bulk-delete', await tok('procurement'), { ids: [a._id] })).statusCode).toBe(403)
    expect((await call('POST', '/reorder-rules/bulk-delete', await foreignOwner(), { ids: [a._id] })).statusCode).toBe(404)
    expect(await deletedAt('reorder_rules', String(a._id))).toBeNull()
    const res = await call('POST', '/reorder-rules/bulk-delete', parts, { ids: [a._id] })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({ deleted: 1 })
    expect(await deletedAt('reorder_rules', String(a._id))).not.toBeNull()
    /* The part is free again: a new live rule may be written for it. */
    await rule(parts, pa!)
  })
})

/* ================================================================ warehouse zones */

describe('DELETE /warehouse-zones/:id', () => {
  it('soft-deletes a zone for parts (by code); procurement 403; another tenant 404', async () => {
    const parts = await tok('parts')
    const zone = await created(await call('POST', '/warehouse-zones', parts, { name: 'Coverage overflow bay', capacityUnits: 40 }))
    const code = String(zone.code)
    expect((await call('DELETE', `/warehouse-zones/${code}`, await tok('procurement'))).statusCode).toBe(403)
    expect((await call('DELETE', `/warehouse-zones/${String(zone._id)}`, await foreignOwner())).statusCode).toBe(404)
    expect(await deletedAt('warehouse_zones', String(zone._id))).toBeNull()

    const res = await call('DELETE', `/warehouse-zones/${code}`, parts)
    expect(res.statusCode, res.body).toBe(204)
    expect(await deletedAt('warehouse_zones', String(zone._id))).not.toBeNull()
    expect((await call('GET', `/warehouse-zones/${code}`, parts)).statusCode).toBe(404)
  })
})

/* ================================================================ workshop tools */

describe('workshop tools — DELETE and the bulk pair', () => {
  async function tool(bearer: string, name: string): Promise<Json> {
    return created(await call('POST', '/workshop-tools', bearer, { name, category: 'hand' }))
  }

  it('DELETE /workshop-tools/:id soft-deletes for a manager; procurement 403; another tenant 404', async () => {
    const t = await tool(await tok('parts'), 'Coverage delete socket set')
    expect((await call('DELETE', `/workshop-tools/${String(t._id)}`, await tok('procurement'))).statusCode).toBe(403)
    expect((await call('DELETE', `/workshop-tools/${String(t._id)}`, await foreignOwner())).statusCode).toBe(404)
    const manager = await tok('manager')
    expect((await call('DELETE', `/workshop-tools/${String(t.code)}`, manager)).statusCode).toBe(204)
    expect(await deletedAt('workshop_tools', String(t._id))).not.toBeNull()
    expect((await call('GET', `/workshop-tools/${String(t._id)}`, manager)).statusCode).toBe(404)
  })

  it('POST /workshop-tools/bulk-update patches the set; strict schema 400s an unknown key; 403/404 refusals', async () => {
    const parts = await tok('parts')
    const a = await tool(parts, 'Coverage bulk spanner A')
    const b = await tool(parts, 'Coverage bulk spanner B')
    const res = await call('POST', '/workshop-tools/bulk-update', parts, { ids: [a._id, b._id], patch: { status: 'maintenance', location: 'Cage 2' } })
    expect(res.statusCode, res.body).toBe(200)
    for (const row of [a, b]) {
      const read = (await call('GET', `/workshop-tools/${String(row._id)}`, parts)).json() as Json
      expect(read).toMatchObject({ status: 'maintenance', location: 'Cage 2' })
    }
    /* `checked_out` is reachable only through the checkout route. */
    expect((await call('POST', '/workshop-tools/bulk-update', parts, { ids: [a._id], patch: { status: 'checked_out' } })).statusCode).toBe(400)
    expect((await call('POST', '/workshop-tools/bulk-update', parts, { ids: [a._id], patch: { holderTechnicianId: a._id } })).statusCode).toBe(400)
    expect((await call('POST', '/workshop-tools/bulk-update', await tok('advisor'), { ids: [a._id], patch: { location: 'x' } })).statusCode).toBe(403)
    expect((await call('POST', '/workshop-tools/bulk-update', await foreignOwner(), { ids: [a._id], patch: { location: 'x' } })).statusCode).toBe(404)
    expect(((await call('GET', `/workshop-tools/${String(a._id)}`, parts)).json() as Json).location).toBe('Cage 2')
  })

  it('POST /workshop-tools/bulk-delete soft-deletes the set for parts; refusals write nothing', async () => {
    const parts = await tok('parts')
    const a = await tool(parts, 'Coverage bulk delete hammer A')
    const b = await tool(parts, 'Coverage bulk delete hammer B')
    expect((await call('POST', '/workshop-tools/bulk-delete', parts, {})).statusCode).toBe(400)
    expect((await call('POST', '/workshop-tools/bulk-delete', await tok('accountant'), { ids: [a._id] })).statusCode).toBe(403)
    expect((await call('POST', '/workshop-tools/bulk-delete', await foreignOwner(), { ids: [a._id, b._id] })).statusCode).toBe(404)
    expect(await deletedAt('workshop_tools', String(a._id))).toBeNull()
    const res = await call('POST', '/workshop-tools/bulk-delete', parts, { ids: [a._id, b._id] })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({ deleted: 2 })
    expect(await deletedAt('workshop_tools', String(b._id))).not.toBeNull()
  })
})

/* ================================================================ tool checkout log */

describe('workshop tool checkouts — detail and export', () => {
  let checkoutId = ''
  let toolCode = ''
  let techId = ''

  beforeAll(async () => {
    const [tech] = await q<{ id: string }>(
      sql`select id from technicians where org_id = ${SEED.orgId} and deleted_at is null order by id limit 1`,
    )
    techId = tech!.id
    const parts = await tok('parts')
    const t = await created(await call('POST', '/workshop-tools', parts, { name: 'Coverage diagnostic scanner', category: 'diagnostic' }))
    toolCode = String(t.code)
    const out = await call('POST', `/workshop-tools/${String(t._id)}/checkout`, parts, { technicianId: techId, note: 'Coverage loan' })
    expect(out.statusCode, out.body).toBe(200)
    const log = (await call('GET', `/workshop-tool-checkouts?filter[toolId]=${String(t._id)}`, parts)).json() as { rows: Json[] }
    expect(log.rows).toHaveLength(1)
    checkoutId = String(log.rows[0]!._id)
  })

  it('GET /workshop-tool-checkouts/:id reads one log row; frontdesk 403; another tenant 404', async () => {
    const res = await call('GET', `/workshop-tool-checkouts/${checkoutId}`, await tok('advisor'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ _id: checkoutId, toolCode, action: 'checkout', technicianId: techId, note: 'Coverage loan' })
    expect((await call('GET', `/workshop-tool-checkouts/${checkoutId}`, await tok('frontdesk'))).statusCode).toBe(403)
    expect((await call('GET', `/workshop-tool-checkouts/${checkoutId}`, await foreignOwner())).statusCode).toBe(404)
  })

  it('GET /workshop-tool-checkouts/export serves CSV to the accountant (vx); advisor (v without x) 403', async () => {
    const res = await call('GET', '/workshop-tool-checkouts/export', await tok('accountant'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.headers['content-type']).toMatch(/^text\/csv/)
    expect(res.headers['content-disposition']).toMatch(/workshop_tool_checkout-\d{4}-\d{2}-\d{2}\.csv/)
    expect(res.body).toContain(toolCode)
    expect(res.body).toContain('Coverage loan')
    expect((await call('GET', '/workshop-tool-checkouts/export', await tok('advisor'))).statusCode).toBe(403)
    const foreign = await call('GET', '/workshop-tool-checkouts/export', await foreignOwner())
    expect(foreign.statusCode).toBe(200)
    expect(foreign.body).not.toContain(toolCode)
  })

  it('the log is read-only through the router: no write routes are served', async () => {
    const parts = await tok('parts')
    const patch = await call('PATCH', `/workshop-tool-checkouts/${checkoutId}`, parts, { note: 'tampered' })
    expect(patch.statusCode).toBe(404)
    expect(((await call('GET', `/workshop-tool-checkouts/${checkoutId}`, parts)).json() as Json).note).toBe('Coverage loan')
  })
})
