/** The customer's work cards (Phase 7, customer side): `GET /customer-app/work`,
 *  `POST /customer-app/work/:id/approval-link`. Paying an invoice is
 *  `customer-card-payments.test.ts`.
 *
 *  Two customers of one workshop are played off against each other, because a
 *  different tenant is already covered by `isolation.test.ts`. Each isolation
 *  claim is made at the HTTP boundary; the rows are inserted on the auth plane
 *  so the test, not a route, decides what exists.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { CustomerGatePassResponse, CustomerWorkResponse, CustomerWorkTracking } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import {
  approvalLinks,
  auditLog,
  branches,
  customers,
  estimateLines,
  estimates,
  gatePasses,
  inspectionFindings,
  inspectionMedia,
  invoices,
  jobCards,
  serviceBays,
  technicians,
  users,
} from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let admin: DbHandle

const ahmed = { customerId: '', userId: '', estimateJob: '', estimateId: '', owingJob: '', owingInvoice: '', pickupJob: '', paidInvoice: '' }
const fatima = { customerId: '', userId: '', job: '', invoice: '', passCode: '' }

const plane = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> => withAuthPlane(admin.db, fn)

async function customerIdNamed(name: string): Promise<string> {
  const [row] = await plane((tx) => tx.select({ id: customers.id }).from(customers).where(eq(customers.name, name)).limit(1))
  if (!row) throw new Error(`no seeded customer ${name}`)
  return row.id
}

async function job(customerId: string, name: string, code: string, stage: string): Promise<string> {
  const id = ulid()
  await plane((tx) =>
    tx.insert(jobCards).values({
      id,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code,
      customerId,
      customerName: name,
      vehicleLabel: 'Toyota Camry 2022',
      service: 'maintenance',
      status: 'in_progress',
      stage,
    }),
  )
  return id
}

async function invoice(customerId: string, jobCardId: string, code: string, totalHalalas: number, paidHalalas: number): Promise<string> {
  const id = ulid()
  await plane((tx) =>
    tx.insert(invoices).values({
      id,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code,
      customerId,
      customerName: 'Test Customer',
      dueDate: '2031-12-31',
      jobCardId,
      /* An issued invoice: D-221's settlement count only sees issued ones. */
      issuedAt: new Date(),
      status: paidHalalas >= totalHalalas ? 'paid' : paidHalalas > 0 ? 'partial' : 'unpaid',
      subtotalHalalas: totalHalalas,
      totalHalalas,
      paidHalalas,
    }),
  )
  return id
}

