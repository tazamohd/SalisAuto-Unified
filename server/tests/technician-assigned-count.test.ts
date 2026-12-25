/** The technician's own "assigned" count (4.3.1) — one number, computed on
 *  the server.
 *
 *  What this file holds the line on:
 *
 *  - **one rule**: the job cards assigned to the technician that are still
 *    open. *Completed*, *delivered* and *cancelled* are left out, and the
 *    answer says so in `excludedStatuses` rather than leaving a reader to infer it;
 *  - **computed on the server**: the count is over every row the caller may
 *    see, in SQL, not over the page of rows the browser happens to be
 *    holding;
 *  - **the technician's own**: resolved from the caller's own account, so one
 *    technician never sees another's count, and a staff account is refused —
 *    "my own" has no meaning for it;
 *  - **one number**: the same endpoint answers for every technician board, so
 *    the portal's and the dashboard's figures cannot drift apart. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { jobCards, technicians, users } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

const second = { userId: ulid(), technicianId: ulid() }
const noRecord = { userId: ulid() }
/** One card per status, so the rule is visible in the fixture itself. */
const CARDS: Array<{ code: string; status: string }> = [
  { code: 'ASG-PENDING', status: 'pending' },
  { code: 'ASG-PROGRESS', status: 'in_progress' },
  { code: 'ASG-COMPLETED', status: 'completed' },
  { code: 'ASG-DELIVERED', status: 'delivered' },
  { code: 'ASG-CANCELLED', status: 'cancelled' },
]

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  await asPlatform(async (tx) => {
    await tx.insert(users).values([
      {
        id: second.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId,
        email: 'tech2.assigned@salisauto.sa', name: 'Second Tech', role: 'technician',
      },
      {
        id: noRecord.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId,
        email: 'tech3.assigned@salisauto.sa', name: 'No Technician Record', role: 'technician',
      },
    ])
    await tx.insert(technicians).values({
      id: second.technicianId, orgId: SEED.orgId, branchId: SEED.mainBranchId,
      name: 'Second Tech', userId: second.userId,
    })
    await tx.insert(jobCards).values(
      CARDS.map((card) => ({
        id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, code: card.code,
        customerName: 'Assigned Customer', vehicleLabel: 'Toyota Camry 2022',
        service: 'repair', status: card.status, stage: 'repair',
        assignedTechId: second.technicianId,
      })),
    )
  })
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET', url: string, bearer: string) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

const asSecond = () => harness.token('technician', { sub: second.userId, name: 'Second Tech' })
const asNoRecord = () => harness.token('technician', { sub: noRecord.userId, name: 'No Technician Record' })
const asManager = () => harness.token('manager')
const asNeighbour = () => harness.token('manager', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

interface Summary {
  technicianId: string
  assigned: number
  total: number
  byStatus: Record<string, number>
  excludedStatuses: string[]
}

describe('the technician\'s assigned count', () => {
  it('counts the job cards assigned to the technician that are still open', async () => {
    const res = await call('GET', '/portal/technician/job-summary', await asSecond())
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as Summary

    /* One card per status. The finished two and the cancelled one are not
     * open assignments, so the assigned count is the other two — and the
     * answer says which statuses it left out rather than leaving a reader to
     * infer it. */
    expect(body.assigned).toBe(2)
    expect(body.total).toBe(5)
    expect(body.byStatus).toEqual({
      pending: 1,
      in_progress: 1,
      completed: 1,
      delivered: 1,
      cancelled: 1,
    })
    expect(body.excludedStatuses).toEqual(['completed', 'delivered', 'cancelled'])
    expect(body.technicianId).toBe(second.technicianId)
  })

  it('is counted over every row, not the page the browser holds', async () => {
    /* Enough cards that a count of one page could not reach. */
    await asPlatform(async (tx) => {
      await tx.insert(jobCards).values(
        Array.from({ length: 30 }, (_, i) => ({
          id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId,
          code: `ASG-MANY-${String(i).padStart(2, '0')}`,
          customerName: 'Assigned Customer', vehicleLabel: 'Toyota Camry 2022',
          service: 'repair', status: 'in_progress', stage: 'repair',
          assignedTechId: second.technicianId,
        })),
      )
    })

    const res = await call('GET', '/portal/technician/job-summary', await asSecond())
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as Summary
    expect(body.assigned).toBe(32)
    expect(body.total).toBe(35)
  })

  it('is the caller\'s own count, and nobody else\'s', async () => {
    const res = await call('GET', '/portal/technician/job-summary', await asSecond())
    const body = res.json() as Summary
    expect(body.assigned).toBe(32)

    /* The seeded technician has their own cards; the count is not shared. */
    const seeded = await call(
      'GET',
      '/portal/technician/job-summary',
      await harness.token('technician', { sub: SEED.techUserId, name: 'Saeed Al-Zahrani' }),
    )
    expect(seeded.statusCode, seeded.body).toBe(200)
    const seededBody = seeded.json() as Summary
    expect(seededBody.technicianId).not.toBe(second.technicianId)
    expect(seededBody.assigned).toBeLessThan(body.assigned)
  })

  it('refuses a staff account: "my own" has no meaning for it', async () => {
    const res = await call('GET', '/portal/technician/job-summary', await asManager())
    expect(res.statusCode, res.body).toBe(403)
  })

  it('refuses another tenant the same way', async () => {
    const res = await call('GET', '/portal/technician/job-summary', await asNeighbour())
    expect(res.statusCode, res.body).toBe(403)
  })

  it('refuses an account that is not a technician\'s, and says why', async () => {
    const res = await call('GET', '/portal/technician/job-summary', await asNoRecord())
    expect(res.statusCode, res.body).toBe(403)
    expect(res.json().error.message).toContain('not linked to a technician record')
  })

  it('counts nothing for a technician with no job cards', async () => {
    const idleUser = ulid()
    await asPlatform(async (tx) => {
      await tx.insert(users).values({
        id: idleUser, orgId: SEED.orgId, branchId: SEED.mainBranchId,
        email: 'tech4.assigned@salisauto.sa', name: 'Idle Tech', role: 'technician',
      })
      await tx.insert(technicians).values({
        id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId,
        name: 'Idle Tech', userId: idleUser,
      })
    })
    const res = await call('GET', '/portal/technician/job-summary', await harness.token('technician', { sub: idleUser }))
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as Summary).assigned).toBe(0)
  })

  it('does not count a job card that is not assigned to anybody', async () => {
    await asPlatform(async (tx) => {
      await tx.insert(jobCards).values({
        id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'ASG-UNASSIGNED',
        customerName: 'Assigned Customer', vehicleLabel: 'Toyota Camry 2022',
        service: 'repair', status: 'in_progress', stage: 'repair',
      })
    })
    const res = await call('GET', '/portal/technician/job-summary', await asSecond())
    const body = res.json() as Summary
    expect(body.assigned).toBe(32)
    expect(body.total).toBe(35)
  })

  it('leaves a deleted job card out of the count', async () => {
    await asPlatform(async (tx) => {
      await tx.execute(sql`
        update job_cards set deleted_at = now()
         where code = 'ASG-MANY-01' and org_id = ${SEED.orgId}
      `)
    })
    const res = await call('GET', '/portal/technician/job-summary', await asSecond())
    const body = res.json() as Summary
    expect(body.assigned).toBe(31)
    expect(body.total).toBe(34)
  })
})
