/** A customer's vehicle count and last visit, kept from the vehicles and the
 *  job cards (`drizzle/0221`, `0223`, audit C2 and RAC21).
 *
 *  The customer list, segments, the marketing audiences and the eraser of old
 *  customer data all read `customers.vehicle_count` and `last_visit_at`, and
 *  nothing wrote either: every customer showed 0 vehicles and no visit. Pinned
 *  here: every event that should move the figures does, by any write path; the
 *  ones that should not do not; two organizations never mix; the fill-in gives
 *  exactly what the triggers keep; and the readers above now see them. */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { IF_MATCH_VERSION_HEADER, scopeOf, segmentCriteria } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { createDb } from '../src/db/client'
import { withTenant, type Principal, type Tx } from '../src/db/tenant'
import { listMembers } from '../src/crm/segments'
import { resolveAudience } from '../src/modules/marketing-automation/marketing-automation.repository'
import { customerContactEraser } from '../src/retention/erasers'
import { principalId } from './harness'
import { asPlatform, call, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let manager: string
let accountant: string

beforeAll(async () => {
  kit = await startKit()
  manager = await kit.token('manager')
  accountant = await kit.token('accountant')
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

const DAY = 86_400_000
const daysAgo = (days: number) => new Date(Date.now() - days * DAY)

let seq = 0

async function addVehicle(customerId: string | null, org: { orgId: string; branchId: string } = HOME): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id)
        values (${id}, ${org.orgId}, ${org.branchId}, ${`ACT ${String(++seq).padStart(4, '0')}`}, 'Toyota Camry', ${customerId})`,
  )
  return id
}

async function openCard(
  customerId: string | null,
  openedAt: Date,
  customerName = 'Activity',
  status = 'pending',
): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, created_at)
        values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`ACT${String(++seq).padStart(5, '0')}`}, ${customerId},
                ${customerName}, 'Toyota Camry', 'repair', ${status}, ${openedAt.toISOString()})`,
  )
  return id
}

const HOME = { orgId: SEED.orgId, branchId: SEED.mainBranchId }
const NEIGHBOUR = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

async function activity(customerId: string): Promise<{ vehicles: number; lastVisit: string | null }> {
  const [row] = await asPlatform<{ vehicle_count: number; last_visit_at: string | Date | null }>(
    kit,
    sql`select vehicle_count, last_visit_at from customers where id = ${customerId}`,
  )
  return {
    vehicles: Number(row?.vehicle_count),
    lastVisit: row?.last_visit_at ? new Date(row.last_visit_at).toISOString() : null,
  }
}

const asManager = <T>(work: (tx: Tx) => Promise<T>): Promise<T> =>
  withTenant(
    kit.harness.handle.db,
    {
      userId: principalId('manager'),
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      role: 'manager',
      scope: scopeOf('manager'),
      name: 'Manager',
    } as Principal,
    work,
  )

describe('vehicle_count follows the vehicles', () => {
  it('moves when a vehicle is added, deleted, restored, moved and removed', async () => {
    const first = await insertCustomer(kit)
    const second = await insertCustomer(kit)
    const car = await addVehicle(first)
    await addVehicle(first)
    await addVehicle(null)
    expect((await activity(first)).vehicles).toBe(2)

    await asPlatform(kit, sql`update vehicles set deleted_at = now() where id = ${car}`)
    expect((await activity(first)).vehicles).toBe(1)
    /* An edit of a deleted car, or of anything but the owner, moves nothing. */
    await asPlatform(kit, sql`update vehicles set mileage_km = 10 where customer_id = ${first}`)
    expect((await activity(first)).vehicles).toBe(1)
    await asPlatform(kit, sql`update vehicles set deleted_at = null where id = ${car}`)
    expect((await activity(first)).vehicles).toBe(2)

    await asPlatform(kit, sql`update vehicles set customer_id = ${second} where id = ${car}`)
    expect((await activity(first)).vehicles).toBe(1)
    expect((await activity(second)).vehicles).toBe(1)

    await asPlatform(kit, sql`update vehicles set customer_id = null where id = ${car}`)
    expect((await activity(second)).vehicles).toBe(0)
    await asPlatform(kit, sql`delete from vehicles where customer_id = ${first}`)
    expect((await activity(first)).vehicles).toBe(0)
  })

  it('composes when two writers add a car for one customer at once', async () => {
    const customer = await insertCustomer(kit)
    await Promise.all([addVehicle(customer), addVehicle(customer), addVehicle(customer)])
    expect((await activity(customer)).vehicles).toBe(3)
  })
})

