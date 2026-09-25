/** Estimate e-signature OTP — who may ask, and for which estimate (§40, DF-007).
 *
 *  `routes/estimate-otp.ts` used to gate both routes on `estimates:e`, which
 *  the contract gives advisor, manager and owner — and not the customer, who
 *  holds `estimates:v`. So the one person the customer-facing approval screen
 *  is *for* got a 403 on a real login. The fix does not grant the customer
 *  `:e`: a self-scoped principal may request and verify a code only for an
 *  estimate that is their own, and the verification still writes nothing but
 *  the signature columns.
 *
 *  What this file pins, in order of how badly each would hurt if it regressed:
 *
 *    - A customer cannot sign — or trigger an SMS for — anybody else's
 *      estimate, in this tenant or another, and an unlinked customer token owns
 *      nothing. Each refusal is 404, never 403, and no challenge is written.
 *    - A customer's signature is not the shop's approval: `/approve` and
 *      `PATCH` stay 403, and `status` / `approved_by` do not move.
 *    - Staff behave exactly as before, including the 403 for roles without
 *      `estimates:e`, answered before the body is parsed.
 *
 *  Built like obd-otp.test.ts rather than on `startHarness`, because the
 *  harness cannot inject the memory OTP transport the codes are read back from.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Tx } from '../src/db/tenant'
import type { Env } from '../src/env'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { resetDatabase, SEED } from './harness'

let handle: DbHandle
let env: Env
let app: FastifyInstance
let codes: MemoryTransport

const ADVISOR = '01JEOTPADVISOR00000000001X'
const MANAGER = '01JEOTPMANAGER00000000001X'

/** Ahmed is the demo customer login; Fatima a different customer of the same
 *  branch (the interesting neighbour — a different tenant is the easy case);
 *  Third a customer whose estimate staff sign, so the staff path has its own
 *  phone and does not trip the 60 s resend throttle on anyone else's. */
const ahmed = { customerId: '', userId: '', phone: '', estimateId: '', estimateCode: '' }
const fatima = { customerId: '', phone: '', estimateId: '', estimateCode: '' }
const third = { customerId: '', phone: '', estimateId: '', estimateCode: '' }
/** An estimate in the *other* tenant that names Ahmed's customer id. */
let foreignEstimateId = ''

interface TokenClaims {
  sub: string
  orgId?: string
  branchId?: string
  customerId?: string | null
}

async function tokenFor(role: RoleId, claims: TokenClaims): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({
    role,
    org_id: claims.orgId ?? SEED.orgId,
    branch_id: claims.branchId ?? SEED.mainBranchId,
    name: `${role} tester`,
    ...(claims.customerId ? { customer_id: claims.customerId } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

/** Ahmed's own portal token: the real demo user as `sub`, his customer link. */
function ahmedToken(overrides: Partial<TokenClaims> = {}): Promise<string> {
  return tokenFor('customer', { sub: ahmed.userId, customerId: ahmed.customerId, ...overrides })
}

function send(method: 'POST' | 'PATCH', url: string, bearer: string, body: unknown = {}) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  })
}
const requestOtp = (ref: string, bearer: string) => send('POST', `/estimates/${ref}/request-approval-otp`, bearer)
const verifyOtp = (ref: string, bearer: string, code: string) =>
  send('POST', `/estimates/${ref}/verify-approval-otp`, bearer, { code })

/** Fixture reads and writes under an explicit tenant context — the app role,
 *  so RLS still applies; `scope = all` is what makes the whole org visible. */
async function asOrg<T>(orgId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx as unknown as Tx)
  })
}

async function one<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T> {
  const rows = (await tx.execute(query)) as unknown as T[]
  if (!rows[0]) throw new Error('fixture query returned no row')
  return rows[0]
}

interface EstimateState {
  status: string
  approved_by: string | null
  customer_signed_at: Date | null
  customer_signature_channel: string | null
  customer_signature_challenge_id: string | null
}
function estimateState(id: string): Promise<EstimateState> {
  return asOrg(SEED.orgId, (tx) =>
    one<EstimateState>(
      tx,
      sql`select status, approved_by, customer_signed_at, customer_signature_channel, customer_signature_challenge_id
            from estimates where id = ${id}`,
    ),
  )
}

