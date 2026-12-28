/** A technician requests more parts from the job; an approver decides; the
 *  storekeeper issues through the inventory ledger (GL-05,
 *  `routes/part-requests.ts`, `drizzle/0135_job_part_requests.sql`).
 *
 *  What this file holds the line on:
 *
 *  - the lifecycle: requested → approved | declined, approved → issued |
 *    declined, and nothing else — an unapproved request cannot be issued, a declined one
 *    cannot be approved, an issued one cannot be issued twice;
 *  - who approves: only a role the organization lists under D-096, nobody
 *    while D-096 is unset, and never the requester — refused by the route and
 *    again by the row's CHECK;
 *  - issue reduces stock through the existing ledger: `parts.on_hand` falls by
 *    the request's quantity and exactly one `out` row lands in
 *    `inventory_movements`, referencing the request;
 *  - tenancy: a technician sees and requests only on their own jobs, a second
 *    technician sees none of the first's requests, another tenant gets 404;
 *  - no prices reach the technician. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { estimates, inventoryMovements, jobCards, jobPartRequests, parts, technicians, users } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

const saeed = { userId: SEED.techUserId, technicianId: '', jobId: ulid() }
const second = { userId: ulid(), technicianId: ulid(), jobId: ulid() }
const deliveredJobId = ulid()
const part = { id: ulid(), sku: 'GL05-BRAKE-PAD', onHand: 10 }
/* A second part, so an issue of the wrong one can be tried. */
const otherPart = { id: ulid(), sku: 'GL05-OIL-FILTER', onHand: 5 }
/* A part that leaves the catalogue after a request names it. */
const retiredPart = { id: ulid(), sku: 'GL05-RETIRED-BELT', onHand: 4 }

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
  saeed.technicianId = tech.id

  await asPlatform(async (tx) => {
    await tx.insert(users).values({
      id: second.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, email: 'tech2.gl05@salisauto.sa', name: 'Second Tech', role: 'technician',
    })
    await tx.insert(technicians).values({
      id: second.technicianId, orgId: SEED.orgId, branchId: SEED.mainBranchId, name: 'Second Tech', userId: second.userId,
    })
    await tx.insert(jobCards).values([
      {
        id: saeed.jobId, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'GL05-SAEED', customerName: 'GL-05 Customer',
        vehicleLabel: 'Toyota Camry 2022', service: 'repair', status: 'in_progress', stage: 'repair', assignedTechId: saeed.technicianId,
      },
      {
        id: second.jobId, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'GL05-SECOND', customerName: 'GL-05 Customer',
        vehicleLabel: 'Nissan Patrol 2021', service: 'repair', status: 'in_progress', stage: 'repair', assignedTechId: second.technicianId,
      },
      {
        id: deliveredJobId, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'GL05-DONE', customerName: 'GL-05 Customer',
        vehicleLabel: 'Hyundai Sonata 2020', service: 'repair', status: 'delivered', stage: 'delivery', assignedTechId: saeed.technicianId,
      },
    ])
    await tx.insert(parts).values([
      {
        id: part.id, orgId: SEED.orgId, branchId: SEED.mainBranchId, name: 'Brake pads — front', sku: part.sku,
        priceHalalas: 32000, costHalalas: 21000, onHand: part.onHand,
      },
      {
        id: otherPart.id, orgId: SEED.orgId, branchId: SEED.mainBranchId, name: 'Oil filter', sku: otherPart.sku,
        priceHalalas: 4500, costHalalas: 3000, onHand: otherPart.onHand,
      },
      {
        id: retiredPart.id, orgId: SEED.orgId, branchId: SEED.mainBranchId, name: 'Drive belt', sku: retiredPart.sku,
        priceHalalas: 9000, costHalalas: 6000, onHand: retiredPart.onHand,
      },
    ])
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

const asSaeed = () => harness.token('technician', { sub: saeed.userId, name: 'Saeed Al-Zahrani' })
const asSecond = () => harness.token('technician', { sub: second.userId, name: 'Second Tech' })
const asManager = () => harness.token('manager')
const asStorekeeper = () => harness.token('parts')
const asOwner = () => harness.token('owner')
const asNeighbour = () => harness.token('manager', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

async function raise(bearer: string, body: Record<string, unknown>) {
  return call('POST', '/portal/technician/part-requests', await bearer, body)
}

async function raiseOnSaeedsJob(qty: number, extra: Record<string, unknown> = {}) {
  const res = await raise(await asSaeed(), {
    jobCardId: saeed.jobId, description: 'Brake pads — front', partSku: part.sku, qty, reason: 'Worn below limit on inspection', ...extra,
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as { id: string; code: string; status: string }
}

async function setApprovers(roles: string[]) {
  const res = await call('PUT', '/org-decisions/inventory.partRequestApproverRoles', await asOwner(), { value: roles })
  expect(res.statusCode, res.body).toBe(200)
}

async function onHand(): Promise<number> {
  const [row] = await asPlatform((tx) => tx.select({ onHand: parts.onHand }).from(parts).where(eq(parts.id, part.id)))
  return row!.onHand
}

async function movementsFor(code: string) {
  return asPlatform((tx) =>
    tx.select().from(inventoryMovements).where(and(eq(inventoryMovements.partId, part.id), eq(inventoryMovements.ref, code))),
  )
}

describe('raising a request', () => {
  it('records a request on the technician’s own job, with the job and technician read from the records', async () => {
    const created = await raiseOnSaeedsJob(2)
    expect(created).toMatchObject({ status: 'requested', jobCode: 'GL05-SAEED', technicianName: 'Saeed Al-Zahrani', qty: 2, requestedBy: saeed.userId })
    expect(created.code).toMatch(/^JPR-/)
  })

  it('refuses another technician’s job as not found, and a delivered job as a rule', async () => {
    const other = await raise(await asSaeed(), { jobCardId: second.jobId, description: 'Spark plugs', qty: 4, reason: 'Misfire' })
    expect(other.statusCode).toBe(404)
    const done = await raise(await asSaeed(), { jobCardId: deliveredJobId, description: 'Wiper', qty: 1, reason: 'Torn' })
    expect(done.statusCode).toBe(422)
  })

  it('refuses a SKU that is not a part this organization carries', async () => {
    /* The SKU is resolved on the server: a request for a part nobody stocks
     * would sit in the approver's queue as a name nobody can act on. */
    const res = await raise(await asSaeed(), {
      jobCardId: saeed.jobId,
      description: 'A part nobody stocks',
      partSku: 'NO-SUCH-SKU-123',
      qty: 1,
      reason: 'Fitted one on another car',
    })
    expect(res.statusCode, res.body).toBe(400)
  })

  it('takes the catalogue part’s own name as the description when a SKU is chosen', async () => {
    /* A technician may type any wording — "Air filter" — and bind the request
     * to a brake-pad SKU. The row then used to say one thing in words and
     * another in its SKU (RP10); the description now follows the catalogue
     * part, whose name is what the issue step checks it against. */
    const res = await raise(await asSaeed(), {
      jobCardId: saeed.jobId,
      description: 'Air filter',
      partSku: part.sku,
      qty: 1,
      reason: 'Worn below limit on inspection',
    })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json()).toMatchObject({ description: 'Brake pads — front', partSku: part.sku, status: 'requested' })
  })

  it('needs a quantity and a reason', async () => {
    const noReason = await raise(await asSaeed(), { jobCardId: saeed.jobId, description: 'Oil filter', qty: 1 })
    expect(noReason.statusCode).toBe(400)
    const zero = await raise(await asSaeed(), { jobCardId: saeed.jobId, description: 'Oil filter', qty: 0, reason: 'Service' })
    expect(zero.statusCode).toBe(400)
  })

  it('is a technician’s act: a manager is not a technician here', async () => {
    const res = await raise(await asManager(), { jobCardId: saeed.jobId, description: 'Oil filter', qty: 1, reason: 'Service' })
    expect(res.statusCode).toBe(403)
  })
})

describe('approval', () => {
  it('refuses every decision while D-096 is unset, and names the open decision', async () => {
    const created = await raiseOnSaeedsJob(1)
    const res = await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})
    expect(res.statusCode).toBe(422)
    expect(res.json().error.message).toContain('D-096')
  })

  it('lets only a configured role approve, and never the requester', async () => {
    await setApprovers(['manager', 'technician'])
    const created = await raiseOnSaeedsJob(1)

    const storekeeper = await call('POST', `/part-requests/${created.id}/approve`, await asStorekeeper(), {})
    expect(storekeeper.statusCode).toBe(403)

    /* Saeed's role is listed, and he still may not decide his own request. */
    const self = await call('POST', `/part-requests/${created.id}/approve`, await asSaeed(), {})
    expect(self.statusCode).toBe(403)
    expect(self.json().error.message).toContain('cannot also approve')

    const approved = await call('POST', `/part-requests/${created.id}/approve`, await asManager(), { note: 'Go ahead' })
    expect(approved.statusCode, approved.body).toBe(200)
    expect(approved.json()).toMatchObject({ status: 'approved', decisionNote: 'Go ahead' })
  })

  it('lets the storekeeper see the queue can decide, and decide, under the list a new organization starts with', async () => {
    await setApprovers(['owner', 'manager', 'parts'])
    const created = await raiseOnSaeedsJob(1)
    const queue = await call('GET', '/part-requests', await asStorekeeper())
    expect(queue.json().approval).toMatchObject({ canDecide: true })
    const declined = await call('POST', `/part-requests/${created.id}/decline`, await asStorekeeper(), { note: 'In stock next week' })
    expect(declined.statusCode, declined.body).toBe(200)
  })

  it('refuses self-approval at the row too, whatever wrote it', async () => {
    const created = await raiseOnSaeedsJob(1)
    const principal: Principal = { userId: saeed.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'technician', scope: 'own' }
    await expect(
      withTenant(harness.handle.db, principal, (tx) =>
        tx.execute(sql`update job_part_requests
                          set status = 'approved', decided_by = requested_by, decided_at = now()
                        where id = ${created.id}`),
      ),
    ).rejects.toMatchObject({ cause: { constraint_name: 'job_part_requests_independent_chk' } })
  })

  it('declines with a note, and a declined request is final', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1)
    const noNote = await call('POST', `/part-requests/${created.id}/decline`, await asManager(), {})
    expect(noNote.statusCode).toBe(400)

    const declined = await call('POST', `/part-requests/${created.id}/decline`, await asManager(), { note: 'Pads were replaced last month' })
    expect(declined.statusCode, declined.body).toBe(200)
    expect(declined.json().status).toBe('declined')

    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(422)
    expect((await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})).statusCode).toBe(422)
    expect((await call('POST', `/part-requests/${created.id}/decline`, await asManager(), { note: 'again' })).statusCode).toBe(409)
  })
})

