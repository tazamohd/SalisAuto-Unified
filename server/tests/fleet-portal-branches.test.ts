/** The fleet portal across branches, and the two sides of a question
 *  (`drizzle/0228`, BOARD-056).
 *
 *  Waleed manages a fleet and signs in at the main branch. One driver's car is
 *  at the second branch, so every row of it is one the portal could not show
 *  before. The first block asks the database with bare selects that no route
 *  wrote: what the portal's mode opens, that it opens to nobody else, and that
 *  the same login without it sees what it saw before. The rest goes through
 *  the API as the screens do.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { EstimateFleetDecisions, FleetPortalOverview } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import {
  appointments,
  branches,
  customerNotifications,
  customers,
  estimateLines,
  estimates,
  fleetEstimateDecisions,
  fleets,
  inspectionFindings,
  inspectionMedia,
  invoices,
  jobCards,
  jobHolds,
  notifications,
  users,
  vehicles,
} from '../src/db/schema'
import { openFleetPortal, withTenant, type Principal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

const TABLES = [
  'customers', 'vehicles', 'job_cards', 'estimates', 'estimate_lines', 'invoices', 'appointments', 'job_holds',
  'inspection_findings', 'inspection_media',
] as const
type Table = (typeof TABLES)[number]
type Rows = Record<Table, string>

interface Person { name: string; customerId: string; userId: string }
const person = (name: string): Person => ({ name, customerId: ulid(), userId: ulid() })
const waleed = person('Waleed Otaibi')
const driver = person('Driver Salem')
const rival = person('Rival Manager')
const plain = person('Plain Customer')
const neighbour = person('Neighbour Manager')

const second = ulid()
const secondManager = ulid()
const fleet = ulid()
const rivalFleet = ulid()
const neighbourFleet = ulid()

let harness: Harness
let admin: DbHandle
let driverThere: Rows
let waleedHere: Rows
let rivalThere: Rows
let neighbourThere: Rows

const plane = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> => withAuthPlane(admin.db, fn)

async function register(who: Person, orgId: string, branchId: string, loginBranch: string, fleetId: string | null, manager: boolean) {
  await plane(async (tx) => {
    await tx.insert(customers).values({
      id: who.customerId, orgId, branchId, name: who.name, phone: `+9665${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
      type: fleetId ? 'fleet' : 'individual', fleetId, fleetPortalManager: manager,
    } as never)
    await tx.insert(users).values({
      id: who.userId, orgId, branchId: loginBranch, email: `${who.userId.toLowerCase()}@fleet.test`, name: who.name, role: 'customer', customerId: who.customerId,
    } as never)
  })
}

/** One car's worth of rows for this person at this branch. */
async function world(who: Person, code: string, orgId: string, branchId: string, over: { stage?: string; total?: number; dueDate?: string } = {}): Promise<Rows> {
  const id = Object.fromEntries(TABLES.map((table) => [table, ulid()])) as Rows
  id.customers = who.customerId
  const at = { orgId, branchId }
  const mine = { ...at, customerId: who.customerId }
  const car = 'Hyundai Elantra 2022'
  const total = over.total ?? 345_000
  await plane(async (tx) => {
    await tx.insert(vehicles).values({ id: id.vehicles, ...mine, plate: `${code} 6631`, makeModel: 'Hyundai Elantra', vehicleYear: 2022 } as never)
    await tx.insert(jobCards).values({
      id: id.job_cards, ...mine, code: `${code}-JOB`, customerName: who.name, vehicleId: id.vehicles, vehicleLabel: car,
      complaint: 'A/C blows warm', service: 'repair', status: 'in_progress', stage: over.stage ?? 'estimate',
    } as never)
    await tx.insert(estimates).values({
      id: id.estimates, ...mine, code: `${code}-EST`, jobCardId: id.job_cards, vehicleId: id.vehicles, customerName: who.name, vehicleLabel: car,
      subtotalHalalas: total - 45_000, taxHalalas: 45_000, totalHalalas: total, status: 'sent',
    } as never)
    await tx.insert(estimateLines).values({
      id: id.estimate_lines, ...at, estimateId: id.estimates, description: 'Compressor', kind: 'part', qty: 1.5, unitPriceHalalas: 200_001, sort: 0,
    } as never)
    await tx.insert(invoices).values({
      id: id.invoices, ...mine, code: `${code}-INV`, customerName: who.name, dueDate: over.dueDate ?? '2020-01-01',
      issuedAt: new Date(), status: 'unpaid', subtotalHalalas: 20_000, totalHalalas: 20_000, paidHalalas: 5_000,
    } as never)
    await tx.insert(appointments).values({
      id: id.appointments, ...mine, scheduledDate: '2031-03-04', timeLabel: '09:00', startMinute: 540, durationMins: 60,
      customerName: who.name, vehicleLabel: car, plate: `${code} 6631`, serviceLabel: 'Oil change', bay: 'Bay 1', status: 'confirmed',
    } as never)
    await tx.insert(jobHolds).values({ id: id.job_holds, ...at, jobCardId: id.job_cards, reason: 'parts' } as never)
    await tx.insert(inspectionFindings).values({
      id: id.inspection_findings, ...at, jobCardId: id.job_cards, category: 'ac', item: 'Compressor', severity: 'unsafe',
      estimateLineId: id.estimate_lines, reviewStatus: 'advisor_released', checkRequestedBy: SEED.systemUserId, checkRequestedAt: new Date(),
      supervisorDecidedBy: SEED.systemUserId, supervisorDecidedAt: new Date(),
      advisorReleasedBy: SEED.systemUserId, advisorReleasedAt: new Date(), customerPriceHalalas: 100_000,
    } as never)
    await tx.insert(inspectionMedia).values({
      id: id.inspection_media, ...at, jobCardId: id.job_cards, findingId: id.inspection_findings, kind: 'photo', stage: 'before',
      storageKey: `test/${id.inspection_media}`, mimeType: 'image/png', sizeBytes: 1,
    } as never)
  })
  return id
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  await plane(async (tx) => {
    await tx.insert(branches).values({ id: second, orgId: SEED.orgId, name: 'Olaya Branch', nameAr: 'فرع العليا' })
    await tx.insert(users).values({ id: secondManager, orgId: SEED.orgId, branchId: second, email: 'olaya-manager@fleet.test', name: 'Olaya Manager', role: 'manager' } as never)
    await tx.insert(fleets).values([
      { id: fleet, orgId: SEED.orgId, branchId: SEED.mainBranchId, name: 'Riyadh Logistics', monthlyBudgetHalalas: 3_000_000, autoApprovalLimitHalalas: 150_000 },
      { id: rivalFleet, orgId: SEED.orgId, branchId: null, name: 'Rival Couriers', autoApprovalLimitHalalas: 0 },
      { id: neighbourFleet, orgId: SEED.otherOrgId, branchId: null, name: 'Neighbour Fleet', autoApprovalLimitHalalas: 0 },
    ])
  })
  await register(waleed, SEED.orgId, SEED.mainBranchId, SEED.mainBranchId, fleet, true)
  await register(driver, SEED.orgId, second, second, fleet, false)
  await register(rival, SEED.orgId, second, SEED.mainBranchId, rivalFleet, true)
  await register(plain, SEED.orgId, SEED.mainBranchId, SEED.mainBranchId, null, false)
  await register(neighbour, SEED.otherOrgId, SEED.otherBranchId, SEED.otherBranchId, neighbourFleet, true)
  waleedHere = await world(waleed, 'WA', SEED.orgId, SEED.mainBranchId, { total: 100_000, stage: 'repair', dueDate: '2031-12-31' })
  driverThere = await world(driver, 'DR', SEED.orgId, second)
  rivalThere = await world(rival, 'RI', SEED.orgId, second)
  neighbourThere = await world(neighbour, 'NE', SEED.otherOrgId, SEED.otherBranchId)
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

const as = (who: Person, over: Partial<Principal> = {}): Principal => ({
  userId: who.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'customer', scope: 'self', customerId: who.customerId, name: who.name, ...over,
})

function sees(principal: Principal, table: Table | 'fleets', id: string, portal: boolean): Promise<boolean> {
  return withTenant(harness.handle.db, principal, async (tx) => {
    if (portal) await openFleetPortal(tx)
    const found = await tx.execute(sql`select id from ${sql.identifier(table)} where id = ${id}`)
    return (found as unknown as unknown[]).length === 1
  })
}

describe('at the database, table by table', () => {
  it.each(TABLES)('%s: the portal opens the fleet’s row at another branch', async (table) => {
    expect(await sees(as(waleed), table, driverThere[table], true)).toBe(true)
  })

  it.each(TABLES)('%s: without the portal the same login does not see it', async (table) => {
    expect(await sees(as(waleed), table, driverThere[table], false)).toBe(false)
  })

  it.each(TABLES)('%s: never another fleet’s, nor another workshop’s', async (table) => {
    expect(await sees(as(waleed), table, rivalThere[table], true)).toBe(false)
    expect(await sees(as(waleed), table, neighbourThere[table], true)).toBe(false)
  })

  it.each(TABLES)('%s: asking for the portal gives a driver, a plain customer or a borrowed id nothing', async (table) => {
    expect(await sees(as(driver), table, waleedHere[table], true)).toBe(false)
    expect(await sees(as(plain), table, driverThere[table], true)).toBe(false)
    expect(await sees(as(waleed, { customerId: null }), table, driverThere[table], true)).toBe(false)
    expect(await sees(as(waleed, { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }), table, driverThere[table], true)).toBe(false)
  })

  it('keeps invoices and bookings of the same branch out of the manager’s own lists', async () => {
    const mate = person('Same Branch Driver')
    await register(mate, SEED.orgId, SEED.mainBranchId, SEED.mainBranchId, fleet, false)
    const rows = await world(mate, 'SB', SEED.orgId, SEED.mainBranchId, { total: 90_000, dueDate: '2031-12-31' })
    for (const table of ['invoices', 'appointments', 'job_holds'] as const) {
      expect(await sees(as(waleed), table, rows[table], false), table).toBe(false)
      expect(await sees(as(waleed), table, rows[table], true), table).toBe(true)
    }
  })

  it.each([...TABLES, 'fleets'] as const)('%s: nothing under the portal can be changed or deleted', async (table) => {
    const id = table === 'fleets' ? fleet : driverThere[table]
    for (const statement of [
      sql`update ${sql.identifier(table)} set updated_at = now() where id = ${id} returning id`,
      sql`delete from ${sql.identifier(table)} where id = ${id} returning id`,
    ]) {
      const landed = await withTenant(harness.handle.db, as(waleed), async (tx) => {
        await openFleetPortal(tx)
        return ((await tx.execute(statement)) as unknown as unknown[]).length
      }).catch(() => 0)
      expect(landed, table).toBe(0)
    }
    const [row] = (await plane((tx) => tx.execute(sql`select id from ${sql.identifier(table)} where id = ${id}`))) as unknown as unknown[]
    expect(row).toBeDefined()
  })

  it('ends with the transaction', async () => {
    await withTenant(harness.handle.db, as(waleed), (tx) => openFleetPortal(tx))
    for (let i = 0; i < 5; i += 1) expect(await sees(as(waleed), 'invoices', driverThere.invoices, false)).toBe(false)
  })
})

const token = (who: Person) => harness.token('customer', { customerId: who.customerId, sub: who.userId, name: who.name })

function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}
const overviewOf = async (who: Person) => {
  const res = await call('GET', '/portal/fleet/overview', await token(who))
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as FleetPortalOverview
}
const carOf = async (jobId: string) => (await overviewOf(waleed)).inWorkshop.find((c) => c.jobCardId === jobId)!

