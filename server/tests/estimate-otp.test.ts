/** Estimate e-signature OTP — who may ask, and for which estimate (§40, DF-007).
 *
 *  `routes/estimate-otp.ts` used to gate both routes on `estimates:e`, which
 *  the contract gives advisor, manager and owner — and not the customer, who
 *  holds `estimates:v`. So the one person the customer-facing approval screen
 *  is *for* got a 403 on a real login. The fix does not grant the customer
 *  `:e`: a self-scoped principal may request, verify and sign only for an
 *  estimate that is their own. Signing is its own step
 *  (`POST /estimates/:id/customer-sign`): verification proves the code and
 *  writes nothing, and the sign writes only the signature columns and the
 *  evidence row — never the status.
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
import { ulid } from 'ulid'
import { sql } from 'drizzle-orm'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import { withAuthPlane } from '../src/auth/context'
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
/** Verification names the challenge it answers (DEF-004): the `challengeId`
 *  from the request's 202, which binds the code to one estimate. */
const verifyOtp = (ref: string, bearer: string, challengeId: string, code: string) =>
  send('POST', `/estimates/${ref}/verify-approval-otp`, bearer, { challengeId, code })
/** Step 3 (DF-007): the signature plus the proof of the verified code, in one
 *  request. The typed shape is the simplest legal signature the contract
 *  takes; a case that signs drawn overrides the body. */
const signEstimate = async (ref: string, bearer: string, challengeId: string, body: Record<string, unknown> = {}) =>
  send('POST', `/estimates/${ref}/customer-sign`, bearer, {
    challengeId,
    /* What the customer was shown: the estimate as it is now, unless the case
     * is about it having moved. */
    ...(await shownNow(ref)),
    signatureShape: 'typed',
    fullName: 'Ahmed Al-Rashid',
    consent: true,
    ...body,
  })
const challengeOf = (requested: { json(): unknown }) => (requested.json() as { challengeId: string }).challengeId
/** A well-formed challenge id that names no challenge, for the refusals that
 *  must be answered before any challenge is looked at (the 404s). */
const NO_CHALLENGE = '01JE0TPN0CHA11ENGE0000000X'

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

/** The version and total a screen reading this estimate now would show. An
 *  estimate this org does not have answers zeros: those cases are refused
 *  before the figures are looked at. */
