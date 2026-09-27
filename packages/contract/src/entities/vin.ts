/** VIN Decoder (BLK-013) — an offline decoder for ISO 3779 vehicle
 *  identification numbers, and the shapes of the decode log it writes.
 *
 *  ─── What this decodes, and what it deliberately does not ────────────────
 *
 *  A 17-character VIN has three sections (ISO 3779):
 *
 *    1–3   WMI  world manufacturer identifier (ISO 3780 assigns it)
 *    4–9   VDS  vehicle descriptor section — the manufacturer's own coding
 *    10–17 VIS  vehicle indicator section — model year, plant, serial
 *
 *  Decoded here, and only here, from rules that are published and fixed:
 *
 *  - **Structure** — length 17, characters `A–Z`/`0–9` without `I`, `O`, `Q`.
 *  - **Region / country** — from the first one or two characters (ISO 3780).
 *  - **Manufacturer** — from a bundled WMI table (`WMI_TABLE`). Only codes whose
 *    assignment is well established are listed; a WMI that is not in the table
 *    is reported as **unmatched**, never guessed from a neighbouring code.
 *  - **Check digit** — position 9, by the North-American rule (49 CFR 565). It
 *    is mandatory for vehicles built for North America (WMI starting `1`–`5`)
 *    and for China (GB 16735, WMI starting `L`). Everywhere else position 9 is
 *    the manufacturer's to use, so a mismatch there is **not a failure**: the
 *    result says `not_applicable` and still reports what the computed digit
 *    would have been.
 *  - **Model year** — position 10, the 30-year cycle of codes. The code alone is
 *    ambiguous (`A` is 1980 or 2010), so every candidate is returned. For
 *    North America the position-7 rule resolves it (a letter there means
 *    2010–2039); elsewhere the most recent candidate that is not in the future
 *    is offered as `modelYear`, marked `modelYearBasis: 'latest_plausible'` so a
 *    screen can say it is an inference.
 *
 *  **Not decoded: the VDS.** Positions 4–8 are each manufacturer's private
 *  coding of model, body, engine and restraint system, published per make and
 *  per year if at all. Decoding them would mean inventing a model name for a
 *  VIN this code has never seen documented, so the VDS is returned raw and the
 *  screen shows it as such. No network call is made anywhere in this file.
 */
import { z } from 'zod'
import { ulid } from '../primitives'

/** The characters a VIN may contain: `I`, `O` and `Q` are excluded because
 *  they read as `1` and `0`. */
const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/

/** 49 CFR 565.15 transliteration for the check-digit computation. */
const TRANSLITERATION: Readonly<Record<string, number>> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
}

/** Position weights, 1-indexed positions 1–17 (position 9 weighs 0). */
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2] as const

/** Position-10 model-year codes, in cycle order starting 1980. `I`, `O`, `Q`,
 *  `U`, `Z` and `0` are never used. */
const YEAR_CODES = 'ABCDEFGHJKLMNPRSTVWXY123456789'

export type VinRegion =
  | 'Africa'
  | 'Asia'
  | 'Europe'
  | 'North America'
  | 'Oceania'
  | 'South America'

export interface WmiEntry {
  manufacturer: string
  /** The make a workshop would write on a job card, e.g. `Lexus`. */
  make: string
  country: string
}

/** WMI → manufacturer. Only assignments that are well established are listed —
 *  the makes common in the Saudi market plus the plants that build them for
 *  export. A code absent from this table is reported as unmatched; the decoder
 *  never falls back to "probably the same maker as the code next to it". */
