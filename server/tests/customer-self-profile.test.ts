/** The customer app's own account: `/portal/customer/profile` with the number,
 *  branch and self-editable fields (D-CustomerApp.Profile), and the erasure
 *  request the same screen files — `/customer-app/erasure-requests`.
 *
 *  What this file pins:
 *
 *  1. The account section reads the caller's own record — the number, the
 *     branch they belong to, name, phone, email — and the PATCH writes name,
 *     phone and email to that record, never to anybody else's.
 *  2. "Delete account" in the app lands in the existing erasure flow: one
 *     POST, subject stamped from the principal, `identity_pending` at start,
 *     nothing erased from the client — and the staff queue can then see the
 *     request the customer filed, which the customer themselves cannot
 *     (0169's `r_self_file` widens INSERT and nothing else).
 *  3. The bare-select proof, the same shape the portal suites use: what a
 *     customer's principal sees of `erasure_requests` under RLS is nothing,
 *     so "request submitted" is all the app can honestly say.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { branches, customers, erasureRequests, users } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

const ahmed = { customerId: '', userId: '' }
let ownerUserId = ''
let mainBranchName = ''

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  const [customer] = await asPlatform((tx) =>
    tx.select({ id: customers.id }).from(customers)
      .where(and(eq(customers.orgId, SEED.orgId), eq(customers.name, 'Ahmed Al-Rashid'))).limit(1),
  )
  if (!customer) throw new Error('no seeded customer Ahmed Al-Rashid')
  ahmed.customerId = customer.id

  const [login] = await asPlatform((tx) =>
    tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1),
  )
  ahmed.userId = login!.id

  const [owner] = await asPlatform((tx) =>
    tx.select({ id: users.id }).from(users).where(eq(users.email, 'owner@salisauto.sa')).limit(1),
  )
  ownerUserId = owner!.id

  const [branch] = await asPlatform((tx) =>
    tx.select({ name: branches.name }).from(branches).where(eq(branches.id, SEED.mainBranchId)).limit(1),
  )
  mainBranchName = branch!.name
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const asAhmed = () => harness.token('customer', { customerId: ahmed.customerId, sub: ahmed.userId, name: 'Ahmed Al-Rashid' })
const asOwner = () => harness.token('owner', { sub: ownerUserId })

function selfPrincipal(): Principal {
  return {
    userId: ahmed.userId,
    orgId: SEED.orgId,
    branchId: SEED.mainBranchId,
    role: 'customer',
    scope: 'self',
    customerId: ahmed.customerId,
  }
}

describe('the account section (GET /portal/customer/profile)', () => {
  it("reads the caller's own record: number, name, mobile, email and the branch they belong to", async () => {
    const body = (await call('GET', '/portal/customer/profile', await asAhmed())).json() as {
      customer: { id: string; customerNumber: string; name: string; phone: string; email: string | null; branchName: string | null } | null
    }
    expect(body.customer).not.toBeNull()
    expect(body.customer!.id).toBe(ahmed.customerId)
    /* The record's own identifier is the customer number; there is no separate
     * code column, and the documents cite this id. */
    expect(body.customer!.customerNumber).toBe(ahmed.customerId)
    expect(body.customer!.name).toBe('Ahmed Al-Rashid')
    expect(body.customer!.phone).toBeTruthy()
    expect(body.customer!.branchName).toBe(mainBranchName)
  })
})

