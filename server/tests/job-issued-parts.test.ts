/** The parts a job card shows are the parts the workshop was actually
 *  given for it — the issued part requests — not the lines of its invoice
 *  (4.2.2, `GET /jobs/:id/issued-parts`).
 *
 *  What this file holds the line on:
 *
 *  - an invoice line is *billed*; an issued part request is *handed over*. The
 *    endpoint answers with the second and never with the first, even when
 *    the card carries an invoice with part lines of its own;
 *  - only the `issued` requests count: one still `requested` or `approved`
 *    was asked for and agreed to, but nothing was handed over yet, and a
 *    declined one never was;
 *  - tenancy: the technician reads their own card and no one else's — another
 *    technician's card and another tenant's card are both the 404 a missing
 *    card is;
 *  - no price: a part request carries none, and what a part cost is not the
 *    technician's business. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { withTenant, type Principal } from '../src/db/tenant'
import {
  estimateLines,
  estimates,
  invoiceLines,
  invoices,
  jobCards,
  parts,
  technicians,
  users,
} from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

const mine = { userId: SEED.techUserId, technicianId: '', jobId: ulid() }
const theirs = { userId: ulid(), technicianId: ulid(), jobId: ulid() }
const part = { id: ulid(), sku: 'ISSUED-BRAKE-PAD' }
const invoice = { id: ulid(), code: 'INV-ISSUED-01' }

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  const [tech] = await asPlatform((tx) =>
    tx.select({ id: technicians.id }).from(technicians).where(eq(technicians.userId, SEED.techUserId)).limit(1),
  )
  if (!tech) throw new Error('the seed links no technician row to the demo technician')
  mine.technicianId = tech.id

  await asPlatform(async (tx) => {
    await tx.insert(users).values({
      id: theirs.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId,
      email: 'tech2.issued@salisauto.sa', name: 'Second Tech', role: 'technician',
    })
    await tx.insert(technicians).values({
      id: theirs.technicianId, orgId: SEED.orgId, branchId: SEED.mainBranchId,
      name: 'Second Tech', userId: theirs.userId,
    })
    await tx.insert(jobCards).values([
      {
        id: mine.jobId, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'ISSUED-MINE',
        customerName: 'Issued Customer', vehicleLabel: 'Toyota Camry 2022',
        service: 'repair', status: 'in_progress', stage: 'repair', assignedTechId: mine.technicianId,
      },
      {
        id: theirs.jobId, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'ISSUED-THEIRS',
        customerName: 'Issued Customer', vehicleLabel: 'Nissan Patrol 2021',
        service: 'repair', status: 'in_progress', stage: 'repair', assignedTechId: theirs.technicianId,
      },
    ])
    await tx.insert(parts).values({
      id: part.id, orgId: SEED.orgId, branchId: SEED.mainBranchId,
      name: 'Brake pads — front', sku: part.sku, priceHalalas: 32000, costHalalas: 21000, onHand: 50,
    })

    /* An invoice on the technician's own card, with a part line of its own.
     * It is billed work, not handed-over stock, and the job card's parts must
     * not be read from it. */
    await tx.insert(invoices).values({
      id: invoice.id, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: invoice.code,
      customerName: 'Issued Customer', jobCardId: mine.jobId, dueDate: '2031-12-31',
      status: 'draft', subtotalHalalas: 32000, taxHalalas: 4800, totalHalalas: 36800,
    })
    await tx.insert(invoiceLines).values({
      id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, invoiceId: invoice.id,
      description: 'Billed brake pads — front', kind: 'part', qty: 1,
      unitPriceHalalas: 32000, partSku: part.sku,
    })
  })
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST' | 'PUT', url: string, bearer: string, body?: unknown) {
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

