/** RFC 6238 time-based one-time passwords (HMAC-SHA1, 6 digits, 30 s) — the
 *  parameters every authenticator app (Google Authenticator, Microsoft
 *  Authenticator, 1Password, Authy) uses by default, so no app needs telling.
 *
 *  Small enough to own rather than import: the algorithm is RFC 4226's
 *  dynamic truncation over a counter, and the RFC's own test vectors are in
 *  `tests/mfa-sso.test.ts`.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

export const TOTP_PERIOD_SECONDS = 30
export const TOTP_DIGITS = 6
/** Steps either side of now a code is accepted for — covers a phone clock
 *  thirty seconds off without widening the window further. */
export const TOTP_WINDOW = 1
export const RECOVERY_CODE_COUNT = 10

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function base32Encode(bytes: Buffer): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31]
  return out
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '')
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const char of clean) {
    const index = BASE32.indexOf(char)
    if (index < 0) throw new Error('Invalid base32 secret.')
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

/** A fresh 160-bit secret, base32 — RFC 4226 recommends 160 bits. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20))
}

export function hotp(secret: Buffer, counter: number, digits = TOTP_DIGITS): string {
  const buffer = Buffer.alloc(8)
  buffer.writeBigUInt64BE(BigInt(counter))
  const digest = createHmac('sha1', secret).update(buffer).digest()
  const offset = (digest[digest.length - 1] as number) & 0x0f
  const binary =
    (((digest[offset] as number) & 0x7f) << 24) |
    ((digest[offset + 1] as number) << 16) |
    ((digest[offset + 2] as number) << 8) |
    (digest[offset + 3] as number)
  return String(binary % 10 ** digits).padStart(digits, '0')
}

export function currentStep(now = Date.now()): number {
  return Math.floor(now / 1000 / TOTP_PERIOD_SECONDS)
}

export function totpAt(secretBase32: string, step: number): string {
  return hotp(base32Decode(secretBase32), step)
}

/** The step a code matches within the window, or null. Every candidate is
 *  compared (constant-time each) so the match position does not leak through
 *  timing. A step at or before `lastUsedStep` never matches: a code that
 *  worked once cannot be replayed within its own window. */
export function matchTotp(
  secretBase32: string,
  code: string,
  options: { now?: number; lastUsedStep?: number | null } = {},
): number | null {
  if (!/^\d{6}$/.test(code)) return null
  const secret = base32Decode(secretBase32)
  const now = currentStep(options.now)
  const presented = Buffer.from(code)
  let matched: number | null = null
  for (let step = now - TOTP_WINDOW; step <= now + TOTP_WINDOW; step += 1) {
    const candidate = Buffer.from(hotp(secret, step))
    if (timingSafeEqual(candidate, presented) && matched === null) matched = step
  }
  if (matched === null) return null
  if (options.lastUsedStep !== null && options.lastUsedStep !== undefined && matched <= options.lastUsedStep) return null
  return matched
}

/** The `otpauth://` URI an authenticator app reads from a QR code. */
export function otpauthUri(input: { secret: string; account: string; issuer: string }): string {
  const label = encodeURIComponent(`${input.issuer}:${input.account}`)
  const params = new URLSearchParams({
    secret: input.secret,
    issuer: input.issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  })
  return `otpauth://totp/${label}?${params.toString()}`
}

/** Ten single-use recovery codes, `xxxxx-xxxxx`, from an unambiguous alphabet
 *  (no 0/O, 1/l/I). ~50 bits each: not guessable in the attempts the login
 *  throttle allows. */
export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  return Array.from({ length: count }, () => {
    const bytes = randomBytes(10)
    const chars = [...bytes].map((b) => alphabet[b % alphabet.length]).join('')
    return `${chars.slice(0, 5)}-${chars.slice(5)}`
  })
}

export function normalizeRecoveryCode(code: string): string {
  return code.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function hashRecoveryCode(code: string): string {
  return createHash('sha256').update(normalizeRecoveryCode(code)).digest('hex')
}
