import type { OrgSettingsValues } from '@/data/repository'

/** What the organization has recorded for its locale — the org row of
 *  `org_settings`, which Advanced Settings edits. Each is null until set. */
export type RecordedLocale = Pick<OrgSettingsValues, 'defaultLanguage' | 'timezone' | 'calendar'>

/** The time zone the server dates by when the org has not set one
 *  (`server/src/db/org-timezone.ts`). */
export const FALLBACK_TIMEZONE = 'Asia/Riyadh'

/** Today, formatted the way these settings describe. An unset value uses the
 *  same default the server does, so the example never shows a date the rest
 *  of the system would not. Digits are Western: the numerals rule. */
export function exampleDate(settings: RecordedLocale, now: Date = new Date()): string {
  const language = settings.defaultLanguage === 'en' ? 'en-GB' : 'ar-SA'
  const calendar = settings.calendar ?? 'gregory'
  return new Intl.DateTimeFormat(`${language}-u-nu-latn-ca-${calendar}`, {
    timeZone: settings.timezone ?? FALLBACK_TIMEZONE,
    dateStyle: 'long',
  }).format(now)
}
