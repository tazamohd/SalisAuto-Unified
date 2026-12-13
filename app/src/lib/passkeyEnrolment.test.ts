import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RepositoryError } from '@/data/repository/types'

/** The passkey enrolment seam: the app's half of the server's WebAuthn
 *  registration. The server's half has its own suite
 *  (`server/tests/mfa-sso.test.ts`); what matters here is that the app asks
 *  the server for the challenge, lets the device make the key, and reports
 *  success only when the server answers 201 — and that a refusal and a
 *  device that will not take part are two different failures with two
 *  different remedies.
 */

const request = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository/http', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository/http')>()
  return { ...mod, request }
})
vi.mock('@/data/repository/active', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository/active')>()
  return { ...mod, API_URL: 'https://api.test' }
})

const { PasskeyDeviceError, createPasskeyCredential, enrolPasskey, passkeysSupported } = await import(
  './passkeyEnrolment'
)

const OPTIONS = {
  challenge: 'Y2hhbGxlbmdl',
  rp: { id: 'salis.test', name: 'SALIS' },
  user: { id: 'dXNlci1pZA', name: 'owner@salis.test', displayName: 'Owner' },
  pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
  timeout: 60000,
  attestation: 'none',
}

/** A device that answers the create call the way a platform authenticator
 *  does: an attestation, a client-data blob and the id. */
function stubDevice(answer?: { rejects?: boolean }) {
  const create = vi.fn(async (_options: unknown) => {
    if (answer?.rejects) throw new Error('The operation was aborted')
    return {
      id: 'credential-id',
      rawId: new Uint8Array([1, 2, 3]).buffer,
      type: 'public-key',
      getClientExtensionResults: () => ({}),
      response: {
        attestationObject: new Uint8Array([4, 5]).buffer,
        clientDataJSON: new Uint8Array([6, 7]).buffer,
        getTransports: () => ['internal'],
      },
    }
  })
  Object.defineProperty(globalThis, 'PublicKeyCredential', { value: class {}, configurable: true })
  Object.defineProperty(navigator, 'credentials', { value: { create }, configurable: true })
  return create
}

beforeEach(() => {
  request.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('enrolPasskey', () => {
  it('asks the server for the challenge, lets the device make the key, and reports the server\'s answer', async () => {
    const create = stubDevice()
    request
      .mockResolvedValueOnce({ challengeId: 'CHALLENGE-1', options: OPTIONS })
      .mockResolvedValueOnce({ id: 'CREDENTIAL-1', deviceType: 'singleDevice', backedUp: true })

    const enrolled = await enrolPasskey('This device')

    expect(enrolled.id).toBe('CREDENTIAL-1')
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls[0][0]).toBe('https://api.test/auth/biometric/enrol')
    expect(request.mock.calls[0][1]).toMatchObject({ method: 'POST' })
    expect(request.mock.calls[1][0]).toBe('https://api.test/auth/biometric/enrol/verify')

    const body = JSON.parse(request.mock.calls[1][1].body as string)
    expect(body.challengeId).toBe('CHALLENGE-1')
    expect(body.name).toBe('This device')
    /* The attestation the device produced, in the shape the server verifies. */
    expect(body.response.id).toBe('credential-id')
    expect(body.response.response.clientDataJSON).toBeTypeOf('string')
    expect(body.response.response.attestationObject).toBeTypeOf('string')

    /* The fingerprint or face check is the point of this screen, so the
     * device is asked for user verification. */
    const asked = create.mock.calls[0][0] as unknown as {
      publicKey: { authenticatorSelection: { userVerification: string } }
    }
    expect(asked.publicKey.authenticatorSelection.userVerification).toBe('required')
  })

  it('surfaces the server\'s bilingual refusal when WebAuthn is not configured', async () => {
    stubDevice()
    request.mockRejectedValue(
      new RepositoryError('external_dependency_unavailable', 'WebAuthn is not configured.', {
        status: 503,
        messages: { en: 'Biometric sign-in is not configured on this server.', ar: 'الدخول بالبصمة غير مُعدّ على هذا الخادم.' },
      }),
    )

    await expect(enrolPasskey('This device')).rejects.toMatchObject({
      status: 503,
      messages: {
        en: 'Biometric sign-in is not configured on this server.',
        ar: 'الدخول بالبصمة غير مُعدّ على هذا الخادم.',
      },
    })
    /* The device is never asked once the server has refused. */
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('reports a refused attestation as the server\'s refusal, and enrols nothing', async () => {
    stubDevice()
    request
      .mockResolvedValueOnce({ challengeId: 'CHALLENGE-1', options: OPTIONS })
      .mockRejectedValueOnce(new RepositoryError('bad_request', 'The passkey could not be verified.', { status: 400 }))

    await expect(enrolPasskey('This device')).rejects.toMatchObject({ status: 400 })
  })

  it('reports a device that will not take part as a device refusal, not a server one', async () => {
    stubDevice({ rejects: true })
    request.mockResolvedValueOnce({ challengeId: 'CHALLENGE-1', options: OPTIONS })

    await expect(enrolPasskey('This device')).rejects.toBeInstanceOf(PasskeyDeviceError)
    /* Nothing was verified, so the credential is not stored. */
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('says a device with no WebAuthn cannot enrol at all', async () => {
    Object.defineProperty(globalThis, 'PublicKeyCredential', { value: undefined, configurable: true })
    expect(passkeysSupported()).toBe(false)
    await expect(createPasskeyCredential(OPTIONS)).rejects.toBeInstanceOf(PasskeyDeviceError)
  })
})