async function shownNow(ref: string): Promise<{ version: number; totalHalalas: number }> {
  const rows = (await asOrg(SEED.orgId, (tx) =>
    tx.execute(
      sql`select version, total_halalas::int as "totalHalalas" from estimates where id = ${ref} or code = ${ref}`,
    ),
  )) as unknown as { version: number; totalHalalas: number }[]
  return rows[0] ?? { version: 0, totalHalalas: 0 }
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
  it('requests by code, is told a wrong code, verifies, then signs — and only the signature moves', async () => {
    const before = await estimateState(ahmed.estimateId)
    const bearer = await ahmedToken()

    const requested = await requestOtp(ahmed.estimateCode, bearer)
    expect(requested.statusCode, requested.body).toBe(202)
    const body = requested.json() as Record<string, unknown>
    expect(body.destination).toBe('**********101')
    expect(body).not.toHaveProperty('code')

    const wrong = await verifyOtp(ahmed.estimateCode, bearer, challengeOf(requested), '000000')
    expect(wrong.statusCode).toBe(401)
    expect((wrong.json() as { reason: string }).reason).toBe('wrong_code')

    const verified = await verifyOtp(ahmed.estimateCode, bearer, challengeOf(requested), codes.codeFor(ahmed.phone) as string)
    expect(verified.statusCode, verified.body).toBe(200)
    const result = verified.json() as { verified: boolean; challengeId: string }
    expect(result.verified).toBe(true)

    /* A code on its own signs nothing (DF-007): until the customer presses
     * Approve, the estimate is exactly as it was. */
    expect((await estimateState(ahmed.estimateId)).customer_signed_at).toBeNull()

    const signed = await signEstimate(ahmed.estimateCode, bearer, result.challengeId)
    expect(signed.statusCode, signed.body).toBe(200)
    const outcome = signed.json() as {
      signed: boolean
      challengeId: string
      customerSignedAt: string
      estimateStatus: string
      evidenceId: string
    }
    expect(outcome.signed).toBe(true)
    expect(outcome.estimateStatus).toBe(before.status)
    expect(outcome.customerSignedAt).toBeTruthy()

    const after = await estimateState(ahmed.estimateId)
    expect(after.customer_signed_at).not.toBeNull()
    expect(after.customer_signature_channel).toBe('sms')
    expect(after.customer_signature_challenge_id).toBe(result.challengeId)
    expect(after.status).toBe(before.status)
    expect(after.approved_by).toBe(before.approved_by)

    /* The signature artefact itself: an append-only row with no link, because
     * the signer was signed in (0175), naming the challenge that proved the
     * phone. */
    const evidence = await asOrg(SEED.orgId, (tx) =>
      one<{ approval_link_id: string | null; challenge_id: string | null; full_name: string | null }>(
        tx,
        sql`select approval_link_id, challenge_id, full_name from approval_evidence where id = ${outcome.evidenceId}`,
      ),
    )
    expect(evidence.approval_link_id).toBeNull()
    expect(evidence.challenge_id).toBe(result.challengeId)
    expect(evidence.full_name).toBe('Ahmed Al-Rashid')

    /* One code, one signature: the challenge that signed cannot sign again. */
    const replay = await signEstimate(ahmed.estimateCode, bearer, result.challengeId)
    expect(replay.statusCode, replay.body).toBe(409)
  })

  it('works by ULID as well as by code', async () => {
    const phone = await freshPhone(ahmed.customerId, '+966500000102')
    const bearer = await ahmedToken()
    const requested = await requestOtp(ahmed.estimateId, bearer)
    expect(requested.statusCode, requested.body).toBe(202)
    const verified = await verifyOtp(ahmed.estimateId, bearer, challengeOf(requested), codes.codeFor(phone) as string)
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
    const signatures = audit.filter((r) => r.after.provedBy === 'otp')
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
      const verified = await verifyOtp(ref, bearer, NO_CHALLENGE, '123456')
      expect(verified.statusCode, `verify ${ref}`).toBe(404)
      const signed = await signEstimate(ref, bearer, NO_CHALLENGE)
      expect(signed.statusCode, `sign ${ref}`).toBe(404)
    }
    expect(codes.codeFor(fatima.phone)).toBeUndefined()
    expect(await challengeCount(fatima.phone)).toBe(0)
    expect((await estimateState(fatima.estimateId)).customer_signed_at).toBeNull()
  })

  it('fails closed when the customer token carries no customer link', async () => {
    const unlinked = await ahmedToken({ customerId: null })
    for (const ref of [ahmed.estimateCode, ahmed.estimateId]) {
      expect((await requestOtp(ref, unlinked)).statusCode, `request ${ref}`).toBe(404)
      expect((await verifyOtp(ref, unlinked, NO_CHALLENGE, '123456')).statusCode, `verify ${ref}`).toBe(404)
      expect((await signEstimate(ref, unlinked, NO_CHALLENGE)).statusCode, `sign ${ref}`).toBe(404)
    }
  })
})

