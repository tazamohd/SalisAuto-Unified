/** Campaigns that go out later and by themselves (BOARD-030), against the
 *  database, through the real routes and the real job. The provider is a
 *  recorder: it keeps what it was handed and answers as told.
 *
 *  Each test sells a make of car nobody else drives, so its audience is its own
 *  customers and no seed row. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import type { CampaignOverview } from '@salis/contract'
import { buildApp } from '../src/app'
import { withTenant } from '../src/db/tenant'
import { MessagingUnavailable, type MessagingDispatch, type MessagingTransport } from '../src/integrations/messaging'
import { campaignDiscoveryPrincipal, runCampaignTick } from '../src/jobs/campaign-sends'
import type { CampaignSender } from '../src/modules/campaigns/campaigns.service'
import { ANONYMISED_PREFIX } from '../src/retention/ports/eraser'
import { asPlatform, call, insertAppointment, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let app: FastifyInstance
let owner: string
const handed: MessagingDispatch[] = []
let answer: (message: MessagingDispatch) => void | Promise<void> = () => {}

const recorder: MessagingTransport = {
  name: 'recorder',
  configured: true,
  async dispatch(message) {
    await answer(message)
    handed.push(message)
    return { dispatchedAt: new Date().toISOString(), mock: false, accepted: 1, refused: 0 }
  },
}
const sender: CampaignSender = { transport: recorder, whatsapp: true, whatsappRequires: [] }

beforeAll(async () => {
  kit = await startKit()
  app = await buildApp({ db: kit.harness.handle.db, env: kit.harness.env, messagingTransport: recorder })
  await app.ready()
  owner = await kit.token('owner')
}, 120_000)

afterAll(async () => {
  await app?.close()
  await kit?.close()
})

beforeEach(() => {
  handed.length = 0
  answer = () => {}
})

const run = <T = Record<string, unknown>>(query: ReturnType<typeof sql>) => asPlatform<T>(kit, query)
const post = (url: string, body: unknown = {}, bearer = owner) => call(app, 'POST', url, bearer, body)
const get = (url: string, bearer = owner) => call(app, 'GET', url, bearer)
const tick = (now?: Date) =>
  runCampaignTick({ db: kit.harness.handle.db, log: app.log, sender }, now)
const page = async (bearer = owner) => {
  const reply = await get('/crm/campaign-overview', bearer)
  expect(reply.status, reply.raw).toBe(200)
  return reply.body as CampaignOverview
}
const riyadh = (hour: number) => {
  const day = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10)
  return new Date(`${day}T${String(hour).padStart(2, '0')}:00:00+03:00`)
}

let makes = 0
const newMake = () => `Make${(makes += 1)}`

const consent = (customerId: string, channel: string, decision = 'granted', orgId: string = SEED.orgId) =>
  run(sql`insert into marketing_consent_records (id, org_id, customer_id, channel, decision, policy_version, locale)
          values (${ulid()}, ${orgId}, ${customerId}, ${channel}, ${decision}, '2026-01', 'ar')`)

async function car(customerId: string, make: string, orgId: string = SEED.orgId) {
  const id = ulid()
  await run(sql`insert into vehicles (id, org_id, plate, make_model, vehicle_brand, customer_id)
                values (${id}, ${orgId}, ${id.slice(-8)}, ${`${make} One`}, ${make}, ${customerId})`)
  return id
}

/** A customer who drives `make` and agreed to offers on each of `channels`. */
async function driver(make: string, channels: string[] = ['sms'], options: Parameters<typeof insertCustomer>[1] = {}) {
  const id = await insertCustomer(kit, options)
  await car(id, make, options.orgId)
  for (const channel of channels) await consent(id, channel, 'granted', options.orgId)
  return id
}

const body = (make: string, more: Record<string, unknown> = {}) => ({
  name: `Offer ${make}`,
  channel: 'sms',
  audience: { groups: ['make'], make },
  message: 'Hello {{customer.name}}, from {{org.name}}',
  when: { kind: 'now' },
  ...more,
})
async function scheduled(make: string, more: Record<string, unknown> = {}, bearer = owner) {
  const reply = await post('/crm/campaign-sends', body(make, more), bearer)
  expect(reply.status, reply.raw).toBe(201)
  return reply.body as { id: string; scheduledAt: string; agreed: number }
}
const messagesOf = (campaignId: string) =>
  run<{ customer_id: string; status: string }>(sql`select customer_id, status from campaign_messages where campaign_id = ${campaignId}`)
