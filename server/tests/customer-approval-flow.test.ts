/** Sprint 03 — Customer-approval end-to-end (public route).
 *
 *  Goes through the full customer flow once against a real PostgreSQL:
 *
 *   1. Advisor issues a link (`POST /estimates/:id/issue-approval-link`).
 *   2. The public route loads the estimate by token.
 *   3. The customer requests and verifies an OTP.
 *   4. The customer signs and POSTs `/sign`.
 *   5. The customer's acceptance is recorded on the estimate — its status is
 *      left for staff `/approve` (ceiling + SoD) — and a second `/sign`
 *      returns 410 `link_used`.
 *
 *  SMS is the `memoryTransport` so the test can read the code off the in-process
 *  store. The harness wires it before `buildApp`, exactly as a real
 *  deployment with `OTP_TRANSPORT=memory` would.
 *
 *  Seeded estimate `EST-0230` is the one `sent` row in the demo org. The
 *  lifecycle tests in `approval-links.test.ts` use the same row but at the
 *  service level; this suite takes the HTTP path.
 */
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { approvalLinks, customers, estimateLines, estimates } from '../src/db/schema'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let transport: MemoryTransport
/** The template the fresh estimates are cut from, read once at startup. */
let template: { orgId: string; branchId: string | null; customerId: string; customerName: string; vehicleLabel: string; phone: string }

beforeAll(async () => {
  transport = memoryTransport()
  harness = await startHarness({ otpTransport: transport })

  /* RLS is FORCE-d, so this read has to carry the demo org's context — off
   * the bare pool it matches nothing and the suite fails at setup. */
  const row = await inSeedOrg(async (tx) => {
    const [found] = await tx
      .select({
        orgId: estimates.orgId,
        branchId: estimates.branchId,
        customerId: estimates.customerId,
        customerName: estimates.customerName,
        vehicleLabel: estimates.vehicleLabel,
        phone: customers.phone,
      })
      .from(estimates)
      .innerJoin(customers, eq(customers.id, estimates.customerId))
      .where(eq(estimates.code, 'EST-0230'))
      .limit(1)
    return found
  })
  if (!row?.customerId) throw new Error('seeded EST-0230 not found, or it names no customer')
  template = { ...row, customerId: row.customerId }
}, 120_000)

/** The link is the only credential on these routes and links get forwarded, so
 *  no response may carry the customer's full number. Compared on digits alone,
 *  without the country code, so no spacing or local format slips through. */
function expectNoFullPhone(response: { body: string }): void {
  const subscriber = template.phone.replace(/\D/g, '').slice(-9)
  expect(subscriber).toHaveLength(9)
  expect(response.body.replace(/[\s()+-]/g, '')).not.toContain(subscriber)
}

function inSeedOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(harness.handle.db, systemPrincipal(harness.env.PUBLIC_LEAD_ORG_ID, 'test'), fn)
}

/** A brand-new estimate in `sent`, for one test's exclusive use.
 *
 *  Signing consumes the estimate's link and records the customer's signature
 *  on it — so a suite that shared one seeded row would pass or fail on test
 *  order. Each test gets its own. */
async function freshSentEstimate(): Promise<{ id: string; code: string }> {
  const id = ulid()
  const code = `EST-${id.slice(-10)}`
  await inSeedOrg(async (tx) => {
    await tx.insert(estimates).values({
      id,
      orgId: template.orgId,
      branchId: template.branchId,
      code,
      customerId: template.customerId,
      customerName: template.customerName,
      vehicleLabel: template.vehicleLabel,
      subtotalHalalas: 313_044,
      taxHalalas: 46_956,
      totalHalalas: 360_000,
      status: 'sent',
      submittedBy: SEED.systemUserId,
    })
  })
  return { id, code }
}

afterAll(async () => {
  await harness?.close()
})

