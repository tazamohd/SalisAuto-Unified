import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EstimateRow, InvoiceRow } from '@/data/repository'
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
const { registerPayment, invoiceFromEstimate, issueInvoice } = vi.hoisted(() => ({
  registerPayment: vi.fn(),
  invoiceFromEstimate: vi.fn(),
  issueInvoice: vi.fn(),
}))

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
  return { ...actual, registerPayment, invoiceFromEstimate, issueInvoice }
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

  /* The due date the desk names is the organization's payment term, or the
   * desk's own commercial decision — never a date the screen made up. */
  it('raises the invoice without a due date, so the payment term dates it', async () => {
    invoiceFromEstimate.mockResolvedValue({ _id: 'I9', id: 'INV-2026-0909' })
    issueInvoice.mockResolvedValue(undefined)
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    const estimate = { _id: 'E1', id: 'EST-0230', status: 'approved' } as unknown as EstimateRow
    renderWithProviders(<DeliveryBilling invoices={[]} estimates={[estimate]} />, { role: 'owner' })

    // The field starts empty, and says what an empty field means.
    const due = screen.getByLabelText('Due date') as HTMLInputElement
    expect(due.value).toBe('')
    expect(screen.getByText("Leave empty to use the organization's payment term.")).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Raise invoice/ }))
    await waitFor(() => expect(invoiceFromEstimate).toHaveBeenCalled())
    expect(invoiceFromEstimate.mock.calls[0][1]).toEqual({})
  })

  it('sends the due date the desk typed, when it types one', async () => {
    invoiceFromEstimate.mockResolvedValue({ _id: 'I9', id: 'INV-2026-0909' })
    issueInvoice.mockResolvedValue(undefined)
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    const estimate = { _id: 'E1', id: 'EST-0230', status: 'approved' } as unknown as EstimateRow
    renderWithProviders(<DeliveryBilling invoices={[]} estimates={[estimate]} />, { role: 'owner' })

    await userEvent.type(screen.getByLabelText('Due date'), '2026-12-31')
    await userEvent.click(screen.getByRole('button', { name: /Raise invoice/ }))
    await waitFor(() => expect(invoiceFromEstimate).toHaveBeenCalled())
    expect(invoiceFromEstimate.mock.calls[0][1]).toEqual({ dueDate: '2026-12-31' })
  })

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

/* Finance F1-09 (H3): the desk's settle choice — pay now, partial pay, on
 * account — over the F1-07 Register Payment route for a role with
 * `accounting:c`. */
describe('the delivery desk settles through Register Payment', () => {
  it('pays the whole balance now, against the invoice', async () => {
    registerPayment.mockResolvedValue({})
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    renderWithProviders(<DeliveryBilling invoices={[invoice({}) as unknown as InvoiceRow]} estimates={[]} />, { role: 'accountant' })
    expect(screen.queryByRole('radio', { name: 'On account' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Pay now/ }))
    expect(registerPayment).toHaveBeenCalledTimes(1)
    const [body, key] = registerPayment.mock.calls[0]!
    expect(body).toEqual({ paymentType: 'inbound', invoiceIds: ['I1'], method: 'Mada', amountHalalas: 11_500 })
    expect(typeof key).toBe('string')
  })

  it('pays part of the balance, and refuses a part that is the whole', async () => {
    registerPayment.mockResolvedValue({})
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    renderWithProviders(<DeliveryBilling invoices={[invoice({}) as unknown as InvoiceRow]} estimates={[]} />, { role: 'accountant' })
    await userEvent.click(screen.getByRole('radio', { name: 'Partial payment' }))
    const amount = screen.getByLabelText('Partial payment')
    await userEvent.type(amount, '115')
    await userEvent.click(screen.getByRole('button', { name: /Partial payment/ }))
    expect(registerPayment).not.toHaveBeenCalled()
    await userEvent.clear(amount)
    await userEvent.type(amount, '40')
    await userEvent.click(screen.getByRole('button', { name: /Partial payment/ }))
    expect(registerPayment).toHaveBeenCalledTimes(1)
    expect(registerPayment.mock.calls[0]![0]).toMatchObject({ invoiceIds: ['I1'], amountHalalas: 4_000 })
  })

  it('takes no money on account: the invoice stays open on the customer', async () => {
    const onAccount = invoice({ onAccount: true, onAccountPartnerName: 'Fleet Co', onAccountPartnerNameAr: 'شركة الأسطول' })
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    renderWithProviders(<DeliveryBilling invoices={[onAccount as unknown as InvoiceRow]} estimates={[]} />, { role: 'accountant' })
    await userEvent.click(screen.getByRole('radio', { name: 'On account' }))
    expect(screen.queryByRole('button', { name: /Pay now|Partial payment|Record payment/ })).not.toBeInTheDocument()
    expect(registerPayment).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Fleet Co')
  })

  it('registers a second identical partial payment as a new payment, with its own key', async () => {
    registerPayment.mockResolvedValue({})
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    renderWithProviders(<DeliveryBilling invoices={[invoice({}) as unknown as InvoiceRow]} estimates={[]} />, { role: 'accountant' })
    await userEvent.click(screen.getByRole('radio', { name: 'Partial payment' }))
    for (let i = 0; i < 2; i += 1) {
      await userEvent.type(screen.getByLabelText('Partial payment'), '40')
      await userEvent.click(screen.getByRole('button', { name: /Partial payment/ }))
    }
    expect(registerPayment).toHaveBeenCalledTimes(2)
    expect(registerPayment.mock.calls[0]![0]).toEqual(registerPayment.mock.calls[1]![0])
    expect(registerPayment.mock.calls[0]![1]).not.toBe(registerPayment.mock.calls[1]![1])
  })

  it('retries a failed payment under the same key', async () => {
    registerPayment.mockRejectedValueOnce(new Error('The server could not be reached. Nothing was saved.')).mockResolvedValue({})
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    renderWithProviders(<DeliveryBilling invoices={[invoice({}) as unknown as InvoiceRow]} estimates={[]} />, { role: 'accountant' })
    await userEvent.click(screen.getByRole('button', { name: /Pay now/ }))
    await userEvent.click(screen.getByRole('button', { name: /Pay now/ }))
    expect(registerPayment).toHaveBeenCalledTimes(2)
    expect(registerPayment.mock.calls[0]![1]).toBe(registerPayment.mock.calls[1]![1])
  })

  it('keeps each invoice’s choice to itself', async () => {
    const second = invoice({ _id: 'I4', id: 'INV-2026-0904' })
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    renderWithProviders(
      <DeliveryBilling invoices={[invoice({}), second] as unknown as InvoiceRow[]} estimates={[]} />,
      { role: 'accountant' },
    )
    const first = screen.getByRole('radiogroup', { name: 'Payment · INV-2026-0901' })
    await userEvent.click(within(first).getByRole('radio', { name: 'Partial payment' }))
    expect(screen.getAllByRole('button', { name: /Pay now/ })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: /Partial payment/ })).toHaveLength(1)
  })

  it('offers no partial payment to a role without accounting:c', async () => {
    const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
    renderWithProviders(<DeliveryBilling invoices={[invoice({}) as unknown as InvoiceRow]} estimates={[]} />, { role: 'frontdesk' })
    expect(screen.queryByRole('radio', { name: 'Partial payment' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Record payment/ })).toBeInTheDocument()
  })
})
