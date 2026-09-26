/** Structural VIN decoding (BLK-013 wave 2, pack AD — VIN Decoder).
 *
 *  A pure function over the 17 characters and nothing else: no network call,
 *  no vendor database. What a VIN says *structurally* is fixed by ISO 3779
 *  (content and structure) and, for vehicles built for North America, by
 *  49 CFR Part 565 (which adds the mandatory check digit and the model-year
 *  rules below). That is what this decodes:
 *
 *  - **WMI** (positions 1–3), **VDS** (4–9) and **VIS** (10–17). The VDS is the
 *    manufacturer's own coding of model, body and engine; it has no public
 *    meaning, so it is shown raw and never "decoded" into a model name.
 *  - **Check digit** (position 9), computed by the transliteration and weights
 *    of 49 CFR 565.15. Mandatory for North American VINs (first character
 *    1–5); elsewhere ISO 3779 does not require one and many manufacturers put
 *    a filler there, so outside North America it is reported for information
 *    and a mismatch is *not* an error.
 *  - **Model year** (position 10), a 30-year cycle of codes. Outside North
 *    America the code alone cannot say which cycle, so every plausible year is
 *    returned. For North American light vehicles 49 CFR 565.15 makes position
 *    7 alphabetic from model year 2010, which picks the cycle; that is applied
 *    and labelled as the rule it is.
 *  - **Manufacturer** — only from `WMI_TABLE` below, a list with a cited
 *    source. A WMI not in it is shown raw: guessing a make from the first
 *    letter would be an invented fact.
 */

/** The alphabet a VIN may use: digits and capitals without I, O and Q. */
const VIN_CHAR = /^[A-HJ-NPR-Z0-9]$/

/** 49 CFR 565.15(c) transliteration of letters for the check digit. */
const TRANSLITERATION: Readonly<Record<string, number>> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
}

/** 49 CFR 565.15(c) position weights; position 9 (the check digit) weighs 0. */
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2] as const

/** Position-10 year codes in cycle order, 1980 (`A`) … 2009 (`9`). The same
 *  code repeats every 30 years. `I`, `O`, `Q`, `U`, `Z` and `0` are never used. */
const YEAR_CODES = 'ABCDEFGHJKLMNPRSTVWXY123456789'
const YEAR_CYCLE_START = 1980
const YEAR_CYCLE_LENGTH = 30

/** Regions by first character, only where the two public summaries of ISO 3780
 *  consulted agree (Wikipedia "Vehicle identification number" and the Wikibooks
 *  WMI page cited below). Characters on which they differ (`D`–`G`, `7`, `0`)
 *  are left unassigned rather than guessed. */
export type VinRegion = 'africa' | 'asia' | 'europe' | 'north_america' | 'oceania' | 'south_america'

function regionOf(first: string): VinRegion | null {
  if (/[A-C]/.test(first)) return 'africa'
  if (/[HJ-NPR]/.test(first)) return 'asia'
  if (/[S-Z]/.test(first)) return 'europe'
  if (/[1-5]/.test(first)) return 'north_america'
  if (first === '6') return 'oceania'
  if (/[89]/.test(first)) return 'south_america'
  return null
}

/** Source of every name in `WMI_TABLE`. */
export const WMI_SOURCE =
  'Wikibooks, "Vehicle Identification Numbers (VIN codes)/World Manufacturer Identifier (WMI)", retrieved 2026-09-26'

/** World Manufacturer Identifiers and the name the source gives each, copied
 *  from `WMI_SOURCE` for makes common in the Saudi market. Deliberately
 *  partial: a WMI missing here is shown raw on screen, never guessed. */
