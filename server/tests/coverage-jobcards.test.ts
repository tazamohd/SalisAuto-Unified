/** Endpoint coverage — the `jobcards`-module collections' generic routes.
 *
 *  Job cards (delete and the bulk pair), delivery sign-offs (the list),
 *  inspection media (the generic POST that must refuse every body), and the
 *  three towing registers. `towing.test.ts` owns the towing *rules* — the
 *  request lifecycle, coordinates, the summary; this file owns the uniform
 *  routes those registers inherit and that nothing else exercised.
 *
 *  Grants (`packages/contract/src/rbac.ts`, module `jobcards`): owner and
 *  manager `vcedax`, advisor `vcea`, technician `ve`, qc `va`, frontdesk `vce`
 *  (the role-handoff audit of 23 Nov 2026 added `e` so reception can complete
 *  check-in), accountant `vx`, hr nothing. So advisor creates but cannot delete
 *  or export, accountant may export but not edit — accountant is now this
 *  file's "no e" case where frontdesk used to be — and hr sees nothing.
 *  Another organization's row is a 404, never a 403.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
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

/* ================================================================ job cards */

describe('job cards — DELETE and the bulk pair', () => {
  async function openJob(bearer: string, customerName: string): Promise<Json> {
    return created(
      await call('POST', '/jobs', bearer, { customerName, vehicleLabel: 'Toyota Hilux 2020', service: 'maintenance' }),
    )
  }

  it('DELETE /jobs/:id soft-deletes for a manager; advisor (no d) 403; another tenant 404', async () => {
    const manager = await tok('manager')
    const job = await openJob(await tok('advisor'), 'Coverage Delete')
    expect((await call('DELETE', `/jobs/${String(job._id)}`, await tok('advisor'))).statusCode).toBe(403)
    expect((await call('DELETE', `/jobs/${String(job._id)}`, await foreignOwner())).statusCode).toBe(404)
    expect(await deletedAt('job_cards', String(job._id))).toBeNull()

    /* Addressed by the board code — the collection's codeColumn. */
    const res = await call('DELETE', `/jobs/${String(job.id)}`, manager)
    expect(res.statusCode, res.body).toBe(204)
    expect(await deletedAt('job_cards', String(job._id))).not.toBeNull()
    expect((await call('GET', `/jobs/${String(job._id)}`, manager)).statusCode).toBe(404)
    /* A second delete finds nothing live to remove. */
    expect((await call('DELETE', `/jobs/${String(job._id)}`, manager)).statusCode).toBe(404)
  })

  it('POST /jobs/bulk-update edits each card but never moves its stage; 400/403/404 refusals', async () => {
    const advisor = await tok('advisor')
    const a = await openJob(advisor, 'Coverage Bulk A')
    const b = await openJob(advisor, 'Coverage Bulk B')
    const res = await call('POST', '/jobs/bulk-update', advisor, {
      ids: [a._id, b._id],
      /* `stage` is not in jobCardUpdate: stripped, not obeyed — the
       * stage machine is reached only through POST /jobs/:id/transition. */
      patch: { priority: 'urgent', stage: 'delivery' },
    })
    expect(res.statusCode, res.body).toBe(200)
    const rows = (res.json() as { rows: Json[] }).rows
    expect(rows.map((r) => r.pr)).toEqual(['urgent', 'urgent'])
    for (const job of [a, b]) {
      const read = (await call('GET', `/jobs/${String(job._id)}`, advisor)).json() as Json
      expect(read.pr).toBe('urgent')
      expect(read.stage).toBe('checkin')
    }

    expect((await call('POST', '/jobs/bulk-update', advisor, { ids: [a._id], patch: 'urgent' })).statusCode).toBe(400)
    expect((await call('POST', '/jobs/bulk-update', advisor, { ids: [a._id], patch: { priority: 'whenever' } })).statusCode).toBe(400)
    expect((await call('POST', '/jobs/bulk-update', await tok('accountant'), { ids: [a._id], patch: { priority: 'low' } })).statusCode).toBe(403)
    expect((await call('POST', '/jobs/bulk-update', await foreignOwner(), { ids: [a._id], patch: { priority: 'low' } })).statusCode).toBe(404)
    expect(((await call('GET', `/jobs/${String(a._id)}`, advisor)).json() as Json).pr).toBe('urgent')
  })

  it('POST /jobs/bulk-delete soft-deletes the set for an owner; 400/403/404 refusals write nothing', async () => {
    const owner = await tok('owner')
    const a = await openJob(owner, 'Coverage Bulk Delete A')
    const b = await openJob(owner, 'Coverage Bulk Delete B')
    expect((await call('POST', '/jobs/bulk-delete', owner, { ids: [] })).statusCode).toBe(400)
    expect((await call('POST', '/jobs/bulk-delete', await tok('technician'), { ids: [a._id] })).statusCode).toBe(403)
    /* One foreign id in the set rolls the whole request back. */
    expect((await call('POST', '/jobs/bulk-delete', await foreignOwner(), { ids: [a._id, b._id] })).statusCode).toBe(404)
    expect(await deletedAt('job_cards', String(a._id))).toBeNull()

    const res = await call('POST', '/jobs/bulk-delete', owner, { ids: [a._id, b._id] })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({ deleted: 2 })
    expect(await deletedAt('job_cards', String(a._id))).not.toBeNull()
    expect(await deletedAt('job_cards', String(b._id))).not.toBeNull()
  })
})

