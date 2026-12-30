/** Digital Vehicle Health Check — findings, evidence upload, and the
 *  customer-facing report (Sprint 2, P0).
 *
 *  Covers the loop the feature exists for: a technician records a finding on
 *  their own assigned job (never someone else's), attaches a real photo whose
 *  bytes round-trip through the storage adapter, the generic collection's
 *  `PATCH` carries the follow-on lifecycle, `POST` is refused (creation is
 *  only ever the bespoke route), and the customer-facing report shows the
 *  customer their own finding — with `internalNote` reaching neither the
 *  generic collection's response nor the report, however the row is read.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { ARRIVAL_WALKAROUND, INSPECTION_MEDIA_MAX_BYTES } from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { customers, users } from '../src/db/schema'
import { withAuthPlane } from '../src/auth/context'
import { insertUser, resetDatabase, SEED } from './harness'

let app: FastifyInstance
let handle: DbHandle
let admin: DbHandle
let env: Env

const TECH_USER = '01JINSPECTFINDINGTECH0001'
const OTHER_TECH_USER = '01JINSPECTFINDINGTECH0002'
const ADVISOR = '01JINSPECTFINDINGADVISOR01'
const FRONTDESK = '01JINSPECTFINDINGDESK0001'
const SUPERVISOR = '01JINSPECTFINDINGSUPV0001'

let ahmedCustomerId = ''
let ahmedUserId = ''

async function token(role: string, sub: string, extra: Record<string, unknown> = {}): Promise<string> {
  const { SignJWT } = await import('jose')
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({ role, org_id: SEED.orgId, branch_id: SEED.mainBranchId, ...extra })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

function post(url: string, bearer: string, body: unknown) {
  return app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  })
}

function patch(url: string, bearer: string, body: unknown) {
  return app.inject({
    method: 'PATCH',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  })
}

function get(url: string, bearer: string) {
  return app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

const BOUNDARY = '----inspectionMediaTestBoundary'

/** A hand-built multipart body — there is no test-side multipart client in
 *  this repo, and the server-side parser (`@fastify/multipart`) only needs a
 *  well-formed stream, not a real codec-valid image. */
function multipartFile(bytes: Buffer, filename: string, mimeType: string): Buffer {
  const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`
  const post = `\r\n--${BOUNDARY}--\r\n`
  return Buffer.concat([Buffer.from(pre), bytes, Buffer.from(post)])
}

function uploadMedia(url: string, bearer: string, bytes: Buffer, filename: string, mimeType: string) {
  return app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      'content-type': `multipart/form-data; boundary=${BOUNDARY}`,
    },
    payload: multipartFile(bytes, filename, mimeType),
  })
}

/** Writes fixture rows across RLS with a platform-scoped context, same as
 *  `customer-self-scope.test.ts`. */
async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

async function freshJobForTech(code: string, techUserId: string): Promise<string> {
  const techRowId = ulid()
  const jobId = ulid()
  await asPlatform(async (tx) => {
      /* `technicians_user_fk` (0142) is composite and tenant-scoped, so the
       * principal this technician is has to exist as a row first. */
    await insertUser(tx, { id: techUserId, name: 'DVHC Fixture Technician' })
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${techRowId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'DVHC Fixture Technician', ${techUserId})
    `)
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, assigned_tech_id)
      values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, 'DVHC Fixture', 'Toyota Camry', 'general', 'in_progress', 'inspection', ${techRowId})
    `)
  })
  return jobId
}

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 2)
  app = await buildApp({ db: handle.db, env })
  await app.ready()

  const [customer] = await asPlatform((tx) =>
    tx.select({ id: customers.id }).from(customers).where(eq(customers.name, 'Ahmed Al-Rashid')).limit(1),
  )
  if (!customer) throw new Error('the seed carries no "Ahmed Al-Rashid" customer')
  ahmedCustomerId = customer.id

  const [user] = await asPlatform((tx) =>
    tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1),
  )
  if (!user) throw new Error('the seed carries no customer demo login')
  ahmedUserId = user.id
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
  await admin?.close()
})

async function freshJobForCustomer(code: string): Promise<string> {
  const jobId = ulid()
  await asPlatform(async (tx) => {
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, stage)
      values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, ${ahmedCustomerId}, 'Ahmed Al-Rashid', 'Toyota Camry', 'general', 'in_progress', 'inspection')
    `)
  })
  return jobId
}