describe('declining an approved request', () => {
  it('needs an approver and a reason, frees nothing it never held, and is final', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1)
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)
    /* An older row, with no part recorded, whose words and SKU disagree: it can
     * never be issued. */
    await asPlatform((tx) =>
      tx.execute(sql`update job_part_requests set description = 'Air filter', part_id = null where id = ${created.id}`),
    )
    const before = await onHand()
    expect((await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})).statusCode).toBe(422)

    /* The rules of declining a waiting one: a listed role, and a reason. */
    expect((await call('POST', `/part-requests/${created.id}/decline`, await asStorekeeper(), { note: 'Wrong part' })).statusCode).toBe(403)
    expect((await call('POST', `/part-requests/${created.id}/decline`, await asManager(), {})).statusCode).toBe(400)

    const declined = await call('POST', `/part-requests/${created.id}/decline`, await asManager(), { note: 'Wrong part named' })
    expect(declined.statusCode, declined.body).toBe(200)
    expect(declined.json()).toMatchObject({ status: 'declined', decisionNote: 'Wrong part named' })
    expect(await onHand()).toBe(before)
    expect((await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})).statusCode).toBe(422)
  })

  it('cannot decline a request already issued', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1)
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)
    expect((await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})).statusCode).toBe(200)
    expect((await call('POST', `/part-requests/${created.id}/decline`, await asManager(), { note: 'Too late' })).statusCode).toBe(422)
  })
})

