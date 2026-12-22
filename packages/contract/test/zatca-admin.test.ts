import { describe, expect, it } from 'vitest'
import { zatcaStatusView, zatcaStepDone, zatcaSubmissionsView } from '../src/entities'

describe('zatcaStepDone', () => {
  it('follows the order the server enforces', () => {
    expect(zatcaStepDone('compliance_issued', 'csr')).toBe(true)
    expect(zatcaStepDone('compliance_issued', 'compliance_csid')).toBe(true)
    expect(zatcaStepDone('compliance_issued', 'compliance_checks')).toBe(false)
    expect(zatcaStepDone('active', 'production_csid')).toBe(true)
  })

  it('completes nothing without a unit, or for a revoked one', () => {
    expect(zatcaStepDone(null, 'csr')).toBe(false)
    expect(zatcaStepDone('revoked', 'csr')).toBe(false)
  })
})

describe('zatcaStatusView', () => {
  it('reads an unconfigured deployment with no unit', () => {
    const parsed = zatcaStatusView.parse({ mode: 'off', configured: false, missing: [], unit: null, seller: { name: 'Garage', vatNumber: null, crNumber: null, problems: ['vat_missing', 'cr_missing'] }, queue: {} })
    expect(parsed.unit).toBeNull()
  })

  it('refuses a mode the server cannot send', () => {
    expect(zatcaStatusView.safeParse({ mode: 'live', configured: true, missing: [], unit: null, queue: {} }).success).toBe(false)
  })
})

describe('zatcaSubmissionsView', () => {
  it('refuses a status outside the table constraint', () => {
    const row = {
      id: 'a',
      documentType: 'invoice',
      documentId: 'b',
      mode: 'reporting',
      status: 'cleared',
      attempts: 0,
      nextAttemptAt: '2026-11-03T00:00:00.000Z',
      deadlineAt: '2026-11-04T00:00:00.000Z',
      lastHttpStatus: null,
      lastError: null,
      response: null,
    }
    expect(zatcaSubmissionsView.safeParse({ rows: [row] }).success).toBe(false)
    expect(zatcaSubmissionsView.safeParse({ rows: [{ ...row, status: 'done' }] }).success).toBe(true)
  })
})