export const WMI_TABLE: Readonly<Record<string, string>> = {
  JTD: 'Toyota car',
  JTE: 'Toyota MPV/SUV',
  JTH: 'Lexus car',
  JTM: 'Toyota SUV',
  JTN: 'Toyota car',
  JT2: 'Toyota car',
  JT3: 'Toyota MPV/SUV',
  '2T1': 'Toyota car',
  '4T1': 'Toyota car',
  '5TD': 'Toyota truck',
  MR0: 'Toyota Thailand (pickups & Fortuner SUV)',
  MHF: 'PT Toyota Motor Manufacturing Indonesia',
  NMT: 'Toyota Motor Manufacturing Turkey',
  SB1: 'Toyota Motor Manufacturing UK',
  JN1: 'Nissan car & Infiniti car',
  JN8: 'Nissan MPV/SUV & Infiniti SUV',
  JHM: 'Honda car',
  JHL: 'Honda MPV/SUV',
  KMH: 'Hyundai car',
  KM8: 'Hyundai SUV',
  KNA: 'Kia car',
  KND: 'Kia MPV/SUV',
  '1FA': 'Ford car',
  '1FT': 'Ford truck',
  '1FM': 'Ford MPV/SUV',
  '1G1': 'Chevrolet passenger cars',
  '1GC': 'Chevrolet trucks',
  '1GT': 'GMC truck',
  '1GK': 'GMC SUV',
  '1C4': 'Chrysler Group (all brands) MPV',
  '1C6': 'Chrysler Group (all brands) truck',
  WDB: 'Mercedes-Benz & Maybach',
  WDD: 'Mercedes-Benz car',
  WDC: 'Mercedes-Benz SUV',
  W1K: 'Mercedes-Benz car',
  W1N: 'Mercedes-Benz SUV',
  WBA: 'BMW car',
  WBS: 'BMW M car',
  WBX: 'BMW SUV',
  WAU: 'Audi car',
  WVW: 'Volkswagen passenger car',
  WV1: 'Volkswagen Commercial Vehicles',
  WP0: 'Porsche car',
  WP1: 'Porsche SUV',
  SAL: 'Land Rover',
  SAJ: 'Jaguar passenger car & Daimler passenger car',
  JA3: 'Mitsubishi car (for North America)',
  JA4: 'Mitsubishi MPV/SUV (for North America)',
  JMB: 'Mitsubishi Motors (left-hand drive) for Europe',
  JM1: 'Mazda car',
  JM3: 'Mazda MPV/SUV',
  JS2: 'Suzuki car',
  JS3: 'Suzuki SUV',
  JAA: 'Isuzu truck',
  YV1: 'Volvo cars',
  VF1: 'Renault',
  VF3: 'Peugeot',
  ZFA: 'Fiat',
  TMB: 'Škoda (Czech Republic)',
  LVS: 'Changan Ford (Ford, Lincoln) & Changan Ford Mazda',
  LSJ: 'SAIC MG & SAIC Roewe & IM Motors',
  LB3: 'Zhejiang Geely Holding Group (Geely, Galaxy, Geometry)',
  L6T: 'Geely, Lynk & Co, Zeekr',
  LVV: 'Chery Automobile, Omoda, Jaecoo',
  LS5: 'Changan Automobile (car) & Changan Suzuki',
  LFV: 'FAW-Volkswagen (VW, Audi, Jetta, Kaili)',
}

export type VinProblem = 'length' | 'characters' | 'year_code'

export interface VinCheckDigit {
  /** What position 9 carries. */
  actual: string
  /** What 49 CFR 565.15 computes for the other sixteen characters. */
  expected: string
  matches: boolean
  /** True for North American VINs, where the check digit is mandatory. */
  required: boolean
}

export interface VinModelYear {
  /** Position 10. */
  code: string
  /** Every year this code can mean, oldest first, up to next year. */
  candidates: number[]
  /** The one year, when a rule picks it (North America, 49 CFR 565.15);
   *  otherwise null and the screen shows the candidates. */
  resolved: number | null
}

