/** Staff recording the customer's signature on their behalf (owner request
 *  2026-12-05) — `POST /estimates/:id/sign-on-behalf`.
 *
 *  What this pins:
 *    - owner, manager and service advisor may record it (`signonbehalf:c`);
 *      technician, front desk, accountant and the customer may not (403);
 *    - the note is required, trimmed and at least ten characters (400);
 *    - the signature names who (id and display name, also on the estimate
 *      read), why and how, on the estimate and in the audit row whose reason is the note — and it is never the shop's
 *      approval: `status` and `approved_by` do not move;
 *    - rejected, expired, draft and already-signed estimates are refused, and
 *      an estimate in another branch is a 404 to a branch-scoped advisor;
 *    - the audit row carries the version and total that were signed;
 *    - segregation of duties both ways: whoever signed for the customer cannot
 *      approve, and whoever approved cannot sign for the customer;
 *    - the repair gate passes on a `staff_on_behalf` signature like any other,
 *      still waits for the shop's approval, and refuses an approved estimate
 *      with no signature;
 *    - the database refuses an on-behalf signature with no note or signer, or
 *      a signer who is not a user of the organization.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { memoryTransport } from '../src/auth/otp'
import { stageGateFacts } from '../src/modules/stage-gates/stage-gates.service'
import { insertUser, resetDatabase, SEED } from './harness'
import { asOrg, cloneEstimate, isolatedJobCard, one, signatureState, tokenFor } from './signing-fixtures'

let handle: DbHandle
let env: Env
let app: FastifyInstance
let customerId = ''

const STAFF: Record<string, string> = {
  owner: '01JEBEHALF0WNER0000000001X',
  manager: '01JEBEHALFMANAGER000000001',
  advisor: '01JEBEHALFADV1S0R00000001X',
  technician: '01JEBEHALFTECHN1C1AN00001X',
  frontdesk: '01JEBEHALFFR0NTDESK00001X1',
  accountant: '01JEBEHALFACC0VNTANT00001X',
  /** A second manager, so each order of the duty split has someone else. */
  manager2: '01JEBEHALFMANAGER000000002',
  /** An advisor whose branch is not the estimates' branch. */
  advisorElsewhere: '01JEBEHALFADV1S0RBR2000001',
}

const NOTE = 'Customer approved in person at the service desk.'

function signOnBehalf(estimateId: string, bearer: string, body: unknown) {
  return app.inject({
    method: 'POST',
    url: `/api/v1/estimates/${estimateId}/sign-on-behalf`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  })
}
const staff = (role: RoleId) => tokenFor(env, role, { sub: STAFF[role] as string })
const secondManager = () => tokenFor(env, 'manager', { sub: STAFF.manager2 as string })