describe('what the manager reads', () => {
  it('the estimate at the other branch, with plate, complaint, line totals and photos', async () => {
    const { awaiting } = await overviewOf(waleed)
    expect(awaiting.map((e) => e.estimateId)).toEqual([driverThere.estimates])
    expect(awaiting[0]).toMatchObject({
      plate: 'DR 6631',
      complaint: 'A/C blows warm',
      subtotalHalalas: 300_000,
      taxHalalas: 45_000,
      totalHalalas: 345_000,
      overLimitHalalas: 195_000,
      questions: [],
      openQuestions: 0,
      photoIds: [driverThere.inspection_media],
    })
    /* 1.5 × 2,000.01 = 3,000.015, rounded once. */
    expect(awaiting[0]!.lines[0]).toMatchObject({ qty: 1.5, totalHalalas: 300_002 })
  })

  it('what each car is waiting for', async () => {
    expect((await carOf(driverThere.job_cards)).state).toBe('awaiting_approval')
    expect((await carOf(waleedHere.job_cards)).state).toBe('waiting_parts')
  })

  it('the unpaid invoices of the whole fleet, with what is late', async () => {
    const { statement } = await overviewOf(waleed)
    const codes = statement.invoices.map((i) => i.code)
    expect(codes[0]).toBe('DR-INV')
    expect(codes).toEqual(expect.arrayContaining(['DR-INV', 'WA-INV', 'SB-INV']))
    expect(codes).not.toContain('RI-INV')
    expect(statement.totalHalalas).toBe(45_000)
    expect(statement.overdueHalalas).toBe(15_000)
    expect(statement.overdueDays).toBe(statement.invoices[0]!.overdueDays)
    expect(statement.overdueDays).toBeGreaterThan(2_000)
  })

  it('leaves out a draft, a cancelled and a settled invoice', async () => {
    const added: string[] = []
    for (const [status, paid] of [['draft', 0], ['cancelled', 0], ['pending_clearance', 0], ['paid', 20_000]] as const) {
      const id = ulid()
      added.push(id)
      await plane((tx) => tx.insert(invoices).values({
        id, orgId: SEED.orgId, branchId: second, customerId: driver.customerId, code: `X-${id.slice(-6)}`, customerName: driver.name,
        dueDate: '2020-01-01', status, subtotalHalalas: 20_000, totalHalalas: 20_000, paidHalalas: paid,
      } as never))
    }
    const shown = (await overviewOf(waleed)).statement.invoices.map((i) => i.invoiceId)
    for (const id of added) expect(shown).not.toContain(id)
  })

  it('a day with two or more fleet bookings, and not another fleet’s car on it', async () => {
    const { groupVisits } = await overviewOf(waleed)
    expect(groupVisits).toHaveLength(1)
    expect(groupVisits[0]!.date).toBe('2031-03-04')
    expect(groupVisits[0]!.bookings.map((b) => b.plate).sort()).toEqual(['DR 6631', 'SB 6631', 'WA 6631'])
  })

  it('the photo’s bytes, and a 404 for another fleet’s photo or one not released', async () => {
    const BOUNDARY = 'fleet-photo'
    const upload = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/inspection-findings/${driverThere.inspection_findings}/media`,
      headers: { authorization: `Bearer ${await harness.token('owner')}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
      payload: Buffer.concat([
        Buffer.from(`--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="a.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`),
        Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]),
        Buffer.from(`\r\n--${BOUNDARY}--\r\n`),
      ]),
    })
    expect(upload.statusCode, upload.body).toBe(201)
    const photo = (upload.json() as { _id: string })._id
    const bearer = await token(waleed)
    const read = await call('GET', `/portal/fleet/photos/${photo}/file`, bearer)
    expect(read.statusCode, read.body).toBe(200)
    expect(read.headers['content-type']).toContain('image/jpeg')
    expect((await call('GET', `/portal/fleet/photos/${photo}/file`, await token(rival))).statusCode).toBe(404)
    expect((await call('GET', `/portal/fleet/photos/${photo}/file`, await token(driver))).statusCode).toBe(403)
    expect((await call('GET', `/portal/fleet/photos/${rivalThere.inspection_media}/file`, bearer)).statusCode).toBe(404)

    await plane((tx) => tx.update(inspectionFindings).set({ reviewStatus: 'supervisor_approved', advisorReleasedBy: null, advisorReleasedAt: null, customerPriceHalalas: null, estimateLineId: null } as never).where(eq(inspectionFindings.id, driverThere.inspection_findings)))
    expect((await call('GET', `/portal/fleet/photos/${photo}/file`, bearer)).statusCode).toBe(404)
    expect((await overviewOf(waleed)).awaiting[0]!.photoIds).toEqual([])
  })
})

