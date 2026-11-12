import type { Language } from '@/data/types'

/** Dates and times, in the language the user reads.
 *
 *  The I18N doc has always said dates go "through shared helpers, never
 *  inline"; there were no helpers, so every screen picked its own locale. Most
 *  picked `'en-US'`, which prints English months on an Arabic page. Two picked
 *  `'ar'`, and one `'ar-SA'` — which is worse than it looks: `ar-SA` defaults
 *  to Eastern Arabic digits, and in Chromium to the Hijri calendar, so a
 *  booking dated 15 July read as a date in Muharram.
 *
 *  The Arabic locale is spelled out in full so neither default can drift in:
 *  Gregorian calendar, Western digits (the numerals rule in docs/I18N_RTL.md). */
export function dateLocale(language: Language): string {
  return language === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-US'
}

type DateInput = Date | string | number

const toDate = (value: DateInput): Date | null => {
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
export const TIME: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }
export const DATE_TIME: Intl.DateTimeFormatOptions = { ...DATE, ...TIME }

/** Formats a date for display. An unparseable value comes back as given,
 *  rather than as "Invalid Date". */
export function formatDate(value: DateInput, language: Language, options: Intl.DateTimeFormatOptions = DATE): string {
  const date = toDate(value)
  return date ? new Intl.DateTimeFormat(dateLocale(language), options).format(date) : String(value)
}

/** One day in both calendars the design pairs on every date (MASTER §9):
 *  Umm al-Qura Hijri in Arabic — «السبت 13 جمادى الأولى 1448هـ» — and the
 *  Gregorian day in English — `Sat 24 Oct 2026`. Either language shows both,
 *  so the pair is not keyed on `Language`. Read in Riyadh time, where the
 *  workshop is, so a late-evening UTC instant does not land on tomorrow's
 *  Hijri date. Null for an unparseable value. */