describe('last_visit_at follows the job cards', () => {
  it('is the latest live card, through opening, deleting, restoring and relinking', async () => {
    const customer = await insertCustomer(kit)
    const other = await insertCustomer(kit)
    expect((await activity(customer)).lastVisit).toBeNull()

    const older = daysAgo(40)
    const newer = daysAgo(5)
    const latest = await openCard(customer, newer)
    expect((await activity(customer)).lastVisit).toBe(newer.toISOString())
    /* A card back-dated below the latest does not move it back. */
    const first = await openCard(customer, older)
    expect((await activity(customer)).lastVisit).toBe(newer.toISOString())

    await asPlatform(kit, sql`update job_cards set deleted_at = now() where id = ${latest}`)
    expect((await activity(customer)).lastVisit).toBe(older.toISOString())
    await asPlatform(kit, sql`update job_cards set deleted_at = null where id = ${latest}`)
    expect((await activity(customer)).lastVisit).toBe(newer.toISOString())

    await asPlatform(kit, sql`update job_cards set customer_id = ${other} where id = ${latest}`)
    expect((await activity(customer)).lastVisit).toBe(older.toISOString())
    expect((await activity(other)).lastVisit).toBe(newer.toISOString())

    /* A stage move is not a visit. */
    await asPlatform(kit, sql`update job_cards set stage = 'inspection', updated_at = now() where id = ${first}`)
    expect((await activity(customer)).lastVisit).toBe(older.toISOString())

    await asPlatform(kit, sql`delete from job_cards where id = ${first}`)
    expect((await activity(customer)).lastVisit).toBeNull()
  })

  it('leaves a cancelled card out, however it came to be cancelled, and counts it again when reopened', async () => {
    const customer = await insertCustomer(kit)
    const other = await insertCustomer(kit)
    const older = daysAgo(40)
    const newer = daysAgo(5)
    await openCard(customer, older)
    const latest = await openCard(customer, newer)

    await asPlatform(kit, sql`update job_cards set status = 'cancelled' where id = ${latest}`)
    expect((await activity(customer)).lastVisit).toBe(older.toISOString())
    /* Deleting, restoring or relinking a cancelled card moves nobody's date. */
    await asPlatform(kit, sql`update job_cards set deleted_at = now() where id = ${latest}`)
    await asPlatform(kit, sql`update job_cards set deleted_at = null where id = ${latest}`)
    expect((await activity(customer)).lastVisit).toBe(older.toISOString())
    await asPlatform(kit, sql`update job_cards set customer_id = ${other} where id = ${latest}`)
    expect((await activity(other)).lastVisit).toBeNull()
    await asPlatform(kit, sql`update job_cards set customer_id = ${customer} where id = ${latest}`)

    await asPlatform(kit, sql`update job_cards set status = 'pending' where id = ${latest}`)
    expect((await activity(customer)).lastVisit).toBe(newer.toISOString())

    /* A card that arrives already cancelled, as an import may bring one. */
    await openCard(customer, daysAgo(1), 'Activity', 'cancelled')
    expect((await activity(customer)).lastVisit).toBe(newer.toISOString())

    await asPlatform(kit, sql`update job_cards set status = 'cancelled' where customer_id = ${customer}`)
    expect((await activity(customer)).lastVisit).toBeNull()
  })

  it('counts a card with no customer link for nobody, whatever name it carries', async () => {
    const customer = await insertCustomer(kit, { name: 'Same Name' })
    await openCard(null, daysAgo(1), 'Same Name')
    expect((await activity(customer)).lastVisit).toBeNull()
  })
})

describe('a card added while the latest one is being deleted', () => {
  it('is not lost, even though it is older and moves nothing itself', async () => {
    const customer = await insertCustomer(kit)
    const older = daysAgo(3)
    const latest = await openCard(customer, daysAgo(2))
    const second = createDb(kit.harness.env.DATABASE_ADMIN_URL ?? kit.harness.env.DATABASE_URL, 1)
    let release!: () => void
    const held = new Promise<void>((resolve) => { release = resolve })
    let inserted!: () => void
    const added = new Promise<void>((resolve) => { inserted = resolve })

    const adding = withAuthPlane(second.db, async (tx) => {
      await tx.execute(sql`
        insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, created_at)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'ACTRACE1', ${customer}, 'Activity', 'Toyota Camry', 'repair', ${older.toISOString()})`)
      inserted()
      await held
    })
    let deleting: Promise<unknown> | undefined
    try {
      await Promise.race([added, adding])
      let done = false
      deleting = asPlatform(kit, sql`update job_cards set deleted_at = now() where id = ${latest}`).then(() => { done = true })
      /* The delete must wait for the open insert. Without the insert's lock it
       * finishes here, having seen no card at all. */
      let waiting = 0
      for (let attempt = 0; attempt < 100 && waiting === 0 && !done; attempt += 1) {
        const [row] = await asPlatform<{ n: number }>(
          kit,
          sql`select count(*)::int as n from pg_stat_activity
               where datname = current_database() and wait_event_type = 'Lock' and query ilike 'update job_cards set deleted_at%'`,
        )
        waiting = row?.n ?? 0
        if (waiting === 0) await new Promise((resolve) => setTimeout(resolve, 50))
      }
    } finally {
      release()
    }
    await adding
    await deleting
    await second.close()
    expect((await activity(customer)).lastVisit).toBe(older.toISOString())
  })

  it('reads the latest card through its index', async () => {
    const [plan] = await asPlatform<Record<string, unknown>>(
      kit,
      sql`select indexdef from pg_indexes where indexname = 'job_cards_customer_visit_idx'`,
    )
    expect(plan?.indexdef).toMatch(/\(org_id, customer_id, created_at\)/)
  })
})