describe('another tenant is refused', () => {
  it("answers a manager of the other org 404 on this org's estimate", async () => {
    const outsider = await tokenFor('manager', { sub: MANAGER, orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await requestOtp(ahmed.estimateId, outsider)).statusCode).toBe(404)
    expect((await verifyOtp(ahmed.estimateId, outsider, NO_CHALLENGE, '123456')).statusCode).toBe(404)
    expect((await signEstimate(ahmed.estimateId, outsider, NO_CHALLENGE)).statusCode).toBe(404)
  })

  it("answers a customer token for the other org 404, even naming Ahmed's customer id", async () => {
    const crossed = await ahmedToken({ orgId: SEED.otherOrgId })
    expect((await requestOtp(ahmed.estimateId, crossed)).statusCode).toBe(404)
    expect((await verifyOtp(ahmed.estimateId, crossed, NO_CHALLENGE, '123456')).statusCode).toBe(404)
    expect((await signEstimate(ahmed.estimateId, crossed, NO_CHALLENGE)).statusCode).toBe(404)
  })

  it("answers Ahmed 404 on an other-tenant estimate that names his customer id", async () => {
    const bearer = await ahmedToken()
    const before = await challengeCount(ahmed.phone)
    expect((await requestOtp(foreignEstimateId, bearer)).statusCode).toBe(404)
    expect((await requestOtp('EST-XORG-1', bearer)).statusCode).toBe(404)
    expect((await verifyOtp(foreignEstimateId, bearer, NO_CHALLENGE, '123456')).statusCode).toBe(404)
    expect((await signEstimate(foreignEstimateId, bearer, NO_CHALLENGE)).statusCode).toBe(404)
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
    const verified = await verifyOtp(third.estimateCode, advisor, challengeOf(requested), codes.codeFor(third.phone) as string)
    expect(verified.statusCode, verified.body).toBe(200)
    /* The drawn surface this time — the counter's signature pad. */
    const signed = await signEstimate(third.estimateCode, advisor, challengeOf(requested), {
      signatureShape: 'drawn',
      signatureSvgPath: 'M8 36 C 14 18, 24 44, 40 14',
    })
    expect(signed.statusCode, signed.body).toBe(200)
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
      const sign = await send('POST', `/estimates/${third.estimateId}/customer-sign`, bearer, {})
      expect(sign.statusCode, `${role} sign`).toBe(403)
    }
  })
})

