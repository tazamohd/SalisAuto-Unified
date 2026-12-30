/** Maintenance schedules and service-due reminders (MM-03), through the routes.
 *
 *  The arithmetic is proved without a database in `maintenance-due.test.ts`;
 *  this file proves what only a database can:
 *  - a template attaches to a vehicle and the vehicle's next due is computed
 *    from its last service and its odometer;
 *  - a type-specific template is refused for a vehicle of another type;
 *  - the sweep files one inbox notification per rung (`due`, then `overdue`),
 *    never twice for the same rung, never for a snoozed schedule;
 *  - recording a service lifts the snooze and starts a fresh cycle;
 *  - the routes are gated (a technician reads but does not write, a portal
 *    login is refused) and another organization's vehicle is a 404, not a 403.
 *
 *  Dates are derived from the real clock, so the suite does not rot. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { addDaysIso } from '@salis/contract'
import { DEFAULT_ORG_TIMEZONE } from '../src/db/org-timezone'
import { calendarDay } from '../src/modules/maintenance-schedules/maintenance-schedules.service'
import { EVENT_TITLES } from '../src/notifications/events'
import { asPlatform, call, SEED, startKit, type Kit } from './crm-loyalty-kit'
import { technicianAssignedTo } from './workshop-ops-b-helpers'

let kit: Kit
let advisor: string
let technician: string
let customer: string
let neighbour: string

/* The garage's own day, not UTC's: the routes read it through `orgTimeZone`
 * (`calendarDay`), so after 21:00 UTC a UTC date here is already yesterday in
 * Riyadh and "today" would land in the past. */
const today = calendarDay(DEFAULT_ORG_TIMEZONE)

