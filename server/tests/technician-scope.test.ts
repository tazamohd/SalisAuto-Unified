/** P0-2: a technician token reads only the data of the job cards assigned to
 *  them — and even that without the commercial figures.
 *
 *  `job_cards` alone had `r_own` (0002): the portal's own list was scoped, but
 *  `GET /customers` and `GET /estimates` served the whole branch to the same
 *  token — every car owner's name with their phone and lifetime spend, every
 *  estimate with its full price breakdown, and `GET /estimates/:id/lines`
 *  pricing any job's lines by id. This suite pins the three layers that close
 *  it:
 *
 *    the own-scope narrowing (routes/collections.ts) — customers, vehicles
 *      and estimates of the technician's assigned jobs only, on list, detail
 *      and export alike, everything else 404/absent. It rides job_cards' own
 *      r_own through a subquery rather than a policy of its own, because
 *      job_cards.r_self queries customers and a customers→job_cards policy is
 *      an infinite-recursion cycle PostgreSQL refuses to plan;
 *    FIELD_RULES — what the visible rows carry: "Customer spend" and
 *      "Estimate prices" are nulled for the technician, so the row that
 *      survives names the customer and the work without pricing either;
 *    the bespoke lines route — `GET /estimates/:id/lines` resolves the
 *      estimate under the same narrowing (an unassigned estimate is a 404,
 *      not a pricing) and nulls each line's unit price.
 *
 *  The staff pages with a query of their own (the customer and vehicle lists,
 *  a customer's profile and notes, vehicle health, reminders, maintenance) and
 *  the collections that repeat a customer (partners, vehicle parties) are held
 *  to the same boundary at the end.
 *
 *  A manager of the same branch reads the same routes and sees both sides of
 *  every contrast — the narrowing is the technician's, not the tables'. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { customers, estimates, jobCards, technicians, users, vehicles } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

/** Saeed (the seeded technician login) and the two jobs the contrasts hang on:
 *  his, and a colleague's that must not exist for him. */
const saeed = { userId: SEED.techUserId, jobId: '', customerId: '', vehicleId: '', estimateId: '' }
const other = { jobId: '', customerId: '', vehicleId: '', estimateId: '' }

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

async function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  const [mine] = await asPlatform((tx) =>
    tx.select({ id: jobCards.id }).from(jobCards).where(eq(jobCards.code, SEED.assignedJobCode)).limit(1),
  )
  if (!mine) throw new Error('the seed creates no job with the assigned job code')
  saeed.jobId = mine.id

  /* A colleague with a login, a roster entry and an assigned job of their own
   * — the contrast row, made here because the seed assigns only Saeed's. */
  const colleagueTechId = ulid()
  const colleagueUserId = ulid()
  await asPlatform(async (tx) => {
    await tx.insert(users).values({
      id: colleagueUserId, orgId: SEED.orgId, branchId: SEED.mainBranchId,
      email: `t-scope.${colleagueUserId.toLowerCase()}@fixture.test`, name: 'T-Scope Colleague', role: 'technician',
    })
    await tx.insert(technicians).values({
      id: colleagueTechId, orgId: SEED.orgId, branchId: SEED.mainBranchId,
      name: 'T-Scope Colleague', userId: colleagueUserId,
    })
    await tx.insert(jobCards).values({
      id: other.jobId = ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId,
      code: `TSC${ulid().slice(-5)}`, customerName: 'T-Scope Other Customer', vehicleLabel: 'Nissan Patrol 2021',
      service: 'repair', status: 'in_progress', stage: 'repair', assignedTechId: colleagueTechId,
    })
  })

  /* Two customers and two vehicles, each linked to one of the two jobs, so
   * the contrast does not lean on how the seed happens to link its design
   * rows. */
  await asPlatform(async (tx) => {
    await tx.insert(customers).values([
      {
        id: saeed.customerId = ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId,
        name: 'T-Scope Saeed Customer', phone: '+966 50 000 0001', type: 'individual',
      },
      {
        id: other.customerId = ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId,
        name: 'T-Scope Other Customer', phone: '+966 50 000 0002', type: 'individual',
      },
    ])
    await tx.insert(vehicles).values([
      {
        id: saeed.vehicleId = ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId,
        plate: `TS ${ulid().slice(-4)}`, makeModel: 'Toyota Camry 2022', ownerName: 'T-Scope Saeed Customer',
      },
      {
        id: other.vehicleId = ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId,
        plate: `TS ${ulid().slice(-4)}`, makeModel: 'Nissan Patrol 2021', ownerName: 'T-Scope Other Customer',
      },
    ])
    await tx.update(jobCards).set({ customerId: saeed.customerId, vehicleId: saeed.vehicleId }).where(eq(jobCards.id, saeed.jobId))
    await tx.update(jobCards).set({ customerId: other.customerId, vehicleId: other.vehicleId }).where(eq(jobCards.id, other.jobId))
    /* An estimate on each job, each carrying one priced line. */
    for (const [jobId, code, estimateId] of [
      [saeed.jobId, 'TSCOPE1', saeed.estimateId = ulid()],
      [other.jobId, 'TSCOPE2', other.estimateId = ulid()],
    ] as const) {
      await tx.insert(estimates).values({
        id: estimateId, orgId: SEED.orgId, branchId: SEED.mainBranchId,
        code, jobCardId: jobId, customerName: 'T-Scope', vehicleLabel: 'T-Scope',
        status: 'approved',
      })
      await tx.execute(sql`
        insert into estimate_lines (id, org_id, branch_id, estimate_id, description, kind, qty, unit_price_halalas, sort)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${estimateId}, ${'Pads for ' + code}, 'part', 1, 31000, 0)
      `)
    }
  })
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

