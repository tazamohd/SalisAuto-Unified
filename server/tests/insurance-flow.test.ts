/** The insurance payer flow (C6) end to end at the HTTP boundary: the claim on
 *  the job card (I1), the insurer assessor's review and decision (I2), repair
 *  start on authorization and the deductible, the two invoices on release
 *  (insurer B2B with the deductible's net as a discount, policyholder B2C for
 *  the deductible) split to the halala, settlement and remittances (I3), and
 *  the policyholder's tracker (I4). Staff never decide; another insurer's
 *  claim is 404; unconfigured rails and Najm never pretend. */
import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { JOB_PAYER_MESSAGES, QC_ITEM_KEYS, type EstimateVersion } from '@salis/contract'
import { insertUser, presetOrgDecisions, principalId, startHarness, SEED, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { withTenant, type Principal } from '../src/db/tenant'
import { loadIntegrationConfig } from '../src/integrations/config'
import { MockFatoora } from '../src/zatca/mock/fatoora'
import { draftResubmission } from '../src/services/billing'
import { createLocalMediaStore } from '../src/storage/media'

const mock = new MockFatoora()

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let manager: string
let accountant: string
let assessor1: string
let assessor2: string
let policyholder: string
let stranger: string

const API = '/api/v1'
const SUFFIX = ulid().slice(-5)
const ids = {
  insurer1Customer: ulid(),
  insurer2Customer: ulid(),
  insurer3Customer: ulid(),
  assessor1: ulid(),
  assessor2: ulid(),
  holder: ulid(),
  other: ulid(),
  vehicle: ulid(),
}
const partners: { i1: string; i2: string; i3: string } = { i1: '', i2: '', i3: '' }

const LINES = [
  { type: 'part', description: 'Front bumper', qty: 1, unitHalalas: 40_000, partSku: 'BMP-1', photoCount: 2 },
  { type: 'labour', description: 'Fit bumper', qty: 2, unitHalalas: 15_000, photoCount: 1 },
  { type: 'paint', description: 'Paint bumper', qty: 1, unitHalalas: 20_000 },
] as const

type ErrorBody = { error: { code: string; field?: string; messages?: { en: string; ar: string } } }

function send(method: 'GET' | 'POST' | 'PUT', url: string, token: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function platformSql<T>(fn: (q: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return admin.begin(async (q) => {
    await q`select set_config('app.scope', 'platform', true)`
    return fn(q)
  }) as Promise<T>
}

/** Records what the stage gates ask for first: the check-in intake, then the
 *  inspection. */
const move = async (jobId: string, to: string, token = owner) =>
  send('POST', `/jobs/${jobId}/transition`, token, { to, ...(await recordBefore(harness.app, owner, jobId, to)) })

function bilingual(res: { json(): unknown }) {
  const e = (res.json() as ErrorBody).error
  expect(e.messages?.en.length).toBeGreaterThan(0)
  expect(e.messages?.ar).toMatch(/[؀-ۿ]/)
  return e
}

const claimBody = (insurerPartnerId: string, deductibleHalalas = 50_000) => ({
  insurerPartnerId,
  policyNumber: `POL-${SUFFIX}`,
  najmNumber: `NJM-${SUFFIX}`,
  liabilityPct: 100,
  coverageType: 'comprehensive',
  accidentDate: '2026-11-20',
  deductibleHalalas,
  noteToAssessor: 'Rear-ended at a light',
})

/** An insurance card at `estimate` with a draft version of LINES. */
async function insuranceCard(): Promise<{ jobId: string; estimateId: string; version: EstimateVersion }> {
  const created = await send('POST', '/jobs', owner, {
    customerId: ids.holder,
    customerName: 'Policy holder',
    vehicleId: ids.vehicle,
    vehicleLabel: 'Kia Sportage 2024',
    service: 'repair',
  })
  expect(created.statusCode, created.body).toBe(201)
  const jobId = (created.json() as { _id: string })._id
  const payer = await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'insurance', payerPartnerId: partners.i1 })
  expect(payer.statusCode, payer.body).toBe(200)
  expect((await move(jobId, 'inspection')).statusCode).toBe(200)
  expect((await move(jobId, 'estimate')).statusCode).toBe(200)
  const estimate = await send('POST', '/estimates', owner, {
    jobCardId: jobId,
    customerName: 'Policy holder',
    vehicleLabel: 'Kia Sportage 2024',
    lines: [{ description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  expect(estimate.statusCode, estimate.body).toBe(201)
  const estimateId = (estimate.json() as { _id: string })._id
  const version = await send('POST', `/estimates/${estimateId}/versions`, owner, { lines: LINES })
  expect(version.statusCode, version.body).toBe(201)
  return { jobId, estimateId, version: version.json() as EstimateVersion }
}

async function finishAllLines(jobId: string): Promise<void> {
  const lines = (await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as { rows: { lineId: string; done: boolean }[] }
  for (const line of lines.rows.filter((l) => !l.done)) {
    const done = await send('POST', `/jobs/${jobId}/work-lines/${line.lineId}/done`, owner, {})
    expect(done.statusCode, done.body).toBe(200)
  }
}

const qcRound = (fail?: string, rework?: object[]) => ({
  items: QC_ITEM_KEYS.map((key, n) => (fail && n === 0 ? { key, pass: false, reason: fail } : { key, pass: true })),
  ...(rework ? { rework } : {}),
})

type InvoiceState = { status: string; zatca_status: string | null; paid_halalas: string }
const invoiceState = async (id: string): Promise<InvoiceState> =>
  (await platformSql((q) => q`select status, zatca_status, paid_halalas from invoices where id = ${id}`))[0] as unknown as InvoiceState

/** Runs the reporting queue until the B2C invoice is reported (reporting is
 *  asynchronous, clearance is not). */
async function drainUntilReported(id: string): Promise<InvoiceState> {
  let state = await invoiceState(id)
  for (let i = 0; i < 20 && state.zatca_status !== 'reported'; i += 1) {
    await platformSql((q) => q`update zatca_submissions set next_attempt_at = now() where document_id = ${id} and status = 'pending'`)
    expect((await send('POST', '/zatca/submissions/drain', owner, {})).statusCode).toBe(200)
    await new Promise((resolve) => setTimeout(resolve, 50))
    state = await invoiceState(id)
  }
  return state
}

beforeAll(async () => {
  const base = await mock.start()
  const integrationConfig = loadIntegrationConfig({
    ...process.env,
    ZATCA_MODE: 'mock',
    ZATCA_API_BASE: base,
    ZATCA_KEY_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    ZATCA_HTTP_TIMEOUT_MS: '5000',
  })
  harness = await startHarness({ integrationConfig })
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  /* The insurer's B2B invoice goes on account: release does not wait for it. */
  await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': false, 'workshop.gatePassRequiresPayment': false })
  await withTenant(harness.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'platform' } as Principal, async (tx) => {
    for (const role of ['owner', 'manager', 'accountant', 'advisor'] as const) await insertUser(tx, { id: principalId(role), role })
  })
  await platformSql(async (q) => {
    await q`insert into customers (id, org_id, branch_id, name, phone, type) values
              (${ids.insurer1Customer}, ${SEED.orgId}, null, ${`Tawuniya Test ${SUFFIX}`}, ${`+96654${SUFFIX}01`}, 'individual'),
              (${ids.insurer2Customer}, ${SEED.orgId}, null, ${`Bupa Test ${SUFFIX}`}, ${`+96654${SUFFIX}02`}, 'individual'),
              (${ids.insurer3Customer}, ${SEED.orgId}, null, ${`Walaa Test ${SUFFIX}`}, ${`+96654${SUFFIX}03`}, 'individual'),
              (${ids.holder}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Policy holder', ${`+96655${SUFFIX}01`}, 'individual'),
              (${ids.other}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Someone else', ${`+96655${SUFFIX}02`}, 'individual')`
    const rows = await q`select id, customer_id from partners where customer_id in (${ids.insurer1Customer}, ${ids.insurer2Customer}, ${ids.insurer3Customer})`
    const of = (c: string) => String(rows.find((r) => r.customer_id === c)!.id)
    partners.i1 = of(ids.insurer1Customer)
    partners.i2 = of(ids.insurer2Customer)
    partners.i3 = of(ids.insurer3Customer)
    await q`update partners set is_company = true, vat_number = '310000000000003', street = 'Olaya Street', building_number = '4321',
              district = 'Olaya', city = 'Riyadh', postal_code = '12211' where id in (${partners.i1}, ${partners.i2}, ${partners.i3})`
    await q`insert into users (id, org_id, branch_id, email, name, role, payer_partner_id) values
              (${ids.assessor1}, ${SEED.orgId}, null, ${`${ids.assessor1.toLowerCase()}@insurer.test`}, 'Assessor One', 'insurer_assessor', ${partners.i1}),
              (${ids.assessor2}, ${SEED.orgId}, null, ${`${ids.assessor2.toLowerCase()}@insurer.test`}, 'Assessor Two', 'insurer_assessor', ${partners.i2})`
    await q`insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id)
              values (${ids.vehicle}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`INS${SUFFIX}`}, 'Kia Sportage 2024', ${ids.holder})`
  })
  owner = await harness.token('owner')
  manager = await harness.token('manager')
  accountant = await harness.token('accountant')
  assessor1 = await harness.token('insurer_assessor', { sub: ids.assessor1, branchId: null, name: 'Assessor One' })
  assessor2 = await harness.token('insurer_assessor', { sub: ids.assessor2, branchId: null, name: 'Assessor Two' })
  policyholder = await harness.token('customer', { customerId: ids.holder })
  stranger = await harness.token('customer', { customerId: ids.other })
  /* Onboard the seeded org against the mock authority, as billing-core does. */
  /* The certificate is requested for the registration on record. */
  await platformSql((q) => q`update organizations set cr_number = '1010010000' where id = ${SEED.orgId}`)
  const csr = await send('POST', '/zatca/onboarding/csr', owner, {
    commonName: 'SalisAuto-EGS-1',
    organizationalUnit: 'Riyadh Main',
    egsSerialNumber: '1-SalisAuto|2-Server|3-ins0001',
    location: 'Riyadh',
    industry: 'Automotive',
    seller: {
      name: 'Salis Auto Workshop',
      vatNumber: '300123456700003',
      crNumber: '1010010000',
      address: { street: 'King Fahd Road', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12345' },
    },
  })
  expect(csr.statusCode, csr.body).toBe(201)
  expect((await send('POST', '/zatca/onboarding/compliance-csid', owner, { otp: '123345' })).statusCode).toBe(200)
  expect((await send('POST', '/zatca/onboarding/compliance-checks', owner, {})).statusCode).toBe(200)
  expect((await send('POST', '/zatca/onboarding/production-csid', owner, {})).statusCode).toBe(200)
}, 180_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
  await mock.stop()
})

describe('the claim, the insurer, release and settlement', () => {
  let jobId: string
  let estimateId: string
  let version: EstimateVersion
  let claimId: string
  let insurerInvoiceId: string
  let customerInvoiceId: string

  let photoId: string
  let saved: { storageKey: string; sizeBytes: number }

  it('I1: refuses an unreachable deductible, an insurer with no assessor, and edits after submission', async () => {
    ;({ jobId, estimateId, version } = await insuranceCard())
    /* A damage photo already on the card (inspection evidence). */
    photoId = ulid()
    saved = await createLocalMediaStore(harness.env.MEDIA_STORAGE_DIR).save({
      orgId: SEED.orgId,
      mimeType: 'image/jpeg',
      bytes: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0xff, 0xd9]),
    })
    await platformSql((q) => q`insert into inspection_media (id, org_id, branch_id, finding_id, job_card_id, kind, stage, storage_key, mime_type, size_bytes)
                               values (${photoId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${ulid()}, ${jobId}, 'photo', 'before', ${saved.storageKey}, 'image/jpeg', ${saved.sizeBytes})`)
    const odd = await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody(partners.i1, 311_500))
    expect(odd.statusCode).toBe(422)
    expect(bilingual(odd).field).toBe('deductibleHalalas')

    expect((await send('PUT', `/jobs/${jobId}/insurance-claim`, await harness.token('technician'), claimBody(partners.i1))).statusCode).toBe(403)

    const noAccount = await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody(partners.i3))
    expect(noAccount.statusCode, noAccount.body).toBe(200)
    const refused = await send('POST', `/jobs/${jobId}/insurance-claim/submit`, accountant, {})
    expect(refused.statusCode).toBe(409)
    bilingual(refused)

    const put = await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody(partners.i1))
    expect(put.statusCode, put.body).toBe(200)
    const draft = put.json() as { claim: { code: string; claimId: string }; stage: string; coverage: { totalHalalas: number; deductibleHalalas: number; insurerShareHalalas: number }; suggestion: { label: string; lineIds: string[] } | null; canSubmit: boolean }
    expect(draft.claim.code).toMatch(/^CLM-\d{4}-\d{4,}$/)
    expect(draft.stage).toBe('submit')
    expect(draft.coverage).toEqual({ totalHalalas: 103_500, deductibleHalalas: 50_000, insurerShareHalalas: 53_500 })
    expect(draft.suggestion?.label).toBe('اقتراح فقط · Suggestion only')
    expect(draft.suggestion?.lineIds).toEqual([version.lines[2]!.id])
    expect(draft.canSubmit).toBe(true)
    claimId = draft.claim.claimId

    const submitted = await send('POST', `/jobs/${jobId}/insurance-claim/submit`, accountant, {})
    expect(submitted.statusCode, submitted.body).toBe(200)
    const view = submitted.json() as { stage: string; sla: { hoursLeft: number; breached: boolean } }
    expect(view.stage).toBe('authorization')
    expect(view.sla).toMatchObject({ hoursLeft: 23, breached: false })
    const locked = await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody(partners.i1, 0))
    expect(locked.statusCode).toBe(409)
    bilingual(locked)
  })

  it('repair waits for the authorization; staff never decide; another insurer sees nothing', async () => {
    const early = await move(jobId, 'repair')
    expect(early.statusCode).toBe(422)
    expect(early.json()).toMatchObject({ error: { field: 'startWork.insurer_authorization' } })

    const staffPortal = await send('POST', `/portal/insurer/claims/${claimId}/decision`, owner, { action: 'reject', reason: 'No' })
    expect(staffPortal.statusCode).toBe(403)
    const staffView = await send('GET', `/portal/insurer/claims/${claimId}`, owner)
    expect(staffView.statusCode).toBe(403)
    bilingual(staffView)
    const sent = (await send('GET', `/estimates/${estimateId}/versions`, owner)).json() as { rows: EstimateVersion[] }
    const live = sent.rows.find((v) => v.id === version.id)!
    expect(live.status).toBe('sent')
    const staffDecide = await send('POST', `/estimate-versions/${version.id}/decisions`, manager, {
      decisions: live.lines.map((l) => ({ lineId: l.id, decision: 'approved' })),
    })
    expect(staffDecide.statusCode).toBe(403)

    expect(((await send('GET', '/portal/insurer/claims', assessor2)).json() as { claimId: string }[]).some((c) => c.claimId === claimId)).toBe(false)
    const foreign = await send('GET', `/portal/insurer/claims/${claimId}`, assessor2)
    expect(foreign.statusCode).toBe(404)
    bilingual(foreign)
    expect((await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor2, { action: 'reject', reason: 'x' })).statusCode).toBe(404)
  })

  it('I2: the assessor reviews (Najm unverified, never matched) and decides every line', async () => {
    const queue = (await send('GET', '/portal/insurer/claims?filter=new', assessor1)).json() as { claimId: string; state: string }[]
    expect(queue.find((c) => c.claimId === claimId)?.state).toBe('awaiting_review')
    const review = await send('GET', `/portal/insurer/claims/${claimId}`, assessor1)
    expect(review.statusCode, review.body).toBe(200)
    const r = review.json() as { validation: { najmMatched: string; linesWithoutPhoto: string[] }; totals: { requestedTotalHalalas: number } }
    expect(r.validation.najmMatched).toBe('unverified')
    /* Gap C: the card's damage photos, by reference. */
    expect((review.json() as { lines: { photoMediaIds: string[] }[] }).lines.every((l) => l.photoMediaIds.includes(photoId))).toBe(true)
    /* The assessor reads the photo through the claim; nobody else does. */
    const own = await send('GET', `/portal/insurer/claims/${claimId}/photos/${photoId}`, assessor1)
    expect(own.statusCode, own.body).toBe(200)
    expect(own.headers['content-type']).toBe('image/jpeg')
    const otherInsurer = await send('GET', `/portal/insurer/claims/${claimId}/photos/${photoId}`, assessor2)
    expect(otherInsurer.statusCode).toBe(404)
    bilingual(otherInsurer)
    /* A real photo, but of another job card. */
    const elsewhere = await insuranceCard()
    const foreignId = ulid()
    await platformSql((q) => q`insert into inspection_media (id, org_id, branch_id, finding_id, job_card_id, kind, stage, storage_key, mime_type, size_bytes)
                               values (${foreignId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${ulid()}, ${elsewhere.jobId}, 'photo', 'before', ${saved.storageKey}, 'image/jpeg', ${saved.sizeBytes})`)
    const foreign = await send('GET', `/portal/insurer/claims/${claimId}/photos/${foreignId}`, assessor1)
    expect(foreign.statusCode).toBe(404)
    expect(bilingual(foreign).field).toBe('mediaId')
    expect((await send('GET', `/portal/insurer/claims/${claimId}/photos/${photoId}`, owner)).statusCode).toBe(403)
    expect(r.validation.linesWithoutPhoto).toEqual([version.lines[2]!.id])
    expect(r.totals.requestedTotalHalalas).toBe(103_500)
    expect(review.body).not.toMatch(/cost/i)

    const [bumper, fit, paint] = version.lines
    const missing = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, {
      action: 'approve',
      decisions: [{ lineId: bumper!.id, decision: 'approved' }],
    })
    expect(missing.statusCode).toBe(422)
    expect(bilingual(missing).field).toBe('decisions')
    const above = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, {
      action: 'approve',
      decisions: [
        { lineId: bumper!.id, decision: 'approved' },
        { lineId: fit!.id, decision: 'adjusted', approvedHalalas: 30_000 },
        { lineId: paint!.id, decision: 'approved' },
      ],
    })
    expect(above.statusCode).toBe(422)
    bilingual(above)
    const noReason = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, { action: 'reject' })
    expect(noReason.statusCode).toBe(422)
    bilingual(noReason)

    const body = {
      action: 'approve',
      decisions: [
        { lineId: bumper!.id, decision: 'approved' },
        { lineId: fit!.id, decision: 'adjusted', approvedHalalas: 20_000, reason: 'Panel rate' },
        { lineId: paint!.id, decision: 'approved' },
      ],
      conditions: 'OEM bumper only',
    }
    const approved = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, body)
    expect(approved.statusCode, approved.body).toBe(200)
    const result = approved.json() as { state: string; authorizationCode: string; replayed: boolean; totals: Record<string, number> }
    expect(result).toMatchObject({ state: 'authorized', replayed: false })
    expect(result.authorizationCode).toMatch(/^AUTH-\d{4}-\d{4,}$/)
    /* 40,000 + 20,000 + 20,000 = 80,000 + 12,000 VAT = 92,000; the deductible
     * 50,000 incl. VAT is the policyholder's; the insurer pays 42,000. */
    expect(result.totals).toMatchObject({
      approvedSubtotalHalalas: 80_000,
      approvedVatHalalas: 12_000,
      approvedTotalHalalas: 92_000,
      deductibleHalalas: 50_000,
      insurerPaysHalalas: 42_000,
    })
    const [approval] = await platformSql((q) => q`select channel, user_id from estimate_approvals where version_id = ${version.id}`)
    expect(approval).toMatchObject({ channel: 'portal', user_id: ids.assessor1 })
    const decisions = await platformSql((q) => q`select action, insurer_pays_halalas from insurance_claim_decisions where claim_id = ${claimId}`)
    expect(decisions).toEqual([{ action: 'approve', insurer_pays_halalas: '42000' }])

    const replay = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, body)
    expect(replay.statusCode).toBe(200)
    expect(replay.json()).toMatchObject({ replayed: true, state: 'authorized' })
    const late = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, { action: 'request_surveyor', reason: 'Check frame' })
    expect(late.statusCode).toBe(409)
    bilingual(late)
  })

  it('repair waits for the deductible; the online rails answer 503; the desk takes it once', async () => {
    /* The customer-approval gate on, as it is by default, from here to the end:
     * the assessor's decision in the insurer portal is the approval, and the
     * deductible is still asked for. */
    await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': true })
    /* The insurer's approval is not a fleet's: the payer no longer changes. */
    const fleetPartner = ulid()
    await platformSql((q) => q`insert into partners (id, org_id, kind, is_company, name) values (${fleetPartner}, ${SEED.orgId}, 'customer', true, 'A fleet')`)
    const handed = await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'fleet', payerPartnerId: fleetPartner })
    expect(handed.statusCode, handed.body).toBe(409)
    expect((handed.json() as { error: { messages: unknown } }).error.messages).toEqual(JOB_PAYER_MESSAGES.payerAlreadyDecided)
    const waiting = await move(jobId, 'repair')
    expect(waiting.statusCode).toBe(422)
    expect(waiting.json()).toMatchObject({ error: { field: 'startWork.deductible_paid' } })

    const tracker = await send('GET', `/portal/customer/claims/${claimId}`, policyholder)
    expect(tracker.statusCode, tracker.body).toBe(200)
    expect(tracker.json()).toMatchObject({
      currentStep: 'deductible',
      deductibleHalalas: 50_000,
      deductiblePaid: false,
      state: 'authorized',
      deductibleInvoiceId: null,
      deductibleTotals: { subtotalHalalas: 43_478, vatHalalas: 6_522, totalHalalas: 50_000 },
    })
    expect((await send('GET', `/portal/customer/claims/${claimId}`, stranger)).statusCode).toBe(404)
    expect((await send('GET', `/portal/customer/claims/${claimId}`, owner)).statusCode).toBe(403)

    const online = await send('POST', `/portal/customer/claims/${claimId}/pay-deductible`, policyholder, { rail: 'mada' })
    expect(online.statusCode).toBe(503)
    expect(bilingual(online).code).toBe('external_dependency_unavailable')
    const applePay = await send('POST', `/portal/customer/claims/${claimId}/pay-deductible`, policyholder, { rail: 'apple_pay' })
    expect(applePay.statusCode).toBe(503)

    const desk = await send('POST', `/jobs/${jobId}/insurance-claim/deductible-payment`, accountant, { method: 'Mada', reference: 'POS-1' })
    expect(desk.statusCode, desk.body).toBe(200)
    expect((desk.json() as { repairChecks: { ok: boolean }[] }).repairChecks.every((c) => c.ok)).toBe(true)
    const twice = await send('POST', `/jobs/${jobId}/insurance-claim/deductible-payment`, accountant, { method: 'Mada' })
    expect(twice.statusCode).toBe(409)
    bilingual(twice)
    const paidAlready = await send('POST', `/portal/customer/claims/${claimId}/pay-deductible`, policyholder, { rail: 'mada' })
    expect(paidAlready.statusCode).toBe(409)
    bilingual(paidAlready)

    expect((await move(jobId, 'repair')).statusCode).toBe(200)
  })

  it('release raises the insurer B2B and the deductible B2C, split to the halala; rework is billed to no one', async () => {
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
    const failed = await send('POST', `/jobs/${jobId}/qc-rounds`, manager, qcRound('Gap at the wing', [{ type: 'labour', description: 'Re-align bumper', qty: 1 }]))
    expect(failed.statusCode, failed.body).toBe(201)
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
    expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, qcRound())).statusCode).toBe(201)
    expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)

    const issued = await send('POST', `/billing/jobs/${jobId}/invoices`, owner)
    expect(issued.statusCode, issued.body).toBe(201)
    const rows = await platformSql((q) => q`select id, invoice_kind, customer_id, subtotal_halalas, discount_halalas, tax_halalas, total_halalas
                                             from invoices where job_card_id = ${jobId} order by invoice_kind`)
    expect(rows).toHaveLength(2)
    const b2b = rows.find((r) => r.invoice_kind === 'b2b')!
    const b2c = rows.find((r) => r.invoice_kind === 'b2c')!
    expect(b2b).toMatchObject({ customer_id: ids.insurer1Customer, subtotal_halalas: '80000', discount_halalas: '43478', tax_halalas: '5478', total_halalas: '42000' })
    expect(b2c).toMatchObject({ customer_id: ids.holder, subtotal_halalas: '43478', discount_halalas: '0', tax_halalas: '6522', total_halalas: '50000' })
    expect(Number(b2b.total_halalas) + Number(b2c.total_halalas)).toBe(92_000)
    const lines = await platformSql((q) => q`select description from invoice_lines where invoice_id = ${b2b.id}`)
    expect(lines.map((l) => l.description)).not.toContain('Re-align bumper')
    const raised = (await send('GET', `/portal/customer/claims/${claimId}`, policyholder)).json() as { deductibleInvoiceId: string; deductibleTotals: object }
    /* A draft is never shown to the policyholder: the rule's split stands in. */
    expect(raised).toMatchObject({ deductibleInvoiceId: null, deductibleTotals: { subtotalHalalas: 43_478, vatHalalas: 6_522, totalHalalas: 50_000 } })
    insurerInvoiceId = String(b2b.id)
    customerInvoiceId = String(b2c.id)

    /* Item 2: a draft never reaches the insurer's settlement board. */
    const drafts = (await send('GET', `/insurance/settlement?insurerPartnerId=${partners.i1}`, accountant)).json() as { invoices: unknown[] }
    expect(drafts.invoices).toEqual([])

    /* Item 1: a rejected insurer invoice rebuilt from the card keeps the
     * deductible's discount (run in a transaction that is rolled back). */
    const rollback = new Error('rollback')
    const ownerPrincipal = { userId: principalId('owner'), orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'owner', scope: 'org' } as Principal
    await withTenant(harness.handle.db, ownerPrincipal, async (tx) => {
      const { invoices } = await import('../src/db/schema')
      const { eq } = await import('drizzle-orm')
      const [row] = await tx.select().from(invoices).where(eq(invoices.id, insurerInvoiceId))
      /* Voided first, as the route does: one live main invoice per card. */
      await tx.update(invoices).set({ status: 'cancelled' }).where(eq(invoices.id, insurerInvoiceId))
      const rebuilt = await draftResubmission(tx, ownerPrincipal, row!, { rebuildLines: true }, {})
      expect(rebuilt).toMatchObject({ subtotalHalalas: 80_000, discountHalalas: 43_478, taxHalalas: 5_478, totalHalalas: 42_000 })
      throw rollback
    }).catch((e: unknown) => {
      if (e !== rollback) throw e
    })
  })

  it('gap A/B: the gate pass queues both invoices for ZATCA; the reported deductible invoice is paid from the desk payment', async () => {
    const pass = await send('POST', `/job-cards/${jobId}/gate-pass`, owner, {})
    expect(pass.statusCode, pass.body).toBe(201)
    expect(await invoiceState(insurerInvoiceId)).toMatchObject({ status: 'unpaid', zatca_status: 'cleared' })
    const b2c = await drainUntilReported(customerInvoiceId)
    expect(b2c).toMatchObject({ zatca_status: 'reported', status: 'paid', paid_halalas: '50000' })
    const allocations = await platformSql((q) => q`select a.amount_halalas from payment_allocations a
                                                     join insurance_claims c on c.deductible_payment_id = a.payment_id
                                                    where c.id = ${claimId} and a.invoice_id = ${customerInvoiceId}`)
    expect(allocations.map((a) => Number(a.amount_halalas))).toEqual([50_000])
    const tracker = (await send('GET', `/portal/customer/claims/${claimId}`, policyholder)).json() as { deductibleInvoiceId: string | null; deductibleTotals: object }
    expect(tracker).toMatchObject({ deductibleInvoiceId: customerInvoiceId, deductibleTotals: { subtotalHalalas: 43_478, vatHalalas: 6_522, totalHalalas: 50_000 } })
  })

  it('I3: settlement lists the insurer invoice; a remittance allocates through billing', async () => {
    const board = await send('GET', `/insurance/settlement?insurerPartnerId=${partners.i1}`, accountant)
    expect(board.statusCode, board.body).toBe(200)
    const view = board.json() as { invoices: { invoiceId: string; paymentStatus: string; totalHalalas: number }[]; kpis: { outstandingHalalas: number } }
    expect(view.invoices.map((i) => i.invoiceId)).toEqual([insurerInvoiceId])
    expect(view.invoices[0]).toMatchObject({ paymentStatus: 'within_terms', totalHalalas: 42_000, outstandingHalalas: 42_000 })
    expect(view.kpis.outstandingHalalas).toBe(42_000)

    const base = { insurerPartnerId: partners.i1, receivedOn: new Date().toISOString().slice(0, 10), reference: 'RA-1' }
    const notTheirs = await send('POST', '/insurance/remittances', accountant, { ...base, amountHalalas: 1_000, allocations: [{ invoiceId: customerInvoiceId, amountHalalas: 1_000 }] })
    expect(notTheirs.statusCode).toBe(422)
    bilingual(notTheirs)
    const over = await send('POST', '/insurance/remittances', accountant, { ...base, amountHalalas: 1_000, allocations: [{ invoiceId: insurerInvoiceId, amountHalalas: 2_000 }] })
    expect(over.statusCode).toBe(422)
    bilingual(over)

    const paid = await send('POST', '/insurance/remittances', accountant, { ...base, amountHalalas: 42_000 })
    expect(paid.statusCode, paid.body).toBe(201)
    const remittance = paid.json() as { code: string; matchedInvoiceIds: string[]; unallocatedHalalas: number }
    expect(remittance.code).toMatch(/^RMT-\d{4}-\d{4,}$/)
    expect(remittance).toMatchObject({ matchedInvoiceIds: [insurerInvoiceId], unallocatedHalalas: 0 })
    const after = (await send('GET', `/insurance/settlement?insurerPartnerId=${partners.i1}`, accountant)).json() as { invoices: { paymentStatus: string; outstandingHalalas: number }[]; latestRemittance: { code: string } }
    expect(after.invoices[0]).toMatchObject({ paymentStatus: 'paid', outstandingHalalas: 0 })
    expect(after.latestRemittance.code).toBe(remittance.code)
    expect((await send('GET', '/insurance/settlement', await harness.token('technician'))).statusCode).toBe(403)
  })
})

