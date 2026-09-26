import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { PreferencesProvider, useT } from '@/providers/PreferencesProvider'
import { STORAGE_KEYS } from '@/lib/storage'

/** What Arabic `t()` does with a string that is not a dictionary key.
 *
 *  A value reaches `t()` by variable far more often than a literal does — a
 *  status from a row, a fixture date, a reading with a unit — and each of those
 *  used to fall straight through to English. These pin the three fallbacks and
 *  the audit hook, in the order `t()` tries them. */

let translate: (source: string) => string = (s) => s
function Capture() {
  translate = useT()
  return null
}

function renderArabic() {
  window.localStorage.setItem(STORAGE_KEYS.lang, 'ar')
  render(
    <PreferencesProvider>
      <Capture />
    </PreferencesProvider>
  )
}

type AuditWindow = { __salisI18nMisses?: Set<string> }

describe('Arabic t() on a string with no dictionary entry', () => {
  beforeEach(() => {
    ;(globalThis as AuditWindow).__salisI18nMisses = new Set()
    renderArabic()
  })
  afterEach(() => {
    delete (globalThis as AuditWindow).__salisI18nMisses
  })

  it('translates a dictionary key', () => {
    expect(translate('Sign In')).toBe('تسجيل الدخول')
  })

  it('re-renders a pre-formatted English date instead of showing it as-is', () => {
    expect(translate('Jul 15, 2026')).toBe('15 يوليو 2026')
    expect(translate('3 days ago')).toBe('قبل 3 أيام')
  })

  it('keeps the number of a quantity and translates its unit', () => {
    expect(translate('85 tons')).toBe('85 طن')
    expect(translate('42 jobs/day')).toBe('42 مهمة/يوم')
  })

  it('returns record data unchanged, and reports it to an installed audit', () => {
    expect(translate('Zayed Al-Unlisted')).toBe('Zayed Al-Unlisted')
    expect((globalThis as AuditWindow).__salisI18nMisses?.has('Zayed Al-Unlisted')).toBe(true)
  })

  it('does not report a hit, a date or a quantity as a miss', () => {
    translate('Sign In')
    translate('Jul 15, 2026')
    translate('85 tons')
    expect([...((globalThis as AuditWindow).__salisI18nMisses ?? [])]).toEqual([])
  })

  it('does not mistake an Object prototype name for a dictionary entry', () => {
    expect(translate('constructor')).toBe('constructor')
    expect(translate('toString')).toBe('toString')
  })

  it('passes a non-string through instead of throwing', () => {
    expect(translate(undefined as unknown as string)).toBeUndefined()
  })
})