beforeAll(async () => {
  kit = await startKit()
  advisor = await kit.token('advisor')
  technician = await kit.token('technician')
  customer = await kit.token('customer')
  neighbour = await kit.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

let counter = 0
async function insertVehicle(options: { mileageKm?: number; vehicleType?: string | null; orgId?: string; branchId?: string } = {}) {
  counter += 1
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into vehicles (id, org_id, branch_id, plate, make_model, mileage_km, vehicle_type)
        values (${id}, ${options.orgId ?? SEED.orgId}, ${options.branchId ?? SEED.mainBranchId},
                ${`MNT ${2000 + counter}`}, ${'Toyota Camry'}, ${options.mileageKm ?? 0}, ${options.vehicleType ?? null})`,
  )
  return { id, plate: `MNT ${2000 + counter}` }
}

async function makeTemplate(body: Record<string, unknown>) {
  const reply = await call(kit.app, 'POST', '/maintenance-templates', advisor, { name: `Oil ${++counter}`, ...body })
  expect(reply.status).toBe(201)
  return reply.body as { _id: string }
}

async function inboxFor(plate: string, title: string) {
  return asPlatform<{ id: string }>(
    kit,
    sql`select id from notifications where title = ${title} and message like ${plate + '%'} and deleted_at is null`,
  )
}

describe('templates and attaching', () => {
  it('refuses a template with no interval', async () => {
    const reply = await call(kit.app, 'POST', '/maintenance-templates', advisor, { name: 'Nothing' })
    expect(reply.status).toBe(400)
  })

  it('computes next due from the vehicle odometer and the last service', async () => {
    const vehicle = await insertVehicle({ mileageKm: 52_000 })
    const template = await makeTemplate({ intervalKm: 10_000 })
    const attached = await call(kit.app, 'POST', `/vehicles/${vehicle.id}/maintenance`, advisor, {
      templateId: template._id,
      lastServiceKm: 50_000,
      lastServiceAt: today,
    })
    expect(attached.status).toBe(201)
    expect(attached.body).toMatchObject({ dueKm: 60_000, kmRemaining: 8_000, status: 'ok', basis: 'km' })

    const path = `/vehicles/${vehicle.id}/maintenance`
    expect((await call(kit.app, 'GET', path, technician)).status, 'a car on none of their jobs').toBe(404)
    const read = await call(kit.app, 'GET', path, await technicianAssignedTo(kit.harness, { vehicleId: vehicle.id }))
    expect(read.status).toBe(200)
    expect(read.body.rows).toHaveLength(1)
    expect(read.body.rows[0].templateName).toContain('Oil')
  })

  it('defaults the last service reference to the vehicle mileage', async () => {
    const vehicle = await insertVehicle({ mileageKm: 30_000 })
    const template = await makeTemplate({ intervalKm: 5_000 })
    const attached = await call(kit.app, 'POST', `/vehicles/${vehicle.id}/maintenance`, advisor, { templateId: template._id })
    expect(attached.body).toMatchObject({ lastServiceKm: 30_000, dueKm: 35_000 })
  })

  it('refuses a second copy of the same template, and a template for another vehicle type', async () => {
    const vehicle = await insertVehicle({ vehicleType: 'sedan' })
    const any = await makeTemplate({ intervalDays: 180 })
    const truckOnly = await makeTemplate({ intervalKm: 20_000, vehicleType: 'truck' })
    expect((await call(kit.app, 'POST', `/vehicles/${vehicle.id}/maintenance`, advisor, { templateId: any._id })).status).toBe(201)
    expect((await call(kit.app, 'POST', `/vehicles/${vehicle.id}/maintenance`, advisor, { templateId: any._id })).status).toBe(422)
    expect((await call(kit.app, 'POST', `/vehicles/${vehicle.id}/maintenance`, advisor, { templateId: truckOnly._id })).status).toBe(422)

    const read = await call(kit.app, 'GET', `/vehicles/${vehicle.id}/maintenance`, advisor)
    expect(read.body.available.map((t: { _id: string }) => t._id)).not.toContain(truckOnly._id)
  })
})

describe('the reminder sweep', () => {
  it('files one notification per rung and never repeats one', async () => {
    const vehicle = await insertVehicle({ mileageKm: 60_000 })
    const template = await makeTemplate({ intervalKm: 10_000 })
    const schedule = (
      await call(kit.app, 'POST', `/vehicles/${vehicle.id}/maintenance`, advisor, {
        templateId: template._id,
        lastServiceKm: 50_000,
        lastServiceAt: today,
      })
    ).body

    const first = await call(kit.app, 'POST', '/maintenance-schedules/remind', advisor)
    expect(first.status).toBe(200)
    expect(first.body.reminders.filter((r: { plate: string }) => r.plate === vehicle.plate)).toEqual([
      expect.objectContaining({ status: 'due' }),
    ])
    expect(await inboxFor(vehicle.plate, EVENT_TITLES.serviceDue)).toHaveLength(1)

    await call(kit.app, 'POST', '/maintenance-schedules/remind', advisor)
    expect(await inboxFor(vehicle.plate, EVENT_TITLES.serviceDue)).toHaveLength(1)

    await asPlatform(kit, sql`update vehicles set mileage_km = 60_500 where id = ${vehicle.id}`)
    await call(kit.app, 'POST', '/maintenance-schedules/remind', advisor)
    expect(await inboxFor(vehicle.plate, EVENT_TITLES.serviceOverdue)).toHaveLength(1)
    await call(kit.app, 'POST', '/maintenance-schedules/remind', advisor)
    expect(await inboxFor(vehicle.plate, EVENT_TITLES.serviceOverdue)).toHaveLength(1)

    // A recorded service starts a new cycle: nothing is due, nothing is sent.
    const serviced = await call(kit.app, 'POST', `/maintenance-schedules/${schedule._id}/serviced`, advisor, {
      km: 60_500,
      date: today,
    })
    expect(serviced.body).toMatchObject({ status: 'ok', dueKm: 70_500 })
    const after = await call(kit.app, 'POST', '/maintenance-schedules/remind', advisor)
    expect(after.body.reminders.filter((r: { plate: string }) => r.plate === vehicle.plate)).toHaveLength(0)
  })

  it('holds a snoozed schedule and releases it when unsnoozed', async () => {
    const vehicle = await insertVehicle({ mileageKm: 90_000 })
    const template = await makeTemplate({ intervalKm: 10_000 })
    const schedule = (
      await call(kit.app, 'POST', `/vehicles/${vehicle.id}/maintenance`, advisor, {
        templateId: template._id,
        lastServiceKm: 70_000,
        lastServiceAt: today,
      })
    ).body

    const snoozed = await call(kit.app, 'POST', `/maintenance-schedules/${schedule._id}/snooze`, advisor, {
      until: addDaysIso(today, 7),
    })
    expect(snoozed.body).toMatchObject({ status: 'overdue', snoozed: true })
    await call(kit.app, 'POST', '/maintenance-schedules/remind', advisor)
    expect(await inboxFor(vehicle.plate, EVENT_TITLES.serviceOverdue)).toHaveLength(0)

    await call(kit.app, 'POST', `/maintenance-schedules/${schedule._id}/unsnooze`, advisor)
    await call(kit.app, 'POST', '/maintenance-schedules/remind', advisor)
    expect(await inboxFor(vehicle.plate, EVENT_TITLES.serviceOverdue)).toHaveLength(1)
  })

  it('refuses a snooze that ends today or runs past 90 days', async () => {
    const vehicle = await insertVehicle()
    const template = await makeTemplate({ intervalDays: 30 })
    const schedule = (await call(kit.app, 'POST', `/vehicles/${vehicle.id}/maintenance`, advisor, { templateId: template._id })).body
    for (const until of [today, addDaysIso(today, 91)]) {
      expect((await call(kit.app, 'POST', `/maintenance-schedules/${schedule._id}/snooze`, advisor, { until })).status).toBe(422)
    }
  })
})

describe('access', () => {
  it('lets a technician read but not write or sweep', async () => {
    const vehicle = await insertVehicle()
    const template = await makeTemplate({ intervalDays: 30 })
    expect((await call(kit.app, 'GET', '/maintenance-templates', technician)).status).toBe(200)
    expect((await call(kit.app, 'POST', `/vehicles/${vehicle.id}/maintenance`, technician, { templateId: template._id })).status).toBe(403)
    expect((await call(kit.app, 'POST', '/maintenance-schedules/remind', technician)).status).toBe(403)
  })

  it('refuses a customer portal login outright', async () => {
    const vehicle = await insertVehicle()
    expect((await call(kit.app, 'GET', `/vehicles/${vehicle.id}/maintenance`, customer)).status).toBe(403)
    expect((await call(kit.app, 'GET', '/maintenance-templates', customer)).status).toBe(403)
  })

  it('answers 404, not 403, for another organization\'s vehicle and schedule', async () => {
    const vehicle = await insertVehicle()
    const template = await makeTemplate({ intervalDays: 30 })
    const schedule = (await call(kit.app, 'POST', `/vehicles/${vehicle.id}/maintenance`, advisor, { templateId: template._id })).body
    expect((await call(kit.app, 'GET', `/vehicles/${vehicle.id}/maintenance`, neighbour)).status).toBe(404)
    expect((await call(kit.app, 'POST', `/maintenance-schedules/${schedule._id}/snooze`, neighbour, { until: addDaysIso(today, 3) })).status).toBe(404)
    expect((await call(kit.app, 'GET', '/maintenance-templates', neighbour)).body.rows).toEqual([])
  })
})
