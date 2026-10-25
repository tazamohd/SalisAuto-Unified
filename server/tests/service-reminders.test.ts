/** Service reminders (kilometre-based): a reminder due at a mileage, on a
 *  date, or both — whichever arrives first.
 *
 *  The km half is asserted at the HTTP surface the way CC-04's rollback rule
 *  is: a check-in reading that crosses a reminder's threshold makes it due,
 *  in the capture's own transaction. The date half is asserted through the
 *  list route, because that is the moment the deployment evaluates it — there
 *  is no scheduler, and the list says so. The send is asserted against what
 *  the transport answered: 503 and still `due` when none is configured, never
 *  a pretended dispatch. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { asPlatform, call, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let owner: string

beforeAll(async () => {
  kit = await startKit()
  owner = await kit.token('owner')
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

/** A vehicle at a known mileage — the seed holds none at a known figure, and
 *  the rule under test is about one vehicle's own odometer. */
async function insertVehicle(
  kit: Kit,
  options: { mileageKm: number; customerId?: string | null; orgId?: string },
): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km, customer_id)
        values (${id}, ${options.orgId ?? SEED.orgId}, ${SEED.mainBranchId}, ${`SR${id.slice(-6)}`},
                'Toyota Hilux 2023', 'Service Reminder Fixture', ${options.mileageKm}, ${options.customerId ?? null})`,
  )
  return id
}

const create = (body: Record<string, unknown>, bearer = owner) =>
  call(kit.app, 'POST', '/service-reminders', bearer, body)
const list = (bearer = owner, vehicleId?: string) =>
  call(kit.app, 'GET', `/service-reminders${vehicleId ? `?vehicleId=${vehicleId}` : ''}`, bearer)
const send = (id: string, bearer = owner, appOverride?: 'mock') =>
  call(appOverride === 'mock' ? kit.mockApp : kit.app, 'POST', `/service-reminders/${id}/send`, bearer)
const patchStatus = (id: string, body: Record<string, unknown>, bearer = owner) =>
  call(kit.app, 'PATCH', `/service-reminders/${id}/status`, bearer, body)

/** A reminder due yesterday, via the date bound: created through the API, so
 *  the create-time evaluation is exercised too. */
async function bornDueReminder(vehicleId: string, _customerId: string): Promise<{ id: string; version: number }> {
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
  const created = await create({ vehicleId, serviceType: 'oil_change', dueDate: yesterday })
  expect(created.status, created.raw).toBe(201)
  expect(created.body.status).toBe('due')
  return created.body
}

describe('creating a reminder', () => {
  it('files a manual reminder pending while both of its bounds are in the future', async () => {
    const customerId = await insertCustomer(kit)
    const vehicleId = await insertVehicle(kit, { mileageKm: 50_000, customerId })
    const created = await create({
      vehicleId,
      serviceType: 'oil_change',
      dueKm: 60_000,
      dueDate: '2027-06-01',
    })
    expect(created.status, created.raw).toBe(201)
    expect(created.body.status).toBe('pending')
    expect(created.body.createdFrom).toBe('manual')
    expect(created.body.dueKm).toBe(60_000)

    const rows = (await list(owner, vehicleId)).body.rows
    expect(rows).toHaveLength(1)
    expect(rows[0].status).toBe('pending')
    expect(rows[0].plate).toBeTruthy()
  })

  it('refuses a reminder due on neither bound, a manual one naming a source, and a job one naming none', async () => {
    const customerId = await insertCustomer(kit)
    const vehicleId = await insertVehicle(kit, { mileageKm: 50_000, customerId })
    expect(
      (await create({ vehicleId, serviceType: 'oil_change' })).status,
    ).toBe(400)
    expect(
      (await create({ vehicleId, serviceType: 'oil_change', dueKm: 60_000, createdFrom: 'manual', sourceId: ulid() }))
        .status,
    ).toBe(400)
    expect(
      (await create({ vehicleId, serviceType: 'oil_change', dueKm: 60_000, createdFrom: 'job' })).status,
    ).toBe(400)
  })

  it('names a missing source row 404, and a foreign tenant vehicle 404', async () => {
    const customerId = await insertCustomer(kit)
    const vehicleId = await insertVehicle(kit, { mileageKm: 50_000, customerId })
    expect(
      (
        await create({
          vehicleId,
          serviceType: 'oil_change',
          dueKm: 60_000,
          createdFrom: 'job',
          sourceId: ulid(),
        })
      ).status,
    ).toBe(404)
    const foreignVehicle = await insertVehicle(kit, { mileageKm: 50_000, orgId: SEED.otherOrgId })
    expect(
      (await create({ vehicleId: foreignVehicle, serviceType: 'oil_change', dueKm: 60_000 })).status,
    ).toBe(404)
  })

  it('a reminder born past its date lands due, and the list says there is no scheduler', async () => {
    const customerId = await insertCustomer(kit)
    const vehicleId = await insertVehicle(kit, { mileageKm: 50_000, customerId })
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
    const created = await create({ vehicleId, serviceType: 'brake_pads', dueDate: yesterday })
    expect(created.status, created.raw).toBe(201)
    expect(created.body.status).toBe('due')

    const body = (await list(owner, vehicleId)).body
    expect(body.rows[0].status).toBe('due')
    expect(body.summary.due).toBeGreaterThanOrEqual(1)
    expect(body.scheduler).toBe(false)
  })
})

describe('the kilometre bound', () => {
  it('the odometer capture makes the reminder due, in the capture transaction', async () => {
    const customerId = await insertCustomer(kit)
    const vehicleId = await insertVehicle(kit, { mileageKm: 50_000, customerId })
    const created = await create({ vehicleId, serviceType: 'oil_change', dueKm: 55_000 })
    expect(created.body.status).toBe('pending')

    /* A check-in reading past the threshold — the same capture CC-04 uses. */
    const job = await call(kit.app, 'POST', '/jobs', owner, {
      customerName: 'Service Reminder Fixture',
      vehicleLabel: 'Toyota Hilux 2023',
      vehicleId,
      odometerKm: 56_000,
      service: 'maintenance',
    })
    expect(job.status, job.raw).toBe(201)

    const rows = (await list(owner, vehicleId)).body.rows
    expect(rows[0].status).toBe('due')
  })

  it('a reading below the threshold leaves the reminder pending', async () => {
    const customerId = await insertCustomer(kit)
    const vehicleId = await insertVehicle(kit, { mileageKm: 50_000, customerId })
    await create({ vehicleId, serviceType: 'oil_change', dueKm: 90_000 })

    const job = await call(kit.app, 'POST', '/jobs', owner, {
      customerName: 'Service Reminder Fixture',
      vehicleLabel: 'Toyota Hilux 2023',
      vehicleId,
      odometerKm: 52_000,
      service: 'maintenance',
    })
    expect(job.status, job.raw).toBe(201)
    expect((await list(owner, vehicleId)).body.rows[0].status).toBe('pending')
  })
})

describe('sending a reminder', () => {
  it('unconfigured: answers 503 naming the settings, and the reminder stays due', async () => {
    const customerId = await insertCustomer(kit)
    const vehicleId = await insertVehicle(kit, { mileageKm: 5_000, customerId })
    const reminder = await bornDueReminder(vehicleId, customerId)
    const refused = await send(reminder.id)
    expect(refused.status).toBe(503)
    expect(refused.body.error.message).toContain('MESSAGING_PROVIDER_TOKEN')

    const row = (await list(owner, vehicleId)).body.rows.find(
      (r: { id: string }) => r.id === reminder.id,
    )
    expect(row.status).toBe('due')
    expect(row.sentAt).toBeNull()
    expect((await list(owner)).body.messaging.configured).toBe(false)
  })

  it('mock: marks it sent, and a second send is refused', async () => {
    const customerId = await insertCustomer(kit)
    const vehicleId = await insertVehicle(kit, { mileageKm: 5_000, customerId })
    const reminder = await bornDueReminder(vehicleId, customerId)
    const sent = await send(reminder.id, owner, 'mock')
    expect(sent.status, sent.raw).toBe(200)
    expect(sent.body.status).toBe('sent')
    expect(sent.body.sentAt).toBeTruthy()

    const again = await send(reminder.id, owner, 'mock')
    expect(again.status).toBe(422)
    expect(again.body.error.code).toBe('rule_violated')
  })

  it('refuses to send a reminder that is not due', async () => {
    const customerId = await insertCustomer(kit)
    const vehicleId = await insertVehicle(kit, { mileageKm: 50_000, customerId })
    const created = await create({ vehicleId, serviceType: 'oil_change', dueKm: 90_000 })
    const refused = await send(created.body.id, owner, 'mock')
    expect(refused.status).toBe(422)
    expect(refused.body.error.message).toContain('not due')
  })
})

describe('the status patch', () => {
  it('follows the transition table, honours the version, and refuses to mark sent', async () => {
    const customerId = await insertCustomer(kit)
    const vehicleId = await insertVehicle(kit, { mileageKm: 5_000, customerId })
    const reminder = await bornDueReminder(vehicleId, customerId)

    /* `sent` is the send route's to award, nobody else's. */
    expect((await patchStatus(reminder.id, { status: 'sent', version: reminder.version })).status).toBe(422)
    /* A stale version is a conflict, not a silent overwrite. */
    expect((await patchStatus(reminder.id, { status: 'done', version: reminder.version + 5 })).status).toBe(409)

    const done = await patchStatus(reminder.id, { status: 'done', version: reminder.version })
    expect(done.status, done.raw).toBe(200)
    expect(done.body.status).toBe('done')

    /* `done` is terminal. */
    expect((await patchStatus(reminder.id, { status: 'pending', version: done.body.version })).status).toBe(422)
  })

  it('will not dismiss a reminder that does not exist here', async () => {
    const foreign = await insertVehicle(kit, { mileageKm: 5_000, orgId: SEED.otherOrgId })
    const theirs = await create(
      { vehicleId: foreign, serviceType: 'oil_change', dueKm: 9_000 },
      await kit.token('owner', { orgId: SEED.otherOrgId }),
    )
    expect((await patchStatus(theirs.body.id, { status: 'dismissed', version: 1 })).status).toBe(404)
  })
})

describe('boundaries', () => {
  it('refuses a customer login outright, though the vehicle is theirs', async () => {
    const customerId = await insertCustomer(kit)
    const customer = await kit.token('customer', { customerId })
    expect((await list(customer)).status).toBe(403)
    expect(
      (await create({ vehicleId: ulid(), serviceType: 'oil_change', dueKm: 1_000 }, customer)).status,
    ).toBe(403)
  })

  it('keeps another tenant out of the list and the actions', async () => {
    const foreignOwner = await kit.token('owner', { orgId: SEED.otherOrgId })
    const customerId = await insertCustomer(kit)
    const vehicleId = await insertVehicle(kit, { mileageKm: 5_000, customerId })
    const reminder = await bornDueReminder(vehicleId, customerId)

    /* The list is filtered by this vehicle, not asserted empty: an earlier
     * test in this file leaves a reminder in the other organisation (the one
     * 'will not dismiss a reminder that does not exist here' files), so the
     * other tenant's list is not empty - what must not be in it is a reminder
     * on this vehicle. */
    expect((await list(foreignOwner, vehicleId)).body.rows).toHaveLength(0)
    expect((await send(reminder.id, foreignOwner, 'mock')).status).toBe(404)
  })
})
