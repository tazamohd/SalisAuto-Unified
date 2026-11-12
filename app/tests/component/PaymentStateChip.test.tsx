import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { PAYMENT_STATES } from '@contract'
import { PaymentStateChip } from '@/components/ui/PaymentStateChip'
import { renderWithProviders } from '../helpers/render'

/** The payment state of an invoice or credit note's move (finance F1-06). Blue
 *  is settled or settling, orange is money still owed, neutral is reversed —
 *  never green or red — and every state says its name beside its icon. */
describe('PaymentStateChip', () => {
  it.each(PAYMENT_STATES.map((item) => [item.value, item.en] as const))('names the %s state in words', (state, en) => {
    renderWithProviders(<PaymentStateChip state={state} />)
    expect(screen.getByText(en)).toBeInTheDocument()
  })

  it('says the contract’s Arabic in Arabic mode', () => {
    const partial = PAYMENT_STATES.find((item) => item.value === 'partial')
    renderWithProviders(<PaymentStateChip state="partial" />, { language: 'ar' })
    expect(screen.getByText(partial?.ar ?? '')).toBeInTheDocument()
    expect(screen.queryByText('Partially paid')).not.toBeInTheDocument()
  })

  it('draws owed money in orange and settled money in blue', () => {
    const { unmount } = renderWithProviders(<PaymentStateChip state="not_paid" />)
    expect(screen.getByText('Not paid').closest('span.rounded-full')?.className).toContain('orange')
    unmount()
    renderWithProviders(<PaymentStateChip state="paid" />)
    expect(screen.getByText('Paid').closest('span.rounded-full')?.className).toContain('blue')
  })

  it('renders nothing for a draft with no move or an unknown state', () => {
    const { container, unmount } = renderWithProviders(<PaymentStateChip state={null} />)
    expect(container.querySelector('span.rounded-full')).toBeNull()
    unmount()
    const again = renderWithProviders(<PaymentStateChip state="mystery" />)
    expect(again.container.querySelector('span.rounded-full')).toBeNull()
  })
})
