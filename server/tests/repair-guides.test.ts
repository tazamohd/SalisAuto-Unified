/** Repair guides (BOARD-044, drizzle 0213).
 *
 *    - managers and advisors write a guide; a technician, the front desk and a
 *      customer cannot.
 *    - a step ticked on a job card keeps the words it was ticked on, and stops
 *      counting when the guide says something else.
 *    - another organization's guide or card, and a technician's colleague's
 *      card, is 404.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { DataScope, RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { withTenant, type Principal } from '../src/db/tenant'
import { auditLog, jobCards, jobGuideSteps, kbProcedures } from '../src/db/schema'
import { insertUser, principalId, startHarness, SEED, type Harness } from './harness'

let harness: Harness
const TECHNICIAN = ulid()

beforeAll(async () => {
  harness = await startHarness()
  await withAuthPlane(harness.handle.db, async (tx) => {
    for (const role of ['owner', 'manager', 'technician'] as const) {
      await insertUser(tx, { id: principalId(role), role, name: `Named ${role}` })
    }
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${TECHNICIAN}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Named technician', ${principalId('technician')})`)
  })
}, 120_000)
afterAll(async () => {
  await harness?.close()
})

type Json = Record<string, any>

async function call(method: 'GET' | 'POST' | 'PUT', url: string, bearer: string, body?: unknown) {
  const response = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  return { status: response.statusCode, body: response.json() as Json, text: response.body }
}

async function freshJob(over: Partial<typeof jobCards.$inferInsert> = {}): Promise<string> {
  const id = ulid()
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.insert(jobCards).values({
      id,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code: `RG-${id.slice(-8)}`,
      customerName: 'Nasser Al-Qahtani',
      vehicleLabel: 'Toyota Camry 2022',
      service: 'repair',
      status: 'in_progress',
      stage: 'repair',
      ...over,
    }),
  )
  return id
}

const CONTENT = {
  title: 'Front brake pads',
  titleAr: 'فحمات الفرامل الأمامية',
  vehicle: 'Toyota Camry 2018-2024',
  minutes: 72,
  warning: 'Never press the pedal with the caliper off.',
  steps: [{ text: 'Lift the car', textAr: 'ارفع السيارة' }, { text: 'Remove the pads' }, { text: 'Road test' }],
  values: [{ label: 'Wheel nuts', labelAr: 'صواميل العجلات', value: '103', unit: 'N·m' }],
  tools: 'Torque wrench',
  partNumber: 'BP-1',
}

async function freshGuide(over: Json = {}): Promise<Json> {
  const created = await call('POST', '/repair-guides', await harness.token('manager'), { ...CONTENT, ...over })
  expect(created.status, created.text).toBe(201)
  return created.body
}

/** What a client sends back to change a guide it has read. */
const revision = (guide: Json, over: Json = {}) => ({
  title: guide.title, titleAr: guide.titleAr, vehicle: guide.vehicle, minutes: guide.minutes, warning: guide.warning,
  steps: guide.steps, values: guide.values, tools: guide.tools, partNumber: guide.partNumber,
  expectedVersion: guide.version, ...over,
})
const words = (step: Json) => ({ text: step.text, textAr: step.textAr })
const tick = (jobId: string, guide: Json, step: Json, bearer: string, done = true) =>
  call('PUT', `/jobs/${jobId}/repair-guides/${guide.id}/steps/${step.key}`, bearer, { done, ...words(step) })
const progress = (jobId: string, guide: Json, bearer: string) =>
  call('GET', `/jobs/${jobId}/repair-guides/${guide.id}`, bearer)

const as = (scope: DataScope, role: RoleId, over: Partial<Principal> = {}): Principal =>
  ({ userId: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, role, scope, ...over }) as Principal
const ticksSeenBy = (principal: Principal, jobId: string) =>
  withTenant(harness.handle.db, principal, (tx) =>
    tx.select({ id: jobGuideSteps.id }).from(jobGuideSteps).where(eq(jobGuideSteps.jobCardId, jobId)),
  )