export const WMI_TABLE: Readonly<Record<string, WmiEntry>> = {
  // Toyota
  JTD: { manufacturer: 'Toyota Motor Corporation', make: 'Toyota', country: 'Japan' },
  JTE: { manufacturer: 'Toyota Motor Corporation', make: 'Toyota', country: 'Japan' },
  JTM: { manufacturer: 'Toyota Motor Corporation', make: 'Toyota', country: 'Japan' },
  JTN: { manufacturer: 'Toyota Motor Corporation', make: 'Toyota', country: 'Japan' },
  JT2: { manufacturer: 'Toyota Motor Corporation', make: 'Toyota', country: 'Japan' },
  JT3: { manufacturer: 'Toyota Motor Corporation', make: 'Toyota', country: 'Japan' },
  '4T1': { manufacturer: 'Toyota Motor Manufacturing (USA)', make: 'Toyota', country: 'United States' },
  '4T3': { manufacturer: 'Toyota Motor Manufacturing (USA)', make: 'Toyota', country: 'United States' },
  '5TD': { manufacturer: 'Toyota Motor Manufacturing (USA)', make: 'Toyota', country: 'United States' },
  '5TF': { manufacturer: 'Toyota Motor Manufacturing (USA)', make: 'Toyota', country: 'United States' },
  '2T1': { manufacturer: 'Toyota Motor Manufacturing Canada', make: 'Toyota', country: 'Canada' },
  '2T3': { manufacturer: 'Toyota Motor Manufacturing Canada', make: 'Toyota', country: 'Canada' },
  '6T1': { manufacturer: 'Toyota Motor Corporation Australia', make: 'Toyota', country: 'Australia' },
  MR0: { manufacturer: 'Toyota Motor Thailand', make: 'Toyota', country: 'Thailand' },
  SB1: { manufacturer: 'Toyota Motor Manufacturing UK', make: 'Toyota', country: 'United Kingdom' },
  VNK: { manufacturer: 'Toyota Motor Manufacturing France', make: 'Toyota', country: 'France' },
  AHT: { manufacturer: 'Toyota South Africa Motors', make: 'Toyota', country: 'South Africa' },
  // Lexus
  JTH: { manufacturer: 'Toyota Motor Corporation', make: 'Lexus', country: 'Japan' },
  JTJ: { manufacturer: 'Toyota Motor Corporation', make: 'Lexus', country: 'Japan' },
  JT8: { manufacturer: 'Toyota Motor Corporation', make: 'Lexus', country: 'Japan' },
  '2T2': { manufacturer: 'Toyota Motor Manufacturing Canada', make: 'Lexus', country: 'Canada' },
  // Nissan / Infiniti
  JN1: { manufacturer: 'Nissan Motor Co.', make: 'Nissan', country: 'Japan' },
  JN8: { manufacturer: 'Nissan Motor Co.', make: 'Nissan', country: 'Japan' },
  JNK: { manufacturer: 'Nissan Motor Co.', make: 'Infiniti', country: 'Japan' },
  JNR: { manufacturer: 'Nissan Motor Co.', make: 'Infiniti', country: 'Japan' },
  '1N4': { manufacturer: 'Nissan North America', make: 'Nissan', country: 'United States' },
  '1N6': { manufacturer: 'Nissan North America', make: 'Nissan', country: 'United States' },
  '5N1': { manufacturer: 'Nissan North America', make: 'Nissan', country: 'United States' },
  '3N1': { manufacturer: 'Nissan Mexicana', make: 'Nissan', country: 'Mexico' },
  SJN: { manufacturer: 'Nissan Motor Manufacturing UK', make: 'Nissan', country: 'United Kingdom' },
  VSK: { manufacturer: 'Nissan Motor Ibérica', make: 'Nissan', country: 'Spain' },
  // Hyundai
  KMH: { manufacturer: 'Hyundai Motor Company', make: 'Hyundai', country: 'South Korea' },
  KM8: { manufacturer: 'Hyundai Motor Company', make: 'Hyundai', country: 'South Korea' },
  '5NP': { manufacturer: 'Hyundai Motor Manufacturing Alabama', make: 'Hyundai', country: 'United States' },
  '5NM': { manufacturer: 'Hyundai Motor Manufacturing Alabama', make: 'Hyundai', country: 'United States' },
  MAL: { manufacturer: 'Hyundai Motor India', make: 'Hyundai', country: 'India' },
  TMA: { manufacturer: 'Hyundai Motor Manufacturing Czech', make: 'Hyundai', country: 'Czech Republic' },
  NLH: { manufacturer: 'Hyundai Assan Otomotiv', make: 'Hyundai', country: 'Turkey' },
  // Kia
  KNA: { manufacturer: 'Kia Corporation', make: 'Kia', country: 'South Korea' },
  KND: { manufacturer: 'Kia Corporation', make: 'Kia', country: 'South Korea' },
  U5Y: { manufacturer: 'Kia Slovakia', make: 'Kia', country: 'Slovakia' },
  '5XX': { manufacturer: 'Kia Georgia', make: 'Kia', country: 'United States' },
  '5XY': { manufacturer: 'Kia Georgia', make: 'Kia', country: 'United States' },
  '3KP': { manufacturer: 'Kia Mexico', make: 'Kia', country: 'Mexico' },
  // Honda / Acura
  JHM: { manufacturer: 'Honda Motor Co.', make: 'Honda', country: 'Japan' },
  JHL: { manufacturer: 'Honda Motor Co.', make: 'Honda', country: 'Japan' },
  JH4: { manufacturer: 'Honda Motor Co.', make: 'Acura', country: 'Japan' },
  '1HG': { manufacturer: 'Honda of America Manufacturing', make: 'Honda', country: 'United States' },
  '5FN': { manufacturer: 'Honda of America Manufacturing', make: 'Honda', country: 'United States' },
  '5J6': { manufacturer: 'Honda of America Manufacturing', make: 'Honda', country: 'United States' },
  '19X': { manufacturer: 'Honda of America Manufacturing', make: 'Honda', country: 'United States' },
  '19U': { manufacturer: 'Honda of America Manufacturing', make: 'Acura', country: 'United States' },
  '2HG': { manufacturer: 'Honda of Canada Manufacturing', make: 'Honda', country: 'Canada' },
  SHH: { manufacturer: 'Honda of the UK Manufacturing', make: 'Honda', country: 'United Kingdom' },
  SHS: { manufacturer: 'Honda of the UK Manufacturing', make: 'Honda', country: 'United Kingdom' },
  MRH: { manufacturer: 'Honda Automobile (Thailand)', make: 'Honda', country: 'Thailand' },
  // Ford
  '1FA': { manufacturer: 'Ford Motor Company', make: 'Ford', country: 'United States' },
  '1FD': { manufacturer: 'Ford Motor Company', make: 'Ford', country: 'United States' },
  '1FM': { manufacturer: 'Ford Motor Company', make: 'Ford', country: 'United States' },
  '1FT': { manufacturer: 'Ford Motor Company', make: 'Ford', country: 'United States' },
  '2FA': { manufacturer: 'Ford Motor Company of Canada', make: 'Ford', country: 'Canada' },
  '2FM': { manufacturer: 'Ford Motor Company of Canada', make: 'Ford', country: 'Canada' },
  '2FT': { manufacturer: 'Ford Motor Company of Canada', make: 'Ford', country: 'Canada' },
  '3FA': { manufacturer: 'Ford Motor Company (Mexico)', make: 'Ford', country: 'Mexico' },
  WF0: { manufacturer: 'Ford-Werke', make: 'Ford', country: 'Germany' },
  SFA: { manufacturer: 'Ford Motor Company (UK)', make: 'Ford', country: 'United Kingdom' },
  '6FP': { manufacturer: 'Ford Motor Company of Australia', make: 'Ford', country: 'Australia' },
  MNB: { manufacturer: 'Ford Motor Company (Thailand)', make: 'Ford', country: 'Thailand' },
  NM0: { manufacturer: 'Ford Otosan', make: 'Ford', country: 'Turkey' },
  // General Motors
  '1G1': { manufacturer: 'General Motors', make: 'Chevrolet', country: 'United States' },
  '1GC': { manufacturer: 'General Motors', make: 'Chevrolet', country: 'United States' },
  '1GN': { manufacturer: 'General Motors', make: 'Chevrolet', country: 'United States' },
  '1GB': { manufacturer: 'General Motors', make: 'Chevrolet', country: 'United States' },
  '1GT': { manufacturer: 'General Motors', make: 'GMC', country: 'United States' },
  '1GK': { manufacturer: 'General Motors', make: 'GMC', country: 'United States' },
  '1G4': { manufacturer: 'General Motors', make: 'Buick', country: 'United States' },
  '1G6': { manufacturer: 'General Motors', make: 'Cadillac', country: 'United States' },
  '1GY': { manufacturer: 'General Motors', make: 'Cadillac', country: 'United States' },
  '2G1': { manufacturer: 'General Motors of Canada', make: 'Chevrolet', country: 'Canada' },
  '3G1': { manufacturer: 'General Motors de México', make: 'Chevrolet', country: 'Mexico' },
  '3GC': { manufacturer: 'General Motors de México', make: 'Chevrolet', country: 'Mexico' },
  '3GN': { manufacturer: 'General Motors de México', make: 'Chevrolet', country: 'Mexico' },
  KL1: { manufacturer: 'GM Korea', make: 'Chevrolet', country: 'South Korea' },
  // Mercedes-Benz
  WDB: { manufacturer: 'Mercedes-Benz AG', make: 'Mercedes-Benz', country: 'Germany' },
  WDC: { manufacturer: 'Mercedes-Benz AG', make: 'Mercedes-Benz', country: 'Germany' },
  WDD: { manufacturer: 'Mercedes-Benz AG', make: 'Mercedes-Benz', country: 'Germany' },
  WDF: { manufacturer: 'Mercedes-Benz AG', make: 'Mercedes-Benz', country: 'Germany' },
  W1K: { manufacturer: 'Mercedes-Benz AG', make: 'Mercedes-Benz', country: 'Germany' },
  W1N: { manufacturer: 'Mercedes-Benz AG', make: 'Mercedes-Benz', country: 'Germany' },
  W1V: { manufacturer: 'Mercedes-Benz AG', make: 'Mercedes-Benz', country: 'Germany' },
  '4JG': { manufacturer: 'Mercedes-Benz U.S. International', make: 'Mercedes-Benz', country: 'United States' },
  // BMW group
  WBA: { manufacturer: 'BMW AG', make: 'BMW', country: 'Germany' },
  WBS: { manufacturer: 'BMW M GmbH', make: 'BMW', country: 'Germany' },
  WBY: { manufacturer: 'BMW AG', make: 'BMW', country: 'Germany' },
  '4US': { manufacturer: 'BMW Manufacturing Co.', make: 'BMW', country: 'United States' },
  '5UX': { manufacturer: 'BMW Manufacturing Co.', make: 'BMW', country: 'United States' },
  '5YM': { manufacturer: 'BMW Manufacturing Co.', make: 'BMW', country: 'United States' },
  WMW: { manufacturer: 'BMW AG', make: 'MINI', country: 'Germany' },
  // Volkswagen group
  WAU: { manufacturer: 'Audi AG', make: 'Audi', country: 'Germany' },
  WA1: { manufacturer: 'Audi AG', make: 'Audi', country: 'Germany' },
  WUA: { manufacturer: 'Audi Sport GmbH', make: 'Audi', country: 'Germany' },
  TRU: { manufacturer: 'Audi Hungaria', make: 'Audi', country: 'Hungary' },
  WVW: { manufacturer: 'Volkswagen AG', make: 'Volkswagen', country: 'Germany' },
  WVG: { manufacturer: 'Volkswagen AG', make: 'Volkswagen', country: 'Germany' },
  WV1: { manufacturer: 'Volkswagen Commercial Vehicles', make: 'Volkswagen', country: 'Germany' },
  WV2: { manufacturer: 'Volkswagen Commercial Vehicles', make: 'Volkswagen', country: 'Germany' },
  '1VW': { manufacturer: 'Volkswagen of America', make: 'Volkswagen', country: 'United States' },
  '3VW': { manufacturer: 'Volkswagen de México', make: 'Volkswagen', country: 'Mexico' },
  '9BW': { manufacturer: 'Volkswagen do Brasil', make: 'Volkswagen', country: 'Brazil' },
  AAV: { manufacturer: 'Volkswagen of South Africa', make: 'Volkswagen', country: 'South Africa' },
  LSV: { manufacturer: 'SAIC Volkswagen', make: 'Volkswagen', country: 'China' },
  LFV: { manufacturer: 'FAW-Volkswagen', make: 'Volkswagen', country: 'China' },
  WP0: { manufacturer: 'Porsche AG', make: 'Porsche', country: 'Germany' },
  WP1: { manufacturer: 'Porsche AG', make: 'Porsche', country: 'Germany' },
  // Mitsubishi
  JA3: { manufacturer: 'Mitsubishi Motors', make: 'Mitsubishi', country: 'Japan' },
  JA4: { manufacturer: 'Mitsubishi Motors', make: 'Mitsubishi', country: 'Japan' },
  JMB: { manufacturer: 'Mitsubishi Motors', make: 'Mitsubishi', country: 'Japan' },
  JMY: { manufacturer: 'Mitsubishi Motors', make: 'Mitsubishi', country: 'Japan' },
  MMB: { manufacturer: 'Mitsubishi Motors (Thailand)', make: 'Mitsubishi', country: 'Thailand' },
  '4A3': { manufacturer: 'Mitsubishi Motors North America', make: 'Mitsubishi', country: 'United States' },
  '4A4': { manufacturer: 'Mitsubishi Motors North America', make: 'Mitsubishi', country: 'United States' },
  // Mazda
  JM1: { manufacturer: 'Mazda Motor Corporation', make: 'Mazda', country: 'Japan' },
  JM3: { manufacturer: 'Mazda Motor Corporation', make: 'Mazda', country: 'Japan' },
  JMZ: { manufacturer: 'Mazda Motor Corporation', make: 'Mazda', country: 'Japan' },
  '1YV': { manufacturer: 'AutoAlliance International', make: 'Mazda', country: 'United States' },
  '3MZ': { manufacturer: 'Mazda de México', make: 'Mazda', country: 'Mexico' },
  // Isuzu
  JAA: { manufacturer: 'Isuzu Motors', make: 'Isuzu', country: 'Japan' },
  JAC: { manufacturer: 'Isuzu Motors', make: 'Isuzu', country: 'Japan' },
  JAL: { manufacturer: 'Isuzu Motors', make: 'Isuzu', country: 'Japan' },
  MPA: { manufacturer: 'Isuzu Motors (Thailand)', make: 'Isuzu', country: 'Thailand' },
  // Chinese makes
  LS5: { manufacturer: 'Chongqing Changan Automobile', make: 'Changan', country: 'China' },
  L6T: { manufacturer: 'Zhejiang Geely Automobile', make: 'Geely', country: 'China' },
  LSJ: { manufacturer: 'SAIC Motor', make: 'MG', country: 'China' },
  LVV: { manufacturer: 'Chery Automobile', make: 'Chery', country: 'China' },
  LGW: { manufacturer: 'Great Wall Motor', make: 'Great Wall / Haval', country: 'China' },
  // Other makes on Saudi roads
  JF1: { manufacturer: 'Subaru Corporation', make: 'Subaru', country: 'Japan' },
  JF2: { manufacturer: 'Subaru Corporation', make: 'Subaru', country: 'Japan' },
  MA3: { manufacturer: 'Maruti Suzuki India', make: 'Suzuki', country: 'India' },
  SAL: { manufacturer: 'Jaguar Land Rover', make: 'Land Rover', country: 'United Kingdom' },
  SAJ: { manufacturer: 'Jaguar Land Rover', make: 'Jaguar', country: 'United Kingdom' },
  YV1: { manufacturer: 'Volvo Cars', make: 'Volvo', country: 'Sweden' },
  YV4: { manufacturer: 'Volvo Cars', make: 'Volvo', country: 'Sweden' },
  VF1: { manufacturer: 'Renault', make: 'Renault', country: 'France' },
  VF3: { manufacturer: 'Peugeot', make: 'Peugeot', country: 'France' },
  VF7: { manufacturer: 'Citroën', make: 'Citroën', country: 'France' },
  ZFA: { manufacturer: 'Fiat', make: 'Fiat', country: 'Italy' },
  '1C4': { manufacturer: 'FCA US (Chrysler)', make: 'Jeep / Chrysler / Dodge', country: 'United States' },
  '1C6': { manufacturer: 'FCA US (Chrysler)', make: 'Ram', country: 'United States' },
  '2C3': { manufacturer: 'FCA Canada (Chrysler)', make: 'Chrysler / Dodge', country: 'Canada' },
  '5YJ': { manufacturer: 'Tesla', make: 'Tesla', country: 'United States' },
}

