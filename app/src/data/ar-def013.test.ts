/** DEF-013: four labels whose Arabic said something else. The i18n gates check
 *  that a key has a translation, not that it is the right one, so these are
 *  pinned by value — against the merged dictionary the app actually serves
 *  (generated, then supplement, then overrides; PreferencesProvider). */
import { describe, expect, it } from 'vitest'
import { AR } from './generated/ar'
import { loadArOverrides } from './ar-overrides'
import { AR_SUPPLEMENT } from './ar-supplement'

const AR_OVERRIDES = await loadArOverrides()
const served: Record<string, string> = { ...AR, ...AR_SUPPLEMENT, ...AR_OVERRIDES }

describe('DEF-013 Arabic labels', () => {
  it.each([
    ['Welcome', 'مرحبًا'],
    ['Decline', 'رفض'],
    ['Job Title', 'المسمى الوظيفي'],
    ['Auto Financing', 'تمويل السيارات'],
    // Audit sweep: polysemous words rendered with the wrong sense.
    ['Return', 'إرجاع'],
    ['Est. Return', 'موعد العودة المتوقع'],
    ['Check In', 'إيداع'],
    ['Check Out', 'إخراج'],
  ])('%s is %s', (key, arabic) => {
    expect(served[key]).toBe(arabic)
  })

  it('no longer serves the wrong readings', () => {
    expect(served.Welcome).not.toBe('ماذا حدث')
    expect(served.Decline).not.toBe('انخفاض')
  })
})
