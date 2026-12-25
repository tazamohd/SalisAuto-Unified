/** H.5 X — S3-compatible object storage for `storage/media.ts`, contract-tested
 *  against a local path-style S3 mock.
 *
 *  Pinned: every request is SigV4-signed with the configured key; objects land
 *  under `<prefix><orgId>/…`; a key from another tenant is refused before any
 *  request is made; the type/size allow-list holds at the store; signed URLs
 *  are presigned GETs for exactly one object with the configured lifetime; and
 *  `STORAGE_DRIVER=s3` with a credential missing refuses with 503 instead of
 *  falling back to local disk. The end-to-end upload → stream → signed-URL path
 *  runs through the real routes.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth'
import { buildApp } from '../src/app'
import { loadIntegrationConfig } from '../src/integrations/config'
import { createS3MediaStore, mediaStoreFor } from '../src/storage/media'
import { insertUser, SEED, startHarness, type Harness } from './harness'
import { startS3Mock, type S3Mock } from './provider-mocks'

const ACCESS_KEY = 'contract-test-access-key'
const OTHER_ORG = '01JZZZZZZZZZZZZZZZZZZZZZZ9'
const TECH_USER = '01JS3STORAGETECHUSER00001'

let harness: Harness
let s3: S3Mock
let live: FastifyInstance
let env: Record<string, string>

beforeAll(async () => {
  harness = await startHarness()
  s3 = await startS3Mock(ACCESS_KEY)
  env = {
    STORAGE_DRIVER: 's3',
    S3_ENDPOINT: s3.url,
    S3_REGION: 'me-south-1',
    S3_BUCKET: 'salis-evidence',
    S3_ACCESS_KEY_ID: ACCESS_KEY,
    S3_SECRET_ACCESS_KEY: 'secret-contract-key',
    S3_FORCE_PATH_STYLE: 'true',
    S3_SIGNED_URL_TTL_SECONDS: '120',
  }
  Object.assign(process.env, env)
  try {
    live = await buildApp({ db: harness.handle.db, env: harness.env })
    await live.ready()
  } finally {
    for (const key of Object.keys(env)) delete process.env[key]
  }
}, 120_000)

afterAll(async () => {
  await live?.close()
  await s3?.close()
  await harness?.close()
})

const store = () => createS3MediaStore(loadIntegrationConfig(env))

describe('the S3 media store', () => {
  it('signs every request and writes under the deployment prefix and the org', async () => {
    const bytes = Buffer.from('jpeg-ish bytes for the contract test')
    const { storageKey, sizeBytes } = await store().save({ orgId: SEED.orgId, mimeType: 'image/jpeg', bytes })
    expect(storageKey).toMatch(new RegExp(`^${SEED.orgId}/[0-9A-Z]{26}\\.jpg$`))
    expect(sizeBytes).toBe(bytes.length)

    const put = [...s3.requests].reverse().find((r) => r.method === 'PUT')
    expect(put?.path.split('?')[0]).toBe(`/salis-evidence/media/${storageKey}`)
    expect(String(put?.headers.authorization)).toMatch(new RegExp(`^AWS4-HMAC-SHA256 Credential=${ACCESS_KEY}/\\d{8}/me-south-1/s3/`))
    expect(put?.headers['content-type']).toBe('image/jpeg')
    expect(s3.objects.get(`salis-evidence/media/${storageKey}`)?.body).toEqual(bytes)

    const stream = await store().read(storageKey, SEED.orgId)
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(Buffer.from(chunk as Buffer))
    expect(Buffer.concat(chunks)).toEqual(bytes)

    await store().remove(storageKey, SEED.orgId)
    expect(s3.objects.has(`salis-evidence/media/${storageKey}`)).toBe(false)
  })

  it('purges an object, twice without complaint, and refuses another tenant’s key', async () => {
    const { storageKey } = await store().save({ orgId: SEED.orgId, mimeType: 'image/png', bytes: Buffer.from('png') })
    await store().purge(storageKey, SEED.orgId)
    expect(s3.objects.has(`salis-evidence/media/${storageKey}`)).toBe(false)
    await store().purge(storageKey, SEED.orgId)
    await expect(store().purge(storageKey, '01JSOMEOTHERORG0000000001A')).rejects.toThrow('Invalid storage key')
  })

  it('presigns a GET for exactly one object with the configured lifetime', async () => {
    const { storageKey } = await store().save({ orgId: SEED.orgId, mimeType: 'image/png', bytes: Buffer.from('png') })
    const signed = await store().signedUrl(storageKey, SEED.orgId, 'image/png')
    expect(signed).not.toBeNull()
    const url = new URL(signed?.url as string)
    expect(url.pathname).toBe(`/salis-evidence/media/${storageKey}`)
    expect(url.searchParams.get('X-Amz-Expires')).toBe('120')
    expect(url.searchParams.get('X-Amz-Credential')).toMatch(new RegExp(`^${ACCESS_KEY}/`))
    expect(url.searchParams.get('response-content-type')).toBe('image/png')
    expect(new Date(signed?.expiresAt as string).getTime()).toBeGreaterThan(Date.now())

    /* The URL actually works against the store, with no other credential. */
    const fetched = await fetch(signed?.url as string)
    expect(fetched.status).toBe(200)
    expect(Buffer.from(await fetched.arrayBuffer()).toString()).toBe('png')
  })

  it('refuses another tenant’s key, and a traversal, before calling S3', async () => {
    const { storageKey } = await store().save({ orgId: SEED.orgId, mimeType: 'image/png', bytes: Buffer.from('x') })
    const before = s3.requests.length
    await expect(store().read(storageKey, OTHER_ORG)).rejects.toThrow(/Invalid storage key/)
    await expect(store().signedUrl(storageKey, OTHER_ORG, 'image/png')).rejects.toThrow(/Invalid storage key/)
    await expect(store().read(`${SEED.orgId}/../${OTHER_ORG}/x.png`, SEED.orgId)).rejects.toThrow(/Invalid storage key/)
    expect(s3.requests.length).toBe(before)
  })

  it('enforces the type and size allow-list at the store', async () => {
    await expect(store().save({ orgId: SEED.orgId, mimeType: 'text/html', bytes: Buffer.from('<script>') })).rejects.toThrow(
      /not an accepted/,
    )
    await expect(
      store().save({ orgId: SEED.orgId, mimeType: 'image/jpeg', bytes: Buffer.alloc(15 * 1024 * 1024 + 1) }),
    ).rejects.toThrow(/may not exceed 15 MB/)
    await expect(store().save({ orgId: SEED.orgId, mimeType: 'image/jpeg', bytes: Buffer.alloc(0) })).rejects.toThrow(/empty/)
  })

  it('stays unconfigured — never local — when s3 is selected with a credential missing', async () => {
    const config = loadIntegrationConfig({ STORAGE_DRIVER: 's3', S3_BUCKET: 'b', S3_ACCESS_KEY_ID: 'k' })
    const refusing = mediaStoreFor(config, 'var/should-not-be-used')
    expect(refusing.driver).toBe('unconfigured')
    await expect(refusing.save({ orgId: SEED.orgId, mimeType: 'image/png', bytes: Buffer.from('x') })).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining('S3_SECRET_ACCESS_KEY'),
    })
  })
})

