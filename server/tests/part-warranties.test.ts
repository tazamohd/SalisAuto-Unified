/** GL-07 — customer part warranties, part photos and supplier/OEM claims, on
 *  the real database under RLS.
 *
 *  The headline rule: a part line cannot be closed without its new-part and
 *  old-part photos once the garage switches the photo rule on — and can be
 *  closed without them while the rule is off or unconfigured. Around it: the
 *  line takes its vehicle from the job card, an invoice line from another job
 *  card is refused, the vehicle's history reads the expiry, claims follow
 *  their lifecycle, and another tenant's rows are a 404.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

let env: Env
let handle: DbHandle
let app: FastifyInstance

const U = {
  owner: '01JWPWOWNER00000000000001',
  manager: '01JWPWMANAGER000000000001',
  advisor: '01JWPWADVISOR000000000001',
  procurement: '01JWPWPROCUREMENT00000001',
  foreign: '01JWPWFOREIGNOWNER0000001',
}

async function token(role: RoleId, sub: string, options: { orgId?: string } = {}): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  const orgId = options.orgId ?? SEED.orgId
  const branchId = orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId
  return new SignJWT({ role, org_id: orgId, branch_id: branchId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

type Json = Record<string, any>

async function call(method: 'GET' | 'POST' | 'PUT', url: string, bearer: string, body?: unknown) {
  const response = await app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  return { status: response.statusCode, body: (response.body ? JSON.parse(response.body) : null) as Json }
}
const get = (url: string, bearer: string) => call('GET', url, bearer)
const post = (url: string, bearer: string, body: unknown) => call('POST', url, bearer, body)
const put = (url: string, bearer: string, body: unknown) => call('PUT', url, bearer, body)

const BOUNDARY = '----partWarrantyTestBoundary'
/** A one-pixel PNG — the bytes only have to be a non-empty accepted type. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)
async function upload(url: string, bearer: string) {
  const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="part.png"\r\nContent-Type: image/png\r\n\r\n`
  const payload = Buffer.concat([Buffer.from(pre), PNG, Buffer.from(`\r\n--${BOUNDARY}--\r\n`)])
  const response = await app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload,
  })
  return { status: response.statusCode, body: (response.body ? JSON.parse(response.body) : null) as Json }
}

async function asOrg<T>(orgId: string, fn: (tx: any) => Promise<T>): Promise<T> {
  return handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

async function refusedBy(orgId: string, fn: (tx: any) => Promise<unknown>): Promise<string | null> {
  try {
    await asOrg(orgId, fn)
    return null
  } catch (error) {
    const e = error as { cause?: { message?: string }; message?: string }
    return e.cause?.message ?? e.message ?? String(error)
  }
}

async function freshVehicle(orgId: string = SEED.orgId): Promise<string> {
  const id = ulid()
  const branch = orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId
  await asOrg(orgId, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km)
      values (${id}, ${orgId}, ${branch}, ${`W${id.slice(-7)}`}, 'Toyota Camry 2022', 'Warranty Owner', 40000)
    `),
  )
  return id
}

async function freshJob(vehicleId: string | null, orgId: string = SEED.orgId, stage = 'repair') {
  const id = ulid()
  const code = `PW${id.slice(-8)}`
  const branch = orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId
  await asOrg(orgId, (tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_id, vehicle_label, service, status, stage)
      values (${id}, ${orgId}, ${branch}, ${code}, 'Warranty Fixture', ${vehicleId}, 'Toyota Camry · RUH 2002', 'general', 'in_progress', ${stage})
    `),
  )
  return { id, code }
}

/** An invoice on `jobCardId` with one part line and one labour line. */
async function freshInvoice(jobCardId: string, orgId: string = SEED.orgId) {
  const invoiceId = ulid()
  const partLine = ulid()
  const labourLine = ulid()
  const branch = orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId
  await asOrg(orgId, async (tx) => {
    await tx.execute(sql`
      insert into invoices (id, org_id, branch_id, code, customer_name, job_card_id, due_date, status)
      values (${invoiceId}, ${orgId}, ${branch}, ${`INV-PW-${invoiceId.slice(-6)}`}, 'Warranty Fixture', ${jobCardId}, '2026-12-31', 'draft')
    `)
    await tx.execute(sql`
      insert into invoice_lines (id, org_id, branch_id, invoice_id, description, kind, qty, unit_price_halalas, part_sku)
      values (${partLine}, ${orgId}, ${branch}, ${invoiceId}, 'Alternator 120A', 'part', 1, 85000, 'ALT-120A-TY')
    `)
    await tx.execute(sql`
      insert into invoice_lines (id, org_id, branch_id, invoice_id, description, kind, qty, unit_price_halalas)
      values (${labourLine}, ${orgId}, ${branch}, ${invoiceId}, 'Fit alternator', 'labor', 1, 20000)
    `)
  })
  return { invoiceId, partLine, labourLine }
}