describe('editing the account (PATCH /portal/customer/profile)', () => {
  it("writes name, phone and email to the caller's own record and nothing to anybody else's", async () => {
    const response = await call('PATCH', '/portal/customer/profile', await asAhmed(), {
      name: 'Ahmed A. Al-Rashid',
      phone: '+966 55 210 4471',
      email: 'ahmed.rashid@example.sa',
    })
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as { customer: { name: string; phone: string; email: string; customerNumber: string } }
    expect(body.customer).toMatchObject({
      name: 'Ahmed A. Al-Rashid',
      phone: '+966 55 210 4471',
      email: 'ahmed.rashid@example.sa',
      customerNumber: ahmed.customerId,
    })

    const [row] = await asPlatform((tx) =>
      tx.select({ name: customers.name, phone: customers.phone, email: customers.email }).from(customers)
        .where(eq(customers.id, ahmed.customerId)),
    )
    /* Stored in E.164 since drizzle/0183. */
    expect(row).toMatchObject({ name: 'Ahmed A. Al-Rashid', phone: '+966552104471', email: 'ahmed.rashid@example.sa' })
  })

  it('refuses a nonsense phone, a blank name and a body naming another customer', async () => {
    const bearer = await asAhmed()
    expect((await call('PATCH', '/portal/customer/profile', bearer, { phone: 'call me' })).statusCode).toBe(400)
    expect((await call('PATCH', '/portal/customer/profile', bearer, { name: '   ' })).statusCode).toBe(400)
    expect((await call('PATCH', '/portal/customer/profile', bearer, { email: 'not-an-email' })).statusCode).toBe(400)
    expect((await call('PATCH', '/portal/customer/profile', bearer, { customerId: ahmed.customerId, name: 'X' })).statusCode).toBe(400)
  })
})

describe('delete account through the erasure flow (POST /customer-app/erasure-requests)', () => {
  it('files a request naming the signed-in customer, identity pending, and erases nothing', async () => {
    const response = await call('POST', '/customer-app/erasure-requests', await asAhmed(), {
      note: 'Please remove my account and data.',
    })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as { id: string; status: string; receivedAt: string }
    expect(body.status).toBe('identity_pending')
    expect(body.receivedAt).toBeTruthy()

    /* The queue sees what the person filed: the subject resolved from the
     * record, the contact stamped from it, the channel the contract calls a
     * portal filing. */
    const [row] = await asPlatform((tx) =>
      tx.select().from(erasureRequests).where(eq(erasureRequests.id, body.id)),
    )
    expect(row).toMatchObject({
      orgId: SEED.orgId,
      customerId: ahmed.customerId,
      requesterName: 'Ahmed A. Al-Rashid',
      channel: 'portal',
      status: 'identity_pending',
      requestNote: 'Please remove my account and data.',
    })

    /* Nothing was erased: the customer row stands, unchanged by the filing. */
    const [stillThere] = await asPlatform((tx) =>
      tx.select({ id: customers.id }).from(customers).where(eq(customers.id, ahmed.customerId)),
    )
    expect(stillThere).toBeTruthy()
  })

  it('accepts a body without a note — the act of asking is the request', async () => {
    const response = await call('POST', '/customer-app/erasure-requests', await asAhmed())
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as { id: string }
    const [row] = await asPlatform((tx) =>
      tx.select({ note: erasureRequests.requestNote }).from(erasureRequests).where(eq(erasureRequests.id, body.id)),
    )
    expect(row!.note).toBeNull()
  })

  it('refuses a body naming somebody else, before and behind the subject stamp', async () => {
    const bearer = await asAhmed()
    expect((await call('POST', '/customer-app/erasure-requests', bearer, { customerId: '01JAAAAAAAAAAAAAAAAAAAAAA9' })).statusCode).toBe(400)
  })

  it("refuses staff: filing is the subject's own act, and the staff route is where a request is logged for someone", async () => {
    expect((await call('POST', '/customer-app/erasure-requests', await asOwner(), {})).statusCode).toBe(403)
  })

  it('leaves the subject unable to read requests mid-flight — the access question 0105 left open, still open', async () => {
    /* A bare select under the customer's own principal: `r_self` on
     * `erasure_requests` still refuses the `self` scope for SELECT, so the
     * app's honest answer after filing is "request submitted" and no more. */
    const visible = await withTenant(harness.handle.db, selfPrincipal(), async (tx) =>
      tx.select({ id: erasureRequests.id }).from(erasureRequests).where(eq(erasureRequests.orgId, SEED.orgId)),
    )
    expect(visible).toHaveLength(0)
  })

  it('refuses a customer login with no linked record: there is no subject to file for', async () => {
    const unlinked = await harness.token('customer')
    expect((await call('POST', '/customer-app/erasure-requests', unlinked, {})).statusCode).toBe(403)
  })
})