/* ================================================================ delivery sign-offs */

describe('GET /delivery-signoffs', () => {
  let signoffId = ''
  let jobId = ''

  beforeAll(async () => {
    /* Rows are born only from the multipart signature route; the list is what
     * is under test here, so one row is written directly, the way
     * inspection-findings.test.ts arranges rows no JSON route creates. */
    const jobs = (await call('GET', '/jobs?pageSize=1', await tok('owner'))).json() as { rows: Json[] }
    jobId = String(jobs.rows[0]!._id)
    signoffId = ulid()
    await q(sql`
      insert into delivery_signoffs (id, org_id, branch_id, job_card_id, signed_by_name, agreed_at, storage_key, mime_type, size_bytes)
      values (${signoffId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${jobId}, 'Coverage Signer', now(), ${`signoffs/${signoffId}.png`}, 'image/png', 1234)
    `)
  })

  it('lists the tenant’s sign-offs, filterable by job card, without exposing the storage key', async () => {
    const res = await call('GET', `/delivery-signoffs?filter[jobCardId]=${jobId}`, await tok('advisor'))
    expect(res.statusCode, res.body).toBe(200)
    const rows = (res.json() as { rows: Json[] }).rows
    const row = rows.find((r) => r._id === signoffId)
    expect(row).toMatchObject({
      jobCardId: jobId,
      signedByName: 'Coverage Signer',
      mimeType: 'image/png',
      sizeBytes: 1234,
      url: `delivery-signoffs/${signoffId}/signature`,
    })
    expect(row).not.toHaveProperty('storageKey')
    expect(rows.every((r) => r.jobCardId === jobId)).toBe(true)
  })

  it('refuses a role without jobcards:v and hides the row from another tenant', async () => {
    expect((await call('GET', '/delivery-signoffs', await tok('hr'))).statusCode).toBe(403)
    const foreign = await call('GET', '/delivery-signoffs', await foreignOwner())
    expect(foreign.statusCode).toBe(200)
    expect((foreign.json() as { rows: Json[] }).rows.some((r) => r._id === signoffId)).toBe(false)
  })
})

/* ================================================================ inspection media */