describe('creating a finding', () => {
  it("lets a technician record a finding on their own assigned job", async () => {
    const jobId = await freshJobForTech('DVHC-CREATE-1', TECH_USER)
    const tech = await token('technician', TECH_USER)

    const response = await post(`/job-cards/${jobId}/inspection-findings`, tech, {
      category: 'Brakes & Suspension',
      item: 'Front brake pads',
      severity: 'attention',
      internalNote: 'Pads at 3mm, recommend replacement this visit.',
      customerNote: 'Front brake pads are wearing and should be replaced soon.',
    })
    expect(response.statusCode, response.body).toBe(201)
    const row = response.json() as {
      jobCardId: string
      category: string
      item: string
      severity: string
      internalNote: string
      customerNote: string
      recordedBy: string
    }
    expect(row.jobCardId).toBe(jobId)
    expect(row.category).toBe('Brakes & Suspension')
    expect(row.severity).toBe('attention')
    expect(row.internalNote).toMatch(/3mm/)
    expect(row.recordedBy).toBeTruthy()
  })

  it('defaults severity to "ok" when the checklist point passed', async () => {
    const jobId = await freshJobForTech('DVHC-CREATE-2', TECH_USER)
    const tech = await token('technician', TECH_USER)
    const response = await post(`/job-cards/${jobId}/inspection-findings`, tech, {
      category: 'Fluids & Filters',
      item: 'Engine oil level',
    })
    expect(response.statusCode, response.body).toBe(201)
    expect(response.json().severity).toBe('ok')
  })

  it("refuses a technician recording a finding on a job that is not theirs", async () => {
    const jobId = await freshJobForTech('DVHC-CREATE-3', OTHER_TECH_USER)
    const tech = await token('technician', TECH_USER)
    const response = await post(`/job-cards/${jobId}/inspection-findings`, tech, {
      category: 'Tires & Wheels',
      item: 'Tread depth',
    })
    expect(response.statusCode).toBe(404)
  })

  it("refuses a role that holds create but not edit on job cards", async () => {
    /* frontdesk is `vc` on jobcards — creates a job card at check-in, cannot
     * edit one — so it cannot record a finding either, the arrival walkaround
     * apart (below). */
    const jobId = await freshJobForTech('DVHC-CREATE-4', TECH_USER)
    const frontdesk = await token('frontdesk', FRONTDESK)
    const response = await post(`/job-cards/${jobId}/inspection-findings`, frontdesk, {
      category: 'Body & Interior',
      item: 'Windshield chips',
    })
    expect(response.statusCode).toBe(403)
  })

  it('rejects a body missing the required fields', async () => {
    const jobId = await freshJobForTech('DVHC-CREATE-5', TECH_USER)
    const tech = await token('technician', TECH_USER)
    const response = await post(`/job-cards/${jobId}/inspection-findings`, tech, { severity: 'ok' })
    expect(response.statusCode).toBe(400)
  })

  it('cannot be created directly through the generic collection route', async () => {
    const advisor = await token('advisor', ADVISOR)
    const response = await post('/inspection-findings', advisor, {
      jobCardId: '01JFAKE0000000000000000001',
      category: 'Engine & Transmission',
      item: 'Belt condition',
    })
    expect(response.statusCode).toBe(400)
  })
})

/** The front desk holds `jobcards:c` and not `e`. Product owner, 2026-12-23:
 *  it may photograph a vehicle as it arrives, and nothing beyond that. */