describe('writing a guide', () => {
  it('numbers it, keeps every field and shows it in the library', async () => {
    const guide = await freshGuide({ title: '  Front brake pads  ', toolsAr: '   ' })
    expect(guide.code).toMatch(/^RG-\d{4}$/)
    expect(guide).toMatchObject({
      title: 'Front brake pads', vehicle: 'Toyota Camry 2018-2024', minutes: 72, stepCount: 3, toolsAr: null, inUse: null,
      values: [{ label: 'Wheel nuts', labelAr: 'صواميل العجلات', value: '103', unit: 'N·m' }],
    })
    expect(new Set(guide.steps.map((step: Json) => step.key)).size).toBe(3)
    const bearer = await harness.token('technician')
    expect((await call('GET', `/repair-guides/${guide.id}`, bearer)).body).toEqual(guide)
    const library = await call('GET', `/kb/procedures/${guide.id}`, bearer)
    expect(library.body).toMatchObject({ id: guide.code, title: 'Front brake pads', steps: 3, mins: 72 })
  })

  it('refuses a guide with no title, a blank step, a value without a figure or an unknown field', async () => {
    const owner = await harness.token('owner')
    for (const over of [
      { title: '  ' }, { steps: [{ text: ' ' }] }, { values: [{ label: 'Wheel nuts', value: '' }] }, { minutes: 0 }, { views: 9 },
      { steps: Array.from({ length: 61 }, () => ({ text: 'x' })) },
    ]) {
      expect((await call('POST', '/repair-guides', owner, { ...CONTENT, ...over })).status, JSON.stringify(over).slice(0, 40)).toBe(400)
    }
  })

  it('keeps a step’s key through a rewording and a move, and names only new steps', async () => {
    const guide = await freshGuide()
    const [lift, remove, road] = guide.steps
    const { status, body } = await call('PUT', `/repair-guides/${guide.id}`, await harness.token('advisor'), revision(guide, {
      steps: [remove, { ...lift, text: 'Lift the car and lock it' }, { key: road.key, text: 'Road test' }, { key: road.key, text: 'Again' }, { key: 'invented', text: 'New' }],
    }))
    expect(status).toBe(200)
    const keys = body.steps.map((step: Json) => step.key)
    expect(keys.slice(0, 3)).toEqual([remove.key, lift.key, road.key])
    expect(new Set(keys).size).toBe(5)
    expect(keys).not.toContain('invented')
    expect(body).toMatchObject({ stepCount: 5, version: guide.version + 1 })
  })

  it('refuses a change made to an older copy, and records who changed what', async () => {
    const guide = await freshGuide()
    const manager = await harness.token('manager')
    expect((await call('PUT', `/repair-guides/${guide.id}`, manager, revision(guide, { title: 'Second' }))).status).toBe(200)
    const stale = await call('PUT', `/repair-guides/${guide.id}`, manager, revision(guide, { title: 'Third' }))
    expect(stale.status).toBe(409)
    expect(stale.body.error).toMatchObject({ code: 'version_conflict', messages: { ar: expect.any(String) } })
    expect((await call('GET', `/repair-guides/${guide.id}`, manager)).body.title).toBe('Second')
    const audit = await withAuthPlane(harness.handle.db, (tx) => tx.select().from(auditLog).where(eq(auditLog.entityId, guide.id)))
    expect(audit.map((row) => row.action).sort()).toEqual(['create', 'update'])
  })

  it('keeps an imported step count until the steps are written', async () => {
    const id = ulid()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.insert(kbProcedures).values({ id, orgId: SEED.orgId, code: 'PRC-9001', title: 'Imported', steps: 9 }),
    )
    const manager = await harness.token('manager')
    const read = (await call('GET', `/repair-guides/${id}`, manager)).body
    expect(read).toMatchObject({ steps: [], stepCount: 9 })
    const kept = (await call('PUT', `/repair-guides/${id}`, manager, revision(read, { title: 'Still nine' }))).body
    expect(kept.stepCount).toBe(9)
    const written = (await call('PUT', `/repair-guides/${id}`, manager, revision(kept, { steps: [{ text: 'One' }] }))).body
    expect(written.stepCount).toBe(1)
    expect((await call('PUT', `/repair-guides/${id}`, manager, revision(written, { steps: [] }))).body.stepCount).toBeNull()
  })
})