/** ISO 3780 continent from the first character. */
export function vinRegion(firstChar: string): VinRegion | null {
  if (/^[A-H]$/.test(firstChar)) return 'Africa'
  if (/^[J-R]$/.test(firstChar)) return 'Asia'
  if (/^[S-Z]$/.test(firstChar)) return 'Europe'
  if (/^[1-5]$/.test(firstChar)) return 'North America'
  if (/^[6-7]$/.test(firstChar)) return 'Oceania'
  if (/^[89]$/.test(firstChar)) return 'South America'
  return null
}

/** The country, where the first one or two characters alone settle it. For a
 *  WMI in the table the table's own country is used instead; this is only for
 *  unmatched codes, and it answers `null` rather than guess where ISO 3780's
 *  ranges are fragmented. */
export function vinCountry(wmi: string): string | null {
  const a = wmi.charAt(0)
  const b = wmi.charAt(1)
  if (a === 'J') return 'Japan'
  if (a === 'L') return 'China'
  if (a === 'W') return 'Germany'
  if (a === '1' || a === '4' || a === '5') return 'United States'
  if (a === '2') return 'Canada'
  if (a === 'K' && /[L-R]/.test(b)) return 'South Korea'
  if (a === 'S' && /[A-M]/.test(b)) return 'United Kingdom'
  if (a === 'V' && /[F-R]/.test(b)) return 'France'
  if (a === 'Z' && /[A-R]/.test(b)) return 'Italy'
  if (a === 'Y' && /[S-W]/.test(b)) return 'Sweden'
  if (a === 'M' && /[A-E]/.test(b)) return 'India'
  if (a === 'M' && /[L-R]/.test(b)) return 'Thailand'
  if (a === 'N' && /[L-R]/.test(b)) return 'Turkey'
  return null
}