const WINDOW = { warrantyStart: '2026-10-20', warrantyEnd: '2027-10-19', labourWarrantyEnd: '2026-11-19' }

async function newLine(bearer: string, jobId: string, extra: Json = {}) {
  const res = await post(`/job-cards/${jobId}/part-warranties`, bearer, {
    partNumber: 'BRK-PAD-F-01',
    partName: 'Front brake pads',
    ...WINDOW,
    ...extra,
  })
  expect(res.status, JSON.stringify(res.body)).toBe(201)
  return res.body
}

async function setPhotosRequired(value: boolean) {
  const res = await put('/part-warranty-settings', await token('owner', U.owner), { photosRequired: value })
  expect(res.status, JSON.stringify(res.body)).toBe(200)
  expect(res.body.photosRequired).toBe(value)
}

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('part lines on a job card', () => {
  it('takes the vehicle and job code from the job card, and the part number from the invoice line', async () => {
    const owner = await token('owner', U.owner)
    const vehicleId = await freshVehicle()
    const job = await freshJob(vehicleId)
    const { partLine } = await freshInvoice(job.id)

    const line = await newLine(owner, job.id, { partNumber: undefined, partName: undefined, invoiceLineId: partLine, manufactureDate: '2026-06-01' })
    expect(line.status).toBe('pending')
    expect(line.jobCardId).toBe(job.id)
    expect(line.jobCardCode).toBe(job.code)
    expect(line.vehicleId).toBe(vehicleId)
    expect(line.vehicleLabel).toBe('Toyota Camry · RUH 2002')
    expect(line.invoiceLineId).toBe(partLine)
    expect(line.partNumber).toBe('ALT-120A-TY')
    expect(line.partName).toBe('Alternator 120A')
    expect(line.manufactureDate).toBe('2026-06-01')
    expect(line.warrantyEnd).toBe('2027-10-19')
    expect(line.labourWarrantyEnd).toBe('2026-11-19')
    expect(line.fittedAt).toBeNull()
  })

  it('refuses an invoice line from another job card, a labour line, and a bad window', async () => {
    const owner = await token('owner', U.owner)
    const job = await freshJob(await freshVehicle())
    const other = await freshJob(await freshVehicle())
    const { partLine: otherLine } = await freshInvoice(other.id)
    const { labourLine } = await freshInvoice(job.id)

    expect((await post(`/job-cards/${job.id}/part-warranties`, owner, { ...WINDOW, invoiceLineId: otherLine })).status).toBe(404)
    expect((await post(`/job-cards/${job.id}/part-warranties`, owner, { ...WINDOW, invoiceLineId: labourLine })).status).toBe(422)

    const backwards = await post(`/job-cards/${job.id}/part-warranties`, owner, {
      partNumber: 'X1',
      partName: 'Filter',
      warrantyStart: '2026-10-20',
      warrantyEnd: '2026-10-19',
    })
    expect(backwards.status).toBe(400)
    expect(backwards.body.error.field).toBe('warrantyEnd')
    const notADate = await post(`/job-cards/${job.id}/part-warranties`, owner, {
      partNumber: 'X1',
      partName: 'Filter',
      warrantyStart: '2026-02-30',
      warrantyEnd: '2027-02-28',
    })
    expect(notADate.status).toBe(400)
    const madeLater = await post(`/job-cards/${job.id}/part-warranties`, owner, {
      partNumber: 'X1',
      partName: 'Filter',
      manufactureDate: '2026-11-01',
      ...WINDOW,
    })
    expect(madeLater.status).toBe(400)
    expect(madeLater.body.error.field).toBe('manufactureDate')
    /* The vehicle is the job card's, never the body's. */
    expect((await post(`/job-cards/${job.id}/part-warranties`, owner, { partNumber: 'X', partName: 'Y', ...WINDOW, vehicleId: ulid() })).status).toBe(400)
  })

  it('holds the window and the fitted shape in the database, beneath the route', async () => {
    const job = await freshJob(await freshVehicle())
    const base = (overrides: string) => sql.raw(`
      insert into customer_part_warranties (id, org_id, job_card_id, job_card_code, vehicle_label, part_number, part_name, warranty_start, warranty_end, status, fitted_at)
      values ('${ulid()}', '${SEED.orgId}', '${job.id}', '${job.code}', 'Car', 'P1', 'Part', ${overrides})
    `)
    expect(await refusedBy(SEED.orgId, (tx) => tx.execute(base(`'2026-10-20', '2026-10-01', 'pending', null`)))).toMatch(
      /customer_part_warranties_window_check/,
    )
    expect(await refusedBy(SEED.orgId, (tx) => tx.execute(base(`'2026-10-20', '2027-10-01', 'fitted', null`)))).toMatch(
      /customer_part_warranties_fitted_check/,
    )
    expect(await refusedBy(SEED.orgId, (tx) => tx.execute(base(`'2026-10-20', '2027-10-01', 'pending', now()`)))).toMatch(
      /customer_part_warranties_fitted_check/,
    )
  })

  it('refuses a role without jobcards:e, and another tenant’s job card is a 404', async () => {
    const job = await freshJob(await freshVehicle())
    /* frontdesk holds `vc` on jobcards — it opens job cards, it does not fit parts. */
    const frontdesk = await token('frontdesk', '01JWPWFRONTDESK0000000001')
    expect((await post(`/job-cards/${job.id}/part-warranties`, frontdesk, { partNumber: 'P', partName: 'N', ...WINDOW })).status).toBe(403)

    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await post(`/job-cards/${job.id}/part-warranties`, foreign, { partNumber: 'P', partName: 'N', ...WINDOW })).status).toBe(404)
  })
})

