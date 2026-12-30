/** A customer booking their own visit (`/customer-app/booking*`, BOARD-063).
 *
 *  Two customers of one workshop are played off against each other, Ahmed and
 *  Fatima: what each may book, what neither may learn about the other, and what
 *  a request cannot decide. The opening hours are the ones the owner saves, so
 *  the days offered and the days refused come from the same place. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { sql, type SQL } from 'drizzle-orm'
import {
  CUSTOMER_BOOKING_DAYS,
  CUSTOMER_OPEN_BOOKINGS_MAX,
  type CustomerBookingMade,
  type CustomerBookingOptions,
  type CustomerBookingSlots,
} from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
let owner: string
let ahmed: string
let fatima: string
const cars = { ahmed: '', fatima: '' }
const services = { oil: '', brakes: '', untimed: '' }
/** The offered days that are open, and the one closed. */
let open: string[]
let closed: string

async function call<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  const response = await h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  return { status: response.statusCode, raw: response.payload, body: JSON.parse(response.payload || 'null') as T }
}

const admin = async <T>(query: SQL) =>
  (await withAuthPlane(h.handle.db, (tx) => tx.execute(query))) as unknown as T[]

const slotsOf = async (bearer: string, date: string, ids: string[] = []) =>
  (await call<CustomerBookingSlots>('GET', `/customer-app/booking/slots?date=${date}&serviceIds=${ids.join(',')}`, bearer)).body

const book = (bearer: string, extra: Record<string, unknown> = {}) =>
  call<CustomerBookingMade & { error?: { code: string; field?: string; messages?: { ar: string } } }>(
    'POST',
    '/customer-app/bookings',
    bearer,
    { vehicleId: cars.ahmed, serviceIds: [services.oil], scheduledDate: open[0], startMinute: 540, ...extra },
  )

beforeAll(async () => {
  h = await startHarness()
  owner = await h.token('owner')
  const people = await admin<{ id: string; name: string; car: string }>(sql`
    select c.id, c.name, min(v.id) as car from customers c join vehicles v on v.customer_id = c.id
     where c.org_id = ${SEED.orgId} and c.name in ('Ahmed Al-Rashid', 'Fatima Al-Zahrani') group by c.id, c.name`)
  const [a, f] = ['Ahmed Al-Rashid', 'Fatima Al-Zahrani'].map((name) => people.find((row) => row.name === name)!)
  cars.ahmed = a!.car
  cars.fatima = f!.car
  ahmed = await h.token('customer', { customerId: a!.id })
  fatima = await h.token('customer', { customerId: f!.id })

  for (const [key, body] of Object.entries({
    oil: { label: '063 Oil', labelAr: 'زيت 063', durationMins: 30, priceHalalas: 18_001 },
    brakes: { label: '063 Brakes', durationMins: 90, priceHalalas: 45_000 },
    untimed: { label: '063 Look over' },
  })) {
    const made = await call<{ _id: string }>('POST', '/service-catalog', owner, body)
    expect(made.status, made.raw).toBe(201)
    services[key as keyof typeof services] = made.body._id
  }

  const before = (await call<CustomerBookingOptions>('GET', '/customer-app/booking', ahmed)).body
  expect(before.hoursKnown).toBe(false)
  expect(before.days.every((day) => !day.closed)).toBe(true)
  /* Tomorrow's weekday is closed; every other day opens 09:00 to 13:00. */
  closed = before.days[1]!.date
  const weekday = new Date(`${closed}T00:00:00Z`).getUTCDay()
  const saved = await call('PATCH', '/org-settings/org', owner, {
    businessHours: Array.from({ length: 7 }, (_, day) =>
      day === weekday
        ? { day, closed: true, opensAt: null, closesAt: null }
        : { day, closed: false, opensAt: '09:00', closesAt: '13:00' },
    ),
  })
  expect(saved.status, saved.raw).toBeLessThan(300)
  open = before.days.slice(2).map((day) => day.date)
}, 120_000)

afterAll(async () => {
  await h?.close()
})