/** Whether position 9 is a mandatory check digit for this WMI: North America
 *  (49 CFR 565) and China (GB 16735). */
export function checkDigitRequired(wmi: string): boolean {
  return /^[1-5L]/.test(wmi)
}

/** The check digit position 9 should hold, by the North-American rule. Expects
 *  an already-structurally-valid VIN. */
export function computeCheckDigit(vin: string): string {
  let sum = 0
  for (let i = 0; i < 17; i++) {
    const ch = vin.charAt(i)
    const value = /[0-9]/.test(ch) ? Number(ch) : (TRANSLITERATION[ch] ?? 0)
    sum += value * WEIGHTS[i]!
  }
  const remainder = sum % 11
  return remainder === 10 ? 'X' : String(remainder)
}

/** Every model year position 10's code can mean, oldest first. Empty when the
 *  character is not a model-year code at all. */
export function modelYearCandidates(code: string, latest: number): number[] {
  const index = YEAR_CODES.indexOf(code)
  if (index < 0) return []
  const years: number[] = []
  for (let year = 1980 + index; year <= latest; year += 30) years.push(year)
  return years
}

export const vinCheckDigitStatus = z.enum(['valid', 'invalid', 'not_applicable'])
export type VinCheckDigitStatus = z.infer<typeof vinCheckDigitStatus>

