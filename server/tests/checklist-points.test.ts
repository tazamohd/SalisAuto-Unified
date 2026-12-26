/** BOARD-043 — what a checklist point asks for beside its verdict.
 *
 *  A template's point may want a reading in millimetres, a short text or a
 *  photo. The switch on the template is only worth drawing if the server holds
 *  a checklist open until the thing exists, so that is what this file pins,
 *  over HTTP and against the database rules 0209 adds.
 */
import { sql } from 'drizzle-orm'
import { SignJWT } from 'jose'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { RoleId } from '@salis/contract'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

type Json = Record<string, any>
let h: Harness

const OWNER = '01JCHKPTOWNER000000000001'
const DESK = '01JCHKPTFRONTDESK00000001'
const JPEG = Buffer.from('ffd8ffe000104a464946000101', 'hex')
const BOUNDARY = '----checklistPoints'

async function token(role: RoleId, sub: string, orgId: string = SEED.orgId): Promise<string> {
  return new SignJWT({ role, org_id: orgId, branch_id: orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(h.env.JWT_ISSUER)
    .setAudience(h.env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(new TextEncoder().encode(h.env.JWT_SECRET as string))
}

async function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
  const res = await h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  return { status: res.statusCode, body: (res.body ? JSON.parse(res.body) : null) as Json }
}

async function upload(id: string, item: string, bearer: string, mimeType = 'image/jpeg') {
  const head = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="photo"\r\nContent-Type: ${mimeType}\r\n\r\n`
  const res = await h.app.inject({
    method: 'POST',
    url: `/api/v1/vehicle-checklists/${id}/photos${item ? `?item=${item}` : ''}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload: Buffer.concat([Buffer.from(head), JPEG, Buffer.from(`\r\n--${BOUNDARY}--\r\n`)]),
  })
  return { status: res.statusCode, body: JSON.parse(res.body) as Json }
}

const inOrg = <T>(fn: (tx: Tx) => Promise<T>): Promise<T> =>
  withTenant(h.handle.db, systemPrincipal(SEED.orgId, 'test'), fn)

const refusedBy = async (statement: ReturnType<typeof sql>): Promise<string | null> => {
  try {
    await inOrg((tx) => tx.execute(statement))
    return null
  } catch (error) {
    const e = error as { cause?: { message?: string }; message: string }
    return e.cause?.message ?? e.message
  }
}

const ITEMS = [
  { key: 'pads', label: 'Front pads', section: 'Brakes', sectionAr: 'الفرامل', kind: 'mm', photoRequired: true },
  { key: 'dot', label: 'DOT code', section: 'Tyres', kind: 'text' },
  { key: 'oil', label: 'Engine oil' },
]
const FULL = [
  { key: 'pads', result: 'attention', hundredths: 350 },
  { key: 'dot', result: 'pass', text: 'DOT 2319' },
  { key: 'oil', result: 'pass' },
]

let vehicleId = ''
let desk = ''
let owner = ''

async function template(items: unknown[] = ITEMS) {
  return call('POST', '/checklist-templates', owner, { name: `Points ${ulid().slice(-5)}`, items })
}

async function started(items: unknown[] = ITEMS): Promise<{ id: string; templateId: string }> {
  const made = await template(items)
  expect(made.status, JSON.stringify(made.body)).toBe(201)
  const res = await call('POST', '/vehicle-checklists', desk, { templateId: made.body._id, vehicleId })
  expect(res.status, JSON.stringify(res.body)).toBe(201)
  return { id: res.body._id, templateId: made.body._id }
}

const answer = (id: string, answers: unknown[], complete = false) =>
  call('POST', `/vehicle-checklists/${id}/answers`, desk, { answers, complete })

