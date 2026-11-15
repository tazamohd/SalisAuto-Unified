/** A signed access token stops working as soon as its account or tenant does. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { organizations, users } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function liveToken() {
  const userId = ulid()
  const token = await harness.token('owner', { sub: userId, name: 'Revocation fixture' })
  return { userId, token }
}

function me(token: string) {
  return harness.app.inject({
    method: 'GET',
    url: '/api/v1/auth/me',
    headers: { authorization: `Bearer ${token}` },
  })
}

async function expectRefused(token: string) {
  const response = await me(token)
  expect(response.statusCode, response.body).toBe(401)
  expect(response.json().error.code).toBe('unauthenticated')
}

describe('immediate access-token invalidation', () => {
  it('rejects a previously valid token immediately after its user is deleted', async () => {
    const { userId, token } = await liveToken()
    expect((await me(token)).statusCode).toBe(200)

    await withAuthPlane(harness.handle.db, (tx) =>
      tx.delete(users).where(and(eq(users.orgId, SEED.orgId), eq(users.id, userId))),
    )
    await expectRefused(token)
  })

  it('rejects a previously valid token immediately after its user is deactivated', async () => {
    const { userId, token } = await liveToken()
    expect((await me(token)).statusCode).toBe(200)

    await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .update(users)
        .set({ status: 'disabled' })
        .where(and(eq(users.orgId, SEED.orgId), eq(users.id, userId))),
    )
    await expectRefused(token)
  })

  it('rejects a previously valid token immediately after its tenant is suspended', async () => {
    const { token } = await liveToken()
    expect((await me(token)).statusCode).toBe(200)

    try {
      await withAuthPlane(harness.handle.db, (tx) =>
        tx.update(organizations).set({ status: 'suspended' }).where(eq(organizations.id, SEED.orgId)),
      )
      await expectRefused(token)
    } finally {
      await withAuthPlane(harness.handle.db, (tx) =>
        tx.update(organizations).set({ status: 'active' }).where(eq(organizations.id, SEED.orgId)),
      )
    }
  })
})
