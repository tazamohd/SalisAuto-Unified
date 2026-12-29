import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { workshopToday } from '@contract/rules/calendar'
import { InvoiceDetail } from '@/screens/finance/InvoiceDetail'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** One customer invoice (`D-InvoiceDetail`).
 *
 *  Every figure on the screen is the server's — the subtotal, the VAT, the
 *  total, the paid and the balance — and the line sum is computed only to be
 *  compared with the server's subtotal. The test gives the screen rows it owns
 *  and pins the three states a reader can meet: the invoice, an invoice the
 *  server does not have, and a read the server refused.
 */

const updateInvoice = vi.hoisted(() => vi.fn())
vi.mock('@/screens/finance/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/finance/api')>()),
  updateInvoice,
}))

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  rejectGet: null as unknown,
}))

/* The credit-note seam, so the tests can read what the dialog asks the
 * server to do without a live API. */
const refundsMock = vi.hoisted(() => ({
  create: vi.fn(async () => ({ _id: 'CN-1', code: 'CN-2026-0001' })),
  issue: vi.fn(async () => ({})),
  cancel: vi.fn(async () => ({})),
  refund: vi.fn(async () => ({})),
}))

vi.mock('@/screens/accounting/refunds-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/accounting/refunds-api')>()
  return { ...actual, refunds: refundsMock }
})

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      const rows = h.rows[key] ?? []
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      if (h.rejectGet) throw h.rejectGet
      const row = (h.rows[key] ?? []).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW1', _version: 1 }
    },
    async update() {
      return {}
    },
    async delete() {},
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  } as unknown as typeof import('@/data/repository')
})

const INVOICE = {
  _id: 'INV-2026-0142',
  id: 'INV-2026-0142',
  cust: 'Ahmed Al-Rashid',
  due: '2026-07-28',
  status: 'unpaid',
  subtotalHalalas: 200_000,
  taxHalalas: 30_000,
  totalHalalas: 230_000,
  paidHalalas: 100_000,
  balanceHalalas: 130_000,
}

/** Two lines that add up to the server's subtotal, so nothing disagrees. */
const LINES = [
  { _id: 'L1', invoiceId: 'INV-2026-0142', desc: 'Brake Pads (Front)', part: 'BP-001', qty: 1, unitPriceHalalas: 150_000, kind: 'part' },
  { _id: 'L2', invoiceId: 'INV-2026-0142', desc: 'Diagnostics — 1.5h', part: null, qty: 1, unitPriceHalalas: 50_000, kind: 'labour' },
]

const PAYMENT = {
  _id: 'PAY-1',
  invoiceId: 'INV-2026-0142',
  amountHalalas: 100_000,
  method: 'Cash',
  paidOn: '2026-07-20',
}

beforeEach(() => {
  h.rows = {
    invoices: [{ ...INVOICE }],
    invoiceLines: LINES.map((line) => ({ ...line })),
    invoicePayments: [{ ...PAYMENT }],
    journalEntries: [],
  }
  h.rejectGet = null
  for (const fn of Object.values(refundsMock)) fn.mockReset()
  refundsMock.create.mockResolvedValue({ _id: 'CN-1', code: 'CN-2026-0001' })
  refundsMock.issue.mockResolvedValue({})
  refundsMock.cancel.mockResolvedValue({})
})

