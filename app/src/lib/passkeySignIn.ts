/** Sign-in with a passkey — the app's half of the server's WebAuthn
 *  authentication.
 *
 *  Enrolment (`passkeyEnrolment.ts`) makes the key; this file uses it. The
 *  exchange is username-less: the server's options carry no
 *  `allowCredentials`, so the browser offers whatever passkeys it holds for
 *  this relying party and the request says nothing about which accounts
 *  exist. The assertion names the credential, and the credential names the
 *  user — the server never learns who is signing in before the credential
 *  does.
 *
 *  **User verification is required**, and it is the whole point of a passkey
 *  sign-in: the authenticator checks a fingerprint, a face or the device
 *  passcode. The server requires it again when it verifies, so a client that
 *  relaxed this value would gain nothing.
 *
 *  Nothing about the fingerprint or the face reaches this code: WebAuthn's
 *  user verification happens inside the authenticator, and what travels is a
 *  signed assertion.
 */
import { PasskeyDeviceError, fromBase64Url, toBase64Url } from './passkeyEnrolment'

/** `POST /auth/biometric/challenge` — the server's challenge and the options
 *  the device answers. `options` is a
 *  `PublicKeyCredentialRequestOptionsJSON` (base64url strings). */
export interface PasskeySignInChallenge {
  challengeId: string
  options: {
    challenge: string
    rpId?: string
    timeout?: number
    userVerification?: string
    allowCredentials?: { id: string; type?: string; transports?: string[] }[]
  }
}

/** What the verification body carries: the challenge it answers and the raw
 *  `AuthenticationResponseJSON` the server hands to
 *  `@simplewebauthn/server`. */
export interface PasskeyAssertion {
  challengeId: string
  response: Record<string, unknown>
}

/** Does this device have a platform authenticator at all? A browser without
 *  WebAuthn cannot offer the button, so the screen does not draw one it
 *  cannot honour. */
export function passkeySignInSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.PublicKeyCredential) &&
    Boolean(navigator.credentials?.get)
  )
}

/** Asks the device to verify its owner, then shapes the assertion the way the
 *  server expects.
 *
 *  A cancel, a timeout and a failed fingerprint are indistinguishable here by
 *  design — the browser deliberately does not say which, so that a site cannot
 *  probe the authenticator. All three are a device refusal, and the screen
 *  words them as one. */
export async function requestPasskeyAssertion(
  challenge: PasskeySignInChallenge,
): Promise<PasskeyAssertion> {
  if (!passkeySignInSupported()) throw new PasskeyDeviceError('unsupported')
  const options = challenge.options
  let credential: Credential | null
  try {
    credential = await navigator.credentials.get({
      publicKey: {
        challenge: fromBase64Url(options.challenge) as unknown as BufferSource,
        rpId: options.rpId,
        timeout: options.timeout,
        userVerification: 'required',
        allowCredentials: (options.allowCredentials ?? []).map((c) => ({
          id: fromBase64Url(c.id) as unknown as BufferSource,
          type: 'public-key' as const,
          ...(c.transports ? { transports: c.transports as AuthenticatorTransport[] } : {}),
        })),
      },
    })
  } catch {
    throw new PasskeyDeviceError('cancelled')
  }
  if (!credential) throw new PasskeyDeviceError('cancelled')

  const assertion = credential as PublicKeyCredential
  const response = assertion.response as AuthenticatorAssertionResponse
  if (!response?.authenticatorData || !response.signature) {
    throw new PasskeyDeviceError('cancelled')
  }

  return {
    challengeId: challenge.challengeId,
    response: {
      id: assertion.id,
      rawId: toBase64Url(assertion.rawId),
      type: assertion.type,
      clientExtensionResults: assertion.getClientExtensionResults?.() ?? {},
      ...(assertion.authenticatorAttachment
        ? { authenticatorAttachment: assertion.authenticatorAttachment }
        : {}),
      response: {
        clientDataJSON: toBase64Url(response.clientDataJSON),
        authenticatorData: toBase64Url(response.authenticatorData),
        signature: toBase64Url(response.signature),
        ...(response.userHandle ? { userHandle: toBase64Url(response.userHandle) } : {}),
      },
    },
  }
}