/** Challenges for a destination. `otp_challenges` carries no RLS, so any
 *  context reads it. */
async function challengeCount(phone: string): Promise<number> {
  const row = await asOrg(SEED.orgId, (tx) =>
    one<{ n: number }>(tx, sql`select count(*)::int as n from otp_challenges where destination = ${phone}`),
  )
  return row.n
}

/** Gives a customer a fresh, unused phone, so a test's request is not refused
 *  by the resend throttle a previous test's request set on the old number. */
async function freshPhone(customerId: string, phone: string): Promise<string> {
  await asOrg(SEED.orgId, (tx) => tx.execute(sql`update customers set phone = ${phone} where id = ${customerId}`))
  return phone
}

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  codes = memoryTransport()
  app = await buildApp({ db: handle.db, env, otpTransport: codes })
  await app.ready()

  await asOrg(SEED.orgId, async (tx) => {
    const a = await one<{ id: string; phone: string }>(
      tx,
      sql`select id, phone from customers where name = 'Ahmed Al-Rashid' limit 1`,
    )
    const f = await one<{ id: string; phone: string }>(
      tx,
      sql`select id, phone from customers where name = 'Fatima Al-Zahrani' limit 1`,
    )
    const t = await one<{ id: string }>(
      tx,
      sql`select id from customers where id not in (${a.id}, ${f.id}) and deleted_at is null order by id limit 1`,
    )
    ahmed.customerId = a.id
    fatima.customerId = f.id
    third.customerId = t.id
    /* Distinct numbers per customer, owned by this file, so the throttle and
     * the challenge counts below are about exactly one person each. */
    ahmed.phone = '+966500000101'
    fatima.phone = '+966500000201'
    third.phone = '+966500000301'
    for (const [id, phone] of [
      [a.id, ahmed.phone],
      [f.id, fatima.phone],
      [t.id, third.phone],
    ] as const) {
      await tx.execute(sql`update customers set phone = ${phone} where id = ${id}`)
    }

    const user = await one<{ id: string }>(tx, sql`select id from users where email = 'ahmed@example.sa' limit 1`)
    ahmed.userId = user.id

    /* Ahmed's own seeded estimate, in the branch his token names — `r_branch`
     * would otherwise hide it for a reason unrelated to this file. */
    const mine = await one<{ id: string; code: string }>(
      tx,
      sql`select id, code from estimates
           where customer_id = ${a.id} and branch_id = ${SEED.mainBranchId} and deleted_at is null
           order by code limit 1`,
    )
    ahmed.estimateId = mine.id
    ahmed.estimateCode = mine.code

    /* Two more estimates in the same branch, linked to Fatima and to the third
     * customer. Same branch on purpose: the refusal of Fatima's must come from
     * the customer link, not from the branch. */
    const others = (await tx.execute(
      sql`select id, code from estimates
           where (customer_id is null or customer_id <> ${a.id}) and branch_id = ${SEED.mainBranchId}
             and deleted_at is null
           order by code limit 2`,
    )) as unknown as { id: string; code: string }[]
    if (others.length < 2) throw new Error('the seed carries too few estimates in the main branch')
    const [forFatima, forThird] = others as [{ id: string; code: string }, { id: string; code: string }]
    await tx.execute(sql`update estimates set customer_id = ${f.id} where id = ${forFatima.id}`)
    await tx.execute(sql`update estimates set customer_id = ${t.id} where id = ${forThird.id}`)
    fatima.estimateId = forFatima.id
    fatima.estimateCode = forFatima.code
    third.estimateId = forThird.id
    third.estimateCode = forThird.code
  })

  /* A copy of Ahmed's estimate living in the other tenant, still naming his
   * customer id. Read under one org, written under the other, because RLS
   * lets neither context see both. */
  const source = await asOrg(SEED.orgId, (tx) =>
    one<{ row: Record<string, unknown> }>(tx, sql`select to_jsonb(e) as row from estimates e where id = ${ahmed.estimateId}`),
  )
  foreignEstimateId = '01JEOTPFOREIGNESTIMATE001X'
  const copy = {
    ...source.row,
    id: foreignEstimateId,
    org_id: SEED.otherOrgId,
    branch_id: SEED.otherBranchId,
    code: 'EST-XORG-1',
    customer_signed_at: null,
    customer_signature_channel: null,
    customer_signature_challenge_id: null,
  }
  await asOrg(SEED.otherOrgId, (tx) =>
    tx.execute(
      sql`insert into estimates select * from jsonb_populate_record(null::estimates, ${JSON.stringify(copy)}::jsonb)`,
    ),
  )
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('a customer signs their own estimate', () => {
  it('requests by code, is told a wrong code, then signs — and only the signature moves', async () => {
    const before = await estimateState(ahmed.estimateId)
    const bearer = await ahmedToken()

    const requested = await requestOtp(ahmed.estimateCode, bearer)
    expect(requested.statusCode, requested.body).toBe(202)
    const body = requested.json() as Record<string, unknown>
    expect(body.destination).toBe('**********101')
    expect(body).not.toHaveProperty('code')

    const wrong = await verifyOtp(ahmed.estimateCode, bearer, '000000')
    expect(wrong.statusCode).toBe(401)
    expect((wrong.json() as { reason: string }).reason).toBe('wrong_code')

    const verified = await verifyOtp(ahmed.estimateCode, bearer, codes.codeFor(ahmed.phone) as string)
    expect(verified.statusCode, verified.body).toBe(200)
    const result = verified.json() as { verified: boolean; challengeId: string; estimateStatus: string }
    expect(result.verified).toBe(true)
    expect(result.estimateStatus).toBe(before.status)

    const after = await estimateState(ahmed.estimateId)
    expect(after.customer_signed_at).not.toBeNull()
    expect(after.customer_signature_channel).toBe('sms')
    expect(after.customer_signature_challenge_id).toBe(result.challengeId)
    expect(after.status).toBe(before.status)
    expect(after.approved_by).toBe(before.approved_by)
  })

  it('works by ULID as well as by code', async () => {
    const phone = await freshPhone(ahmed.customerId, '+966500000102')
    const bearer = await ahmedToken()
    const requested = await requestOtp(ahmed.estimateId, bearer)
    expect(requested.statusCode, requested.body).toBe(202)
    const verified = await verifyOtp(ahmed.estimateId, bearer, codes.codeFor(phone) as string)
    expect(verified.statusCode, verified.body).toBe(200)
    expect((verified.json() as { verified: boolean }).verified).toBe(true)
  })

  it('audits the self-served signature as coming from the portal, actor Ahmed', async () => {
    const rows = await asOrg(SEED.orgId, (tx) =>
      tx.execute(
        sql`select actor_id, actor_role, after from audit_log
             where entity = 'estimate' and entity_id = ${ahmed.estimateId} and action in ('approve', 'command')`,
      ),
    )
    const audit = rows as unknown as { actor_id: string; actor_role: string; after: Record<string, unknown> }[]
    const signatures = audit.filter((r) => r.after.signature === 'otp')
    const requests = audit.filter((r) => r.after.command === 'request_approval_otp')
    expect(signatures.length).toBeGreaterThanOrEqual(1)
    expect(requests.length).toBeGreaterThanOrEqual(1)
    for (const row of [...signatures, ...requests]) {
      expect(row.actor_id).toBe(ahmed.userId)
      expect(row.actor_role).toBe('customer')
      expect(row.after.via).toBe('customer_portal')
    }
  })
})