const asSaeed = () => harness.token('technician', { sub: saeed.userId, name: 'Saeed Al-Zahrani' })
const asManager = () => harness.token('manager')

describe('a technician reads only their assigned jobs (P0-2)', () => {
  it('GET /customers: their jobs’ customers only, with no contact details and no spend', async () => {
    const res = await call('GET', '/customers?pageSize=200', await asSaeed())
    expect(res.statusCode).toBe(200)
    const rows = (res.json() as { rows: Record<string, unknown>[] }).rows
    const names = rows.map((row) => row.name)
    expect(names).toContain('T-Scope Saeed Customer')
    expect(names).not.toContain('T-Scope Other Customer')
    /* Seeded design customers no job of theirs points at are absent too. */
    expect(names).not.toContain('Mohammed Hassan')
    for (const row of rows) {
      expect(row.phone, 'phone nulled for technician').toBeNull()
      expect(row.email, 'email nulled for technician').toBeNull()
      expect(row.spent, 'formatted spend nulled for technician').toBeNull()
      expect(row.totalSpentHalalas, 'raw spend nulled for technician').toBeNull()
    }

    /* The manager of the same branch reads both, with the figures. */
    const managerRows = (
      ((await call('GET', '/customers?pageSize=200', await asManager())).json()) as { rows: Record<string, unknown>[] }
    ).rows
    const managerNames = managerRows.map((row) => row.name)
    expect(managerNames).toContain('T-Scope Saeed Customer')
    expect(managerNames).toContain('T-Scope Other Customer')
    const mine = managerRows.find((row) => row.name === 'T-Scope Saeed Customer')!
    expect(mine.phone).toBe('+966 50 000 0001')
  })

  it('GET /vehicles: their jobs’ vehicles only', async () => {
    const res = await call('GET', '/vehicles?pageSize=200', await asSaeed())
    expect(res.statusCode).toBe(200)
    const rows = (res.json() as { rows: { _id?: string; id?: string }[] }).rows
    const ids = rows.map((row) => row._id ?? row.id)
    expect(ids).toContain(saeed.vehicleId)
    expect(ids).not.toContain(other.vehicleId)
  })

  it('GET /estimates: their jobs’ estimates only, and every price nulled', async () => {
    const res = await call('GET', '/estimates?pageSize=200', await asSaeed())
    expect(res.statusCode).toBe(200)
    const rows = (res.json() as { rows: Record<string, unknown>[] }).rows
    /* The presenter names an estimate by its code as `id`. */
    const mine = rows.find((row) => row.id === 'TSCOPE1')
    expect(mine, 'the estimate on the assigned job is visible').toBeTruthy()
    expect(rows.some((row) => row.id === 'TSCOPE2'), 'a colleague’s estimate is absent').toBe(false)
    for (const key of ['amount', 'subtotalHalalas', 'taxHalalas', 'discountHalalas', 'totalHalalas']) {
      expect(mine![key], `${key} nulled for technician`).toBeNull()
    }

    const managerRows = (
      ((await call('GET', '/estimates?pageSize=200', await asManager())).json()) as { rows: Record<string, unknown>[] }
    ).rows
    const managerMine = managerRows.find((row) => row.id === 'TSCOPE1')!
    expect(managerMine.amount, 'the manager still reads the price').toBeTruthy()
  })

  it('GET /estimates/:id/lines: theirs without prices; a colleague’s is a 404', async () => {
    const mine = await call('GET', `/estimates/${saeed.estimateId}/lines`, await asSaeed())
    expect(mine.statusCode).toBe(200)
    const lines = (mine.json() as { rows: { unitPriceHalalas: unknown; description: unknown }[] }).rows
    expect(lines).toHaveLength(1)
    expect(lines[0]!.description).toBe('Pads for TSCOPE1')
    expect(lines[0]!.unitPriceHalalas, 'line unit price nulled for technician').toBeNull()

    const theirs = await call('GET', `/estimates/${other.estimateId}/lines`, await asSaeed())
    expect(theirs.statusCode, 'an unassigned estimate is not found, not priced').toBe(404)
  })

  it('GET /jobs/:id: an unassigned job card is a 404 (pinned from 0002)', async () => {
    const mine = await call('GET', `/jobs/${saeed.jobId}`, await asSaeed())
    expect(mine.statusCode).toBe(200)
    const theirs = await call('GET', `/jobs/${other.jobId}`, await asSaeed())
    expect(theirs.statusCode).toBe(404)
  })
})

