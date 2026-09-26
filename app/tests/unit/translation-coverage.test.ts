import { describe, expect, it } from 'vitest'
import { measureDictionaries, measureScreens, share } from '@/screens/enterprise/translation-coverage'
import { exampleDate } from '@/screens/enterprise/locale-format'

/** The Globalization Layer's two measurements, and the date example. Each is
 *  a count over real inputs, so the tests hand it small known inputs and check
 *  the arithmetic — the screen then shows the same function over the real
 *  dictionaries and registry. */
describe('measureDictionaries', () => {
  it('counts the merged map, what the hand-kept maps add or correct, and Latin kept on purpose', () => {
    const result = measureDictionaries(
      { Save: 'حفظ', Cancel: 'إلغاء', SAR: 'SAR', Estimate: 'عرض السعر' },
      { Plate: 'اللوحة' },
      { Estimate: 'عرض سعر', Empty: '' },
    )
    expect(result.generated).toBe(4)
    /* Save, Cancel, SAR, Estimate, Plate — `Empty` has no Arabic and is not counted. */
    expect(result.translated).toBe(5)
    expect(result.addedByHand).toBe(2) // Plate, Empty
    expect(result.corrected).toBe(1) // Estimate
    expect(result.keptLatin).toBe(1) // SAR
  })
})

describe('measureScreens', () => {
  it('counts rendered screens and those without the Arabic flag, ignoring unbuilt ones', () => {
    const result = measureScreens([
      { status: 'DATA_BACKED', flags: [] },
      { status: 'IMPLEMENTED', flags: ['ARABIC_MISSING'] },
      { status: 'TESTED', flags: ['TABLET_MISSING'] },
      { status: 'REFERENCE_ONLY', flags: ['ARABIC_MISSING'] },
      { status: 'BLOCKED', flags: [] },
    ])
    expect(result).toEqual({ screens: 3, certified: 2 })
    expect(share(result.certified, result.screens)).toBe(67)
    expect(share(0, 0)).toBeNull()
  })
})

describe('exampleDate', () => {
  const noonRiyadh = new Date('2026-09-26T09:00:00Z')
  it('formats in the chosen zone, digits and calendar', () => {
    const [gregorian] = exampleDate({ defaultLanguage: 'en', timezone: 'Asia/Riyadh', calendar: 'gregorian', numberFormat: 'latn' }, noonRiyadh)
    expect(gregorian).toContain('2026')
    const [arabicDigits] = exampleDate({ defaultLanguage: 'ar', timezone: 'Asia/Riyadh', calendar: 'gregorian', numberFormat: 'arab' }, noonRiyadh)
    expect(arabicDigits).toMatch(/[٠-٩]/)
    expect(exampleDate({ defaultLanguage: 'en', timezone: 'Asia/Riyadh', calendar: 'both', numberFormat: 'latn' }, noonRiyadh)).toHaveLength(2)
  })
})
