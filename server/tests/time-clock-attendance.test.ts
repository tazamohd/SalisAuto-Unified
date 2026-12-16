/** CC-05 attendance: location at punch and device biometric verification.
 *
 *  These four cases are the brief's done-when list, exercised through the real
 *  routes against a real PostgreSQL (the harness rebuilds the database from the
 *  committed migrations):
 *
 *  - inside the geofence → 201, `locationStatus: 'inside'`, no approval owed;
 *  - outside the geofence → needs a reason; with one it is 201, `outside` and
 *    `approvalStatus: 'pending'`;
 *  - outside without a reason → 422 naming `outsideReason`;
 *  - no location when the garage requires it → 422 naming `location`;
 *  - failed device verification when the garage requires it → 422 naming
 *    `biometric`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import type { DbHandle } from '../src/db/client'
import { branches } from '../src/db/schema'
import { insertUser, SEED, startHarness, type Harness } from './harness'

let harness: Harness

type Tx = Parameters<Parameters<DbHandle['db']['transaction']>[0]>[0]

async function asOrg<T>(orgId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

interface Tech {
  id: string
  sub: string
  token: string
}

async function newTech(name: string, options: { role?: RoleId; orgId?: string; branchId?: string } = {}): Promise<Tech> {
  const id = ulid()
  const sub = ulid()
  const orgId = options.orgId ?? SEED.orgId
  const branchId = options.branchId ?? SEED.mainBranchId
  await asOrg(orgId, async (tx) => {
    /* `technicians_user_fk` (0142) is composite and tenant-scoped, so the
     * principal this technician is has to exist as a row first. */
    await insertUser(tx, { id: sub, orgId, branchId, role: options.role ?? 'technician', name })
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${id}, ${orgId}, ${branchId}, ${name}, ${sub})
    `)
  })
  const token = await harness.token(options.role ?? 'technician', { sub, orgId, branchId, name })
  return { id, sub, token }
}

async function configureBranch(patch: Record<string, unknown>) {
  await asOrg(SEED.orgId, (tx) => tx.update(branches).set(patch as never).where(eq(branches.id, SEED.mainBranchId)))
}

function call(method: 'POST', url: string, token: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

/** Riyadh city centre, in micro-degrees. */
const CENTRE = { geofenceLatMicro: 24_713_600, geofenceLngMicro: 46_675_300, geofenceRadiusM: 150 }

beforeAll(async () => {
  /* The punch challenge/verify path refuses with 503 while WebAuthn is
   * unconfigured; give it a plausible local relying party so the refusal under
   * test is the failed assertion, not the missing provider. */
  process.env.WEBAUTHN_RP_ID = 'localhost'
  process.env.WEBAUTHN_ORIGIN = 'http://localhost:5173'
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('attendance location at punch', () => {
  it('accepts a punch inside the geofence', async () => {
    await configureBranch({ ...CENTRE, requireLocation: true, requireBiometric: false })
    const tech = await newTech('Inside Tech')
    const response = await call('POST', '/time-clock/clock-in', tech.token, {
      location: { latMicro: 24_713_600, lngMicro: 46_675_300, accuracyM: 10 },
    })
    expect(response.statusCode, response.body).toBe(201)
    const entry = response.json()
    expect(entry.locationStatus).toBe('inside')
    expect(entry.approvalStatus).toBe('none')
    expect(entry.latMicro).toBe(24_713_600)
    expect(entry.lngMicro).toBe(46_675_300)
  })

  it('records an outside punch with a reason as pending approval', async () => {
    await configureBranch({ ...CENTRE, requireLocation: true, requireBiometric: false })
    const tech = await newTech('Outside Tech')
    const response = await call('POST', '/time-clock/clock-in', tech.token, {
      location: { latMicro: 24_000_000, lngMicro: 46_000_000, accuracyM: 20 },
      outsideReason: 'Roadside assistance call',
    })
    expect(response.statusCode, response.body).toBe(201)
    const entry = response.json()
    expect(entry.locationStatus).toBe('outside')
    expect(entry.outsideReason).toBe('Roadside assistance call')
    expect(entry.approvalStatus).toBe('pending')
  })

  it('refuses an outside punch without a reason', async () => {
    await configureBranch({ ...CENTRE, requireLocation: true, requireBiometric: false })
    const tech = await newTech('Outside No Reason Tech')
    const response = await call('POST', '/time-clock/clock-in', tech.token, {
      location: { latMicro: 24_000_000, lngMicro: 46_000_000, accuracyM: 20 },
    })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.field).toBe('outsideReason')
  })

  it('refuses a punch with no location when the garage requires it', async () => {
    await configureBranch({ ...CENTRE, requireLocation: true, requireBiometric: false })
    const tech = await newTech('No Location Tech')
    const response = await call('POST', '/time-clock/clock-in', tech.token, { note: 'no fix' })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.field).toBe('location')
  })
})

describe('POST /time-clock/entries/:id/location-approval', () => {
  const decide = (id: string, token: string, body: unknown) =>
    call('POST', '/time-clock/entries/:id/location-approval'.replace(':id', id), token, body)

  async function punch(name: string, location: Record<string, number>, role: RoleId = 'technician') {
    await configureBranch({ ...CENTRE, requireLocation: true, requireBiometric: false })
    const person = await newTech(name, { role })
    const response = await call('POST', '/time-clock/clock-in', person.token, { location, outsideReason: 'Roadside recovery' })
    expect(response.statusCode, response.body).toBe(201)
    return { person, id: response.json()._id as string }
  }
  const OUTSIDE = { latMicro: 24_000_000, lngMicro: 46_000_000, accuracyM: 20 }
  const INSIDE = { latMicro: 24_713_600, lngMicro: 46_675_300, accuracyM: 10 }

  it('lets a manager decide an outside punch once, with a reason when it is refused', async () => {
    const manager = await harness.token('manager')
    const { person, id } = await punch('Approval Tech', OUTSIDE)
    expect((await decide(id, person.token, { approved: true })).statusCode).toBe(403)
    expect((await decide(id, manager, { approved: false })).statusCode).toBe(400)
    const approved = await decide(id, manager, { approved: true })
    expect(approved.statusCode, approved.body).toBe(200)
    expect(approved.json().approvalStatus).toBe('approved')
    expect((await decide(id, manager, { approved: true })).statusCode).toBe(409)

    const second = await punch('Refusal Tech', OUTSIDE)
    const refused = await decide(second.id, manager, { approved: false, reason: 'Not on a job that day' })
    expect(refused.statusCode, refused.body).toBe(200)
    expect(refused.json().approvalStatus).toBe('rejected')
  })

  it('refuses a punch that needed no approval, and a manager deciding their own', async () => {
    const manager = await harness.token('manager')
    const inside = await punch('No Approval Tech', INSIDE)
    expect((await decide(inside.id, manager, { approved: true })).statusCode).toBe(409)
    const own = await punch('Punching Manager', OUTSIDE, 'manager')
    expect((await decide(own.id, own.person.token, { approved: true })).statusCode).toBe(403)
    const foreign = await harness.token('manager', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await decide(own.id, foreign, { approved: true })).statusCode).toBe(404)
  })
})

describe('device biometric at punch', () => {
  it('refuses a punch whose device verification fails', async () => {
    await configureBranch({ requireLocation: false, requireBiometric: true })
    const tech = await newTech('Biometric Tech')
    const response = await call('POST', '/time-clock/clock-in', tech.token, {
      biometric: { challengeId: 'x'.repeat(20), response: {} },
    })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.field).toBe('biometric')
  })
})
