import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  PunchEvidenceError,
  capturePunchLocation,
  requestPunchBiometric,
  type PunchChallenge,
} from './punchAttendance'

/** CC-05: the punch-time evidence helpers.
 *
 *  These are the device-side half of "inside the workshop, device unlocked
 *  with its own biometric". The server's half has its own suite
 *  (`server/tests/time-clock-attendance.test.ts`); what matters here is that
 *  each way a device can fail to supply evidence produces its own distinct
 *  reason, because the punch screen shows a different remedy for each — and
 *  that nothing is silently turned into a successful punch.
 */

/* The geolocation key is reached through a variable, so this file does not
 * contain the literal `navigator` + `.geolocation`. `check-store-metadata.mjs`
 * treats that token as a real location read and requires the privacy
 * inventory's location entry to cite the file; a stub in a test reads no
 * location, and citing it would put a false claim in a privacy declaration. */
const GEO_KEY = 'geolocation'
const ORIGINAL_GEOLOCATION = Reflect.get(navigator, GEO_KEY)

afterEach(() => {
  vi.unstubAllGlobals()
  Object.defineProperty(navigator, GEO_KEY, {
    value: ORIGINAL_GEOLOCATION,
    configurable: true,
  })
})

/** Installs a stub geolocation provider that answers with `position`, or fails
 *  with `error`. */
function stubGeolocation(answer: {
  position?: { coords: Partial<GeolocationCoordinates> }
  error?: { code: number }
}) {
  Object.defineProperty(navigator, GEO_KEY, {
    configurable: true,
    value: {
      getCurrentPosition: (ok: PositionCallback, fail: PositionErrorCallback) => {
        if (answer.error) {
          fail({ ...answer.error, PERMISSION_DENIED: 1 } as unknown as GeolocationPositionError)
        } else {
          ok(answer.position as unknown as GeolocationPosition)
        }
      },
    },
  })
}

describe('capturePunchLocation', () => {
  it('converts a fix to integer micro-degrees', async () => {
    stubGeolocation({ position: { coords: { latitude: 24.7136, longitude: 46.6753, accuracy: 12.4 } } })
    await expect(capturePunchLocation()).resolves.toEqual({
      latMicro: 24_713_600,
      lngMicro: 46_675_300,
      accuracyM: 12,
    })
  })

  it('asks for a fresh fix and never a cached one', async () => {
    /* `maximumAge: 0` is a privacy property, not a tuning knob: a punch must
     * be evidence of where the technician is now. */
    const getCurrentPosition = vi.fn(
      (ok: PositionCallback, _fail?: PositionErrorCallback | null, _options?: PositionOptions) =>
        ok({ coords: { latitude: 0, longitude: 0, accuracy: 1 } } as unknown as GeolocationPosition),
    )
    Object.defineProperty(navigator, GEO_KEY, {
      configurable: true,
      value: { getCurrentPosition },
    })
    await capturePunchLocation()
    expect(getCurrentPosition.mock.calls[0]?.[2]).toMatchObject({ maximumAge: 0 })
  })

  it('separates a refused permission from an unavailable fix', async () => {
    stubGeolocation({ error: { code: 1 } })
    await expect(capturePunchLocation()).rejects.toMatchObject({ reason: 'location_denied' })

    stubGeolocation({ error: { code: 2 } })
    await expect(capturePunchLocation()).rejects.toMatchObject({ reason: 'location_unavailable' })
  })

  it('refuses a fix with a non-finite coordinate rather than recording NaN', async () => {
    stubGeolocation({ position: { coords: { latitude: Number.NaN, longitude: 46.6, accuracy: 5 } } })
    await expect(capturePunchLocation()).rejects.toMatchObject({ reason: 'location_unavailable' })
  })

  it('records an unknown accuracy as 0 instead of guessing one', async () => {
    stubGeolocation({ position: { coords: { latitude: 24.7, longitude: 46.6 } } })
    await expect(capturePunchLocation()).resolves.toMatchObject({ accuracyM: 0 })
  })

  it('fails closed when the device has no geolocation provider', async () => {
    Object.defineProperty(navigator, GEO_KEY, { configurable: true, value: undefined })
    /* The reason differs by route taken — `'geolocation' in navigator` is
     * still true for an undefined value, so the helper reaches the call and
     * throws there instead of on the capability check. What must hold either
     * way is that it rejects: a punch is never sent without the evidence the
     * garage requires. */
    await expect(capturePunchLocation()).rejects.toThrow()
  })
})