describe('the customer’s version', () => {
  const versionOf = async (id: string) =>
    (await asPlatform<{ version: number; updated: string }>(
      kit, sql`select version, updated_at::text as updated from customers where id = ${id}`,
    ))[0]!

  it('stays when a car or a job card is added, so an open edit still saves', async () => {
    const customer = await insertCustomer(kit, { name: 'Open Edit' })
    const opened = await versionOf(customer)
    const vehicle = await call(kit.app, 'POST', '/vehicles', manager, {
      plate: 'ABJ 7311', makeModel: 'Toyota Camry 2022', customerId: customer,
    })
    expect(vehicle.status, vehicle.raw).toBe(201)
    await openCard(customer, daysAgo(1))
    expect(await activity(customer)).toMatchObject({ vehicles: 1, lastVisit: expect.any(String) })
    expect(await versionOf(customer)).toEqual(opened)

    const edit = (body: object) =>
      kit.app.inject({
        method: 'PATCH',
        url: `/api/v1/customers/${customer}`,
        headers: { authorization: `Bearer ${manager}`, 'content-type': 'application/json', [IF_MATCH_VERSION_HEADER]: String(opened.version) },
        payload: JSON.stringify(body),
      })
    const saved = await edit({ notes: 'Called back' })
    expect(saved.statusCode, saved.body).toBe(200)
    expect((await versionOf(customer)).version).toBe(opened.version + 1)
    /* The version still does its job for a real edit made in between. */
    expect((await edit({ notes: 'Stale' })).statusCode).toBe(409)
  })

  it('still moves when a write changes anything else beside the figures', async () => {
    const customer = await insertCustomer(kit)
    const before = await versionOf(customer)
    await asPlatform(kit, sql`update customers set vehicle_count = 4, notes = 'x' where id = ${customer}`)
    expect((await versionOf(customer)).version).toBe(before.version + 1)
  })

  it('stays through the fill-in', async () => {
    const customer = await insertCustomer(kit)
    await addVehicle(customer)
    await asPlatform(kit, sql`update customers set vehicle_count = 0 where id = ${customer}`)
    const before = await versionOf(customer)
    await asPlatform(kit, sql`select customer_activity_rebuild()`)
    expect((await activity(customer)).vehicles).toBe(1)
    expect(await versionOf(customer)).toEqual(before)
  })
})

describe('two organizations never mix', () => {
  it('counts only its own cars, and the database refuses a car naming a neighbour’s customer', async () => {
    const mine = await insertCustomer(kit)
    const theirs = await insertCustomer(kit, NEIGHBOUR)
    await addVehicle(theirs, NEIGHBOUR)
    await addVehicle(mine)
    expect((await activity(mine)).vehicles).toBe(1)
    expect((await activity(theirs)).vehicles).toBe(1)

    await expect(addVehicle(theirs)).rejects.toThrow()
    await expect(openCard(theirs, daysAgo(1))).rejects.toThrow()
    expect(await activity(theirs)).toEqual({ vehicles: 1, lastVisit: null })
  })
})

