import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { InvoiceRow } from '@/data/repository'
import { arabic, renderScreen, renderWithProviders } from './helpers/render'

/** Payments in Accounting (finance F1-07).
 *
 *  - the Payments screen offers Register payment to a role with
 *    `accounting:c` only, and lists the payments Accounting holds with their
 *    state in words (blue or orange, never colour alone);
 *  - the wizard offers only the chosen customer's open invoices, sends the
 *    body the server validates (`registerPaymentBody`), and a retry of the
 *    same attempt carries the same Idempotency-Key;
 *  - the confirmation shows the server's matched and on-account figures;
 *  - the delivery desk names the account an open invoice is on, and whose, in
 *    both languages.
 *
 *  The collections are substituted so the rows are the ones the server sends;
 *  the write is mocked at the finance API seam. */

const rows = vi.hoisted(() => ({
  invoices: [] as Record<string, unknown>[],
  partners: [] as Record<string, unknown>[],
  accountPayments: [] as Record<string, unknown>[],
}))
const { registerPayment } = vi.hoisted(() => ({ registerPayment: vi.fn() }))

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: (rows as Record<string, unknown[]>)[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})
vi.mock('@/screens/finance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/finance/api')>()
  return { ...actual, registerPayment }
})

const invoice = (over: Record<string, unknown>) => ({
  _id: 'I1',
  id: 'INV-2026-0901',
  cust: 'Fleet Co',
  customerId: 'C1',
  amount: 'SAR 115',
  due: '2026-12-31',
  status: 'unpaid',
  totalHalalas: 11_500,
  paidHalalas: 0,
  balanceHalalas: 11_500,
  paymentState: 'not_paid',
  ...over,
})

beforeEach(() => {
  rows.partners = [
    { _id: 'P1', kind: 'customer', name: 'Fleet Co', nameAr: 'شركة الأسطول', customerId: 'C1', active: true },
    { _id: 'P2', kind: 'customer', name: 'Other Co', nameAr: null, customerId: 'C2', active: true },
    { _id: 'P3', kind: 'vendor', name: 'Parts Supplier', nameAr: null, customerId: null, active: true },
  ]
  rows.invoices = [
    invoice({}),
    invoice({ _id: 'I2', id: 'INV-2026-0902', status: 'paid', balanceHalalas: 0, paymentState: 'paid' }),
    invoice({ _id: 'I3', id: 'INV-2026-0903', customerId: 'C2', cust: 'Other Co' }),
  ]
  rows.accountPayments = [
    {
      _id: 'AP1',
      paymentType: 'inbound',
      partnerName: 'Fleet Co',
      partnerNameAr: 'شركة الأسطول',
      journalCode: 'MADA',
      methodCode: 'Mada',
      amountHalalas: 20_000,
      matchedHalalas: 11_500,
      residualHalalas: -8_500,
      paymentDate: '2026-11-07',
      state: 'in_process',
    },
  ]
  registerPayment.mockResolvedValue({ state: 'paid', amountHalalas: 15_000, matchedHalalas: 11_500, residualHalalas: 3_500, journalCode: 'CSH1' })
})

afterEach(() => vi.clearAllMocks())

describe('the Payments screen', () => {
  it('lists the payments Accounting holds, with their state in words', async () => {
    const { Payments } = await import('@/screens/finance/Payments')
    renderScreen(Payments, { role: 'accountant' })
    const table = screen.getByRole('table', { name: 'Registered payments' })
    const row = within(table).getByRole('row', { name: /MADA/ })
    expect(within(row).getByText('Fleet Co')).toBeInTheDocument()
    expect(within(row).getByText('In process')).toBeInTheDocument()
  })

  it('offers Register payment to accounting:c only', async () => {
    const { Payments } = await import('@/screens/finance/Payments')
    const first = renderScreen(Payments, { role: 'accountant' })
    expect(screen.getByRole('button', { name: /Register payment/ })).toBeInTheDocument()
    first.unmount()
    renderScreen(Payments, { role: 'owner' })
    expect(screen.queryByRole('button', { name: /Register payment/ })).not.toBeInTheDocument()
  })

  it('shows the partner and the state in Arabic', async () => {
    const { Payments } = await import('@/screens/finance/Payments')
    renderScreen(Payments, { role: 'accountant', language: 'ar' })
    const table = screen.getByRole('table', { name: arabic('Registered payments') })
    expect(within(table).getByText('شركة الأسطول')).toBeInTheDocument()
    expect(within(table).getByText('قيد المعالجة')).toBeInTheDocument()
  })
})

