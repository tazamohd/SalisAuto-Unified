/** Erasing the signature given when the car was handed back.
 *
 *  Unlike every other class, part of this one is a file, so clearing the row is
 *  only half the work. These run the real route against the real store: the
 *  image must be gone from storage, a store that is down must leave the file
 *  queued rather than forgotten, and an archive must keep the image it says it
 *  keeps. */
import { existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { ErasureRequestRow } from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import { customers, deliverySignoffs, jobCards, retentionErasures, retentionPolicies } from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { runRetentionTick } from '../src/jobs/retention'
import { purgeErasedFiles } from '../src/retention/erased-files'
import { createLocalMediaStore, type MediaStore } from '../src/storage/media'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let admin: DbHandle
let appDb: DbHandle
let store: MediaStore
let owner = ''

const principal = () => systemPrincipal(SEED.orgId, SEED.systemUserId)
const PNG = Buffer.from('a signature')

function call(method: 'GET' | 'POST', url: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${owner}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function givenJob(customerId: string): Promise<string> {
  const jobCardId = ulid()
  await withTenant(admin.db, principal(), async (tx) => {
    await tx.insert(customers).values({
      id: customerId, orgId: SEED.orgId, branchId: SEED.mainBranchId, name: 'Delivery Signer', phone: `+9665${customerId.slice(-8)}`,
    })
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, stage)
      values (${jobCardId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`DS${jobCardId.slice(-8)}`}, ${customerId}, 'Delivery Signer',
              'Toyota Camry', 'general', 'in_progress', 'delivery')`)
  })
  return jobCardId
}

async function upload(jobCardId: string) {
  const boundary = '----deliverySignatureErasure'
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/job-cards/${jobCardId}/delivery-signoff`,
    headers: { authorization: `Bearer ${owner}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
    payload: Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="s.png"\r\nContent-Type: image/png\r\n\r\n`),
      PNG,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]),
  })
}

async function signedDelivery() {
  const customerId = ulid()
  const jobCardId = await givenJob(customerId)
  const uploaded = await upload(jobCardId)
  expect(uploaded.statusCode, uploaded.body).toBe(201)
  const id = (uploaded.json() as { _id: string })._id
  return { customerId, jobCardId, id, storageKey: (await rowOf(id)).storageKey! }
}

async function rowOf(id: string) {
  const [row] = await withTenant(admin.db, principal(), (tx) =>
    tx.select().from(deliverySignoffs).where(eq(deliverySignoffs.id, id)),
  )
  return row!
}

async function erase(customerId: string) {
  const created = await call('POST', '/erasure-requests', {
    requesterName: 'Delivery Signer', requesterContact: 'signer@example.sa', channel: 'email', customerId,
  })
  expect(created.statusCode, created.body).toBe(201)
  const id = (created.json() as ErasureRequestRow)._id
  await call('POST', `/erasure-requests/${id}/verify-identity`, { note: 'Saw the national id in person.' })
  const executed = await call('POST', `/erasure-requests/${id}/execute`)
  expect(executed.statusCode, executed.body).toBe(200)
  return (executed.json().request as ErasureRequestRow).items.find((item) => item.dataClass === 'delivery_signature')!
}

const fileExists = (key: string) =>
  store.read(key, SEED.orgId).then(
    (stream) => (stream.destroy(), true),
    () => false,
  )

const brokenStore = (): MediaStore => ({
  ...store,
  purge: async () => {
    throw new Error('storage is down')
  },
})

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  appDb = createDb(harness.env.DATABASE_URL, 3)
  store = createLocalMediaStore(harness.env.MEDIA_STORAGE_DIR)
  owner = await harness.token('owner')
}, 120_000)

beforeEach(async () => {
  await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
})

afterAll(async () => {
  await appDb?.close()
  await admin?.close()
  await harness?.close()
})