const rowOf = async (id: string) => (await page()).campaigns.find((campaign) => campaign.id === id)!
const makeDue = (id: string) =>
  run(sql`with moved as (update campaigns set scheduled_at = now() - interval '1 minute' where id = ${id})
          update campaign_settings set next_send_at = now() - interval '1 minute' where org_id = ${SEED.orgId}`)

describe('who it is for', () => {
  const count = async (query: string, bearer = owner) => {
    const reply = await get(`/crm/campaign-audience?${query}`, bearer)
    expect(reply.status, reply.raw).toBe(200)
    return reply.body as { matched: number; agreed: { whatsapp: number; sms: number } }
  }

  it('counts a customer in two groups once, and who agreed on each channel', async () => {
    const make = newMake()
    const both = await driver(make, ['sms', 'whatsapp'], { lastVisitDaysAgo: 400 })
    await driver(make, [])
    const withdrew = await driver(make, ['sms'])
    await consent(withdrew, 'sms', 'withdrawn')
    expect(await count(`groups=make&make=${make}`)).toEqual({ matched: 3, agreed: { whatsapp: 1, sms: 1 } })
    const lapsed = await count('groups=not_seen')
    expect((await count(`groups=not_seen,make&make=${make.toLowerCase()}`)).matched).toBe(lapsed.matched + 2)
    await run(sql`update customers set phone = ${`${ANONYMISED_PREFIX}${both}`} where id = ${both}`)
    expect((await count(`groups=make&make=${make}`)).agreed).toEqual({ whatsapp: 0, sms: 0 })
  })

  it('knows a car due for service, and one with no air-conditioning work this year', async () => {
    const due = await count('groups=service_due')
    const noAc = await count('groups=no_ac_service')
    const id = await insertCustomer(kit)
    const vehicleId = await car(id, newMake())
    await run(sql`insert into service_reminders (id, org_id, vehicle_id, service_type, due_date, created_from, status)
                  values (${ulid()}, ${SEED.orgId}, ${vehicleId}, 'Oil', current_date - 1, 'manual', 'pending')`)
    expect((await count('groups=service_due')).matched).toBe(due.matched + 1)
    expect((await count('groups=no_ac_service')).matched).toBe(noAc.matched + 1)
    const invoiceId = ulid()
    await run(sql`insert into invoices (id, org_id, code, customer_id, customer_name, due_date, status)
                  values (${invoiceId}, ${SEED.orgId}, ${`AC-${invoiceId.slice(-8)}`}, ${id}, 'x', current_date, 'unpaid')`)
    await run(sql`insert into invoice_lines (id, org_id, invoice_id, description, description_ar, kind, qty, unit_price_halalas, sort)
                  values (${ulid()}, ${SEED.orgId}, ${invoiceId}, 'Gas', 'تعبئة غاز المكيف', 'labour', 1, 100, 0)`)
    expect((await count('groups=no_ac_service')).matched).toBe(noAc.matched)
  })

  it('is for staff who work with customers, and never names another workshop’s', async () => {
    const make = newMake()
    await driver(make, ['sms'], { orgId: SEED.otherOrgId, branchId: null })
    expect((await count(`groups=make&make=${make}`)).matched).toBe(0)
    for (const role of ['technician', 'accountant', 'customer'] as const) {
      expect((await get('/crm/campaign-overview', await kit.token(role))).status, role).toBe(403)
      expect((await post('/crm/campaign-sends', body(make), await kit.token(role))).status, role).toBe(403)
    }
    expect((await get('/crm/campaign-audience?groups=')).status).toBe(400)
    expect((await get('/crm/campaign-audience?groups=make')).status).toBe(400)
  })
})