describe('what a customer is offered', () => {
  it('is a week of days, the branch by name and the services at prices that include VAT', async () => {
    const { status, body, raw } = await call<CustomerBookingOptions>('GET', '/customer-app/booking', ahmed)
    expect(status, raw).toBe(200)
    expect(body.days).toHaveLength(CUSTOMER_BOOKING_DAYS)
    expect(body.days.filter((day) => day.closed).map((day) => day.date)).toEqual([closed])
    expect(body.hoursKnown).toBe(true)
    expect(body.branch?.name).toBeTruthy()
    /* 180.01 + 27.0015 of VAT, rounded once. */
    expect(body.services.find((service) => service.id === services.oil)).toMatchObject({
      labelAr: 'زيت 063',
      durationMins: 30,
      priceInclVatHalalas: 20_701,
    })
    expect(body.services.find((service) => service.id === services.untimed)?.priceInclVatHalalas).toBeNull()
    /* The settings row the hours come from stays the workshop's. */
    expect(raw).not.toMatch(/invoice|notify/i)
    expect((await call('GET', '/org-settings/effective', ahmed)).status).toBe(403)
  })

  it('is only times that end by closing, for the length the services take', async () => {
    const short = await slotsOf(ahmed, open[1]!, [services.oil])
    expect(short.durationMins).toBe(30)
    expect(short.slots.at(0)?.timeLabel).toBe('9:00 AM')
    expect(short.slots.at(-1)?.timeLabel).toBe('12:30 PM')
    const long = await slotsOf(ahmed, open[1]!, [services.brakes, services.untimed])
    expect(long.durationMins).toBe(150)
    expect(long.slots.at(-1)?.timeLabel).toBe('10:30 AM')
    expect((await slotsOf(ahmed, closed)).slots).toEqual([])
  })

  it('refuses a day outside the week, and a service not on the list', async () => {
    expect((await call('GET', '/customer-app/booking/slots?date=2020-01-01', ahmed)).status).toBe(400)
    expect((await call('GET', `/customer-app/booking/slots?date=${open[0]}&serviceIds=01J00000000000000000000009`, ahmed)).status).toBe(400)
  })
})