describe('warnings on the queue', () => {
  it('names a repeat for the same job and SKU, and a job with no approved estimate, without refusing either', async () => {
    await setApprovers(['manager'])
    const first = await raiseOnSaeedsJob(1)
    const second = await raiseOnSaeedsJob(1)
    const other = await raiseOnSaeedsJob(1, { partSku: otherPart.sku, description: 'Oil filter' })
    type Queue = { warnings: Record<string, { noApprovedEstimate: boolean; duplicateCodes: string[] }> }
    const queue = async () => (await call('GET', '/part-requests', await asManager())).json() as Queue

    const before = await queue()
    expect(before.warnings[second.id]!.duplicateCodes).toContain(first.code)
    expect(before.warnings[second.id]!.duplicateCodes).not.toContain(second.code)
    expect(before.warnings[other.id]!.duplicateCodes).toEqual([])
    expect(before.warnings[second.id]!.noApprovedEstimate).toBe(true)

    const estimateId = ulid()
    await asPlatform((tx) =>
      tx.insert(estimates).values({
        id: estimateId, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'EST-GL05', jobCardId: saeed.jobId,
        customerName: 'GL-05 Customer', vehicleLabel: 'Toyota Camry 2022', status: 'approved',
      }),
    )
    expect((await queue()).warnings[second.id]!.noApprovedEstimate).toBe(false)
    expect((await call('POST', `/part-requests/${second.id}/approve`, await asManager(), {})).statusCode).toBe(200)
    for (const id of [first.id, second.id, other.id]) {
      expect((await call('POST', `/part-requests/${id}/decline`, await asManager(), { note: 'Test over' })).statusCode).toBe(200)
    }
  })
})

