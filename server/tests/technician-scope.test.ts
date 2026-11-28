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
