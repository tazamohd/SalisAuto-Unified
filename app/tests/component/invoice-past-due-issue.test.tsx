import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { InvoiceCreate } from '@/screens/finance/InvoiceCreate'
import { InvoiceDetail } from '@/screens/finance/InvoiceDetail'
import { Invoices } from '@/screens/finance/Invoices'
import { Payments } from '@/screens/finance/Payments'
import { DeliveryBilling } from '@/screens/workshop/DeliveryBilling'
import { RepositoryError, type EstimateRow, type InvoiceRow } from '@/data/repository'
import { workshopToday } from '@/lib/workshopTimeZone'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** FI14: a due date that has passed is noticed before an invoice is issued.
 *
 *  A date somebody typed is the one the books use, so it is neither refused nor
 *  changed silently: the reader chooses a new date, the old one, or to go back.
 *  The same dialog stands before every place that issues — the register, the
 *  invoice page and the payments page, the new-invoice form, and the delivery
 *  desk. Dates are counted from the workshop's today. */

const h = vi.hoisted(() => ({
  invoices: [] as Record<string, unknown>[],
  read: vi.fn(),
  update: vi.fn(),
  issue: vi.fn(),
  fromEstimate: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => {
    const rows = () => (key === 'invoices' ? h.invoices : [])
    return {
      async list() {
        return { rows: rows(), page: { page: 1, pageSize: 25, total: rows().length, totalPages: 1 } }
      },
      async get(id: string) {
        const row = rows().find((r) => r._id === id || r.id === id)
        if (!row) throw new actual.RepositoryError('not_found', 'No record.')
        return row
      },
      async create(input: Record<string, unknown>) {
        return { ...input, _id: 'NEW-1', id: 'INV-NEW', status: 'draft' }
      },
    }
  }
  return {
    ...actual,
    isLive: true,
    orgSettingsApi: { effective: async () => ({ settings: { timezone: null } }) },
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
    invoiceDueDefaultApi: { read: h.read },
  } as unknown as typeof import('@/data/repository')
})

vi.mock('@/screens/finance/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/finance/api')>()),
  updateInvoice: h.update,
  issueInvoice: h.issue,
  invoiceFromEstimate: h.fromEstimate,
}))

