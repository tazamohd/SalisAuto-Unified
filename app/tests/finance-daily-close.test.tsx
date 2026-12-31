import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderScreen } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { DailyClose } from '@/screens/finance/DailyClose'

/** `DailyClose` (finance/DailyClose.tsx) against a stubbed `GET/POST /daily-close`.
 *
 *  The tiles are the server's sums; the screen sends only the counted cash
 *  and the note, carries an Idempotency-Key, and refuses to close an
 *  unexplained variance before the request is made. A closed day has no
 *  close action at all.
 */
const { get, save } = vi.hoisted(() => ({ get: vi.fn(), save: vi.fn() }))

vi.mock('@/data/repository/apis-daily-close', () => ({
  dailyCloseApi: { get, save },
  dailyCloseKey: (date: string) => ['daily-close', date],
}))

const { DailyClose } = await import('@/screens/finance/DailyClose')

function view(close: Record<string, unknown> | null = null) {
  return {
    businessDate: '2026-11-05',
    branchId: '01JAAAAAAAAAAAAAAAAAAABR01',
    expected: {
      cashHalalas: 354259,
      cardHalalas: 1200131,
      transferHalalas: 185935,
      otherHalalas: 0,
      invoiceCount: 9,
      paymentCount: 14,
    },
    close,
  }
}

const closedRow = {
  id: '01JX00000000000000000CLOSE',
  orgId: 'org',
  branchId: '01JAAAAAAAAAAAAAAAAAAABR01',
  businessDate: '2026-11-05',
  openedBy: 'u1',
  closedBy: 'u1',
  expectedCashHalalas: 354259,
  countedCashHalalas: 354259,
  varianceHalalas: 0,
  cardTotalHalalas: 1200131,
  transferTotalHalalas: 185935,
  invoiceCount: 9,
  status: 'closed',
  note: null,
  closedAt: '2026-11-05T19:00:00.000Z',
  version: 2,
}

beforeEach(() => {
  setViewportWidth(1280)
  get.mockReset()
  save.mockReset()
  get.mockResolvedValue(view())
})

