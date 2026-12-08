import { API_URL } from '@/data/repository/active'
import { request } from '@/data/repository/http'
import { RepositoryError } from '@/data/repository/types'
import { PasskeyDeviceError, passkeysSupported } from '@/lib/passkeyEnrolment'
import { PunchEvidenceError, requestPunchBiometric, type PunchChallenge } from '@/lib/punchAttendance'
import { clearStored, readStored, writeStored } from '@/lib/storage'

/** The customer's alternatives to a texted code — a passkey, a PIN — and the
 *  staff "sign on the customer's behalf" action. Every path is documented in
 *  `docs/gov-access/otp-alternatives-api.md`; the one-time code routes are
 *  unchanged and stay available beside these.
 *
 *  Nothing here decides that a signature happened. Only the server's 200 does,
 *  and the screens re-read the estimate afterwards. A PIN is a secret the
 *  server verifies; it is never stored, logged or kept in component state
 *  longer than the form that typed it. */

export type SignatureChannel = 'sms' | 'whatsapp' | 'email' | 'passkey' | 'pin' | 'staff_on_behalf'
export type OnBehalfMethod = 'in_person' | 'phone' | 'written' | 'other'

export interface SignatureResult {
  signed: true
  channel: SignatureChannel
  customerSignedAt: string
  challengeId: string | null
  estimateStatus: string
}

export interface PinStatus {
  hasPin: boolean
  /** After the third lock the PIN answers `reset_required` until it is set again with a fresh code. */
  resetRequired: boolean
  lockedUntil: string | null
  trustedDevices: number
}

export interface PinDeviceRow {
  id: string
  label: string
  createdAt: string
  lastUsedAt: string | null
  expiresAt: string
}

export interface PinOtpRequested {
  challengeId: string
  expiresAt: string
  destination: string
}

export interface PinDevice {
  deviceToken: string
  deviceExpiresAt: string
}

export interface PasskeyCredential {
  id: string
  name?: string | null
  deviceType?: string | null
  backedUp?: boolean | null
  createdAt?: string | null
  lastUsedAt?: string | null
}

/** A PIN refusal arrives as a plain body, not the error envelope. */
export type PinSignRefusal =
  | { signed: false; reason: 'wrong_pin'; attemptsLeft?: number }
  | { signed: false; reason: 'locked'; retryAfterSeconds?: number }
  | { signed: false; reason: 'no_pin' }
  | { signed: false; reason: 'reset_required' }

export const PIN_PATTERN = /^\d{4,6}$/

/** A PIN the server refuses as guessable: one digit repeated, or an ascending
 *  or descending run such as 1234 or 4321. */
export function isTrivialPin(pin: string): boolean {
  if (!PIN_PATTERN.test(pin)) return false
  if (new Set(pin).size === 1) return true
  const steps = [...pin].slice(1).map((digit, i) => Number(digit) - Number(pin[i]))
  return steps.every((step) => step === 1) || steps.every((step) => step === -1)
}

/** The sentence key for a PIN that cannot be set, or null when it is fine. */
export function pinProblem(pin: string): string | null {
  if (!PIN_PATTERN.test(pin)) return 'A PIN is 4 to 6 digits.'
  return isTrivialPin(pin) ? 'Choose a PIN that is not all one digit or a run like 1234.' : null
}
export const ON_BEHALF_NOTE_MIN = 10
export const ON_BEHALF_NOTE_MAX = 500

/** localStorage key for this browser's PIN device token. Shown once by the
 *  server, so this copy is the only one; clearing it just means the next PIN
 *  sign-in needs a code first. */
const PIN_DEVICE_KEY = 'salis-pin-device'

export function readPinDevice(): PinDevice | null {
  const raw = readStored(PIN_DEVICE_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<PinDevice>
    if (typeof parsed.deviceToken !== 'string' || typeof parsed.deviceExpiresAt !== 'string') return null
    if (Date.parse(parsed.deviceExpiresAt) <= Date.now()) return null
    return { deviceToken: parsed.deviceToken, deviceExpiresAt: parsed.deviceExpiresAt }
  } catch {
    return null
  }
}

export function rememberPinDevice(device: PinDevice): void {
  writeStored(PIN_DEVICE_KEY, JSON.stringify(device))
}

export function forgetPinDevice(): void {
  clearStored(PIN_DEVICE_KEY)
}

/** The revision and total the customer was shown: `_version` and
 *  `totalHalalas` from their own estimate read. */
export interface ShownEstimate {
  version: number
  totalHalalas: number
}