describe('a customer cannot reach any estimate but their own', () => {
  it("is answered 404 on another customer's estimate, by code and by id, and no SMS goes out", async () => {
    const bearer = await ahmedToken()
    for (const ref of [fatima.estimateCode, fatima.estimateId]) {
      const requested = await requestOtp(ref, bearer)
      expect(requested.statusCode, `request ${ref}`).toBe(404)
      const verified = await verifyOtp(ref, bearer, '123456')
      expect(verified.statusCode, `verify ${ref}`).toBe(404)
    }
    expect(codes.codeFor(fatima.phone)).toBeUndefined()
    expect(await challengeCount(fatima.phone)).toBe(0)
    expect((await estimateState(fatima.estimateId)).customer_signed_at).toBeNull()
  })

  it('fails closed when the customer token carries no customer link', async () => {
    const unlinked = await ahmedToken({ customerId: null })
    for (const ref of [ahmed.estimateCode, ahmed.estimateId]) {
      expect((await requestOtp(ref, unlinked)).statusCode, `request ${ref}`).toBe(404)
      expect((await verifyOtp(ref, unlinked, '123456')).statusCode, `verify ${ref}`).toBe(404)
    }
  })
})

describe('another tenant is refused', () => {
  it("answers a manager of the other org 404 on this org's estimate", async () => {
    const outsider = await tokenFor('manager', { sub: MANAGER, orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await requestOtp(ahmed.estimateId, outsider)).statusCode).toBe(404)
    expect((await verifyOtp(ahmed.estimateId, outsider, '123456')).statusCode).toBe(404)
  })

  it("answers a customer token for the other org 404, even naming Ahmed's customer id", async () => {
    const crossed = await ahmedToken({ orgId: SEED.otherOrgId })
    expect((await requestOtp(ahmed.estimateId, crossed)).statusCode).toBe(404)
    expect((await verifyOtp(ahmed.estimateId, crossed, '123456')).statusCode).toBe(404)
  })

  it("answers Ahmed 404 on an other-tenant estimate that names his customer id", async () => {
    const bearer = await ahmedToken()
    const before = await challengeCount(ahmed.phone)
    expect((await requestOtp(foreignEstimateId, bearer)).statusCode).toBe(404)
    expect((await requestOtp('EST-XORG-1', bearer)).statusCode).toBe(404)
    expect((await verifyOtp(foreignEstimateId, bearer, '123456')).statusCode).toBe(404)
    expect(await challengeCount(ahmed.phone)).toBe(before)
  })
})