describe('ticking a guide on a job card', () => {
  it('records who ticked which words, once, and takes a tick back', async () => {
    const [guide, jobId, technician] = [await freshGuide(), await freshJob({ assignedTechId: TECHNICIAN }), await harness.token('technician')]
    const [lift, remove] = guide.steps
    expect((await progress(jobId, guide, technician)).body).toMatchObject({ open: true, ticks: [] })
    const first = await tick(jobId, guide, lift, technician)
    expect(first.status, first.text).toBe(200)
    expect(first.body.ticks).toEqual([{ key: lift.key, ...words(lift), byName: 'Named technician', at: expect.any(String) }])
    expect((await tick(jobId, guide, lift, technician)).body.ticks).toEqual(first.body.ticks)
    await tick(jobId, guide, remove, technician)
    expect((await tick(jobId, guide, lift, technician, false)).body.ticks.map((t: Json) => t.key)).toEqual([remove.key])
    expect((await tick(jobId, guide, lift, technician, false)).status).toBe(200)

    expect((await call('GET', `/jobs/${jobId}/repair-guides`, technician)).body).toEqual({
      jobCardId: jobId,
      rows: [{ guideId: guide.id, code: guide.code, title: guide.title, titleAr: guide.titleAr, done: 1, total: 3 }],
    })
    // The tick taken back is still in the history.
    expect(await ticksSeenBy(as('org', 'owner'), jobId)).toHaveLength(2)
  })

  it('stops counting a step the guide has reworded, and refuses a tick on the old words', async () => {
    const [guide, jobId, owner] = [await freshGuide(), await freshJob(), await harness.token('owner')]
    const [lift] = guide.steps
    await tick(jobId, guide, lift, owner)
    const reworded = (await call('PUT', `/repair-guides/${guide.id}`, owner, revision(guide, {
      steps: [{ ...lift, text: 'Lift the car on stands' }, ...guide.steps.slice(1)],
    }))).body
    expect((await call('GET', `/jobs/${jobId}/repair-guides`, owner)).body.rows[0]).toMatchObject({ done: 0, total: 3 })
    expect((await progress(jobId, guide, owner)).body.ticks[0].text).toBe('Lift the car')
    const stale = await tick(jobId, guide, lift, owner)
    expect(stale.status).toBe(409)
    expect(stale.body.error.messages.ar).toEqual(expect.any(String))
    const again = await tick(jobId, reworded, reworded.steps[0], owner)
    expect(again.body.ticks.map((t: Json) => t.text)).toEqual(['Lift the car on stands'])
    // A step no longer on the guide cannot be ticked, but its tick can be taken back.
    await call('PUT', `/repair-guides/${guide.id}`, owner, revision(reworded, { steps: guide.steps.slice(1) }))
    expect((await tick(jobId, guide, { key: ulid(), text: 'x', textAr: null }, owner)).status).toBe(409)
    expect((await tick(jobId, guide, reworded.steps[0], owner, false)).body.ticks).toEqual([])
  })

  it('stops at delivery', async () => {
    const [guide, owner] = [await freshGuide(), await harness.token('owner')]
    for (const stage of ['delivery', 'invoiced', 'closed'] as const) {
      const jobId = await freshJob({ stage })
      expect((await progress(jobId, guide, owner)).body.open, stage).toBe(false)
      expect((await tick(jobId, guide, guide.steps[0], owner)).status, stage).toBe(422)
    }
    expect((await tick(await freshJob({ stage: 'qc' }), guide, guide.steps[0], owner)).status).toBe(200)
  })

  it('makes one tick of two sent at once', async () => {
    const [guide, jobId, owner, manager] = [await freshGuide(), await freshJob(), await harness.token('owner'), await harness.token('manager')]
    const both = await Promise.all([owner, manager].map((bearer) => tick(jobId, guide, guide.steps[0], bearer)))
    expect(both.map((r) => r.status)).toEqual([200, 200])
    expect(await ticksSeenBy(as('org', 'owner'), jobId)).toHaveLength(1)
  })

  it('says which open card a guide is in use on, until its last step is done', async () => {
    const [guide, jobId, owner] = [await freshGuide({ steps: [{ text: 'One' }, { text: 'Two' }] }), await freshJob(), await harness.token('owner')]
    const use = async () => (await call('GET', `/repair-guides/${guide.id}`, owner)).body.inUse
    await tick(jobId, guide, guide.steps[0], owner)
    expect(await use()).toEqual({ jobCardId: jobId, jobCode: `RG-${jobId.slice(-8)}`, byName: 'Named owner', at: expect.any(String) })
    await tick(jobId, guide, guide.steps[1], owner)
    expect(await use()).toBeNull()
    await tick(jobId, guide, guide.steps[1], owner, false)
    await withAuthPlane(harness.handle.db, (tx) => tx.update(jobCards).set({ stage: 'delivery' }).where(eq(jobCards.id, jobId)))
    expect(await use()).toBeNull()
  })
})

