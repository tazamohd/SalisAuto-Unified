/** PR K: the technician KPI endpoints against real records.
 *
 *  Every date is taken relative to today in Riyadh (the organization's zone
 *  when none is configured), so nothing here ages. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { addDays } from '@salis/contract/rules'
import { insertUser, SEED, startHarness, type Harness } from './harness'

let harness: Harness

const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date())
const D = addDays(TODAY, -10)
/** An instant given as Riyadh wall-clock time. */
const riyadh = (date: string, time: string) => `${date}T${time}:00+03:00`

type Tx = Parameters<Parameters<Harness['handle']['db']['transaction']>[0]>[0]

function asOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

async function technician(name: string) {
  const id = ulid()
  const sub = ulid()
  const employeeId = ulid()
  await asOrg(async (tx) => {
    await insertUser(tx, { id: sub, name })
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${name}, ${sub})`)
    await tx.execute(sql`
      insert into employees (id, org_id, branch_id, employee_number, name, user_id)
      values (${employeeId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${'EMP-K-' + id.slice(-6)}, ${name}, ${sub})`)
  })
  return { id, sub, employeeId, token: await harness.token('technician', { sub, name }) }
}

type Tech = Awaited<ReturnType<typeof technician>>

async function punch(tech: Tech, from: string, to: string, minutes: number) {
  await asOrg((tx) =>
    tx.execute(sql`
      insert into time_clock_entries
        (id, org_id, branch_id, technician_id, technician_name, user_id, work_date,
         clock_in_at, clock_out_at, worked_minutes, status)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${tech.id}, 'x', ${tech.sub}, ${from.slice(0, 10)},
              ${from}, ${to}, ${minutes}, 'closed')`),
  )
}

async function shift(tech: Tech, date: string, start: number, end: number, published: boolean) {
  await asOrg((tx) =>
    tx.execute(sql`
      insert into staff_schedules
        (id, org_id, branch_id, employee_id, employee_name, work_date, start_minute, end_minute, published, published_at)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${tech.employeeId}, 'x', ${date}, ${start}, ${end},
              ${published}, ${published ? new Date().toISOString() : null})`),
  )
}

/** An issued invoice on a job of theirs: `hours` of labour and one part. */
async function billed(tech: Tech, issuedAt: string, hours: number, status = 'issued') {
  const jobId = ulid()
  const invoiceId = ulid()
  await asOrg(async (tx) => {
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, assigned_tech_id)
      values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${'K-J-' + jobId.slice(-8)}, 'C', 'V',
              'maintenance', 'completed', 'checkin', ${tech.id})`)
    await tx.execute(sql`
      insert into invoices (id, org_id, branch_id, code, customer_name, job_card_id, due_date, status, issued_at)
      values (${invoiceId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${'K-I-' + invoiceId.slice(-8)}, 'C', ${jobId},
              ${TODAY}, ${status}, ${issuedAt})`)
    for (const [kind, qty] of [['labour', hours], ['part', 9]] as const) {
      await tx.execute(sql`
        insert into invoice_lines (id, org_id, branch_id, invoice_id, description, kind, qty, unit_price_halalas)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${invoiceId}, ${kind}, ${kind}, ${qty}, 100)`)
    }
  })
}