describe('the Register Payment wizard', () => {
  it('offers the customer’s open invoices only, sends the wizard body and shows the server’s figures', async () => {
    const user = userEvent.setup()
    const { RegisterPaymentModal } = await import('@/screens/finance/RegisterPaymentModal')
    renderWithProviders(<RegisterPaymentModal open onClose={() => undefined} />, { role: 'accountant' })

    const dialog = await screen.findByRole('dialog')
    const customer = within(dialog).getByLabelText(/Customer/)
    expect(within(customer).queryByRole('option', { name: 'Parts Supplier' })).not.toBeInTheDocument()
    await user.selectOptions(customer, 'P1')

    const invoiceSelect = within(dialog).getByLabelText(/^Invoice/)
    const offered = within(invoiceSelect).getAllByRole('option').map((o) => o.getAttribute('value'))
    expect(offered).toEqual(['', 'I1'])
    await user.selectOptions(invoiceSelect, 'I1')
    await user.type(within(dialog).getByRole('textbox', { name: /Amount received/ }), '150')
    await user.click(within(dialog).getByRole('button', { name: /Register payment/ }))

    expect(registerPayment).toHaveBeenCalledTimes(1)
    const [body, key] = registerPayment.mock.calls[0]!
    expect(body).toEqual(
      expect.objectContaining({ paymentType: 'inbound', partnerId: 'P1', invoiceIds: ['I1'], method: 'Cash', amountHalalas: 15_000 }),
    )
    expect(key).toMatch(/^pay-/)

    expect(await within(dialog).findByText('Left on account')).toBeInTheDocument()
    expect(within(dialog).getByText('Paid')).toBeInTheDocument()
  })

  it('reuses the attempt’s key when the same payment is retried after a failure', async () => {
    const user = userEvent.setup()
    registerPayment.mockRejectedValueOnce(new Error('The server could not be reached. Nothing was saved.'))
    const { RegisterPaymentModal } = await import('@/screens/finance/RegisterPaymentModal')
    renderWithProviders(<RegisterPaymentModal open onClose={() => undefined} />, { role: 'accountant' })

    const dialog = await screen.findByRole('dialog')
    await user.selectOptions(within(dialog).getByLabelText(/Customer/), 'P2')
    await user.type(within(dialog).getByRole('textbox', { name: /Amount received/ }), '50')
    await user.click(within(dialog).getByRole('button', { name: /Register payment/ }))
    expect(await within(dialog).findAllByText(/could not be reached/)).not.toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: /Register payment/ }))

    expect(registerPayment).toHaveBeenCalledTimes(2)
    expect(registerPayment.mock.calls[0]![1]).toBe(registerPayment.mock.calls[1]![1])
    expect(registerPayment.mock.calls[0]![0]).toEqual(expect.objectContaining({ partnerId: 'P2', amountHalalas: 5_000 }))
    expect(registerPayment.mock.calls[0]![0]).not.toHaveProperty('invoiceIds')
  })

  it('refuses an on-account payment with no amount before it reaches the server', async () => {
    const user = userEvent.setup()
    const { RegisterPaymentModal } = await import('@/screens/finance/RegisterPaymentModal')
    renderWithProviders(<RegisterPaymentModal open onClose={() => undefined} />, { role: 'accountant' })
    const dialog = await screen.findByRole('dialog')
    await user.selectOptions(within(dialog).getByLabelText(/Customer/), 'P1')
    await user.click(within(dialog).getByRole('button', { name: /Register payment/ }))
    expect((await within(dialog).findAllByText('Enter the amount of an on-account payment.')).length).toBeGreaterThan(0)
    expect(registerPayment).not.toHaveBeenCalled()
  })
})

describe('the delivery desk', () => {
  const onAccount = invoice({
    onAccount: true,
    onAccountPartnerName: 'Fleet Co',
    onAccountPartnerNameAr: 'شركة الأسطول',
    jobCardId: 'J1',
  }) as unknown as InvoiceRow

  it('names the account the invoice is on, and whose', async () => {
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    renderWithProviders(<DeliveryBilling invoices={[onAccount]} estimates={[]} />, { role: 'owner' })
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('On account')
    expect(status).toHaveTextContent('Fleet Co')
  })

  it('says it in Arabic with the Arabic name', async () => {
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    renderWithProviders(<DeliveryBilling invoices={[onAccount]} estimates={[]} />, { role: 'owner', language: 'ar' })
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent(arabic('On account'))
    expect(status).toHaveTextContent('شركة الأسطول')
  })

  it('says nothing of an account for an invoice that is not on one', async () => {
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    renderWithProviders(<DeliveryBilling invoices={[invoice({}) as unknown as InvoiceRow]} estimates={[]} />, { role: 'owner' })
    expect(screen.queryByText(/On account/)).not.toBeInTheDocument()
  })
})
