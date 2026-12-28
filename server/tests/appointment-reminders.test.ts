/** Appointment reminders (BLK-013 wave 2, pack AG): a reminder for a real
 *  appointment, a send through A1 messaging, and a status that is what the
 *  transport answered — never "delivered". */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { reminderSendAt } from '@salis/contract'
import { asPlatform, call, insertAppointment, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let frontdesk: string

beforeAll(async () => {
  kit = await startKit()
  frontdesk = await kit.token('frontdesk')
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

async function schedule(appointmentId: string, body: Record<string, unknown> = { channel: 'sms', offsetMinutes: 1440 }, bearer = frontdesk) {
  return call(kit.app, 'POST', `/appointments/${appointmentId}/reminders`, bearer, body)
}

describe('scheduling a reminder', () => {
  it('queues a reminder the offset before the appointment starts', async () => {
    const customerId = await insertCustomer(kit)
    const appointmentId = await insertAppointment(kit, { customerId, daysAhead: 3 })
    const created = await schedule(appointmentId)
    expect(created.status, created.raw).toBe(201)
    expect(created.body.status).toBe('queued')
    expect(created.body.attempts).toBe(0)

    const [appointment] = await asPlatform<{ scheduled_date: string; start_minute: number }>(
      kit,
      sql`select scheduled_date::text, start_minute from appointments where id = ${appointmentId}`,
    )
    expect(created.body.sendAt).toBe(reminderSendAt(appointment!.scheduled_date, appointment!.start_minute, 1440).toISOString())

    const duplicate = await schedule(appointmentId)
    expect(duplicate.status).toBe(409)
  })

  it('refuses an appointment with no customer, one already past, and a cancelled one', async () => {
    const unlinked = await insertAppointment(kit, { customerId: null, daysAhead: 2 })
    expect((await schedule(unlinked)).status).toBe(422)
    const customerId = await insertCustomer(kit)
    const past = await insertAppointment(kit, { customerId, daysAhead: -2 })
    expect((await schedule(past)).status).toBe(422)
    const cancelled = await insertAppointment(kit, { customerId, daysAhead: 2, status: 'cancelled' })
    expect((await schedule(cancelled)).status).toBe(422)
  })

  it('validates the offset and channel', async () => {
    const appointmentId = await insertAppointment(kit, { customerId: await insertCustomer(kit), daysAhead: 2 })
    expect((await schedule(appointmentId, { channel: 'sms', offsetMinutes: 1 })).status).toBe(400)
    expect((await schedule(appointmentId, { channel: 'pigeon', offsetMinutes: 60 })).status).toBe(400)
    expect((await schedule(appointmentId, { channel: 'sms', offsetMinutes: 60.5 })).status).toBe(400)
  })
})

describe('sending a reminder', () => {
  it('unconfigured: answers 503 naming the settings, and records refused_unconfigured', async () => {
    const appointmentId = await insertAppointment(kit, { customerId: await insertCustomer(kit), daysAhead: 4 })
    const reminder = (await schedule(appointmentId)).body
    const refused = await call(kit.app, 'POST', `/appointment-reminders/${reminder.id}/send`, frontdesk)
    expect(refused.status).toBe(503)
    expect(refused.body.error.message).toContain('MESSAGING_PROVIDER_TOKEN')

    const list = await call(kit.app, 'GET', '/appointment-reminders', frontdesk)
    const row = list.body.rows.find((r: { id: string }) => r.id === reminder.id)
    expect(row.status).toBe('refused_unconfigured')
    expect(row.attempts).toBe(1)
    expect(list.body.messaging.configured).toBe(false)
    expect(list.body.scheduler).toBe(false)
  })

  it('mock: records sent_mock, flags mock, and will not send the same reminder twice', async () => {
    const appointmentId = await insertAppointment(kit, { customerId: await insertCustomer(kit), daysAhead: 5 })
    const reminder = (await schedule(appointmentId, { channel: 'whatsapp', offsetMinutes: 120 })).body
    const sent = await call(kit.mockApp, 'POST', `/appointment-reminders/${reminder.id}/send`, frontdesk)
    expect(sent.status, sent.raw).toBe(200)
    expect(sent.body.status).toBe('sent_mock')
    expect(sent.body.mock).toBe(true)
    expect(sent.raw).not.toMatch(/"delivered"/)
    expect((await call(kit.mockApp, 'POST', `/appointment-reminders/${reminder.id}/send`, frontdesk)).status).toBe(409)
  })

  it('lets a refused reminder be sent again once a transport accepts it', async () => {
    const appointmentId = await insertAppointment(kit, { customerId: await insertCustomer(kit), daysAhead: 6 })
    const reminder = (await schedule(appointmentId)).body
    expect((await call(kit.app, 'POST', `/appointment-reminders/${reminder.id}/send`, frontdesk)).status).toBe(503)
    const retried = await call(kit.mockApp, 'POST', `/appointment-reminders/${reminder.id}/send`, frontdesk)
    expect(retried.status).toBe(200)
    expect(retried.body.attempts).toBe(2)
  })

  it('counts every reminder server-side and names delivery and no-shows as untracked', async () => {
    const before = (await call(kit.app, 'GET', '/appointment-reminders', frontdesk)).body.summary
    const appointmentId = await insertAppointment(kit, { customerId: await insertCustomer(kit), daysAhead: 1 })
    /* Two days' notice for an appointment tomorrow: due already. */
    await schedule(appointmentId, { channel: 'sms', offsetMinutes: 2880 })
    const after = (await call(kit.app, 'GET', '/appointment-reminders', frontdesk)).body
    expect(after.summary.total).toBe(before.total + 1)
    expect(after.summary.queued).toBe(before.queued + 1)
    expect(after.summary.due).toBe(before.due + 1)
    expect(after.summary.deliveryTracked).toBe(false)
    expect(after.summary.noShowTracked).toBe(false)
  })
})

describe('boundaries', () => {
  it('refuses a customer login outright, though it holds appointments: v', async () => {
    const customer = await kit.token('customer', { customerId: await insertCustomer(kit) })
    expect((await call(kit.app, 'GET', '/appointment-reminders', customer)).status).toBe(403)
  })

  it('refuses a role without appointments, and needs appointments:e to send', async () => {
    const accountant = await kit.token('accountant')
    expect((await call(kit.app, 'GET', '/appointment-reminders', accountant)).status).toBe(403)
    const appointmentId = await insertAppointment(kit, { customerId: await insertCustomer(kit), daysAhead: 7 })
    const reminder = (await schedule(appointmentId)).body
    const tech = await kit.token('technician', { sub: SEED.techUserId })
    expect((await call(kit.mockApp, 'POST', `/appointment-reminders/${reminder.id}/send`, tech)).status).toBe(403)
  })

  it('answers 404 across tenants, and keeps a branch-scoped role to its branch', async () => {
    const appointmentId = await insertAppointment(kit, { customerId: await insertCustomer(kit), daysAhead: 8 })
    const reminder = (await schedule(appointmentId)).body
    const foreign = await kit.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await call(kit.mockApp, 'POST', `/appointment-reminders/${reminder.id}/send`, foreign)).status).toBe(404)
    expect((await schedule(appointmentId, { channel: 'whatsapp', offsetMinutes: 60 }, foreign)).status).toBe(404)

    const elsewhere = await insertAppointment(kit, {
      customerId: await insertCustomer(kit, { branchId: SEED.secondBranchId }),
      daysAhead: 8,
      branchId: SEED.secondBranchId,
    })
    const owner = await kit.token('owner')
    const theirs = (await schedule(elsewhere, { channel: 'sms', offsetMinutes: 60 }, owner)).body
    const list = await call(kit.app, 'GET', '/appointment-reminders', frontdesk)
    expect(list.body.rows.find((r: { id: string }) => r.id === theirs.id)).toBeUndefined()
  })

  it('shows a technician only the reminders of their own appointments', async () => {
    const [tech] = await asPlatform<{ id: string }>(
      kit,
      sql`select id from technicians where org_id = ${SEED.orgId} and user_id = ${SEED.techUserId} limit 1`,
    )
    if (!tech) throw new Error('the seed carries no technician row for the demo login')
    const [otherTech] = await asPlatform<{ id: string }>(
      kit,
      sql`select id from technicians where org_id = ${SEED.orgId} and (user_id is null or user_id <> ${SEED.techUserId}) order by id limit 1`,
    )
    const owner = await kit.token('owner')
    const mine = await insertAppointment(kit, { customerId: await insertCustomer(kit), daysAhead: 9, technicianId: tech!.id })
    /* A colleague's technician record is not mine. */
    const colleagues = await insertAppointment(kit, { customerId: await insertCustomer(kit), daysAhead: 9, technicianId: otherTech?.id ?? null })
    /* A user id in `technician_id` names no technician record. */
    const notMine = await insertAppointment(kit, { customerId: await insertCustomer(kit), daysAhead: 9, technicianId: SEED.techUserId })
    const unassigned = await insertAppointment(kit, { customerId: await insertCustomer(kit), daysAhead: 9 })
    const a = (await schedule(mine, { channel: 'sms', offsetMinutes: 60 }, owner)).body
    const b = (await schedule(notMine, { channel: 'sms', offsetMinutes: 60 }, owner)).body
    const c = (await schedule(unassigned, { channel: 'sms', offsetMinutes: 60 }, owner)).body
    const d = (await schedule(colleagues, { channel: 'sms', offsetMinutes: 60 }, owner)).body
    const bearer = await kit.token('technician', { sub: SEED.techUserId })
    const list = await call(kit.app, 'GET', '/appointment-reminders', bearer)
    expect(list.status, list.raw).toBe(200)
    const ids = list.body.rows.map((r: { id: string }) => r.id)
    /* `appointments.r_own` narrows the own scope to appointments assigned to
     * the technician row whose `user_id = app_user()` (0218), and the reminder
     * inherits exactly that. */
    expect(ids).toContain(a.id)
    expect(ids).not.toContain(b.id)
    expect(ids).not.toContain(c.id)
    expect(ids).not.toContain(d.id)
  })
})
