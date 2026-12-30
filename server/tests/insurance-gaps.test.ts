/** Gap tests for the insurance payer flow (HANDOFF §11, §6): what
 *  insurance-flow.test.ts does not already pin. A deductible that VAT rounding
 *  cannot reach is refused for every such amount, not one; a deductible equal
 *  to the whole approved total leaves the insurer nothing to pay and raises only
 *  the policyholder's invoice; a short-paid insurer invoice is accepted (credit
 *  note) or disputed; a remittance cannot allocate more than is outstanding; a
 *  supplement is decided line by line by the insurer and by no one else.
 *
 *  Fixtures: LINES = 40,000 + 2 x 15,000 + 20,000 = 90,000 ex VAT, 103,500 incl.
 *  VAT 15% (13,500). Test data only, never a seed. */
import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { QC_ITEM_KEYS, type EstimateVersion } from '@salis/contract'
import { deductibleIsInvoiceable } from '@salis/contract/rules'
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
let assessor1: string
let assessor2: string
let parts: string
let technicianId: string

const API = '/api/v1'
const SUFFIX = ulid().slice(-5)
const ids = { insurer1Customer: ulid(), insurer2Customer: ulid(), assessor1: ulid(), assessor2: ulid(), holder: ulid(), vehicle: ulid() }
const partners: { i1: string; i2: string } = { i1: '', i2: '' }

const LINES = [
  { type: 'part', description: 'Front bumper', qty: 1, unitHalalas: 40_000, partSku: 'BMP-1', photoCount: 2 },
  { type: 'labour', description: 'Fit bumper', qty: 2, unitHalalas: 15_000, photoCount: 1 },
  { type: 'paint', description: 'Paint bumper', qty: 1, unitHalalas: 20_000, photoCount: 1 },
] as const
const TOTAL_INCL_VAT = 103_500
const STOCK_SKU = `IGP-STK-${SUFFIX}`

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

const claimBody = (deductibleHalalas: number) => ({
  insurerPartnerId: partners.i1,
  policyNumber: `POL-${SUFFIX}`,
  najmNumber: `NJM-${SUFFIX}`,
  liabilityPct: 100,
  coverageType: 'comprehensive',
  accidentDate: '2026-11-20',
  deductibleHalalas,
  noteToAssessor: 'Rear-ended at a light',
})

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
  expect((await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'insurance', payerPartnerId: partners.i1 })).statusCode).toBe(200)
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
    expect((await send('POST', `/jobs/${jobId}/work-lines/${line.lineId}/done`, owner, {})).statusCode).toBe(200)
  }
}

const qcPass = () => ({ items: QC_ITEM_KEYS.map((key) => ({ key, pass: true })) })

type Raised = { jobId: string; claimId: string; insurerInvoiceId: string | null; customerInvoiceId: string | null }

/** A claim for LINES approved in full, deductible collected at the desk, repaired,
 *  QC 6/6, invoiced and released (both invoices ZATCA-cleared or queued). */
async function releasedClaim(deductibleHalalas: number): Promise<Raised> {
  const { jobId } = await insuranceCard()
  expect((await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody(deductibleHalalas))).statusCode).toBe(200)
  const submitted = await send('POST', `/jobs/${jobId}/insurance-claim/submit`, accountant, {})
  expect(submitted.statusCode, submitted.body).toBe(200)
  const claimId = (submitted.json() as { claim: { claimId: string } }).claim.claimId
  const review = (await send('GET', `/portal/insurer/claims/${claimId}`, assessor1)).json() as { lines: { lineId: string }[] }
  const approved = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, {
    action: 'approve',
    decisions: review.lines.map((l) => ({ lineId: l.lineId, decision: 'approved' })),
  })
  expect(approved.statusCode, approved.body).toBe(200)
  if (deductibleHalalas > 0) {
    const desk = await send('POST', `/jobs/${jobId}/insurance-claim/deductible-payment`, accountant, { method: 'Mada', reference: `POS-${ulid().slice(-4)}` })
    expect(desk.statusCode, desk.body).toBe(200)
  }
  expect((await move(jobId, 'repair')).statusCode).toBe(200)
  await finishAllLines(jobId)
  expect((await move(jobId, 'qc')).statusCode).toBe(200)
  expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, qcPass())).statusCode).toBe(201)
  expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
  const issued = await send('POST', `/billing/jobs/${jobId}/invoices`, owner)
  expect(issued.statusCode, issued.body).toBe(201)
  const pass = await send('POST', `/job-cards/${jobId}/gate-pass`, owner, {})
  expect(pass.statusCode, pass.body).toBe(201)
  const rows = await platformSql((q) => q`select id, invoice_kind from invoices where job_card_id = ${jobId}`)
  const of = (kind: string) => (rows.find((r) => r.invoice_kind === kind)?.id as string | undefined) ?? null
  return { jobId, claimId, insurerInvoiceId: of('b2b'), customerInvoiceId: of('b2c') }
}