function approve(estimateId: string, bearer: string) {
  return app.inject({
    method: 'POST',
    url: `/api/v1/estimates/${estimateId}/approve`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: '{}',
  })
}

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env, otpTransport: memoryTransport() })
  await app.ready()
  const row = await asOrg(handle, SEED.orgId, (tx) =>
    one<{ id: string }>(tx, sql`select id from customers where name = 'Ahmed Al-Rashid' limit 1`),
  )
  customerId = row.id
  /* The signer is a real account of the organization (0187's FK). */
  await asOrg(handle, SEED.orgId, async (tx) => {
    for (const [key, id] of Object.entries(STAFF)) {
      const role = (key === 'manager2' ? 'manager' : key === 'advisorElsewhere' ? 'advisor' : key) as RoleId
      await insertUser(tx, {
        id,
        role,
        name: `Signer ${key}`,
        branchId: key === 'advisorElsewhere' ? SEED.secondBranchId : SEED.mainBranchId,
      })
    }
  })
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('who may sign on the customer’s behalf', () => {
  it.each(['owner', 'manager', 'advisor'] as const)('%s records it, with the note, signer and method', async (role) => {
    const estimate = await cloneEstimate(handle, customerId)
    const signed = await signOnBehalf(estimate.id, await staff(role), { note: `  ${NOTE}  `, method: 'in_person' })
    expect(signed.statusCode, signed.body).toBe(200)
    const body = signed.json() as { signed: boolean; channel: string; challengeId: string | null; estimateStatus: string }
    expect(body).toMatchObject({ signed: true, channel: 'staff_on_behalf', challengeId: null, estimateStatus: 'sent' })

    const state = await signatureState(handle, estimate.id)
    expect(state.customer_signed_at).not.toBeNull()
    expect(state.customer_signature_channel).toBe('staff_on_behalf')
    expect(state.customer_signed_by_user_id).toBe(STAFF[role])
    expect(state.customer_signed_by_name).toBe(`Signer ${role}`)
    expect(state.customer_signature_note).toBe(NOTE)
    expect(state.customer_signature_method).toBe('in_person')

    /* The estimate read names the signer, for the screen that shows it. */
    const read = await app.inject({
      method: 'GET',
      url: `/api/v1/estimates/${estimate.code}`,
      headers: { authorization: `Bearer ${await staff('owner')}` },
    })
    expect(read.statusCode, read.body).toBe(200)
    expect(read.json()).toMatchObject({ customerSignedByUserId: STAFF[role], customerSignedByName: `Signer ${role}` })
    /* Never the shop's approval. */
    expect(state.status).toBe('sent')
    expect(state.approved_by).toBeNull()
  })

  it.each(['technician', 'frontdesk', 'accountant'] as const)('%s is refused with 403 and nothing is written', async (role) => {
    const estimate = await cloneEstimate(handle, customerId)
    const refused = await signOnBehalf(estimate.id, await staff(role), { note: NOTE })
    expect(refused.statusCode).toBe(403)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
  })

  it('refuses the customer themselves — they sign with a code, a PIN or a passkey', async () => {
    const estimate = await cloneEstimate(handle, customerId)
    const user = await asOrg(handle, SEED.orgId, (tx) =>
      one<{ id: string }>(tx, sql`select id from users where email = 'ahmed@example.sa' limit 1`),
    )
    const bearer = await tokenFor(env, 'customer', { sub: user.id, customerId })
    expect((await signOnBehalf(estimate.id, bearer, { note: NOTE })).statusCode).toBe(403)
  })

  it('audits the note as the reason, with the signer and their role', async () => {
    const estimate = await cloneEstimate(handle, customerId)
    expect((await signOnBehalf(estimate.id, await staff('advisor'), { note: NOTE, method: 'phone' })).statusCode).toBe(200)
    const row = await asOrg(handle, SEED.orgId, (tx) =>
      one<{ action: string; reason: string; actor_id: string; after: Record<string, unknown> }>(
        tx,
        sql`select action, reason, actor_id, after from audit_log
             where entity = 'estimate' and entity_id = ${estimate.id} and action = 'approve'`,
      ),
    )
    expect(row.reason).toBe(NOTE)
    expect(row.actor_id).toBe(STAFF.advisor)
    expect(row.after).toMatchObject({
      signature: 'staff_on_behalf',
      signedBy: STAFF.advisor,
      signerRole: 'advisor',
      method: 'phone',
      /* What was signed, so the trail keeps the figure after a revision. */
      version: 1,
      totalHalalas: estimate.totalHalalas,
    })
  })
})

describe('the note', () => {
  it.each([
    ['missing', {}],
    ['empty', { note: '' }],
    ['too short once trimmed', { note: '   too short   ' }],
    ['too long', { note: 'x'.repeat(501) }],
    ['with an unknown method', { note: NOTE, method: 'telepathy' }],
  ])('is refused when %s', async (_label, body) => {
    const estimate = await cloneEstimate(handle, customerId)
    const refused = await signOnBehalf(estimate.id, await staff('manager'), body)
    expect(refused.statusCode).toBe(400)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
  })
})

