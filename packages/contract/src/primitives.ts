/** Primitive value schemas and the money representation.
 *
 *  Money is an **integer count of halalas** everywhere it crosses a boundary or
 *  rests in a column. `SAR 1,840` is `184000`. The browser never computes a
 *  financial value that the server then trusts — it may format one for display,
 *  which is what `formatSar` is for.
 */
import { z } from 'zod'

/** ULID — 26 chars, Crockford base32, no `I`, `L`, `O` or `U`. */
export const ulid = z
  .string()
  .length(26)
  .regex(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/, 'not a ULID')

export type Ulid = z.infer<typeof ulid>

/** A resource reference accepted by detail routes: either the ULID primary key
 *  or the human business code the design shows (`INV-2026-0142`, `A3F8B2C1`). */
export const resourceRef = z.string().min(1).max(64)

/** Money in halalas. Non-negative unless a schema opts into `signedHalalas`. */
export const halalas = z
  .number()
  .int('money must be an integer count of halalas')
  .min(0, 'money cannot be negative')
  .max(Number.MAX_SAFE_INTEGER)

export const signedHalalas = z
  .number()
  .int('money must be an integer count of halalas')
  .min(-Number.MAX_SAFE_INTEGER)
  .max(Number.MAX_SAFE_INTEGER)

/** Line quantities (estimate, invoice and canned-job lines) are exact to three
 *  decimals — `numeric(12,3)` in the database since `drizzle/0030`.
 *
 *  A quantity multiplies money, so it must not be a binary float: `0.7` is
 *  `0.6999…` in IEEE-754, and three such lines at 45 halalas summed to
 *  94.4999… and rounded to 94 instead of 95. The money rules therefore scale a
 *  quantity to an integer count of thousandths (`quantityToMilli`) and do the
 *  arithmetic in integers. Three decimals is enough for litres of oil and
 *  fractional labour hours, and it is what the column stores — so the boundary
 *  refuses a fourth decimal rather than letting the column round it quietly
 *  (`numeric(12,3)` rounds `1.0005` to `1.001` on write without complaint). */
export const QTY_DECIMALS = 3
export const QTY_SCALE = 1000

/** True when `v` is finite and has at most three decimals. The tolerance
 *  absorbs float noise in the scaling itself (`1.001 * 1000` is
 *  `1000.9999999999999`), not a genuine fourth decimal, which moves the scaled
 *  value by at least 0.1. */
export function isMilliQuantity(v: number): boolean {
  if (!Number.isFinite(v)) return false
  const scaled = v * QTY_SCALE
  return Math.abs(scaled - Math.round(scaled)) < 1e-6
}

/** A line quantity as the API accepts it. The bounds are the ones every line
 *  schema carried before `0030`; the three-decimal refinement is the only new
 *  restriction. */
export const lineQuantity = z
  .number()
  .min(0.01)
  .max(100_000)
  .refine(isMilliQuantity, 'a quantity has at most three decimal places')

/** Litres are a line quantity too — the same three decimals, the same refusal
 *  of a fourth, for the same reason: a pump reads in tenths and a receipt in
 *  thousandths, and a binary float silently turns `41.5` into `41.4999…` so a
 *  reconciliation comparing two fills compares two different numbers. */
export const litres = z
  .number()
  .min(0.001, 'a fill of no litres is not a fill')
  .max(5_000)
  .refine(isMilliQuantity, 'litres have at most three decimal places')

export const HALALAS_PER_SAR = 100

/** SAR (as a decimal number) → halalas, rounded half-up at the last halala. */
export function sarToHalalas(sar: number): number {
  return Math.round(sar * HALALAS_PER_SAR)
}

export function halalasToSar(value: number): number {
  return value / HALALAS_PER_SAR
}

const SAR_FORMAT = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

/** `184000` → `"1,840 SAR"` (amount first, currency after, per the design master). The single formatter for every boundary that hands
 *  a money value to a screen, so two screens cannot disagree about a total. */
export function formatSar(value: number): string {
  return `${SAR_FORMAT.format(halalasToSar(value))} SAR`
}

/** `"1,840 SAR"` / `"SAR 1,840"` / `"1,840"` / `1840` → `184000`. Throws on anything else
 *  rather than silently yielding `NaN` halalas. */