const invoiceRow = async (id: string) =>
  (await platformSql((q) => q`select status, zatca_status, subtotal_halalas, discount_halalas, tax_halalas, total_halalas, paid_halalas from invoices where id = ${id}`))[0]!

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
  await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': false, 'workshop.gatePassRequiresPayment': false, 'inventory.partsMarkupBps': 2_500 })
  await withTenant(harness.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'platform' } as Principal, async (tx) => {
    for (const role of ['owner', 'manager', 'accountant', 'parts', 'technician'] as const) await insertUser(tx, { id: principalId(role), role })
  })
  await platformSql(async (q) => {
    await q`insert into customers (id, org_id, branch_id, name, phone, type) values
              (${ids.insurer1Customer}, ${SEED.orgId}, null, ${`Gap Insurer A ${SUFFIX}`}, ${`+96654${SUFFIX}11`}, 'individual'),
              (${ids.insurer2Customer}, ${SEED.orgId}, null, ${`Gap Insurer B ${SUFFIX}`}, ${`+96654${SUFFIX}12`}, 'individual'),
              (${ids.holder}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Policy holder', ${`+96655${SUFFIX}11`}, 'individual')`
    const rows = await q`select id, customer_id from partners where customer_id in (${ids.insurer1Customer}, ${ids.insurer2Customer})`
    const of = (c: string) => String(rows.find((r) => r.customer_id === c)!.id)
    partners.i1 = of(ids.insurer1Customer)
    partners.i2 = of(ids.insurer2Customer)
    await q`update partners set is_company = true, vat_number = '310000000000003', street = 'Olaya Street', building_number = '4321',
              district = 'Olaya', city = 'Riyadh', postal_code = '12211' where id in (${partners.i1}, ${partners.i2})`
    await q`insert into users (id, org_id, branch_id, email, name, role, payer_partner_id) values
              (${ids.assessor1}, ${SEED.orgId}, null, ${`${ids.assessor1.toLowerCase()}@insurer.test`}, 'Assessor One', 'insurer_assessor', ${partners.i1}),
              (${ids.assessor2}, ${SEED.orgId}, null, ${`${ids.assessor2.toLowerCase()}@insurer.test`}, 'Assessor Two', 'insurer_assessor', ${partners.i2})`
    await q`insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id)
              values (${ids.vehicle}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`IGP${SUFFIX}`}, 'Kia Sportage 2024', ${ids.holder})`
    await q`insert into parts (id, org_id, branch_id, name, sku, price_halalas, cost_halalas, on_hand)
              values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Oil filter', ${STOCK_SKU}, 13000, 8000, 20)`
    const [tech] = await q`select id from technicians where org_id = ${SEED.orgId} and deleted_at is null order by id limit 1`
    technicianId = tech!.id as string
  })
  parts = await harness.token('parts')
  owner = await harness.token('owner')
  manager = await harness.token('manager')
  accountant = await harness.token('accountant')
  assessor1 = await harness.token('insurer_assessor', { sub: ids.assessor1, branchId: null, name: 'Assessor One' })
  assessor2 = await harness.token('insurer_assessor', { sub: ids.assessor2, branchId: null, name: 'Assessor Two' })
  /* The certificate is requested for the registration on record. */
  await platformSql((q) => q`update organizations set cr_number = '1010010000' where id = ${SEED.orgId}`)
  const csr = await send('POST', '/zatca/onboarding/csr', owner, {
    commonName: 'SalisAuto-EGS-1',
    organizationalUnit: 'Riyadh Main',
    egsSerialNumber: '1-SalisAuto|2-Server|3-igap001',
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

describe('the deductible and VAT rounding', () => {
  it('every deductible that VAT rounding cannot reach is refused, and a reachable neighbour is kept', async () => {
    const { jobId } = await insuranceCard()
    /* The contract's own rule names the unreachable amounts; the server must agree on each. */
    const unreachable: number[] = []
    for (let n = 1; n <= TOTAL_INCL_VAT && unreachable.length < 4; n += 1) if (!deductibleIsInvoiceable(n)) unreachable.push(n)
    expect(unreachable.length).toBeGreaterThan(0)
    for (const amount of unreachable) {
      const refused = await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody(amount))
      expect(refused.statusCode, `deductible ${amount}`).toBe(422)
      expect(bilingual(refused).field).toBe('deductibleHalalas')
    }
    /* 11,500 = 10,000 + 1,500 VAT is reachable and is stored as given. */
    expect(deductibleIsInvoiceable(11_500)).toBe(true)
    const kept = await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody(11_500))
    expect(kept.statusCode, kept.body).toBe(200)
    expect((kept.json() as { coverage: object }).coverage).toEqual({ totalHalalas: TOTAL_INCL_VAT, deductibleHalalas: 11_500, insurerShareHalalas: 92_000 })
  })

  it('a deductible equal to the whole approved total leaves the insurer nothing: one invoice, to the policyholder, exact to the halala', async () => {
    const r = await releasedClaim(TOTAL_INCL_VAT)
    expect(r.insurerInvoiceId).toBeNull()
    expect(r.customerInvoiceId).not.toBeNull()
    const b2c = await invoiceRow(r.customerInvoiceId!)
    expect(b2c).toMatchObject({ subtotal_halalas: '90000', discount_halalas: '0', tax_halalas: '13500', total_halalas: '103500' })
    const claim = (await send('GET', `/jobs/${r.jobId}/insurance-claim`, accountant)).json() as { coverage: { insurerShareHalalas: number } }
    expect(claim.coverage.insurerShareHalalas).toBe(0)
    const board = (await send('GET', `/insurance/settlement?insurerPartnerId=${partners.i1}`, accountant)).json() as { invoices: { invoiceId: string }[] }
    expect(board.invoices.map((i) => i.invoiceId)).not.toContain(r.customerInvoiceId)
  })
})