const asMine = () => harness.token('technician', { sub: mine.userId, name: 'Saeed Al-Zahrani' })
const asTheirs = () => harness.token('technician', { sub: theirs.userId, name: 'Second Tech' })
const asManager = () => harness.token('manager')
const asStorekeeper = () => harness.token('parts')
const asOwner = () => harness.token('owner')
const asNeighbour = () => harness.token('manager', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

async function setApprovers(roles: string[]): Promise<void> {
  const res = await call('PUT', '/org-decisions/inventory.partRequestApproverRoles', await asOwner(), { value: roles })
  expect(res.statusCode, res.body).toBe(200)
}

async function raise(description: string, qty: number): Promise<{ id: string; code: string }> {
  const res = await call('POST', '/portal/technician/part-requests', await asMine(), {
    jobCardId: mine.jobId, description, partSku: part.sku, qty, reason: 'Worn below limit on inspection',
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as { id: string; code: string }
}

describe('the parts a job card shows', () => {
  it('lists the requests issued to the workshop for that card', async () => {
    await setApprovers(['manager'])
    const issued = await raise('Brake pads — front', 2)
    expect((await call('POST', `/part-requests/${issued.id}/approve`, await asManager(), {})).statusCode).toBe(200)
    const issue = await call('POST', `/part-requests/${issued.id}/issue`, await asStorekeeper(), {})
    expect(issue.statusCode, issue.body).toBe(200)

    const res = await call('GET', `/jobs/${mine.jobId}/issued-parts`, await asMine())
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { jobCardId: string; jobCode: string; rows: Array<Record<string, unknown>> }
    expect(body.jobCardId).toBe(mine.jobId)
    expect(body.jobCode).toBe('ISSUED-MINE')
    expect(body.rows).toHaveLength(1)
    expect(body.rows[0]).toMatchObject({
      id: issued.id,
      code: issued.code,
      status: 'issued',
      jobCardId: mine.jobId,
      description: 'Brake pads — front',
      partSku: part.sku,
      issuedPartSku: part.sku,
      qty: 2,
    })
  })

  it('counts neither a request that was only asked for nor one that was declined', async () => {
    await setApprovers(['manager'])
    const asked = await raise('Oil filter', 1)
    const declined = await raise('Wiper blades', 1)
    expect((await call('POST', `/part-requests/${declined.id}/decline`, await asManager(), { note: 'Not needed' })).statusCode).toBe(200)

    const res = await call('GET', `/jobs/${mine.jobId}/issued-parts`, await asMine())
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { rows: Array<{ id: string; status: string }> }
    expect(body.rows.map((row) => row.id)).not.toContain(asked.id)
    expect(body.rows.map((row) => row.id)).not.toContain(declined.id)
    expect(body.rows.every((row) => row.status === 'issued')).toBe(true)
  })

  it('does not answer with the card\'s invoice lines', async () => {
    await setApprovers(['manager'])
    const res = await call('GET', `/jobs/${mine.jobId}/issued-parts`, await asMine())
    expect(res.statusCode, res.body).toBe(200)
    /* The card carries an invoice with a part line of its own. That line is
     * billed work, not stock handed over, so it is not a part of the job. */
    expect(res.body).not.toContain('Billed brake pads — front')
    expect(res.body).not.toContain('unitPriceHalalas')
    expect(res.body).not.toMatch(/price|cost|halalas|margin/i)
  })

  it('is the technician\'s own card: another technician\'s is not found', async () => {
    const res = await call('GET', `/jobs/${theirs.jobId}/issued-parts`, await asMine())
    expect(res.statusCode, res.body).toBe(404)
    /* And the other way round: the second technician does not read the first
     * technician's card, whose parts they may not see. */
    const other = await call('GET', `/jobs/${mine.jobId}/issued-parts`, await asTheirs())
    expect(other.statusCode, other.body).toBe(404)
  })

  it('is not found for another tenant either', async () => {
    const res = await call('GET', `/jobs/${mine.jobId}/issued-parts`, await asNeighbour())
    expect(res.statusCode, res.body).toBe(404)
  })

  it('is readable by the staff who own the card', async () => {
    await setApprovers(['manager'])
    const res = await call('GET', `/jobs/${mine.jobId}/issued-parts`, await asManager())
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as { rows: unknown[] }).rows.length).toBeGreaterThan(0)
  })

  it('follows the job when it is reassigned, and stops at the parts that were issued', async () => {
    /* The first technician asked for these parts; the second now has the job. */
    const handOver = (technicianId: string) =>
      asPlatform((tx) => tx.update(jobCards).set({ assignedTechId: technicianId }).where(eq(jobCards.id, mine.jobId)))
    const everyIssued = (await call('GET', `/jobs/${mine.jobId}/issued-parts`, await asManager())).json() as { rows: Array<{ id: string }> }
    expect(everyIssued.rows.length).toBeGreaterThan(0)

    await handOver(theirs.technicianId)
    try {
      const res = await call('GET', `/jobs/${mine.jobId}/issued-parts`, await asTheirs())
      expect(res.statusCode, res.body).toBe(200)
      expect((res.json() as typeof everyIssued).rows.map((row) => row.id)).toEqual(everyIssued.rows.map((row) => row.id))

      /* Reading is all that widened, and only for what was issued. The first
       * technician's open and declined requests stay theirs... */
      const principal: Principal = { userId: theirs.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'technician', scope: 'own' }
      const visible = (await withTenant(harness.handle.db, principal, (tx) =>
        tx.execute(sql`select distinct status from job_part_requests`),
      )) as unknown as Array<{ status: string }>
      expect(visible.map((row) => row.status)).toEqual(['issued'])

      /* ...the issued ones cannot be changed or removed by reading them... */
      const changed = (await withTenant(harness.handle.db, principal, (tx) =>
        tx.execute(sql`update job_part_requests set reason = 'taken over' returning id`),
      )) as unknown as unknown[]
      expect(changed).toHaveLength(0)
      const removed = (await withTenant(harness.handle.db, principal, (tx) =>
        tx.execute(sql`delete from job_part_requests returning id`),
      )) as unknown as unknown[]
      expect(removed).toHaveLength(0)

      /* ...and they are not listed as requests the second technician made. */
      const own = await call('GET', '/portal/technician/parts', await asTheirs())
      expect(own.statusCode, own.body).toBe(200)
      expect((own.json() as { partRequests: unknown[] }).partRequests).toEqual([])

      /* The first technician no longer has the card, so its parts are a 404. */
      expect((await call('GET', `/jobs/${mine.jobId}/issued-parts`, await asMine())).statusCode).toBe(404)
    } finally {
      await handOver(mine.technicianId)
    }
  })

  it('says how many issued units no approved estimate line covers, by SKU and quantity', async () => {
    await setApprovers(['manager'])
    const uncovered = async () =>
      ((await call('GET', `/jobs/${mine.jobId}/issued-parts`, await asMine())).json() as {
        rows: Array<{ qty: number; notOnEstimateQty: number }>
      }).rows.map((row) => row.notOnEstimateQty)
    /* Two pads were issued above; nothing on the card quotes them. */
    expect(await uncovered()).toEqual([2])

    const estimateId = ulid()
    await asPlatform(async (tx) => {
      await tx.insert(estimates).values({
        id: estimateId, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'EST-ISSUED', jobCardId: mine.jobId,
        customerName: 'Issued Customer', vehicleLabel: 'Toyota Camry 2022', status: 'pending',
      })
      await tx.insert(estimateLines).values({
        id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, estimateId,
        description: 'Brake pads — front', kind: 'part', qty: 1, unitPriceHalalas: 32000, partSku: part.sku.toLowerCase(),
      })
    })
    /* An estimate nobody approved covers nothing. */
    expect(await uncovered()).toEqual([2])
    await asPlatform((tx) => tx.update(estimates).set({ status: 'approved' }).where(eq(estimates.id, estimateId)))
    expect(await uncovered()).toEqual([1])
    await asPlatform((tx) => tx.update(estimateLines).set({ qty: 2 }).where(eq(estimateLines.estimateId, estimateId)))
    expect(await uncovered()).toEqual([0])
  })

  it('is found by the job code as well as the id', async () => {
    const res = await call('GET', '/jobs/ISSUED-MINE/issued-parts', await asMine())
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as { jobCardId: string }).jobCardId).toBe(mine.jobId)
  })
})