describe('closing a part line — the photo rule', () => {
  it('cannot close a part line without photos when the garage enables it', async () => {
    const owner = await token('owner', U.owner)
    const technician = await token('technician', SEED.techUserId)
    await setPhotosRequired(true)
    try {
      const job = await freshJob(await freshVehicle())
      const line = await newLine(owner, job.id)

      const bare = await post(`/part-warranties/${line._id}/close`, technician, {})
      expect(bare.status, JSON.stringify(bare.body)).toBe(422)
      expect(bare.body.error.message).toContain('new part before fitting')
      expect(bare.body.error.message).toContain('old part removed')

      expect((await upload(`/part-warranties/${line._id}/photos?kind=new`, technician)).status).toBe(201)
      const halfway = await post(`/part-warranties/${line._id}/close`, technician, {})
      expect(halfway.status).toBe(422)
      expect(halfway.body.error.message).not.toContain('new part before fitting')
      expect(halfway.body.error.message).toContain('old part removed')

      const old = await upload(`/part-warranties/${line._id}/photos?kind=old`, technician)
      expect(old.status, JSON.stringify(old.body)).toBe(201)
      expect(old.body.purpose).toBe('part_old')
      expect(old.body.jobCardId).toBe(job.id)
      expect(old.body.partWarrantyId).toBe(line._id)

      const closed = await post(`/part-warranties/${line._id}/close`, technician, {})
      expect(closed.status, JSON.stringify(closed.body)).toBe(200)
      expect(closed.body.status).toBe('fitted')
      expect(typeof closed.body.fittedAt).toBe('string')
      expect(closed.body.fittedBy).toBe(SEED.techUserId)

      /* Closed once: a second close and a late photo are both conflicts. */
      expect((await post(`/part-warranties/${line._id}/close`, technician, {})).status).toBe(409)
      expect((await upload(`/part-warranties/${line._id}/photos?kind=new`, technician)).status).toBe(409)
    } finally {
      await setPhotosRequired(false)
    }
  })

  it('closes without photos while the rule is off', async () => {
    const owner = await token('owner', U.owner)
    await setPhotosRequired(false)
    const job = await freshJob(await freshVehicle())
    const line = await newLine(owner, job.id)
    const closed = await post(`/part-warranties/${line._id}/close`, owner, {})
    expect(closed.status, JSON.stringify(closed.body)).toBe(200)
    expect(closed.body.status).toBe('fitted')
  })

  it('reads the rule as optional when nothing is configured', async () => {
    await asOrg(SEED.orgId, (tx) =>
      tx.execute(sql`update feature_flags set deleted_at = now() where feature_key = 'partWarrantyPhotosRequired' and deleted_at is null`),
    )
    const advisor = await token('advisor', U.advisor)
    const settings = await get('/part-warranty-settings', advisor)
    expect(settings.status).toBe(200)
    expect(settings.body).toEqual({ photosRequired: false, configured: false })
    const job = await freshJob(await freshVehicle())
    const line = await newLine(advisor, job.id)
    expect((await post(`/part-warranties/${line._id}/close`, advisor, {})).status).toBe(200)
  })

  it('lets only an org-wide settings:e holder switch the rule', async () => {
    expect((await put('/part-warranty-settings', await token('technician', SEED.techUserId), { photosRequired: true })).status).toBe(403)
    /* A manager holds settings:ve but is branch-scoped: the rule is the garage's. */
    expect((await put('/part-warranty-settings', await token('manager', U.manager), { photosRequired: true })).status).toBe(403)
    expect((await put('/part-warranty-settings', await token('owner', U.owner), { photosRequired: 'yes' })).status).toBe(400)
  })

  it('refuses a photo without a kind, and another tenant’s line is a 404', async () => {
    const owner = await token('owner', U.owner)
    const job = await freshJob(await freshVehicle())
    const line = await newLine(owner, job.id)
    expect((await upload(`/part-warranties/${line._id}/photos`, owner)).status).toBe(400)
    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await upload(`/part-warranties/${line._id}/photos?kind=new`, foreign)).status).toBe(404)
    expect((await post(`/part-warranties/${line._id}/close`, foreign, {})).status).toBe(404)
    expect((await get(`/part-warranties/${line._id}`, foreign)).status).toBe(404)
  })

  it('holds the part-photo parent shape in the database', async () => {
    const job = await freshJob(await freshVehicle())
    const refused = await refusedBy(SEED.orgId, (tx) =>
      tx.execute(sql`
        insert into workshop_photos (id, org_id, purpose, job_card_id, storage_key, mime_type, size_bytes)
        values (${ulid()}, ${SEED.orgId}, 'part_new', ${job.id}, 'k', 'image/png', 10)
      `),
    )
    expect(refused).toMatch(/workshop_photos_parent_check/)
  })
})

