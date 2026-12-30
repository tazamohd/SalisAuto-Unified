/** The bookings list (RD6): day then time, real pages, and status counts for
 *  the same filter as the list.
 *
 *  Every booking here carries a customer name of its own group, and the
 *  requests search for it, so the seeded bookings cannot change a figure. The
 *  dates are counted from today. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { asPlatform, call, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let frontdesk: string

const DAY = 86_400_000
/** `n` days from today, as the workshop's calendar day (Riyadh). */
const day = (n: number) => new Date(Date.now() + n * DAY + 3 * 3_600_000).toISOString().slice(0, 10)

async function book(options: {
  cust: string
  days: number
  minute: number
  status?: string
  orgId?: string
  branchId?: string
}): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins,
                                  customer_name, vehicle_label, plate, service_label, bay, status)
        values (${id}, ${options.orgId ?? SEED.orgId}, ${options.branchId ?? SEED.mainBranchId}, ${day(options.days)},
                ${'10:00 AM'}, ${options.minute}, ${60}, ${options.cust}, ${'Toyota Camry'}, ${'RUH 1234'},
                ${'Oil Change'}, ${'Bay 1'}, ${options.status ?? 'confirmed'})`,
  )
  return id
}

const list = (query: string, bearer = frontdesk) => call(kit.app, 'GET', `/appointments?${query}`, bearer)
const counts = (query: string, bearer = frontdesk) => call(kit.app, 'GET', `/appointments/counts?${query}`, bearer)
const ids = (rows: { _id: string }[]) => rows.map((row) => row._id)

beforeAll(async () => {
  kit = await startKit()
  frontdesk = await kit.token('frontdesk')
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

describe('the order of the list', () => {
  it('runs by day and then by time, soonest first, and newest first when reversed', async () => {
    /* Booked out of order, and the later day holds the earlier hour: sorted
     * by the hour alone, next week's 08:00 would sit above today's 15:00. */
    const nextWeek = await book({ cust: 'Ordering', days: 7, minute: 480 })
    const todayLate = await book({ cust: 'Ordering', days: 0, minute: 900 })
    const tomorrow = await book({ cust: 'Ordering', days: 1, minute: 600 })
    const todayEarly = await book({ cust: 'Ordering', days: 0, minute: 540 })
    const yesterday = await book({ cust: 'Ordering', days: -1, minute: 1000 })

    const upcoming = await list(`q=Ordering&sort=scheduledDate:asc&filter[from]=${day(0)}`)
    expect(upcoming.status, upcoming.raw).toBe(200)
    expect(ids(upcoming.body.rows)).toEqual([todayEarly, todayLate, tomorrow, nextWeek])

    const past = await list(`q=Ordering&sort=scheduledDate:desc&filter[before]=${day(0)}`)
    expect(ids(past.body.rows)).toEqual([yesterday])

    const all = await list('q=Ordering&sort=scheduledDate:desc')
    expect(ids(all.body.rows)).toEqual([nextWeek, tomorrow, todayLate, todayEarly, yesterday])
  })

  it('refuses a bound that is not a date', async () => {
    for (const bad of ['today', '2030-02-30']) {
      const answer = await list(`filter[from]=${bad}`)
      expect(answer.status, answer.raw).toBe(400)
      expect((await counts(`filter[from]=${bad}`)).status).toBe(400)
    }
  })
})

describe('pages and counts', () => {
  it('puts the 26th booking on page 2 and still counts it', async () => {
    const booked: string[] = []
    for (let i = 0; i < 26; i += 1) {
      booked.push(await book({ cust: 'Paging', days: 1 + i, minute: 600, status: i < 3 ? 'awaiting' : 'confirmed' }))
    }
    const query = `q=Paging&sort=scheduledDate:asc&filter[from]=${day(0)}&pageSize=25`
    const first = await list(`${query}&page=1`)
    const second = await list(`${query}&page=2`)
    expect(ids(first.body.rows)).toEqual(booked.slice(0, 25))
    expect(ids(second.body.rows)).toEqual([booked[25]])
    expect(second.body.page.total).toBe(26)

    const counted = await counts(`q=Paging&filter[from]=${day(0)}`)
    expect(counted.status, counted.raw).toBe(200)
    expect(counted.body).toEqual({ total: 26, byStatus: { awaiting: 3, confirmed: 23 } })
  })

  it('counts for the list filter, keeping every status beside the chosen one', async () => {
    await book({ cust: 'Filtering', days: 2, minute: 600, status: 'confirmed' })
    await book({ cust: 'Filtering', days: 3, minute: 600, status: 'no-show' })
    await book({ cust: 'Filtering', days: -3, minute: 600, status: 'no-show' })

    const rows = await list(`q=Filtering&filter[from]=${day(0)}&filter[status]=no-show`)
    expect(rows.body.page.total).toBe(1)
    /* The status filter narrows the rows, not the chips. */
    expect((await counts(`q=Filtering&filter[from]=${day(0)}&filter[status]=no-show`)).body).toEqual({
      total: 2,
      byStatus: { confirmed: 1, 'no-show': 1 },
    })
    expect((await counts(`q=Filtering&filter[before]=${day(0)}`)).body).toEqual({
      total: 1,
      byStatus: { 'no-show': 1 },
    })
  })

  it('never mixes two organizations', async () => {
    await book({ cust: 'Tenancy', days: 1, minute: 600 })
    const theirs = await book({
      cust: 'Tenancy',
      days: 1,
      minute: 700,
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      status: 'awaiting',
    })
    expect(ids((await list('q=Tenancy')).body.rows)).not.toContain(theirs)
    expect((await counts('q=Tenancy')).body).toEqual({ total: 1, byStatus: { confirmed: 1 } })

    const foreign = await kit.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect(ids((await list('q=Tenancy', foreign)).body.rows)).toEqual([theirs])
    expect((await counts('q=Tenancy', foreign)).body).toEqual({ total: 1, byStatus: { awaiting: 1 } })
  })

  it('refuses a role without appointments', async () => {
    expect((await counts('', await kit.token('accountant'))).status).toBe(403)
  })
})