describe('issuing through the inventory ledger', () => {
  it('cannot issue an unapproved request, and books nothing trying', async () => {
    const created = await raiseOnSaeedsJob(1)
    const before = await onHand()
    const res = await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})
    expect(res.statusCode).toBe(422)
    expect(await onHand()).toBe(before)
    expect(await movementsFor(created.code)).toHaveLength(0)
  })

  it('reduces on-hand by the request’s quantity through one `out` ledger row, once', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(3)
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)

    const before = await onHand()
    const issued = await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})
    expect(issued.statusCode, issued.body).toBe(200)
    expect(issued.json().request).toMatchObject({ status: 'issued', issuedPartSku: part.sku })
    expect(await onHand()).toBe(before - 3)

    const ledger = await movementsFor(created.code)
    expect(ledger).toHaveLength(1)
    expect(ledger[0]).toMatchObject({ type: 'out', qty: 3, delta: -3 })
    const [stored] = await asPlatform((tx) => tx.select().from(jobPartRequests).where(eq(jobPartRequests.id, created.id)))
    expect(stored!.movementId).toBe(ledger[0]!.id)

    /* A retry finds the request issued and books nothing. */
    const again = await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})
    expect(again.statusCode).toBe(409)
    expect(await onHand()).toBe(before - 3)
    expect(await movementsFor(created.code)).toHaveLength(1)
  })

  it('refuses to issue a part the request does not name, and books nothing', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1)
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)

    const before = await onHand()
    /* The request names the brake pads; the storekeeper books the oil filter. */
    const res = await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), { partId: otherPart.id })
    expect(res.statusCode, res.body).toBe(422)
    /* Nothing was booked: the shelf is as it was and no ledger row landed. */
    expect(await onHand()).toBe(before)
    expect(await movementsFor(created.code)).toHaveLength(0)
  })

  it('refuses an issue when the description names another part than the SKU, and books nothing', async () => {
    /* The staging shape of JPR-01KW5E: an approved request whose description
     * reads "Air filter" while its SKU is the brake pads'. Issuing either half
     * would guess which one the technician meant, so the issue is refused
     * until the request is corrected or declined and raised again. */
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1)
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)
    await asPlatform((tx) =>
      /* A row from before 0218 has no recorded part: only words and a SKU. */
      tx.execute(sql`update job_part_requests set description = 'Air filter', part_id = null where id = ${created.id}`),
    )

    const before = await onHand()
    const res = await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json()).toMatchObject({
      error: {
        code: 'rule_violated',
        field: 'partId',
        message:
          'This request describes a different part from the SKU it carries, so it cannot be issued. Decline it and raise it again for the right part.',
      },
    })
    expect(await onHand()).toBe(before)
    expect(await movementsFor(created.code)).toHaveLength(0)
    const [stored] = await asPlatform((tx) => tx.select().from(jobPartRequests).where(eq(jobPartRequests.id, created.id)))
    expect(stored!.status).toBe('approved')

    /* It is not stuck: the approver closes it, with a reason. */
    const declined = await call('POST', `/part-requests/${created.id}/decline`, await asManager(), { note: 'Raise it again for the right part' })
    expect(declined.statusCode, declined.body).toBe(200)
    expect(declined.json()).toMatchObject({ status: 'declined', decisionNote: 'Raise it again for the right part' })
    expect((await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})).statusCode).toBe(422)
    expect(await onHand()).toBe(before)
  })

  it('still issues an approved request after its part is given a new name and a new SKU', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1)
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)

    const before = await onHand()
    await asPlatform((tx) =>
      tx.update(parts).set({ name: 'Front pad set, ceramic', sku: 'GL05-PAD-RENAMED' }).where(eq(parts.id, part.id)),
    )
    try {
      const issued = await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})
      expect(issued.statusCode, issued.body).toBe(200)
      expect(issued.json().request).toMatchObject({ status: 'issued', partId: part.id, issuedPartSku: 'GL05-PAD-RENAMED' })
      expect(await onHand()).toBe(before - 1)
    } finally {
      await asPlatform((tx) => tx.update(parts).set({ name: 'Brake pads — front', sku: part.sku }).where(eq(parts.id, part.id)))
    }
  })

  it('refuses another part on a request that recorded its own, at the row too', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1)
    await expect(
      asPlatform((tx) => tx.execute(sql`update job_part_requests set issued_part_id = ${otherPart.id} where id = ${created.id}`)),
    ).rejects.toMatchObject({ cause: { constraint_name: 'job_part_requests_issued_part_chk' } })
  })

  it('does not decline a request whose part was already handed over', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1)
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)
    expect((await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})).statusCode).toBe(200)
    const declined = await call('POST', `/part-requests/${created.id}/decline`, await asManager(), { note: 'Too late' })
    expect(declined.statusCode, declined.body).toBe(422)
  })

  it('refuses an issue that chose another part by its SKU text, and books nothing', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1)
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)

    const before = await onHand()
    /* The storekeeper types the oil filter's SKU where the request names the
     * brake pads, and the server resolves it to the other part. */
    const res = await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), { partId: otherPart.sku })
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json()).toMatchObject({ error: { code: 'rule_violated', field: 'partId' } })
    expect(await onHand()).toBe(before)
    expect(await movementsFor(created.code)).toHaveLength(0)
  })

  it('refuses an issue when the part the request names has left the catalogue, and books nothing', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1, { partSku: retiredPart.sku, description: 'Drive belt' })
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)
    /* The part is removed from the catalogue after the request was approved. */
    await asPlatform((tx) => tx.update(parts).set({ deletedAt: new Date() }).where(eq(parts.id, retiredPart.id)))

    const [otherBefore] = await asPlatform((tx) =>
      tx.select({ onHand: parts.onHand }).from(parts).where(eq(parts.id, otherPart.id)),
    )
    /* With nothing left to match against, the oil filter must not be booked in its place. */
    const res = await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), { partId: otherPart.id })
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json()).toMatchObject({
      error: {
        code: 'rule_violated',
        field: 'partId',
        message: "The part this request names is no longer in this organization's catalogue.",
      },
    })
    const [otherAfter] = await asPlatform((tx) =>
      tx.select({ onHand: parts.onHand }).from(parts).where(eq(parts.id, otherPart.id)),
    )
    expect(otherAfter!.onHand).toBe(otherBefore!.onHand)
    const [stored] = await asPlatform((tx) => tx.select().from(jobPartRequests).where(eq(jobPartRequests.id, created.id)))
    expect(stored!.status).toBe('approved')
  })

  it('obeys the stock rule: more than is on hand is refused and the request stays approved', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(500)
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)
    const before = await onHand()
    const res = await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})
    expect(res.statusCode).toBe(422)
    expect(await onHand()).toBe(before)
    const [stored] = await asPlatform((tx) => tx.select().from(jobPartRequests).where(eq(jobPartRequests.id, created.id)))
    expect(stored!.status).toBe('approved')
  })

  it('needs inventory:e — a manager-approved request is not issued by a technician', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1)
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)
    expect((await call('POST', `/part-requests/${created.id}/issue`, await asSaeed(), {})).statusCode).toBe(403)
  })

  it('asks for the part when the request names no SKU, and issues the one chosen', async () => {
    await setApprovers(['manager'])
    const created = await raiseOnSaeedsJob(1, { partSku: undefined, description: 'Whatever pads fit' })
    expect((await call('POST', `/part-requests/${created.id}/approve`, await asManager(), {})).statusCode).toBe(200)
    expect((await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), {})).statusCode).toBe(400)
    const issued = await call('POST', `/part-requests/${created.id}/issue`, await asStorekeeper(), { partId: part.id })
    expect(issued.statusCode, issued.body).toBe(200)
  })
})