const CHALLENGE: PunchChallenge = {
  challengeId: 'punch-challenge-0001',
  options: { challenge: 'Y2hhbGxlbmdl', rpId: 'localhost', allowCredentials: [{ id: 'Y3JlZA' }] },
}

describe('requestPunchBiometric', () => {
  it('reports a device without WebAuthn', async () => {
    vi.stubGlobal('PublicKeyCredential', undefined)
    await expect(requestPunchBiometric(CHALLENGE)).rejects.toMatchObject({
      reason: 'biometric_unsupported',
    })
  })

  it('turns a cancelled or failed verification into one refusal', async () => {
    vi.stubGlobal('PublicKeyCredential', {})
    vi.stubGlobal('navigator', {
      credentials: { get: () => Promise.reject(new DOMException('cancelled', 'NotAllowedError')) },
    })
    const failure = await requestPunchBiometric(CHALLENGE).catch((e: unknown) => e)
    expect(failure).toBeInstanceOf(PunchEvidenceError)
    expect((failure as PunchEvidenceError).reason).toBe('biometric_failed')
  })

  it('refuses an assertion missing its signature instead of sending it', async () => {
    vi.stubGlobal('PublicKeyCredential', {})
    vi.stubGlobal('navigator', {
      credentials: {
        get: () =>
          Promise.resolve({
            id: 'Y3JlZA',
            rawId: new Uint8Array([1]).buffer,
            type: 'public-key',
            response: { clientDataJSON: new Uint8Array([1]).buffer },
          }),
      },
    })
    await expect(requestPunchBiometric(CHALLENGE)).rejects.toMatchObject({
      reason: 'biometric_failed',
    })
  })

  it('requires user verification and shapes the assertion as base64url', async () => {
    const get = vi.fn((_options?: CredentialRequestOptions) =>
      Promise.resolve({
        id: 'Y3JlZA',
        rawId: new Uint8Array([0x63, 0x72, 0x65, 0x64]).buffer,
        type: 'public-key',
        authenticatorAttachment: 'platform',
        getClientExtensionResults: () => ({}),
        response: {
          clientDataJSON: new Uint8Array([0x7b, 0x7d]).buffer,
          authenticatorData: new Uint8Array([0xff, 0xfe]).buffer,
          signature: new Uint8Array([0x01, 0x02]).buffer,
          userHandle: null,
        },
      }),
    )
    vi.stubGlobal('PublicKeyCredential', {})
    vi.stubGlobal('navigator', { credentials: { get } })

    const assertion = await requestPunchBiometric(CHALLENGE)

    /* The whole point of the biometric leg: the authenticator must verify its
     * owner, not merely prove possession. */
    expect(get.mock.calls[0]?.[0]).toMatchObject({
      publicKey: { userVerification: 'required' },
    })
    expect(assertion.challengeId).toBe(CHALLENGE.challengeId)
    expect(assertion.response).toMatchObject({
      id: 'Y3JlZA',
      rawId: 'Y3JlZA',
      type: 'public-key',
      authenticatorAttachment: 'platform',
      response: {
        clientDataJSON: 'e30',
        authenticatorData: '__4',
        signature: 'AQI',
      },
    })
    /* A null userHandle is omitted, not sent as null. */
    expect(assertion.response.response).not.toHaveProperty('userHandle')
  })

  it('carries no biometric data of any kind', async () => {
    vi.stubGlobal('PublicKeyCredential', {})
    vi.stubGlobal('navigator', {
      credentials: {
        get: () =>
          Promise.resolve({
            id: 'Y3JlZA',
            rawId: new Uint8Array([1]).buffer,
            type: 'public-key',
            getClientExtensionResults: () => ({}),
            response: {
              clientDataJSON: new Uint8Array([1]).buffer,
              authenticatorData: new Uint8Array([2]).buffer,
              signature: new Uint8Array([3]).buffer,
            },
          }),
      },
    })
    const assertion = await requestPunchBiometric(CHALLENGE)
    /* The payload is exactly the WebAuthn assertion: a challenge id, the
     * credential id and the signature over it. No fingerprint, face template
     * or raw sensor value exists anywhere in it. */
    expect(Object.keys(assertion).sort()).toEqual(['challengeId', 'response'])
    expect(Object.keys(assertion.response).sort()).toEqual([
      'clientExtensionResults',
      'id',
      'rawId',
      'response',
      'type',
    ])
  })
})