describe('short pay and remittances', () => {
  let accepted: Raised
  let disputed: Raised
  let acceptedTotal: number
  let disputedTotal: number

  it('the insurer invoice is cleared and the two invoices add up to the approved total', async () => {
    accepted = await releasedClaim(50_000)
    disputed = await releasedClaim(50_000)
    for (const r of [accepted, disputed]) {
      const b2b = await invoiceRow(r.insurerInvoiceId!)
      const b2c = await invoiceRow(r.customerInvoiceId!)
      expect(b2b.zatca_status).toBe('cleared')
      expect(Number(b2b.total_halalas) + Number(b2c.total_halalas)).toBe(TOTAL_INCL_VAT)
      expect(Number(b2c.total_halalas)).toBe(50_000)
    }
    acceptedTotal = Number((await invoiceRow(accepted.insurerInvoiceId!)).total_halalas)
    disputedTotal = Number((await invoiceRow(disputed.insurerInvoiceId!)).total_halalas)
    expect(acceptedTotal).toBe(53_500)
    expect(disputedTotal).toBe(53_500)
  })

  it('a remittance cannot allocate more than the invoice has outstanding', async () => {
    const base = { insurerPartnerId: partners.i1, receivedOn: new Date().toISOString().slice(0, 10), reference: 'RA-GAP-1' }
    const over = await send('POST', '/insurance/remittances', accountant, {
      ...base,
      amountHalalas: acceptedTotal + 10_000,
      allocations: [{ invoiceId: accepted.insurerInvoiceId, amountHalalas: acceptedTotal + 1 }],
    })
    expect(over.statusCode).toBe(422)
    bilingual(over)
    expect(Number((await invoiceRow(accepted.insurerInvoiceId!)).paid_halalas)).toBe(0)
  })

  it('short pay refuses a payment in full: nothing is short', async () => {
    const full = await send('POST', `/billing/invoices/${accepted.insurerInvoiceId}/short-pay`, accountant, { receivedHalalas: acceptedTotal, reason: 'Paid in full', resolution: 'accept' })
    expect(full.statusCode).toBe(422)
    expect(bilingual(full).field).toBe('receivedHalalas')
  })

  it('short pay accepted writes the shortfall off with a credit note, once', async () => {
    const received = acceptedTotal - 10_000
    const res = await send('POST', `/billing/invoices/${accepted.insurerInvoiceId}/short-pay`, accountant, { receivedHalalas: received, reason: 'Insurer paid at panel rate', resolution: 'accept' })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json()).toMatchObject({ resolution: 'accept', receivedHalalas: received, shortfallHalalas: 10_000, disputeId: null })
    const creditNoteId = (res.json() as { creditNoteId: string }).creditNoteId
    expect(creditNoteId).toBeTruthy()
    const [note] = await platformSql((q) => q`select total_halalas from credit_notes where id = ${creditNoteId}`)
    expect(Number(note!.total_halalas)).toBe(10_000)

    const board = (await send('GET', `/insurance/settlement?insurerPartnerId=${partners.i1}`, accountant)).json() as { invoices: { invoiceId: string; paymentStatus: string }[] }
    expect(board.invoices.find((i) => i.invoiceId === accepted.insurerInvoiceId)?.paymentStatus).toBe('short_paid')
  })

  it('short pay disputed opens a dispute for the shortfall and writes nothing off', async () => {
    const received = disputedTotal - 5_000
    const res = await send('POST', `/billing/invoices/${disputed.insurerInvoiceId}/short-pay`, accountant, { receivedHalalas: received, reason: 'Insurer cut the paint line', resolution: 'dispute' })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json()).toMatchObject({ resolution: 'dispute', shortfallHalalas: 5_000, creditNoteId: null })
    const disputeId = (res.json() as { disputeId: string }).disputeId
    const [dispute] = await platformSql((q) => q`select status, amount_halalas from invoice_disputes where id = ${disputeId}`)
    expect(dispute).toMatchObject({ status: 'open' })
    expect(Number(dispute!.amount_halalas)).toBe(5_000)
    expect((await platformSql((q) => q`select id from credit_notes where invoice_id = ${disputed.insurerInvoiceId!}`))).toHaveLength(0)
    const board = (await send('GET', `/insurance/settlement?insurerPartnerId=${partners.i1}`, accountant)).json() as { invoices: { invoiceId: string; paymentStatus: string }[] }
    expect(board.invoices.find((i) => i.invoiceId === disputed.insurerInvoiceId)?.paymentStatus).toBe('short_paid')
  })

  it('staff without invoice edit rights cannot record a short pay', async () => {
    const res = await send('POST', `/billing/invoices/${disputed.insurerInvoiceId}/short-pay`, await harness.token('technician'), { receivedHalalas: 1, reason: 'x', resolution: 'accept' })
    expect(res.statusCode).toBe(403)
  })
})

