import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { StoreCreditCard } from '@/screens/registry/StoreCreditCard'
import { paymentMethodOptions } from '@/screens/finance/RecordPaymentModal'
import { spendableCredit } from '@/data/useCustomerCredit'
import { renderWithProviders } from '../helpers/render'

/** Store credit on the customer profile. The cases that matter: the server's
 *  balance is shown and never computed, a role without the permission gets no
 *  control, and a refused pay-out says so and keeps the dialog open. */

const api = vi.hoisted(() => ({ get: vi.fn(), cashOut: vi.fn(), reverse: vi.fn(), setFrozen: vi.fn() }))
vi.mock('@/data/repository/apis-customer-wallet', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository/apis-customer-wallet')>()),
  customerCreditApi: api,
}))

const CUSTOMER = '01JX0000000000000000000009'
const paidOut = {
  id: '01JX0000000000000000000011',
  kind: 'cash_out',
  amountHalalas: -20_000,
  balanceAfterHalalas: 30_000,
  method: 'Cash',
  documentCode: 'PAY-0007',
  note: null,
  reversed: false,
  createdAt: '2026-12-20T09:00:00.000Z',
}
const view = {
  customerId: CUSTOMER,
  enabled: true,
  status: 'active',
  balanceHalalas: 30_000,
  movements: [paidOut],
}

beforeEach(() => {
  api.get.mockResolvedValue(view)
})
afterEach(() => vi.resetAllMocks())

const mount = (role: 'owner' | 'cashier' | 'technician' = 'owner') =>
  renderWithProviders(<StoreCreditCard customerId={CUSTOMER} />, { role })

describe('StoreCreditCard', () => {
  it('shows the balance and history the server returned', async () => {
    await mount()
    expect(await screen.findByText('Paid out')).toBeInTheDocument()
    expect(screen.getAllByText(/300\.00/).length).toBeGreaterThan(0)
    expect(screen.getByText('PAY-0007')).toBeInTheDocument()
  })

  it('offers no control to a role that may only look', async () => {
    await mount('technician')
    await screen.findByText('Paid out')
    for (const name of ['Pay out', 'Freeze', 'Reverse pay-out']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })

  it('pays out in halalas under one idempotency key, however often it is retried', async () => {
    const user = userEvent.setup()
    api.cashOut.mockRejectedValueOnce(new RepositoryError('network', 'offline'))
    api.cashOut.mockResolvedValueOnce({ ...view, balanceHalalas: 0 })
    await mount()
    await user.click(await screen.findByRole('button', { name: 'Pay out' }))
    const confirm = () => screen.getAllByRole('button', { name: 'Pay out' }).at(-1)!
    await user.click(confirm())
    expect(await screen.findByText('The result is not known')).toBeInTheDocument()
    expect(screen.queryByText('The server refused this action')).not.toBeInTheDocument()
    expect(api.get.mock.calls.length).toBeGreaterThan(1)
    /* Closed and opened again: still the same attempt. */
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: 'Pay out' }))
    await user.click(confirm())
    await waitFor(() => expect(api.cashOut).toHaveBeenCalledTimes(2))
    const [first, second] = api.cashOut.mock.calls
    expect(first.slice(0, 2)).toEqual([CUSTOMER, { amountHalalas: 30_000, method: 'Cash' }])
    expect(second[2]).toBe(first[2])
  })

  it('starts a new attempt after a refusal, and says it was refused', async () => {
    const user = userEvent.setup()
    api.cashOut.mockRejectedValue(new RepositoryError('rule_violated', 'no', { status: 422 }))
    await mount()
    await user.click(await screen.findByRole('button', { name: 'Pay out' }))
    const confirm = () => screen.getAllByRole('button', { name: 'Pay out' }).at(-1)!
    await user.click(confirm())
    expect(await screen.findByText('The server refused this action')).toBeInTheDocument()
    await user.click(confirm())
    await waitFor(() => expect(api.cashOut).toHaveBeenCalledTimes(2))
    expect(api.cashOut.mock.calls[1]![2]).not.toBe(api.cashOut.mock.calls[0]![2])
  })

  it('will not send more than the balance', async () => {
    const user = userEvent.setup()
    await mount()
    await user.click(await screen.findByRole('button', { name: 'Pay out' }))
    const amount = screen.getByLabelText('Amount (SAR)')
    await user.clear(amount)
    await user.type(amount, '300.01')
    expect(screen.getAllByRole('button', { name: 'Pay out' }).at(-1)).toBeDisabled()
    expect(screen.getByText('Enter an amount above zero, up to the store credit balance.')).toBeInTheDocument()
  })

  it('needs a reason to reverse a pay-out', async () => {
    const user = userEvent.setup()
    api.reverse.mockResolvedValue({ ...view, balanceHalalas: 50_000 })
    await mount()
    await user.click(await screen.findByRole('button', { name: 'Reverse pay-out' }))
    const confirm = screen.getAllByRole('button', { name: 'Reverse pay-out' }).at(-1)!
    expect(confirm).toBeDisabled()
    await user.type(screen.getByLabelText('Reason'), 'Paid twice')
    await user.click(confirm)
    await waitFor(() =>
      expect(api.reverse).toHaveBeenCalledWith(CUSTOMER, paidOut.id, 'Paid twice', expect.any(String)),
    )
  })

  it('names frozen credit and offers no pay-out for it', async () => {
    api.get.mockResolvedValue({ ...view, status: 'frozen' })
    await mount()
    expect(await screen.findByRole('button', { name: 'Unfreeze' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pay out' })).not.toBeInTheDocument()
  })
})

describe('paying an invoice with store credit', () => {
  it('is offered only when there is credit to spend, with the amount left', () => {
    expect(paymentMethodOptions(false).map((o) => o.value)).not.toContain('Store credit')
    const offered = paymentMethodOptions(false, 30_000).at(-1)!
    expect(offered.value).toBe('Store credit')
    expect(offered.label).toContain('300.00')
  })

  it('counts nothing as spendable while frozen, switched off or unread', () => {
    expect(spendableCredit(undefined)).toBe(0)
    expect(spendableCredit({ ...view, status: 'frozen' } as never)).toBe(0)
    expect(spendableCredit({ ...view, enabled: false } as never)).toBe(0)
    expect(spendableCredit(view as never)).toBe(30_000)
  })
})
