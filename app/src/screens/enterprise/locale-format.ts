import type { OrgLocaleSettings } from '@/data/repository'

/** The four locale settings an organization records (Globalization Layer). */
export type EditableLocale = Pick<OrgLocaleSettings, 'defaultLanguage' | 'timezone' | 'calendar' | 'numberFormat'>

/** Today, formatted the way these settings describe. */
export function exampleDate(settings: EditableLocale, now: Date = new Date()): string[] {
  const base = `${settings.defaultLanguage === 'ar' ? 'ar-SA' : 'en-GB'}-u-nu-${settings.numberFormat}`
  const format = (calendar: string) =>
    new Intl.DateTimeFormat(`${base}-ca-${calendar}`, {
      timeZone: settings.timezone,
      dateStyle: 'long',
    }).format(now)
  if (settings.calendar === 'gregorian') return [format('gregory')]
  if (settings.calendar === 'hijri') return [format('islamic-umalqura')]
  return [format('gregory'), format('islamic-umalqura')]
}

