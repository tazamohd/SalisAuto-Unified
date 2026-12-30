import { API_URL } from '@/data/repository/active'
import { request } from '@/data/repository/http'

/** Passkey (fingerprint / face) enrolment against the server's WebAuthn routes:
 *
 *  1. `POST /auth/biometric/enrol` — registration options for the signed-in
 *     caller (503 `external_dependency_unavailable` when WEBAUTHN_RP_ID /
 *     WEBAUTHN_ORIGIN are not set on this deployment).
 *  2. `navigator.credentials.create` — the device verifies its owner and
 *     makes a key pair.
 *  3. `POST /auth/biometric/enrol/verify` — the server checks the attestation
 *     and stores the credential.
 *
 *  Nothing here decides whether enrolment succeeded: only the server's 201
 *  does. The app has no `@simplewebauthn/browser` and may not add one, so the
 *  base64url conversions are done locally, as in `punchAttendance.ts`. */

export interface RegistrationOptionsJSON {
  challenge: string
  rp: { id?: string; name: string }
  user: { id: string; name: string; displayName: string }
  pubKeyCredParams: { type: string; alg: number }[]
  timeout?: number
  attestation?: string
  excludeCredentials?: { id: string; type?: string; transports?: string[] }[]
  authenticatorSelection?: {
    residentKey?: string
    requireResidentKey?: boolean
    userVerification?: string
    authenticatorAttachment?: string
  }
}

export interface EnrolChallenge {
  challengeId: string
  options: RegistrationOptionsJSON
}

/** The fresh texted code a customer account must verify before adding a
 *  passkey: the challenge `requestEnrolCode` returned and the code typed. */
export interface EnrolProof {
  challengeId: string
  code: string
}

export interface EnrolledPasskey {
  id: string
  name?: string | null
}

/** Why the device step did not produce a credential. A server refusal is a
 *  `RepositoryError` instead, so the caller can show the server's bilingual
 *  reason. */
export type DeviceRefusal = 'unsupported' | 'cancelled'

export class PasskeyDeviceError extends Error {
  constructor(readonly reason: DeviceRefusal) {
    super(reason)
    this.name = 'PasskeyDeviceError'
  }
}

export function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, '='))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]!)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function passkeysSupported(): boolean {
  return typeof window !== 'undefined' && Boolean(window.PublicKeyCredential) && Boolean(navigator.credentials?.create)
}

/** Runs the device step and returns the `RegistrationResponseJSON` body. */
export async function createPasskeyCredential(options: RegistrationOptionsJSON): Promise<Record<string, unknown>> {
  if (!passkeysSupported()) throw new PasskeyDeviceError('unsupported')
  let credential: Credential | null
  try {
    credential = await navigator.credentials.create({
      publicKey: {
        challenge: fromBase64Url(options.challenge) as unknown as BufferSource,
        rp: options.rp,
        user: {
          id: fromBase64Url(options.user.id) as unknown as BufferSource,
          name: options.user.name,
          displayName: options.user.displayName,
        },
        pubKeyCredParams: options.pubKeyCredParams.map((p) => ({ type: 'public-key' as const, alg: p.alg })),
        timeout: options.timeout,
        attestation: (options.attestation ?? 'none') as AttestationConveyancePreference,
        excludeCredentials: (options.excludeCredentials ?? []).map((c) => ({
          id: fromBase64Url(c.id) as unknown as BufferSource,
          type: 'public-key' as const,
          ...(c.transports ? { transports: c.transports as AuthenticatorTransport[] } : {}),
        })),
        authenticatorSelection: {
          ...(options.authenticatorSelection as AuthenticatorSelectionCriteria | undefined),
          /* The fingerprint or face check is the point of this screen. */
          userVerification: 'required',
        },
      },
    })
  } catch {
    /* Cancel, timeout, an already-enrolled authenticator and a failed
     * fingerprint are deliberately indistinguishable to a web page. */
    throw new PasskeyDeviceError('cancelled')
  }
  if (!credential) throw new PasskeyDeviceError('cancelled')
  const created = credential as PublicKeyCredential
  const response = created.response as AuthenticatorAttestationResponse
  if (!response?.attestationObject || !response.clientDataJSON) throw new PasskeyDeviceError('cancelled')
  const transports = typeof response.getTransports === 'function' ? response.getTransports() : undefined
  return {
    id: created.id,
    rawId: toBase64Url(created.rawId),
    type: created.type,
    clientExtensionResults: created.getClientExtensionResults?.() ?? {},
    ...(created.authenticatorAttachment ? { authenticatorAttachment: created.authenticatorAttachment } : {}),
    response: {
      clientDataJSON: toBase64Url(response.clientDataJSON),
      attestationObject: toBase64Url(response.attestationObject),
      ...(transports ? { transports } : {}),
    },
  }
}

const root = () => API_URL.replace(/\/$/, '')

/** The whole enrolment. Throws `RepositoryError` for a server refusal and
 *  `PasskeyDeviceError` for a device that could not or would not take part. */
export async function enrolPasskey(name: string, proof?: EnrolProof): Promise<EnrolledPasskey> {
  const challenge = await request<EnrolChallenge>(`${root()}/auth/biometric/enrol`, {
    method: 'POST',
    body: '{}',
  })
  const response = await createPasskeyCredential(challenge.options)
  return request<EnrolledPasskey>(`${root()}/auth/biometric/enrol/verify`, {
    method: 'POST',
    body: JSON.stringify({
      challengeId: challenge.challengeId,
      response,
      name,
      ...(proof ? { otpChallengeId: proof.challengeId, otpCode: proof.code } : {}),
    }),
  })
}