describe('POST /inspection-media', () => {
  /* `WRITERS.inspectionMedia.create` is `z.never()`: a media row is born only
   * from the multipart upload route, the one place a file's bytes can arrive.
   * The generic POST exists (the collection is writable for PATCH) and must
   * refuse every body. */
  async function mediaCount(): Promise<number> {
    const [row] = await q<{ n: number }>(sql`select count(*)::int as n from inspection_media`)
    return Number(row?.n ?? 0)
  }

  it('refuses any JSON body with 400 for a role that holds jobcards:c, and writes nothing', async () => {
    const before = await mediaCount()
    const advisor = await tok('advisor')
    const findings = (await call('GET', '/inspection-findings?pageSize=1', advisor)).json() as { rows?: Json[] }
    const res = await call('POST', '/inspection-media', advisor, {
      findingId: findings.rows?.[0]?._id ?? ulid(),
      kind: 'photo',
      mimeType: 'image/jpeg',
      sizeBytes: 10,
    })
    expect(res.statusCode, res.body).toBe(400)
    expect((await call('POST', '/inspection-media', advisor, {})).statusCode).toBe(400)
    expect(await mediaCount()).toBe(before)
  })

  it('refuses a server-owned key and a role without c before parsing', async () => {
    const owner = await tok('owner')
    const owned = await call('POST', '/inspection-media', owner, { orgId: SEED.otherOrgId })
    expect(owned.statusCode).toBe(400)
    expect((owned.json() as { error: { field?: string } }).error.field).toBe('orgId')
    expect((await call('POST', '/inspection-media', await tok('technician'), {})).statusCode).toBe(403)
    expect((await call('POST', '/inspection-media', await tok('hr'), {})).statusCode).toBe(403)
  })
})

/* ================================================================ towing */

describe('tow providers — list, PATCH, DELETE, bulk', () => {
  async function provider(bearer: string, name: string): Promise<Json> {
    return created(await call('POST', '/towing/providers', bearer, { name, phone: '+966 55 111 2222' }))
  }

  it('GET /towing/providers lists the tenant’s providers only; hr is refused', async () => {
    const advisor = await tok('advisor')
    const mine = await provider(advisor, 'Coverage List Recovery')
    const theirs = await provider(await foreignOwner(), 'Neighbour Recovery')
    const res = await call('GET', '/towing/providers?pageSize=200', advisor)
    expect(res.statusCode, res.body).toBe(200)
    const rows = (res.json() as { rows: Json[] }).rows
    expect(rows.find((r) => r._id === mine._id)).toMatchObject({ name: 'Coverage List Recovery', status: 'active' })
    expect(rows.some((r) => r._id === theirs._id)).toBe(false)
    expect((await call('GET', '/towing/providers', await tok('hr'))).statusCode).toBe(403)
  })

  it('PATCH /towing/providers/:id edits; 400 on a bad status; accountant (no e) 403; another tenant 404', async () => {
    const advisor = await tok('advisor')
    const row = await provider(advisor, 'Coverage Patch Recovery')
    const res = await call('PATCH', `/towing/providers/${String(row._id)}`, advisor, { status: 'inactive', notes: 'Night shift only' })
    expect(res.statusCode, res.body).toBe(200)
    const read = (await call('GET', `/towing/providers/${String(row._id)}`, advisor)).json() as Json
    expect(read).toMatchObject({ status: 'inactive', notes: 'Night shift only' })
    expect((await call('PATCH', `/towing/providers/${String(row._id)}`, advisor, { status: 'busy' })).statusCode).toBe(400)
    expect((await call('PATCH', `/towing/providers/${String(row._id)}`, await tok('accountant'), { notes: 'x' })).statusCode).toBe(403)
    expect((await call('PATCH', `/towing/providers/${String(row._id)}`, await foreignOwner(), { notes: 'x' })).statusCode).toBe(404)
  })

  it('DELETE /towing/providers/:id soft-deletes for a manager; advisor 403; another tenant 404', async () => {
    const row = await provider(await tok('advisor'), 'Coverage Delete Recovery')
    expect((await call('DELETE', `/towing/providers/${String(row._id)}`, await tok('advisor'))).statusCode).toBe(403)
    expect((await call('DELETE', `/towing/providers/${String(row._id)}`, await foreignOwner())).statusCode).toBe(404)
    const manager = await tok('manager')
    expect((await call('DELETE', `/towing/providers/${String(row._id)}`, manager)).statusCode).toBe(204)
    expect(await deletedAt('tow_providers', String(row._id))).not.toBeNull()
    expect((await call('GET', `/towing/providers/${String(row._id)}`, manager)).statusCode).toBe(404)
  })

  it('POST /towing/providers/bulk-update patches the set; 400/403/404 refusals', async () => {
    const advisor = await tok('advisor')
    const a = await provider(advisor, 'Coverage Bulk Recovery A')
    const b = await provider(advisor, 'Coverage Bulk Recovery B')
    const res = await call('POST', '/towing/providers/bulk-update', advisor, { ids: [a._id, b._id], patch: { status: 'inactive' } })
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as { rows: Json[] }).rows.map((r) => r.status)).toEqual(['inactive', 'inactive'])
    expect(((await call('GET', `/towing/providers/${String(a._id)}`, advisor)).json() as Json).status).toBe('inactive')
    expect((await call('POST', '/towing/providers/bulk-update', advisor, { ids: [a._id], patch: { status: 'busy' } })).statusCode).toBe(400)
    expect((await call('POST', '/towing/providers/bulk-update', advisor, { patch: { status: 'active' } })).statusCode).toBe(400)
    expect((await call('POST', '/towing/providers/bulk-update', await tok('accountant'), { ids: [a._id], patch: { notes: 'x' } })).statusCode).toBe(403)
    expect((await call('POST', '/towing/providers/bulk-update', await foreignOwner(), { ids: [a._id], patch: { notes: 'x' } })).statusCode).toBe(404)
  })

  it('POST /towing/providers/bulk-delete soft-deletes the set for an owner; refusals write nothing', async () => {
    const owner = await tok('owner')
    const a = await provider(owner, 'Coverage Bulk Delete Recovery A')
    const b = await provider(owner, 'Coverage Bulk Delete Recovery B')
    expect((await call('POST', '/towing/providers/bulk-delete', owner, { ids: ['short'] })).statusCode).toBe(400)
    expect((await call('POST', '/towing/providers/bulk-delete', await tok('advisor'), { ids: [a._id] })).statusCode).toBe(403)
    expect((await call('POST', '/towing/providers/bulk-delete', await foreignOwner(), { ids: [a._id] })).statusCode).toBe(404)
    expect(await deletedAt('tow_providers', String(a._id))).toBeNull()
    const res = await call('POST', '/towing/providers/bulk-delete', owner, { ids: [a._id, b._id] })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({ deleted: 2 })
    expect(await deletedAt('tow_providers', String(b._id))).not.toBeNull()
  })
})

