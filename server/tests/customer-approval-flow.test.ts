/** Sprint 03 — Customer-approval end-to-end (public route).
 *
 *  Goes through the full customer flow once against a real PostgreSQL:
 *
 *   1. Advisor issues a link (`POST /estimates/:id/issue-approval-link`).
 *   2. The public route loads the estimate by token.
 *   3. The customer requests and verifies an OTP.
 *   4. The customer signs and POSTs `/sign`.
 *   5. The estimate flips to `approved`; a second `/sign` returns 410 `link_used`.
 *
 *  SMS is the `memoryTransport` so the test can read the code off the in-process
 *  store. The harness wires it before `buildApp`, exactly as a real
 *  deployment with `OTP_TRANSPORT=memory` would.
 *
 *  Seeded estimate `EST-0230` is the one `sent` row in the demo org. The
 *  lifecycle tests in `approval-links.test.ts` use the same row but at the
 *  service level; this suite takes the HTTP path.
 */
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { estimates } from '../src/db/schema'
import { startHarness, type Harness } from './harness'

let harness: Harness
let transport: MemoryTransport
let seededEstimateId: string

beforeAll(async () => {
  transport = memoryTransport()
  harness = await startHarness({ otpTransport: transport })

  const [row] = await harness.handle.db
    .select({ id: estimates.id })
    .from(estimates)
    .where(eq(estimates.code, 'EST-0230'))
    .limit(1)
  if (!row) throw new Error('seeded EST-0230 not found')
  seededEstimateId = row.id
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('POST /estimates/:id/issue-approval-link + public sign', () => {
  it('issues a link, runs the full public flow, then refuses a second sign', async () => {
    const advisor = await harness.token('advisor')
    const issue = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${encodeURIComponent(seededEstimateId)}/issue-approval-link`,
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
    const estimate = load.json() as { estimate: { id: string; code: string }; customer: { phone: string } }
    expect(estimate.estimate.code).toBe('EST-0230')
    expect(estimate.customer.phone).toMatch(/^\+?\d/)

    /* 3. Request an OTP — the SMS transport is the in-memory one wired above,
     *    so the test can read the code off the store. */
    transport.clear()
    const otpRequest = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/public/estimates/${encodeURIComponent(issued.token)}/request-otp`,
    })
    expect(otpRequest.statusCode, otpRequest.body).toBe(202)
    const { challengeId, destination } = otpRequest.json() as { challengeId: string; destination: string }
    const code = transport.codeFor(destination)
    expect(code).toMatch(/^\d{6}$/)

    /* 4. Verify the code. */
    const verify = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/public/estimates/${encodeURIComponent(issued.token)}/verify-otp`,
      payload: { code },
    })
    expect(verify.statusCode, verify.body).toBe(200)
    const verified = verify.json() as { verified: boolean; challengeId: string }
    expect(verified.verified).toBe(true)
    void challengeId // referenced for the request body below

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
    const signed = sign.json() as { action: string; estimateStatus: string; evidenceId: string }
    expect(signed.action).toBe('approve')
    expect(signed.estimateStatus).toBe('approved')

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
        challengeId: verified.challengeId,
      },
    })
    expect(second.statusCode, second.body).toBe(410)
    const error = second.json() as { error: { code: string } }
    expect(error.error.code).toBe('link_used')

    /* 7. A fresh link from the same advisor supersedes the prior one — the
     *    prior token is now consumed and refuses with `link_used`, not 200. */
    const issue2 = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${encodeURIComponent(seededEstimateId)}/issue-approval-link`,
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
      url: `/api/v1/public/estimates/${encodeURIComponent(issued.token)}`,
    })
    expect(loadPrior.statusCode, loadPrior.body).toBe(410)
    const priorError = loadPrior.json() as { error: { code: string } }
    expect(priorError.error.code).toBe('link_used')
  })

  it('refuses a sign without a verified OTP challenge', async () => {
    const advisor = await harness.token('advisor')
    const issue = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${encodeURIComponent(seededEstimateId)}/issue-approval-link`,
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