describe('a question and its answer', () => {
  const staffThere = () => harness.token('manager', { sub: secondManager, branchId: second, name: 'Olaya Manager' })
  const staffHere = () => harness.token('advisor')
  const decisionsUrl = () => `/estimates/${driverThere.estimates}/fleet-decisions`
  const answerUrl = (questionId: string) => `/estimates/${driverThere.estimates}/fleet-questions/${questionId}/answer`
  const noticesFor = (title: string) =>
    plane((tx) => tx.select().from(notifications).where(eq(notifications.title, title)))
  let questionId = ''

  it('tells staff of the estimate’s branch that the fleet has to decide', async () => {
    const res = await call('GET', decisionsUrl(), await staffThere())
    expect(res.json()).toEqual({ fleet: { id: fleet, name: 'Riyadh Logistics' }, needsDecision: true, rows: [] })
  })

  it('files the question under the estimate’s branch and tells that branch', async () => {
    const asked = await call('POST', `/portal/fleet/estimates/${driverThere.estimates}/decision`, await token(waleed), { decision: 'ask', note: 'Is it the original part?' })
    expect(asked.statusCode, asked.body).toBe(201)
    const [row] = await plane((tx) => tx.select().from(fleetEstimateDecisions).where(eq(fleetEstimateDecisions.estimateId, driverThere.estimates)))
    expect(row!.branchId).toBe(second)
    questionId = row!.id
    const [notice] = await noticesFor('Fleet asked about an estimate')
    expect(notice).toMatchObject({ branchId: second, message: 'DR-EST', link: `/estimate-detail?id=${driverThere.estimates}` })
    expect((await carOf(driverThere.job_cards)).state).toBe('question_open')

    const read = (await call('GET', decisionsUrl(), await staffThere())).json() as EstimateFleetDecisions
    expect(read.needsDecision).toBe(true)
    expect(read.rows).toEqual([
      expect.objectContaining({ id: questionId, decision: 'question', note: 'Is it the original part?', decidedByName: 'Waleed Otaibi', totalHalalas: 345_000, answer: null }),
    ])
  })

  it('refuses an answer from another branch, another workshop, a customer, and a role that cannot edit', async () => {
    const body = { answer: 'Yes' }
    expect((await call('POST', answerUrl(questionId), await staffHere(), body)).statusCode).toBe(404)
    expect((await call('GET', decisionsUrl(), await staffHere())).statusCode).toBe(404)
    const next = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await call('POST', answerUrl(questionId), next, body)).statusCode).toBe(404)
    expect((await call('GET', decisionsUrl(), next)).statusCode).toBe(404)
    expect((await call('POST', answerUrl(questionId), await token(waleed), body)).statusCode).toBe(403)
    expect((await call('GET', decisionsUrl(), await token(waleed))).statusCode).toBe(403)
    expect((await call('POST', answerUrl(questionId), await harness.token('frontdesk', { branchId: second }), body)).statusCode).toBe(403)
    expect((await call('POST', answerUrl(questionId), await staffThere(), { answer: '  ' })).statusCode).toBe(400)
    expect((await call('POST', answerUrl(ulid()), await staffThere(), body)).statusCode).toBe(404)
    /* A real question, asked through another estimate's address. */
    expect((await call('POST', `/estimates/${rivalThere.estimates}/fleet-questions/${questionId}/answer`, await staffThere(), body)).statusCode).toBe(404)
  })

  it('answers once; the manager reads it and gets a notice', async () => {
    const res = await call('POST', answerUrl(questionId), await staffThere(), { answer: '  Yes, the original part.  ' })
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as EstimateFleetDecisions).rows[0]).toMatchObject({ answer: 'Yes, the original part.', answeredByName: 'Olaya Manager' })

    const again = await call('POST', answerUrl(questionId), await staffThere(), { answer: 'No' })
    expect(again.statusCode).toBe(409)

    const { awaiting, answers } = await overviewOf(waleed)
    expect(answers).toEqual([])
    expect(awaiting[0]).toMatchObject({ openQuestions: 0, questions: [{ question: 'Is it the original part?', answer: 'Yes, the original part.' }] })
    expect((await carOf(driverThere.job_cards)).state).toBe('awaiting_approval')

    const inbox = await plane((tx) => tx.select().from(customerNotifications).where(eq(customerNotifications.customerId, waleed.customerId)))
    expect(inbox).toHaveLength(1)
    expect(inbox[0]).toMatchObject({ link: '/fleet-portal', title: 'ردّت الورشة على سؤالك' })
    expect(inbox[0]!.body).toContain('DR-EST')
  })

  it('withholds the amount from a technician, who may not see estimate prices', async () => {
    const technician = ulid()
    await plane((tx) => tx.execute(sql`insert into users (id, org_id, branch_id, email, name, role) values (${technician}, ${SEED.orgId}, ${second}, 'fleet-tech@test.local', 'Tech', 'technician')`))
    const bearer = await harness.token('technician', { sub: technician, branchId: second })
    expect((await call('GET', decisionsUrl(), bearer)).statusCode).toBe(404)
    await plane((tx) => tx.update(jobCards).set({ createdBy: technician }).where(eq(jobCards.id, driverThere.job_cards)))
    const res = await call('GET', decisionsUrl(), bearer)
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as EstimateFleetDecisions).rows[0]!.totalHalalas).toBeNull()
  })

  it('tells the branch about an approval once, and a replay tells nobody', async () => {
    const url = `/portal/fleet/estimates/${driverThere.estimates}/decision`
    expect((await call('POST', url, await token(waleed), { decision: 'approve' })).statusCode).toBe(201)
    expect((await call('POST', url, await token(waleed), { decision: 'approve' })).statusCode).toBe(200)
    expect(await noticesFor('Fleet approved an estimate')).toHaveLength(1)
    const read = (await call('GET', decisionsUrl(), await staffThere())).json() as EstimateFleetDecisions
    expect(read.needsDecision).toBe(false)
    expect(read.rows.map((r) => r.decision)).toEqual(['question', 'approved'])
    expect((await carOf(driverThere.job_cards)).state).toBe('waiting_parts')
    await plane((tx) => tx.update(jobHolds).set({ releasedAt: new Date() } as never).where(eq(jobHolds.id, driverThere.job_holds)))
    await plane((tx) => tx.update(jobCards).set({ stage: 'repair' }).where(eq(jobCards.id, driverThere.job_cards)))
    expect((await carOf(driverThere.job_cards)).state).toBe('approved_in_repair')
  })

  it('keeps the answer readable after the decision, for that fleet only and for 30 days', async () => {
    const overview = await overviewOf(waleed)
    expect(overview.awaiting.some((e) => e.estimateId === driverThere.estimates)).toBe(false)
    expect(overview.answers).toEqual([
      expect.objectContaining({
        id: questionId,
        estimateId: driverThere.estimates,
        code: 'DR-EST',
        question: 'Is it the original part?',
        answer: 'Yes, the original part.',
      }),
    ])
    const set = (at: ReturnType<typeof sql>) =>
      plane((tx) => tx.execute(sql`update fleet_estimate_decisions set answered_at = ${at} where id = ${questionId}`))
    await set(sql`now() - interval '31 days'`)
    expect((await overviewOf(waleed)).answers).toEqual([])
    await set(sql`now()`)
    await plane((tx) => tx.execute(sql`update fleet_estimate_decisions set fleet_id = ${rivalFleet} where id = ${questionId}`))
    expect((await overviewOf(waleed)).answers).toEqual([])
    await plane((tx) => tx.execute(sql`update fleet_estimate_decisions set fleet_id = ${fleet} where id = ${questionId}`))
  })

  it('says nothing of a fleet for a customer who has none', async () => {
    const own = await world(plain, 'PL', SEED.orgId, SEED.mainBranchId)
    const res = await call('GET', `/estimates/${own.estimates}/fleet-decisions`, await staffHere())
    expect(res.json()).toEqual({ fleet: null, needsDecision: false, rows: [] })
  })

  it('refuses, in the database, an answer on a decision or a half-written one', async () => {
    const set = (id: string, change: ReturnType<typeof sql>) =>
      plane((tx) => tx.execute(sql`update fleet_estimate_decisions set ${change} where id = ${id}`)).then(() => 'allowed', () => 'refused')
    const [final] = await plane((tx) => tx.select().from(fleetEstimateDecisions).where(eq(fleetEstimateDecisions.decision, 'approved')))
    expect(await set(final!.id, sql`answer = 'x', answered_by = 'u', answered_at = now()`)).toBe('refused')
    expect(await set(questionId, sql`answered_by = null`)).toBe('refused')
  })
})