export function parseSarToHalalas(input: string | number): number {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) throw new Error(`not a money value: ${input}`)
    return sarToHalalas(input)
  }
  const cleaned = input.replace(/SAR/gi, '').replace(/[\s,٬،]/g, '').trim()
  if (cleaned === '' || cleaned === '—' || cleaned === '-') return 0
  const parsed = Number(cleaned)
  if (!Number.isFinite(parsed)) throw new Error(`not a money value: ${input}`)
  return sarToHalalas(parsed)
}

/** Saudi phone, tolerant of the `+966 55 210 4471` spacing the design uses. */
export const phone = z
  .string()
  .min(6)
  .max(24)
  .regex(/^[+0-9][0-9\s()-]{5,23}$/, 'not a phone number')

/* ── Identity keys (drizzle/0185) ────────────────────────────────────────────
 *
 * The three values a workshop looks a record up by — a phone number, a plate
 * and a SKU — are typed by people, in more than one way, for the same thing:
 * `055 123 4567` and `+966551234567` are one customer, `RUH 4821` and
 * `ruh4821` one car, `abc-100` and `ABC-100` one part. Each is unique per
 * tenant on its *key*, not on the text as typed.
 *
 * The database computes the keys itself (`salis_phone_e164`, `salis_plate_key`
 * and `salis_sku_key`, stored generated columns), so a write path that forgets
 * to normalise cannot slip a duplicate past the unique index. These functions
 * are the same rules in TypeScript, for a screen or a route that has to compare
 * two values before anything is written. `tests/identity-keys.test.ts` in the
 * server pins the two implementations to one table of cases. */

/** Arabic-Indic (U+0660..) and Extended Arabic-Indic (U+06F0..) digits as
 *  ASCII: a number typed on an Arabic keyboard is the same number. */
export function asciiDigits(value: string): string {
  return value.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10))
}

/** Canonical E.164 for a phone number, or `null` when it is not one.
 *
 *  Saudi local mobiles (`05xxxxxxxx`, `5xxxxxxxx`) become `+9665xxxxxxxx`;
 *  the `00` international prefix becomes `+`; the trunk zero people keep after
 *  the country code (`+966 05…`) is dropped. Any other country must carry its
 *  own code. */
export function normalizePhone(value: string): string | null {
  let candidate = asciiDigits(value).trim().replace(/[\s()-]/g, '')
  if (candidate.startsWith('00')) candidate = `+${candidate.slice(2)}`
  if (/^05\d{8}$/.test(candidate)) candidate = `+966${candidate.slice(1)}`
  if (/^5\d{8}$/.test(candidate)) candidate = `+966${candidate}`
  if (/^\+96605\d{8}$/.test(candidate)) candidate = `+966${candidate.slice(5)}`
  return /^\+[1-9]\d{7,14}$/.test(candidate) ? candidate : null
}

/** A stored E.164 Saudi mobile as the design writes it: `+966552104471` →
 *  `+966 55 210 4471`. Anything else is returned as it is. Display only — the
 *  column holds E.164, and a value sent back from a form is normalised again
 *  on the way in. */
export function formatPhone(value: string): string {
  const mobile = /^\+9665(\d)(\d{3})(\d{4})$/.exec(value)
  return mobile ? `+966 5${mobile[1]} ${mobile[2]} ${mobile[3]}` : value
}

/** The key a customer's phone is unique on: its E.164 form, or — for a value
 *  that is not a phone number at all, such as an erased `anon:` marker — the
 *  text with spacing and punctuation removed, lower-cased. */
export function phoneKey(value: string): string | null {
  const e164 = normalizePhone(value)
  if (e164) return e164
  const loose = asciiDigits(value).trim().toLowerCase().replace(/[\s()-]/g, '')
  return loose === '' ? null : loose
}

/** The key a plate is unique on: upper case, ASCII digits, and no spaces,
 *  hyphens, dots, underscores or middle dots — `RUH 4821`, `ruh-4821` and
 *  `RUH4821` are the same car. Arabic letters are kept as typed: matching an
 *  Arabic plate to its Latin transliteration is a separate rule, not done here. */
export function plateKey(value: string): string | null {
  const key = asciiDigits(value).replace(/[\s\-_.·]/g, '').toUpperCase()
  return key === '' ? null : key
}

/** The key a part number is unique on: upper case, ASCII digits, no spaces.
 *  Hyphens and dots stay — in a part number they are often significant. */
export function skuKey(value: string): string | null {
  const key = asciiDigits(value).replace(/\s+/g, '').toUpperCase()
  return key === '' ? null : key
}

export const email = z.string().email().max(254)

