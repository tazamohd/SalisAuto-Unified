/** FIX-008 · the inspection readings the app offers must be the ones the API
 *  accepts.
 *
 *  The app deliberately does not depend on `@salis/contract`, so the reading
 *  vocabulary (key, unit, bound) and the released review states are
 *  transcribed into `screens/workshop/inspection-points.ts`. This test imports
 *  the contract directly — tests may, `src/` may not — and asserts the copies
 *  agree, the same guard `page-size-parity.test.ts` puts on the page cap. A
 *  drifted bound would let the screen send a figure the server refuses, or
 *  hold back one it would accept; a drifted unit would label a reading wrongly.
 */
import { describe, expect, it } from 'vitest'
import {
  CUSTOMER_VISIBLE_REVIEW_STATUSES,
  INSPECTION_MEASUREMENTS,
  inspectionMeasurementKey,
} from '../../../packages/contract/src/entities/inspection'
import {
  INSPECTION_READINGS,
  READINGS_FOR_ITEM,
  RELEASED_REVIEW_STATUSES,
} from '@/screens/workshop/inspection-points'

describe('inspection readings parity', () => {
  it('offers exactly the contract’s reading keys, with the same unit and bound', () => {
    expect(Object.keys(INSPECTION_READINGS).sort()).toEqual([...inspectionMeasurementKey.options].sort())
    for (const [key, reading] of Object.entries(INSPECTION_READINGS)) {
      const contract = INSPECTION_MEASUREMENTS[key as keyof typeof INSPECTION_MEASUREMENTS]
      expect({ key, unit: reading.unit, max: reading.maxHundredths }).toEqual({
        key,
        unit: contract.unit,
        max: contract.maxHundredths,
      })
    }
  })

  it('maps every point only to keys the contract knows', () => {
    for (const keys of Object.values(READINGS_FOR_ITEM)) {
      for (const key of keys) expect(inspectionMeasurementKey.options).toContain(key)
    }
  })

  it('locks readings in exactly the states a customer can see', () => {
    expect([...RELEASED_REVIEW_STATUSES].sort()).toEqual([...CUSTOMER_VISIBLE_REVIEW_STATUSES].sort())
  })
})