describe('what each person sees', () => {
  it('shows the technician their requested, approved and issued parts — with no prices', async () => {
    const res = await call('GET', '/portal/technician/parts', await asSaeed())
    expect(res.statusCode).toBe(200)
    const statuses = new Set((res.json().partRequests as Array<{ status: string }>).map((r) => r.status))
    expect(statuses).toEqual(new Set(['requested', 'approved', 'declined', 'issued']))
    expect(res.body).not.toMatch(/price|cost|halalas|margin/i)
  })

  it('shows a second technician none of the first’s requests, by RLS alone', async () => {
    const res = await call('GET', '/portal/technician/parts', await asSecond())
    expect(res.statusCode).toBe(200)
    expect(res.json().partRequests).toEqual([])
    const principal: Principal = { userId: second.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'technician', scope: 'own' }
    const [row] = (await withTenant(harness.handle.db, principal, (tx) =>
      tx.execute(sql`select count(*)::int as n from job_part_requests`),
    )) as unknown as { n: number }[]
    expect(row!.n).toBe(0)
  })

  it('gives the queue to staff, with the approval configuration, and 404s another tenant', async () => {
    const queue = await call('GET', '/part-requests?status=requested', await asManager())
    expect(queue.statusCode).toBe(200)
    const body = queue.json()
    expect(body.approval).toMatchObject({ decision: 'D-096', configured: true, roles: ['manager'], canDecide: true })
    expect(body.rows.every((r: { status: string }) => r.status === 'requested')).toBe(true)
    expect(body.rows.length).toBeGreaterThan(0)

    const target = body.rows[0] as { id: string }
    const foreign = await call('POST', `/part-requests/${target.id}/approve`, await asNeighbour(), {})
    expect(foreign.statusCode).toBe(404)
    const foreignQueue = await call('GET', '/part-requests', await asNeighbour())
    expect(foreignQueue.json().rows).toEqual([])
  })

  it('refuses an unknown status filter', async () => {
    expect((await call('GET', '/part-requests?status=lost', await asManager())).statusCode).toBe(400)
  })
})
