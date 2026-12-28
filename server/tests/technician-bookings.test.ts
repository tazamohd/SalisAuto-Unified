/** A technician's own bookings (migration 0221).
 *
 *  `appointments.technician_id` holds a `technicians.id`, and `r_own` compared
 *  it with the signed-in user's id, so a technician saw none of the bookings
 *  given to them. The rule now goes through `technicians.user_id`, as
 *  `job_cards` has since 0146. This pins both halves: what the technician now
 *  sees, and that nothing else became visible to them or to anyone. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withTenant, type Principal } from '../src/db/tenant'
import { asPlatform, call, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let technician: string
let ownTechId: string
let colleagueTechId: string
let customerId: string

/** The bookings of this file, by what ties (or does not tie) each to the
 *  signed-in technician. */
const booking = { given: '', made: '', colleague: '', unassigned: '', userIdAsTechnician: '', foreign: '' }

async function book(options: {
  technicianId?: string | null
  createdBy?: string | null
  customerId?: string | null
  orgId?: string
  branchId?: string
}): Promise<string> {
  const id = ulid()
  const tomorrow = new Date(Date.now() + 86_400_000 + 3 * 3_600_000).toISOString().slice(0, 10)
  await asPlatform(
    kit,
    sql`insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins,
                                  customer_id, customer_name, vehicle_label, plate, service_label, bay, status,
                                  technician_id, created_by)
        values (${id}, ${options.orgId ?? SEED.orgId}, ${options.branchId ?? SEED.mainBranchId}, ${tomorrow},
                ${'10:00 AM'}, ${600}, ${60}, ${options.customerId ?? null}, ${'Own Bookings'}, ${'Toyota Camry'},
                ${'RUH 1234'}, ${'Oil Change'}, ${'Bay 1'}, ${'confirmed'},
                ${options.technicianId ?? null}, ${options.createdBy ?? null})`,
  )
  return id
}

/** Which of this file's bookings the bearer's list holds. */
async function seenBy(bearer: string): Promise<string[]> {
  const answer = await call(kit.app, 'GET', '/appointments?q=Own%20Bookings&pageSize=200', bearer)
  expect(answer.status, answer.raw).toBe(200)
  const ids = new Set<string>(answer.body.rows.map((row: { _id: string }) => row._id))
  return Object.entries(booking)
    .filter(([, id]) => ids.has(id))
    .map(([name]) => name)
}

beforeAll(async () => {
  kit = await startKit()
  technician = await kit.token('technician', { sub: SEED.techUserId })

  const [own] = await asPlatform<{ id: string }>(
    kit,
    sql`select id from technicians where user_id = ${SEED.techUserId} limit 1`,
  )
  ownTechId = own!.id

  const colleagueUserId = ulid()
  colleagueTechId = ulid()
  await asPlatform(
    kit,
    sql`insert into users (id, org_id, branch_id, email, name, role)
        values (${colleagueUserId}, ${SEED.orgId}, ${SEED.mainBranchId},
                ${`own.${colleagueUserId.toLowerCase()}@fixture.test`}, ${'Colleague'}, ${'technician'})`,
  )
  await asPlatform(
    kit,
    sql`insert into technicians (id, org_id, branch_id, name, user_id)
        values (${colleagueTechId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${'Colleague'}, ${colleagueUserId})`,
  )
  customerId = await insertCustomer(kit)

  booking.given = await book({ technicianId: ownTechId, customerId })
  booking.made = await book({ technicianId: colleagueTechId, createdBy: SEED.techUserId })
  booking.colleague = await book({ technicianId: colleagueTechId })
  booking.unassigned = await book({})
  /* The shape the old rule matched. A user id names no technician record. */
  booking.userIdAsTechnician = await book({ technicianId: SEED.techUserId })
  /* Another organization's booking naming this technician's own record. */
  booking.foreign = await book({
    technicianId: ownTechId,
    createdBy: SEED.techUserId,
    orgId: SEED.otherOrgId,
    branchId: SEED.otherBranchId,
  })
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

describe('what a technician sees', () => {
  it('lists the bookings given to them and the ones they made, and no others', async () => {
    expect(await seenBy(technician)).toEqual(['given', 'made'])
  })

  it('answers 404 for every other booking, and counts only their own', async () => {
    for (const name of ['given', 'made'] as const) {
      expect((await call(kit.app, 'GET', `/appointments/${booking[name]}`, technician)).status, name).toBe(200)
    }
    for (const name of ['colleague', 'unassigned', 'userIdAsTechnician', 'foreign'] as const) {
      expect((await call(kit.app, 'GET', `/appointments/${booking[name]}`, technician)).status, name).toBe(404)
    }
    const counted = await call(kit.app, 'GET', '/appointments/counts?q=Own%20Bookings', technician)
    expect(counted.body).toEqual({ total: 2, byStatus: { confirmed: 2 } })
  })

  it('changes nothing of a colleague, even below the routes', async () => {
    const principal: Principal = {
      userId: SEED.techUserId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      role: 'technician',
      scope: 'own',
    }
    const touched = await withTenant(kit.harness.handle.db, principal, (tx) =>
      tx.execute(sql`update appointments set notes = 'touched'
                     where id in (${booking.colleague}, ${booking.unassigned}, ${booking.userIdAsTechnician})
                     returning id`),
    )
    expect(touched).toHaveLength(0)
  })
})

describe('what everyone else sees is as before', () => {
  const inThisOrg = ['given', 'made', 'colleague', 'unassigned', 'userIdAsTechnician']

  it.each(['owner', 'superadmin', 'manager', 'advisor', 'frontdesk', 'callcenter'] as const)(
    'shows the %s every booking of the organization',
    async (role) => {
      const seen = await seenBy(await kit.token(role))
      /* The platform role reads across organizations; every other one never. */
      expect(seen).toEqual(role === 'superadmin' ? [...inThisOrg, 'foreign'] : inThisOrg)
    },
  )

  it('shows a customer only their own', async () => {
    expect(await seenBy(await kit.token('customer', { customerId }))).toEqual(['given'])
  })

  it('still refuses a role without appointments', async () => {
    expect((await call(kit.app, 'GET', '/appointments', await kit.token('accountant'))).status).toBe(403)
  })
})