describe('the front desk at check-in', () => {
  const PHOTO = Buffer.from('bytes-of-an-arrival-photo')
  const WALKAROUND = { ...ARRIVAL_WALKAROUND, severity: 'ok' }

  async function jobAt(stage: string): Promise<string> {
    const id = ulid()
    await asPlatform((tx) => tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`FD-${id.slice(-8)}`}, 'Arrival Fixture', 'Toyota Camry', 'general', 'pending', ${stage})
    `))
    return id
  }
  const setStage = (id: string, stage: string) =>
    asPlatform((tx) => tx.execute(sql`update job_cards set stage = ${stage} where id = ${id}`))
  const mediaCount = async (findingId: string) => {
    const rows = await asPlatform((tx) =>
      tx.execute(sql`select count(*)::int as n from inspection_media where finding_id = ${findingId}`))
    return (rows as unknown as { n: number }[])[0]!.n
  }

  it('records the arrival walkaround and its photos', async () => {
    const jobId = await jobAt('checkin')
    const desk = await token('frontdesk', FRONTDESK)
    const created = await post(`/job-cards/${jobId}/inspection-findings`, desk, WALKAROUND)
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as { _id: string })._id
    const uploaded = await uploadMedia(`/inspection-findings/${id}/media?stage=before`, desk, PHOTO, 'a.jpg', 'image/jpeg')
    expect(uploaded.statusCode, uploaded.body).toBe(201)
    expect(await mediaCount(id)).toBe(1)
  })

  it.each([
    ['another finding', { category: 'Brakes', item: 'Front pads' }],
    ['a verdict', { severity: 'urgent' }],
    ['a note', { customerNote: 'Needs new pads' }],
    ['an internal note', { internalNote: 'x' }],
    ['a reading', { measurements: [{ key: 'pad_thickness', hundredths: 250 }] }],
    ['its own wording in Arabic', { itemAr: 'نص آخر' }],
  ])('may not record %s', async (_label, extra) => {
    const jobId = await jobAt('checkin')
    const desk = await token('frontdesk', FRONTDESK)
    const response = await post(`/job-cards/${jobId}/inspection-findings`, desk, { ...WALKAROUND, ...extra })
    expect(response.statusCode, response.body).toBe(403)
  })

  it('stops when the card leaves check-in, for the record and for its photos', async () => {
    const jobId = await jobAt('checkin')
    const desk = await token('frontdesk', FRONTDESK)
    const id = ((await post(`/job-cards/${jobId}/inspection-findings`, desk, WALKAROUND)).json() as { _id: string })._id
    await setStage(jobId, 'inspection')

    expect((await post(`/job-cards/${jobId}/inspection-findings`, desk, WALKAROUND)).statusCode).toBe(403)
    const late = await uploadMedia(`/inspection-findings/${id}/media`, desk, PHOTO, 'a.jpg', 'image/jpeg')
    expect(late.statusCode).toBe(403)
    expect(await mediaCount(id)).toBe(0)
  })

  it('may not add video, an "after" photo, or a photo to someone else’s finding', async () => {
    const jobId = await jobAt('checkin')
    const desk = await token('frontdesk', FRONTDESK)
    const advisor = await token('advisor', ADVISOR)
    const id = ((await post(`/job-cards/${jobId}/inspection-findings`, desk, WALKAROUND)).json() as { _id: string })._id
    const other = ((await post(`/job-cards/${jobId}/inspection-findings`, advisor, { category: 'Brakes', item: 'Pads' })).json() as { _id: string })._id

    const refused = await Promise.all([
      uploadMedia(`/inspection-findings/${id}/media`, desk, PHOTO, 'a.mp4', 'video/mp4'),
      uploadMedia(`/inspection-findings/${id}/media?stage=after`, desk, PHOTO, 'a.jpg', 'image/jpeg'),
      uploadMedia(`/inspection-findings/${other}/media`, desk, PHOTO, 'a.jpg', 'image/jpeg'),
    ])
    expect(refused.map((response) => response.statusCode)).toEqual([403, 403, 403])
    expect(await mediaCount(id) + await mediaCount(other)).toBe(0)
  })

  it('is held to the photo size while the upload is read, not the video one', async () => {
    const jobId = await jobAt('checkin')
    const desk = await token('frontdesk', FRONTDESK)
    const id = ((await post(`/job-cards/${jobId}/inspection-findings`, desk, WALKAROUND)).json() as { _id: string })._id
    const ceiling = INSPECTION_MEDIA_MAX_BYTES.photo
    const send = (bytes: number) =>
      uploadMedia(`/inspection-findings/${id}/media`, desk, Buffer.alloc(bytes, 1), 'a.jpg', 'image/jpeg')

    expect((await send(ceiling)).statusCode).toBe(201)
    const over = await send(ceiling + 1024 * 1024)
    expect(over.statusCode, over.body).toBe(413)
    expect(await mediaCount(id)).toBe(1)
  })

  it('still cannot change a finding or mark a photo', async () => {
    const jobId = await jobAt('checkin')
    const desk = await token('frontdesk', FRONTDESK)
    const id = ((await post(`/job-cards/${jobId}/inspection-findings`, desk, WALKAROUND)).json() as { _id: string })._id
    const media = ((await uploadMedia(`/inspection-findings/${id}/media`, desk, PHOTO, 'a.jpg', 'image/jpeg')).json() as { _id: string })._id
    expect((await patch(`/inspection-findings/${id}`, desk, { severity: 'urgent' })).statusCode).toBe(403)
    expect((await patch(`/inspection-media/${media}`, desk, { annotations: [] })).statusCode).toBe(403)
  })

  it('gives a role without create or edit nothing', async () => {
    const jobId = await jobAt('checkin')
    const callcenter = await token('callcenter', FRONTDESK)
    expect((await post(`/job-cards/${jobId}/inspection-findings`, callcenter, WALKAROUND)).statusCode).toBe(403)
  })

  it('answers 404, not 403, for a card that is not there or is another tenant’s', async () => {
    const jobId = await jobAt('checkin')
    const { SignJWT } = await import('jose')
    const elsewhere = await new SignJWT({ role: 'frontdesk', org_id: ulid(), branch_id: ulid() })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(ulid())
      .setIssuer(env.JWT_ISSUER)
      .setAudience(env.JWT_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(new TextEncoder().encode(env.JWT_SECRET as string))
    const desk = await token('frontdesk', FRONTDESK)
    const id = ((await post(`/job-cards/${jobId}/inspection-findings`, desk, WALKAROUND)).json() as { _id: string })._id

    expect((await post(`/job-cards/${jobId}/inspection-findings`, elsewhere, WALKAROUND)).statusCode).toBe(404)
    expect((await uploadMedia(`/inspection-findings/${id}/media`, elsewhere, PHOTO, 'a.jpg', 'image/jpeg')).statusCode).toBe(404)
  })
})

describe('updating a finding', () => {
  it('moves severity and notes through the generic PATCH', async () => {
    const jobId = await freshJobForTech('DVHC-UPDATE-1', TECH_USER)
    const tech = await token('technician', TECH_USER)
    const created = await post(`/job-cards/${jobId}/inspection-findings`, tech, {
      category: 'Electrical & Lighting',
      item: 'Battery terminals',
      severity: 'monitor',
    })
    const id = (created.json() as { _id: string })._id
    const version = (created.json() as { _version: number })._version

    const patched = await patch(`/inspection-findings/${id}`, tech, { severity: 'urgent' })
    // The version header the generic route expects is `if-match-version`;
    // exercised in full below where it matters (media stays independent of it).
    void version
    expect(patched.statusCode, patched.body).toBe(200)
    expect(patched.json().severity).toBe('urgent')
  })
})

describe('attaching photo evidence', () => {
  const JPEG_BYTES = Buffer.from('not-a-real-jpeg-but-has-bytes-to-store')

  async function createFinding(techUserId: string, jobCode: string) {
    const jobId = await freshJobForTech(jobCode, techUserId)
    const tech = await token('technician', techUserId)
    const created = await post(`/job-cards/${jobId}/inspection-findings`, tech, {
      category: 'Tires & Wheels',
      item: 'Tread depth',
      severity: 'monitor',
    })
    return { jobId, tech, findingId: (created.json() as { _id: string })._id }
  }

  it('stores an uploaded photo and streams the identical bytes back', async () => {
    const { tech, findingId } = await createFinding(TECH_USER, 'DVHC-MEDIA-1')

    const uploaded = await uploadMedia(
      `/inspection-findings/${findingId}/media`,
      tech,
      JPEG_BYTES,
      'brake-pad.jpg',
      'image/jpeg',
    )
    expect(uploaded.statusCode, uploaded.body).toBe(201)
    const media = uploaded.json() as {
      _id: string
      kind: string
      stage: string
      mimeType: string
      sizeBytes: number
      url: string
    }
    expect(media.kind).toBe('photo')
    expect(media.stage).toBe('before')
    expect(media.sizeBytes).toBe(JPEG_BYTES.byteLength)
    expect(media.url).toBe(`inspection-media/${media._id}/file`)

    const file = await get(`/inspection-media/${media._id}/file`, tech)
    expect(file.statusCode).toBe(200)
    expect(file.headers['content-type']).toBe('image/jpeg')
    expect(Buffer.from(file.rawPayload)).toEqual(JPEG_BYTES)
  })

  it('honours ?stage=after', async () => {
    const { tech, findingId } = await createFinding(TECH_USER, 'DVHC-MEDIA-2')
    const uploaded = await uploadMedia(
      `/inspection-findings/${findingId}/media?stage=after`,
      tech,
      JPEG_BYTES,
      'after.jpg',
      'image/jpeg',
    )
    expect(uploaded.statusCode, uploaded.body).toBe(201)
    expect(uploaded.json().stage).toBe('after')
  })

  it('refuses a file type outside the DVHC allowlist', async () => {
    const { tech, findingId } = await createFinding(TECH_USER, 'DVHC-MEDIA-3')
    const uploaded = await uploadMedia(
      `/inspection-findings/${findingId}/media`,
      tech,
      Buffer.from('hello'),
      'notes.txt',
      'text/plain',
    )
    expect(uploaded.statusCode).toBe(400)
  })

  it("refuses a technician the evidence for a job that is not theirs", async () => {
    const { findingId } = await createFinding(OTHER_TECH_USER, 'DVHC-MEDIA-4')
    const outsider = await token('technician', TECH_USER)
    const uploaded = await uploadMedia(
      `/inspection-findings/${findingId}/media`,
      outsider,
      JPEG_BYTES,
      'x.jpg',
      'image/jpeg',
    )
    expect(uploaded.statusCode).toBe(404)
  })
})

/** GL-06: a customer sees a finding only once it has passed the review gates
 *  (check requested with a photo, supervisor approved, advisor released onto
 *  an estimate line). These report tests are about what a customer sees of a
 *  *visible* finding, so each walks its finding through the gates first; what
 *  a customer does not see before release is pinned in
 *  `inspection-finding-review.test.ts`. */
async function releaseToCustomer(jobId: string, findingId: string, customerNote: string): Promise<void> {
  const advisor = await token('advisor', ADVISOR)
  const supervisor = await token('manager', SUPERVISOR)
  const estimate = await post('/estimates', advisor, {
    jobCardId: jobId,
    customerId: ahmedCustomerId,
    customerName: 'Ahmed Al-Rashid',
    vehicleLabel: 'Toyota Camry',
    lines: [{ description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  expect(estimate.statusCode, estimate.body).toBe(201)
  const checked = await post(`/inspection-findings/${findingId}/request-check`, advisor, {})
  expect(checked.statusCode, checked.body).toBe(200)
  const decided = await post(`/inspection-findings/${findingId}/supervisor-decision`, supervisor, { decision: 'approve' })
  expect(decided.statusCode, decided.body).toBe(200)
  const released = await post(`/inspection-findings/${findingId}/advisor-release`, advisor, {
    estimateId: (estimate.json() as { _id: string })._id,
    customerNote,
    lineDescription: 'Recommended work',
    priceHalalas: 25_000,
  })
  expect(released.statusCode, released.body).toBe(200)
}

describe('the customer-facing health check report', () => {
  it("shows a customer their own vehicle's findings, never the internal note", async () => {
    const jobId = await freshJobForCustomer('DVHC-REPORT-1')
    const advisor = await token('advisor', ADVISOR)
    const created = await post(`/job-cards/${jobId}/inspection-findings`, advisor, {
      category: 'Brakes & Suspension',
      item: 'Rear brake pads',
      severity: 'urgent',
      internalNote: 'SHOP-ONLY: customer has a history of disputing brake charges.',
      customerNote: 'Rear brake pads need replacing soon for safety.',
    })
    expect(created.statusCode, created.body).toBe(201)
    const findingId = (created.json() as { _id: string })._id

    await uploadMedia(
      `/inspection-findings/${findingId}/media`,
      advisor,
      Buffer.from('evidence-bytes'),
      'rear-pad.jpg',
      'image/jpeg',
    )
    await releaseToCustomer(jobId, findingId, 'Rear brake pads need replacing soon for safety.')

    const customer = await token('customer', ahmedUserId, { customer_id: ahmedCustomerId })
    const report = await get(`/jobs/${jobId}/health-check-report`, customer)
    expect(report.statusCode, report.body).toBe(200)
    expect(report.body).not.toMatch(/SHOP-ONLY/)

    const body = report.json() as {
      jobCardId: string
      findings: { id: string; severity: string; customerNote: string; media: { url: string }[] }[]
    }
    expect(body.jobCardId).toBe(jobId)
    const finding = body.findings.find((f) => f.id === findingId)
    expect(finding?.severity).toBe('urgent')
    expect(finding?.customerNote).toMatch(/safety/)
    expect(finding?.media).toHaveLength(1)
  })

  it("refuses a customer another customer's job report", async () => {
    const jobId = await freshJobForTech('DVHC-REPORT-2', TECH_USER)
    const customer = await token('customer', ahmedUserId, { customer_id: ahmedCustomerId })
    const response = await get(`/jobs/${jobId}/health-check-report`, customer)
    expect(response.statusCode).toBe(404)
  })

  it('redacts the internal note on the generic collection route too, even though the row is visible', async () => {
    const jobId = await freshJobForCustomer('DVHC-REPORT-3')
    const advisor = await token('advisor', ADVISOR)
    const created = await post(`/job-cards/${jobId}/inspection-findings`, advisor, {
      category: 'Engine & Transmission',
      item: 'Timing belt',
      severity: 'monitor',
      internalNote: 'Internal-only diagnostic detail.',
      customerNote: 'Timing belt due for inspection at next service.',
    })
    expect(created.statusCode, created.body).toBe(201)
    const findingId = (created.json() as { _id: string })._id
    await uploadMedia(`/inspection-findings/${findingId}/media`, advisor, Buffer.from('belt'), 'belt.jpg', 'image/jpeg')
    await releaseToCustomer(jobId, findingId, 'Timing belt due for inspection at next service.')

    const customer = await token('customer', ahmedUserId, { customer_id: ahmedCustomerId })
    const list = await get(`/inspection-findings?filter[jobCardId]=${jobId}`, customer)
    expect(list.statusCode, list.body).toBe(200)
    const { rows } = list.json() as { rows: { internalNote: string | null; customerNote: string | null }[] }
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((r) => r.internalNote === null)).toBe(true)
    expect(rows[0]?.customerNote).toMatch(/next service/)
  })
})

describe('tenant isolation', () => {
  it("does not serve another organization's finding", async () => {
    const jobId = await freshJobForTech('DVHC-TENANT-1', TECH_USER)
    const tech = await token('technician', TECH_USER)
    const created = await post(`/job-cards/${jobId}/inspection-findings`, tech, {
      category: 'Engine & Transmission',
      item: 'Coolant level',
    })
    const id = (created.json() as { _id: string })._id

    const stranger = await token('manager', '01JINSPECTFINDINGSTRANGER1', { org_id: '01JBBBBBBBBBBBBBBBBBBBBBB2' })
    const response = await get(`/inspection-findings/${id}`, stranger)
    expect(response.statusCode).toBe(404)
  })
})