const day = (days: number): string => {
  const date = new Date(`${workshopToday()}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
const PAST = day(-2)
const TERM = day(14)

const draft = (dueDate: string) => ({
  _id: 'ROW-1',
  id: 'INV-DRAFT',
  cust: 'Noura Al-Qahtani',
  customerId: 'C1',
  due: dueDate,
  dueDate,
  amount: '1,840 SAR',
  status: 'draft',
  subtotalHalalas: 160_000,
  taxHalalas: 24_000,
  totalHalalas: 184_000,
  paidHalalas: 0,
  balanceHalalas: 184_000,
})

const REFUSAL = new RepositoryError('approval_required', 'Above your approval ceiling.', { status: 403 })

beforeEach(() => {
  h.invoices = [draft(PAST)]
  h.read.mockReset().mockResolvedValue({ invoiceDate: day(0), dueDate: TERM })
  h.update.mockReset().mockResolvedValue({})
  h.issue.mockReset().mockResolvedValue({ _id: 'ROW-1', id: 'INV-DRAFT', status: 'unpaid' })
  h.fromEstimate.mockReset().mockResolvedValue({ _id: 'ROW-2', id: 'INV-DESK', status: 'draft' })
})

const TITLE = /The due date has passed/
const warning = () => screen.findByRole('dialog', { name: TITLE })
const press = (dialog: HTMLElement, name: string) => fireEvent.click(within(dialog).getByRole('button', { name }))

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

describe('from the register, the invoice page and the payments page', () => {
  const SCREENS = [
    ['the register', Invoices, '/invoices', 'Issue'],
    ['the invoice page', InvoiceDetail, '/invoice-detail?id=ROW-1', /Issue/],
    ['the payments page', Payments, '/payments', 'Issue'],
  ] as const

  it.each(SCREENS)('%s warns, names the date, and offers the customer’s own next date', async (_name, Screen, route, name) => {
    renderWithProviders(<Screen />, { role: 'accountant', route })
    fireEvent.click(await screen.findByRole('button', { name }))
    const dialog = await warning()
    expect(dialog).toHaveTextContent('INV-DRAFT')
    expect(dialog).toHaveTextContent('Issuing commits the amount to the customer')
    await waitFor(() => expect(within(dialog).getByLabelText('New due date')).toHaveValue(TERM))
    expect(h.read).toHaveBeenCalledWith('C1')
    expect(h.issue).not.toHaveBeenCalled()
  })

  it('issues with the new date: saves it on the draft first', async () => {
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Issue with the new date' })).toBeEnabled())
    press(dialog, 'Issue with the new date')
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('ROW-1'))
    expect(h.update).toHaveBeenCalledWith('ROW-1', { dueDate: TERM })
    expect(h.update.mock.invocationCallOrder[0]!).toBeLessThan(h.issue.mock.invocationCallOrder[0]!)
    expect(await screen.findByText('Invoice issued')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('issues with the old date and changes nothing on the draft', async () => {
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    press(await warning(), 'Issue with the old date')
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('ROW-1'))
    expect(h.update).not.toHaveBeenCalled()
  })

  it('goes back without saving, issuing, or opening the row behind the dialog', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/payments" element={<Payments />} />
        <Route path="*" element={<Where />} />
      </Routes>,
      { role: 'accountant', route: '/payments' },
    )
    const button = await screen.findByRole('button', { name: 'Issue' })
    fireEvent.click(button)
    const dialog = await warning()
    fireEvent.click(within(dialog).getByLabelText('New due date'))
    press(dialog, 'Go back')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(h.update).not.toHaveBeenCalled()
    expect(h.issue).not.toHaveBeenCalled()
    expect(screen.queryByTestId('where')).toBeNull()
    expect(button).toBeEnabled()
  })

  it.each([['today', 0], ['later', 5]])('does not warn about a date of %s', async (_name, days) => {
    h.invoices = [draft(day(days))]
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Issue this invoice?')
    expect(dialog).not.toHaveTextContent(TITLE)
    press(dialog, 'Issue invoice')
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('ROW-1'))
    expect(h.update).not.toHaveBeenCalled()
  })

  it('says the draft was saved but not issued when the issue is refused after the save', async () => {
    h.issue.mockRejectedValue(REFUSAL)
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Issue with the new date' })).toBeEnabled())
    press(dialog, 'Issue with the new date')
    expect(await screen.findByText('Saved, not issued')).toBeInTheDocument()
    expect(screen.getByText(/The new due date is saved on the draft\..*Above your approval ceiling\./)).toBeInTheDocument()
  })

  it('issues nothing when the new date could not be saved', async () => {
    h.update.mockRejectedValue(new RepositoryError('internal', 'Unavailable.', { status: 500 }))
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Issue with the new date' })).toBeEnabled())
    press(dialog, 'Issue with the new date')
    expect(await screen.findByText('Not issued')).toBeInTheDocument()
    expect(h.issue).not.toHaveBeenCalled()
  })

  it('still takes a typed date when the default could not be read, and not one that has passed', async () => {
    h.read.mockRejectedValue(new RepositoryError('internal', 'Unavailable.', { status: 500 }))
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    expect(await within(dialog).findByText('The default due date could not be read. Enter the due date.')).toBeInTheDocument()
    const confirm = within(dialog).getByRole('button', { name: 'Issue with the new date' })
    expect(confirm).toBeDisabled()

    const field = within(dialog).getByLabelText('New due date')
    fireEvent.change(field, { target: { value: day(-1) } })
    expect(within(dialog).getByText('Choose today or a later date.')).toBeInTheDocument()
    expect(confirm).toBeDisabled()

    fireEvent.change(field, { target: { value: day(7) } })
    fireEvent.click(confirm)
    await waitFor(() => expect(h.update).toHaveBeenCalledWith('ROW-1', { dueDate: day(7) }))
  })

  it('offers 30 days from today when no term is set', async () => {
    h.read.mockResolvedValue({ invoiceDate: day(0), dueDate: null })
    renderWithProviders(<Invoices />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Issue' }))
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByLabelText('New due date')).toHaveValue(day(30)))
  })

  it('asks in Arabic on a phone, with the three choices', async () => {
    setViewportWidth(390)
    renderWithProviders(<Payments />, { role: 'accountant', language: 'ar' })
    fireEvent.click(await screen.findByRole('button', { name: arabic('Issue') }))
    const dialog = await screen.findByRole('dialog', { name: /انقضى تاريخ الاستحقاق/ })
    for (const choice of ['Go back', 'Issue with the old date', 'Issue with the new date']) {
      expect(arabic(choice)).not.toBe(choice)
      expect(within(dialog).getByRole('button', { name: arabic(choice) })).toHaveClass('min-h-11')
    }
    press(dialog, arabic('Issue with the old date'))
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('ROW-1'))
  })
})

describe('from the new-invoice form', () => {
  async function fill(dueDate: string) {
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'accountant' })
    fireEvent.change(await screen.findByLabelText(/Customer/), { target: { value: 'Walk-in' } })
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Front brake pads' } })
    fireEvent.change(screen.getByLabelText('Unit Price'), { target: { value: '310' } })
    fireEvent.change(screen.getByLabelText(/Due date/), { target: { value: dueDate } })
    return user
  }

  it('says under the field that the typed date has passed, and still saves the draft', async () => {
    const user = await fill(PAST)
    expect(screen.getByText('This due date has passed.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))
    expect(await screen.findByText('Draft saved')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('says nothing of today', async () => {
    await fill(day(0))
    expect(screen.queryByText('This due date has passed.')).toBeNull()
  })

  it('warns before sending; going back leaves the saved draft, which can then be issued on a new date', async () => {
    const user = await fill(PAST)
    await user.click(screen.getByRole('button', { name: 'Send Invoice' }))
    press(await warning(), 'Go back')
    const again = await screen.findByRole('button', { name: 'Issue Invoice' })
    expect(h.issue).not.toHaveBeenCalled()

    await user.click(again)
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Issue with the new date' })).toBeEnabled())
    h.issue.mockRejectedValueOnce(REFUSAL)
    press(dialog, 'Issue with the new date')
    await waitFor(() => expect(h.update).toHaveBeenCalledWith('NEW-1', { dueDate: TERM }))
    expect(await screen.findByText('Saved, not issued')).toBeInTheDocument()
    /* The field shows the date the draft now carries, and it is no longer late. */
    expect(screen.getByLabelText(/Due date/)).toHaveValue(TERM)
    await user.click(await screen.findByRole('button', { name: 'Issue Invoice' }))
    await waitFor(() => expect(h.issue).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sends at once when the date is ahead', async () => {
    const user = await fill(day(10))
    await user.click(screen.getByRole('button', { name: 'Send Invoice' }))
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('NEW-1'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows the warning under the field in Arabic on a phone', async () => {
    setViewportWidth(390)
    renderWithProviders(<InvoiceCreate />, { role: 'accountant', language: 'ar' })
    fireEvent.change(await screen.findByLabelText(new RegExp(arabic('Due date'))), { target: { value: PAST } })
    expect(await screen.findByText(arabic('This due date has passed.'))).toBeInTheDocument()
  })
})

describe('from the delivery desk', () => {
  const ESTIMATE = { _id: 'E1', id: 'EST-1', cust: 'Noura', customerId: 'C1', status: 'approved' } as unknown as EstimateRow

  it('warns about a draft already on the card, and each choice does what it says', async () => {
    renderWithProviders(<DeliveryBilling invoices={[draft(PAST) as unknown as InvoiceRow]} estimates={[]} />, { role: 'owner' })
    const button = screen.getByRole('button', { name: 'Issue invoice' })
    fireEvent.click(button)
    press(await warning(), 'Go back')
    await waitFor(() => expect(button).toBeEnabled())
    expect(h.issue).not.toHaveBeenCalled()

    fireEvent.click(button)
    press(await warning(), 'Issue with the old date')
    await waitFor(() => expect(h.issue).toHaveBeenCalledTimes(1))
    expect(h.update).not.toHaveBeenCalled()

    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    const dialog = await warning()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Issue with the new date' })).toBeEnabled())
    press(dialog, 'Issue with the new date')
    await waitFor(() => expect(h.issue).toHaveBeenCalledTimes(2))
    expect(h.update).toHaveBeenCalledWith('ROW-1', { dueDate: TERM })
  })

  it('warns when the desk raises an invoice on a past date, and not on today’s', async () => {
    h.read.mockResolvedValue({ invoiceDate: day(0), dueDate: null })
    renderWithProviders(<DeliveryBilling invoices={[]} estimates={[ESTIMATE]} />, { role: 'owner' })
    const field = await screen.findByLabelText('Due date')
    await waitFor(() => expect(field).toHaveValue(day(0)))
    fireEvent.click(screen.getByRole('button', { name: 'Raise invoice' }))
    await waitFor(() => expect(h.issue).toHaveBeenCalledWith('ROW-2'))
    expect(screen.queryByRole('dialog')).toBeNull()

    await waitFor(() => expect(screen.getByRole('button', { name: 'Raise invoice' })).toBeEnabled())
    fireEvent.change(field, { target: { value: PAST } })
    fireEvent.click(screen.getByRole('button', { name: 'Raise invoice' }))
    expect(await warning()).toHaveTextContent('INV-DESK')
    expect(h.issue).toHaveBeenCalledTimes(1)
  })
})