export interface SigningApi {
  pinStatus(): Promise<PinStatus>
  requestPinOtp(): Promise<PinOtpRequested>
  /** The fresh code a customer must verify before adding a passkey. */
  requestEnrolCode(): Promise<PinOtpRequested>
  setPin(body: { pin: string; challengeId: string; code: string }): Promise<PinDevice>
  trustDevice(body: { challengeId: string; code: string }): Promise<PinDevice>
  removePin(): Promise<void>
  listPinDevices(): Promise<PinDeviceRow[]>
  revokePinDevice(id: string): Promise<void>
  listPasskeys(): Promise<PasskeyCredential[]>
  removePasskey(id: string): Promise<void>
  /** `POST /estimates/:id/passkey-sign/options` with the version and total
   *  the customer is looking at, the device assertion, then
   *  `POST /estimates/:id/passkey-sign`. The server binds the challenge to
   *  `shown` and answers 409 when the estimate has moved on since. */
  signWithPasskey(estimateId: string, shown: ShownEstimate): Promise<SignatureResult>
  /** Resolves with the signature, or the server's PIN verdict. Other refusals
   *  throw `RepositoryError`. */
  signWithPin(
    estimateId: string,
    pin: string,
    totalHalalas: number,
    version?: number,
  ): Promise<SignatureResult | PinSignRefusal>
  signOnBehalf(estimateId: string, body: { note: string; method?: OnBehalfMethod }): Promise<SignatureResult>
}

const isPinVerdict = (status: number, body: unknown) =>
  (status === 401 || status === 409 || status === 422 || status === 429) &&
  typeof body === 'object' &&
  body !== null &&
  (body as { signed?: unknown }).signed === false

export function createSigningApi(baseUrl: string): SigningApi {
  const root = baseUrl.replace(/\/$/, '')
  const estimate = (id: string) => `${root}/estimates/${encodeURIComponent(id)}`
  const post = (body: unknown = {}) => ({ method: 'POST', body: JSON.stringify(body) })
  return {
    pinStatus: () => request<PinStatus>(`${root}/auth/customer/pin`),
    requestPinOtp: () => request<PinOtpRequested>(`${root}/auth/customer/pin/request-otp`, { method: 'POST' }),
    requestEnrolCode: () => request<PinOtpRequested>(`${root}/auth/customer/pin/request-otp`, { method: 'POST' }),
    setPin: (body) =>
      request<PinDevice>(`${root}/auth/customer/pin`, { method: 'PUT', body: JSON.stringify(body) }),
    trustDevice: (body) => request<PinDevice>(`${root}/auth/customer/pin/devices`, post(body)),
    async listPinDevices() {
      const body = await request<{ devices: PinDeviceRow[] }>(`${root}/auth/customer/pin/devices`)
      return body.devices
    },
    revokePinDevice: (id) =>
      request<void>(`${root}/auth/customer/pin/devices/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    removePin: () => request<void>(`${root}/auth/customer/pin`, { method: 'DELETE' }),
    async listPasskeys() {
      const body = await request<{ credentials: PasskeyCredential[] }>(`${root}/auth/biometric/credentials`)
      return body.credentials
    },
    removePasskey: (id) =>
      request<void>(`${root}/auth/biometric/credentials/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    async signWithPasskey(estimateId, shown) {
      const challenge = await request<PunchChallenge>(
        `${estimate(estimateId)}/passkey-sign/options`,
        post({ version: shown.version, totalHalalas: shown.totalHalalas }),
      )
      const assertion = await assertPasskey(challenge)
      return request<SignatureResult>(`${estimate(estimateId)}/passkey-sign`, post(assertion))
    },
    signWithPin(estimateId, pin, totalHalalas, version) {
      return request<SignatureResult | PinSignRefusal>(`${estimate(estimateId)}/sign-with-pin`, {
        ...post({ pin, totalHalalas, ...(version === undefined ? {} : { version }) }),
        acceptBody: isPinVerdict,
      })
    },
    signOnBehalf: (estimateId, body) =>
      request<SignatureResult>(`${estimate(estimateId)}/sign-on-behalf`, post(body)),
  }
}

export const signingApi: SigningApi | null = API_URL ? createSigningApi(API_URL) : null

/** The device step of a passkey assertion. A refusal the browser reports
 *  (cancel, timeout, no key) is a `PasskeyDeviceError`; a server refusal stays
 *  a `RepositoryError`. */
export async function assertPasskey(
  challenge: PunchChallenge,
): Promise<{ challengeId: string; response: Record<string, unknown> }> {
  try {
    return await requestPunchBiometric(challenge)
  } catch (cause) {
    if (cause instanceof PunchEvidenceError) {
      throw new PasskeyDeviceError(cause.reason === 'biometric_unsupported' ? 'unsupported' : 'cancelled')
    }
    throw cause
  }
}

/** Can this browser run a passkey assertion at all? */
export function passkeyAssertionSupported(): boolean {
  return passkeysSupported() && typeof navigator.credentials?.get === 'function'
}

/** `GET /auth/providers` → is a WebAuthn relying party configured? Null when
 *  it cannot be known (no API, unreachable, older server): the caller then
 *  offers the passkey and lets the server's 503 say no. */
export async function passkeyConfigured(): Promise<boolean | null> {
  if (!API_URL) return null
  try {
    const body = await request<{ providers?: { id: string; configured: boolean }[] }>(
      `${API_URL.replace(/\/$/, '')}/auth/providers`,
      { anonymous: true },
    )
    const entry = body.providers?.find((provider) => provider.id === 'webauthn')
    return entry ? entry.configured === true : null
  } catch {
    return null
  }
}

/** True for the server's "this deployment has no WebAuthn" answer. */
export function isPasskeyUnavailable(cause: unknown): boolean {
  return cause instanceof RepositoryError && (cause.status === 503 || cause.code === 'external_dependency_unavailable')
}
