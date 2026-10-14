/** Endpoint coverage — appointments' DELETE and bulk pair.
 *
 *  The booking rules (bay double-booking, the vehicle parts carried onto the
 *  job card) live in their own suites; this file pins the three generic routes
 *  nothing else exercised, and that a bulk edit still runs the bay check.
 *
 *  Grants (`packages/contract/src/rbac.ts`, module `appointments`): owner and
 *  manager `vcedax`, advisor/frontdesk/callcenter `vced`, technician `v`,
 *  customer `vc` (self-scoped), qc/parts/accountant/hr nothing. Another
 *  organization's booking is a 404, never a 403.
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

async function deletedAt(id: string): Promise<string | null> {
  const rows = await withAuthPlane(h.handle.db, async (tx) =>
    (await tx.execute(sql`select deleted_at from appointments where id = ${id}`)) as unknown as { deleted_at: string | null }[],
  )
  expect(rows.length).toBe(1)
  return rows[0]!.deleted_at
}

let slot = 0
/** A booking in its own bay and day, so no two tests contend for a slot. */
async function book(bearer: string, customerName: string, overrides: Json = {}): Promise<Json> {
  slot += 1
  const res = await call('POST', '/appointments', bearer, {
    scheduledDate: `2032-02-${String(slot).padStart(2, '0')}`,
    timeLabel: '10:00 AM',
    startMinute: 600,
    durationMins: 60,
    customerName,
    vehicleLabel: 'Kia Sportage 2022',
    plate: `COV ${1000 + slot}`,
    serviceLabel: 'Oil change',
    bay: `Cov Bay ${slot}`,
    ...overrides,
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Json
}

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

describe('DELETE /appointments/:id', () => {
  it('soft-deletes a booking for frontdesk; technician (v only) 403; another tenant 404', async () => {
    const frontdesk = await tok('frontdesk')
    const appt = await book(frontdesk, 'Coverage Delete')
    expect((await call('DELETE', `/appointments/${String(appt._id)}`, await tok('technician'))).statusCode).toBe(403)
    expect((await call('DELETE', `/appointments/${String(appt._id)}`, await tok('qc'))).statusCode).toBe(403)
    expect((await call('DELETE', `/appointments/${String(appt._id)}`, await foreignOwner())).statusCode).toBe(404)
    expect(await deletedAt(String(appt._id))).toBeNull()

    const res = await call('DELETE', `/appointments/${String(appt._id)}`, frontdesk)
    expect(res.statusCode, res.body).toBe(204)
    expect(await deletedAt(String(appt._id))).not.toBeNull()
    expect((await call('GET', `/appointments/${String(appt._id)}`, frontdesk)).statusCode).toBe(404)
  })
})

describe('POST /appointments/bulk-update', () => {
  it('edits each booking for the call centre and reads back the change', async () => {
    const callcenter = await tok('callcenter')
    const a = await book(callcenter, 'Coverage Bulk A')
    const b = await book(callcenter, 'Coverage Bulk B')
    const res = await call('POST', '/appointments/bulk-update', callcenter, {
      ids: [a._id, b._id],
      patch: { serviceLabel: 'Brake inspection', durationMins: 90 },
    })
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as { rows: Json[] }).rows.map((r) => r.svc)).toEqual(['Brake inspection', 'Brake inspection'])
    for (const row of [a, b]) {
      const read = (await call('GET', `/appointments/${String(row._id)}`, callcenter)).json() as Json
      expect(read).toMatchObject({ svc: 'Brake inspection', mins: 90 })
    }
  })

  it('runs the bay check per row: moving a booking into an occupied bay is refused', async () => {
    const owner = await tok('owner')
    const a = await book(owner, 'Coverage Bay Holder')
    const b = await book(owner, 'Coverage Bay Mover')
    const clash = await call('POST', '/appointments/bulk-update', owner, {
      ids: [b._id],
      patch: { bay: a.bay, scheduledDate: a.scheduledDate, startMinute: 600, timeLabel: '10:00 AM' },
    })
    expect(clash.statusCode, clash.body).toBe(422)
    expect(((await call('GET', `/appointments/${String(b._id)}`, owner)).json() as Json).bay).toBe(b.bay)
  })

  it('400s a malformed body and an out-of-range duration; 403 without e; 404 for another tenant', async () => {
    const owner = await tok('owner')
    const a = await book(owner, 'Coverage Bulk Refusals')
    expect((await call('POST', '/appointments/bulk-update', owner, { ids: a._id, patch: {} })).statusCode).toBe(400)
    expect((await call('POST', '/appointments/bulk-update', owner, { ids: [a._id], patch: { durationMins: 1 } })).statusCode).toBe(400)
    expect((await call('POST', '/appointments/bulk-update', owner, { ids: [a._id], patch: { timeLabel: '25:00' } })).statusCode).toBe(400)
    expect((await call('POST', '/appointments/bulk-update', await tok('technician'), { ids: [a._id], patch: { serviceLabel: 'x' } })).statusCode).toBe(403)
    expect((await call('POST', '/appointments/bulk-update', await foreignOwner(), { ids: [a._id], patch: { serviceLabel: 'x' } })).statusCode).toBe(404)
    expect(((await call('GET', `/appointments/${String(a._id)}`, owner)).json() as Json).svc).toBe('Oil change')
  })
})

describe('POST /appointments/bulk-delete', () => {
  it('soft-deletes the set for an advisor; parts (no grant) 403; another tenant 404; 400 malformed', async () => {
    const advisor = await tok('advisor')
    const a = await book(advisor, 'Coverage Bulk Delete A')
    const b = await book(advisor, 'Coverage Bulk Delete B')
    expect((await call('POST', '/appointments/bulk-delete', advisor, { ids: [] })).statusCode).toBe(400)
    expect((await call('POST', '/appointments/bulk-delete', await tok('parts'), { ids: [a._id] })).statusCode).toBe(403)
    expect((await call('POST', '/appointments/bulk-delete', await foreignOwner(), { ids: [a._id, b._id] })).statusCode).toBe(404)
    expect(await deletedAt(String(a._id))).toBeNull()

    const res = await call('POST', '/appointments/bulk-delete', advisor, { ids: [a._id, b._id] })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({ deleted: 2 })
    expect(await deletedAt(String(a._id))).not.toBeNull()
    expect(await deletedAt(String(b._id))).not.toBeNull()
  })
})