describe('one live invoice per job card, with the deductible beside it', () => {
  it('marks only the deductible as a share; neither it nor the main invoice can be raised twice', async () => {
    const { jobId, insurerInvoiceId, customerInvoiceId } = await releasedClaim(50_000)
    const rows = await platformSql((q) => q`select id, job_card_share from invoices where job_card_id = ${jobId}`)
    expect(Object.fromEntries(rows.map((r) => [r.id, r.job_card_share]))).toEqual({ [insurerInvoiceId!]: null, [customerInvoiceId!]: 'deductible' })

    const copy = (share: string | null) =>
      platformSql(
        (q) => q`insert into invoices (id, org_id, code, customer_name, job_card_id, job_card_share, due_date, status)
                 values (${ulid()}, ${SEED.orgId}, ${`INV-T-${ulid()}`}, 'Copy', ${jobId}, ${share}, '2099-12-31', 'draft')`,
      )
    await expect(copy(null)).rejects.toMatchObject({ constraint_name: 'invoices_org_job_card_id_idx' })
    await expect(copy('deductible')).rejects.toMatchObject({ constraint_name: 'invoices_org_job_card_share_idx' })

    const typed = await send('POST', '/invoices', owner, {
      customerName: 'Policy holder',
      jobCardId: jobId,
      dueDate: '2099-12-31',
      lines: [{ description: 'Again', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
    })
    expect(typed.statusCode, typed.body).toBe(409)
  })

  it('claims from the claims screen may share a card; a second payer claim may not', async () => {
    const { jobId } = await insuranceCard()
    const claim = (payer: string | null) =>
      platformSql(
        (q) => q`insert into insurance_claims (id, org_id, claim_number, job_card_id, payer_partner_id, vehicle_label, description, incident_date, policy_number)
                 values (${ulid()}, ${SEED.orgId}, ${`CLM-T-${ulid().slice(-10)}`}, ${jobId}, ${payer}, 'Kia Sportage 2024', 'Hail damage', '2026-11-01', 'POL-1')`,
      )
    await claim(null)
    await claim(null)
    await claim(partners.i1)
    await expect(claim(partners.i1)).rejects.toMatchObject({ constraint_name: 'insurance_claims_job_card_idx' })
  })
})

describe('a supplement is the insurer’s to decide, line by line', () => {
  it('extra work waits for a new decision: staff cannot decide it, another insurer cannot see it, every line must be decided', async () => {
    const { jobId, estimateId } = await insuranceCard()
    expect((await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody(0))).statusCode).toBe(200)
    const submitted = await send('POST', `/jobs/${jobId}/insurance-claim/submit`, accountant, {})
    expect(submitted.statusCode, submitted.body).toBe(200)
    const claimId = (submitted.json() as { claim: { claimId: string } }).claim.claimId
    const first = (await send('GET', `/portal/insurer/claims/${claimId}`, assessor1)).json() as { lines: { lineId: string }[] }
    const approved = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, {
      action: 'approve',
      decisions: first.lines.map((l) => ({ lineId: l.lineId, decision: 'approved' })),
    })
    expect(approved.statusCode, approved.body).toBe(200)
    const firstCode = (approved.json() as { authorizationCode: string }).authorizationCode
    expect((await move(jobId, 'repair')).statusCode).toBe(200)

    const sup = await send('POST', `/estimates/${estimateId}/supplements`, owner, {
      lines: [
        { type: 'part', description: 'Bracket', qty: 1, unitHalalas: 5_000 },
        { type: 'labour', description: 'Fit bracket', qty: 1, unitHalalas: 3_000 },
      ],
    })
    expect(sup.statusCode, sup.body).toBe(201)
    const supVersion = sup.json() as EstimateVersion
    expect(supVersion.supplementary).toBe(true)
    expect(supVersion.lines.every((l) => l.decision === 'pending')).toBe(true)
    const resubmitted = await send('POST', `/jobs/${jobId}/insurance-claim/submit`, accountant, {})
    expect(resubmitted.statusCode, resubmitted.body).toBe(200)

    /* Not staff, not another insurer. */
    const ownLines = (await send('GET', `/portal/insurer/claims/${claimId}`, assessor1)).json() as { lines: { lineId: string; decision: string }[] }
    expect(ownLines.lines.every((l) => l.decision === 'pending')).toBe(true)
    expect((await send('POST', `/portal/insurer/claims/${claimId}/decision`, owner, { action: 'reject', reason: 'No' })).statusCode).toBe(403)
    expect((await send('POST', `/estimate-versions/${supVersion.id}/decisions`, manager, { decisions: supVersion.lines.map((l) => ({ lineId: l.id, decision: 'approved' })) })).statusCode).toBe(403)
    expect((await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor2, { action: 'reject', reason: 'x' })).statusCode).toBe(404)

    /* One line of two is not a decision. */
    const partial = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, {
      action: 'approve',
      decisions: [{ lineId: ownLines.lines[0]!.lineId, decision: 'approved' }],
    })
    expect(partial.statusCode).toBe(422)
    expect(bilingual(partial).field).toBe('decisions')
    const stillPending = (await send('GET', `/portal/insurer/claims/${claimId}`, assessor1)).json() as { lines: { decision: string }[] }
    expect(stillPending.lines.every((l) => l.decision === 'pending')).toBe(true)

    const decided = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, {
      action: 'approve',
      decisions: ownLines.lines.map((l) => ({ lineId: l.lineId, decision: 'approved' })),
    })
    expect(decided.statusCode, decided.body).toBe(200)
    expect(decided.json()).toMatchObject({ state: 'authorized', replayed: false })
    const decisions = await platformSql((q) => q`select action from insurance_claim_decisions where claim_id = ${claimId}`)
    expect(decisions).toHaveLength(2)
    expect(firstCode).toMatch(/^AUTH-\d{4}-\d{4,}$/)
  })
})

