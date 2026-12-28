/** Recurring appointments (MM-10): a booking that repeats.
 *
 *  The plan (`appointment_series`) and the bookings it made (ordinary
 *  `appointments` rows carrying `series_id`) are proved together, because the
 *  whole design rests on one claim: a recurring booking is a booking. It obeys
 *  the bay rule, it sits on the board, it can be called off, and it can be
 *  stopped.
 *
 *  So this file proves:
 *  - a weekly and a monthly series book the dates they name, and nothing else;
 *  - **a bay is still not double-booked** — a slot that is taken is reported
 *    as a conflict and never booked over, and `onConflict: 'fail'` refuses
 *    the whole series before anything is written;
 *  - one occurrence can be skipped or cancelled on its own, and the rest of
 *    the series carries on;
 *  - a series can be ended, and the bookings after its new last date are
 *    called off;
 *  - the routes are gated: a technician may read but not book, and reads the
 *    bookings given to them and no others; a customer
 *    portal login is refused outright, and another organization's series is a
 *    404 rather than a 403.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { asPlatform, call, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let advisor: string
let technician: string
let customer: string
let neighbour: string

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

/** A booking written straight to the table — the fixture a conflict needs. */
async function insertBooking(options: {
  date: string
  bay: string
  timeLabel?: string
  startMinute?: number
  durationMins?: number
  status?: string
  orgId?: string
}): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins,
                                  customer_name, vehicle_label, plate, service_label, bay, status)
        values (${id}, ${options.orgId ?? SEED.orgId}, ${SEED.mainBranchId}, ${options.date},
                ${options.timeLabel ?? '10:00 AM'}, ${options.startMinute ?? 600}, ${options.durationMins ?? 60},
                ${'Test Customer'}, ${'Toyota Camry'}, ${'RUH 1234'}, ${'Oil Change'}, ${options.bay},
                ${options.status ?? 'confirmed'})`,
  )
  return id
}

/** The bookings a series made, as the database holds them. */
async function bookingsOf(seriesId: string) {
  return asPlatform<{ id: string; scheduled_date: string; status: string; bay: string }>(
    kit,
    sql`select id, scheduled_date::text, status, bay from appointments
         where series_id = ${seriesId} and deleted_at is null
         order by scheduled_date`,
  )
}

let counter = 0
/** A booking body for a series, in its own bay so no two tests contend. */
function seriesBody(overrides: Record<string, unknown> = {}) {
  counter += 1
  return {
    customerName: 'Saeed Al-Otaibi',
    vehicleLabel: 'Toyota Camry 2021',
    plate: `RSC ${1000 + counter}`,
    serviceLabel: 'Oil Change',
    bay: `Series Bay ${counter}`,
    timeLabel: '9:00 AM',
    durationMins: 60,
    ...overrides,
  }
}

describe('booking a recurring series', () => {
  it('books every date a weekly series names, and no other', async () => {
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2032-03-02', endDate: '2032-03-30', frequency: 'weekly' }),
    )
    expect(created.status, created.raw).toBe(201)
    expect(created.body.booked).toBe(5)
    expect(created.body.conflicts).toEqual([])

    const bookings = await bookingsOf(created.body.id)
    expect(bookings.map((row) => row.scheduled_date)).toEqual([
      '2032-03-02',
      '2032-03-09',
      '2032-03-16',
      '2032-03-23',
      '2032-03-30',
    ])
    /* Every booking is a booking: same bay, same slot, same plate. */
    for (const row of bookings) {
      expect(row.bay).toBe(`Series Bay ${counter}`)
      expect(row.status).toBe('awaiting')
    }
  })

  it('books every date a monthly series names, and skips a month the day does not exist in', async () => {
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2032-01-31', endDate: '2032-05-31', frequency: 'monthly' }),
    )
    expect(created.status, created.raw).toBe(201)
    const bookings = await bookingsOf(created.body.id)
    /* February (28 days) and April (30 days) have no 31st, so both months are
     * passed over — 31 January, 31 March, 31 May — rather than drifting to the
     * 28th and then creeping forward a day a month. */
    expect(bookings.map((row) => row.scheduled_date)).toEqual([
      '2032-01-31',
      '2032-03-31',
      '2032-05-31',
    ])
  })

  it('derives the start minute from the time label, and refuses an end before the start', async () => {
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2032-06-01', endDate: '2032-06-15', frequency: 'weekly' }),
    )
    expect(created.status, created.raw).toBe(201)
    const [first] = await asPlatform<{ start_minute: number }>(
      kit,
      sql`select start_minute from appointments where series_id = ${created.body.id} order by scheduled_date limit 1`,
    )
    expect(first!.start_minute).toBe(540)

    const backwards = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2032-06-15', endDate: '2032-06-01', frequency: 'weekly' }),
    )
    expect(backwards.status).toBe(400)
  })
})

describe('the bay is still not double-booked', () => {
  it('reports a taken slot as a conflict and never books over it', async () => {
    const date = '2032-04-06'
    const existing = await insertBooking({ date, bay: 'Conflict Bay' })

    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({
        scheduledDate: date,
        endDate: '2032-04-20',
        frequency: 'weekly',
        bay: 'Conflict Bay',
        timeLabel: '10:00 AM',
      }),
    )
    expect(created.status, created.raw).toBe(201)
    /* The first date clashes, the other two do not. */
    expect(created.body.booked).toBe(2)
    expect(created.body.conflicts).toHaveLength(1)
    expect(created.body.conflicts[0].date).toBe(date)

    const bookings = await bookingsOf(created.body.id)
    expect(bookings.map((row) => row.scheduled_date)).toEqual(['2032-04-13', '2032-04-20'])

    /* The booking that was already there is untouched. */
    const [kept] = await asPlatform<{ status: string; scheduled_date: string }>(
      kit,
      sql`select status, scheduled_date::text from appointments where id = ${existing}`,
    )
    expect(kept!.status).toBe('confirmed')
    expect(kept!.scheduled_date).toBe(date)
  })

  it('refuses the whole series when the caller asks it to fail, and writes nothing', async () => {
    const date = '2032-05-04'
    await insertBooking({ date, bay: 'Fail Bay' })

    const refused = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({
        scheduledDate: date,
        endDate: '2032-05-18',
        frequency: 'weekly',
        bay: 'Fail Bay',
        timeLabel: '10:00 AM',
        onConflict: 'fail',
      }),
    )
    expect(refused.status).toBe(422)

    const series = await asPlatform<{ count: number }>(
      kit,
      sql`select count(*)::int as count from appointment_series where bay = 'Fail Bay'`,
    )
    expect(series[0]!.count).toBe(0)
  })

  it('books a slot that ends exactly when the other one starts', async () => {
    const date = '2032-07-06'
    await insertBooking({ date, bay: 'Edge Bay', timeLabel: '10:00 AM', startMinute: 600, durationMins: 60 })

    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({
        scheduledDate: date,
        endDate: '2032-07-06',
        frequency: 'weekly',
        bay: 'Edge Bay',
        timeLabel: '11:00 AM',
      }),
    )
    expect(created.status, created.raw).toBe(201)
    expect(created.body.conflicts).toEqual([])
    expect(created.body.booked).toBe(1)
  })
})

describe('one occurrence of a series', () => {
  it('skips a date: the booking is called off and the rest of the series carries on', async () => {
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2032-08-03', endDate: '2032-08-24', frequency: 'weekly' }),
    )
    expect(created.status, created.raw).toBe(201)

    const skipped = await call(
      kit.app,
      'POST',
      `/appointment-series/${created.body.id}/occurrences/skip`,
      advisor,
      { date: '2032-08-10', reason: 'The customer is travelling.' },
    )
    expect(skipped.status, skipped.raw).toBe(200)
    expect(skipped.body.status).toBe('skipped')
    expect(skipped.body.cancelledAppointmentId).toBeTruthy()

    const bookings = await bookingsOf(created.body.id)
    expect(bookings.map((row) => row.status)).toEqual(['awaiting', 'cancelled', 'awaiting', 'awaiting'])

    const occurrences = await call(kit.app, 'GET', `/appointment-series/${created.body.id}/occurrences`, advisor)
    expect(occurrences.status, occurrences.raw).toBe(200)
    const skippedDate = occurrences.body.occurrences.find((o: { date: string }) => o.date === '2032-08-10')
    expect(skippedDate.state).toBe('cancelled')
    expect(skippedDate.reason).toBe('The customer is travelling.')
  })

  it('cancels a date, and refuses a date with no booking to cancel', async () => {
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2032-09-07', endDate: '2032-09-21', frequency: 'weekly' }),
    )
    expect(created.status, created.raw).toBe(201)

    const cancelled = await call(
      kit.app,
      'POST',
      `/appointment-series/${created.body.id}/occurrences/cancel`,
      advisor,
      { date: '2032-09-14' },
    )
    expect(cancelled.status, cancelled.raw).toBe(200)
    expect(cancelled.body.status).toBe('cancelled')

    const bookings = await bookingsOf(created.body.id)
    expect(bookings.map((row) => row.status)).toEqual(['awaiting', 'cancelled', 'awaiting'])
  })

  it('refuses a date the series never reaches', async () => {
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2032-10-05', endDate: '2032-10-19', frequency: 'weekly' }),
    )
    expect(created.status, created.raw).toBe(201)
    const wrong = await call(
      kit.app,
      'POST',
      `/appointment-series/${created.body.id}/occurrences/skip`,
      advisor,
      { date: '2032-10-12' },
    )
    /* The 12th IS a date of this series; the 13th is not. */
    expect(wrong.status).toBe(200)
    const notADate = await call(
      kit.app,
      'POST',
      `/appointment-series/${created.body.id}/occurrences/skip`,
      advisor,
      { date: '2032-10-13' },
    )
    expect(notADate.status).toBe(422)
  })
})

describe('ending a series', () => {
  it('stops the series and calls off the bookings after its new last date', async () => {
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2032-11-02', endDate: '2032-11-30', frequency: 'weekly' }),
    )
    expect(created.status, created.raw).toBe(201)

    const ended = await call(
      kit.app,
      'POST',
      `/appointment-series/${created.body.id}/end`,
      advisor,
      { endDate: '2032-11-16' },
    )
    expect(ended.status, ended.raw).toBe(200)
    expect(ended.body.status).toBe('ended')
    expect(ended.body.cancelled).toHaveLength(2)

    const bookings = await bookingsOf(created.body.id)
    expect(bookings.map((row) => row.status)).toEqual([
      'awaiting',
      'awaiting',
      'awaiting',
      'cancelled',
      'cancelled',
    ])
  })

  it('refuses to end a series later than it already runs', async () => {
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2032-12-07', endDate: '2032-12-21', frequency: 'weekly' }),
    )
    expect(created.status, created.raw).toBe(201)
    const later = await call(
      kit.app,
      'POST',
      `/appointment-series/${created.body.id}/end`,
      advisor,
      { endDate: '2033-01-04' },
    )
    expect(later.status).toBe(422)
  })
})

describe('the routes are gated', () => {
  it('lets a technician read a series and refuses them a new one', async () => {
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2033-01-04', endDate: '2033-01-18', frequency: 'weekly' }),
    )
    expect(created.status, created.raw).toBe(201)

    const read = await call(kit.app, 'GET', `/appointment-series/${created.body.id}/occurrences`, technician)
    expect(read.status, read.raw).toBe(200)
    expect(read.body.occurrences).toHaveLength(3)
    /* The plan is the branch's; its bookings are not theirs to read until one
     * is given to them (`appointments.r_own`, 0221). */
    expect(read.body.occurrences.map((o: { appointmentId: string | null }) => o.appointmentId)).toEqual([null, null, null])

    await asPlatform(
      kit,
      sql`update appointments
             set technician_id = (select id from technicians where user_id = ${SEED.techUserId} limit 1)
           where series_id = ${created.body.id} and scheduled_date = '2033-01-11'`,
    )
    const signedIn = await kit.token('technician', { sub: SEED.techUserId })
    const given = await call(kit.app, 'GET', `/appointment-series/${created.body.id}/occurrences`, signedIn)
    expect(given.body.occurrences.map((o: { state: string }) => o.state)).toEqual(['not-booked', 'booked', 'not-booked'])

    const write = await call(
      kit.app,
      'POST',
      '/appointment-series',
      technician,
      seriesBody({ scheduledDate: '2033-01-04', endDate: '2033-01-18', frequency: 'weekly' }),
    )
    expect(write.status).toBe(403)
  })

  it('refuses a customer portal login', async () => {
    const refused = await call(
      kit.app,
      'POST',
      '/appointment-series',
      customer,
      seriesBody({ scheduledDate: '2033-02-01', endDate: '2033-02-15', frequency: 'weekly' }),
    )
    expect(refused.status).toBe(403)
  })

  it('answers another organization\'s series with 404, not 403', async () => {
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2033-03-01', endDate: '2033-03-15', frequency: 'weekly' }),
    )
    expect(created.status, created.raw).toBe(201)

    const foreign = await call(kit.app, 'GET', `/appointment-series/${created.body.id}/occurrences`, neighbour)
    expect(foreign.status).toBe(404)
  })

  it('lists a series through the generic collection, read-only', async () => {
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({ scheduledDate: '2033-04-05', endDate: '2033-04-19', frequency: 'weekly' }),
    )
    expect(created.status, created.raw).toBe(201)

    const list = await call(kit.app, 'GET', '/appointment-series', advisor)
    expect(list.status, list.raw).toBe(200)
    const row = list.body.rows.find((r: { _id: string }) => r._id === created.body.id)
    expect(row.frequency).toBe('weekly')
    expect(row.endDate).toBe('2033-04-19')
    expect(row.cust).toBe('Saeed Al-Otaibi')

    /* The generic router must not offer a field write on a plan: a series is
     * written by the route that materialises its bookings. */
    const patched = await call(kit.app, 'PATCH', `/appointment-series/${created.body.id}`, advisor, {
      endDate: '2033-05-03',
    })
    expect(patched.status).toBe(404)
  })
})

describe('the bookings a series made are ordinary bookings', () => {
  it('shows on the board with the series, and can open a job card', async () => {
    const customerId = await insertCustomer(kit)
    const created = await call(
      kit.app,
      'POST',
      '/appointment-series',
      advisor,
      seriesBody({
        scheduledDate: '2033-05-03',
        endDate: '2033-05-03',
        frequency: 'weekly',
        customerId,
        status: 'confirmed',
      }),
    )
    expect(created.status, created.raw).toBe(201)

    const list = await call(kit.app, 'GET', '/appointments?filter[scheduledDate]=2033-05-03', advisor)
    expect(list.status, list.raw).toBe(200)
    const row = list.body.rows.find((r: { _id: string }) => r._id === created.body.firstAppointmentId)
    expect(row.seriesId).toBe(created.body.id)

    const jobCard = await call(
      kit.app,
      'POST',
      `/appointments/${created.body.firstAppointmentId}/job-card`,
      advisor,
      { service: 'maintenance' },
    )
    expect(jobCard.status, jobCard.raw).toBe(201)
  })
})
