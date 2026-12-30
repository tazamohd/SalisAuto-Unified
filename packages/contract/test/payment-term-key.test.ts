import { describe, expect, it } from 'vitest'
import { describeOrgDecisionInput } from '../src/entities/admin-platform'
import { ORG_DECISIONS, isOrgDecisionKey } from '../src/entities/org-decisions'

/** D-002's key names what it holds: the id of a payment term, not a number of
 *  days. The old name read like an integer day count beside the term id it
 *  actually stored. */
describe('the default payment-term setting key (D-002)', () => {
  it('exists under the name that says it holds a payment-term id', () => {
    expect(isOrgDecisionKey('finance.defaultPaymentTermId')).toBe(true)
    expect(ORG_DECISIONS['finance.defaultPaymentTermId'].decision).toBe('D-002')
    expect(
      describeOrgDecisionInput('finance.defaultPaymentTermId', ORG_DECISIONS['finance.defaultPaymentTermId'].schema),
    ).toEqual({ kind: 'paymentTerm' })
  })

  it('no longer answers to the old name that read like a number of days', () => {
    expect(isOrgDecisionKey('finance.defaultPaymentTermsDays')).toBe(false)
    expect('finance.defaultPaymentTermsDays' in ORG_DECISIONS).toBe(false)
  })
})