export const vinModelYearBasis = z.enum(['position_7_rule', 'latest_plausible', 'none'])
export type VinModelYearBasis = z.infer<typeof vinModelYearBasis>

export type VinProblem = 'length' | 'characters'

export interface VinDecode {
  /** The VIN as decoded: upper-cased, spaces and hyphens removed. */
  vin: string
  /** True when the VIN is structurally valid AND, where the check digit is
   *  mandatory, the check digit matches. */
  valid: boolean
  problems: VinProblem[]
  wmi: string
  /** Positions 4–9, returned raw: each manufacturer's own coding. */
  vds: string
  vis: string
  region: VinRegion | null
  country: string | null
  /** From `WMI_TABLE`; null when the WMI is not in it. */
  manufacturer: string | null
  make: string | null
  matched: boolean
  checkDigit: {
    required: boolean
    status: VinCheckDigitStatus
    expected: string | null
    actual: string | null
  }
  modelYear: number | null
  modelYearCandidates: number[]
  modelYearBasis: VinModelYearBasis
  /** Position 11 — the manufacturer's plant code, raw. */
  plantCode: string | null
  /** Positions 12–17, raw. */
  serial: string | null
}

/** Upper-cases and removes the separators people type into a VIN field. */
export function normaliseVin(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '')
}