describe('which estimates may be signed', () => {
  it('refuses one the customer has already signed (409), and keeps the first signature', async () => {
    const estimate = await cloneEstimate(handle, customerId)
    expect((await signOnBehalf(estimate.id, await staff('owner'), { note: NOTE })).statusCode).toBe(200)
    const first = await signatureState(handle, estimate.id)
    const again = await signOnBehalf(estimate.id, await staff('manager'), { note: 'Second attempt, should be refused.' })
    expect(again.statusCode).toBe(409)
    const after = await signatureState(handle, estimate.id)
    expect(after.customer_signed_by_user_id).toBe(STAFF.owner)
    expect(after.customer_signed_at).toBe(first.customer_signed_at)
  })

  it.each(['rejected', 'expired'])('refuses a %s estimate (422)', async (status) => {
    const estimate = await cloneEstimate(handle, customerId, { status })
    expect((await signOnBehalf(estimate.id, await staff('owner'), { note: NOTE })).statusCode).toBe(422)
  })

  it('refuses an estimate past its valid-until date (422)', async () => {
    const estimate = await cloneEstimate(handle, customerId)
    await asOrg(handle, SEED.orgId, (tx) =>
      tx.execute(sql`update estimates set valid_until = now() - interval '1 day' where id = ${estimate.id}`),
    )
    expect((await signOnBehalf(estimate.id, await staff('owner'), { note: NOTE })).statusCode).toBe(422)
  })

  it('refuses a draft (422) — nobody has put that price to the customer yet', async () => {
    const estimate = await cloneEstimate(handle, customerId, { status: 'draft' })
    expect((await signOnBehalf(estimate.id, await staff('owner'), { note: NOTE })).statusCode).toBe(422)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
  })

  it('answers 404 to an advisor of another branch, and writes nothing', async () => {
    const estimate = await cloneEstimate(handle, customerId)
    const elsewhere = await tokenFor(env, 'advisor', { sub: STAFF.advisorElsewhere as string, branchId: SEED.secondBranchId })
    expect((await signOnBehalf(estimate.id, elsewhere, { note: NOTE })).statusCode).toBe(404)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
  })

  it('answers 404 for an estimate in another tenant', async () => {
    const foreign = await tokenFor(env, 'owner', { sub: STAFF.owner as string, orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const estimate = await cloneEstimate(handle, customerId)
    expect((await signOnBehalf(estimate.id, foreign, { note: NOTE })).statusCode).toBe(404)
  })
})

describe('the repair gate', () => {
  it('passes on an approved estimate signed on the customer’s behalf, and not before approval', async () => {
    const jobId = await isolatedJobCard(handle)
    const estimate = await cloneEstimate(handle, customerId, { jobCardId: jobId })
    expect((await signOnBehalf(estimate.id, await staff('advisor'), { note: NOTE })).statusCode).toBe(200)

    const unapproved = await asOrg(handle, SEED.orgId, (tx) => stageGateFacts(tx, jobId, 'estimate', 'repair'))
    expect(unapproved.approvedAndSigned).toBe(false)

    await asOrg(handle, SEED.orgId, (tx) => tx.execute(sql`update estimates set status = 'approved' where id = ${estimate.id}`))
    const approved = await asOrg(handle, SEED.orgId, (tx) => stageGateFacts(tx, jobId, 'estimate', 'repair'))
    expect(approved.approvedAndSigned).toBe(true)
  })

  it('refuses an approved estimate that carries no signature at all', async () => {
    const jobId = await isolatedJobCard(handle)
    const estimate = await cloneEstimate(handle, customerId, { jobCardId: jobId })
    await asOrg(handle, SEED.orgId, (tx) => tx.execute(sql`update estimates set status = 'approved' where id = ${estimate.id}`))
    const facts = await asOrg(handle, SEED.orgId, (tx) => stageGateFacts(tx, jobId, 'estimate', 'repair'))
    expect(facts.approvedAndSigned).toBe(false)
  })

  it('still answers the shop approval with its own permission — an advisor who signed cannot approve', async () => {
    const estimate = await cloneEstimate(handle, customerId)
    const bearer = await staff('advisor')
    expect((await signOnBehalf(estimate.id, bearer, { note: NOTE })).statusCode).toBe(200)
    const approve = await app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${estimate.id}/approve`,
      headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
      payload: '{}',
    })
    expect(approve.statusCode).toBe(403)
    expect((await signatureState(handle, estimate.id)).status).toBe('sent')
  })
})

describe('segregation of duties between signing for the customer and approving', () => {
  it('a manager who signed for the customer cannot approve; another manager can', async () => {
    const estimate = await cloneEstimate(handle, customerId)
    expect((await signOnBehalf(estimate.id, await staff('manager'), { note: NOTE })).statusCode).toBe(200)
    const own = await approve(estimate.id, await staff('manager'))
    expect(own.statusCode, own.body).toBe(403)
    expect((await signatureState(handle, estimate.id)).status).toBe('sent')

    const other = await approve(estimate.id, await secondManager())
    expect(other.statusCode, other.body).toBe(200)
    expect((await signatureState(handle, estimate.id)).approved_by).toBe(STAFF.manager2)
  })

  it('a manager who approved cannot sign for the customer; another manager can', async () => {
    const estimate = await cloneEstimate(handle, customerId)
    const approved = await approve(estimate.id, await staff('manager'))
    expect(approved.statusCode, approved.body).toBe(200)
    const own = await signOnBehalf(estimate.id, await staff('manager'), { note: NOTE })
    expect(own.statusCode).toBe(403)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()

    const other = await signOnBehalf(estimate.id, await secondManager(), { note: NOTE })
    expect(other.statusCode, other.body).toBe(200)
    expect((await signatureState(handle, estimate.id)).customer_signed_by_user_id).toBe(STAFF.manager2)
  })
})

describe('the database', () => {
  it('refuses an on-behalf signature with no note or no signer, and a note on any other channel', async () => {
    const estimate = await cloneEstimate(handle, customerId)
    const attempt = (set: ReturnType<typeof sql>) =>
      asOrg(handle, SEED.orgId, (tx) => tx.execute(sql`update estimates set ${set} where id = ${estimate.id}`)).then(
        () => 'ok',
        (error: { cause?: { code?: string }; code?: string }) => error.cause?.code ?? error.code ?? 'error',
      )
    expect(
      await attempt(sql`customer_signed_at = now(), customer_signature_channel = 'staff_on_behalf', customer_signed_by_user_id = ${STAFF.owner}`),
    ).toBe('23514')
    expect(
      await attempt(sql`customer_signed_at = now(), customer_signature_channel = 'staff_on_behalf', customer_signature_note = ${NOTE}`),
    ).toBe('23514')
    expect(await attempt(sql`customer_signed_at = now(), customer_signature_channel = 'sms', customer_signature_note = ${NOTE}`)).toBe('23514')
    /* The name travels with the signer: required on-behalf, absent otherwise. */
    expect(
      await attempt(
        sql`customer_signed_at = now(), customer_signature_channel = 'staff_on_behalf', customer_signed_by_user_id = ${STAFF.owner}, customer_signature_note = ${NOTE}`,
      ),
    ).toBe('23514')
    expect(await attempt(sql`customer_signed_at = now(), customer_signature_channel = 'sms', customer_signed_by_name = 'Someone'`)).toBe('23514')
    expect(await attempt(sql`customer_signature_channel = 'carrier_pigeon'`)).toBe('23514')
    /* A signer who is no account of this organization (0187's FK). */
    expect(
      await attempt(
        sql`customer_signed_at = now(), customer_signature_channel = 'staff_on_behalf', customer_signed_by_user_id = '01JENOSUCHUSER000000000001', customer_signed_by_name = 'Nobody', customer_signature_note = ${NOTE}`,
      ),
    ).toBe('23503')
  })
})