describe('erasing a delivery signature', () => {
  it('removes the name and the image, keeps the hand-over record, and says so the second time', async () => {
    const signed = await signedDelivery()
    expect(await fileExists(signed.storageKey)).toBe(true)

    expect(await erase(signed.customerId)).toMatchObject({ outcome: 'erased', rowsAffected: 1 })

    const row = await rowOf(signed.id)
    expect(row).toMatchObject({ signedByName: 'Erased customer', storageKey: null, signaturePurgeKey: null })
    expect(row.agreedAt).toBeInstanceOf(Date)
    expect(await fileExists(signed.storageKey)).toBe(false)

    expect((await call('GET', `/delivery-signoffs/${signed.id}/signature`)).statusCode).toBe(404)
    const presented = await call('GET', `/delivery-signoffs/${signed.id}`)
    expect(presented.json()).toMatchObject({ signedByName: 'Erased customer', url: null })
    expect(presented.body).not.toContain(signed.storageKey)

    expect(await erase(signed.customerId)).toMatchObject({ outcome: 'already_erased', rowsAffected: 0 })
  })

  it('reaches a signature whose card and sign-off were both deleted', async () => {
    const signed = await signedDelivery()
    await withTenant(admin.db, principal(), async (tx) => {
      await tx.update(jobCards).set({ deletedAt: new Date() }).where(eq(jobCards.id, signed.jobCardId))
      await tx.update(deliverySignoffs).set({ deletedAt: new Date() }).where(eq(deliverySignoffs.id, signed.id))
    })
    expect((await erase(signed.customerId)).outcome).toBe('erased')
    expect(await fileExists(signed.storageKey)).toBe(false)
  })

  it('leaves another customer’s signature alone', async () => {
    const other = await signedDelivery()
    await erase((await signedDelivery()).customerId)
    expect(await rowOf(other.id)).toMatchObject({ signedByName: 'Delivery Signer', storageKey: other.storageKey })
    expect(await fileExists(other.storageKey)).toBe(true)
  })

  it('keeps a file queued while storage is down, and the nightly job deletes it with no policy set', async () => {
    const signed = await signedDelivery()
    /* The state an erasure leaves when the store refuses: not served, queued. */
    await withTenant(admin.db, principal(), (tx) =>
      tx
        .update(deliverySignoffs)
        .set({ storageKey: null, signaturePurgeKey: signed.storageKey })
        .where(eq(deliverySignoffs.id, signed.id)),
    )
    const refused = await purgeErasedFiles({ db: appDb.db, principal: principal(), mediaStore: brokenStore() })
    expect(refused).toEqual({ purged: 0, pending: 1 })
    expect((await rowOf(signed.id)).signaturePurgeKey).toBe(signed.storageKey)

    await runRetentionTick({ db: appDb.db, log: harness.app.log, mediaStore: store })
    expect((await rowOf(signed.id)).signaturePurgeKey).toBeNull()
    expect(await fileExists(signed.storageKey)).toBe(false)
  })

  it('archives by keeping the image and its key in the ledger, no longer served', async () => {
    const signed = await signedDelivery()
    await withTenant(admin.db, principal(), async (tx) => {
      await tx.execute(sql`update delivery_signoffs set agreed_at = now() - interval '5 years' where id = ${signed.id}`)
      await tx.insert(retentionPolicies).values({
        id: ulid(), orgId: SEED.orgId, branchId: null, dataClass: 'delivery_signature', retentionMonths: 24,
        action: 'archive', enabled: true, counselConfirmedAt: new Date(), counselConfirmedBy: SEED.systemUserId,
      })
    })
    await runRetentionTick({ db: appDb.db, log: harness.app.log, mediaStore: store })

    expect(await rowOf(signed.id)).toMatchObject({
      signedByName: 'Erased customer', storageKey: null, signaturePurgeKey: null, signatureArchiveKey: signed.storageKey,
    })
    expect(await fileExists(signed.storageKey)).toBe(true)
    const [entry] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(retentionErasures).where(eq(retentionErasures.sourceId, signed.id)),
    )
    expect(entry!.snapshot).toMatchObject({ storageKey: signed.storageKey, signedByName: 'Delivery Signer' })

    /* The customer then asks to be erased: an archive does not outlive that. */
    expect(await erase(signed.customerId)).toMatchObject({ outcome: 'erased', rowsAffected: 1 })
    expect(await fileExists(signed.storageKey)).toBe(false)
    expect(await erase(signed.customerId)).toMatchObject({ outcome: 'already_erased', rowsAffected: 0 })
  })

  it('stops asking a store that keeps refusing, and leaves every file queued', async () => {
    const signed = [await signedDelivery(), await signedDelivery(), await signedDelivery(), await signedDelivery()]
    for (const { id, storageKey } of signed) {
      await withTenant(admin.db, principal(), (tx) =>
        tx.update(deliverySignoffs).set({ storageKey: null, signaturePurgeKey: storageKey }).where(eq(deliverySignoffs.id, id)),
      )
    }
    let asked = 0
    const down: MediaStore = { ...store, purge: async () => { asked += 1; throw new Error('storage is down') } }
    const result = await purgeErasedFiles({ db: appDb.db, principal: principal(), mediaStore: down })
    expect(result).toEqual({ purged: 0, pending: 4 })
    expect(asked).toBe(3)

    /* One customer's request deletes that customer's file and no other. */
    expect(
      await purgeErasedFiles({ db: appDb.db, principal: principal(), mediaStore: store, customerId: signed[0]!.customerId }),
    ).toEqual({ purged: 1, pending: 0 })
    expect(await fileExists(signed[1]!.storageKey)).toBe(true)
    await purgeErasedFiles({ db: appDb.db, principal: principal(), mediaStore: store })
  })

  it('files a signature under the erased name when the erasure holds the card first', async () => {
    const customerId = ulid()
    const jobCardId = await givenJob(customerId)
    let release = () => {}
    const held = new Promise<void>((done) => { release = done })
    let locked = () => {}
    const hasLock = new Promise<void>((done) => { locked = done })
    const erasing = withTenant(admin.db, principal(), async (tx) => {
      await tx.execute(sql`select id from job_cards where id = ${jobCardId} for no key update`)
      locked()
      await held
      await tx.update(jobCards).set({ customerName: 'Erased customer' }).where(eq(jobCards.id, jobCardId))
    })
    await hasLock
    const signing = upload(jobCardId)
    await new Promise((done) => setTimeout(done, 300))
    release()
    await erasing
    expect((await signing).json()).toMatchObject({ signedByName: 'Erased customer' })
  })

  it('leaves no file behind when the sign-off itself does not commit', async () => {
    const jobCardId = await givenJob(ulid())
    const dir = resolve(import.meta.dirname, '..', harness.env.MEDIA_STORAGE_DIR, SEED.orgId)
    const before = existsSync(dir) ? readdirSync(dir).length : 0
    await withTenant(admin.db, principal(), (tx) =>
      tx.execute(sql.raw(`alter table delivery_signoffs add constraint test_refuse check (job_card_id <> '${jobCardId}')`)),
    )
    try {
      expect((await upload(jobCardId)).statusCode).toBeGreaterThanOrEqual(400)
    } finally {
      await withTenant(admin.db, principal(), (tx) =>
        tx.execute(sql`alter table delivery_signoffs drop constraint test_refuse`),
      )
    }
    expect(existsSync(dir) ? readdirSync(dir).length : 0).toBe(before)
  })
})