function get(token: string, url: string) {
  return harness.app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${token}` } })
}

const series = (id: string, query = `from=${D}&to=${addDays(D, 2)}`) =>
  `/reports/technician-kpis/${id}/series?${query}`

let A: Tech
let B: Tech

beforeAll(async () => {
  harness = await startHarness()
  A = await technician('KPI Tech A')
  B = await technician('KPI Tech B')
  /* Starts 22:30 on D and ends on D+1: the whole shift belongs to D. */
  await punch(A, riyadh(D, '22:30'), riyadh(addDays(D, 1), '02:00'), 210)
  /* 00:30 on D+2 in Riyadh is still D+1 in UTC. */
  await punch(A, riyadh(addDays(D, 2), '00:30'), riyadh(addDays(D, 2), '02:30'), 120)
  await punch(B, riyadh(D, '08:00'), riyadh(D, '16:00'), 999)
  await shift(A, D, 480, 900, true)
  await shift(A, addDays(D, 1), 480, 960, false)
  await shift(B, D, 0, 600, true)
  await billed(A, riyadh(D, '23:30'), 3.5)
  await billed(A, riyadh(D, '12:00'), 5, 'draft')
  await billed(B, riyadh(D, '12:00'), 7)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('technician KPI series', () => {
  it('buckets clocked, billed and published minutes on the Riyadh day for HR', async () => {
    const response = await get(await harness.token('hr'), series(A.id))
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json()
    expect(body).toMatchObject({ technicianId: A.id, timeZone: 'Asia/Riyadh', dayMinutes: null })
    expect(body.buckets.map((b: Record<string, unknown>) => [b.clockedMinutes, b.billedMinutes, b.scheduledMinutes]))
      .toEqual([[210, 210, 420], [0, 0, 0], [120, 0, 0]])
    expect(body.buckets[0]).toMatchObject({ availableMinutes: 420, utilisationBps: 5000 })
    /* D+2 was worked with no published shift and no standard day is set. */
    expect(body.buckets[2]).toMatchObject({ availableMinutes: null, utilisationBps: null })
  })

  it('gives the technician their own series and none of a colleague’s minutes', async () => {
    const response = await get(A.token, `/technician-profile/me/kpis?from=${D}&to=${addDays(D, 2)}`)
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json().series.technicianId).toBe(A.id)
    expect(response.json().series.totals).toMatchObject({ clockedMinutes: 330, billedMinutes: 210, scheduledMinutes: 420 })
  })

  it('tells an account with no technician record that it is not linked', async () => {
    const response = await get(await harness.token('manager'), '/technician-profile/me/kpis')
    expect(response.json()).toEqual({ linked: false, series: null })
  })

  it('refuses a technician the HR series, a colleague’s and their own alike', async () => {
    for (const id of [A.id, B.id]) expect((await get(A.token, series(id))).statusCode).toBe(403)
  })

  it('answers 404 for another organization’s technician', async () => {
    const outsider = await harness.token('hr', { orgId: ulid(), branchId: null })
    expect((await get(outsider, series(A.id))).statusCode).toBe(404)
  })

  it.each([
    ['a day range over 62 days', `from=${addDays(TODAY, -62)}&to=${TODAY}`],
    ['a week range over 371 days', `from=${addDays(TODAY, -371)}&to=${TODAY}&bucket=week`],
    ['a range that ends before it starts', `from=${TODAY}&to=${D}`],
    ['a date that does not exist', 'from=2026-02-30'],
    ['an unknown bucket', 'bucket=month'],
  ])('refuses %s with 400', async (_name, query) => {
    expect((await get(await harness.token('hr'), series(A.id, query))).statusCode).toBe(400)
  })

  it('uses the policy standard day for a worked day with no published shift', async () => {
    await asOrg((tx) =>
      tx.execute(sql`
        insert into time_clock_policies (id, org_id, standard_day_minutes)
        values (${ulid()}, ${SEED.orgId}, 540)
        on conflict (org_id) where deleted_at is null do update set standard_day_minutes = 540`),
    )
    const body = (await get(await harness.token('hr'), series(A.id))).json()
    expect(body.buckets[2]).toMatchObject({ availableMinutes: 540, utilisationBps: 0 })
  })

  it('gives day lengths from the published shift, else the standard day; own entry only for a technician', async () => {
    const all = (await get(await harness.token('hr'), `/reports/technician-kpis/day-lengths?date=${D}`)).json()
    const minutes = new Map(all.technicians.map((t: { technicianId: string; minutes: number }) => [t.technicianId, t.minutes]))
    expect([minutes.get(A.id), minutes.get(B.id)]).toEqual([420, 600])
    const draftDay = await get(A.token, `/reports/technician-kpis/day-lengths?date=${addDays(D, 1)}`)
    expect(draftDay.json().technicians).toEqual([{ technicianId: A.id, minutes: 540 }])
  })
})