export function formatDualDate(value: DateInput): { hijri: string; gregorian: string } | null {
  const date = toDate(value)
  if (!date) return null
  const part = (parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? ''
  const day = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' } as const
  const h = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', day).formatToParts(date)
  const g = new Intl.DateTimeFormat('en-GB', { ...day, weekday: 'short', month: 'short' }).formatToParts(date)
  return {
    hijri: `${part(h, 'weekday')} ${part(h, 'day')} ${part(h, 'month')} ${part(h, 'year')}هـ`,
    gregorian: `${part(g, 'weekday')} ${part(g, 'day')} ${part(g, 'month')} ${part(g, 'year')}`,
  }
}

export function formatTime(value: DateInput, language: Language, options: Intl.DateTimeFormatOptions = TIME): string {
  return formatDate(value, language, options)
}

/** A distance reading and its unit: `42180` → `42,180 km`.
 *
 *  The number is grouped the way every other number in the app is, and the
 *  unit is passed in because it is a translated word (`كم`), not a symbol the
 *  page can leave in Latin letters. */
export function formatKm(value: number, unit = 'km'): string {
  return `${value.toLocaleString('en-US')} ${unit}`
}

// ── Pre-formatted English labels ────────────────────────────────────────────
// Demo fixtures and a few API fields carry dates already written in English —
// "Jul 15, 2026", "9:00 AM", "2 weeks ago". They are values, not dictionary
// keys, so no entry in ar.ts can cover them. `localizeLabel` recognises those
// shapes and re-renders them; anything else is returned untouched, so it is
// safe to run over any string.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const monthIndex = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase())

/* Exact English month names, full or three-letter (plus "Sept"), so a word
 * that merely starts like one — "Decoded", "Marked", "Mayor" — is left alone. */
const MONTH =
  '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)'
const MONTH_DAY_YEAR = new RegExp(`^${MONTH}\\.? (\\d{1,2}),? (\\d{4})(?:,? (\\d{1,2}):(\\d{2}) ?([AP]M))?$`, 'i')
const DAY_MONTH_YEAR = new RegExp(`^(\\d{1,2}) ${MONTH}\\.? (\\d{4})$`)
const MONTH_DAY = new RegExp(`^${MONTH}\\.? (\\d{1,2})$`)
const DAY_MONTH = new RegExp(`^(\\d{1,2}) ${MONTH}\\.?$`)
const MONTH_YEAR = new RegExp(`^${MONTH}\\.? (\\d{4})$`)
const MONTH_ONLY = new RegExp(`^${MONTH}$`)
const CLOCK = /^(\d{1,2}):(\d{2}) ?([AP]M)$/i
const AGO = /^(\d+) (sec|second|min|minute|hr|hour|day|week|month|year)s? ago$/i
const NEARBY_DAY: Record<string, number> = { yesterday: -1, today: 0, tomorrow: 1 }
const DAYS_HOURS = /^(\d+)d (\d+)h$/
const DURATION = /^(\d+(?:\.\d+)?) ?(ms|secs?|seconds?|mins?|minutes?|hrs?|hours?|days?|weeks?)$/i
const UNIT: Record<string, Intl.RelativeTimeFormatUnit> = {
  sec: 'second', second: 'second', min: 'minute', minute: 'minute', hr: 'hour', hour: 'hour',
  day: 'day', week: 'week', month: 'month', year: 'year',
}
const DURATION_UNIT: Record<string, string> = {
  ms: 'millisecond', sec: 'second', second: 'second', min: 'minute', minute: 'minute',
  hr: 'hour', hour: 'hour', day: 'day', week: 'week',
}
const unitKey = (word: string) => {
  const w = word.toLowerCase()
  return w === 'ms' ? w : w.replace(/s$/, '')
}

const to24 = (hour: string, meridiem: string) => (+hour % 12) + (meridiem.toUpperCase() === 'PM' ? 12 : 0)

function localizeOne(part: string, language: Language): string {
  const locale = dateLocale(language)
  const fmt = (options: Intl.DateTimeFormatOptions, date: Date) => new Intl.DateTimeFormat(locale, options).format(date)
  let m: RegExpMatchArray | null
  if ((m = part.match(MONTH_DAY_YEAR))) {
    if (m[4]) return formatDate(new Date(+m[3], monthIndex(m[1]), +m[2], to24(m[4], m[6]), +m[5]), language, DATE_TIME)
    return formatDate(new Date(+m[3], monthIndex(m[1]), +m[2]), language)
  }
  if ((m = part.match(DAY_MONTH_YEAR))) return formatDate(new Date(+m[3], monthIndex(m[2]), +m[1]), language)
  if ((m = part.match(MONTH_DAY))) return fmt({ day: 'numeric', month: 'short' }, new Date(2000, monthIndex(m[1]), +m[2]))
  if ((m = part.match(DAY_MONTH))) return fmt({ day: 'numeric', month: 'short' }, new Date(2000, monthIndex(m[2]), +m[1]))
  if ((m = part.match(MONTH_YEAR))) return fmt({ month: 'long', year: 'numeric' }, new Date(+m[2], monthIndex(m[1]), 1))
  if ((m = part.match(MONTH_ONLY))) return fmt({ month: part.length > 3 ? 'long' : 'short' }, new Date(2000, monthIndex(m[1]), 1))
  if ((m = part.match(CLOCK))) return formatTime(new Date(2000, 0, 1, to24(m[1], m[3]), +m[2]), language)
  if ((m = part.match(AGO)) && UNIT[unitKey(m[2])]) {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-Number(m[1]), UNIT[unitKey(m[2])])
  }
  // Own keys only: `part` is any string, and "constructor" is on every object.
  if (Object.hasOwn(NEARBY_DAY, part.toLowerCase())) {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(NEARBY_DAY[part.toLowerCase()], 'day')
  }
  if ((m = part.match(DAYS_HOURS))) {
    const unit = (n: string, u: string) => new Intl.NumberFormat(locale, { style: 'unit', unit: u, unitDisplay: 'long' }).format(Number(n))
    return `${unit(m[1], 'day')} ${unit(m[2], 'hour')}`
  }
  if ((m = part.match(DURATION)) && DURATION_UNIT[unitKey(m[2])]) {
    return new Intl.NumberFormat(locale, { style: 'unit', unit: DURATION_UNIT[unitKey(m[2])], unitDisplay: 'long' }).format(Number(m[1]))
  }
  return part
}

/** Re-renders an English date, time, duration or relative-time label in
 *  `language`.
 *  "9:00 AM · Toyota Camry 2022" localizes the time and leaves the rest. */
export function localizeLabel(value: string, language: Language): string {
  if (language === 'en' || !/[A-Za-z]/.test(value)) return value
  return value
    .split(' · ')
    .map((part) => localizeOne(part.trim(), language))
    .join(' · ')
}