describe('the insurer named on the claim', () => {
  it('cannot be swapped for another once the first has decided the estimate', async () => {
    const { jobId, version } = await insuranceCard()
    expect((await send('POST', `/estimate-versions/${version.id}/send`, owner)).statusCode).toBe(200)
    /* The assessor decides through a submitted claim, which is locked from then
     * on; this is the approval alone, standing with no claim to lock. */
    await platformSql((q) => q`
      insert into estimate_approvals (id, org_id, branch_id, version_id, line_ids, user_id, channel)
      select ${ulid()}, org_id, branch_id, id, ${q.json(version.lines.map((l) => l.id))}, ${ids.assessor1}, 'portal' from estimate_versions where id = ${version.id}`)
    const swapped = await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody(partners.i2, 0))
    expect(swapped.statusCode, swapped.body).toBe(409)
    expect((swapped.json() as { error: { messages: unknown } }).error.messages).toEqual(JOB_PAYER_MESSAGES.payerAlreadyDecided)
    expect((await send('GET', `/jobs/${jobId}/payer`, owner)).json()).toMatchObject({ payerPartnerId: partners.i1 })
    expect((await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody(partners.i1, 0))).statusCode).toBe(200)
  })
})

describe('supplements and the surveyor', () => {
  it('a supplement needs a new insurer decision; a surveyor request keeps it waiting', async () => {
    const { jobId, estimateId } = await insuranceCard()
    /* Item 3: the service advisor creates and submits the claim (HANDOFF §6 I1). */
    const advisor = await harness.token('advisor')
    const put = await send('PUT', `/jobs/${jobId}/insurance-claim`, advisor, claimBody(partners.i1, 0))
    expect(put.statusCode, put.body).toBe(200)
    const submitted = await send('POST', `/jobs/${jobId}/insurance-claim/submit`, advisor, {})
    expect(submitted.statusCode, submitted.body).toBe(200)
    /* Fix loop 2: working claims is not taking money — both pay routes need payments:c. */
    const pay = await send('POST', `/insurance-claims/${ulid()}/pay`, advisor, {})
    expect(pay.statusCode, pay.body).toBe(403)
    const repairPay = await send('POST', `/repair-cases/${ulid()}/payments`, advisor, { kind: 'insurer' })
    expect(repairPay.statusCode, repairPay.body).toBe(403)
    const claimId = (submitted.json() as { claim: { claimId: string } }).claim.claimId
    const review = (await send('GET', `/portal/insurer/claims/${claimId}`, assessor1)).json() as { lines: { lineId: string }[] }
    const surveyor = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, { action: 'request_surveyor', reason: 'Check the frame' })
    expect(surveyor.statusCode, surveyor.body).toBe(200)
    expect(surveyor.json()).toMatchObject({ state: 'awaiting_surveyor', authorizationCode: null })
    const approved = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, {
      action: 'approve',
      decisions: review.lines.map((l) => ({ lineId: l.lineId, decision: 'approved' })),
    })
    expect(approved.statusCode, approved.body).toBe(200)
    /* A zero deductible needs no payment: repair starts on the authorization. */
    expect((await move(jobId, 'repair')).statusCode).toBe(200)

    const sup = await send('POST', `/estimates/${estimateId}/supplements`, owner, { lines: [{ type: 'part', description: 'Bracket', qty: 1, unitHalalas: 1 }] })
    expect(sup.statusCode, sup.body).toBe(201)
    const again = await send('POST', `/jobs/${jobId}/insurance-claim/submit`, accountant, {})
    expect(again.statusCode, again.body).toBe(200)
    expect(again.json()).toMatchObject({ supplementary: true })
    const queue = (await send('GET', '/portal/insurer/claims?filter=supplementary', assessor1)).json() as { claimId: string; supplementary: boolean; state: string }[]
    expect(queue.find((c) => c.claimId === claimId)).toMatchObject({ supplementary: true, state: 'awaiting_review' })
    const pending = (await send('GET', `/portal/insurer/claims/${claimId}`, assessor1)).json() as { lines: { lineId: string; decision: string }[] }
    expect(pending.lines.every((l) => l.decision === 'pending')).toBe(true)
  })
})
