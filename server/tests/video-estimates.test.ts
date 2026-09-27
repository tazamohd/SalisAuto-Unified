/** Video Estimates (BLK-013): `POST /estimates/:id/videos`,
 *  `GET /estimate-videos/:id/file`, the `estimateVideos` collection and
 *  `GET /video-estimates`, on the real database and the real A1 media store.
 *
 *  The clip bytes are not a codec-valid video — the store never decodes them,
 *  it only checks the declared type and the size — so a short buffer proves
 *  the round trip, the same way `inspection-findings.test.ts` does for photos.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'
import { asPlatform, requester } from './workshop-ops-b-helpers'

let harness: Harness
let http: ReturnType<typeof requester>

const BOUNDARY = '----estimateVideoTestBoundary'

function multipartFile(bytes: Buffer, filename: string, mimeType: string): Buffer {
  const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`
  const post = `\r\n--${BOUNDARY}--\r\n`
  return Buffer.concat([Buffer.from(pre), bytes, Buffer.from(post)])
}

function upload(estimateRef: string, bearer: string, bytes: Buffer, mimeType = 'video/mp4', query = '') {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/estimates/${estimateRef}/videos${query}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload: multipartFile(bytes, 'walkthrough.mp4', mimeType),
  })
}

async function estimate(opts: { orgId?: string; branchId?: string; status?: string } = {}): Promise<{ id: string; code: string }> {
  const id = ulid()
  const code = `EST-V${ulid().slice(-7)}`
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into estimates (id, org_id, branch_id, code, customer_name, vehicle_label, status, total_halalas)
      values (${id}, ${opts.orgId ?? SEED.orgId}, ${opts.branchId ?? SEED.mainBranchId}, ${code},
              'Video Fixture Customer', 'Toyota Camry 2021', ${opts.status ?? 'sent'}, 184000)
    `),
  )
  return { id, code }
}

interface VideoRow {
  _id: string
  estimateId: string
  mimeType: string
  sizeBytes: number
  caption: string
  url: string
}

beforeAll(async () => {
  harness = await startHarness()
  http = requester(harness.app)
})

afterAll(async () => {
  await harness?.close()
})

describe('uploading and streaming a walkthrough', () => {
  it('stores the clip through the media store and streams the same bytes back, never the storage key', async () => {
    const advisor = await harness.token('advisor')
    const est = await estimate()
    const bytes = Buffer.from('not-really-an-mp4-but-bytes-are-bytes')
    const response = await upload(est.code, advisor, bytes, 'video/mp4', '?caption=Front%20brake%20pads')
    expect(response.statusCode, response.body).toBe(201)
    const row = response.json() as VideoRow
    expect(row).toMatchObject({ estimateId: est.id, mimeType: 'video/mp4', sizeBytes: bytes.byteLength, caption: 'Front brake pads' })
    expect(row.url).toBe(`estimate-videos/${row._id}/file`)
    expect(response.body).not.toContain('storageKey')

    const file = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/${row.url}`,
      headers: { authorization: `Bearer ${advisor}` },
    })
    expect(file.statusCode).toBe(200)
    expect(file.headers['content-type']).toBe('video/mp4')
    expect(file.rawPayload.equals(bytes)).toBe(true)

    const list = await http.get(`/estimate-videos?filter[estimateId]=${est.id}`, advisor)
    expect((list.json() as { rows: VideoRow[] }).rows.map((r) => r._id)).toEqual([row._id])
    expect(list.body).not.toContain('storageKey')
  })

  it('refuses a photo, an empty file and an overlong caption with 400', async () => {
    const advisor = await harness.token('advisor')
    const est = await estimate()
    expect((await upload(est.id, advisor, Buffer.from('jpeg'), 'image/jpeg')).statusCode).toBe(400)
    expect((await upload(est.id, advisor, Buffer.alloc(0))).statusCode).toBe(400)
    expect((await upload(est.id, advisor, Buffer.from('x'), 'video/mp4', `?caption=${'a'.repeat(301)}`)).statusCode).toBe(400)
  })

  it('is gated on estimates: edit to upload (technician holds only view), view to stream', async () => {
    const est = await estimate()
    const tech = await harness.token('technician', { sub: SEED.techUserId })
    expect((await upload(est.id, tech, Buffer.from('x'))).statusCode).toBe(403)
    const hr = await harness.token('hr')
    expect((await http.get('/video-estimates', hr)).statusCode).toBe(403)
  })

  it('never uploads to, lists or streams another tenant\'s estimate or clip: 404', async () => {
    const advisor = await harness.token('advisor')
    const foreign = await estimate({ orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await upload(foreign.id, advisor, Buffer.from('x'))).statusCode).toBe(404)

    const foreignVideo = ulid()
    await asPlatform(harness, (tx) =>
      tx.execute(sql`
        insert into estimate_videos (id, org_id, estimate_id, storage_key, mime_type, size_bytes)
        values (${foreignVideo}, ${SEED.otherOrgId}, ${foreign.id}, ${`${SEED.otherOrgId}/missing.mp4`}, 'video/mp4', 10)
      `),
    )
    expect((await http.get(`/estimate-videos/${foreignVideo}`, advisor)).statusCode).toBe(404)
    expect((await http.get(`/estimate-videos/${foreignVideo}/file`, advisor)).statusCode).toBe(404)
  })

  it('is staff-only: a customer portal login sees no clips', async () => {
    const customer = await harness.token('customer', { customerId: ulid() })
    const list = await http.get('/estimate-videos', customer)
    expect(list.statusCode).toBe(200)
    expect((list.json() as { rows: unknown[] }).rows).toEqual([])
  })
})

describe('GET /video-estimates', () => {
  it('lists estimates that carry a clip with their real status, and names customer viewing as untracked', async () => {
    const advisor = await harness.token('advisor')
    const read = async () => {
      const response = await http.get('/video-estimates', advisor)
      expect(response.statusCode, response.body).toBe(200)
      return response.json() as {
        videos: number
        estimatesWithVideo: number
        byStatus: { status: string; estimates: number }[]
        estimates: { estimateId: string; code: string; status: string; videos: number; totalHalalas: number }[]
        customerViewingTracked: boolean
      }
    }
    const before = await read()
    const approved = await estimate({ status: 'approved' })
    await upload(approved.id, advisor, Buffer.from('one'))
    await upload(approved.id, advisor, Buffer.from('two'))
    await estimate({ status: 'sent' }) // no clip: must not appear

    const after = await read()
    expect(after.videos).toBe(before.videos + 2)
    expect(after.estimatesWithVideo).toBe(before.estimatesWithVideo + 1)
    const row = after.estimates.find((e) => e.estimateId === approved.id)
    expect(row).toMatchObject({ code: approved.code, status: 'approved', videos: 2, totalHalalas: 184000 })
    const approvedCount = (s: typeof before) => s.byStatus.find((b) => b.status === 'approved')?.estimates ?? 0
    expect(approvedCount(after)).toBe(approvedCount(before) + 1)
    expect(after.customerViewingTracked).toBe(false)
  })
})
