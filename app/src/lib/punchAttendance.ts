/** Attendance evidence gathered at punch time (CC-05 · W5a + W5b + T23).
 *
 *  The attendance rule is "signed in to the portal, inside the workshop, device
 *  unlocked with its own biometric". The session covers the first clause; this
 *  module collects the evidence for the other two, and only at the instant a
 *  technician taps a punch button.
 *
 *  Two deliberate limits, both of them privacy properties the PDPL notice on
 *  the punch screen promises out loud:
 *
 *   - **One fix, never a track.** `getCurrentPosition` is called once per
 *     punch. There is no `watchPosition` anywhere in the app, and
 *     `maximumAge: 0` means the browser may not answer with a position it
 *     cached earlier — a punch is evidence of where the technician is *now*,
 *     so a stale fix is worse than no fix.
 *   - **No biometric data leaves the device.** The fingerprint or face never
 *     reaches this code, let alone the server. WebAuthn's user verification
 *     happens inside the authenticator; what travels is a signed assertion,
 *     and what the server stores is a yes/no plus the credential id.
 *
 *  Nothing here is swallowed. A refused permission, a timeout and a failed
 *  verification are each a distinct `PunchEvidenceError` reason, because the
 *  punch screen has to tell the technician which one happened and what to do
 *  about it — "it didn't work" is useless when the fix is "enable location for
 *  this site".
 */

/** Why evidence could not be gathered. The punch screen maps each to its own
 *  translated sentence; the server never sees these (a punch that fails here is
 *  never sent). */
export type PunchEvidenceReason =
  /** This browser or web view has no Geolocation API at all. */
  | 'location_unsupported'
  /** The technician declined the permission prompt, or the OS withholds it. */
  | 'location_denied'
  /** Permission is held but no fix arrived — indoors, no GPS, or timed out. */
  | 'location_unavailable'
  /** No WebAuthn, or no platform authenticator on this device. */
  | 'biometric_unsupported'
  /** The authenticator refused, the technician cancelled, or no passkey is
   *  registered for them on this device. */
  | 'biometric_failed'

export class PunchEvidenceError extends Error {
  readonly reason: PunchEvidenceReason
  constructor(reason: PunchEvidenceReason) {
    super(reason)
    this.name = 'PunchEvidenceError'
    this.reason = reason
  }
}

/* ---------------------------------------------------------------- location */

/** A single punch-time coordinate fix. Integer micro-degrees, matching
 *  `branches.geofenceLatMicro` and `time_clock_entries.latMicro`, so a
 *  coordinate never rounds through a float on the way to the column. */
export interface PunchLocationFix {
  latMicro: number
  lngMicro: number
  accuracyM: number
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Degrees to integer micro-degrees, clamped to the contract's range so a
 *  device reporting nonsense is refused by the fence rather than by a 400. */
const toMicro = (degrees: number, limit: number) =>
  clamp(Math.round(degrees * 1_000_000), -limit, limit)

/** One fix, now. Rejects with a `PunchEvidenceError` whose reason separates
 *  "you said no" from "it could not get a signal", because the remedy differs. */
export function capturePunchLocation(): Promise<PunchLocationFix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new PunchEvidenceError('location_unsupported'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
          reject(new PunchEvidenceError('location_unavailable'))
          return
        }
        resolve({
          latMicro: toMicro(latitude, 90_000_000),
          lngMicro: toMicro(longitude, 180_000_000),
          /* `accuracy` is optional in practice on desktops; an unknown
           * accuracy is recorded as 0 rather than guessed. */
          accuracyM: Number.isFinite(accuracy) ? clamp(Math.round(accuracy), 0, 100_000) : 0,
        })
      },
      (error) => {
        reject(
          new PunchEvidenceError(
            error?.code === error?.PERMISSION_DENIED ? 'location_denied' : 'location_unavailable',
          ),
        )
      },
      /* A fresh, best-effort fix. `maximumAge: 0` forbids a cached position. */
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    )
  })
}

/* --------------------------------------------------------------- biometric */

/** `POST /auth/biometric/punch-challenge` — the server's challenge, bound to
 *  the signed-in caller and scoped to their own registered passkeys. `options`
 *  is a `PublicKeyCredentialRequestOptionsJSON` (base64url strings). */
export interface PunchChallenge {
  challengeId: string
  options: {
    challenge: string
    rpId?: string
    timeout?: number
    userVerification?: string
    allowCredentials?: { id: string; type?: string; transports?: string[] }[]
  }
}

/** What the punch body carries: the challenge it answers and the raw
 *  `AuthenticationResponseJSON` the server hands to `@simplewebauthn/server`. */
export interface PunchAssertion {
  challengeId: string
  response: Record<string, unknown>
}

/* The app has no `@simplewebauthn/browser` (and may not add a dependency), so
 * the two base64url conversions WebAuthn needs are done here. They are the
 * only encoding in this file. */

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, '='))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]!)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Asks the device to verify its owner, then shapes the assertion the way the
 *  server expects.
 *
 *  `userVerification: 'required'` is the whole point: it forces the
 *  authenticator to check a fingerprint, a face or the device passcode rather
 *  than merely proving possession of the key. The server independently
 *  requires it again when verifying, so a client that relaxed this value would
 *  gain nothing. */
export async function requestPunchBiometric(challenge: PunchChallenge): Promise<PunchAssertion> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials?.get) {
    throw new PunchEvidenceError('biometric_unsupported')
  }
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
    /* A cancel, a timeout and a failed fingerprint are indistinguishable here
     * by design — the browser deliberately does not say which, so that a site
     * cannot probe the authenticator. All three mean "not verified". */
    throw new PunchEvidenceError('biometric_failed')
  }
  if (!credential) throw new PunchEvidenceError('biometric_failed')

  const assertion = credential as PublicKeyCredential
  const response = assertion.response as AuthenticatorAssertionResponse
  if (!response?.authenticatorData || !response.signature) {
    throw new PunchEvidenceError('biometric_failed')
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