describe('parts on an insurance supplement', () => {
  it('a part on an undecided supplement line cannot be issued; once the insurer approves that line it can', async () => {
    const { jobId, estimateId } = await insuranceCard()
    expect((await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody(0))).statusCode).toBe(200)
    const submitted = await send('POST', `/jobs/${jobId}/insurance-claim/submit`, accountant, {})
    expect(submitted.statusCode, submitted.body).toBe(200)
    const claimId = (submitted.json() as { claim: { claimId: string } }).claim.claimId
    const first = (await send('GET', `/portal/insurer/claims/${claimId}`, assessor1)).json() as { lines: { lineId: string }[] }
    expect(
      (await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, { action: 'approve', decisions: first.lines.map((l) => ({ lineId: l.lineId, decision: 'approved' })) })).statusCode,
    ).toBe(200)
    expect((await move(jobId, 'repair')).statusCode).toBe(200)

    /* Found during repair: an in-stock part. The customer side approves the offer; the payer has not decided. */
    const created = await send('POST', '/parts/requests', parts, {
      jobCardId: jobId,
      reason: 'Found during repair',
      lines: [{ description: 'Oil filter', partSku: STOCK_SKU, qty: 1 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const request = created.json() as { id: string; lines: { id: string }[] }
    const sentOffer = await send('POST', `/parts/requests/${request.id}/send`, parts)
    expect(sentOffer.statusCode, sentOffer.body).toBe(200)
    const approved = await send('POST', `/parts/requests/${request.id}/decision`, manager, { decision: 'approve' })
    expect(approved.statusCode, approved.body).toBe(200)
    const versionId = (approved.json() as { estimateVersionId: string }).estimateVersionId
    const versions = (await send('GET', `/estimates/${estimateId}/versions`, owner)).json() as { rows: EstimateVersion[] }
    const supplement = versions.rows.find((v) => v.id === versionId)!
    expect(supplement).toMatchObject({ supplementary: true })
    expect(supplement.lines.every((l) => l.decision === 'pending')).toBe(true)

    const lineId = request.lines[0]!.id
    const issue = () => send('POST', '/parts/issue', parts, { lineId, source: 'reserved', technicianId })
    const blocked = await issue()
    expect(blocked.statusCode, blocked.body).toBe(409)
    expect(bilingual(blocked).field).toBe('lineId')

    /* The version reaches the insurer; staff cannot decide it, the assessor does. */
    expect((await send('POST', `/estimate-versions/${versionId}/send`, owner)).statusCode).toBe(200)
    const resubmitted = await send('POST', `/jobs/${jobId}/insurance-claim/submit`, accountant, {})
    expect(resubmitted.statusCode, resubmitted.body).toBe(200)
    expect((await issue()).statusCode).toBe(409)
    const review = (await send('GET', `/portal/insurer/claims/${claimId}`, assessor1)).json() as { lines: { lineId: string }[] }
    const decided = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor1, {
      action: 'approve',
      decisions: review.lines.map((l) => ({ lineId: l.lineId, decision: 'approved' })),
    })
    expect(decided.statusCode, decided.body).toBe(200)
    const done = await issue()
    expect(done.statusCode, done.body).toBe(200)
  })
})
