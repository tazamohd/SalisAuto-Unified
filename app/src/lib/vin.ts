/** VIN normalisation and check-digit validation (ISO 3779 / 49 CFR 565).
 *
 *  The contract's `vin` primitive (`packages/contract/src/primitives.ts`)
 *  already refuses anything that is not 17 characters of the VIN alphabet.
 *  This adds the one thing a format check cannot see: position 9 is a check
 *  digit computed from the other sixteen, so a single misread or mistyped
 *  character — the typical failure of a camera scan off a door-jamb label, and
 *  of copying a VIN by hand — is caught before it is saved.
 *
 *  The check digit is **not universal**, and treating it as if it were would
 *  refuse real vehicles in this market. It is mandatory for vehicles built for
 *  North America (WMI starting 1–5) and China (L). European and Japanese
 *  manufacturers commonly fill position 9 with something else, and a large
 *  share of the GCC fleet comes from both. So a mismatch is a hard failure only
 *  where the standard requires the digit, and a prompt to double-check the
 *  vehicle everywhere else.
 */

/** ISO 3779 transliteration. I, O and Q are absent because they are not VIN
 *  characters at all — the format check refuses them before this is read. */
const TRANSLITERATION: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
}

const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2] as const

const VIN_FORMAT = /^[A-HJ-NPR-Z0-9]{17}$/

/** Strips display spacing and dashes, upper-cases, and drops the leading `I`
 *  that Code 39 VIN labels on North American vehicles carry as an "imported"
 *  marker — an 18-character read that is otherwise a valid VIN. */
export function normalizeVin(raw: string): string {
  const compact = raw.replace(/[\s-]/g, '').toUpperCase()
  if (compact.length === 18 && compact.startsWith('I') && VIN_FORMAT.test(compact.slice(1))) {
    return compact.slice(1)
  }
  return compact
}

/** The check digit position 9 should hold, for a VIN already in the right
 *  format: `0`–`9`, or `X` for a remainder of ten. */
export function vinCheckDigit(vin: string): string {
  let sum = 0
  for (let i = 0; i < 17; i++) {
    const char = vin[i]!
    const value = /\d/.test(char) ? Number(char) : TRANSLITERATION[char] ?? 0
    sum += value * WEIGHTS[i]!
  }
  const remainder = sum % 11
  return remainder === 10 ? 'X' : String(remainder)
}

/** Whether the standard this VIN was issued under requires position 9 to be a
 *  check digit: North America (1–5) and China (L). */
export function vinCheckDigitRequired(vin: string): boolean {
  return /^[1-5L]/.test(vin)
}

export type VinCheck =
  /** Nothing typed — the field is optional wherever a VIN is asked for. */
  | { status: 'empty' }
  /** Not 17 characters of the VIN alphabet. */
  | { status: 'format'; vin: string }
  /** Position 9 is right. */
  | { status: 'verified'; vin: string }
  /** Position 9 is wrong where the standard requires it: a character is
   *  misread or mistyped. Refuse it. */
  | { status: 'mismatch'; vin: string; expected: string }
  /** Position 9 does not match, but this VIN's region does not use a check
   *  digit. Accept it, and ask for it to be compared with the vehicle. */
  | { status: 'unverified'; vin: string }

export function checkVin(raw: string): VinCheck {
  const vin = normalizeVin(raw)
  if (!vin) return { status: 'empty' }
  if (!VIN_FORMAT.test(vin)) return { status: 'format', vin }
  const expected = vinCheckDigit(vin)
  if (vin[8] === expected) return { status: 'verified', vin }
  return vinCheckDigitRequired(vin) ? { status: 'mismatch', vin, expected } : { status: 'unverified', vin }
}

/** True for a VIN that may be saved: empty, verified, or from a region
 *  without a check digit. The format itself is the contract's to refuse. */
export function vinAcceptable(raw: string): boolean {
  return checkVin(raw).status !== 'mismatch'
}