describe('the inspection-media routes on S3', () => {
  const BOUNDARY = '----s3StorageBoundary'

  async function finding(): Promise<{ tech: string; findingId: string }> {
    const techRowId = ulid()
    const jobId = ulid()
    await withAuthPlane(harness.handle.db, async (tx) => {
      /* `technicians_user_fk` (0142) is composite and tenant-scoped, so the
       * principal this technician is has to exist as a row first. */
      await insertUser(tx, { id: TECH_USER, name: 'S3 Fixture Technician' })
      await tx.execute(sql`
        insert into technicians (id, org_id, branch_id, name, user_id)
        values (${techRowId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'S3 Fixture Technician', ${TECH_USER})`)
      await tx.execute(sql`
        insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, assigned_tech_id)
        values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`S3-${jobId.slice(-6)}`}, 'S3 Fixture', 'Lexus ES', 'general', 'in_progress', 'inspection', ${techRowId})`)
    })
    const tech = await harness.token('technician', { sub: TECH_USER })
    const created = await live.inject({
      method: 'POST',
      url: `/api/v1/job-cards/${jobId}/inspection-findings`,
      headers: { authorization: `Bearer ${tech}` },
      payload: { category: 'Brakes', item: 'Pad wear', severity: 'monitor' },
    })
    expect(created.statusCode, created.body).toBe(201)
    return { tech, findingId: created.json()._id }
  }

  it('uploads into the bucket, streams the same bytes back, and hands out a signed URL', async () => {
    const { tech, findingId } = await finding()
    const bytes = Buffer.from('evidence photo bytes via the route')
    const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="pad.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`
    const uploaded = await live.inject({
      method: 'POST',
      url: `/api/v1/inspection-findings/${findingId}/media`,
      headers: { authorization: `Bearer ${tech}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
      payload: Buffer.concat([Buffer.from(pre), bytes, Buffer.from(`\r\n--${BOUNDARY}--\r\n`)]),
    })
    expect(uploaded.statusCode, uploaded.body).toBe(201)
    const media = uploaded.json() as { _id: string }
    expect([...s3.objects.values()].some((o) => o.body.equals(bytes))).toBe(true)

    const file = await live.inject({ method: 'GET', url: `/api/v1/inspection-media/${media._id}/file`, headers: { authorization: `Bearer ${tech}` } })
    expect(file.statusCode).toBe(200)
    expect(Buffer.from(file.rawPayload)).toEqual(bytes)

    const signed = await live.inject({ method: 'GET', url: `/api/v1/inspection-media/${media._id}/url`, headers: { authorization: `Bearer ${tech}` } })
    expect(signed.statusCode, signed.body).toBe(200)
    expect(signed.json().url).toContain('X-Amz-Signature=')
    expect(signed.json().expiresAt).toBeTypeOf('string')

    /* The local driver answers the same endpoint with the gated API path. */
    const local = await harness.app.inject({ method: 'GET', url: `/api/v1/inspection-media/${media._id}/url`, headers: { authorization: `Bearer ${tech}` } })
    expect(local.json()).toEqual({ url: `inspection-media/${media._id}/file`, expiresAt: null })
  })

  it('reports object storage in diagnostics', async () => {
    const manager = await harness.token('manager')
    const on = (await live.inject({ method: 'GET', url: '/api/v1/diagnostics/integrations', headers: { authorization: `Bearer ${manager}` } })).json()
    expect(on.integrations.find((i: { id: string }) => i.id === 'storage')).toMatchObject({ configured: true })
  })
})
