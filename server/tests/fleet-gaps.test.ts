/** Gap tests for the fleet payer flow (HANDOFF §11, §5): what fleet-flow.test.ts
 *  does not already pin. Auto-approval compares the total INCLUDING VAT; a
 *  finance override waives the credit check but never the pickup code; a new
 *  pickup code lifts the five-wrong-codes lock; a card on hold is blocked and
 *  released again when the hold is lifted; a statement lists only invoices
 *  ZATCA cleared or reported, and a disputed invoice is settled by a credit
 *  note. Each test builds its own fleet, so none depends on another's state.
 *
 *  The money is a test fixture only: LINES = 40,000 + 2 x 15,000 + 20,000 =
 *  90,000 ex VAT, 103,500 incl. VAT 15% (13,500). */
import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { QC_ITEM_KEYS, type EstimateVersion } from '@salis/contract'
import { insertUser, presetOrgDecisions, principalId, startHarness, SEED, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { withTenant, type Principal } from '../src/db/tenant'
import { loadIntegrationConfig } from '../src/integrations/config'
import { MockFatoora } from '../src/zatca/mock/fatoora'

const mock = new MockFatoora()

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let manager: string
let accountant: string

const API = '/api/v1'

const PHOTOS = ['front', 'rear', 'right', 'left', 'dashboard', 'existing_damage'].map((slot) => ({ slot, mediaId: ulid() }))
const LINES = [
  { type: 'part', description: 'Brake pads', qty: 1, unitHalalas: 40_000, partSku: 'BP-1' },
  { type: 'labour', description: 'Fit pads', qty: 2, unitHalalas: 15_000 },
  { type: 'paint', description: 'Touch-up', qty: 1, unitHalalas: 20_000 },
] as const
const TOTAL_INCL_VAT = 103_500
const COLLECTOR = { driverName: 'Saleh Al-Harbi', driverIdLast4: '1234' }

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

/** The fleet check-in records the odometer, fuel and complaint itself, so only
 *  the inspection is recorded here before its stage gate. */
const move = async (jobId: string, to: string, token = owner) => {
  if (to === 'estimate') await recordBefore(harness.app, owner, jobId, to)
  return send('POST', `/jobs/${jobId}/transition`, token, { to })
}

function bilingual(res: { json(): unknown }) {
  const e = (res.json() as ErrorBody).error
  expect(e.messages?.en.length).toBeGreaterThan(0)
  expect(e.messages?.ar).toMatch(/[؀-ۿ]/)
  return e
}

const qcRound = () => ({ items: QC_ITEM_KEYS.map((key) => ({ key, pass: true })) })

interface Fleet {
  id: string
  partnerId: string
  managerUser: string
  token: string
  driver: string
  nextVehicle(): Promise<{ id: string; plate: string }>
}

/** A fleet with its own manager, driver, billing account and pickup code. */
async function newFleet(pickupCode = '482913'): Promise<Fleet> {
  const ids = { fleet: ulid(), manager: ulid(), managerUser: ulid(), driver: ulid() }
  const tag = ulid().slice(-5)
  await platformSql(async (q) => {
    await q`insert into fleets (id, org_id, branch_id, name, contact_phone) values (${ids.fleet}, ${SEED.orgId}, null, ${`Gap Fleet ${tag}`}, ${`+96650${tag}0`})`
    await q`insert into customers (id, org_id, branch_id, name, phone, type, fleet_id, fleet_portal_manager) values
              (${ids.manager}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Gap manager', ${`+96651${tag}0`}, 'fleet', ${ids.fleet}, true),
              (${ids.driver}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Gap driver', ${`+96652${tag}0`}, 'fleet', ${ids.fleet}, false)`
    await q`insert into users (id, org_id, branch_id, email, name, role, customer_id)
              values (${ids.managerUser}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${ids.managerUser.toLowerCase()}@gap.test`}, 'Gap manager', 'fleet_manager', ${ids.manager})`
  })
  const token = await harness.token('fleet_manager', { sub: ids.managerUser, customerId: ids.manager, name: 'Gap manager' })
  const account = await send('GET', `/fleets/${ids.fleet}/account`, owner)
  expect(account.statusCode, account.body).toBe(200)
  const partnerId = (account.json() as { partnerId: string }).partnerId
  await platformSql(
    (q) => q`update partners set vat_number = '310000000000003', street = 'King Fahd Road', building_number = '1234', district = 'Olaya', city = 'Riyadh', postal_code = '12345' where id = ${partnerId}`,
  )
  expect((await send('PUT', '/portal/fleet/pickup-code', token, { code: pickupCode })).statusCode).toBe(200)
  let n = 0
  return {
    id: ids.fleet,
    partnerId,
    managerUser: ids.managerUser,
    token,
    driver: ids.driver,
    async nextVehicle() {
      n += 1
      const id = ulid()
      const plate = `G${tag}${n}`
      await platformSql((q) => q`insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id) values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'Toyota Hilux 2024', ${ids.driver})`)
      return { id, plate }
    },
  }
}

/** A fleet card from a service request, at `estimate`, with a draft version. */
async function cardWithVersion(fleet: Fleet): Promise<{ jobId: string; version: EstimateVersion }> {
  const vehicle = await fleet.nextVehicle()
  const request = await send('POST', '/portal/fleet/service-requests', fleet.token, {
    vehicleId: vehicle.id,
    branchId: SEED.mainBranchId,
    serviceType: 'repair',
    complaint: 'Brakes squeal',
    preferredDate: '2026-12-01',
    driverName: 'Saleh',
  })
  expect(request.statusCode, request.body).toBe(201)
  const checkIn = await send('POST', '/fleet/check-ins', owner, {
    serviceRequestId: (request.json() as { id: string }).id,
    plate: vehicle.plate,
    vin: null,
    poNumber: null,
    odometerKm: 42_000,
    fuelLevel: 'half',
    dropOffDriverName: 'Saleh Al-Harbi',
    dropOffDriverIdLast4: '1234',
    complaint: 'Brakes squeal',
    photos: PHOTOS,
  })
  expect(checkIn.statusCode, checkIn.body).toBe(201)
  const jobId = (checkIn.json() as { jobCardId: string }).jobCardId
  expect((await move(jobId, 'inspection')).statusCode).toBe(200)
  expect((await move(jobId, 'estimate')).statusCode).toBe(200)
  const estimate = await send('POST', '/estimates', owner, {
    jobCardId: jobId,
    customerName: 'Gap driver',
    vehicleLabel: 'Toyota Hilux 2024',
    lines: [{ description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  expect(estimate.statusCode, estimate.body).toBe(201)
  const version = await send('POST', `/estimates/${(estimate.json() as { _id: string })._id}/versions`, owner, { lines: LINES })
  expect(version.statusCode, version.body).toBe(201)
  return { jobId, version: version.json() as EstimateVersion }
}

async function finishAllLines(jobId: string): Promise<void> {
  const lines = (await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as { rows: { lineId: string; done: boolean }[] }
  for (const line of lines.rows.filter((l) => !l.done)) {
    expect((await send('POST', `/jobs/${jobId}/work-lines/${line.lineId}/done`, owner, {})).statusCode).toBe(200)
  }
}

/** A card the fleet approved in full, repaired, QC 6/6, at delivery. */
async function cardAtDelivery(fleet: Fleet): Promise<string> {
  const { jobId, version } = await cardWithVersion(fleet)
  const sent = await send('POST', `/estimate-versions/${version.id}/send`, owner)
  expect(sent.statusCode, sent.body).toBe(200)
  const lines = (sent.json() as EstimateVersion).lines
  const approve = await send('POST', `/portal/fleet/approvals/${version.id}/decision`, fleet.token, { action: 'approve_selected', lineIds: lines.map((l) => l.id) })
  expect(approve.statusCode, approve.body).toBe(200)
  expect((await move(jobId, 'repair')).statusCode).toBe(200)
  await finishAllLines(jobId)
  expect((await move(jobId, 'qc')).statusCode).toBe(200)
  expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, qcRound())).statusCode).toBe(201)
  expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
  return jobId
}

const gatePass = (jobId: string, pickupCode?: string) =>
  send('POST', `/job-cards/${jobId}/gate-pass`, owner, { ...COLLECTOR, ...(pickupCode === undefined ? {} : { pickupCode }) })

const gatePassCount = async (jobId: string) => (await platformSql((q) => q`select id from gate_passes where job_card_id = ${jobId}`)).length

async function allowOnce(jobId: string): Promise<string> {
  const asked = await send('POST', `/fleet/jobs/${jobId}/release-overrides`, owner, { reason: 'Finance agreed by phone' })
  expect(asked.statusCode, asked.body).toBe(201)
  const id = (asked.json() as { id: string }).id
  const allowed = await send('POST', `/fleet/release-overrides/${id}/decision`, accountant, { decision: 'allow_once' })
  expect(allowed.statusCode, allowed.body).toBe(200)
  return id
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
  await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': false })
  await withTenant(harness.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'platform' } as Principal, async (tx) => {
    for (const role of ['owner', 'manager', 'accountant'] as const) await insertUser(tx, { id: principalId(role), role })
  })
  owner = await harness.token('owner')
  manager = await harness.token('manager')
  accountant = await harness.token('accountant')
}, 180_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
  await mock.stop()
})

describe('auto-approval compares the total including VAT', () => {
  it('a limit between the ex-VAT and the incl-VAT total waits; a limit at the incl-VAT total approves itself', async () => {
    const fleet = await newFleet()
    const withLimit = (limit: number) => send('PUT', '/portal/fleet/settings', fleet.token, { autoApprovalEnabled: true, autoApprovalLimitHalalas: limit, poRequired: false })

    /* 90,000 ex VAT is under 100,000, but the fleet's total is 103,500: it waits. */
    expect((await withLimit(100_000)).statusCode).toBe(200)
    const betweenCard = await cardWithVersion(fleet)
    const waits = await send('POST', `/estimate-versions/${betweenCard.version.id}/send`, owner)
    expect(waits.statusCode, waits.body).toBe(200)
    expect((waits.json() as EstimateVersion).status).toBe('sent')
    expect((waits.json() as EstimateVersion).totals.requested.totalHalalas).toBe(TOTAL_INCL_VAT)
    expect((waits.json() as EstimateVersion).lines.every((l) => l.decision === 'pending')).toBe(true)

    /* One halala under the total: still waits. */
    expect((await withLimit(TOTAL_INCL_VAT - 1)).statusCode).toBe(200)
    const justUnder = await cardWithVersion(fleet)
    expect(((await send('POST', `/estimate-versions/${justUnder.version.id}/send`, owner)).json() as EstimateVersion).status).toBe('sent')

    /* Exactly the total: approves itself, as the fleet's own auto channel. */
    expect((await withLimit(TOTAL_INCL_VAT)).statusCode).toBe(200)
    const atLimit = await cardWithVersion(fleet)
    const sent = (await send('POST', `/estimate-versions/${atLimit.version.id}/send`, owner)).json() as EstimateVersion
    expect(sent.status).toBe('decided')
    expect(sent.lines.every((l) => l.decision === 'approved')).toBe(true)
    const [approval] = await platformSql((q) => q`select channel, user_id from estimate_approvals where version_id = ${atLimit.version.id}`)
    expect(approval).toMatchObject({ channel: 'auto', user_id: fleet.managerUser })
    const queue = (await send('GET', '/portal/fleet/approvals', fleet.token)).json() as { versionId: string }[]
    expect(queue.map((q) => q.versionId)).toEqual(expect.arrayContaining([betweenCard.version.id, justUnder.version.id]))
    expect(queue.map((q) => q.versionId)).not.toContain(atLimit.version.id)
  })
})

describe('the pickup code', () => {
  it('a finance override waives the credit check but the pickup code is still required', async () => {
    const fleet = await newFleet()
    const jobId = await cardAtDelivery(fleet)
    await platformSql((q) => q`update partners set credit_limit_halalas = 1 where id = ${fleet.partnerId}`)
    const blocked = await gatePass(jobId, '482913')
    expect(blocked.statusCode).toBe(409)
    bilingual(blocked)

    const overrideId = await allowOnce(jobId)
    /* Allowed once, yet a wrong code, an empty code and no code all stop the gate pass. */
    const wrong = await gatePass(jobId, '000000')
    expect(wrong.statusCode).toBe(422)
    expect(bilingual(wrong).field).toBe('pickupCode')
    const empty = await gatePass(jobId, '')
    expect(empty.statusCode).toBeGreaterThanOrEqual(400)
    expect(empty.statusCode).toBeLessThan(500)
    const none = await gatePass(jobId)
    expect(none.statusCode).toBeGreaterThanOrEqual(400)
    expect(none.statusCode).toBeLessThan(500)
    expect(await gatePassCount(jobId)).toBe(0)
    /* The override is still unspent. */
    expect((await platformSql((q) => q`select status from fleet_release_overrides where id = ${overrideId}`))[0]).toMatchObject({ status: 'approved' })

    const pass = await gatePass(jobId, '482913')
    expect(pass.statusCode, pass.body).toBe(201)
    expect((await platformSql((q) => q`select status from fleet_release_overrides where id = ${overrideId}`))[0]).toMatchObject({ status: 'used' })
    await platformSql((q) => q`update partners set credit_limit_halalas = null where id = ${fleet.partnerId}`)
  })

  it('an override on a locked card lifts the lock once, and the right code is still what releases it', async () => {
    const fleet = await newFleet()
    const jobId = await cardAtDelivery(fleet)
    for (let n = 0; n < 5; n += 1) expect((await gatePass(jobId, '111111')).statusCode).toBe(422)
    expect((await gatePass(jobId, '482913')).statusCode).toBe(409)

    await allowOnce(jobId)
    /* The lock is lifted, not the code check: a wrong code is a plain 422 again, never a 409 lock. */
    expect((await gatePass(jobId, '111111')).statusCode).toBe(422)
    expect(await gatePassCount(jobId)).toBe(0)
    expect((await gatePass(jobId, '482913')).statusCode).toBe(201)
  })

  it('five wrong codes lock the card, a new code from the fleet unlocks it, and the old code is wrong again', async () => {
    const fleet = await newFleet('482913')
    const jobId = await cardAtDelivery(fleet)
    for (let n = 0; n < 5; n += 1) expect((await gatePass(jobId, '111111')).statusCode).toBe(422)
    const locked = await gatePass(jobId, '482913')
    expect(locked.statusCode).toBe(409)
    expect(bilingual(locked).field).toBe('pickupCode')

    const rotated = await send('PUT', '/portal/fleet/pickup-code', fleet.token, { code: '739104' })
    expect(rotated.statusCode, rotated.body).toBe(200)
    expect(rotated.body).not.toContain('739104')
    /* The old code no longer matches, and the card is no longer locked: 422, not 409. */
    const old = await gatePass(jobId, '482913')
    expect(old.statusCode).toBe(422)
    expect(bilingual(old).field).toBe('pickupCode')
    expect(await gatePassCount(jobId)).toBe(0)
    const pass = await gatePass(jobId, '739104')
    expect(pass.statusCode, pass.body).toBe(201)
  })

  it('every wrong code is recorded with the collector, and the fleet is told once per attempt', async () => {
    const fleet = await newFleet()
    const jobId = await cardAtDelivery(fleet)
    expect((await send('POST', `/job-cards/${jobId}/gate-pass`, owner, { driverName: 'Someone Else', driverIdLast4: '9999', pickupCode: '000001' })).statusCode).toBe(422)
    expect((await gatePass(jobId, '000002')).statusCode).toBe(422)
    const checks = await platformSql((q) => q`select code_matches, different_driver from fleet_pickup_checks where job_card_id = ${jobId} order by created_at`)
    expect(checks).toEqual([
      { code_matches: false, different_driver: true },
      { code_matches: false, different_driver: false },
    ])
    expect((await platformSql((q) => q`select kind from fleet_events where job_card_id = ${jobId} and kind = 'pickup_code_wrong'`))).toHaveLength(2)
  })
})

describe('credit and hold at release', () => {
  it('a fleet on hold is blocked with finance override offered, and released again when the hold is lifted', async () => {
    const fleet = await newFleet()
    const jobId = await cardAtDelivery(fleet)
    const hold = await send('PUT', `/billing/partners/${fleet.partnerId}/hold`, accountant, { onHold: true, reason: 'Three invoices overdue' })
    expect(hold.statusCode, hold.body).toBe(200)

    const view = await send('GET', `/fleet/jobs/${jobId}/release`, owner)
    expect(view.statusCode, view.body).toBe(200)
    const release = view.json() as { canRelease: boolean; checks: { key: string; ok: boolean; blockingReason: string | null; blockingReasonAr: string | null }[]; options: string[] }
    expect(release.canRelease).toBe(false)
    const holdCheck = release.checks.find((c) => c.key === 'fleet_hold')!
    expect(holdCheck.ok).toBe(false)
    expect(holdCheck.blockingReason?.length).toBeGreaterThan(0)
    expect(holdCheck.blockingReasonAr).toMatch(/[؀-ۿ]/)
    expect(release.options).toContain('finance_override')

    const blocked = await gatePass(jobId, '482913')
    expect(blocked.statusCode).toBe(409)
    bilingual(blocked)
    expect(await gatePassCount(jobId)).toBe(0)

    expect((await send('PUT', `/billing/partners/${fleet.partnerId}/hold`, accountant, { onHold: false })).statusCode).toBe(200)
    expect(((await send('GET', `/fleet/jobs/${jobId}/release`, owner)).json() as { canRelease: boolean }).canRelease).toBe(true)
    expect((await gatePass(jobId, '482913')).statusCode).toBe(201)
  })

  it('a pay-at-release fleet is gated by payment alone: no credit override is offered', async () => {
    const fleet = await newFleet()
    const jobId = await cardAtDelivery(fleet)
    expect((await send('PUT', `/fleets/${fleet.id}/release-terms`, owner, { releaseMode: 'pay_at_release' })).statusCode).toBe(200)
    const view = (await send('GET', `/fleet/jobs/${jobId}/release`, owner)).json() as { canRelease: boolean; options: string[]; checks: { key: string; ok: boolean }[] }
    expect(view.canRelease).toBe(false)
    expect(view.checks.find((c) => c.key === 'fleet_payment')).toMatchObject({ ok: false })
    expect(view.options).not.toContain('finance_override')
    expect(view.options).toEqual(expect.arrayContaining(['take_payment']))
    const blocked = await gatePass(jobId, '482913')
    expect(blocked.statusCode).toBe(409)
    bilingual(blocked)
    expect(await gatePassCount(jobId)).toBe(0)
  })
})

describe('statements and disputes', () => {
  let fleet: Fleet
  let clearedInvoiceId: string
  let draftInvoiceId: string
  let statementId: string

  it('the statement lists only the invoices ZATCA cleared; a draft invoice is not on it', async () => {
    fleet = await newFleet()
    /* Before the organisation is onboarded the gate pass leaves the invoice a draft. */
    const draftJob = await cardAtDelivery(fleet)
    const draftPass = await gatePass(draftJob, '482913')
    expect(draftPass.statusCode, draftPass.body).toBe(201)
    draftInvoiceId = (draftPass.json() as { invoiceIds: string[] }).invoiceIds[0]!
    expect((await platformSql((q) => q`select status, zatca_status from invoices where id = ${draftInvoiceId}`))[0]).toMatchObject({ status: 'draft', zatca_status: null })

    /* The certificate is requested for the registration on record. */
    await platformSql((q) => q`update organizations set cr_number = '1010010000' where id = ${SEED.orgId}`)
    const csr = await send('POST', '/zatca/onboarding/csr', owner, {
      commonName: 'SalisAuto-EGS-1',
      organizationalUnit: 'Riyadh Main',
      egsSerialNumber: '1-SalisAuto|2-Server|3-fgap001',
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

    const clearedJob = await cardAtDelivery(fleet)
    const clearedPass = await gatePass(clearedJob, '482913')
    expect(clearedPass.statusCode, clearedPass.body).toBe(201)
    clearedInvoiceId = (clearedPass.json() as { invoiceIds: string[] }).invoiceIds[0]!
    expect((await platformSql((q) => q`select status, zatca_status from invoices where id = ${clearedInvoiceId}`))[0]).toMatchObject({ status: 'unpaid', zatca_status: 'cleared' })

    const issued = await send('POST', '/fleet/statements/issue', accountant, { month: new Date().toISOString().slice(0, 7) })
    expect(issued.statusCode, issued.body).toBe(200)
    const mine = (issued.json() as { issued: { statementId: string; fleetId: string }[] }).issued.find((s) => s.fleetId === fleet.id)!
    statementId = mine.statementId
    const detail = (await send('GET', `/portal/fleet/statements/${statementId}`, fleet.token)).json() as { invoices: { invoiceId: string }[]; balanceDueHalalas: number }
    expect(detail.invoices.map((i) => i.invoiceId)).toEqual([clearedInvoiceId])
    expect(detail.balanceDueHalalas).toBe(TOTAL_INCL_VAT)
    /* The draft is neither on the fleet's home balance nor disputable. */
    expect((await send('POST', `/portal/fleet/invoices/${draftInvoiceId}/disputes`, fleet.token, { invoiceLineId: null, reasonCode: 'billed_twice', note: 'x' })).statusCode).toBe(404)
  })

  it('a disputed invoice is opened by the fleet and settled by a credit note, once', async () => {
    const opened = await send('POST', `/portal/fleet/invoices/${clearedInvoiceId}/disputes`, fleet.token, { invoiceLineId: null, reasonCode: 'billed_twice', note: 'Pads billed on the last visit too' })
    expect(opened.statusCode, opened.body).toBe(201)
    const disputeId = (opened.json() as { id: string }).id
    expect((await platformSql((q) => q`select status from invoice_disputes where id = ${disputeId}`))[0]).toMatchObject({ status: 'open' })

    const resolved = await send('POST', `/billing/disputes/${disputeId}/resolve`, accountant, { outcome: 'credit_note', note: 'Pads were billed twice', creditHalalas: 46_000 })
    expect(resolved.statusCode, resolved.body).toBe(200)
    expect(resolved.json()).toMatchObject({ status: 'resolved', outcome: 'credit_note' })
    const notes = await platformSql((q) => q`select total_halalas from credit_notes where invoice_id = ${clearedInvoiceId} and reason like ${`Dispute ${disputeId} %`}`)
    expect(notes).toHaveLength(1)
    expect(Number(notes[0]!.total_halalas)).toBe(46_000)

    const again = await send('POST', `/billing/disputes/${disputeId}/resolve`, accountant, { outcome: 'no_change', note: 'second try' })
    expect(again.statusCode).toBe(409)

    const detail = (await send('GET', `/portal/fleet/statements/${statementId}`, fleet.token)).json() as { invoices: { invoiceId: string; dispute: { status: string } | null }[] }
    expect(detail.invoices.find((i) => i.invoiceId === clearedInvoiceId)?.dispute).toMatchObject({ status: 'resolved' })
  })
})