describe('customer_activity_rebuild', () => {
  it('gives the same figures as the triggers, and is not the application role’s to run', async () => {
    const customer = await insertCustomer(kit)
    const idle = await insertCustomer(kit)
    await addVehicle(customer)
    const gone = await addVehicle(customer)
    await asPlatform(kit, sql`update vehicles set deleted_at = now() where id = ${gone}`)
    const visit = daysAgo(12)
    await openCard(customer, visit)
    await openCard(customer, daysAgo(2), 'Activity', 'cancelled')
    const kept = await activity(customer)
    expect(kept).toEqual({ vehicles: 1, lastVisit: visit.toISOString() })

    /* The state before 0221: nothing had ever written either column. */
    await asPlatform(kit, sql`update customers set vehicle_count = 0, last_visit_at = null where id = ${customer}`)
    await asPlatform(kit, sql`update customers set vehicle_count = 9, last_visit_at = now() where id = ${idle}`)
    await asPlatform(kit, sql`select customer_activity_rebuild()`)
    expect(await activity(customer)).toEqual(kept)
    expect(await activity(idle)).toEqual({ vehicles: 0, lastVisit: null })

    const [grant] = await asPlatform<{ allowed: boolean }>(
      kit,
      sql`select has_function_privilege('salis_app', 'customer_activity_rebuild()', 'execute') as allowed`,
    )
    expect(grant?.allowed).toBe(false)
  })
})

describe('what reads the figures', () => {
  it('serves both on the customer list to the manager and the accountant, from the real routes', async () => {
    const created = await call(kit.app, 'POST', '/customers', manager, {
      name: 'Journey Activity',
      phone: '+966 55 731 0042',
    })
    expect(created.status, created.raw).toBe(201)
    const id = created.body._id as string
    const row = async (bearer: string) =>
      (await call(kit.app, 'GET', `/customers?filter[id]=${id}`, bearer)).body.rows[0] as Record<string, unknown>
    expect(await row(manager)).toMatchObject({ vehicles: 0, lastVisitAt: null })

    const vehicle = await call(kit.app, 'POST', '/vehicles', manager, {
      plate: 'ABJ 7310',
      makeModel: 'Toyota Camry 2022',
      customerId: id,
    })
    expect(vehicle.status, vehicle.raw).toBe(201)
    const job = await call(kit.app, 'POST', '/jobs', manager, {
      customerId: id,
      customerName: 'Journey Activity',
      vehicleId: vehicle.body._id,
      vehicleLabel: 'Toyota Camry 2022',
      service: 'maintenance',
    })
    expect(job.status, job.raw).toBe(201)

    for (const bearer of [manager, accountant]) {
      const seen = await row(bearer)
      expect(seen.vehicles).toBe(1)
      expect(Date.now() - new Date(seen.lastVisitAt as string).getTime()).toBeLessThan(60_000)
      expect(seen).not.toHaveProperty('last')
    }

    const removed = await call(kit.app, 'DELETE', `/vehicles/${vehicle.body._id}`, await kit.token('owner'))
    expect(removed.status, removed.raw).toBeLessThan(300)
    expect((await row(manager)).vehicles).toBe(0)
  })

  it('segments and marketing audiences find a customer by their cars and their last card', async () => {
    const lapsed = await insertCustomer(kit, { name: 'Lapsed Activity' })
    await openCard(lapsed, daysAgo(4000))
    for (let i = 0; i < 3; i += 1) await addVehicle(lapsed)
    const back = await insertCustomer(kit, { name: 'Back Activity' })
    await openCard(back, daysAgo(4000))
    await openCard(back, daysAgo(2))
    const never = await insertCustomer(kit, { name: 'Never Activity' })

    await asManager(async (tx) => {
      const members = await listMembers(
        tx,
        SEED.orgId,
        segmentCriteria.parse({ noVisitForDays: 3600, minVehicleCount: 3 }),
        { limit: 50, offset: 0 },
      )
      expect(members.map((m) => m.customerId)).toEqual([lapsed])
      expect(members[0]?.vehicleCount).toBe(3)

      const inactive = (await resolveAudience(tx, 'inactive_days', 3900, 500))?.recipients.map((r) => r.id)
      expect(inactive).toContain(lapsed)
      expect(inactive).not.toContain(back)
      expect(inactive).not.toContain(never)
      const afterVisit = (await resolveAudience(tx, 'after_visit', 2, 500))?.recipients.map((r) => r.id)
      expect(afterVisit).toContain(back)
      expect(afterVisit).not.toContain(lapsed)
    })
  })

  it('no longer lets the eraser take a regular customer who was added long ago', async () => {
    const regular = await insertCustomer(kit, { name: 'Regular Activity' })
    const unused = await insertCustomer(kit, { name: 'Unused Activity' })
    await asPlatform(kit, sql`update customers set created_at = now() - interval '12 years' where id in (${regular}, ${unused})`)
    await openCard(regular, daysAgo(20))

    const plan = await asManager((tx) => customerContactEraser.plan(tx, { olderThan: daysAgo(3650) }))
    expect(plan.sourceIds).toContain(unused)
    expect(plan.sourceIds).not.toContain(regular)
  })
})
