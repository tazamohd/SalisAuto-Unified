/** The roster says who is still here (RD6).
 *
 *  `technicians` has no status column of its own: a technician who has left
 *  is deleted from the roster. The one other state a member of staff has is
 *  the account they sign in with, and `technicians.user_id` is that link.
 *
 *  So the collection reads that account's status and presents `active`:
 *  true for a technician with no account of their own (they are on the
 *  roster and work), true for one whose account is active, and false for
 *  one whose account was disabled - somebody who has left. The appointment
 *  board's technician picker reads it, so a booking can only be given to
 *  somebody who is here.
 *
 *  The rule is the server's, because only the server knows what an account's
 *  status means. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { technicians, users } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

const ACTIVE = 'Roster Active'
const LEFT = 'Roster Left'
const NO_LOGIN = 'Roster No Login'

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  const activeUserId = ulid()
  const disabledUserId = ulid()
  await withAuthPlane(admin.db, async (tx) => {
    await tx.insert(users).values({
      id: activeUserId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      email: `roster-active.${activeUserId.toLowerCase()}@fixture.test`,
      name: ACTIVE,
      role: 'technician',
      status: 'active',
    })
    await tx.insert(users).values({
      id: disabledUserId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      email: `roster-left.${disabledUserId.toLowerCase()}@fixture.test`,
      name: LEFT,
      role: 'technician',
      status: 'disabled',
    })
    /* One roster row per case: an account that is active, an account that was
     *  disabled, and no account at all. */
    await tx.insert(technicians).values({
      id: ulid(),
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      name: ACTIVE,
      userId: activeUserId,
    })
    await tx.insert(technicians).values({
      id: ulid(),
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      name: LEFT,
      userId: disabledUserId,
    })
    await tx.insert(technicians).values({
      id: ulid(),
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      name: NO_LOGIN,
    })
  })
}, 180_000)

afterAll(async () => {
  await harness?.close()
})

describe('GET /technicians - who is still here', () => {
  it('marks the roster by the state of the account behind each row', async () => {
    const token = await harness.token('owner')
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/technicians?pageSize=200',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode, response.body).toBe(200)
    const rows = response.json().rows as { name: string; active?: boolean }[]
    const byName = new Map(rows.map((row) => [row.name, row]))

    /* The account is active: the technician is here. */
    expect(byName.get(ACTIVE)?.active).toBe(true)
    /* The account was disabled: somebody who has left. */
    expect(byName.get(LEFT)?.active).toBe(false)
    /* No account of their own, and on the roster: here as well. */
    expect(byName.get(NO_LOGIN)?.active).toBe(true)
  })

  it('never leaves the flag off, so a client can rely on it', async () => {
    const token = await harness.token('owner')
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/technicians?pageSize=200',
      headers: { authorization: `Bearer ${token}` },
    })

    const rows = response.json().rows as { active?: boolean }[]
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((row) => typeof row.active === 'boolean')).toBe(true)
  })
})
