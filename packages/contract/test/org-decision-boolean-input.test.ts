import { describe, expect, it } from 'vitest'
import { describeOrgDecisionInput } from '../src/entities/admin-platform'
import { ORG_DECISIONS } from '../src/entities/org-decisions'

/** An on/off setting is edited as a choice, never as JSON typed by hand. */
describe('describeOrgDecisionInput for an on/off setting', () => {
  it.each(['workshop.gateCustomerApproval', 'workshop.gatePassRequiresPayment'] as const)('describes %s as a boolean', (key) => {
    expect(describeOrgDecisionInput(key, ORG_DECISIONS[key].schema)).toEqual({ kind: 'boolean' })
  })
})