describe('DEF-004: a code is bound to its estimate and its purpose', () => {
  /* Estimate A is the third customer's; estimate B is a second main-branch
   * estimate linked to the *same* customer, so both share one phone — the
   * exact shape in which the old "newest sms challenge for this phone" lookup
   * let A's code sign B. Each case below takes its own phone, because the
   * resend throttle is per destination and 60 s long. */
  const second = { estimateId: '', estimateCode: '' }

  beforeAll(async () => {
    /* The seed carries only three main-branch estimates and the cases above
     * own all of them, so B is a copy of A: same branch, same customer, new id
     * and code, unsigned. */
    second.estimateId = '01JE0TPSEC0NDESTXMATE0001X'
    second.estimateCode = 'EST-DEF004-B'
    await asOrg(SEED.orgId, async (tx) => {
      const source = await one<{ row: Record<string, unknown> }>(
        tx,
        sql`select to_jsonb(e) as row from estimates e where id = ${third.estimateId}`,
      )
      const copy = {
        ...source.row,
        id: second.estimateId,
        code: second.estimateCode,
        customer_signed_at: null,
        customer_signature_channel: null,
        customer_signature_challenge_id: null,
      }
      await tx.execute(
        sql`insert into estimates select * from jsonb_populate_record(null::estimates, ${JSON.stringify(copy)}::jsonb)`,
      )
    })
  })

  const post = (url: string, body: unknown) =>
    app.inject({
      method: 'POST',
      url: `/api/v1${url}`,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify(body),
    })

  it("refuses estimate A's challenge on estimate B without burning it, then signs A", async () => {
    const phone = await freshPhone(third.customerId, '+966500000302')
    const advisor = await tokenFor('advisor', { sub: ADVISOR })
    const beforeB = await estimateState(second.estimateId)
    expect(beforeB.customer_signed_at).toBeNull()

    const requested = await requestOtp(third.estimateId, advisor)
    expect(requested.statusCode, requested.body).toBe(202)
    const challengeId = challengeOf(requested)
    const code = codes.codeFor(phone) as string

    const crossed = await verifyOtp(second.estimateId, advisor, challengeId, code)
    expect(crossed.statusCode, crossed.body).toBe(410)
    expect((crossed.json() as { reason: string }).reason).toBe('no_challenge')
    expect((await estimateState(second.estimateId)).customer_signed_at).toBeNull()

    /* Not burned: a mismatch counts no attempt and consumes nothing. */
    const own = await verifyOtp(third.estimateId, advisor, challengeId, code)
    expect(own.statusCode, own.body).toBe(200)

    /* Verified for A still signs only A: B refuses the same challenge, and
     * keeps no signature. */
    const crossSign = await signEstimate(second.estimateId, advisor, challengeId)
    expect(crossSign.statusCode, crossSign.body).toBe(400)
    expect((await estimateState(second.estimateId)).customer_signed_at).toBeNull()

    const signed = await signEstimate(third.estimateId, advisor, challengeId)
    expect(signed.statusCode, signed.body).toBe(200)
    expect((await estimateState(third.estimateId)).customer_signature_challenge_id).toBe(challengeId)
  })

  it('refuses the legacy { code } body with 400 rather than guessing the challenge', async () => {
    const advisor = await tokenFor('advisor', { sub: ADVISOR })
    const legacy = await send('POST', `/estimates/${third.estimateId}/verify-approval-otp`, advisor, { code: '123456' })
    expect(legacy.statusCode, legacy.body).toBe(400)
  })

  it('never lets an approval code log in', async () => {
    const phone = await freshPhone(third.customerId, '+966500000303')
    const advisor = await tokenFor('advisor', { sub: ADVISOR })
    const requested = await requestOtp(third.estimateId, advisor)
    expect(requested.statusCode, requested.body).toBe(202)
    const code = codes.codeFor(phone) as string

    /* The public, unauthenticated login verifier: before, it matched the
     * newest challenge of any channel for the phone and would have spent this
     * one. */
    const login = await post('/auth/verify-otp', { destination: phone, otp: code })
    expect(login.statusCode, login.body).toBe(401)

    /* And the module itself, asked explicitly for an sms login code. */
    const { verifyChallenge } = await import('../src/auth/otp')
    const verdict = await withAuthPlane(handle.db, (tx) =>
      verifyChallenge(tx, { destination: phone, code, channel: 'sms' }, app.auth.config),
    )
    expect(verdict.kind).toBe('no_challenge')

    /* Untouched by both attempts: it still verifies for the estimate it was
     * for. */
    const verified = await verifyOtp(third.estimateId, advisor, challengeOf(requested), code)
    expect(verified.statusCode, verified.body).toBe(200)
  })

  it('never lets a login code sign an estimate', async () => {
    const phone = await freshPhone(third.customerId, '+966500000304')
    const advisor = await tokenFor('advisor', { sub: ADVISOR })
    const issued = await post('/auth/request-otp', { channel: 'sms', destination: phone })
    expect(issued.statusCode, issued.body).toBe(202)
    const code = codes.codeFor(phone) as string
    /* otp_challenges is auth-plane material (0166): a tenant context reads
     * zero rows, so the fixture reads it the way the auth module does. */
    const loginChallenge = await withAuthPlane(handle.db, (tx) =>
      one<{ id: string; channel: string; purpose: string | null }>(
        tx,
        sql`select id, channel, purpose from otp_challenges where destination = ${phone}
             order by created_at desc limit 1`,
      ),
    )
    expect(loginChallenge.channel).toBe('sms')
    expect(loginChallenge.purpose).toBeNull()

    /* The right phone, the right code, a real challenge id — and still no
     * signature, because the row is a login code, not an approval. */
    const crossed = await verifyOtp(third.estimateId, advisor, loginChallenge.id, code)
    expect(crossed.statusCode, crossed.body).toBe(410)
    expect((crossed.json() as { reason: string }).reason).toBe('no_challenge')
    expect((await estimateState(third.estimateId)).customer_signature_challenge_id).not.toBe(loginChallenge.id)

    /* Not consumed: it still logs in. */
    const login = await post('/auth/verify-otp', { destination: phone, otp: code })
    expect(login.statusCode, login.body).toBe(200)
  })

  it('stores the binding where the application role cannot move it', async () => {
    /* Same plane note as above: the row is read through the auth plane; the
     * UPDATE below still runs as the bare application role, which is what the
     * case is about. */
    const bound = await withAuthPlane(handle.db, (tx) =>
      one<{ id: string; channel: string; purpose: string; subject_id: string }>(
        tx,
        sql`select id, channel, purpose, subject_id from otp_challenges
             where channel = 'approval' order by created_at desc limit 1`,
      ),
    )
    expect(bound.purpose).toBe('estimate_approval')
    expect(bound.subject_id).toBe(third.estimateId)

    /* `handle` connects as the application role; its UPDATE grant on
     * otp_challenges is (attempts, verified_at) only (scripts/migrate.ts). */
    let sqlState: string | undefined
    try {
      await handle.db.execute(
        sql`update otp_challenges set subject_id = ${second.estimateId} where id = ${bound.id}`,
      )
    } catch (error) {
      let current: unknown = error
      for (let depth = 0; current && depth < 5 && !sqlState; depth += 1) {
        const candidate = current as { code?: unknown; cause?: unknown }
        if (typeof candidate.code === 'string') sqlState = candidate.code
        current = candidate.cause
      }
    }
    expect(sqlState).toBe('42501')
  })
})