describe('sending', () => {
  it('goes to those who agreed, with their name in it, and is then finished', async () => {
    const make = newMake()
    const yes = await driver(make, ['sms'], { name: 'Hind' })
    await driver(make, [])
    const { id, agreed } = await scheduled(make)
    expect(agreed).toBe(1)
    expect(await rowOf(id)).toMatchObject({ status: 'scheduled', sent: 0, cancellable: true })

    await tick()
    expect(handed).toHaveLength(1)
    expect(handed[0]).toMatchObject({ campaignId: id, channel: 'sms' })
    expect((handed[0] as { message: string }).message).toMatch(/^Hello Hind, from .+/)
    expect(await messagesOf(id)).toEqual([{ customer_id: yes, status: 'sent' }])
    expect(await rowOf(id)).toMatchObject({ status: 'completed', sent: 1, waiting: 0, cancellable: false })
    await tick()
    expect(handed).toHaveLength(1)
  })

  it('reaches every customer of a long list once, over as many ticks as it takes', async () => {
    const make = newMake()
    await run(sql`
      with people as (
        insert into customers (id, org_id, name, phone)
        select upper(substr(md5(${make} || n), 1, 26)), ${SEED.orgId}, 'Many ' || n, '+9665' || (70000000 + n)
          from generate_series(1, 230) n returning id),
      cars as (
        insert into vehicles (id, org_id, plate, make_model, vehicle_brand, customer_id)
        select id, ${SEED.orgId}, right(id, 8), ${make}, ${make}, id from people)
      insert into marketing_consent_records (id, org_id, customer_id, channel, decision, policy_version, locale)
      select id, ${SEED.orgId}, id, 'sms', 'granted', '2026-01', 'ar' from people`)
    const { id, agreed } = await scheduled(make)
    expect(agreed).toBe(230)
    await tick()
    expect(await rowOf(id)).toMatchObject({ status: 'running', sent: 200, waiting: 30 })
    await tick()
    expect(await rowOf(id)).toMatchObject({ status: 'completed', sent: 230, waiting: 0 })
    expect(new Set(handed.map((message) => (message as { recipients: string[] }).recipients[0])).size).toBe(230)
  }, 60_000)

  it('leaves out a customer who withdrew after it was scheduled, or while it was going', async () => {
    const make = newMake()
    const before = await driver(make)
    const during = await driver(make)
    const stays = await driver(make)
    const { id } = await scheduled(make)
    await consent(before, 'sms', 'withdrawn')
    await run(sql`update campaigns set status = 'running' where id = ${id}`)
    for (const customerId of [during, stays]) {
      await run(sql`insert into campaign_messages (id, org_id, campaign_id, customer_id, channel)
                    values (${ulid()}, ${SEED.orgId}, ${id}, ${customerId}, 'sms')`)
    }
    await consent(during, 'sms', 'withdrawn')
    await tick()
    expect(handed).toHaveLength(1)
    expect((await messagesOf(id)).sort((a, b) => a.status.localeCompare(b.status))).toEqual([
      { customer_id: stays, status: 'sent' },
      { customer_id: during, status: 'skipped' },
    ])
  })

  it('reads consent again before each message, not once for the list', async () => {
    const make = newMake()
    const people = [await driver(make), await driver(make), await driver(make)]
    const { id } = await scheduled(make)
    /* While the first message is with the provider, everybody withdraws. */
    answer = async () => {
      answer = () => {}
      for (const customerId of people) await consent(customerId, 'sms', 'withdrawn')
    }
    await tick()
    expect(handed).toHaveLength(1)
    expect((await messagesOf(id)).map((message) => message.status).sort()).toEqual(['sent', 'skipped', 'skipped'])
    expect(await rowOf(id)).toMatchObject({ status: 'completed', sent: 1, waiting: 0 })
  })

  it('does not write to a customer deleted while it was going', async () => {
    const make = newMake()
    const customerId = await driver(make)
    const { id } = await scheduled(make)
    await run(sql`update campaigns set status = 'running' where id = ${id}`)
    await run(sql`insert into campaign_messages (id, org_id, campaign_id, customer_id, channel)
                  values (${ulid()}, ${SEED.orgId}, ${id}, ${customerId}, 'sms')`)
    await run(sql`update customers set deleted_at = now() where id = ${customerId}`)
    await tick()
    expect(handed).toHaveLength(0)
    expect(await messagesOf(id)).toEqual([{ customer_id: customerId, status: 'skipped' }])
    expect((await rowOf(id)).status).toBe('completed')
  })

  it('waits for its time, and can be cancelled until then', async () => {
    const make = newMake()
    await driver(make)
    const { id, scheduledAt } = await scheduled(make, { when: { kind: 'sunday' } })
    const at = new Date(scheduledAt)
    expect(at.getTime()).toBeGreaterThan(Date.now())
    expect(at.getUTCDay()).toBe(0)
    expect(at.toISOString().slice(11, 16)).toBe('06:00')
    await tick()
    expect(handed).toHaveLength(0)

    expect((await post(`/crm/campaign-sends/${id}/cancel`, {}, await kit.token('owner', { orgId: SEED.otherOrgId }))).status).toBe(404)
    expect((await post(`/crm/campaign-sends/${id}/cancel`)).status).toBe(204)
    expect((await post(`/crm/campaign-sends/${id}/cancel`)).status).toBe(409)
    await makeDue(id)
    await tick()
    expect(handed).toHaveLength(0)
    expect((await rowOf(id)).status).toBe('cancelled')
  })

  it('cannot also be sent by hand', async () => {
    const make = newMake()
    await driver(make)
    const { id } = await scheduled(make, { when: { kind: 'sunday' } })
    expect((await post(`/crm/campaigns/${id}/send`, { recipients: ['+966500000001'], message: 'x' })).status).toBe(409)
    expect(handed).toHaveLength(0)
  })

  it('takes a time on the workshop’s clock, and refuses a past or far one, an unknown blank and an audience of nobody', async () => {
    const make = newMake()
    await driver(make)
    const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)
    expect((await scheduled(make, { when: { kind: 'at', at: `${day}T16:30` } })).scheduledAt).toBe(`${day}T13:30:00.000Z`)
    for (const bad of [
      { when: { kind: 'at', at: '2020-01-01T09:00' } },
      { when: { kind: 'at', at: '2099-01-01T09:00' } },
      { when: { kind: 'at', at: '2027-02-31T09:00' } },
      { message: 'Your car {{vehicle.plate}}' },
      { audience: { groups: [] } },
      { channel: 'email' },
    ]) {
      expect((await post('/crm/campaign-sends', body(make, bad))).status, JSON.stringify(bad)).toBe(400)
    }
    const nobody = newMake()
    await driver(nobody, [])
    expect((await post('/crm/campaign-sends', body(nobody))).status).toBe(422)
    const whatsapp = await post('/crm/campaign-sends', body(make, { channel: 'whatsapp' }))
    expect(whatsapp.status).toBe(503)
    expect(whatsapp.raw).toContain('WhatsApp is not configured')
  })

  it('never tries again what a stopped job may already have sent', async () => {
    const make = newMake()
    const customerId = await driver(make)
    const { id } = await scheduled(make)
    await run(sql`update campaigns set status = 'running' where id = ${id}`)
    await run(sql`insert into campaign_messages (id, org_id, campaign_id, customer_id, channel, status)
                  values (${ulid()}, ${SEED.orgId}, ${id}, ${customerId}, 'sms', 'sending')`)
    await tick()
    expect(handed).toHaveLength(0)
    expect(await messagesOf(id)).toEqual([{ customer_id: customerId, status: 'unknown' }])
    expect(await rowOf(id)).toMatchObject({ status: 'completed', sent: 0, refused: 1 })
  })

  it('counts one refusal and carries on, and stops the whole campaign when the channel is not there', async () => {
    const make = newMake()
    await driver(make, ['sms', 'whatsapp'])
    await driver(make, ['sms', 'whatsapp'])
    const first = await scheduled(make)
    let calls = 0
    answer = () => {
      calls += 1
      if (calls === 1) throw new Error('bad number')
    }
    await tick()
    expect(await rowOf(first.id)).toMatchObject({ status: 'completed', sent: 1, refused: 1, unavailable: false })

    const second = await scheduled(make)
    await run(sql`update campaigns set type = 'whatsapp' where id = ${second.id}`)
    answer = () => {
      throw new MessagingUnavailable(['WHATSAPP_KEY'], 'WhatsApp')
    }
    await tick()
    expect(await rowOf(second.id)).toMatchObject({ status: 'failed', sent: 0, waiting: 0, unavailable: true })
  })

  it('is refused before it is saved where messaging is not set up', async () => {
    const make = newMake()
    await driver(make)
    const reply = await call(kit.app, 'POST', '/crm/campaign-sends', owner, body(make))
    expect(reply.status).toBe(503)
    expect((await call(kit.app, 'GET', '/crm/campaign-overview', owner)).body.channels).toEqual([])
    expect((await run(sql`select 1 from campaigns where name = ${`Offer ${make}`}`))).toHaveLength(0)
  })

  it('writes to one branch’s customers when the sender sees one branch', async () => {
    const make = newMake()
    const branches = await run<{ id: string }>(sql`select id from branches where org_id = ${SEED.orgId} and id <> ${SEED.mainBranchId} limit 1`)
    const mine = await driver(make)
    await driver(make, ['sms'], { branchId: branches[0]!.id })
    const { id, agreed } = await scheduled(make, {}, await kit.token('manager'))
    expect(agreed).toBe(1)
    await tick()
    expect(await messagesOf(id)).toEqual([{ customer_id: mine, status: 'sent' }])
  })
})