describe('the vehicle history', () => {
  it('lists a vehicle’s part warranties with their expiry, and their photos with the job card', async () => {
    const owner = await token('owner', U.owner)
    const vehicleId = await freshVehicle()
    const job = await freshJob(vehicleId)
    const line = await newLine(owner, job.id, { warrantyEnd: '2028-01-31' })
    expect((await upload(`/part-warranties/${line._id}/photos?kind=new`, owner)).status).toBe(201)

    const list = await get(`/part-warranties?filter[vehicleId]=${vehicleId}`, owner)
    expect(list.status).toBe(200)
    expect(list.body.rows).toHaveLength(1)
    expect(list.body.rows[0].warrantyEnd).toBe('2028-01-31')
    expect(list.body.rows[0].labourWarrantyEnd).toBe('2026-11-19')

    const photos = await get(`/workshop-photos?filter[partWarrantyId]=${line._id}`, owner)
    expect(photos.status).toBe(200)
    expect(photos.body.rows).toHaveLength(1)
    expect(photos.body.rows[0].jobCardId).toBe(job.id)

    /* Another tenant reads none of it: RLS, not a WHERE clause. */
    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await get(`/part-warranties?filter[vehicleId]=${vehicleId}`, foreign)).body.rows).toHaveLength(0)
  })
})

describe('a vehicle’s job cards', () => {
  it('are found by the vehicle, not by a label two cars share, and never across tenants', async () => {
    const owner = await token('owner', U.owner)
    const mine = await freshVehicle()
    const job = await freshJob(mine)
    await freshJob(await freshVehicle())
    await freshJob(null)

    const list = await get(`/jobs?filter[vehicleId]=${mine}`, owner)
    expect(list.status, JSON.stringify(list.body)).toBe(200)
    expect(list.body.rows.map((row: Json) => row.id)).toEqual([job.code])
    expect(list.body.rows[0].vehicleId).toBe(mine)

    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await get(`/jobs?filter[vehicleId]=${mine}`, foreign)).body.rows).toEqual([])
  })
})

