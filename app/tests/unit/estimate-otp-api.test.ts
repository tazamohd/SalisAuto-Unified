import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEstimateOtpApi, createPublicEstimateApi, RepositoryError } from '@/data/repository'

/** The estimate-OTP transport (S2-T10): exactly what goes on the wire, and how
 *  each server answer comes back.
 *
 *  The verify route (server/src/routes/estimate-otp.ts) answers a wrong code
 *  with 401 and a dead challenge with 410, each with `{ verified: false,
 *  reason }` — a verdict, not the error envelope. Those must RESOLVE so the
 *  screen can word them; a 401 that does carry the error envelope (no or
 *  expired session) must still REJECT as `unauthenticated`. */

interface Call {
  url: string
  init: RequestInit
}
let calls: Call[]
let respond: () => Response

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

beforeEach(() => {
  calls = []
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: String(input), init })
    return respond()
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const api = createEstimateOtpApi('https://api.test/')

describe('estimate OTP — request', () => {
  it('POSTs {} to the encoded estimate path', async () => {
    respond = () => json({ challengeId: 'c1', expiresAt: '2026-10-01T00:00:00Z', destination: '••• 4471' }, 200)
    await expect(api.request('EST 1')).resolves.toMatchObject({ destination: '••• 4471' })
    expect(calls[0]!.url).toBe('https://api.test/estimates/EST%201/request-approval-otp')
    expect(calls[0]!.init.method).toBe('POST')
    expect(calls[0]!.init.body).toBe('{}')
    // The init-only option never leaks into fetch.
    expect('acceptBody' in calls[0]!.init).toBe(false)
  })

  it('rejects the SMS 503 as a RepositoryError carrying the status', async () => {
    respond = () =>
      json({ error: { code: 'external_dependency_unavailable', message: 'SMS provider is not configured.' } }, 503)
    const failure = await api.request('EST-1').catch((e: unknown) => e)
    expect(failure).toBeInstanceOf(RepositoryError)
    expect((failure as RepositoryError).status).toBe(503)
    expect((failure as RepositoryError).code).toBe('external_dependency_unavailable')
  })
})

describe('estimate OTP — verify', () => {
  it('POSTs the challenge id with the code (DEF-004)', async () => {
    respond = () => json({ verified: true, challengeId: 'c1' }, 200)
    await api.verify('EST-1', 'c1', '123456')
    expect(calls[0]!.url).toBe('https://api.test/estimates/EST-1/verify-approval-otp')
    expect(calls[0]!.init.method).toBe('POST')
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ challengeId: 'c1', code: '123456' })
    expect('acceptBody' in calls[0]!.init).toBe(false)
  })

  it('resolves a 200 verification', async () => {
    respond = () => json({ verified: true, challengeId: 'c1' }, 200)
    await expect(api.verify('EST-1', 'c1', '123456')).resolves.toEqual({ verified: true, challengeId: 'c1' })
  })

  it('resolves a wrong-code 401 verdict instead of throwing', async () => {
    respond = () => json({ verified: false, reason: 'wrong_code', attemptsLeft: 2 }, 401)
    await expect(api.verify('EST-1', 'c1', '000000')).resolves.toEqual({
      verified: false,
      reason: 'wrong_code',
      attemptsLeft: 2,
    })
  })

  it('resolves a dead-challenge 410 verdict instead of throwing', async () => {
    respond = () => json({ verified: false, reason: 'expired' }, 410)
    await expect(api.verify('EST-1', 'c1', '123456')).resolves.toEqual({ verified: false, reason: 'expired' })
  })

  it('still rejects a 401 that carries the error envelope (no session)', async () => {
    respond = () => json({ error: { code: 'unauthenticated', message: 'x' } }, 401)
    const failure = await api.verify('EST-1', 'c1', '123456').catch((e: unknown) => e)
    expect(failure).toBeInstanceOf(RepositoryError)
    expect((failure as RepositoryError).code).toBe('unauthenticated')
  })
})

describe('estimate OTP — sign (DF-007 step 3)', () => {
  it('POSTs the signature with the proven challenge to customer-sign', async () => {
    respond = () =>
      json(
        {
          signed: true,
          challengeId: 'c1',
          customerSignedAt: '2026-12-09T00:00:00Z',
          estimateStatus: 'sent',
          evidenceId: 'ev1',
        },
        200,
      )
    await expect(
      api.sign('EST 1', { challengeId: 'c1', version: 3, totalHalalas: 50_000, signatureShape: 'typed', fullName: 'Ahmed', consent: true }),
    ).resolves.toMatchObject({ signed: true, evidenceId: 'ev1' })
    expect(calls[0]!.url).toBe('https://api.test/estimates/EST%201/customer-sign')
    expect(calls[0]!.init.method).toBe('POST')
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({
      challengeId: 'c1',
      version: 3,
      totalHalalas: 50_000,
      signatureShape: 'typed',
      fullName: 'Ahmed',
      consent: true,
    })
  })

  it('rejects an unverified or outlived challenge as the 400 it is', async () => {
    respond = () =>
      json({ error: { code: 'bad_request', message: 'Confirm a fresh code, then approve.', field: 'challengeId' } }, 400)
    const failure = await api
      .sign('EST-1', { challengeId: 'c1', version: 3, totalHalalas: 50_000, signatureShape: 'drawn', signatureSvgPath: 'M1 1 L2 2' })
      .catch((e: unknown) => e)
    expect(failure).toBeInstanceOf(RepositoryError)
    expect((failure as RepositoryError).status).toBe(400)
  })

  it('rejects a replayed challenge as the 409 conflict it is', async () => {
    respond = () => json({ error: { code: 'conflict', message: 'This code has already been used to sign this estimate.' } }, 409)
    const failure = await api
      .sign('EST-1', { challengeId: 'c1', version: 3, totalHalalas: 50_000, signatureShape: 'typed', fullName: 'Ahmed', consent: true })
      .catch((e: unknown) => e)
    expect(failure).toBeInstanceOf(RepositoryError)
    expect((failure as RepositoryError).code).toBe('conflict')
  })
})

describe('the public approval link — verify', () => {
  const link = createPublicEstimateApi('https://api.test')

  it.each([
    [401, { verified: false, reason: 'wrong_code', attemptsLeft: 2 }],
    [410, { verified: false, reason: 'expired' }],
  ])('resolves a %i verdict instead of throwing', async (status, verdict) => {
    respond = () => json(verdict, status)
    await expect(link.verifyOtp('tok', 'c1', '000000')).resolves.toEqual(verdict)
  })

  it('still rejects a 410 that says the link itself is spent', async () => {
    respond = () => json({ error: { code: 'link_used', message: 'x' } }, 410)
    await expect(link.verifyOtp('tok', 'c1', '000000')).rejects.toMatchObject({ code: 'link_used', status: 410 })
  })
})