describe('when the job comes next', () => {
  const next = async () =>
    (await run<{ at: string | null }>(sql`select next_send_at as at from campaign_settings where org_id = ${SEED.orgId}`))[0]!.at

  it('is not put off by a later campaign of someone who cannot see the earlier one', async () => {
    await run(sql`update campaigns set status = 'cancelled' where org_id = ${SEED.orgId} and status = 'scheduled'`)
    const day = (ahead: number) => `${new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10)}T12:00`
    const [far] = await run<{ id: string }>(sql`select id from branches where org_id = ${SEED.orgId} and id <> ${SEED.mainBranchId} limit 1`)
    const [theirs, mine] = [newMake(), newMake()]
    await driver(theirs, ['sms'], { branchId: far!.id })
    await driver(mine)
    const early = await scheduled(theirs, { when: { kind: 'at', at: day(2) } })
    await run(sql`update campaigns set branch_id = ${far!.id} where id = ${early.id}`)
    await tick()
    expect(new Date((await next())!).toISOString()).toBe(early.scheduledAt)

    const late = await scheduled(mine, { when: { kind: 'at', at: day(9) } }, await kit.token('manager'))
    expect(new Date((await next())!).toISOString()).toBe(early.scheduledAt)
    await post(`/crm/campaign-sends/${early.id}/cancel`)
    await tick(new Date(Date.parse(early.scheduledAt) + 60_000))
    expect(new Date((await next())!).toISOString()).toBe(late.scheduledAt)
    await post(`/crm/campaign-sends/${late.id}/cancel`)
  })
})

