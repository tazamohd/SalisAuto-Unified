/** What an edit to an estimate may and may not do (BOARD-010).
 *
 *  - A signature is for the lines and total the customer was shown, so a signed
 *    estimate takes no edit and no released finding, and is not sent again.
 *    A rejected one is final.
 *  - `validUntil` is honoured on an edit, and a lapsed quote is not sent.
 *  - Saving the lines keeps the id of a line that is still the same line, so
 *    the inspection finding behind it still gets the customer's answer.
 *  - A line may be raised for a finding, once, and taking the line off opens
 *    the finding again.
 */
import { eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { estimateLines, estimates, inspectionFindings, jobCards } from '../src/db/schema'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { insertUser, SEED, startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

const ADVISOR = '01JB0ARD010ADV1S0R0000001X'
const MANAGER = '01JB0ARD010MANAGER0000001X'
const ESTIMATE = '/api/v1/estimates/:id'
const NOTE = 'Customer approved in person at the service desk.'

const inSeedOrg = <T>(fn: (tx: Tx) => Promise<T>): Promise<T> =>
  withTenant(harness.handle.db, systemPrincipal(SEED.orgId, 'test'), fn)
const advisor = () => api('advisor', { sub: ADVISOR })
const manager = () => api('manager', { sub: MANAGER })

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
  await inSeedOrg(async (tx) => {
    await insertUser(tx, { id: ADVISOR, role: 'advisor', name: 'Board Advisor' })
    await insertUser(tx, { id: MANAGER, role: 'manager', name: 'Board Manager' })
  })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

interface Line {
  id: string
  description: string
  descriptionAr: string | null
  kind: 'part' | 'labour'
  qty: number
  unitPriceHalalas: number
  partSku: string | null
}

const PADS = { description: 'Front pads', kind: 'part' as const, qty: 1, unitPriceHalalas: 20_000 }
const FITTING = { description: 'Fitting', kind: 'labour' as const, qty: 1, unitPriceHalalas: 10_000 }

async function newJob(): Promise<string> {
  const id = ulid()
  await inSeedOrg((tx) =>
    tx.insert(jobCards).values({
      id,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code: `B10-${id.slice(-8)}`,
      customerName: 'Board Customer',
      vehicleLabel: 'Toyota Camry',
      service: 'general',
      status: 'in_progress',
      stage: 'estimate',
    }),
  )
  return id
}

async function newEstimate(jobCardId?: string, more: object = {}): Promise<string> {
  const created = await advisor().post('/api/v1/estimates', undefined, {
    ...(jobCardId ? { jobCardId } : {}),
    customerName: 'Board Customer',
    vehicleLabel: 'Toyota Camry',
    lines: [PADS, FITTING],
    ...more,
  })
  return (expectStatus(created, 201) as { _id: string })._id
}

async function newFinding(jobCardId: string, patch: Partial<typeof inspectionFindings.$inferInsert> = {}) {
  const id = ulid()
  await inSeedOrg((tx) =>
    tx.insert(inspectionFindings).values({
      id,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      jobCardId,
      category: 'Brakes',
      item: 'Brake pads worn',
      severity: 'attention',
      ...patch,
    }),
  )
  return id
}

const supervisorApproved = () => ({
  reviewStatus: 'supervisor_approved',
  checkRequestedBy: ADVISOR,
  checkRequestedAt: new Date(),
  supervisorDecidedBy: MANAGER,
  supervisorDecidedAt: new Date(),
})

const edit = (id: string, body: object) => advisor().patch(ESTIMATE, { id }, body)
const read = async (id: string) => expectStatus(await advisor().get(ESTIMATE, { id }), 200)
const linesOf = async (id: string) =>
  expectStatus(await advisor().get('/api/v1/estimates/:id/lines', { id }), 200).rows as Line[]
const findingRow = async (id: string) =>
  (await inSeedOrg((tx) => tx.select().from(inspectionFindings).where(eq(inspectionFindings.id, id))))[0]!

/** A stored line as the editor sends it back. */
const sent = ({ id, description, descriptionAr, kind, qty, unitPriceHalalas, partSku }: Line) => ({
  id,
  description,
  ...(descriptionAr ? { descriptionAr } : {}),
  kind,
  qty,
  unitPriceHalalas,
  ...(partSku ? { partSku } : {}),
})

const release = (findingId: string, estimateId: string) =>
  advisor().post('/api/v1/inspection-findings/:id/advisor-release', { id: findingId }, {
    estimateId,
    customerNote: 'Your front brake pads are worn.',
    lineDescription: 'Replace brake pads',
    priceHalalas: 45_000,
  })

async function signedEstimate(jobCardId?: string): Promise<string> {
  const id = await newEstimate(jobCardId)
  expectStatus(await edit(id, { status: 'sent' }), 200)
  expectStatus(
    await advisor().post('/api/v1/estimates/:id/sign-on-behalf', { id }, { note: NOTE, method: 'in_person' }),
    200,
  )
  return id
}

describe('an estimate that is settled takes no edit', () => {
  it('keeps the lines, total and signature the customer signed', async () => {
    const id = await signedEstimate()
    const before = await read(id)
    for (const body of [
      { lines: [{ ...PADS, unitPriceHalalas: 90_000 }] },
      { discountHalalas: 5_000 },
      { validUntil: '2099-01-01T00:00:00.000Z' },
      { status: 'draft' },
    ]) {
      expectStatus(await edit(id, body), 409)
    }
    expect(await read(id)).toMatchObject({
      status: 'sent',
      totalHalalas: before.totalHalalas,
      customerSignedAt: before.customerSignedAt,
    })
    expect(await linesOf(id)).toHaveLength(2)
  })

  it('does not take a released finding, or go out for signature again', async () => {
    const job = await newJob()
    const id = await signedEstimate(job)
    const finding = await newFinding(job, supervisorApproved())
    expectStatus(await release(finding, id), 409)
    expect((await findingRow(finding)).reviewStatus).toBe('supervisor_approved')
    expectStatus(await advisor().post('/api/v1/estimates/:id/issue-approval-link', { id }), 409)
  })

  it('keeps the discount the customer signed for', async () => {
    const code = `SIGNED${ulid().slice(-6)}`
    expectStatus(
      await api('owner').post('/api/v1/discount-codes', undefined, { code, label: 'Signed', kind: 'percent', value: 1000 }),
      201,
    )
    const id = await newEstimate()
    expectStatus(await advisor().post('/api/v1/estimates/:id/apply-discount-code', { id }, { code }), 200)
    expectStatus(await edit(id, { status: 'sent' }), 200)
    expectStatus(
      await advisor().post('/api/v1/estimates/:id/sign-on-behalf', { id }, { note: NOTE, method: 'in_person' }),
      200,
    )
    const { totalHalalas } = await read(id)
    expectStatus(await advisor().delete('/api/v1/estimates/:id/apply-discount-code', { id }), 409)
    expect((await read(id)).totalHalalas).toBe(totalHalalas)

    const plain = await signedEstimate()
    expectStatus(await advisor().post('/api/v1/estimates/:id/apply-discount-code', { id: plain }, { code }), 409)
  })

  it('takes no declined line, so the total signed for stands', async () => {
    const id = await signedEstimate()
    const { totalHalalas } = await read(id)
    const [line] = (await linesOf(id)) as [Line]
    const refused = await manager().post(
      '/api/v1/estimates/:id/lines/:lineId/decline',
      { id, lineId: line.id },
      { reasonCategory: 'cost' },
    )
    expectStatus(refused, 409)
    expect(await linesOf(id)).toHaveLength(2)
    expect((await read(id)).totalHalalas).toBe(totalHalalas)
  })

  it('refuses an edit to a rejected estimate', async () => {
    const id = await newEstimate()
    expectStatus(await manager().post('/api/v1/estimates/:id/reject', { id }, { reason: 'Too expensive.' }), 200)
    expectStatus(await edit(id, { lines: [PADS] }), 409)
    expect(await linesOf(id)).toHaveLength(2)
  })
})

describe('the validity date', () => {
  it('is saved by an edit and can be taken off again', async () => {
    const id = await newEstimate()
    const dated = await edit(id, { validUntil: '2099-10-31T20:59:59.000Z' })
    expect(expectStatus(dated, 200).validUntil).toBe('2099-10-31T20:59:59.000Z')
    expect(expectStatus(await edit(id, { notes: 'unrelated' }), 200).validUntil).toBe('2099-10-31T20:59:59.000Z')
    expect(expectStatus(await edit(id, { validUntil: null }), 200).validUntil).toBeNull()
  })

  it('stops a lapsed quote being sent until it has a new date', async () => {
    const id = await newEstimate(undefined, { validUntil: '2020-01-31T20:59:59.000Z' })
    expectStatus(await advisor().post('/api/v1/estimates/:id/issue-approval-link', { id }), 422)
    expect((await read(id)).status).toBe('draft')
    expectStatus(await edit(id, { validUntil: '2099-10-31T20:59:59.000Z' }), 200)
    expectStatus(await advisor().post('/api/v1/estimates/:id/issue-approval-link', { id }), 201)
  })

  it('brings an expired estimate back to draft with a new date', async () => {
    const id = await newEstimate()
    await inSeedOrg((tx) => tx.update(estimates).set({ status: 'expired' }).where(eq(estimates.id, id)))
    const again = await edit(id, { status: 'draft', validUntil: '2099-10-31T20:59:59.000Z' })
    expect(expectStatus(again, 200)).toMatchObject({ status: 'draft', validUntil: '2099-10-31T20:59:59.000Z' })
  })
})

describe('replacing the lines', () => {
  it('keeps the id of each line named, drops the rest and adds the new ones', async () => {
    const id = await newEstimate()
    const [pads, fitting] = (await linesOf(id)) as [Line, Line]
    const saved = await edit(id, {
      lines: [{ ...sent(fitting), description: 'Fitting and test drive', qty: 2 }, { ...PADS, description: 'Rear pads' }],
    })
    expect(expectStatus(saved, 200)).toMatchObject({ subtotalHalalas: 40_000, totalHalalas: 46_000 })
    const after = await linesOf(id)
    expect(after.map((line) => line.description)).toEqual(['Fitting and test drive', 'Rear pads'])
    expect(after[0]!.id).toBe(fitting.id)
    expect([pads.id, fitting.id]).not.toContain(after[1]!.id)
  })

  it('matches lines sent without ids by kind and wording', async () => {
    const id = await newEstimate()
    const before = await linesOf(id)
    expectStatus(await edit(id, { lines: [{ ...PADS, qty: 3 }, FITTING] }), 200)
    expect((await linesOf(id)).map((line) => line.id)).toEqual(before.map((line) => line.id))
  })

  it('refuses a line of another estimate (409) and the same line twice (400)', async () => {
    const id = await newEstimate()
    const [mine] = (await linesOf(id)) as [Line]
    const [other] = (await linesOf(await newEstimate())) as [Line]
    expectStatus(await edit(id, { lines: [sent(other)] }), 409)
    expectStatus(await edit(id, { lines: [sent(mine), sent(mine)] }), 400)
    expect(await linesOf(id)).toHaveLength(2)
  })
})

describe('the inspection finding behind a line', () => {
  it('still gets the customer’s answer after the lines were saved again', async () => {
    const job = await newJob()
    const id = await newEstimate(job)
    const finding = await newFinding(job, supervisorApproved())
    const { estimateLineId } = expectStatus(await release(finding, id), 200) as { estimateLineId: string }

    const stored = await linesOf(id)
    expectStatus(await edit(id, { lines: stored.map((line) => ({ ...sent(line), unitPriceHalalas: 30_000 })) }), 200)
    expect(await findingRow(finding)).toMatchObject({ estimateLineId, customerPriceHalalas: 30_000 })

    const declined = await manager().post(
      '/api/v1/estimates/:id/lines/:lineId/decline',
      { id, lineId: estimateLineId },
      { reasonCategory: 'cost' },
    )
    expectStatus(declined, 201)
    expect((await findingRow(finding)).reviewStatus).toBe('customer_declined')

    /* The line comes off, and the finding keeps the record of what was declined. */
    expect(await linesOf(id)).toHaveLength(2)
    expectStatus(await edit(id, { lines: [PADS] }), 200)
    expect(await linesOf(id)).toHaveLength(1)
    expect((await findingRow(finding)).estimateLineId).toBe(estimateLineId)
    const [line] = await inSeedOrg((tx) => tx.select().from(estimateLines).where(eq(estimateLines.id, estimateLineId)))
    expect(line!.deletedAt).not.toBeNull()
  })

  it('goes back to the advisor when its line is taken off', async () => {
    const job = await newJob()
    const id = await newEstimate(job)
    const finding = await newFinding(job, supervisorApproved())
    expectStatus(await release(finding, id), 200)

    expectStatus(await edit(id, { lines: [PADS, FITTING] }), 200)
    expect(await findingRow(finding)).toMatchObject({
      reviewStatus: 'supervisor_approved',
      estimateLineId: null,
      advisorReleasedBy: null,
      customerPriceHalalas: null,
    })
    /* And it can be released again, once. */
    expectStatus(await release(finding, id), 200)
    expect(await linesOf(id)).toHaveLength(3)
  })

  it('is open again when its line is declined before it was released', async () => {
    const job = await newJob()
    const id = await newEstimate(job)
    const finding = await newFinding(job)
    expectStatus(await edit(id, { lines: [PADS, { ...FITTING, findingId: finding }] }), 200)
    const { estimateLineId } = await findingRow(finding)
    expect(estimateLineId).not.toBeNull()
    const declined = await manager().post(
      '/api/v1/estimates/:id/lines/:lineId/decline',
      { id, lineId: estimateLineId! },
      { reasonCategory: 'cost' },
    )
    expectStatus(declined, 201)
    expect((await findingRow(finding)).estimateLineId).toBeNull()
  })

  it('is linked to the line raised for it, once, and let go with it', async () => {
    const job = await newJob()
    const id = await newEstimate(job)
    const finding = await newFinding(job)
    const raised = { ...PADS, description: 'Brake pads worn', findingId: finding }
    expectStatus(await edit(id, { lines: [PADS, raised] }), 200)
    const line = (await linesOf(id)).find((row) => row.description === 'Brake pads worn')!
    expect((await findingRow(finding)).estimateLineId).toBe(line.id)

    /* Saving the same screen again changes nothing. */
    const [pads] = (await linesOf(id)) as [Line]
    expectStatus(await edit(id, { lines: [sent(pads), { ...raised, id: line.id }] }), 200)
    expect((await findingRow(finding)).estimateLineId).toBe(line.id)

    /* A second line for the same finding would charge for it twice. */
    expectStatus(await edit(id, { lines: [sent(pads), sent(line), { ...raised, description: 'Again' }] }), 409)

    expectStatus(await edit(id, { lines: [sent(pads)] }), 200)
    expect((await findingRow(finding)).estimateLineId).toBeNull()
  })

  it('must be on the estimate’s own job card, and be something to offer', async () => {
    const job = await newJob()
    const id = await newEstimate(job)
    const elsewhere = await newFinding(await newJob())
    const notApplicable = await newFinding(job, { severity: 'na' })
    expectStatus(await edit(id, { lines: [{ ...PADS, findingId: elsewhere }] }), 404)
    expectStatus(await edit(id, { lines: [{ ...PADS, findingId: notApplicable }] }), 422)
    expect(await linesOf(id)).toHaveLength(2)
    expect((await findingRow(elsewhere)).estimateLineId).toBeNull()
    expect((await findingRow(notApplicable)).estimateLineId).toBeNull()
  })

  it('cannot be released onto an estimate when a line already stands for it', async () => {
    const job = await newJob()
    const id = await newEstimate(job)
    const finding = await newFinding(job, supervisorApproved())
    expectStatus(await edit(id, { lines: [{ ...PADS, findingId: finding }] }), 200)
    expectStatus(await release(finding, id), 409)
    expect(await linesOf(id)).toHaveLength(1)
  })

  it('is refused when the supervisor declined it', async () => {
    const job = await newJob()
    const id = await newEstimate(job)
    const finding = await newFinding(job, {
      ...supervisorApproved(),
      reviewStatus: 'supervisor_declined',
      supervisorNote: 'Within limits.',
    })
    expectStatus(await edit(id, { lines: [{ ...PADS, findingId: finding }] }), 422)
  })

  it('cannot be decided by a supervisor again once it is with the customer', async () => {
    const job = await newJob()
    const id = await newEstimate(job)
    const finding = await newFinding(job, supervisorApproved())
    expectStatus(await release(finding, id), 200)
    const again = await manager().post(
      '/api/v1/inspection-findings/:id/supervisor-decision',
      { id: finding },
      { decision: 'approve' },
    )
    expectStatus(again, 422)
    expect((await findingRow(finding)).reviewStatus).toBe('advisor_released')
  })

  it('is open again for the next estimate when this one is rejected', async () => {
    const job = await newJob()
    const first = await newEstimate(job)
    const finding = await newFinding(job)
    expectStatus(await edit(first, { lines: [{ ...PADS, findingId: finding }] }), 200)
    expectStatus(await manager().post('/api/v1/estimates/:id/reject', { id: first }, { reason: 'Too expensive.' }), 200)
    expect((await findingRow(finding)).estimateLineId).toBeNull()

    const second = await newEstimate(job)
    expectStatus(await edit(second, { lines: [{ ...PADS, findingId: finding }] }), 200)
    expect((await findingRow(finding)).estimateLineId).toBe((await linesOf(second))[0]!.id)
  })

  it('may be raised again when the line it names is gone', async () => {
    const job = await newJob()
    const id = await newEstimate(job)
    const finding = await newFinding(job, { ...supervisorApproved(), estimateLineId: ulid() })
    expectStatus(await release(finding, id), 200)
  })

  it('does not deadlock when one advisor saves the draft while another releases it', async () => {
    for (let round = 0; round < 8; round++) {
      const job = await newJob()
      const id = await newEstimate(job)
      const finding = await newFinding(job, supervisorApproved())
      const answers = await Promise.all([
        edit(id, { lines: [PADS, { ...PADS, description: 'Raised', findingId: finding }] }),
        release(finding, id),
      ])
      for (const answer of answers) expect([200, 409]).toContain(answer.status)
      expect(answers.some((answer) => answer.status === 200)).toBe(true)
      expect((await linesOf(id)).filter((line) => ['Raised', 'Replace brake pads'].includes(line.description))).toHaveLength(1)
    }
  })
})
