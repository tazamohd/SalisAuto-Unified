import { describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SuccessState } from '@/components/ui/States'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { MobileCard } from '@/components/shell/MobileShell'
import { useToast } from '@/components/ui/Toast'
import { renderWithProviders } from '../helpers/render'

/** The accessibility pieces batch 9 added, each pinned for the property that
 *  makes it more than markup: a confirmation that is announced, a scroller the
 *  keyboard can reach only when it has to, a tappable card that never nests
 *  one control inside another, and a toast whose region exists before the
 *  message does. */

describe('SuccessState', () => {
  it('is a polite live region holding the confirmation', () => {
    renderWithProviders(
      <SuccessState>
        <p>Booking confirmed</p>
      </SuccessState>,
    )
    const region = screen.getByRole('status')
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toHaveTextContent('Booking confirmed')
  })
})

describe('ScrollRegion', () => {
  it('is a labelled region, translated', () => {
    renderWithProviders(<ScrollRegion label="Calendar">x</ScrollRegion>, { language: 'ar' })
    expect(screen.getByRole('region', { name: 'التقويم' })).toBeInTheDocument()
  })

  it('takes no tab stop when nothing overflows', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ScrollRegion label="Calendar">content</ScrollRegion>)
    await user.tab()
    expect(document.body).toHaveFocus()
  })
})

describe('MobileCard', () => {
  it('is a button when it holds nothing interactive', () => {
    renderWithProviders(<MobileCard onClick={() => {}}>INV-1</MobileCard>)
    expect(screen.getByRole('button', { name: 'INV-1' })).toHaveAttribute('tabindex', '0')
  })

  it('drops the button role when it holds a control, so the two never nest', () => {
    const open = vi.fn()
    renderWithProviders(
      <MobileCard onClick={open}>
        INV-2 <button type="button">Pay</button>
      </MobileCard>,
    )
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(1)
    expect(buttons[0]).toHaveTextContent('Pay')
    expect(buttons[0].closest('[role="button"]')).toBeNull()
  })
})

describe('Toast', () => {
  function Trigger({ error }: { error?: boolean }) {
    const toast = useToast()
    return (
      <button type="button" onClick={() => toast.show({ title: 'Saved', error })}>
        go
      </button>
    )
  }

  it('shows a success in the polite region that was mounted before it', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Trigger />)
    const polite = document.querySelector('[aria-live="polite"][aria-atomic="true"]')
    expect(polite).not.toBeNull()
    expect(polite).toBeEmptyDOMElement()
    await user.click(screen.getByRole('button', { name: 'go' }))
    expect(polite).toHaveTextContent('Saved')
  })

  it('sends a failure to the assertive region instead', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Trigger error />)
    await user.click(screen.getByRole('button', { name: 'go' }))
    const assertive = document.querySelector('[aria-live="assertive"]')
    expect(assertive).toHaveTextContent('Saved')
    await act(async () => {})
    expect(document.querySelector('[aria-live="polite"][aria-atomic="true"]')).toBeEmptyDOMElement()
  })
})