describe('the campaigns that send themselves', () => {
  const turn = (kind: string, enabled: boolean, bearer = owner) =>
    call(app, 'PUT', `/crm/campaign-automations/${kind}`, bearer, { enabled })
  const again = () => run(sql`update campaign_settings set last_daily_on = null where org_id = ${SEED.orgId}`)
  const sentTo = async (customerId: string) =>
    (await run<{ automation: string }>(sql`
      select automation from campaign_messages where customer_id = ${customerId} and status = 'sent' order by created_at`)
    ).map((row) => row.automation)

  it('are off until someone who sees every branch turns them on', async () => {
    expect((await page()).automations.map((row) => row.enabled)).toEqual([false, false, false])
    const manager = await kit.token('manager')
    expect((await page(manager)).mayAutomate).toBe(false)
    expect((await turn('win_back', true, manager)).status).toBe(403)
    expect((await turn('nonsense', true)).status).toBe(404)
    const lapsed = await driver(newMake(), ['sms'], { lastVisitDaysAgo: 300 })
    await tick(riyadh(10))
    expect(await sentTo(lapsed)).toEqual([])
  })

  it('write to a lapsed customer who agreed, once in 90 days, in the morning only', async () => {
    const agreed = await driver(newMake(), ['sms', 'whatsapp'], { lastVisitDaysAgo: 300 })
    const silent = await driver(newMake(), [], { lastVisitDaysAgo: 300 })
    const booked = await driver(newMake(), ['sms'], { lastVisitDaysAgo: 300 })
    await insertAppointment(kit, { customerId: booked, daysAhead: 5 })
    expect((await turn('win_back', true)).status).toBe(200)
    await tick(riyadh(7))
    await tick(riyadh(15))
    expect(await sentTo(agreed)).toEqual([])
    for (let i = 0; i < 3; i += 1) {
      await tick(riyadh(10))
      await again()
    }
    expect(await sentTo(agreed)).toEqual(['win_back'])
    expect(await sentTo(silent)).toEqual([])
    expect(await sentTo(booked)).toEqual([])
    const text = handed.find((message) => message.kind === 'message' && message.channel === 'whatsapp') as { body: string }
    expect(text.body).toContain('أكثر من 6 أشهر')
    expect(text.body).not.toContain('\n')

    /* Due for service too, but written to a moment ago. */
    const vehicle = await car(agreed, newMake())
    await run(sql`insert into service_reminders (id, org_id, vehicle_id, service_type, due_date, created_from, status)
                  values (${ulid()}, ${SEED.orgId}, ${vehicle}, 'Oil', current_date - 1, 'manual', 'due')`)
    await turn('service_due', true)
    await tick(riyadh(10))
    expect(await sentTo(agreed)).toEqual(['win_back'])
    await run(sql`update campaign_messages set created_at = now() - interval '20 days', sent_at = now() - interval '20 days' where customer_id = ${agreed}`)
    await again()
    await tick(riyadh(10))
    expect((await sentTo(agreed)).sort()).toEqual(['service_due', 'win_back'])
    await turn('win_back', false)
    await turn('service_due', false)
  })

  it('remind of tomorrow’s booking once, without asking for consent to offers, but not after a refusal', async () => {
    const plain = await insertCustomer(kit)
    const refused = await insertCustomer(kit)
    const reminded = await insertCustomer(kit)
    const [a, , c] = [
      await insertAppointment(kit, { customerId: plain, daysAhead: 1 }),
      await insertAppointment(kit, { customerId: refused, daysAhead: 1 }),
      await insertAppointment(kit, { customerId: reminded, daysAhead: 1 }),
    ]
    for (const channel of ['sms', 'whatsapp']) {
      await run(sql`insert into customer_notification_preferences (id, org_id, customer_id, channel, event, enabled)
                    values (${ulid()}, ${SEED.orgId}, ${refused}, ${channel}, 'appointment', false)`)
    }
    await run(sql`insert into appointment_reminders (id, org_id, appointment_id, customer_id, channel, offset_minutes, send_at, status, attempts, last_attempt_at, mock)
                  values (${ulid()}, ${SEED.orgId}, ${c}, ${reminded}, 'sms', 60, now(), 'accepted', 1, now(), false)`)
    await again()
    await turn('booking_reminder', true)
    await tick(riyadh(9))
    await again()
    await tick(riyadh(9))
    expect(await sentTo(plain)).toEqual(['booking_reminder'])
    expect(await sentTo(refused)).toEqual([])
    expect(await sentTo(reminded)).toEqual([])
    const mine = handed.find((message) => message.kind === 'message' && message.body.includes('10:00'))
    expect(mine).toBeDefined()

    /* The day passes and the customer does not come. */
    await run(sql`update appointments set scheduled_date = current_date - 2, status = 'no-show' where id = ${a}`)
    const row = (await page()).automations.find((item) => item.kind === 'booking_reminder')!
    expect(row).toMatchObject({ enabled: true, booked: null, revenueHalalas: null })
    expect(row.noShowPercent).toBeGreaterThan(0)
    await turn('booking_reminder', false)
  })

  it('remind of a booking on its new day when it moved before the reminder went', async () => {
    const customerId = await insertCustomer(kit)
    const booking = await insertAppointment(kit, { customerId, daysAhead: 4 })
    await run(sql`insert into campaign_messages (id, org_id, automation, customer_id, appointment_id, channel)
                  values (${ulid()}, ${SEED.orgId}, 'booking_reminder', ${customerId}, ${booking}, 'sms')`)
    await run(sql`update campaign_settings set next_send_at = now() - interval '1 minute' where org_id = ${SEED.orgId}`)
    await again()
    await turn('booking_reminder', true)
    await tick(riyadh(9))
    expect(await sentTo(customerId)).toEqual([])
    await run(sql`update appointments set scheduled_date = scheduled_date - 3 where id = ${booking}`)
    for (let i = 0; i < 2; i += 1) {
      await again()
      await tick(riyadh(9))
    }
    expect(await sentTo(customerId)).toEqual(['booking_reminder'])
    await turn('booking_reminder', false)
  })
})

