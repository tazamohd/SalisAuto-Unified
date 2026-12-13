import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** The passkey sign-in exchange: the server's challenge, the device's
 *  assertion, the server's verification.
 *
 *  Three things can refuse, and they are reported differently because the
 *  remedy is different: the server may refuse the challenge (WebAuthn is not
 *  configured on this deployment), the server may refuse the verification (the
 *  passkey did not verify), or the device may refuse to take part at all — in
 *  which case nothing is ever sent, because there is nothing to send.
 */

const authFetch = vi.hoisted(() => vi.fn())

vi.mock('./auth-fetch', async (importOriginal) => {
  const mod = await importOriginal<typeof import('./auth-fetch')>()
  return { ...mod, authFetch }
})
vi.mock('@/data/repository/active', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository/active')>()
  return { ...mod, API_URL: 'https://api.test' }
})

const { exchangePasskeyForSession } = await import('./passkey-sign-in')

const CHALLENGE = {
  challengeId: 'CHALLENGE-1',
  options: { challenge: 'Y2hhbGxlbmdl', rpId: 'salis.test', timeout: 60000 },
}

const TOKENS = {
  accessToken: 'ACCESS-1',
  refreshToken: 'REFRESH-1',
  expiresIn: 900,
  user: { id: 'USER-1', email: 'owner@salis.test', name: 'Owner', role: 'owner', orgId: 'ORG-1', branchId: null },
}

/** A device that answers the get call with an assertion. */
function stubDevice(answer?: { rejects?: boolean }) {
  const get = vi.fn(async () => {
    if (answer?.rejects) throw new Error('The operation was aborted')
    return {
      id: 'credential-id',
      rawId: new Uint8Array([1, 2, 3]).buffer,
      type: 'public-key',
      getClientExtensionResults: () => ({}),
      response: {
        authenticatorData: new Uint8Array([4, 5]).buffer,
        clientDataJSON: new Uint8Array([6, 7]).buffer,
        signature: new Uint8Array([8, 9]).buffer,
      },
    }
  })
  Object.defineProperty(globalThis, 'PublicKeyCredential', { value: class {}, configurable: true })
  Object.defineProperty(navigator, 'credentials', { value: { get }, configurable: true })
  return get
}

beforeEach(() => {
  authFetch.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('exchangePasskeyForSession', () => {
  it('asks for a challenge, lets the device answer it, and returns the server\'s token pair', async () => {
    stubDevice()
    authFetch
      .mockResolvedValueOnce({ ok: true, status: 200, body: CHALLENGE })
      .mockResolvedValueOnce({ ok: true, status: 200, body: TOKENS })

    const result = await exchangePasskeyForSession()

    expect(result.ok).toBe(true)
    expect(authFetch).toHaveBeenCalledTimes(2)
    expect(authFetch.mock.calls[0][0]).toBe('/biometric/challenge')
    expect(authFetch.mock.calls[1][0]).toBe('/biometric/verify')
    const body = JSON.parse(authFetch.mock.calls[1][1].body as string)
    expect(body.challengeId).toBe('CHALLENGE-1')
    expect(body.response.id).toBe('credential-id')
    if (result.ok) expect(result.tokens.accessToken).toBe('ACCESS-1')
  })

  it('reports the server\'s refusal when WebAuthn is not configured', async () => {
    stubDevice()
    authFetch.mockResolvedValueOnce({
      ok: false,
      status: 503,
      body: { error: { code: 'external_dependency_unavailable', message: 'WebAuthn is not configured.' } },
    })

    const result = await exchangePasskeyForSession()

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('external_dependency_unavailable')
    /* The device is never asked once the server has refused. */
    expect(authFetch).toHaveBeenCalledTimes(1)
  })

  it('reports a passkey the server would not verify as a refusal', async () => {
    stubDevice()
    authFetch
      .mockResolvedValueOnce({ ok: true, status: 200, body: CHALLENGE })
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        body: { error: { code: 'unauthenticated', message: 'That passkey could not be verified.' } },
      })

    const result = await exchangePasskeyForSession()

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('unauthenticated')
  })

  it('never sends anything when the device will not take part', async () => {
    stubDevice({ rejects: true })
    authFetch.mockResolvedValueOnce({ ok: true, status: 200, body: CHALLENGE })

    const result = await exchangePasskeyForSession()

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('cancelled')
    expect(authFetch).toHaveBeenCalledTimes(1)
  })
})