describe('POST /estimates/:id/issue-approval-link + public sign', () => {
  it('issues a link, runs the full public flow, then refuses a second sign', async () => {
    const estimate = await freshSentEstimate()
    const lineId = ulid()
    await inSeedOrg((tx) =>
      tx.insert(estimateLines).values({
        id: lineId,
        orgId: template.orgId,
        branchId: template.branchId,
        estimateId: estimate.id,
        description: 'Brake service',
        kind: 'labour',
        qty: 1,
        unitPriceHalalas: 313_044,
        sort: 0,
      }),
    )
    const advisor = await harness.token('advisor')
    const issue = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${encodeURIComponent(estimate.id)}/issue-approval-link`,
      headers: { authorization: `Bearer ${advisor}` },
    })
    expect(issue.statusCode, issue.body).toBe(201)
    const issued = issue.json() as { token: string; url: string; expiresAt: string; estimateVersion: number }

    /* 1. The plaintext token came back once. */
    expect(typeof issued.token).toBe('string')
    expect(issued.token.length).toBeGreaterThanOrEqual(32)

    /* 2. The public route loads by token. */
    const load = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/public/estimates/${encodeURIComponent(issued.token)}`,
    })
    expect(load.statusCode, load.body).toBe(200)
    const loaded = load.json() as { estimate: { id: string; code: string }; customer: Record<string, unknown> }
    expect(loaded.estimate.code).toBe(estimate.code)
    expect(loaded.customer).toEqual({ name: expect.any(String) })
    expectNoFullPhone(load)

    const quoted = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/public/estimates/${encodeURIComponent(issued.token)}/quote`,
      payload: { acceptedLineIds: [lineId] },
    })
    expect(quoted.statusCode, quoted.body).toBe(200)
    expectNoFullPhone(quoted)

    /* 3. Request an OTP — the SMS transport is the in-memory one wired above,
     *    so the test can read the code off the store. */
    transport.clear()
    const otpRequest = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/public/estimates/${encodeURIComponent(issued.token)}/request-otp`,
    })
    expect(otpRequest.statusCode, otpRequest.body).toBe(202)
    expectNoFullPhone(otpRequest)
    const { challengeId, destination } = otpRequest.json() as { challengeId: string; destination: string }
    /* `destination` is masked — the route must not echo a full phone number to
     * an unauthenticated caller — so the transport is keyed on the real one. */
    expect(template.phone).toContain(destination.replace(/\D/g, ''))
    const code = transport.codeFor(template.phone)
    expect(code).toMatch(/^\d{6}$/)

    /* 4. Verify the code — against the challenge the request returned, which
     *    is what binds the code to this estimate (DEF-004). */
    const verify = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/public/estimates/${encodeURIComponent(issued.token)}/verify-otp`,
      payload: { challengeId, code },
    })
    expect(verify.statusCode, verify.body).toBe(200)
    expectNoFullPhone(verify)
    const verified = verify.json() as { verified: boolean; challengeId: string }
    expect(verified.verified).toBe(true)
    expect(verified.challengeId).toBe(challengeId)

    /* 5. Sign. */
    const sign = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/public/estimates/${encodeURIComponent(issued.token)}/sign`,
      payload: {
        action: 'approve',
        signatureShape: 'typed',
        fullName: 'Mohammed Hassan',
        consent: true,
        challengeId: verified.challengeId,
      },
    })
    expect(sign.statusCode, sign.body).toBe(200)
    expectNoFullPhone(sign)
    const signed = sign.json() as { action: string; estimateStatus: string; evidenceId: string }
    expect(signed.action).toBe('approve')
    /* The customer's acceptance, not the shop's approval: the status waits for
     * staff `/approve`, which still runs its ceiling and SoD checks. */
    expect(signed.estimateStatus).toBe('sent')

    /* 6. A second sign attempt is refused with 410 link_used. */
    const second = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/public/estimates/${encodeURIComponent(issued.token)}/sign`,
      payload: {
        action: 'reject',
        signatureShape: 'typed',
        fullName: 'X',
        consent: true,
        reason: 'too late',
        reasonCategory: 'other',
        challengeId: verified.challengeId,
      },
    })
    expect(second.statusCode, second.body).toBe(410)
    expectNoFullPhone(second)
    const error = second.json() as { error: { code: string } }
    expect(error.error.code).toBe('link_used')

    /* 7. Re-issuing supersedes the prior link. This runs on its own estimate,
     *    so the assertion does not depend on what the sign above left behind. */
    const supersede = await freshSentEstimate()
    const first = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${encodeURIComponent(supersede.id)}/issue-approval-link`,
      headers: { authorization: `Bearer ${advisor}` },
    })
    expect(first.statusCode, first.body).toBe(201)
    const firstToken = (first.json() as { token: string }).token

    const issue2 = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${encodeURIComponent(supersede.id)}/issue-approval-link`,
      headers: { authorization: `Bearer ${advisor}` },
    })
    expect(issue2.statusCode, issue2.body).toBe(201)
    const issued2 = issue2.json() as { token: string }
    const load2 = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/public/estimates/${encodeURIComponent(issued2.token)}`,
    })
    expect(load2.statusCode, load2.body).toBe(200)
    /* The prior token is now consumed (the new issuance invalidated it). */
    const loadPrior = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/public/estimates/${encodeURIComponent(firstToken)}`,
    })
    expect(loadPrior.statusCode, loadPrior.body).toBe(410)
    const priorError = loadPrior.json() as { error: { code: string } }
    expect(priorError.error.code).toBe('link_used')
  })

  it('refuses a signature when the estimate changes while it is being sent', async () => {
    const estimate = await freshSentEstimate()
    const issue = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${estimate.id}/issue-approval-link`,
      headers: { authorization: `Bearer ${await harness.token('advisor')}` },
    })
    expect(issue.statusCode, issue.body).toBe(201)
    const { token } = issue.json() as { token: string }
    const challengeId = ulid()
    await inSeedOrg((tx) =>
      tx.update(approvalLinks).set({ signatureChallengeId: challengeId }).where(eq(approvalLinks.estimateId, estimate.id)),
    )

    /* The change is written but not committed, so the signature reads the old
     * version, then waits for the row. */
    const signing = await inSeedOrg(async (tx) => {
      await tx.update(estimates).set({ notes: 'A line was declined.' }).where(eq(estimates.id, estimate.id))
      const response = harness.app.inject({
        method: 'POST',
        url: `/api/v1/public/estimates/${token}/sign`,
        payload: { action: 'approve', signatureShape: 'typed', fullName: 'Mohammed Hassan', consent: true, challengeId },
      })
      const sent = response.then((value) => value)
      let waiting = false
      for (let i = 0; i < 100 && !waiting; i += 1) {
        const [row] = (await tx.execute(
          sql`select exists (select 1 from pg_locks where not granted and pg_backend_pid() = any(pg_blocking_pids(pid))) as waiting`,
        )) as unknown as { waiting: boolean }[]
        waiting = row?.waiting ?? false
        if (!waiting) await new Promise((resolve) => setTimeout(resolve, 50))
      }
      expect(waiting).toBe(true)
      return { sent }
    })
    const answer = await signing.sent
    expect(answer.statusCode, answer.body).toBe(409)
    expect(answer.body).toContain('changed after the link was sent')
    const [row] = await inSeedOrg((tx) => tx.select().from(estimates).where(eq(estimates.id, estimate.id)))
    expect(row!.customerSignedAt).toBeNull()
  })

  it('refuses a sign without a verified OTP challenge', async () => {
    const estimate = await freshSentEstimate()
    const advisor = await harness.token('advisor')
    const issue = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${encodeURIComponent(estimate.id)}/issue-approval-link`,
      headers: { authorization: `Bearer ${advisor}` },
    })
    expect(issue.statusCode, issue.body).toBe(201)
    const { token } = issue.json() as { token: string }

    const sign = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/public/estimates/${encodeURIComponent(token)}/sign`,
      payload: {
        action: 'approve',
        signatureShape: 'typed',
        fullName: 'X',
        consent: true,
        challengeId: '01JNOSUCHCHALLENGE00000000',
      },
    })
    expect(sign.statusCode, sign.body).toBe(400)
  })
})
