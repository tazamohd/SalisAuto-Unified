import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Donut, formatCount } from './Charts'
import { renderWithProviders } from '../../../tests/helpers/render'

/** The donut's value kind (SAL-09).
 *
 *  A donut renders one shape for two kinds of number: an amount of money and a
 *  count of records. Rendering every segment through `Money` put "SAR 1.00"
 *  beside every service on the BI dashboard — a count is not money, and a
 *  financial chart that loses its currency is just as wrong in the other
 *  direction. These are the two halves of that. */

describe('formatCount', () => {
  it('writes a count as a whole number, with no currency and no decimals', () => {
    expect(formatCount(1)).toBe('1')
    expect(formatCount(0)).toBe('0')
    expect(formatCount(12)).toBe('12')
    expect(formatCount(2.7)).toBe('2')
  })

  it('groups thousands the way the rest of the app groups them', () => {
    expect(formatCount(1_250)).toBe('1,250')
    expect(formatCount(1_234_567)).toBe('1,234,567')
  })

  it('says "—" for a figure that is not a number', () => {
    expect(formatCount(Number.NaN)).toBe('—')
    expect(formatCount(Number.POSITIVE_INFINITY)).toBe('—')
  })
})

describe('Donut', () => {
  it('renders a count donut as plain integers, with no SAR and no decimals', () => {
    renderWithProviders(
      <Donut
        segments={[
          { label: 'Maintenance', value: 3 },
          { label: 'Repair', value: 12 },
        ]}
        centerValue="15"
        centerLabel="jobs"
        valueKind="count"
      />
    )
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.queryByText(/SAR/)).toBeNull()
  })

  it('keeps the currency on a money donut', () => {
    renderWithProviders(
      <Donut
        segments={[
          { label: 'Assets', value: 1_840 },
          { label: 'Liabilities', value: 276 },
        ]}
        centerValue="2,116"
        centerLabel="Assets"
      />
    )
    expect(screen.getByText('SAR 1,840.00')).toBeInTheDocument()
    expect(screen.getByText('SAR 276.00')).toBeInTheDocument()
  })

  it('defaults to money, so a donut that says nothing about its values is a financial one', () => {
    renderWithProviders(
      <Donut segments={[{ label: 'Equity', value: 500 }]} centerValue="500" centerLabel="Equity" />
    )
    expect(screen.getByText('SAR 500.00')).toBeInTheDocument()
  })
})