/** Decodes a VIN offline. `now` fixes "the future" for the model-year
 *  inference, so the same input on the same day always yields the same answer
 *  (and a test can pin it). */
export function decodeVin(input: string, now: Date = new Date()): VinDecode {
  const vin = normaliseVin(input)
  const problems: VinProblem[] = []
  if (vin.length !== 17) problems.push('length')
  if (!/^[A-HJ-NPR-Z0-9]*$/.test(vin)) problems.push('characters')

  const wmi = vin.slice(0, 3)
  const entry = vin.length >= 3 ? WMI_TABLE[wmi] : undefined
  const structural = problems.length === 0 && VIN_PATTERN.test(vin)

  const required = wmi.length === 3 && checkDigitRequired(wmi)
  let status: VinCheckDigitStatus = 'not_applicable'
  let expected: string | null = null
  const actual = structural ? vin.charAt(8) : null
  if (structural) {
    expected = computeCheckDigit(vin)
    if (required) status = expected === actual ? 'valid' : 'invalid'
  }

  /* Model year. "Latest" is next calendar year: a model year routinely starts
   * in the calendar year before it. */
  const latest = now.getUTCFullYear() + 1
  const candidates = structural ? modelYearCandidates(vin.charAt(9), latest) : []
  let modelYear: number | null = null
  let basis: VinModelYearBasis = 'none'
  if (candidates.length > 0) {
    const region = vinRegion(vin.charAt(0))
    if (region === 'North America') {
      /* 49 CFR 565.15: from model year 2010 position 7 is a letter, before it a
       * digit — for passenger cars, MPVs and light trucks. */
      const letter = /[A-Z]/.test(vin.charAt(6))
      const pick = candidates.filter((y) => (letter ? y >= 2010 : y < 2010)).pop()
      if (pick !== undefined) {
        modelYear = pick
        basis = 'position_7_rule'
      }
    }
    if (modelYear === null) {
      modelYear = candidates[candidates.length - 1] ?? null
      basis = modelYear === null ? 'none' : 'latest_plausible'
    }
  }

  return {
    vin,
    valid: structural && status !== 'invalid',
    problems,
    wmi,
    vds: vin.slice(3, 9),
    vis: vin.slice(9),
    region: wmi ? vinRegion(wmi.charAt(0)) : null,
    country: entry?.country ?? (wmi.length >= 2 ? vinCountry(wmi) : null),
    manufacturer: entry?.manufacturer ?? null,
    make: entry?.make ?? null,
    matched: entry !== undefined,
    checkDigit: { required, status, expected, actual },
    modelYear,
    modelYearCandidates: candidates,
    modelYearBasis: basis,
    plantCode: structural ? vin.charAt(10) : null,
    serial: structural ? vin.slice(11) : null,
  }
}

/* --------------------------------------------------------------- wire shapes */

/** `POST /vin/decode` — the VIN to decode and log. */
export const vinDecodeBody = z.object({
  vin: z.string().min(1).max(40),
})
export type VinDecodeBody = z.infer<typeof vinDecodeBody>

/** `POST /vin/decodes/:id/save-to-vehicle` — the vehicle the decoded VIN is
 *  written onto. */
export const vinSaveToVehicleBody = z.object({
  vehicleId: ulid,
})
export type VinSaveToVehicleBody = z.infer<typeof vinSaveToVehicleBody>