describe('Invoice detail', () => {
  it('prints the invoice and the totals the server computed', async () => {
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142' })

    expect(await screen.findByText('Customer invoice')).toBeInTheDocument()
    expect(screen.getAllByText('INV-2026-0142').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Ahmed Al-Rashid').length).toBeGreaterThan(0)
    // The server's own subtotal, VAT and total.
    expect(screen.getByText('2,000.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('300.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('2,300.00 SAR')).toBeInTheDocument()
    // And what is still owed.
    expect(screen.getAllByText('1,300.00 SAR').length).toBeGreaterThan(0)
  })

  it('prints the invoice’s own lines', async () => {
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142' })

    expect(await screen.findByText('Brake Pads (Front)')).toBeInTheDocument()
    expect(screen.getByText('Diagnostics — 1.5h')).toBeInTheDocument()
    expect(screen.getByText('BP-001')).toBeInTheDocument()
  })

  it('says the invoice was not found when the register holds no such row', async () => {
    h.rows = { invoices: [], invoiceLines: [], invoicePayments: [], journalEntries: [] }
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail' })

    expect(await screen.findByText('Invoice not found')).toBeInTheDocument()
    expect(screen.getByText('It may have been deleted, or the link is out of date.')).toBeInTheDocument()
  })

  /* An issued invoice is never edited or cancelled: the Credit note button
   * opens the full credit note for the invoice in hand, prefilled with it. */
  it('opens the full credit note for this invoice from the Credit note button', async () => {
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142', role: 'owner' })

    await screen.findByText('Customer invoice')
    fireEvent.click(screen.getByRole('button', { name: 'Credit note' }))

    expect(await screen.findByRole('heading', { name: 'Issue a full credit note' })).toBeInTheDocument()
    expect(
      screen.getByText(/credits everything still creditable on the invoice, and any part already paid becomes a refund/),
    ).toBeInTheDocument()
    // The full amount still creditable: the server total less what is already credited.
    expect(screen.getByText(/2300\.00 SAR/)).toBeInTheDocument()
  })

  it('drafts and issues the full credit note against this invoice', async () => {
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142', role: 'owner' })

    await screen.findByText('Customer invoice')
    fireEvent.click(screen.getByRole('button', { name: 'Credit note' }))
    fireEvent.change(await screen.findByLabelText('Reason in words'), {
      target: { value: 'The customer cancelled the supply.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Issue full credit note' }))

    // No lines: the contract reads the omitted lines as the whole remaining
    // amount — the full credit — and the note is issued straight after.
    await waitFor(() =>
      expect(refundsMock.create).toHaveBeenCalledWith('INV-2026-0142', {
        reasonCode: 'cancellation',
        reason: 'The customer cancelled the supply.',
      }),
    )
    await waitFor(() => expect(refundsMock.issue).toHaveBeenCalledWith('CN-1'))
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Issue a full credit note' })).not.toBeInTheDocument(),
    )
  })

  it('keeps the draft when the issue is refused and retries that same draft, never drafting a second', async () => {
    refundsMock.issue.mockRejectedValueOnce(
      new RepositoryError('approval_required', 'Above your approval ceiling of 5,000.00 SAR.', {
        messages: { en: 'Above your approval ceiling of 5,000.00 SAR.', ar: 'يتجاوز سقف الموافقة.' },
      }),
    )
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142', role: 'owner' })

    await screen.findByText('Customer invoice')
    fireEvent.click(screen.getByRole('button', { name: 'Credit note' }))
    fireEvent.change(await screen.findByLabelText('Reason in words'), {
      target: { value: 'The customer cancelled the supply.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Issue full credit note' }))

    // The refusal is shown in place, the draft is named, and no second draft is made.
    expect(await screen.findByText('Above your approval ceiling of 5,000.00 SAR.')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('CN-2026-0001')
    expect(refundsMock.create).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Issue credit note' }))
    await waitFor(() => expect(refundsMock.issue).toHaveBeenCalledTimes(2))
    expect(refundsMock.issue).toHaveBeenLastCalledWith('CN-1')
    expect(refundsMock.create).toHaveBeenCalledTimes(1)
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Issue a full credit note' })).not.toBeInTheDocument(),
    )
  })

  it('lets the draft left by a refused issue be cancelled, touching neither the invoice nor a second draft', async () => {
    refundsMock.issue.mockRejectedValueOnce(
      new RepositoryError('rule_violated', 'INV-2026-0142 has nothing left to credit.', {
        field: 'lines',
        messages: { en: 'INV-2026-0142 has nothing left to credit.', ar: 'لم يتبقَّ شيء.' },
      }),
    )
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142', role: 'owner' })

    await screen.findByText('Customer invoice')
    fireEvent.click(screen.getByRole('button', { name: 'Credit note' }))
    fireEvent.change(await screen.findByLabelText('Reason in words'), {
      target: { value: 'Duplicate invoice.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Issue full credit note' }))

    expect(await screen.findByText('INV-2026-0142 has nothing left to credit.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel draft' }))

    await waitFor(() => expect(refundsMock.cancel).toHaveBeenCalledWith('CN-1'))
    expect(refundsMock.create).toHaveBeenCalledTimes(1)
    expect(refundsMock.issue).toHaveBeenCalledTimes(1)
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Issue a full credit note' })).not.toBeInTheDocument(),
    )
  })

  it('shows the load error when the invoice cannot be read', async () => {
    h.rejectGet = new RepositoryError('network', 'The server could not be reached.')
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142' })

    const alert = await screen.findByTestId('state-error')
    expect(alert).toHaveTextContent("Couldn't load this invoice")
    expect(alert).toHaveTextContent('The server could not be reached.')
  })

  it('marks a duplicate, names the invoice it repeats, and says how it is put right', async () => {
    h.rows.invoices = [{ ...INVOICE, duplicateOf: 'INV-2026-0141', overdue: true }]
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142' })

    expect(await screen.findByText(/its sale is counted twice/)).toBeInTheDocument()
    expect(screen.getByText('INV-2026-0141')).toBeInTheDocument()
    expect(screen.getByText(/Correct it with a credit note/)).toBeInTheDocument()
    expect(screen.getAllByText('Repeats another invoice').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Overdue').length).toBeGreaterThan(0)
  })

  it('says nothing about duplicates or lateness when the server says neither', async () => {
    h.rows.invoices = [{ ...INVOICE, duplicateOf: null, overdue: false }]
    renderWithProviders(<InvoiceDetail />, { route: '/invoice-detail?id=INV-2026-0142' })
    await screen.findByText('Customer invoice')
    expect(screen.queryByText('Repeats another invoice')).not.toBeInTheDocument()
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument()
  })

  describe('a draft whose due date has gone by', () => {
    const draft = { ...INVOICE, _id: '01JX0000000000000000000001', status: 'draft', paidHalalas: 0, balanceHalalas: 230_000 }
    const open = (dueDate: string) => {
      h.rows.invoices = [{ ...draft, dueDate }]
      renderWithProviders(<InvoiceDetail />, { role: 'owner', route: `/invoice-detail?id=${draft._id}` })
    }

    it('asks for a new date and sends it', async () => {
      updateInvoice.mockResolvedValue({})
      open('2026-07-28')
      const field = await screen.findByLabelText('New due date')
      const save = screen.getByRole('button', { name: 'Change due date' })
      expect(save).toBeDisabled()
      fireEvent.change(field, { target: { value: '2031-12-31' } })
      fireEvent.click(save)
      await waitFor(() => expect(updateInvoice).toHaveBeenCalledWith(draft._id, { dueDate: '2031-12-31' }))
    })

    it('shows the server\'s refusal in Arabic to an Arabic reader', async () => {
      updateInvoice.mockRejectedValue(
        new RepositoryError('rule_violated', 'The due date is before the invoice date.', {
          field: 'dueDate',
          messages: { en: 'The due date is before the invoice date.', ar: 'تاريخ الاستحقاق قبل تاريخ الفاتورة.' },
        }),
      )
      h.rows.invoices = [{ ...draft, dueDate: '2026-07-28' }]
      renderWithProviders(<InvoiceDetail />, { role: 'owner', language: 'ar', route: `/invoice-detail?id=${draft._id}` })
      fireEvent.change(await screen.findByLabelText('تاريخ استحقاق جديد'), { target: { value: '2031-12-31' } })
      fireEvent.click(screen.getByRole('button', { name: 'تغيير تاريخ الاستحقاق' }))
      expect(await screen.findByText('تاريخ الاستحقاق قبل تاريخ الفاتورة.')).toBeInTheDocument()
    })

    it('leaves a draft due today alone', async () => {
      open(workshopToday())
      await screen.findByText('Customer invoice')
      expect(screen.queryByLabelText('New due date')).not.toBeInTheDocument()
    })
  })
})