describe('a signature covers only the estimate the customer was shown', () => {
  let seq = 0

  /** A sent, unsigned copy of Ahmed's estimate with a confirmed code, so each
   *  case starts at the signature step on its own estimate and phone. */
  async function readyToSign() {
    seq += 1
    const id = `01JE0TPSH0WN0000000000${String(seq).padStart(3, '0')}X`
    const phone = await freshPhone(ahmed.customerId, `+9665000004${String(seq).padStart(2, '0')}`)
    await asOrg(SEED.orgId, async (tx) => {
      const source = await one<{ row: Record<string, unknown> }>(
        tx,
        sql`select to_jsonb(e) as row from estimates e where id = ${ahmed.estimateId}`,
      )
      const copy = {
        ...source.row,
        id,
        code: `EST-SHOWN-${seq}`,
        status: 'sent',
        valid_until: null,
        customer_signed_at: null,
        customer_signature_channel: null,
        customer_signature_challenge_id: null,
      }
      await tx.execute(
        sql`insert into estimates select * from jsonb_populate_record(null::estimates, ${JSON.stringify(copy)}::jsonb)`,
      )
    })
    const bearer = await ahmedToken()
    const requested = await requestOtp(id, bearer)
    expect(requested.statusCode, requested.body).toBe(202)
    const challengeId = challengeOf(requested)
    const verified = await verifyOtp(id, bearer, challengeId, codes.codeFor(phone) as string)
    expect(verified.statusCode, verified.body).toBe(200)
    return { id, bearer, challengeId, shown: await shownNow(id) }
  }

  async function evidenceCount(id: string): Promise<number> {
    const row = await asOrg(SEED.orgId, (tx) =>
      one<{ n: number }>(tx, sql`select count(*)::int as n from approval_evidence where estimate_id = ${id}`),
    )
    return row.n
  }

  it('refuses one repriced after the customer read it, keeps nothing, and takes the new figures', async () => {
    const { id, bearer, challengeId, shown } = await readyToSign()
    await asOrg(SEED.orgId, (tx) =>
      tx.execute(sql`update estimates set total_halalas = total_halalas + 11500 where id = ${id}`),
    )

    const refused = await signEstimate(id, bearer, challengeId, shown)
    expect(refused.statusCode, refused.body).toBe(409)
    expect((refused.json() as { error: { code: string } }).error.code).toBe('version_conflict')
    expect((await estimateState(id)).customer_signed_at).toBeNull()
    expect(await evidenceCount(id)).toBe(0)

    const signed = await signEstimate(id, bearer, challengeId)
    expect(signed.statusCode, signed.body).toBe(200)
  })

  it('refuses one revised to the same total', async () => {
    const { id, bearer, challengeId, shown } = await readyToSign()
    await asOrg(SEED.orgId, (tx) => tx.execute(sql`update estimates set notes = 'other parts' where id = ${id}`))
    const refused = await signEstimate(id, bearer, challengeId, shown)
    expect(refused.statusCode, refused.body).toBe(409)
    expect((await estimateState(id)).customer_signed_at).toBeNull()
  })

  it('refuses a signature that does not say what was shown', async () => {
    const { id, bearer, challengeId } = await readyToSign()
    const refused = await signEstimate(id, bearer, challengeId, { version: undefined, totalHalalas: undefined })
    expect(refused.statusCode, refused.body).toBe(400)
  })

  it.each(['rejected', 'expired', 'lapsed'])('refuses to send a code for, or sign, a %s estimate', async (state) => {
    const { id, bearer, challengeId } = await readyToSign()
    await asOrg(SEED.orgId, (tx) =>
      tx.execute(
        state === 'lapsed'
          ? sql`update estimates set valid_until = now() - interval '1 day' where id = ${id}`
          : sql`update estimates set status = ${state} where id = ${id}`,
      ),
    )
    const signed = await signEstimate(id, bearer, challengeId)
    expect(signed.statusCode, signed.body).toBe(422)
    expect((await estimateState(id)).customer_signed_at).toBeNull()
    expect(await evidenceCount(id)).toBe(0)

    const phone = await freshPhone(ahmed.customerId, `+9665000005${String(seq).padStart(2, '0')}`)
    const again = await requestOtp(id, bearer)
    expect(again.statusCode, again.body).toBe(422)
    expect(await challengeCount(phone)).toBe(0)
  })
})