describe('what came of it', () => {
  it('gives a booking within 14 days to the latest message, with what was invoiced on the visit', async () => {
    const make = newMake()
    const customerId = await driver(make)
    const other = await driver(make)
    const first = await scheduled(make)
    await tick()
    const second = await scheduled(make)
    await tick()
    await run(sql`update campaign_messages set sent_at = now() - interval '10 days' where campaign_id = ${first.id}`)
    await run(sql`update campaign_messages set sent_at = now() - interval '5 days' where campaign_id = ${second.id}`)

    const appointmentId = await insertAppointment(kit, { customerId, daysAhead: 1 })
    await insertAppointment(kit, { customerId, daysAhead: 1, status: 'cancelled' })
    const late = await insertAppointment(kit, { customerId: other, daysAhead: 1 })
    await run(sql`update appointments set created_at = now() - interval '7 days' where id = ${late}`)
    const early = await insertAppointment(kit, { customerId: other, daysAhead: 1 })
    await run(sql`update appointments set created_at = now() - interval '11 days' where id = ${early}`)

    const jobId = ulid()
    await run(sql`insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, appointment_id)
                  values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`JC-C-${jobId.slice(-8)}`}, ${customerId}, 'x', 'x', 'x', 'delivered', ${appointmentId})`)
    await run(sql`insert into invoices (id, org_id, branch_id, code, customer_id, customer_name, job_card_id, due_date, status,
                                        subtotal_halalas, total_halalas, credited_halalas)
                  values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`IC-${jobId.slice(-8)}`}, ${customerId}, 'x', ${jobId}, current_date, 'unpaid',
                          100000, 115000, 15000)`)

    expect(await rowOf(second.id)).toMatchObject({ sent: 2, booked: 1, revenueHalalas: 100_000 })
    /* The other customer booked between the two messages: that is the first one's. */
    expect(await rowOf(first.id)).toMatchObject({ sent: 2, booked: 1, revenueHalalas: 0 })
    const { figures } = await page()
    expect(figures.bookings).toBeGreaterThanOrEqual(2)
    expect(figures.revenueHalalas).toBeGreaterThanOrEqual(100_000)
  })

  it('counts who agreed among active customers, and who stopped this month', async () => {
    const before = (await page()).figures
    const id = await driver(newMake(), ['sms'], { lastVisitDaysAgo: 5 })
    const agreed = (await page()).figures
    expect(agreed.optInPercent!).toBeGreaterThan(before.optInPercent ?? 0)
    await consent(id, 'sms', 'withdrawn')
    expect((await page()).figures.optOutPercent!).toBeGreaterThan(agreed.optOutPercent ?? 0)
  })
})

describe('what the job may see across workshops', () => {
  it('reads the settings and nothing else, and writes nothing', async () => {
    await withTenant(kit.harness.handle.db, campaignDiscoveryPrincipal, async (tx) => {
      expect((await tx.execute(sql`select org_id from campaign_settings`)).length).toBeGreaterThan(0)
      for (const table of ['campaign_messages', 'campaigns', 'customers']) {
        expect(await tx.execute(sql`select 1 from ${sql.identifier(table)} limit 1`), table).toHaveLength(0)
      }
    })
    await expect(
      withTenant(kit.harness.handle.db, campaignDiscoveryPrincipal, (tx) =>
        tx.execute(sql`update campaign_settings set win_back_on = true`),
      ),
    ).rejects.toThrow()
    await withTenant(kit.harness.handle.db, { ...campaignDiscoveryPrincipal, userId: 'someone-else' }, async (tx) => {
      expect(await tx.execute(sql`select 1 from campaign_settings`)).toHaveLength(0)
    })
  })
})
