/** P1-3: a technician reads only the appointments assigned to them.
 *
 *  `appointments.technician_id` stores `technicians.id`, while the old
 *  `r_own` policy compared it with `app_user()` (a users.id). The seeded
 *  technician therefore saw none of their own bookings, and only a booking
 *  they created themselves. Migration 0220 resolves the assignment through
 *  `technicians.user_id`, the same way `job_cards` already does.
 *
 *  This suite mints a real technician token (own scope) and proves list and
 *  detail visibility for their own, a colleague's and an unassigned booking,
 *  with a colleague technician and a branch manager as contrasts.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { appointments, technicians, users } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

const ids = { own: '', colleague: '', unassigned: '' }
const colleague = { userId: '', technicianId: '' }

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

async function call(url: string, bearer: string) {
  return app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

function appointmentRow(id: string, technicianId: string | null) {
  return {
    id,
    orgId: SEED.orgId,
    branchId: SEED.mainBranchId,
    scheduledDate: '2031-02-10',
    timeLabel: '9:00 AM',
    startMinute: 540,
    durationMins: 30,
    customerName: 'Own Scope Customer',
    vehicleLabel: 'Toyota Camry 2022',
    plate: 'OWN 1001',
    serviceLabel: 'Oil Change',
    bay: 'Bay 1',
    status: 'confirmed',
    technicianId,
  }
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  const [saeed] = await asPlatform((tx) =>
    tx
      .select({ id: technicians.id })
      .from(technicians)
      .where(and(eq(technicians.orgId, SEED.orgId), eq(technicians.userId, SEED.techUserId)))
      .limit(1),
  )
  if (!saeed) throw new Error('the seed creates no technician row for the demo login')

  colleague.technicianId = ulid()
  colleague.userId = ulid()
  ids.own = ulid()
  ids.colleague = ulid()
  ids.unassigned = ulid()
  await asPlatform(async (tx) => {
    await tx.insert(users).values({
      id: colleague.userId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      email: `t-appt.${colleague.userId.toLowerCase()}@fixture.test`,
      name: 'T-Appt Colleague',
      role: 'technician',
    })
    await tx.insert(technicians).values({
      id: colleague.technicianId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      name: 'T-Appt Colleague',
      userId: colleague.userId,
    })
    await tx.insert(appointments).values([
      appointmentRow(ids.own, saeed.id),
      appointmentRow(ids.colleague, colleague.technicianId),
      appointmentRow(ids.unassigned, null),
    ])
  })
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

const asSaeed = () => harness.token('technician', { sub: SEED.techUserId, name: 'Saeed Al-Zahrani' })
const asColleague = () => harness.token('technician', { sub: colleague.userId, name: 'T-Appt Colleague' })
const asManager = () => harness.token('manager')

type Listed = { _id?: string; id?: string }

function visibleIds(res: { json: () => unknown }): Set<string> {
  const rows = (res.json() as { rows: Listed[] }).rows
  return new Set(rows.map((row) => row._id ?? row.id ?? ''))
}

describe('a technician sees only their own appointments', () => {
  it('GET /appointments lists their own booking, not a colleague’s or an unassigned one', async () => {
    const res = await call('/appointments?pageSize=200', await asSaeed())
    expect(res.statusCode, res.body).toBe(200)
    const visible = visibleIds(res)
    expect(visible.has(ids.own), 'their own appointment is visible').toBe(true)
    expect(visible.has(ids.colleague), 'a colleague’s appointment is hidden').toBe(false)
    expect(visible.has(ids.unassigned), 'an unassigned appointment is hidden').toBe(false)
  })

  it('GET /appointments/:id answers 200 for their own and 404 for anyone else’s', async () => {
    expect((await call(`/appointments/${ids.own}`, await asSaeed())).statusCode).toBe(200)
    expect((await call(`/appointments/${ids.colleague}`, await asSaeed())).statusCode).toBe(404)
    expect((await call(`/appointments/${ids.unassigned}`, await asSaeed())).statusCode).toBe(404)
  })

  it('a colleague technician sees their own row and not Saeed’s', async () => {
    const res = await call('/appointments?pageSize=200', await asColleague())
    expect(res.statusCode, res.body).toBe(200)
    const visible = visibleIds(res)
    expect(visible.has(ids.colleague)).toBe(true)
    expect(visible.has(ids.own)).toBe(false)
    expect(visible.has(ids.unassigned)).toBe(false)
  })

  it('a manager of the same branch sees all three', async () => {
    const res = await call('/appointments?pageSize=200', await asManager())
    expect(res.statusCode, res.body).toBe(200)
    const visible = visibleIds(res)
    expect(visible.has(ids.own)).toBe(true)
    expect(visible.has(ids.colleague)).toBe(true)
    expect(visible.has(ids.unassigned)).toBe(true)
  })
})