describe('an estimate at another branch than the one in the login (0217)', () => {
  it('is signed by its customer, settles its finding, and moves the car on to repair there', async () => {
    const branch = '01JEOTPSECONDBRANCH000001X'
    const job = '01JEOTPAWAYJOB000000000001'
    const estimate = '01JEOTPAWAYESTIMATE000001X'
    const line = '01JEOTPAWAYLINE00000000001'
    const finding = '01JEOTPAWAYFINDING0000001X'
    await freshPhone(ahmed.customerId, '+966500000150')
    await asOrg(SEED.orgId, async (tx) => {
      await tx.execute(sql`insert into branches (id, org_id, name) values (${branch}, ${SEED.orgId}, 'Olaya Branch')`)
      await tx.execute(sql`insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, stage)
        values (${job}, ${SEED.orgId}, ${branch}, 'OTP-AWAY', ${ahmed.customerId}, 'Ahmed Al-Rashid', 'Toyota Camry 2022', 'maintenance', 'in_progress', 'estimate')`)
      await tx.execute(sql`insert into estimates (id, org_id, branch_id, code, job_card_id, customer_id, customer_name, vehicle_label, subtotal_halalas, tax_halalas, total_halalas, status, submitted_by, approved_by, approved_at)
        values (${estimate}, ${SEED.orgId}, ${branch}, 'EST-AWAY', ${job}, ${ahmed.customerId}, 'Ahmed Al-Rashid', 'Toyota Camry 2022', 10000, 1500, 11500, 'approved', ${ADVISOR}, ${MANAGER}, now())`)
      await tx.execute(sql`insert into estimate_lines (id, org_id, branch_id, estimate_id, description, kind, qty, unit_price_halalas, sort)
        values (${line}, ${SEED.orgId}, ${branch}, ${estimate}, 'Front brake pads', 'part', 1, 10000, 0)`)
      await tx.execute(sql`insert into inspection_findings (id, org_id, branch_id, job_card_id, category, item, severity, estimate_line_id, review_status, check_requested_by, check_requested_at, supervisor_decided_by, supervisor_decided_at, advisor_released_by, advisor_released_at, customer_price_halalas)
        values (${finding}, ${SEED.orgId}, ${branch}, ${job}, 'brakes', 'Front brakes', 'unsafe', ${line}, 'advisor_released', ${ADVISOR}, now(), ${MANAGER}, now(), ${ADVISOR}, now(), 10000)`)
    })

    /* The neighbour is still refused, as at the login's own branch. */
    const neighbour = await tokenFor('customer', { sub: '01JEOTPFATIMAUSER00000001X', customerId: fatima.customerId })
    expect((await requestOtp(estimate, neighbour)).statusCode).toBe(404)
    expect((await signEstimate(estimate, neighbour, NO_CHALLENGE)).statusCode).toBe(404)

    const bearer = await ahmedToken()
    const requested = await requestOtp(estimate, bearer)
    expect(requested.statusCode, requested.body).toBe(202)
    const verified = await verifyOtp(estimate, bearer, challengeOf(requested), codes.codeFor('+966500000150') as string)
    expect(verified.statusCode, verified.body).toBe(200)
    const signed = await signEstimate(estimate, bearer, challengeOf(requested))
    expect(signed.statusCode, signed.body).toBe(200)

    const after = await asOrg(SEED.orgId, (tx) =>
      one<{ signed: boolean; review: string; stage: string; evidence: string }>(
        tx,
        sql`select e.customer_signed_at is not null as signed, f.review_status as review, j.stage, v.branch_id as evidence
              from estimates e
              join inspection_findings f on f.id = ${finding}
              join job_cards j on j.id = e.job_card_id
              join approval_evidence v on v.estimate_id = e.id
             where e.id = ${estimate}`,
      ),
    )
    expect(after).toEqual({ signed: true, review: 'customer_approved', stage: 'repair', evidence: branch })
  })

  it('is approved from the approval page the app opens, with the code sent to the customer registered elsewhere', async () => {
    const branch = '01JEOTPSECONDBRANCH000001X'
    const job = ulid()
    const estimate = ulid()
    const line = ulid()
    const vehicle = ulid()
    const sender = ulid()
    await freshPhone(ahmed.customerId, '+966500000151')
    await asOrg(SEED.orgId, async (tx) => {
      await tx.execute(sql`insert into users (id, org_id, branch_id, email, name, role)
        values (${sender}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${sender.toLowerCase()}@example.sa`}, 'Huda Salem', 'advisor')`)
      await tx.execute(sql`insert into vehicles (id, org_id, branch_id, customer_id, plate, make_model)
        values (${vehicle}, ${SEED.orgId}, ${SEED.mainBranchId}, ${ahmed.customerId}, 'OTP 7788', 'Toyota Camry')`)
      await tx.execute(sql`insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_id, vehicle_label, service, status, stage)
        values (${job}, ${SEED.orgId}, ${branch}, 'OTP-AWAY-2', ${ahmed.customerId}, 'Ahmed Al-Rashid', ${vehicle}, 'Toyota Camry 2022', 'maintenance', 'in_progress', 'estimate')`)
      await tx.execute(sql`insert into estimates (id, org_id, branch_id, code, job_card_id, customer_id, customer_name, vehicle_id, vehicle_label, subtotal_halalas, tax_halalas, total_halalas, status, submitted_by)
        values (${estimate}, ${SEED.orgId}, ${branch}, 'EST-AWAY-2', ${job}, ${ahmed.customerId}, 'Ahmed Al-Rashid', ${vehicle}, 'Toyota Camry 2022', 10000, 1500, 11500, 'sent', ${ADVISOR})`)
      await tx.execute(sql`insert into estimate_lines (id, org_id, branch_id, estimate_id, description, kind, qty, unit_price_halalas, sort)
        values (${line}, ${SEED.orgId}, ${branch}, ${estimate}, 'Front brake pads', 'part', 1, 10000, 0)`)
      await tx.execute(sql`insert into approval_links (id, org_id, branch_id, customer_id, estimate_id, estimate_version, token_hash, expires_at, created_by)
        values (${ulid()}, ${SEED.orgId}, ${branch}, ${ahmed.customerId}, ${estimate}, 1, 'sent-by-text', now() + interval '1 hour', ${sender})`)
    })
    const opened = await send('POST', `/customer-app/work/${job}/approval-link`, await ahmedToken())
    expect(opened.statusCode, opened.body).toBe(201)
    const token = new URL((opened.json() as { path: string }).path, 'http://x').searchParams.get('token')!
    const open = (step: string, body: unknown) =>
      app.inject({ method: 'POST', url: `/api/v1/public/estimates/${encodeURIComponent(token)}/${step}`, payload: body as object })

    const page = await app.inject({ method: 'GET', url: `/api/v1/public/estimates/${encodeURIComponent(token)}` })
    expect(page.statusCode, page.body).toBe(200)
    expect(page.json()).toMatchObject({ customer: { name: 'Ahmed Al-Rashid' }, vehicle: { plate: 'OTP 7788' }, advisor: { name: 'Huda Salem' } })

    const requested = await open('request-otp', {})
    expect(requested.statusCode, requested.body).toBe(202)
    const challengeId = challengeOf(requested)
    const verified = await open('verify-otp', { challengeId, code: codes.codeFor('+966500000151') })
    expect(verified.statusCode, verified.body).toBe(200)
    const signed = await open('sign', { action: 'approve', challengeId, signatureShape: 'typed', fullName: 'Ahmed Al-Rashid', consent: true })
    expect(signed.statusCode, signed.body).toBe(200)
    expect((await estimateState(estimate)).customer_signed_at).not.toBeNull()
  })
})