async function pass(jobCardId: string, code: string, expiresAt: Date): Promise<void> {
  await plane((tx) =>
    tx.insert(gatePasses).values({
      id: ulid(),
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      jobCardId,
      code,
      status: 'issued',
      expiresAt,
    }),
  )
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  ahmed.customerId = await customerIdNamed('Ahmed Al-Rashid')
  fatima.customerId = await customerIdNamed('Fatima Al-Zahrani')
  const [login] = await plane((tx) => tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1))
  ahmed.userId = login!.id
  fatima.userId = ulid()
  await plane((tx) =>
    tx.insert(users).values({
      id: fatima.userId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      email: 'fatima.work@example.sa',
      name: 'Fatima Al-Zahrani',
      role: 'customer',
      customerId: fatima.customerId,
    }),
  )

  /* Ahmed: one job awaiting his approval, one delivered but unpaid, one
   * delivered, paid, with a spendable pass. */
  ahmed.estimateJob = await job(ahmed.customerId, 'Ahmed Al-Rashid', 'P7-A-EST', 'estimate')
  ahmed.estimateId = ulid()
  await plane((tx) =>
    tx.insert(estimates).values({
      id: ahmed.estimateId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code: 'P7-EST-1',
      jobCardId: ahmed.estimateJob,
      customerId: ahmed.customerId,
      customerName: 'Ahmed Al-Rashid',
      vehicleLabel: 'Toyota Camry 2022',
      subtotalHalalas: 100_000,
      taxHalalas: 15_000,
      totalHalalas: 115_000,
      status: 'sent',
      submittedBy: SEED.systemUserId,
    }),
  )
  const advisor = await harness.token('advisor')
  const issued = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/estimates/${ahmed.estimateId}/issue-approval-link`,
    headers: { authorization: `Bearer ${advisor}` },
  })
  if (issued.statusCode !== 201) throw new Error(`could not issue the link: ${issued.body}`)

  ahmed.owingJob = await job(ahmed.customerId, 'Ahmed Al-Rashid', 'P7-A-OWE', 'delivery')
  ahmed.owingInvoice = await invoice(ahmed.customerId, ahmed.owingJob, 'P7-INV-A1', 20_000, 5_000)
  ahmed.pickupJob = await job(ahmed.customerId, 'Ahmed Al-Rashid', 'P7-A-PICK', 'invoiced')
  ahmed.paidInvoice = await invoice(ahmed.customerId, ahmed.pickupJob, 'P7-INV-A2', 30_000, 30_000)
  await pass(ahmed.pickupJob, 'AHMEDPASS1', new Date(Date.now() + 3_600_000))

  fatima.passCode = 'FATIMAPASS'
  fatima.job = await job(fatima.customerId, 'Fatima Al-Zahrani', 'P7-F-PICK', 'invoiced')
  fatima.invoice = await invoice(fatima.customerId, fatima.job, 'P7-INV-F1', 40_000, 40_000)
  await pass(fatima.job, fatima.passCode, new Date(Date.now() + 3_600_000))
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST', url: string, bearer: string) {
  return harness.app.inject({ method, url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })
}
const asAhmed = () => harness.token('customer', { customerId: ahmed.customerId, sub: ahmed.userId, name: 'Ahmed Al-Rashid' })
const asFatima = () => harness.token('customer', { customerId: fatima.customerId, sub: fatima.userId, name: 'Fatima Al-Zahrani' })

describe('GET /customer-app/work', () => {
  it('shows the approval card, the owing job and the pickup code to the customer who owns them', async () => {
    const res = await call('GET', '/customer-app/work', await asAhmed())
    expect(res.statusCode, res.body).toBe(200)
    const { cards } = res.json() as CustomerWorkResponse
    const byCode = new Map(cards.map((c) => [c.code, c]))

    const estimateCard = byCode.get('P7-A-EST')!
    expect(estimateCard.approval?.estimateCode).toBe('P7-EST-1')
    expect(estimateCard.pickup.state).toBe('not_applicable')

    const owing = byCode.get('P7-A-OWE')!
    expect(owing.approval).toBeNull()
    expect(owing.pickup).toMatchObject({ state: 'not_issued', reason: 'awaiting_payment', code: null })
    expect(owing.invoices).toEqual([
      expect.objectContaining({ id: ahmed.owingInvoice, totalHalalas: 20_000, paidHalalas: 5_000, balanceHalalas: 15_000 }),
    ])

    const pickup = byCode.get('P7-A-PICK')!
    expect(pickup.pickup).toMatchObject({ state: 'issued', code: 'AHMEDPASS1' })
    expect(pickup.invoices[0]).toMatchObject({ balanceHalalas: 0 })
  })

  it('never shows another customer of the same workshop their cards, pass codes or invoices', async () => {
    const res = await call('GET', '/customer-app/work', await asAhmed())
    expect(res.body).not.toContain('FATIMAPASS')
    expect(res.body).not.toContain('P7-F-PICK')
    expect(res.body).not.toContain('P7-INV-F1')

    const hers = await call('GET', '/customer-app/work', await asFatima())
    const { cards } = hers.json() as CustomerWorkResponse
    expect(cards.map((c) => c.code)).toContain('P7-F-PICK')
    expect(cards.some((c) => c.code.startsWith('P7-A-'))).toBe(false)
    expect(cards.find((c) => c.code === 'P7-F-PICK')!.pickup.code).toBe('FATIMAPASS')
    expect(hers.body).not.toContain('AHMEDPASS1')
  })

  it('says an expired pass is expired and serves no code', async () => {
    const expiredJob = await job(fatima.customerId, 'Fatima Al-Zahrani', 'P7-F-OLD', 'delivery')
    await pass(expiredJob, 'OLDPASS001', new Date(Date.now() - 60_000))
    const res = await call('GET', '/customer-app/work', await asFatima())
    const card = (res.json() as CustomerWorkResponse).cards.find((c) => c.code === 'P7-F-OLD')!
    expect(card.pickup).toMatchObject({ state: 'expired', code: null })
    expect(res.body).not.toContain('OLDPASS001')
  })

  it('agrees with the portal gate-pass endpoint on the pass and its state for the same card', async () => {
    const token = await asAhmed()
    const { cards } = (await call('GET', '/customer-app/work', token)).json() as CustomerWorkResponse
    const fatimaToken = await asFatima()
    const hers = (await call('GET', '/customer-app/work', fatimaToken)).json() as CustomerWorkResponse
    const expect_ = [
      { token, card: cards.find((c) => c.code === 'P7-A-PICK')! },
      { token, card: cards.find((c) => c.code === 'P7-A-OWE')! },
      { token: fatimaToken, card: hers.cards.find((c) => c.code === 'P7-F-OLD')! },
    ]
    for (const { token: bearer, card } of expect_) {
      const res = await call('GET', `/portal/customer/job-cards/${card.jobCardId}/gate-pass`, bearer)
      expect(res.statusCode, res.body).toBe(200)
      const { pass } = res.json() as CustomerGatePassResponse
      if (!pass) {
        expect(card.pickup.state).toBe('not_issued')
        continue
      }
      const state = pass.status === 'used' ? 'used' : pass.expired ? 'expired' : 'issued'
      expect(card.pickup.state).toBe(state)
      expect(card.pickup.code).toBe(state === 'issued' ? pass.code : null)
      expect(card.pickup.expiresAt === null ? null : new Date(card.pickup.expiresAt).getTime()).toBe(
        state === 'used' ? null : new Date(pass.expiresAt).getTime(),
      )
    }
    expect(expect_.map((e) => e.card.pickup.state)).toEqual(['issued', 'not_issued', 'expired'])
  })

  it('refuses staff with 403 instead of serving every customer', async () => {
    const res = await call('GET', '/customer-app/work', await harness.token('advisor'))
    expect(res.statusCode).toBe(403)
  })
})

describe('POST /customer-app/work/:id/approval-link', () => {
  it('mints a link the public approval page accepts, for the customer\'s own estimate', async () => {
    const res = await call('POST', `/customer-app/work/${ahmed.estimateJob}/approval-link`, await asAhmed())
    expect(res.statusCode, res.body).toBe(201)
    const body = res.json() as { path: string; expiresAt: string }
    expect(body.path.startsWith('/estimate-approval?token=')).toBe(true)
    const token = new URL(body.path, 'http://x').searchParams.get('token')!
    const page = await harness.app.inject({ method: 'GET', url: `/api/v1/public/estimates/${encodeURIComponent(token)}` })
    expect(page.statusCode, page.body).toBe(200)
  })

  it('answers 404 for another customer\'s job and 409 when nothing awaits approval', async () => {
    expect((await call('POST', `/customer-app/work/${ahmed.estimateJob}/approval-link`, await asFatima())).statusCode).toBe(404)
    expect((await call('POST', `/customer-app/work/${ahmed.owingJob}/approval-link`, await asAhmed())).statusCode).toBe(409)
  })
})

describe('GET /customer-app/work/:id', () => {
  const at = (minute: number) => new Date(Date.UTC(2026, 9, 24, 6, minute))
  const STAFF_WORDS = ['SECRET-NOTE', 'SECRET-SPECIALTY', 'SECRET-REASON', 'SECRET-UNRELEASED', 'SECRET-SUPERVISOR', 'SECRET-DRAFT']
  let tracked = ''
  let releasedPhoto = ''
  let hiddenPhoto = ''
  let addedEstimate = ''
  let advisorId = ''

  async function estimate(code: string, status: string, totalHalalas: number, lines: [string, string, 'labour' | 'part'][]) {
    const id = ulid()
    await plane(async (tx) => {
      await tx.insert(estimates).values({
        id,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        code,
        jobCardId: tracked,
        customerId: ahmed.customerId,
        customerName: 'Ahmed Al-Rashid',
        vehicleLabel: 'Toyota Camry 2022',
        subtotalHalalas: totalHalalas,
        taxHalalas: 0,
        totalHalalas,
        status,
        submittedBy: SEED.systemUserId,
      })
      await tx.insert(estimateLines).values(
        lines.map(([description, descriptionAr, kind], sort) => ({
          id: ulid(),
          orgId: SEED.orgId,
          branchId: SEED.mainBranchId,
          estimateId: id,
          description,
          descriptionAr,
          kind,
          qty: 1,
          unitPriceHalalas: 1_000,
          sort,
        })),
      )
    })
    return id
  }

  async function finding(item: string, severity: string, releasedOnto: string | null): Promise<string> {
    const id = ulid()
    const photoId = ulid()
    await plane(async (tx) => {
      await tx.insert(inspectionFindings).values({
        id,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        jobCardId: tracked,
        category: 'Brakes',
        item,
        itemAr: 'الفرامل',
        severity,
        internalNote: 'SECRET-NOTE',
        customerNote: 'Worn.',
        ...(releasedOnto
          ? {
              estimateLineId: releasedOnto,
              reviewStatus: 'advisor_released',
              checkRequestedBy: advisorId,
              checkRequestedAt: at(20),
              supervisorDecidedBy: advisorId,
              supervisorDecidedAt: at(21),
              supervisorNote: 'SECRET-SUPERVISOR',
              advisorReleasedBy: advisorId,
              advisorReleasedAt: at(22),
              customerPriceHalalas: 10_000,
            }
          : {}),
      })
      await tx.insert(inspectionMedia).values({
        id: photoId,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        jobCardId: tracked,
        findingId: id,
        kind: 'photo',
        stage: 'before',
        storageKey: `test/${photoId}`,
        mimeType: 'image/png',
        sizeBytes: 1,
      })
    })
    return photoId
  }

  const track = async (bearer: string, id = tracked) => call('GET', `/customer-app/work/${id}`, bearer)
  const body = async () => (await track(await asAhmed())).json() as CustomerWorkTracking

  beforeAll(async () => {
    const [advisor] = await plane((tx) => tx.select({ id: users.id }).from(users).where(eq(users.role, 'advisor')).limit(1))
    advisorId = advisor!.id
    await plane((tx) => tx.update(users).set({ name: 'Khalid Al-Omari', branchId: SEED.mainBranchId }).where(eq(users.id, advisorId)))

    const bayId = ulid()
    const technicianId = ulid()
    tracked = await job(ahmed.customerId, 'Ahmed Al-Rashid', 'P7-A-TRACK', 'repair')
    await plane(async (tx) => {
      await tx.update(branches).set({ phone: '+966 11 234 5678' }).where(eq(branches.id, SEED.mainBranchId))
      await tx.insert(serviceBays).values({ id: bayId, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'P7-BAY', name: 'Bay 1', nameAr: 'منصة 1', notes: 'SECRET-NOTE' })
      await tx.insert(technicians).values({ id: technicianId, orgId: SEED.orgId, branchId: SEED.mainBranchId, name: 'Saeed Al-Zahrani', specialty: 'SECRET-SPECIALTY' })
      await tx.update(jobCards).set({ bayId, assignedTechId: technicianId, createdAt: at(0), odometerKm: 48_200, fuelEighths: 4, promisedAt: at(59) }).where(eq(jobCards.id, tracked))
      const move = (from: string, to: string, minute: number, actorId = advisorId) => ({
        id: ulid(),
        orgId: SEED.orgId,
        actorId,
        action: 'transition',
        entity: 'job_card',
        entityId: tracked,
        before: { stage: from },
        after: { stage: to },
        reason: 'SECRET-REASON',
        ts: at(minute),
      })
      /* Checked, sent back once from the quality check: the repair is on its
       * second visit, and the quality check has yet to be passed. */
      await tx.insert(auditLog).values([
        move('checkin', 'inspection', 10),
        move('inspection', 'estimate', 30),
        move('estimate', 'repair', 40),
        move('repair', 'qc', 45),
        move('qc', 'repair', 50),
      ])
    })
    await estimate('P7-EST-OK', 'approved', 154_675, [
      ['Periodic service', 'صيانة دورية', 'labour'],
      ['Oil filter', 'فلتر زيت', 'part'],
    ])
    await estimate('P7-EST-DRAFT', 'draft', 99_900, [['SECRET-DRAFT', 'مسودة', 'labour']])
    addedEstimate = await estimate('P7-EST-ADD', 'sent', 40_000, [['Rear brake pads', 'فحمات خلفية', 'part']])
    const [line] = await plane((tx) => tx.select({ id: estimateLines.id }).from(estimateLines).where(eq(estimateLines.estimateId, addedEstimate)))
    releasedPhoto = await finding('Front brakes', 'unsafe', line!.id)
    hiddenPhoto = await finding('SECRET-UNRELEASED', 'unsafe', null)
    const issued = await call('POST', `/estimates/${addedEstimate}/issue-approval-link`, await harness.token('advisor', { sub: advisorId }))
    if (issued.statusCode !== 201) throw new Error(`could not issue the link: ${issued.body}`)
  })

  it('follows the job stage by stage, with what the workshop recorded and released', async () => {
    const res = await track(await asAhmed())
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({
      jobCardId: tracked,
      code: 'P7-A-TRACK',
      stage: 'repair',
      promisedAt: at(59).toISOString(),
      etaAt: null,
      branch: { phone: '+966 11 234 5678' },
      bay: { name: 'Bay 1', nameAr: 'منصة 1' },
      advisor: { name: 'Khalid Al-Omari' },
      technician: { name: 'Saeed Al-Zahrani' },
      checkIn: { odometerKm: 48_200, fuelEighths: 4 },
      stages: [
        { stage: 'checkin', startedAt: at(0).toISOString(), finishedAt: at(10).toISOString() },
        { stage: 'inspection', startedAt: at(10).toISOString(), finishedAt: at(30).toISOString() },
        { stage: 'estimate', startedAt: at(30).toISOString(), finishedAt: at(40).toISOString() },
        { stage: 'repair', startedAt: at(50).toISOString(), finishedAt: null },
      ],
      inspection: {
        releasedFindings: 1,
        criticalFindings: 1,
        photos: [{ id: releasedPhoto, item: 'Front brakes', itemAr: 'الفرامل' }],
      },
      approved: { totalHalalas: 154_675, work: [{ description: 'Periodic service', descriptionAr: 'صيانة دورية' }] },
      waiting: {
        estimateCode: 'P7-EST-ADD',
        totalHalalas: 40_000,
        items: [{ description: 'Rear brake pads', descriptionAr: 'فحمات خلفية' }],
      },
    })
  })

  it('sends no staff note, no unreleased finding or photo, no reason and no draft estimate', async () => {
    const res = await track(await asAhmed())
    for (const words of STAFF_WORDS) expect(res.body).not.toContain(words)
    expect(res.body).not.toContain(hiddenPhoto)
    expect((await call('GET', `/inspection-media/${hiddenPhoto}/file`, await asAhmed())).statusCode).toBe(404)
  })

  it('is a 404 for another customer of the workshop and for a customer of another one', async () => {
    expect((await track(await asFatima())).statusCode).toBe(404)
    const stranger = await harness.token('customer', { orgId: ulid(), branchId: ulid(), customerId: ahmed.customerId, sub: ahmed.userId })
    expect((await track(stranger)).statusCode).toBe(404)
    expect((await track(await asAhmed(), ulid())).statusCode).toBe(404)
  })

  it('names and gives the phone of the branch the car is at, when the customer is registered at another', async () => {
    const elsewhere = ulid()
    const away = await job(ahmed.customerId, 'Ahmed Al-Rashid', 'P7-A-AWAY', 'repair')
    await plane(async (tx) => {
      await tx.insert(branches).values({ id: elsewhere, orgId: SEED.orgId, name: 'Olaya Branch', nameAr: 'فرع العليا', phone: '+966 11 765 4321' })
      await tx.update(jobCards).set({ branchId: elsewhere }).where(eq(jobCards.id, away))
    })
    const [registered] = await plane((tx) => tx.select({ branchId: customers.branchId }).from(customers).where(eq(customers.id, ahmed.customerId)))
    expect(registered!.branchId).not.toBe(elsewhere)

    const res = await track(await asAhmed(), away)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ branch: { name: 'Olaya Branch', nameAr: 'فرع العليا', phone: '+966 11 765 4321' }, technician: null })
  })

  it('refuses staff, and a job id that is not one', async () => {
    expect((await track(await harness.token('advisor'))).statusCode).toBe(403)
    expect((await track(await harness.token('technician'))).statusCode).toBe(403)
    expect((await track(await asAhmed(), 'P7-A-TRACK')).statusCode).toBe(400)
  })

  it('lets the customer answer work found during the repair, still in the advisor\'s name', async () => {
    const list = (await call('GET', '/customer-app/work', await asAhmed())).json() as CustomerWorkResponse
    const approval = list.cards.find((card) => card.jobCardId === tracked)?.approval
    expect(approval?.estimateCode).toBe('P7-EST-ADD')
    // The card names what waits, exactly as the job page does, and no price or cost with it.
    expect(approval?.items.length).toBeGreaterThan(0)
    expect(approval?.items).toEqual((await body()).waiting!.items)
    expect(Object.keys(approval!.items[0]!).sort()).toEqual(['description', 'descriptionAr'])

    const res = await call('POST', `/customer-app/work/${tracked}/approval-link`, await asAhmed())
    expect(res.statusCode, res.body).toBe(201)
    const token = new URL((res.json() as { path: string }).path, 'http://x').searchParams.get('token')!
    const page = await harness.app.inject({ method: 'GET', url: `/api/v1/public/estimates/${encodeURIComponent(token)}` })
    expect(page.json()).toMatchObject({ estimate: { code: 'P7-EST-ADD' }, advisor: { name: 'Khalid Al-Omari' } })
    expect((await body()).advisor).toEqual({ name: 'Khalid Al-Omari' })
  })

  it('stops offering an estimate the advisor changed and has not sent again', async () => {
    const [link] = await plane((tx) => tx.select({ version: approvalLinks.estimateVersion }).from(approvalLinks).where(eq(approvalLinks.estimateId, addedEstimate)).limit(1))
    await plane((tx) => tx.update(estimates).set({ version: link!.version + 1 }).where(eq(estimates.id, addedEstimate)))
    expect((await body()).waiting).toBeNull()
    expect((await call('POST', `/customer-app/work/${tracked}/approval-link`, await asAhmed())).statusCode).toBe(409)
  })
})
