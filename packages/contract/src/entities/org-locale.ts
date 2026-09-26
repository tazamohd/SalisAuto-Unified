/** The organization's locale defaults (BLK-013, Globalization Layer).
 *
 *  Four recorded settings on the `organizations` row, and one that is not a
 *  setting at all:
 *
 *  - `defaultLanguage` — `ar` or `en`.
 *  - `timezone` — an IANA zone name (`Asia/Riyadh`), validated against the
 *    runtime's own zone database rather than a hand-kept list.
 *  - `calendar` — how dates are *displayed*: Gregorian, Hijri (Umm al-Qura),
 *    or both. Storage is always `timestamptz`; this never changes a stored
 *    date.
 *  - `numberFormat` — Western (`latn`, 0-9) or Arabic-Indic (`arab`, ٠-٩)
 *    digits.
 *
 *  **Currency is not a setting.** Every money column in this system is a
 *  `bigint` count of halalas — the SAR minor unit — and VAT, ZATCA QR payloads
 *  and every report assume it. An editable currency would be a control the
 *  ledger ignores, so the server reports `SAR` as a fixed fact and refuses to
 *  accept one.
 */
import { z } from 'zod'

export const orgLanguage = z.enum(['ar', 'en'])
export type OrgLanguage = z.infer<typeof orgLanguage>

export const orgCalendar = z.enum(['gregorian', 'hijri', 'both'])
export type OrgCalendar = z.infer<typeof orgCalendar>

export const orgNumberFormat = z.enum(['latn', 'arab'])
export type OrgNumberFormat = z.infer<typeof orgNumberFormat>

/** True when `zone` is a time zone the runtime can format in. `Intl` throws a
 *  RangeError for anything it does not know, which is the test. */
export function isValidTimeZone(zone: string): boolean {
  if (!zone || zone.length > 64) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

export const orgTimeZone = z.string().refine(isValidTimeZone, { message: 'Not a recognised IANA time zone.' })

export const orgLocaleUpdate = z
  .object({
    defaultLanguage: orgLanguage.optional(),
    timezone: orgTimeZone.optional(),
    calendar: orgCalendar.optional(),
    numberFormat: orgNumberFormat.optional(),
  })
  .strict()
export type OrgLocaleUpdate = z.infer<typeof orgLocaleUpdate>

export interface OrgLocaleSettings {
  defaultLanguage: OrgLanguage
  timezone: string
  calendar: OrgCalendar
  numberFormat: OrgNumberFormat
  /** Fixed, not configurable — see this file's header. */
  currency: 'SAR'
  currencyConfigurable: false
}