describe('claims against the supplier or the OEM', () => {
  async function fittedLine() {
    const owner = await token('owner', U.owner)
    await setPhotosRequired(false)
    const job = await freshJob(await freshVehicle())
    const line = await newLine(owner, job.id)
    expect((await post(`/part-warranties/${line._id}/close`, owner, {})).status).toBe(200)
    return line
  }

  it('raises a numbered claim and walks it to settled', async () => {
    const line = await fittedLine()
    const procurement = await token('procurement', U.procurement)
    const raised = await post(`/part-warranties/${line._id}/claims`, procurement, {
      claimAgainst: 'oem',
      oemName: 'Denso',
      reason: 'Alternator failed at 3 months — no charge output.',
      claimedHalalas: 85000,
    })
    expect(raised.status, JSON.stringify(raised.body)).toBe(201)
    expect(raised.body.claimNumber).toMatch(/^PWC-\d{4}$/)
    expect(raised.body.status).toBe('draft')

    const id = raised.body._id
    const submit = await post(`/part-warranty-claims/${id}/transition`, procurement, { to: 'submitted', externalReference: 'RMA-7781' })
    expect(submit.status, JSON.stringify(submit.body)).toBe(200)
    expect(typeof submit.body.submittedAt).toBe('string')
    expect(submit.body.externalReference).toBe('RMA-7781')

    /* A settle before acceptance is outside the lifecycle. */
    expect((await post(`/part-warranty-claims/${id}/transition`, procurement, { to: 'settled', settlementKind: 'credit' })).status).toBe(422)
    /* A manager holds procurement:a and records the supplier's answer. */
    const accepted = await post(`/part-warranty-claims/${id}/transition`, await token('manager', U.manager), { to: 'accepted' })
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(200)
    expect(typeof accepted.body.decidedAt).toBe('string')

    expect((await post(`/part-warranty-claims/${id}/transition`, procurement, { to: 'settled' })).status).toBe(400)
    /* Recovered more than claimed: the supplier paid the labour too. */
    const settled = await post(`/part-warranty-claims/${id}/transition`, procurement, {
      to: 'settled',
      settlementKind: 'credit',
      recoveredHalalas: 105000,
    })
    expect(settled.status, JSON.stringify(settled.body)).toBe(200)
    expect(settled.body.recoveredHalalas).toBe(105000)
    expect(settled.body.settlementKind).toBe('credit')

    /* Final. */
    expect((await post(`/part-warranty-claims/${id}/transition`, procurement, { to: 'cancelled' })).status).toBe(422)
    expect((await post(`/part-warranty-claims/${id}/transition`, procurement, { to: 'settled', settlementKind: 'credit' })).status).toBe(409)
  })

  it('requires a supplier for a supplier claim, and a fitted part for any claim', async () => {
    const procurement = await token('procurement', U.procurement)
    const line = await fittedLine()
    const noSupplier = await post(`/part-warranties/${line._id}/claims`, procurement, { claimAgainst: 'supplier', reason: 'Leaking' })
    expect(noSupplier.status).toBe(400)
    expect(noSupplier.body.error.field).toBe('supplierId')
    expect((await post(`/part-warranties/${line._id}/claims`, procurement, { claimAgainst: 'supplier', supplierId: ulid(), reason: 'Leaking' })).status).toBe(404)
    expect((await post(`/part-warranties/${line._id}/claims`, procurement, { claimAgainst: 'oem', reason: 'Leaking' })).status).toBe(400)

    const owner = await token('owner', U.owner)
    const open = await newLine(owner, (await freshJob(await freshVehicle())).id)
    expect((await post(`/part-warranties/${open._id}/claims`, procurement, { claimAgainst: 'oem', oemName: 'Bosch', reason: 'x' })).status).toBe(422)
  })

  it('keeps claims away from a technician and from another tenant', async () => {
    const line = await fittedLine()
    const technician = await token('technician', SEED.techUserId)
    expect((await post(`/part-warranties/${line._id}/claims`, technician, { claimAgainst: 'oem', oemName: 'Bosch', reason: 'x' })).status).toBe(403)
    const raised = await post(`/part-warranties/${line._id}/claims`, await token('owner', U.owner), { claimAgainst: 'oem', oemName: 'Bosch', reason: 'x' })
    expect(raised.status).toBe(201)
    const foreign = await token('owner', U.foreign, { orgId: SEED.otherOrgId })
    expect((await post(`/part-warranty-claims/${raised.body._id}/transition`, foreign, { to: 'submitted' })).status).toBe(404)
    expect((await post(`/part-warranties/${line._id}/claims`, foreign, { claimAgainst: 'oem', oemName: 'Bosch', reason: 'x' })).status).toBe(404)
  })
})