export interface VinDecoded {
  /** Upper-cased, with spaces and hyphens removed. */
  normalized: string
  /** 17 characters, all from the VIN alphabet. The positional fields below are
   *  only filled when this is true. */
  wellFormed: boolean
  problems: VinProblem[]
  wmi: string | null
  vds: string | null
  vis: string | null
  region: VinRegion | null
  /** The source's name for the WMI, or null when the WMI is not in the table. */
  manufacturer: string | null
  /** A WMI ending in `9` marks a manufacturer building fewer than 1,000
   *  vehicles a year; its identity continues in positions 12–14. */
  smallManufacturer: boolean
  checkDigit: VinCheckDigit | null
  modelYear: VinModelYear | null
  /** Position 11: the manufacturer's plant code, raw. */
  plantCode: string | null
  /** Positions 12–17: the production sequence number. */
  serial: string | null
}

/** Strips display spacing and hyphens and upper-cases. */
export function normalizeVin(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase()
}

/** The 49 CFR 565.15 check digit of a 17-character VIN (`0`–`9` or `X`), or
 *  null when a character outside the VIN alphabet makes it undefined. */
export function vinCheckDigit(vin: string): string | null {
  if (vin.length !== 17) return null
  let sum = 0
  for (let i = 0; i < 17; i += 1) {
    const ch = vin.charAt(i)
    if (!VIN_CHAR.test(ch)) return null
    const value = /[0-9]/.test(ch) ? Number(ch) : TRANSLITERATION[ch]
    if (value === undefined) return null
    sum += value * WEIGHTS[i]!
  }
  const remainder = sum % 11
  return remainder === 10 ? 'X' : String(remainder)
}

/** Every model year position-10 `code` can denote, up to `maxYear`. */
export function modelYearCandidates(code: string, maxYear: number): number[] {
  const index = YEAR_CODES.indexOf(code)
  if (index < 0 || code.length !== 1) return []
  const out: number[] = []
  for (let year = YEAR_CYCLE_START + index; year <= maxYear; year += YEAR_CYCLE_LENGTH) out.push(year)
  return out
}

/** Decodes `input` structurally. `today` fixes "next year" for the model-year
 *  candidates, so the result is deterministic under test. */
export function decodeVin(input: string, today: Date = new Date()): VinDecoded {
  const normalized = normalizeVin(input)
  const problems: VinProblem[] = []
  if (normalized.length !== 17) problems.push('length')
  if ([...normalized].some((ch) => !VIN_CHAR.test(ch))) problems.push('characters')

  const empty: VinDecoded = {
    normalized,
    wellFormed: false,
    problems,
    wmi: null,
    vds: null,
    vis: null,
    region: null,
    manufacturer: null,
    smallManufacturer: false,
    checkDigit: null,
    modelYear: null,
    plantCode: null,
    serial: null,
  }
  if (problems.length > 0) return empty

  const wmi = normalized.slice(0, 3)
  const region = regionOf(normalized.charAt(0))
  const northAmerica = region === 'north_america'

  const expected = vinCheckDigit(normalized) ?? '?'
  const actual = normalized.charAt(8)

  const code = normalized.charAt(9)
  const maxYear = today.getUTCFullYear() + 1
  const candidates = modelYearCandidates(code, maxYear)
  if (candidates.length === 0) problems.push('year_code')
  let resolved: number | null = null
  if (northAmerica && candidates.length > 0) {
    /* 49 CFR 565.15(b): from model year 2010, position 7 of a light vehicle's
     * VIN is alphabetic; for 1980–2009 it was numeric. */
    const seventhIsLetter = /[A-Z]/.test(normalized.charAt(6))
    const cycle = seventhIsLetter
      ? candidates.filter((y) => y >= 2010 && y < 2040)
      : candidates.filter((y) => y < 2010)
    resolved = cycle.length === 1 ? cycle[0]! : null
  }

  return {
    normalized,
    wellFormed: true,
    problems,
    wmi,
    vds: normalized.slice(3, 9),
    vis: normalized.slice(9),
    region,
    manufacturer: WMI_TABLE[wmi] ?? null,
    smallManufacturer: wmi.charAt(2) === '9',
    checkDigit: { actual, expected, matches: actual === expected, required: northAmerica },
    modelYear: candidates.length > 0 ? { code, candidates, resolved } : null,
    plantCode: normalized.charAt(10),
    serial: normalized.slice(11),
  }
}