/** Any plate at all, by its length. Whether an ordinary Saudi one is well formed
 *  is `rules/plates.ts`, asked where a plate is new or changed; imports, tow
 *  requests, fuel logs and insurance forms ask only this. */
export const plate = z.string().min(3).max(16)

/** "Other plate": the plate beside it is foreign, diplomatic, temporary or
 *  custom, so the Saudi format is not asked of it. Read and dropped by the
 *  server, never stored. */
export const plateOther = z.boolean().optional()

/** 17-character VIN. `I`, `O`, `Q` are not valid VIN characters. The design's
 *  sample carries display spacing, which is stripped before validation. */
export const vin = z
  .string()
  .transform((v) => v.replace(/\s/g, '').toUpperCase())
  .pipe(z.string().length(17).regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'not a VIN'))

/* ── VAT and commercial registration numbers ─────────────────────────────────
 *
 * The one copy of both formats: the server's guard, every form and the stored
 * value go through these. They test shape only. A number that passes is a
 * number that could exist — nothing here asks ZATCA or the Ministry of
 * Commerce, so passing is never "verified". */

const VAT_NUMBER_FORMAT = /^3\d{13}3$/
const CR_NUMBER_FORMAT = /^\d{10}$/

/** ASCII digits, no surrounding whitespace: what is checked, and stored. */
const registrationNumberText = (value: string): string => asciiDigits(value).trim()

/** A VAT registration number as it is stored — 15 ASCII digits, starting and
 *  ending with 3 — or `null` when the text is not one. */
export function normalizeVatNumber(value: string): string | null {
  const text = registrationNumberText(value)
  return VAT_NUMBER_FORMAT.test(text) ? text : null
}

/** A commercial registration number as it is stored — 10 ASCII digits — or
 *  `null` when the text is not one. Any first digit: older registrations do
 *  not follow the current numbering. */
export function normalizeCrNumber(value: string): string | null {
  const text = registrationNumberText(value)
  return CR_NUMBER_FORMAT.test(text) ? text : null
}

/** Whether the text has the shape of a VAT registration number, in either
 *  digit script. Send or store `normalizeVatNumber`'s answer, not the text. */
export function isVatNumber(value: string | null | undefined): value is string {
  return typeof value === 'string' && normalizeVatNumber(value) !== null
}

/** Whether the text has the shape of a CR number, in either digit script.
 *  Send or store `normalizeCrNumber`'s answer, not the text. */
export function isCrNumber(value: string | null | undefined): value is string {
  return typeof value === 'string' && normalizeCrNumber(value) !== null
}

/** 15-digit Saudi VAT registration number, starting and ending with 3. Parses
 *  to its ASCII form, so what a route stores is never Arabic digits. */
export const vatNumber = z
  .string()
  .transform(registrationNumberText)
  .pipe(z.string().regex(VAT_NUMBER_FORMAT, 'not a VAT number'))

/** Commercial registration number. Parses to its ASCII form, as `vatNumber`. */
export const crNumber = z
  .string()
  .transform(registrationNumberText)
  .pipe(z.string().regex(CR_NUMBER_FORMAT, 'not a CR number'))

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD')
export const isoDateTime = z.string().datetime({ offset: true })

/** A date that is also a real day, not merely four-two-two digits.
 *
 *  `isoDate` only checks the shape, so `2026-02-30` and `2026-13-01` pass it
 *  and reach Postgres, where a `date` column or a range comparison fails with
 *  a driver error carrying no field and no line number — a 500 on an ordinary
 *  malformed spreadsheet or a mistyped query, where the person needs to be
 *  told which value to fix. Refining it in the contract means the refusal
 *  arrives as that field's own error, before anything touches the database:
 *  as an `ImportRowError` naming the row for a CSV import, and as the normal
 *  422 on the query for a report.
 *
 *  Round-tripping through UTC is what catches an overflowing day:
 *  `Date.parse('2026-02-30T00:00:00Z')` succeeds and lands on 2 March, so the
 *  day only counts as real when writing it back gives the same string. Read as
 *  UTC midnight so no zone can shift the answer. */
export const calendarDay = isoDate.refine((value) => {
  const parsed = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === value
}, 'expected a real calendar day')

/** Optimistic-concurrency token. A mutation that carries one and loses the race
 *  gets 409 rather than overwriting the winner. */
export const version = z.number().int().min(0)

export const nonEmpty = z.string().trim().min(1)