describe('tow trucks — list, detail, PATCH, DELETE, bulk, export', () => {
  let providerId = ''
  let foreignTruckId = ''

  beforeAll(async () => {
    const p = await created(await call('POST', '/towing/providers', await tok('advisor'), { name: 'Coverage Truck Host' }))
    providerId = String(p._id)
    const neighbour = await foreignOwner()
    const fp = await created(await call('POST', '/towing/providers', neighbour, { name: 'Neighbour Truck Host' }))
    const ft = await created(await call('POST', '/towing/trucks', neighbour, { providerId: fp._id, plate: 'NBR 1111' }))
    foreignTruckId = String(ft._id)
  })

  async function truck(bearer: string, plate: string): Promise<Json> {
    return created(await call('POST', '/towing/trucks', bearer, { providerId, plate, kind: 'flatbed', driverName: 'Fahad' }))
  }

  it('GET /towing/trucks lists the tenant’s trucks, filterable by provider; hr 403', async () => {
    const advisor = await tok('advisor')
    const t = await truck(advisor, 'CVG 1001')
    const res = await call('GET', `/towing/trucks?filter[providerId]=${providerId}`, advisor)
    expect(res.statusCode, res.body).toBe(200)
    const rows = (res.json() as { rows: Json[] }).rows
    expect(rows.find((r) => r._id === t._id)).toMatchObject({ plate: 'CVG 1001', kind: 'flatbed', status: 'available', providerId })
    expect(rows.every((r) => r.providerId === providerId)).toBe(true)
    const all = (await call('GET', '/towing/trucks?pageSize=200', advisor)).json() as { rows: Json[] }
    expect(all.rows.some((r) => r._id === foreignTruckId)).toBe(false)
    expect((await call('GET', '/towing/trucks', await tok('hr'))).statusCode).toBe(403)
  })

  it('GET /towing/trucks/:id reads one; hr 403; another tenant’s truck 404', async () => {
    const advisor = await tok('advisor')
    const t = await truck(advisor, 'CVG 1002')
    const res = await call('GET', `/towing/trucks/${String(t._id)}`, advisor)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ _id: t._id, plate: 'CVG 1002', driverName: 'Fahad' })
    expect((await call('GET', `/towing/trucks/${String(t._id)}`, await tok('hr'))).statusCode).toBe(403)
    expect((await call('GET', `/towing/trucks/${foreignTruckId}`, advisor)).statusCode).toBe(404)
  })

  it('PATCH /towing/trucks/:id edits; 400 on a bad kind; accountant 403; another tenant 404', async () => {
    const technician = await tok('technician')
    const t = await truck(await tok('advisor'), 'CVG 1003')
    /* technician holds `ve` on jobcards — edit without create. */
    const res = await call('PATCH', `/towing/trucks/${String(t._id)}`, technician, { status: 'out_of_service', driverName: 'Omar' })
    expect(res.statusCode, res.body).toBe(200)
    const read = (await call('GET', `/towing/trucks/${String(t._id)}`, technician)).json() as Json
    expect(read).toMatchObject({ status: 'out_of_service', driverName: 'Omar' })
    expect((await call('PATCH', `/towing/trucks/${String(t._id)}`, technician, { kind: 'crane' })).statusCode).toBe(400)
    expect((await call('PATCH', `/towing/trucks/${String(t._id)}`, await tok('accountant'), { driverName: 'x' })).statusCode).toBe(403)
    expect((await call('PATCH', `/towing/trucks/${foreignTruckId}`, technician, { driverName: 'x' })).statusCode).toBe(404)
  })

  it('DELETE /towing/trucks/:id soft-deletes for a manager; advisor 403; another tenant 404', async () => {
    const t = await truck(await tok('advisor'), 'CVG 1004')
    expect((await call('DELETE', `/towing/trucks/${String(t._id)}`, await tok('advisor'))).statusCode).toBe(403)
    expect((await call('DELETE', `/towing/trucks/${foreignTruckId}`, await tok('manager'))).statusCode).toBe(404)
    expect((await call('DELETE', `/towing/trucks/${String(t._id)}`, await tok('manager'))).statusCode).toBe(204)
    expect(await deletedAt('tow_trucks', String(t._id))).not.toBeNull()
    expect(await deletedAt('tow_trucks', foreignTruckId)).toBeNull()
  })

  it('POST /towing/trucks/bulk-update patches the set; 400/403/404 refusals', async () => {
    const advisor = await tok('advisor')
    const a = await truck(advisor, 'CVG 1005')
    const b = await truck(advisor, 'CVG 1006')
    const res = await call('POST', '/towing/trucks/bulk-update', advisor, { ids: [a._id, b._id], patch: { status: 'busy' } })
    expect(res.statusCode, res.body).toBe(200)
    expect(((await call('GET', `/towing/trucks/${String(b._id)}`, advisor)).json() as Json).status).toBe('busy')
    expect((await call('POST', '/towing/trucks/bulk-update', advisor, { ids: [a._id], patch: { status: 'parked' } })).statusCode).toBe(400)
    expect((await call('POST', '/towing/trucks/bulk-update', await tok('qc'), { ids: [a._id], patch: { status: 'available' } })).statusCode).toBe(403)
    expect((await call('POST', '/towing/trucks/bulk-update', advisor, { ids: [a._id, foreignTruckId], patch: { status: 'available' } })).statusCode).toBe(404)
    /* The 404 rolled back the first id's change too. */
    expect(((await call('GET', `/towing/trucks/${String(a._id)}`, advisor)).json() as Json).status).toBe('busy')
  })

  it('POST /towing/trucks/bulk-delete soft-deletes the set for an owner; refusals write nothing', async () => {
    const owner = await tok('owner')
    const a = await truck(owner, 'CVG 1007')
    expect((await call('POST', '/towing/trucks/bulk-delete', owner, { ids: [] })).statusCode).toBe(400)
    expect((await call('POST', '/towing/trucks/bulk-delete', await tok('frontdesk'), { ids: [a._id] })).statusCode).toBe(403)
    expect((await call('POST', '/towing/trucks/bulk-delete', owner, { ids: [foreignTruckId] })).statusCode).toBe(404)
    expect(await deletedAt('tow_trucks', String(a._id))).toBeNull()
    const res = await call('POST', '/towing/trucks/bulk-delete', owner, { ids: [a._id] })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({ deleted: 1 })
    expect(await deletedAt('tow_trucks', String(a._id))).not.toBeNull()
  })

  it('GET /towing/trucks/export serves CSV to the accountant (vx); advisor (v without x) 403', async () => {
    await truck(await tok('advisor'), 'CVG 1008')
    const res = await call('GET', '/towing/trucks/export', await tok('accountant'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.headers['content-type']).toMatch(/^text\/csv/)
    expect(res.headers['content-disposition']).toMatch(/tow_truck-\d{4}-\d{2}-\d{2}\.csv/)
    expect(res.body).toContain('CVG 1008')
    expect(res.body).not.toContain('NBR 1111')
    expect((await call('GET', '/towing/trucks/export', await tok('advisor'))).statusCode).toBe(403)
  })
})

