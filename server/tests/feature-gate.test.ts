/** The feature gate — `registerFeatureGate` over `feature_flags` (drizzle/0089).
 *
 *  A feature a tenant has switched off is refused at the API, not just hidden
 *  in the sidebar. What this pins, in order: no row is *not configured* and
 *  passes; a stored `false` refuses with 403 and an enabled row passes; the
 *  refusal is scoped to the feature's own prefix; a soft-deleted row and a
 *  neighbouring organization's row change nothing; and `GET /feature-flags`
 *  reports the caller's own flags.
 *
 *  The customer-portal cases are the reason the gate reads the flag under the
 *  organization's context. A customer cannot read `feature_flags` themselves
 *  (RLS returns them nothing), so a gate that read as the caller would pass
 *  every customer through a switched-off portal. The "customer reads no
 *  flags" assertion and the "customer is refused" assertion are the pair that
 *  proves it: the first shows the caller cannot see the row, the second that
 *  the gate still acts on it.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { customers, featureFlags, users } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let admin: DbHandle
const ahmed = { customerId: '', userId: '' }

const asPlatform = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]) => withAuthPlane(admin.db, fn)

async function setFlag(
  featureKey: string,
  enabled: boolean,
  opts: { orgId?: string; deleted?: boolean } = {},
): Promise<void> {
  await asPlatform((tx) =>
    tx.insert(featureFlags).values({
      id: ulid(),
      orgId: opts.orgId ?? SEED.orgId,
      branchId: null,
      featureKey,
      enabled,
      source: 'override',
      ...(opts.deleted ? { deletedAt: new Date() } : {}),
    }),
  )
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  const [customer] = await asPlatform((tx) =>
    tx.select({ id: customers.id }).from(customers).where(eq(customers.name, 'Ahmed Al-Rashid')).limit(1),
  )
  const [login] = await asPlatform((tx) =>
    tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1),
  )
  ahmed.customerId = customer!.id
  ahmed.userId = login!.id
}, 120_000)

afterEach(async () => {
  await asPlatform((tx) => tx.delete(featureFlags))
})

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function get(url: string, bearer: string | null) {
  return harness.app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
  })
}

const asOwner = () => harness.token('owner')
const asAhmed = () =>
  harness.token('customer', { customerId: ahmed.customerId, sub: ahmed.userId, name: 'Ahmed Al-Rashid' })

const ASSISTANT = '/ai/assistant/threads'
const NETWORK = '/parts-network/requests'
const PORTAL = '/portal/customer/summary'

const REFUSAL = 'This feature is not enabled for your organization.'
const refusedByGate = (response: { statusCode: number; body: string }) =>
  response.statusCode === 403 && response.body.includes(REFUSAL)

describe('no row means not configured', () => {
  it('lets every gated feature through when the organization has no flags', async () => {
    expect((await get(ASSISTANT, await asOwner())).statusCode).toBe(200)
    expect((await get(NETWORK, await asOwner())).statusCode).toBe(200)
    expect((await get(PORTAL, await asAhmed())).statusCode).toBe(200)
  })

  it('lets an enabled flag through', async () => {
    await setFlag('aiChatbot', true)
    await setFlag('partsMarketplace', true)
    await setFlag('customerPortal', true)
    expect((await get(ASSISTANT, await asOwner())).statusCode).toBe(200)
    expect((await get(NETWORK, await asOwner())).statusCode).toBe(200)
    expect((await get(PORTAL, await asAhmed())).statusCode).toBe(200)
  })
})

describe('a switched-off feature is refused', () => {
  it('refuses the assistant for staff, naming the feature rather than the role', async () => {
    await setFlag('aiChatbot', false)
    const response = await get(ASSISTANT, await asOwner())
    expect(response.statusCode).toBe(403)
    expect(response.body).toContain(REFUSAL)
  })

  it('refuses the parts network', async () => {
    await setFlag('partsMarketplace', false)
    expect(refusedByGate(await get(NETWORK, await asOwner()))).toBe(true)
  })

  it('refuses the customer portal for a customer — who cannot read the flag themselves', async () => {
    await setFlag('customerPortal', false)

    // The caller sees nothing in the table…
    const own = await get('/feature-flags', await asAhmed())
    expect(own.statusCode).toBe(200)
    expect((own.json() as { flags: Record<string, boolean> }).flags).toEqual({})

    // …and the gate acts on it anyway.
    expect(refusedByGate(await get(PORTAL, await asAhmed()))).toBe(true)
  })

  it('refuses every path under the prefix, and nothing outside it', async () => {
    await setFlag('aiChatbot', false)
    const bearer = await asOwner()
    expect(refusedByGate(await get('/ai/assistant/threads?limit=5', bearer))).toBe(true)
    expect(refusedByGate(await get('/ai/assistant/threads/some-id', bearer))).toBe(true)
    // Other AI routes are a different feature surface and keep working.
    expect(refusedByGate(await get('/ai/templates', bearer))).toBe(false)
  })

  it('refuses only the feature that is off', async () => {
    await setFlag('aiChatbot', false)
    expect(refusedByGate(await get(ASSISTANT, await asOwner()))).toBe(true)
    expect(refusedByGate(await get(NETWORK, await asOwner()))).toBe(false)
    expect(refusedByGate(await get(PORTAL, await asAhmed()))).toBe(false)
  })
})

describe('what does not count', () => {
  it('ignores a soft-deleted flag', async () => {
    await setFlag('aiChatbot', false, { deleted: true })
    expect(refusedByGate(await get(ASSISTANT, await asOwner()))).toBe(false)
  })

  it('ignores another organization’s flag', async () => {
    await setFlag('aiChatbot', false, { orgId: SEED.otherOrgId })
    expect(refusedByGate(await get(ASSISTANT, await asOwner()))).toBe(false)
  })

  it('still answers an anonymous caller with 401, not the feature message', async () => {
    await setFlag('aiChatbot', false)
    const response = await get(ASSISTANT, null)
    expect(response.statusCode).toBe(401)
    expect(response.body).not.toContain(REFUSAL)
  })
})

describe('GET /feature-flags', () => {
  it('reports the caller’s own organization, only keys that have a row', async () => {
    await setFlag('aiChatbot', false)
    await setFlag('barcodeScanner', true)
    await setFlag('videoEstimates', false, { orgId: SEED.otherOrgId })
    const response = await get('/feature-flags', await asOwner())
    expect(response.statusCode).toBe(200)
    expect((response.json() as { flags: Record<string, boolean> }).flags).toEqual({
      aiChatbot: false,
      barcodeScanner: true,
    })
  })

  it('reports an empty map when nothing is configured', async () => {
    const response = await get('/feature-flags', await asOwner())
    expect((response.json() as { flags: Record<string, boolean> }).flags).toEqual({})
  })

  it('requires a session', async () => {
    expect((await get('/feature-flags', null)).statusCode).toBe(401)
  })
})
