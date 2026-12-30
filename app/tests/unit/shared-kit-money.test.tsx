import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { MoneySummary, summariseHalalas } from '@/components/ui/MoneySummary'
import { LineDecisionTable, computeDecisionTotals, type DecisionLine } from '@/components/ui/LineDecisionTable'
import { renderWithProviders } from '../helpers/render'

const line = (over: Partial<DecisionLine>): DecisionLine => ({
  id: 'l1',
  type: 'part',
  description: 'Brake pads',
  qty: 1,
  unitHalalas: 10000,
  totalHalalas: 10000,
  decision: 'pending',
  approvedHalalas: null,
  reason: null,
  photoCount: 0,
  ...over,
})

describe('MoneySummary', () => {
  it('computes subtotal, 15% VAT and total from integer halalas', () => {
    expect(summariseHalalas([10000, 25050])).toMatchObject({
      subtotalHalalas: 35050,
      taxHalalas: 5258, // 5257.5 rounds half-up once, at the total
      totalHalalas: 40308,
    })
  })

  it('renders the three figures as LTR mono with two decimals', () => {
    renderWithProviders(<MoneySummary lines={[10000, 5000]} />)
    expect(screen.getByText('150.00 SAR')).toBeTruthy()
    expect(screen.getByText('22.50 SAR')).toBeTruthy()
    expect(screen.getByText('172.50 SAR')).toBeTruthy()
    expect(screen.getByText('172.50 SAR').getAttribute('dir')).toBe('ltr')
  })
})

describe('LineDecisionTable totals', () => {
  it('counts approved at the full amount, adjusted at its own, rejected and pending at nothing', () => {
    const totals = computeDecisionTotals([
      line({ id: 'a', totalHalalas: 10000, decision: 'approved' }),
      line({ id: 'b', totalHalalas: 20000, decision: 'adjusted', approvedHalalas: 15000, reason: 'Aftermarket price' }),
      line({ id: 'c', totalHalalas: 5000, decision: 'rejected', reason: 'Not covered' }),
      line({ id: 'd', totalHalalas: 7000, decision: 'pending' }),
    ])
    expect(totals).toEqual({ requestedHalalas: 42000, approvedHalalas: 25000, pendingCount: 1 })
  })

  it('flags an adjusted amount equal to or above the requested amount', () => {
    renderWithProviders(
      <LineDecisionTable
        lines={[line({ decision: 'adjusted', approvedHalalas: 10000, reason: 'x', descriptionAr: 'تيل فرامل' })]}
        onLineChange={() => {}}
      />
    )
    expect(screen.getByText('Must be lower than the requested amount')).toBeTruthy()
    expect(screen.getByText('تيل فرامل')).toBeTruthy()
    expect(screen.getByText('Brake pads')).toBeTruthy()
  })

  it('never approves more than was requested', () => {
    const totals = computeDecisionTotals([line({ totalHalalas: 10000, decision: 'adjusted', approvedHalalas: 99999 })])
    expect(totals.approvedHalalas).toBe(10000)
  })
})
