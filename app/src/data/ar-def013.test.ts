/** DEF-013: four labels whose Arabic said something else. The i18n gates check
 *  that a key has a translation, not that it is the right one, so these are
 *  pinned by value — against the merged dictionary the app actually serves
 *  (generated, then supplement, then overrides; PreferencesProvider). */
import { describe, expect, it } from 'vitest'
import { AR } from './generated/ar'
import { loadArOverrides } from './ar-overrides'
import { AR_SUPPLEMENT } from './ar-supplement'
import { PAYMENT_METHODS, paymentMethodLabel } from '@/screens/finance/api'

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
    // Section 2 of the review sheet: the three the owner decided on
    // 2026-11-02, having been left for a human because each needed a choice
    // between readings rather than a correction.
    ['Credit (on account)', 'ائتمان'],
    ['Issued', 'صادرة'],
    ['Keys Returned', 'تمت إعادة المفاتيح'],
  ])('%s is %s', (key, arabic) => {
    expect(served[key]).toBe(arabic)
  })

  it('labels the payment method "Credit" in English and ائتمان in Arabic', () => {
    // Owner decision of 2026-11-04: the English label is the plain word. The
    // split survives it because the Arabic key is reached through the helper,
    // never displayed — labelling the method 'Credit' in Arabic too would
    // resolve to the ledger's دائن, which is the bug DEF-013 §2A fixed.
    expect(paymentMethodLabel('Credit', false)).toBe('Credit')
    expect(served[paymentMethodLabel('Credit', true)]).toBe('ائتمان')
    // Every other method is the same string in both, so English is unaffected.
    for (const method of PAYMENT_METHODS.filter((m) => m !== 'Credit')) {
      expect(paymentMethodLabel(method, true)).toBe(method)
      expect(paymentMethodLabel(method, false)).toBe(method)
    }
  })

  it('serves the ledger sense of a bare Credit, not the facility sense', () => {
    // The split only holds while the bare key stays out of the overrides: an
    // override reintroducing ائتمان here would silently relabel the Debit /
    // Credit columns of the ledger, the trial balance and the general ledger.
    expect(served.Credit).toBe('دائن')
  })

  it('no longer serves the wrong readings', () => {
    expect(served.Welcome).not.toBe('ماذا حدث')
    expect(served.Decline).not.toBe('انخفاض')
  })
})
