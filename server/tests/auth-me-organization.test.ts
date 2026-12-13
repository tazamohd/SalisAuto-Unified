/** `GET /auth/me` → `organization`: the one organization an account belongs to.
 *
 *  An account belongs to exactly one organization (`users.org_id`) and a
 *  session is bound to it, so the organization selection screen
 *  (D-OrganizationSelection) shows the account's whole permitted membership —
 *  which is one — rather than offering a list nobody can switch between. This
 *  pins what the server says about it:
 *
 *    - the signed-in account's organization, by display name in both scripts;
 *    - a neighbouring tenant's account sees the neighbour's organization and
 *      never this one's;
 *    - a token whose organization claim and account disagree sees nothing: the
 *      account row is hidden by row-level security, so neither the user nor
 *      the organization is answered.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { users } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

type Json = Record<string, any>

async function get(url: string, bearer: string) {
  const response = await app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })
  let parsed: Json = {}
  try {
    parsed = response.json()
  } catch {
    parsed = {}
  }
  return { status: response.statusCode, body: parsed, text: response.body }
}

const OWNER_ACCOUNT = 'owner@salisauto.sa'

/** A signed-in session for a seeded account. The seed ships no password
 *  hashes on purpose, so the harness mints the token for the account's own
 *  row instead of going through the password. */
async function sessionFor(email: string): Promise<string> {
  const [row] = await harness.handle.db.transaction((tx) =>
    tx.execute(sql`select set_config('app.scope', 'platform', true)`).then(() =>
      tx.select({ id: users.id, orgId: users.orgId, branchId: users.branchId }).from(users).where(eq(users.email, email)).limit(1),
    ),
  )
  expect(row, email).toBeTruthy()
  return harness.token('owner', { orgId: row.orgId, branchId: row.branchId, sub: row.id })
}

/** An account row in an organization, written on the platform scope so the
 *  fixture can place one in the neighbour too. No credential: the token is
 *  minted for it by the harness. */
async function account(orgId: string, branchId: string, email: string): Promise<string> {
  const id = ulid()
  await harness.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.execute(
      sql`insert into users (id, org_id, branch_id, email, name, role, status, password_hash)
          values (${id}, ${orgId}, ${branchId}, ${email}, ${'Neighbour Owner'}, 'owner', 'active', 'not-a-real-hash')`,
    )
  })
  return id
}

describe('GET /auth/me · the account’s organization', () => {
  it('names the organization the signed-in account belongs to, in both scripts', async () => {
    const me = await get('/auth/me', await sessionFor(OWNER_ACCOUNT))
    expect(me.status, me.text).toBe(200)
    expect(me.body.organization).toEqual({ id: SEED.orgId, name: 'SALIS AUTO Riyadh', nameAr: null })
    /* The organization id on the answer is the one the session is bound to. */
    expect(me.body.organization.id).toBe(me.body.user.orgId)
  })

  it('answers a neighbouring tenant’s account with the neighbour’s organization, never this one’s', async () => {
    const neighbourUser = await account(SEED.otherOrgId, SEED.otherBranchId, `neighbour-${Date.now()}@example.sa`)
    const neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: neighbourUser })

    const me = await get('/auth/me', neighbour)
    expect(me.status, me.text).toBe(200)
    expect(me.body.organization).toEqual({ id: SEED.otherOrgId, name: 'Neighbouring Garage', nameAr: null })
    expect(me.text).not.toContain('SALIS AUTO Riyadh')
  })

  it('answers nothing when the token’s organization and its account disagree', async () => {
    const ours = await account(SEED.orgId, SEED.mainBranchId, `ours-${Date.now()}@example.sa`)
    /* The account is this tenant’s; the token claims the neighbour’s. Row-level
     * security hides the account under that claim, so there is no user to
     * answer for and no organization either. */
    const mismatched = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: ours })

    const me = await get('/auth/me', mismatched)
    expect(me.status, me.text).toBe(200)
    expect(me.body).toEqual({ user: null, entitlements: null, impersonation: null, organization: null })
    expect(me.text).not.toContain('SALIS AUTO Riyadh')
    expect(me.text).not.toContain('Neighbouring Garage')
  })
})
