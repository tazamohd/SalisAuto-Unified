import { describe, expect, it } from 'vitest'
import { customerGatePassResponse } from '../src/entities/gatePass'
import { ORG_DECISIONS } from '../src/entities/org-decisions'
import { GATE_PASS_PAYMENT_DECISION, checkGatePassRelease } from '../src/rules/workshop'

/** Workshop flow phase 6: the gate pass waits for the money (D-221). */
describe('checkGatePassRelease', () => {
  it('refuses a pass while the card has no issued invoice', () => {
    const refused = checkGatePassRelease({ requiresPayment: true, issuedInvoices: 0, unpaidInvoices: 0 })
    expect(refused?.field).toBe('gatePassRequiresPayment')
    expect(refused?.message).toMatch(/Issue the invoice/)
    expect(refused?.messages.ar).toMatch(/تصريح الخروج/)
  })

  it('refuses a pass while an issued invoice is not paid in full, and names how many', () => {
    const refused = checkGatePassRelease({ requiresPayment: true, issuedInvoices: 2, unpaidInvoices: 1 })
    expect(refused?.message).toMatch(/^1 invoice\(s\)/)
    expect(refused?.messages.en).toBe(refused?.message)
  })

  it('allows the pass once every issued invoice is paid', () => {
    expect(checkGatePassRelease({ requiresPayment: true, issuedInvoices: 2, unpaidInvoices: 0 })).toBeNull()
  })

  it('never refuses when the garage releases on account', () => {
    expect(checkGatePassRelease({ requiresPayment: false, issuedInvoices: 0, unpaidInvoices: 0 })).toBeNull()
    expect(checkGatePassRelease({ requiresPayment: false, issuedInvoices: 1, unpaidInvoices: 1 })).toBeNull()
  })

  it('is a boolean decision in the catalog, recorded as D-221', () => {
    const def = ORG_DECISIONS[GATE_PASS_PAYMENT_DECISION]
    expect(def.decision).toBe('D-221')
    expect(def.schema.safeParse(false).success).toBe(true)
    expect(def.schema.safeParse('yes').success).toBe(false)
  })
})

describe('customerGatePassResponse', () => {
  it('accepts no pass yet, and a pass with its expiry flag', () => {
    expect(customerGatePassResponse.safeParse({ pass: null }).success).toBe(true)
    const pass = {
      id: '01JAAAAAAAAAAAAAAAAAAAAAAA',
      jobCardId: '01JBBBBBBBBBBBBBBBBBBBBBBB',
      jobCardCode: 'A3F8B2C1',
      vehicleLabel: 'Toyota Camry 2022',
      code: 'K7M2Q9X4TR',
      status: 'issued',
      expiresAt: '2026-10-31T10:00:00.000Z',
      expired: false,
      usedAt: null,
    }
    expect(customerGatePassResponse.safeParse({ pass }).success).toBe(true)
    expect(customerGatePassResponse.safeParse({ pass: { ...pass, status: 'void' } }).success).toBe(false)
  })
})