describe('who may do what', () => {
  it('lets only those who may both create and edit a card write a guide', async () => {
    const guide = await freshGuide()
    for (const role of ['owner', 'manager', 'advisor'] as const) {
      expect((await call('POST', '/repair-guides', await harness.token(role), CONTENT)).status, role).toBe(201)
    }
    for (const role of ['technician', 'frontdesk', 'qc', 'parts', 'hr', 'customer'] as const) {
      const bearer = await harness.token(role)
      expect((await call('POST', '/repair-guides', bearer, CONTENT)).status, role).toBe(403)
      expect((await call('PUT', `/repair-guides/${guide.id}`, bearer, revision(guide))).status, role).toBe(403)
    }
  })

  it('lets staff who only view cards read the ticks, and not make them', async () => {
    const [guide, jobId] = [await freshGuide(), await freshJob()]
    for (const role of ['frontdesk', 'qc', 'parts'] as const) {
      const bearer = await harness.token(role)
      expect((await progress(jobId, guide, bearer)).status, role).toBe(200)
      expect((await tick(jobId, guide, guide.steps[0], bearer)).status, role).toBe(403)
    }
  })

  it('shows a customer nothing, in the routes and in the database', async () => {
    const [guide, customerId] = [await freshGuide(), ulid()]
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`
        insert into customers (id, org_id, branch_id, name, phone)
        values (${customerId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Nasser Al-Qahtani', '+966500000213')`),
    )
    const jobId = await freshJob({ customerId })
    await tick(jobId, guide, guide.steps[0], await harness.token('owner'))
    const customer = await harness.token('customer', { customerId })
    for (const url of [`/repair-guides/${guide.id}`, `/jobs/${jobId}/repair-guides`, `/jobs/${jobId}/repair-guides/${guide.id}`]) {
      expect((await call('GET', url, customer)).status, url).toBe(403)
    }
    expect((await tick(jobId, guide, guide.steps[1], customer)).status).toBe(403)
    expect(await ticksSeenBy(as('org', 'owner'), jobId)).toHaveLength(1)
    expect(await ticksSeenBy(as('self', 'customer', { customerId }), jobId)).toHaveLength(0)
    expect(await ticksSeenBy(as('external', 'supplier'), jobId)).toHaveLength(0)
  })

  it('answers 404 for another organization’s guide or card, and the database refuses to join the two', async () => {
    const owner = await harness.token('owner')
    const [guide, mine] = [await freshGuide(), await freshJob()]
    const foreignJob = await freshJob({ orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const foreignGuide = ulid()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.insert(kbProcedures).values({ id: foreignGuide, orgId: SEED.otherOrgId, code: 'RG-0001', title: 'Theirs', stepItems: [{ key: 'a', text: 'a', textAr: null }] }),
    )
    expect((await call('GET', `/repair-guides/${foreignGuide}`, owner)).status).toBe(404)
    expect((await call('PUT', `/repair-guides/${foreignGuide}`, owner, { ...CONTENT, expectedVersion: 1 })).status).toBe(404)
    expect((await tick(mine, { id: foreignGuide }, { key: 'a', text: 'a', textAr: null }, owner)).status).toBe(404)
    expect((await tick(foreignJob, guide, guide.steps[0], owner)).status).toBe(404)
    expect((await call('GET', `/jobs/${foreignJob}/repair-guides`, owner)).status).toBe(404)

    await expect(
      withTenant(harness.handle.db, as('org', 'owner'), (tx) =>
        tx.insert(jobGuideSteps).values({ id: ulid(), orgId: SEED.orgId, jobCardId: mine, procedureId: foreignGuide, stepKey: 'a', stepText: 'a' }),
      ),
    ).rejects.toThrow()
  })

  it('gives a technician the guides and ticks of their own cards only', async () => {
    const [guide, other, technician] = [await freshGuide(), await freshJob(), await harness.token('technician')]
    await tick(other, guide, guide.steps[0], await harness.token('owner'))
    expect((await progress(other, guide, technician)).status).toBe(404)
    expect((await tick(other, guide, guide.steps[1], technician)).status).toBe(404)
    expect((await call('GET', `/repair-guides/${guide.id}`, technician)).body.inUse).toBeNull()
  })
})