describe('booking', () => {
  /* A customer holds three visits at most, so each case starts without the
   * ones the case before it made. The first day's is read by a later case. */
  beforeEach(async () => {
    await admin(sql`update appointments set status = 'cancelled'
      where customer_name in ('Ahmed Al-Rashid', 'Fatima Al-Zahrani') and scheduled_date <> ${open[0]}`)
  })

  it('writes the visit from the customer’s own records, for the desk to confirm', async () => {
    const made = await book(ahmed, { serviceIds: [services.oil, services.brakes], notes: 'Squeal when braking' })
    expect(made.status, made.raw).toBe(201)
    expect(made.body).toMatchObject({ status: 'awaiting', timeLabel: '9:00 AM', scheduledDate: open[0] })
    expect(made.body.number).toMatch(/^APT-\d{2}-\d{5}$/)
    expect(made.body.services.map((service) => service.label)).toEqual(['063 Oil', '063 Brakes'])
    /* Neither the bay nor anyone's name leaves with it. */
    /* Ids are left out of the search: they are random letters, and one that
     * happens to spell "BAY" is not a bay. */
    expect(made.raw.replace(/\b[0-9A-HJKMNP-TV-Z]{26}\b/g, '')).not.toMatch(/bay|technician/i)

    const desk = await call<Record<string, unknown>>('GET', `/appointments/${made.body.id}`, owner)
    expect(desk.body).toMatchObject({
      cust: 'Ahmed Al-Rashid',
      svc: '063 Oil + 063 Brakes',
      mins: 120,
      notes: 'Squeal when braking',
      status: 'awaiting',
      estimateHalalas: 63_001,
    })
    const [row] = await admin<{ vehicle_id: string }>(sql`select vehicle_id from appointments where id = ${made.body.id}`)
    expect(row?.vehicle_id).toBe(cars.ahmed)
    const audit = await admin(sql`select 1 from audit_log where entity_id = ${made.body.id} and action = 'create'`)
    expect(audit).toHaveLength(1)
    /* The workshop's own automations hear of it like any other new booking. */
    const events = await admin(
      sql`select 1 from automation_events where subject_id = ${made.body.id} and event = 'appointment.created'`,
    )
    expect(events).toHaveLength(1)
  })

  it('answers a customer who asks again with the visit they have, and writes nothing', async () => {
    const first = await book(ahmed, { scheduledDate: open[4], notes: 'Once' })
    expect(first.status, first.raw).toBe(201)
    const written = () =>
      admin<{ rows: number; audits: number; events: number }>(sql`
        select (select count(*)::int from appointments) as rows,
               (select count(*)::int from audit_log where entity = 'appointment') as audits,
               (select count(*)::int from automation_events where event = 'appointment.created') as events`)
    const before = await written()

    const again = await book(ahmed, { scheduledDate: open[4], notes: 'Once' })
    expect(again.status, again.raw).toBe(200)
    expect(again.body).toEqual(first.body)
    expect(await written()).toEqual(before)
    await call('PATCH', `/appointments/${first.body.id}`, owner, { status: 'confirmed' })
    const confirmed = await book(ahmed, { scheduledDate: open[4] })
    expect(confirmed.status).toBe(200)
    expect(confirmed.body).toEqual({ ...first.body, status: 'confirmed' })
    expect((await written())[0]!.rows).toBe(before[0]!.rows)
    expect((await written())[0]!.events).toBe(before[0]!.events)

    /* For anyone else the time is taken, and a cancelled visit is not theirs to keep. */
    expect((await book(fatima, { scheduledDate: open[4], vehicleId: cars.fatima })).status).toBe(422)
    const cancelled = await call('PATCH', `/appointments/${first.body.id}`, owner, { status: 'cancelled' })
    expect(cancelled.status, cancelled.raw).toBe(200)
    const rebooked = await book(ahmed, { scheduledDate: open[4] })
    expect(rebooked.status, rebooked.raw).toBe(201)
    expect(rebooked.body.id).not.toBe(first.body.id)
  })

  it('writes one visit when the same request arrives twice at once', async () => {
    const answers = await Promise.all([
      book(ahmed, { scheduledDate: open[4], startMinute: 630 }),
      book(ahmed, { scheduledDate: open[4], startMinute: 630 }),
    ])
    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 201])
    expect(answers[0]!.body.id).toBe(answers[1]!.body.id)
  })

  it('shows another customer the time is gone, and nothing about who has it', async () => {
    const seen = await slotsOf(fatima, open[0]!, [services.oil])
    expect(seen.slots.filter((slot) => slot.state === 'full').map((slot) => slot.timeLabel)).toEqual([
      '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM',
    ])
    const refused = await book(fatima, { vehicleId: cars.fatima })
    expect(refused.status).toBe(422)
    expect(refused.body.error).toMatchObject({ code: 'rule_violated', field: 'startMinute' })
    expect(refused.body.error?.messages?.ar).toMatch(/اختر وقتًا آخر/)
    expect(refused.raw).not.toMatch(/Ahmed|Bay/)
  })

  it('gives one time to one of two customers who ask for it at once', async () => {
    const answers = await Promise.all([
      book(ahmed, { scheduledDate: open[1] }),
      book(fatima, { scheduledDate: open[1], vehicleId: cars.fatima }),
    ])
    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 422])
  })

  it('refuses a closed day, a time between slots and one that would run past closing', async () => {
    expect((await book(ahmed, { scheduledDate: closed })).status).toBe(422)
    expect((await book(ahmed, { scheduledDate: open[2], startMinute: 545 })).status).toBe(422)
    expect((await book(ahmed, { scheduledDate: open[2], startMinute: 720, serviceIds: [services.brakes] })).status).toBe(422)
    expect((await book(ahmed, { scheduledDate: '2020-01-01' })).status).toBe(400)
  })

  it('finds no car that is another customer’s, and books nothing', async () => {
    const count = () => admin<{ n: number }>(sql`select count(*)::int as n from appointments`)
    const before = await count()
    expect((await book(ahmed, { vehicleId: cars.fatima, scheduledDate: open[3] })).status).toBe(404)
    expect(await count()).toEqual(before)
  })

  it('takes nothing the workshop decides', async () => {
    for (const extra of [{ bay: 'Bay 2' }, { status: 'confirmed' }, { customerId: 'x' }, { customerName: 'Someone' }]) {
      expect((await book(ahmed, { scheduledDate: open[3], ...extra })).status).toBe(400)
    }
  })

  it('is not another customer’s to read', async () => {
    const mine = await book(ahmed, { scheduledDate: open[3] })
    expect(mine.status, mine.raw).toBe(201)
    expect((await call('GET', `/appointments/${mine.body.id}`, ahmed)).status).toBe(200)
    expect((await call('GET', `/appointments/${mine.body.id}`, fatima)).status).toBe(404)
  })
})