describe("a customer's signature is not the shop's approval", () => {
  it('leaves /approve and PATCH closed to the customer, and the status where it was', async () => {
    const before = await estimateState(ahmed.estimateId)
    const bearer = await ahmedToken()
    const approve = await send('POST', `/estimates/${ahmed.estimateId}/approve`, bearer, {})
    expect(approve.statusCode).toBe(403)
    const patch = await send('PATCH', `/estimates/${ahmed.estimateId}`, bearer, { notes: 'self-approved' })
    expect(patch.statusCode).toBe(403)
    const after = await estimateState(ahmed.estimateId)
    expect(after.status).toBe(before.status)
    expect(after.approved_by).toBe(before.approved_by)
  })
})

describe('staff are unchanged', () => {
  it('lets an advisor run the signature on any estimate in reach, with no portal marker', async () => {
    const advisor = await tokenFor('advisor', { sub: ADVISOR })
    const requested = await requestOtp(third.estimateCode, advisor)
    expect(requested.statusCode, requested.body).toBe(202)
    const verified = await verifyOtp(third.estimateCode, advisor, codes.codeFor(third.phone) as string)
    expect(verified.statusCode, verified.body).toBe(200)
    expect((await estimateState(third.estimateId)).customer_signed_at).not.toBeNull()

    const rows = (await asOrg(SEED.orgId, (tx) =>
      tx.execute(
        sql`select after from audit_log where entity = 'estimate' and entity_id = ${third.estimateId} and action in ('approve', 'command')`,
      ),
    )) as unknown as { after: Record<string, unknown> }[]
    expect(rows.length).toBeGreaterThanOrEqual(2)
    for (const row of rows) expect(row.after).not.toHaveProperty('via')
  })

  it('refuses roles without estimates:e with 403, before the body is parsed', async () => {
    const cases: [RoleId, string][] = [
      ['frontdesk', '01JEOTPFRONTDESK000000001X'],
      ['technician', SEED.techUserId],
      ['supplier', '01JEOTPSUPPLIER0000000001X'],
    ]
    for (const [role, sub] of cases) {
      const bearer = await tokenFor(role, { sub })
      expect((await requestOtp(third.estimateId, bearer)).statusCode, `${role} request`).toBe(403)
      /* An empty body: a 400 here would mean the gate ran after parsing. */
      const verify = await send('POST', `/estimates/${third.estimateId}/verify-approval-otp`, bearer, {})
      expect(verify.statusCode, `${role} verify`).toBe(403)
    }
  })
})