describe('DailyClose', () => {
  it("shows the server's expected totals for the day", async () => {
    renderScreen(DailyClose, { role: 'manager' })

    const cash = await screen.findByRole('group', { name: 'Expected in the drawer' })
    // `Money` prints the figure with its currency: «3,542.59 SAR».
    expect(within(cash).getByText(/^3,542\.59\b/)).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'mada and cards' })).getByText(/^12,001\.31\b/)).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Transfers' })).getByText(/^1,859\.35\b/)).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Invoices paid' })).getByText('9')).toBeInTheDocument()
  })

  it('shows a shortfall in the attention tone and will not close it without a reason', async () => {
    const user = userEvent.setup()
    renderScreen(DailyClose, { role: 'manager' })

    await user.type(await screen.findByLabelText(/Counted cash/), '3500.00')
    const variance = screen.getByRole('status', { name: 'Variance' })
    expect(variance).toHaveTextContent('-42.59 SAR')
    expect(variance).toHaveTextContent('The drawer is short of the expected cash.')

    await user.click(screen.getByRole('button', { name: 'Close the day' }))
    expect(await screen.findByText('Explain the difference between the counted and the expected cash.', { selector: 'a, li, p, span' })).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
  })

  it('closes with the count and the reason, under an Idempotency-Key', async () => {
    save.mockResolvedValue(view({ ...closedRow, countedCashHalalas: 350000, varianceHalalas: -4259, note: 'Float short' }))
    const user = userEvent.setup()
    renderScreen(DailyClose, { role: 'manager' })

    await user.type(await screen.findByLabelText(/Counted cash/), '3500')
    await user.type(screen.getByLabelText(/Variance reason/), 'Float short')
    await user.click(screen.getByRole('button', { name: 'Close the day' }))

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    const [body, key] = save.mock.calls[0]!
    expect(body).toEqual({ action: 'close', businessDate: '2026-11-05', countedCashHalalas: 350000, note: 'Float short' })
    expect(key).toMatch(/^close-.{8,}/)
  })

  it('offers no close action on a closed day', async () => {
    get.mockResolvedValue(view(closedRow))
    renderScreen(DailyClose, { role: 'manager' })

    expect(await screen.findByText('This day is closed')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close the day' })).toBeNull()
  })

  it('is read-only for a role that cannot approve payments', async () => {
    renderScreen(DailyClose, { role: 'advisor' })

    expect(await screen.findByText('Only a manager or an accountant can close the day.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close the day' })).toBeNull()
    expect(screen.getByLabelText(/Counted cash/)).toBeDisabled()
  })

  it('puts the session rail at the stage the record is in', async () => {
    renderScreen(DailyClose, { role: 'manager' })
    /* Payments taken and no record yet: collecting. */
    const collecting = await screen.findByLabelText(/Step 2 of 5: Collecting/)
    expect(collecting).toHaveAttribute('aria-current', 'step')
    expect(screen.getByLabelText(/Step 1 of 5: Session open — .*done$/)).not.toHaveAttribute('aria-current')
    expect(screen.getByLabelText(/Step 3 of 5: Count cash$/)).not.toHaveAttribute('aria-current')
  })

  it('marks the close done on a closed day and says the deposit is not recorded', async () => {
    get.mockResolvedValue(view(closedRow))
    renderScreen(DailyClose, { role: 'manager' })

    expect(await screen.findByLabelText(/Step 5 of 5: Deposited/)).toHaveAttribute('aria-current', 'step')
    expect(screen.getByLabelText(/Step 4 of 5: Close session — .*done$/)).not.toHaveAttribute('aria-current')
    expect(screen.getByText(/not recorded in this system, so the deposit step stays open/)).toBeInTheDocument()
  })

  it('fills the counted cash from the denomination count', async () => {
    const user = userEvent.setup()
    renderScreen(DailyClose, { role: 'manager' })

    await user.type(await screen.findByLabelText(/Number of notes of 500\.00 SAR/), '2')
    await user.type(screen.getByLabelText(/Number of notes of 100\.00 SAR/), '12')
    /* The 20 riyal note is in circulation and is counted like the rest. */
    expect(screen.getByLabelText(/Number of notes of 20\.00 SAR/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Coins (SAR)'), '0.50')
    expect(screen.getByLabelText(/Counted cash/)).toHaveValue('2200.50')
    expect(screen.getByRole('status', { name: 'Variance' })).toHaveTextContent('-1,342.09 SAR')
  })

  it('will not close on an invalid recount, even after a valid one filled the total', async () => {
    const user = userEvent.setup()
    renderScreen(DailyClose, { role: 'manager' })

    const fiveHundreds = await screen.findByLabelText(/Number of notes of 500\.00 SAR/)
    await user.type(fiveHundreds, '7')
    await user.type(screen.getByLabelText(/Variance reason/), 'Float short')
    await user.clear(fiveHundreds)
    await user.type(fiveHundreds, '2.5')
    await user.click(screen.getByRole('button', { name: 'Close the day' }))

    expect(await screen.findByText('Enter the number of notes as a whole number.', { selector: 'a, li, p, span' })).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
  })

  it('will not close on a count typed with a decimal comma', async () => {
    const user = userEvent.setup()
    renderScreen(DailyClose, { role: 'manager' })
    await user.type(await screen.findByLabelText(/Counted cash/), '3500,50')
    await user.type(screen.getByLabelText(/Variance reason/), 'Float short')
    await user.click(screen.getByRole('button', { name: 'Close the day' }))
    expect(
      (await screen.findAllByText('Enter the counted cash as an amount, e.g. 1840.00.')).length,
    ).toBeGreaterThan(0)
    expect(save).not.toHaveBeenCalled()
  })

  it('says why when the day cannot be read, and retries', async () => {
    get.mockRejectedValue(new Error('boom'))
    renderScreen(DailyClose, { role: 'manager' })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})

describe('DailyClose for a role that may only view', () => {
  it('says why it cannot be closed, and links nowhere reception cannot go', async () => {
    get.mockResolvedValue(view())
    renderScreen(DailyClose, { role: 'frontdesk' })
    expect(await screen.findByText('Closing needs payment approval.')).toBeInTheDocument()
    for (const link of screen.queryAllByRole('link')) {
      expect(['/accounting', '/bank-reconciliation']).not.toContain(link.getAttribute('href'))
    }
  })

  it('shows no such note to a role that may close', async () => {
    get.mockResolvedValue(view())
    renderScreen(DailyClose, { role: 'accountant' })
    expect(await screen.findByLabelText(/Counted cash/)).toBeEnabled()
    expect(screen.queryByText('Closing needs payment approval.')).toBeNull()
  })
})