describe('how many visits one customer may hold', () => {
  const held = async (bearer: string) =>
    (await call<CustomerBookingOptions>('GET', '/customer-app/booking', bearer)).body.openBookings
  const cancelAll = () =>
    admin(sql`update appointments set status = 'cancelled' where customer_name in ('Ahmed Al-Rashid', 'Fatima Al-Zahrani')`)

  beforeEach(cancelAll)

  it('is three to come: the next is refused in both languages, and one that ends makes room', async () => {
    expect(await held(ahmed)).toEqual({ held: 0, max: CUSTOMER_OPEN_BOOKINGS_MAX })
    const made = []
    for (const day of [0, 1, 2]) made.push(await book(ahmed, { scheduledDate: open[day] }))
    expect(made.map((answer) => answer.status)).toEqual([201, 201, 201])
    expect(await held(ahmed)).toEqual({ held: 3, max: 3 })

    const refused = await book(ahmed, { scheduledDate: open[3] })
    expect(refused.status, refused.raw).toBe(422)
    expect(refused.body.error?.messages?.ar).toMatch(/الحد الأقصى/)
    /* Asking again for one they hold still answers with it. */
    expect((await book(ahmed, { scheduledDate: open[2] })).status).toBe(200)
    /* The limit is each customer's own. */
    expect(await held(fatima)).toEqual({ held: 0, max: 3 })
    expect((await book(fatima, { scheduledDate: open[3], vehicleId: cars.fatima })).status).toBe(201)

    await call('PATCH', `/appointments/${made[0]!.body.id}`, owner, { status: 'cancelled' })
    expect((await book(ahmed, { scheduledDate: open[3], startMinute: 600 })).status).toBe(201)
  })

  it('counts the visits held at every branch', async () => {
    const branch = '01J00000000000000000BRANCH'
    await admin(sql`insert into branches (id, org_id, name) values (${branch}, ${SEED.orgId}, 'Olaya Branch')`)
    for (const day of [0, 1, 2]) await book(ahmed, { scheduledDate: open[day] })
    await admin(sql`update appointments set branch_id = ${branch} where customer_name = 'Ahmed Al-Rashid' and scheduled_date = ${open[0]} and status = 'awaiting'`)
    expect(await held(ahmed)).toEqual({ held: 3, max: 3 })
    expect((await book(ahmed, { scheduledDate: open[3] })).status).toBe(422)
  })

  it('does not count a visit whose time has passed', async () => {
    for (const day of [0, 1, 2]) await book(ahmed, { scheduledDate: open[day] })
    await admin(sql`update appointments set scheduled_date = scheduled_date - 30
      where customer_name = 'Ahmed Al-Rashid' and scheduled_date = ${open[0]} and status = 'awaiting'`)
    expect(await held(ahmed)).toEqual({ held: 2, max: 3 })
  })

  it('holds when the last two are asked for at once, on different days', async () => {
    for (const day of [0, 1]) await book(ahmed, { scheduledDate: open[day] })
    const answers = await Promise.all([2, 3].map((day) => book(ahmed, { scheduledDate: open[day] })))
    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 422])
  })
})

describe('who may book here', () => {
  it('is a customer with a record: not staff, and not an unlinked account', async () => {
    const unlinked = await h.token('customer', { customerId: null })
    for (const bearer of [owner, await h.token('advisor'), await h.token('frontdesk'), await h.token('technician'), unlinked]) {
      expect((await call('GET', '/customer-app/booking', bearer)).status).toBe(403)
      expect((await call('GET', `/customer-app/booking/slots?date=${open[0]}`, bearer)).status).toBe(403)
      expect((await book(bearer)).status).toBe(403)
    }
  })

  it('finds no car of this workshop for a customer of another', async () => {
    const [other] = await admin<{ id: string }>(sql`select id from customers where org_id = ${SEED.otherOrgId} limit 1`)
    const stranger = await h.token('customer', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      customerId: other?.id ?? '01J00000000000000000000008',
    })
    expect((await book(stranger)).status).toBe(404)
    const theirs = await call<CustomerBookingOptions>('GET', '/customer-app/booking', stranger)
    expect(theirs.body.services.some((service) => service.id === services.oil)).toBe(false)
    expect(theirs.body.hoursKnown).toBe(false)
  })
})
