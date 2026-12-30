import { afterEach, describe, expect, it, vi } from 'vitest'
import { PasskeyDeviceError } from './passkeyEnrolment'

/** The device half of a passkey sign-in.
 *
 *  The server's half has its own suite (`server/tests/mfa-sso.test.ts`); what
 *  matters here is that the app asks the device for an assertion in the shape
 *  the server verifies, that user verification is required — the fingerprint
 *  or face check is the point — and that a device which will not take part is
 *  a device refusal rather than a silent success.
 */

const { passkeySignInSupported, requestPasskeyAssertion } = await import('./passkeySignIn')

const CHALLENGE = {
  challengeId: 'CHALLENGE-1',
  options: { challenge: 'Y2hhbGxlbmdl', rpId: 'salis.test', timeout: 60000 },
}

/** A device that answers the get call the way a platform authenticator does:
 *  an assertion, a signature and the authenticator data. */
function stubDevice(answer?: { rejects?: boolean }) {
  const get = vi.fn(async (_options: unknown) => {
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

afterEach(() => {
  vi.restoreAllMocks()
})

describe('requestPasskeyAssertion', () => {
  it('asks the device to verify its owner and shapes the assertion for the server', async () => {
    const get = stubDevice()

    const assertion = await requestPasskeyAssertion(CHALLENGE)

    expect(assertion.challengeId).toBe('CHALLENGE-1')
    const response = assertion.response as {
      id: string
      rawId: string
      response: { clientDataJSON: string; authenticatorData: string; signature: string }
    }
    expect(response.id).toBe('credential-id')
    expect(response.rawId).toBeTypeOf('string')
    expect(response.response.clientDataJSON).toBeTypeOf('string')
    expect(response.response.authenticatorData).toBeTypeOf('string')
    expect(response.response.signature).toBeTypeOf('string')

    /* User verification is required: the fingerprint, the face or the device
     * passcode. A client that relaxed this would gain nothing — the server
     * requires it again when it verifies. */
    const asked = get.mock.calls[0][0] as unknown as { publicKey: { userVerification: string } }
    expect(asked.publicKey.userVerification).toBe('required')
  })

  it('reports a device that will not take part as a device refusal', async () => {
    stubDevice({ rejects: true })
    await expect(requestPasskeyAssertion(CHALLENGE)).rejects.toBeInstanceOf(PasskeyDeviceError)
  })

  it('says a device with no authenticator cannot sign in at all', async () => {
    Object.defineProperty(globalThis, 'PublicKeyCredential', { value: undefined, configurable: true })
    expect(passkeySignInSupported()).toBe(false)
    await expect(requestPasskeyAssertion(CHALLENGE)).rejects.toBeInstanceOf(PasskeyDeviceError)
  })
})
