/** The feature-flag admin surface — `/admin/feature-flags` over `feature_flags`
 *  (drizzle/0089), the writer the gate and the sidebar were waiting for.
 *
 *  What this pins: the static `admin` matrix decides who may read, write and
 *  delete (a manager reads, an advisor does neither); `PUT` creates then
 *  updates the same row as an `override`, and a toggle keeps the feature's
 *  config; a write is enforced by the gate on the very next request, with no
 *  cache in between; `DELETE` returns a feature to *not configured* rather
 *  than to off; keys that are not keys are refused; another organization's
 *  flag is neither listed nor touched; and every write leaves an audit row.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { auditLog, featureFlags, organizations } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let admin: DbHandle
let otherOrgId = ''

const asPlatform = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]) => withAuthPlane(admin.db, fn)

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  const [other] = await asPlatform((tx) =>
    tx.select({ id: organizations.id }).from(organizations).where(eq(organizations.id, SEED.otherOrgId)).limit(1),
  )
  otherOrgId = other!.id
}, 120_000)

afterEach(async () => {
  await asPlatform((tx) => tx.delete(featureFlags))
})

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

async function call(method: 'GET' | 'PUT' | 'DELETE', url: string, role: Parameters<Harness['token']>[0], payload?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${await harness.token(role)}` },
    ...(payload === undefined ? {} : { payload: payload as object }),
  })
}

const liveRows = (orgId: string = SEED.orgId) =>
  asPlatform((tx) =>
    tx
      .select()
      .from(featureFlags)
      .where(and(eq(featureFlags.orgId, orgId), isNull(featureFlags.deletedAt))),
  )

const lastAudit = async (entity: string) => {
  const [row] = await asPlatform((tx) =>
    tx.select().from(auditLog).where(eq(auditLog.entity, entity)).orderBy(desc(auditLog.id)).limit(1),
  )
  return row
}

describe('who may use it', () => {
  it('lets a manager read the flags but not write or delete them', async () => {
    expect((await call('GET', '/admin/feature-flags', 'manager')).statusCode).toBe(200)
    expect((await call('PUT', '/admin/feature-flags/aiChatbot', 'manager', { enabled: false })).statusCode).toBe(403)
    expect((await call('DELETE', '/admin/feature-flags/aiChatbot', 'manager')).statusCode).toBe(403)
    expect(await liveRows()).toEqual([])
  })

  it('refuses a role with no admin authority at all', async () => {
    expect((await call('GET', '/admin/feature-flags', 'advisor')).statusCode).toBe(403)
    expect((await call('PUT', '/admin/feature-flags/aiChatbot', 'advisor', { enabled: false })).statusCode).toBe(403)
  })
})

describe('writing a flag', () => {
  it('creates it as an override, then updates the same row', async () => {
    const created = await call('PUT', '/admin/feature-flags/aiChatbot', 'owner', { enabled: false })
    expect(created.statusCode, created.body).toBe(201)
    expect(created.json()).toEqual({ featureKey: 'aiChatbot', enabled: false, source: 'override' })

    const updated = await call('PUT', '/admin/feature-flags/aiChatbot', 'owner', { enabled: true })
    expect(updated.statusCode, updated.body).toBe(200)

    const rows = await liveRows()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ featureKey: 'aiChatbot', enabled: true, source: 'override', branchId: null })
  })

  it('takes over a flag a plan implied, and says so', async () => {
    await asPlatform((tx) =>
      tx.insert(featureFlags).values({
        id: ulid(), orgId: SEED.orgId, branchId: null, featureKey: 'partsMarketplace', enabled: true, source: 'plan',
      }),
    )
    await call('PUT', '/admin/feature-flags/partsMarketplace', 'owner', { enabled: false })
    expect((await liveRows())[0]).toMatchObject({ enabled: false, source: 'override' })
  })

  it('keeps a feature\'s config through a toggle, and replaces it only when sent', async () => {
    await call('PUT', '/admin/feature-flags/partsMarketplace', 'owner', { enabled: true, config: { catalogues: ['a'] } })
    await call('PUT', '/admin/feature-flags/partsMarketplace', 'owner', { enabled: false })
    expect((await liveRows())[0]!.config).toEqual({ catalogues: ['a'] })

    await call('PUT', '/admin/feature-flags/partsMarketplace', 'owner', { enabled: false, config: null })
    expect((await liveRows())[0]!.config).toBeNull()
  })

  it('shows up in the list, and in the client\'s own read', async () => {
    await call('PUT', '/admin/feature-flags/aiChatbot', 'owner', { enabled: false })
    const list = (await call('GET', '/admin/feature-flags', 'owner')).json() as { flags: { featureKey: string; enabled: boolean; source: string }[] }
    expect(list.flags).toMatchObject([{ featureKey: 'aiChatbot', enabled: false, source: 'override' }])
    expect((await call('GET', '/feature-flags', 'advisor')).json()).toEqual({ flags: { aiChatbot: false } })
  })

  it('writes an audit row naming the before and after', async () => {
    await call('PUT', '/admin/feature-flags/aiChatbot', 'owner', { enabled: true })
    await call('PUT', '/admin/feature-flags/aiChatbot', 'owner', { enabled: false })
    const audit = await lastAudit('feature_flag')
    expect(audit).toMatchObject({ action: 'update' })
    expect(audit!.before).toMatchObject({ enabled: true })
    expect(audit!.after).toMatchObject({ enabled: false, featureKey: 'aiChatbot' })
  })
})

describe('the gate sees a write at once', () => {
  it('refuses the assistant after the flag goes off and lets it through when deleted', async () => {
    const assistant = () => call('GET', '/ai/assistant/threads', 'owner')
    expect((await assistant()).statusCode).not.toBe(403)

    await call('PUT', '/admin/feature-flags/aiChatbot', 'owner', { enabled: false })
    expect((await assistant()).statusCode).toBe(403)

    // Removing the flag is "not configured", which passes — it is not "off".
    expect((await call('DELETE', '/admin/feature-flags/aiChatbot', 'owner')).statusCode).toBe(204)
    expect((await assistant()).statusCode).not.toBe(403)
  })
})

describe('deleting a flag', () => {
  it('is a soft delete that frees the key for a new row, and is audited', async () => {
    await call('PUT', '/admin/feature-flags/aiChatbot', 'owner', { enabled: false })
    expect((await call('DELETE', '/admin/feature-flags/aiChatbot', 'owner')).statusCode).toBe(204)
    expect(await liveRows()).toEqual([])
    expect((await lastAudit('feature_flag'))).toMatchObject({ action: 'delete' })

    expect((await call('PUT', '/admin/feature-flags/aiChatbot', 'owner', { enabled: true })).statusCode).toBe(201)
  })

  it('is 404 for a flag that is not there', async () => {
    expect((await call('DELETE', '/admin/feature-flags/aiChatbot', 'owner')).statusCode).toBe(404)
  })
})

describe('what it refuses', () => {
  it.each([['bad key', 'has%20space'], ['leading digit', '1abc'], ['too long', 'a'.repeat(65)]])(
    'a %s',
    async (_name, key) => {
      expect((await call('PUT', `/admin/feature-flags/${key}`, 'owner', { enabled: true })).statusCode).toBe(400)
    },
  )

  it.each([[{}], [{ enabled: 'yes' }], [{ enabled: true, config: 'x' }]])('the body %j', async (body) => {
    expect((await call('PUT', '/admin/feature-flags/aiChatbot', 'owner', body)).statusCode).toBe(400)
  })
})

describe('tenancy', () => {
  it('neither lists nor touches another organization\'s flag', async () => {
    await asPlatform((tx) =>
      tx.insert(featureFlags).values({
        id: ulid(), orgId: otherOrgId, branchId: null, featureKey: 'aiChatbot', enabled: false, source: 'override',
      }),
    )
    expect(((await call('GET', '/admin/feature-flags', 'owner')).json() as { flags: unknown[] }).flags).toEqual([])
    expect((await call('DELETE', '/admin/feature-flags/aiChatbot', 'owner')).statusCode).toBe(404)

    await call('PUT', '/admin/feature-flags/aiChatbot', 'owner', { enabled: true })
    expect((await liveRows(otherOrgId))[0]).toMatchObject({ enabled: false })
  })
})
