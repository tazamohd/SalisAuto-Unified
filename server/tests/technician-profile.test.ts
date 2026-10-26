/** `GET/PATCH /technician-profile/me` (BLK-013, pack T).
 *
 *  The route has no id in its path — the row is always the caller's own — so
 *  the things worth proving are: the whitelist is the boundary (any other key
 *  is a 400, not a silent drop), the row is invisible to another technician at
 *  the database (r_own), a customer is refused, an unlinked account is told it
 *  is unlinked, and every save is audited.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { DbHandle } from '../src/db/client'
import { auditLog } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

type Tx = Parameters<Parameters<DbHandle['db']['transaction']>[0]>[0]

async function asContext<T>(
  context: { scope: string; userId: string; branchId?: string },
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(sql`
      select set_config('app.org_id', ${SEED.orgId}, true),
             set_config('app.branch_id', ${context.branchId ?? ''}, true),
             set_config('app.scope', ${context.scope}, true),
             set_config('app.user_id', ${context.userId}, true)
    `)
    return fn(tx)
  })
}

async function linkedTech(name: string) {
  const id = ulid()
  const sub = ulid()
  await asContext({ scope: 'all', userId: SEED.systemUserId }, async (tx) => {
    /* The login this technician is linked to. `technicians.user_id` is a
     * composite, tenant-scoped foreign key since 0138, so the link has to
     * name a real user of this organization — which is the point of
     * "linked": the own-scope policy resolves through this column. */
    await tx.execute(sql`
      insert into users (id, org_id, email, name, role)
      values (${sub}, ${SEED.orgId}, ${`tech.${sub.toLowerCase()}@example.sa`}, ${name}, 'technician')
      on conflict do nothing
    `)
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, specialty, rating, active_jobs, user_id)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${name}, 'Electrical', 4.5, 2, ${sub})
    `)
  })
  const token = await harness.token('technician', { sub, name })
  return { id, sub, token }
}

function call(method: 'GET' | 'PATCH', token: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: '/api/v1/technician-profile/me',
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

let A: Awaited<ReturnType<typeof linkedTech>>
let B: Awaited<ReturnType<typeof linkedTech>>

beforeAll(async () => {
  harness = await startHarness()
  A = await linkedTech('Profile Tech A')
  B = await linkedTech('Profile Tech B')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('technician profile · self-service', () => {
  it('reads the linked technician, with no profile yet', async () => {
    const response = await call('GET', A.token)
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json()).toEqual({
      linked: true,
      technician: { id: A.id, name: 'Profile Tech A', specialty: 'Electrical', rating: 4.5, activeJobs: 2 },
      profile: null,
    })
  })

  it('saves the whitelisted fields and audits the save', async () => {
    const response = await call('PATCH', A.token, {
      phone: '+966 55 210 4471',
      emergencyContactName: 'Huda Al-Harbi',
      emergencyContactPhone: '0551112222',
    })
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json()).toMatchObject({
      phone: '+966 55 210 4471',
      emergencyContactName: 'Huda Al-Harbi',
      emergencyContactPhone: '0551112222',
    })

    const partial = await call('PATCH', A.token, { emergencyContactName: null })
    expect(partial.statusCode, partial.body).toBe(200)
    expect(partial.json()).toMatchObject({ phone: '+966 55 210 4471', emergencyContactName: null })

    const read = await call('GET', A.token)
    expect(read.json().profile).toMatchObject({ phone: '+966 55 210 4471', emergencyContactPhone: '0551112222' })

    const audits = await asContext({ scope: 'all', userId: SEED.systemUserId }, (tx) =>
      tx
        .select()
        .from(auditLog)
        .where(and(eq(auditLog.entity, 'technician_profile'), eq(auditLog.actorId, A.sub))),
    )
    expect(audits).toHaveLength(2)
    expect(audits.every((a) => a.action === 'update')).toBe(true)
  })

  for (const key of ['name', 'specialty', 'rating', 'branchId', 'userId', 'technicianId']) {
    it(`refuses a body naming ${key}`, async () => {
      const response = await call('PATCH', A.token, { [key]: key === 'rating' ? 5 : 'x' })
      expect(response.statusCode, response.body).toBe(400)
    })
  }

  it('leaves the roster row untouched', async () => {
    const [row] = (await asContext({ scope: 'all', userId: SEED.systemUserId }, (tx) =>
      tx.execute(sql`select name, specialty, rating from technicians where id = ${A.id}`),
    )) as unknown as Array<{ name: string; specialty: string; rating: number }>
    expect(row).toMatchObject({ name: 'Profile Tech A', specialty: 'Electrical' })
    expect(Number(row!.rating)).toBe(4.5)
  })
})

describe('technician profile · isolation and refusal', () => {
  it("does not show one technician another's profile, at the route or the database", async () => {
    const response = await call('GET', B.token)
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json().technician.id).toBe(B.id)
    expect(response.json().profile).toBeNull()

    const visible = (await asContext(
      { scope: 'own', userId: B.sub, branchId: SEED.mainBranchId },
      (tx) => tx.execute(sql`select id from technician_profiles where technician_id = ${A.id}`),
    )) as unknown as unknown[]
    expect(visible).toHaveLength(0)
  })

  it('refuses a customer', async () => {
    const customer = await harness.token('customer')
    expect((await call('GET', customer)).statusCode).toBe(403)
    expect((await call('PATCH', customer, { phone: '0550000000' })).statusCode).toBe(403)
  })

  it('tells an unlinked account it is unlinked', async () => {
    const stranger = await harness.token('technician', { sub: ulid() })
    const read = await call('GET', stranger)
    expect(read.statusCode, read.body).toBe(200)
    expect(read.json()).toEqual({ linked: false, technician: null, profile: null })
    const write = await call('PATCH', stranger, { phone: '0550000000' })
    expect(write.statusCode, write.body).toBe(422)
    expect(write.json().error.field).toBe('technician')
  })
})