describe('the staff pages with their own query keep to the same jobs', () => {
  const MINE = 'T-Scope Saeed Customer'
  const THEIRS = 'T-Scope Other Customer'
  const NOTE = 'T-Scope prefers a call before ten.'
  const plates = { mine: '', theirs: '' }

  beforeAll(async () => {
    await asPlatform(async (tx) => {
      for (const [who, party] of [[saeed, MINE], [other, THEIRS]] as const) {
        await tx.update(vehicles).set({ customerId: who.customerId }).where(eq(vehicles.id, who.vehicleId))
        await tx.execute(sql`
          insert into customer_notes (id, org_id, customer_id, author_id, body)
          values (${ulid()}, ${SEED.orgId}, ${who.customerId}, ${SEED.techUserId}, ${NOTE})`)
        await tx.execute(sql`
          insert into service_reminders (id, org_id, branch_id, vehicle_id, service_type, due_km, created_from, status)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${who.vehicleId}, 'Oil change', 900000, 'manual', 'pending')`)
        await tx.execute(sql`
          insert into vehicle_parties (id, org_id, branch_id, vehicle_id, party_type, party_id, party_name, role, active)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${who.vehicleId}, 'customer', ${who.customerId}, ${party}, 'legal_owner', false)`)
        await tx.execute(sql`
          insert into fuel_logs (id, org_id, branch_id, vehicle_id, vehicle_label, driver_name, station, filled_at, litres, price_halalas_per_litre, total_halalas, odometer_km)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${who.vehicleId}, 'Fuelled car', ${party}, 'Station', now(), 40, 218, 8720, 50000)`)
        await tx.execute(sql`
          insert into vehicle_documents (id, org_id, branch_id, vehicle_id, kind, expiry_date)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${who.vehicleId}, 'registration', '2027-01-31')`)
        await tx.execute(sql`
          insert into vehicle_driver_documents (id, org_id, branch_id, subject, subject_id, document_type, reference_number)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'vehicle', ${who.vehicleId}, 'registration', ${party})`)
        await tx.execute(sql`
          insert into expiry_alerts (id, org_id, branch_id, subject_id, subject_kind, kind, subject_label, document_id, expiry_date, threshold_days, days_left_at_fire, severity)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${who.vehicleId}, 'vehicle', 'registration', ${party}, ${ulid()}, '2027-01-31', 30, 30, 'info')`)
        await tx.execute(sql`
          insert into vehicle_history_shares (id, org_id, branch_id, vehicle_id, token_hash, expires_at)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${who.vehicleId}, ${`scope-${who.vehicleId}`}, now() + interval '7 days')`)
        const [car] = await tx.select({ plate: vehicles.plate }).from(vehicles).where(eq(vehicles.id, who.vehicleId))
        plates[who === saeed ? 'mine' : 'theirs'] = car!.plate
      }
    })
  })

  it.each([
    ['/customer-register?pageSize=100', 'name'],
    ['/customer-register?q=T-Scope', 'name'],
    ['/partners?pageSize=200&q=T-Scope', 'name'],
    ['/vehicle-parties?pageSize=200', 'name'],
    ['/fuel-logs?pageSize=200', 'name'],
    ['/vehicle-driver-documents', 'name'],
    ['/document-expiries', 'name'],
    ['/vehicle-register?pageSize=100', 'plate'],
    ['/vehicle-health', 'plate'],
    ['/service-reminders', 'plate'],
  ] as const)('GET %s holds theirs and not a colleague’s', async (path, by) => {
    const [mine, theirs] = by === 'name' ? [MINE, THEIRS] : [plates.mine, plates.theirs]
    const answer = await call('GET', path, await asSaeed())
    expect(answer.statusCode, answer.body).toBe(200)
    expect(answer.body).toContain(mine)
    expect(answer.body).not.toContain(theirs)

    const desk = await call('GET', path, await asManager())
    expect(desk.body, 'the manager reads both').toContain(mine)
    expect(desk.body, 'the manager reads both').toContain(theirs)
  })

  it('counts only what the list shows', async () => {
    for (const [list, figures, key] of [
      ['/customer-register', '/customer-register/figures', 'customers'],
      ['/vehicle-register', '/vehicle-register/figures', 'vehicles'],
    ] as const) {
      const { page } = (await call('GET', list, await asSaeed())).json() as { page: { total: number } }
      const counted = (await call('GET', figures, await asSaeed())).json() as Record<string, number>
      expect(counted[key]).toBe(page.total)
      const desk = (await call('GET', figures, await asManager())).json() as Record<string, number>
      expect(desk[key]).toBeGreaterThan(counted[key]!)
    }
    const fills = async (bearer: string) =>
      ((await call('GET', '/fuel-logs/reconciliation', bearer)).json() as { fills: number }).fills
    expect(await fills(await asSaeed())).toBe(1)
    expect(await fills(await asManager())).toBeGreaterThan(1)
    const { summary } = (await call('GET', '/service-reminders', await asSaeed())).json() as { summary: { total: number } }
    const desk = (await call('GET', '/service-reminders', await asManager())).json() as { summary: { total: number } }
    expect(desk.summary.total).toBeGreaterThan(summary.total)
  })

  it('answers 404 for a colleague’s customer, their notes and their vehicle', async () => {
    const paths = (who: typeof saeed) => [
      `/customer-register/${who.customerId}`,
      `/customer-register/${who.customerId}/notes`,
      `/vehicles/${who.vehicleId}/maintenance`,
      `/customers/${who.customerId}/history`,
      `/vehicles/${who.vehicleId}/history`,
    ]
    for (const path of paths(saeed)) expect((await call('GET', path, await asSaeed())).statusCode, path).toBe(200)
    for (const path of paths(other as typeof saeed)) {
      expect((await call('GET', path, await asSaeed())).statusCode, path).toBe(404)
      expect((await call('GET', path, await asManager())).statusCode, path).toBe(200)
    }
  })

  it('shows no papers and no shared links of a colleague’s vehicle', async () => {
    for (const path of [(id: string) => `/vehicle-documents?vehicleId=${id}`, (id: string) => `/vehicles/${id}/history-shares`]) {
      const count = async (id: string, bearer: string) => {
        const answer = await call('GET', path(id), bearer)
        expect(answer.statusCode, answer.body).toBe(200)
        const body = answer.json() as unknown[] | { rows: unknown[] }
        return (Array.isArray(body) ? body : body.rows).length
      }
      expect(await count(saeed.vehicleId, await asSaeed())).toBe(1)
      expect(await count(other.vehicleId, await asSaeed())).toBe(0)
      expect(await count(other.vehicleId, await asManager())).toBe(1)
    }
  })

  it('leaves out an assigned customer’s other car', async () => {
    const [spare] = await asPlatform((tx) =>
      tx.execute(sql`
        insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'TSX 9041', 'Spare car', ${saeed.customerId})
        returning id`),
    )
    const profile = `/customer-register/${saeed.customerId}`
    expect((await call('GET', profile, await asSaeed())).body).not.toContain(String(spare!.id))
    expect((await call('GET', profile, await asManager())).body).toContain(String(spare!.id))
    const found = async (bearer: string) =>
      ((await call('GET', '/customer-register?q=TSX%209041', bearer)).json() as { rows: unknown[] }).rows.length
    expect(await found(await asSaeed())).toBe(0)
    expect(await found(await asManager())).toBe(1)
  })
})