describe('tow requests — DELETE and the bulk pair', () => {
  let foreignRequestId = ''

  beforeAll(async () => {
    const r = await created(
      await call('POST', '/towing/requests', await foreignOwner(), { pickupLocation: 'Neighbour A', dropLocation: 'Neighbour B' }),
    )
    foreignRequestId = String(r._id)
  })

  async function request(bearer: string, pickupLocation: string): Promise<Json> {
    return created(await call('POST', '/towing/requests', bearer, { pickupLocation, dropLocation: 'Main workshop' }))
  }

  it('DELETE /towing/requests/:id soft-deletes for a manager; advisor 403; another tenant 404', async () => {
    const r = await request(await tok('advisor'), 'Coverage delete pickup')
    expect((await call('DELETE', `/towing/requests/${String(r._id)}`, await tok('advisor'))).statusCode).toBe(403)
    expect((await call('DELETE', `/towing/requests/${foreignRequestId}`, await tok('manager'))).statusCode).toBe(404)
    /* By the TOW- code as well as the id. */
    expect((await call('DELETE', `/towing/requests/${String(r.code)}`, await tok('manager'))).statusCode).toBe(204)
    expect(await deletedAt('tow_requests', String(r._id))).not.toBeNull()
  })

  it('POST /towing/requests/bulk-update patches the set; 400 on a negative fee; 403/404 refusals', async () => {
    const advisor = await tok('advisor')
    const a = await request(advisor, 'Coverage bulk pickup A')
    const b = await request(advisor, 'Coverage bulk pickup B')
    const res = await call('POST', '/towing/requests/bulk-update', advisor, { ids: [a._id, b._id], patch: { feeHalalas: 25_000, notes: 'Quoted' } })
    expect(res.statusCode, res.body).toBe(200)
    for (const row of [a, b]) {
      const read = (await call('GET', `/towing/requests/${String(row._id)}`, advisor)).json() as Json
      expect(read).toMatchObject({ feeHalalas: 25_000, notes: 'Quoted', status: 'requested' })
    }
    expect((await call('POST', '/towing/requests/bulk-update', advisor, { ids: [a._id], patch: { feeHalalas: -1 } })).statusCode).toBe(400)
    expect((await call('POST', '/towing/requests/bulk-update', await tok('accountant'), { ids: [a._id], patch: { notes: 'x' } })).statusCode).toBe(403)
    expect((await call('POST', '/towing/requests/bulk-update', advisor, { ids: [foreignRequestId], patch: { notes: 'x' } })).statusCode).toBe(404)
  })

  it('POST /towing/requests/bulk-delete soft-deletes the set for an owner; refusals write nothing', async () => {
    const owner = await tok('owner')
    const a = await request(owner, 'Coverage bulk delete pickup A')
    const b = await request(owner, 'Coverage bulk delete pickup B')
    expect((await call('POST', '/towing/requests/bulk-delete', owner, { ids: 'all' })).statusCode).toBe(400)
    expect((await call('POST', '/towing/requests/bulk-delete', await tok('qc'), { ids: [a._id] })).statusCode).toBe(403)
    expect((await call('POST', '/towing/requests/bulk-delete', owner, { ids: [a._id, foreignRequestId] })).statusCode).toBe(404)
    expect(await deletedAt('tow_requests', String(a._id))).toBeNull()
    const res = await call('POST', '/towing/requests/bulk-delete', owner, { ids: [a._id, b._id] })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({ deleted: 2 })
    expect(await deletedAt('tow_requests', String(a._id))).not.toBeNull()
    expect(await deletedAt('tow_requests', foreignRequestId)).toBeNull()
  })
})