beforeAll(async () => {
  h = await startHarness()
  owner = await token('owner', OWNER)
  desk = await token('frontdesk', DESK)
  vehicleId = ulid()
  await inOrg((tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km)
      values (${vehicleId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`P${vehicleId.slice(-7)}`}, 'Toyota Hilux 2023', 'Points Owner', 12000)`),
  )
}, 120_000)

afterAll(async () => {
  await h?.close()
})

describe('what a template’s point asks for', () => {
  it('stores section, answer type and required photo, and copies them onto the checklist', async () => {
    const { id } = await started()
    const checklist = (await call('GET', `/vehicle-checklists/${id}`, desk)).body
    expect(checklist.items).toEqual(ITEMS)
  })

  it('refuses an answer type it does not know', async () => {
    expect((await template([{ key: 'a', label: 'A', kind: 'inches' }])).status).toBe(400)
  })
})

describe('answers', () => {
  it('holds the checklist open until the reading, the text and the photo exist', async () => {
    const { id } = await started()
    const verdictsOnly = FULL.map(({ key, result }) => ({ key, result }))

    /* Each refusal names its point, so one gap never stands in for another. */
    const noReading = await answer(id, verdictsOnly, true)
    expect(noReading.status).toBe(422)
    expect(JSON.stringify(noReading.body)).toContain('Front pads\\\" still needs a reading')

    const noPhoto = await answer(id, FULL, true)
    expect(noPhoto.status).toBe(422)
    expect(JSON.stringify(noPhoto.body)).toContain('its required photo')

    expect((await upload(id, 'pads', desk)).status).toBe(201)
    const noText = await answer(id, [FULL[0], verdictsOnly[1], verdictsOnly[2]], true)
    expect(noText.status).toBe(422)
    expect(JSON.stringify(noText.body)).toContain('DOT code\\\" still needs its text')

    const attentionOnly = async () =>
      (await call('GET', '/workshop/checklists/summary', owner)).body.completedWithAttention as number
    const before = await attentionOnly()
    const done = await answer(id, FULL, true)
    expect(done.status, JSON.stringify(done.body)).toBe(200)
    expect(done.body.status).toBe('completed')
    expect([done.body.passCount, done.body.attentionCount, done.body.failCount, done.body.naCount]).toEqual([2, 1, 0, 0])
    expect(done.body.answers).toEqual(FULL)
    expect(await attentionOnly()).toBe(before + 1)
  })

  it('a photo of another point does not stand in for the required one', async () => {
    const { id } = await started()
    expect((await upload(id, 'oil', desk)).status).toBe(201)
    expect((await answer(id, FULL, true)).status).toBe(422)
  })

  it('asks nothing more of a point that does not apply', async () => {
    const { id } = await started()
    const done = await answer(id, ITEMS.map(({ key }) => ({ key, result: 'na' })), true)
    expect(done.status, JSON.stringify(done.body)).toBe(200)
  })

  it('refuses a reading or a text on a point that takes none', async () => {
    const { id } = await started()
    expect((await answer(id, [{ key: 'oil', result: 'pass', hundredths: 100 }])).status).toBe(400)
    expect((await answer(id, [{ key: 'pads', result: 'pass', text: 'thick' }])).status).toBe(400)
    expect((await answer(id, [{ key: 'pads', result: 'na', hundredths: 100 }])).status).toBe(400)
    expect((await answer(id, [{ key: 'pads', result: 'pass', hundredths: 10_001 }])).status).toBe(400)
    expect((await answer(id, [{ key: 'pads', result: 'pass', hundredths: 3.5 }])).status).toBe(400)
  })

  it('cannot start completed when a photo is required', async () => {
    const made = await template()
    const res = await call('POST', '/vehicle-checklists', desk, { templateId: made.body._id, vehicleId, answers: FULL, complete: true })
    expect(res.status).toBe(422)
  })
})

describe('photos', () => {
  it('lists the photo under its checklist and point, without its storage key', async () => {
    const { id } = await started()
    const photo = await upload(id, 'pads', desk)
    expect(photo.status, JSON.stringify(photo.body)).toBe(201)
    const list = await call('GET', `/workshop-photos?filter[vehicleChecklistId]=${id}`, desk)
    expect(list.body.rows).toHaveLength(1)
    expect(list.body.rows[0]).toMatchObject({ purpose: 'checklist', vehicleChecklistId: id, checklistItemKey: 'pads' })
    expect(JSON.stringify(list.body)).not.toContain('storageKey')
  })

  it('refuses an unknown point, a non-photo, a missing point and a completed checklist', async () => {
    const { id } = await started([{ key: 'oil', label: 'Oil' }])
    expect((await upload(id, 'bogus', desk)).status).toBe(400)
    expect((await upload(id, '', desk)).status).toBe(400)
    expect((await upload(id, 'oil', desk, 'video/mp4')).status).toBe(400)
    expect((await answer(id, [{ key: 'oil', result: 'pass' }], true)).status).toBe(200)
    expect((await upload(id, 'oil', desk)).status).toBe(422)
  })

  it('is 403 to a role without the grant and 404 to another organization', async () => {
    const { id } = await started()
    expect((await upload(id, 'pads', await token('accountant', OWNER))).status).toBe(403)
    expect((await upload(id, 'pads', await token('owner', OWNER, SEED.otherOrgId))).status).toBe(404)
  })

  it('the database refuses a checklist photo without its point, and a point on any other photo', async () => {
    const { id } = await started()
    const insert = (purpose: string, checklist: string | null, key: string | null) => sql`
      insert into workshop_photos (id, org_id, branch_id, purpose, vehicle_checklist_id, checklist_item_key, storage_key, mime_type, size_bytes)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${purpose}, ${checklist}, ${key}, 'x/y.jpg', 'image/jpeg', 1)`
    expect(await refusedBy(insert('checklist', id, null))).toMatch(/workshop_photos_parent_check/)
    expect(await refusedBy(insert('checklist', null, 'pads'))).toMatch(/workshop_photos_parent_check/)
    expect(await refusedBy(insert('checklist', ulid(), 'pads'))).toMatch(/workshop_photos_vehicle_checklist_fk/)
    expect(await refusedBy(insert('checklist', id, 'pads'))).toBeNull()
  })
})

describe('template usage', () => {
  it('counts the checklists of each template and names a point only once it is set aside often enough', async () => {
    const items = [{ key: 'spare', label: 'Spare' }, { key: 'horn', label: 'Horn' }]
    const { id, templateId } = await started(items)
    const usage = async () =>
      ((await call('GET', '/workshop/checklists/summary', owner)).body.byTemplate as Json[]).find((row) => row.templateId === templateId)

    /* In progress: used, but nothing completed to draw a hint from. */
    expect(await usage()).toEqual({ templateId, checklists: 1, mostSkipped: null })

    const finish = (checklistId: string, spare: string) =>
      answer(checklistId, [{ key: 'spare', result: spare }, { key: 'horn', result: 'pass' }], true)
    await finish(id, 'na')
    for (let n = 2; n <= 9; n += 1) {
      const next = await call('POST', '/vehicle-checklists', desk, { templateId, vehicleId })
      await finish(next.body._id, n <= 3 ? 'na' : 'pass')
    }
    expect(await usage()).toEqual({ templateId, checklists: 9, mostSkipped: null })

    const tenth = await call('POST', '/vehicle-checklists', desk, { templateId, vehicleId })
    await finish(tenth.body._id, 'pass')
    expect(await usage()).toEqual({ templateId, checklists: 10, mostSkipped: { key: 'spare', skipped: 3, answered: 10 } })

    /* One older than 12 months leaves nine, too few to draw a hint from. */
    await inOrg((tx) =>
      tx.execute(sql`update vehicle_checklists set completed_at = now() - interval '13 months', created_at = now() - interval '14 months' where id = ${tenth.body._id}`),
    )
    expect(await usage()).toEqual({ templateId, checklists: 10, mostSkipped: null })
  })

  it('shows another organization none of it', async () => {
    const { templateId } = await started()
    const foreign = await call('GET', '/workshop/checklists/summary', await token('owner', OWNER, SEED.otherOrgId))
    expect((foreign.body.byTemplate as Json[]).some((row) => row.templateId === templateId)).toBe(false)
  })
})
