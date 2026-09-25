import { describe, expect, it } from 'vitest'
import { dateLocale, formatDate, formatTime, localizeLabel } from '@/lib/format'

/** The date rules the Arabic UI depends on. Each of these was a real defect:
 *  English months on an Arabic page, Eastern digits, and a Hijri date where a
 *  Gregorian one was meant. */
describe('dateLocale', () => {
  it('pins Arabic to the Gregorian calendar and Western digits', () => {
    expect(dateLocale('ar')).toBe('ar-SA-u-ca-gregory-nu-latn')
    expect(dateLocale('en')).toBe('en-US')
  })

  it('formats an Arabic date with an Arabic month and Western digits', () => {
    const text = formatDate('2026-07-15T09:00:00', 'ar')
    expect(text).toContain('يوليو')
    expect(text).toContain('15')
    expect(text).toContain('2026')
    expect(text).not.toMatch(/[٠-٩]/) // no Eastern Arabic digits
  })

  it('returns an unparseable value as given rather than "Invalid Date"', () => {
    expect(formatDate('not a date', 'ar')).toBe('not a date')
  })

  it('formats a time with the Arabic meridiem', () => {
    expect(formatTime(new Date(2026, 0, 1, 9, 5), 'ar')).toMatch(/9:05\s?ص/)
  })
})

describe('localizeLabel', () => {
  const ar = (value: string) => localizeLabel(value, 'ar')

  it('leaves English untouched', () => {
    expect(localizeLabel('Jul 15, 2026', 'en')).toBe('Jul 15, 2026')
  })

  it.each([
    ['Jul 15, 2026', '15 يوليو 2026'],
    ['Aug 08, 2026', '8 أغسطس 2026'],
    ['22 Jul 2026', '22 يوليو 2026'],
    ['16 September 2026', '16 سبتمبر 2026'],
    ['Mar 2026', 'مارس 2026'],
    ['August 2026', 'أغسطس 2026'],
    ['Jan', 'يناير'],
    ['Yesterday', 'أمس'],
    ['2 weeks ago', 'قبل أسبوعين'],
    ['2 hrs ago', 'قبل ساعتين'],
    ['28 min', '28 دقيقة'],
    ['15d 3h', '15 يومًا 3 ساعات'],
  ])('renders %s as %s', (source, expected) => {
    expect(ar(source)).toBe(expected)
  })

  it('localizes a time', () => {
    expect(ar('9:00 AM')).toMatch(/^9:00\s?ص$/)
    expect(ar('12:30 PM')).toMatch(/^12:30\s?م$/)
  })

  it('localizes each part of a " · " line and leaves record data alone', () => {
    expect(ar('9:00 AM · Toyota Camry 2022')).toMatch(/^9:00\s?ص · Toyota Camry 2022$/)
  })

  it.each(['Decoded', 'Marked', 'Mayor', 'Engine', 'Hours', 'Toyota Camry 2022', 'INV-2026-0142'])(
    'does not mistake %s for a date',
    (word) => {
      expect(ar(word)).toBe(word)
    }
  )
})
