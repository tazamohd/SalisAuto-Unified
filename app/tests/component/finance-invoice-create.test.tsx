import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InvoiceCreate } from '@/screens/finance/InvoiceCreate'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The invoice draft form (`D-InvoiceCreate`).
 *
 *  The form validates against the contract's own shape before it writes, and
 *  the draft it writes is priced by the server — so the client sends
 *  descriptions, quantities and net unit prices and prints what came back.
 *  The test drives it through the repository seam and pins the three refusals
 *  that matter: a role that may not raise invoices, a draft with no customer,
 *  and a server that will not price it.
 */

const h = vi.hoisted(() => ({
  created: [] as Record<string, unknown>[],
  rejectCreate: null as unknown,
  rows: {} as Record<string, Record<string, unknown>[]>,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      const rows = h.rows[key] ?? []
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = (h.rows[key] ?? []).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      if (h.rejectCreate) throw h.rejectCreate
      h.created.push(input)
      return {
        ...input,
        _id: 'INV-2026-0150',
        id: 'INV-2026-0150',
        status: 'draft',
        subtotalHalalas: 199_000,
        taxHalalas: 29_850,
        totalHalalas: 228_850,
      }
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

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return {
    ...actual,
    fetchEstimateLines: async () => ({
      rows: [{ id: 'L1', description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 40_000, partSku: null }],
    }),
  }
})

beforeEach(() => {
  h.created = []
  h.rejectCreate = null
  h.rows = { accountTaxes: [], chartOfAccounts: [], customers: [] }
})

describe('Create invoice', () => {
  it('bills a job card at the approved estimate, discount included', async () => {
    h.rows.jobs = [{ _id: 'J1', id: 'A1B2C3D4', cust: 'Noura Al-Qahtani', customerId: 'C1' }]
    h.rows.estimates = [
      { _id: 'E1', id: 'EST-9001', status: 'approved', jobCardId: 'J1', discountHalalas: 5_000 },
    ]
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner', route: '/invoice-create?job=J1' })

    expect(await screen.findByLabelText('Discount')).toHaveValue('50')
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))

    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ jobCardId: 'J1', estimateId: 'E1', discountHalalas: 5_000 })
  })

  it('names no estimate for a job card that has none approved', async () => {
    h.rows.jobs = [{ _id: 'J1', id: 'A1B2C3D4', cust: 'Noura Al-Qahtani', customerId: 'C1' }]
    h.rows.estimates = [{ _id: 'E1', id: 'EST-9001', status: 'sent', jobCardId: 'J1' }]
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner', route: '/invoice-create?job=J1' })

    await user.type(await screen.findByLabelText('Description'), 'Oil service')
    await user.type(screen.getByLabelText('Unit Price'), '200')
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))

    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ jobCardId: 'J1' })
    expect(h.created[0]).not.toHaveProperty('estimateId')
  })

  it('sends a buyer VAT number typed in Arabic digits as ASCII', async () => {
    h.rows.jobs = [{ _id: 'J1', id: 'A1B2C3D4', cust: 'Noura Al-Qahtani', customerId: 'C1' }]
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner', route: '/invoice-create?job=J1' })

    await user.type(await screen.findByLabelText('Description'), 'Oil service')
    await user.type(screen.getByLabelText('Unit Price'), '200')
    await user.type(screen.getByLabelText(/VAT registration/), '٣٠٠٠٠٠١١١٠٠٠٠٠٣')
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))

    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ buyerVatNumber: '300000111000003' })
  })

  it('refuses the screen to a role that may not raise invoices', async () => {
    renderWithProviders(<InvoiceCreate />, { role: 'technician' })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Your role can view invoices but not raise them.')
    expect(screen.queryByRole('button', { name: 'Save Draft' })).not.toBeInTheDocument()
  })

  it.each(['Unit Price', 'Discount'])('refuses a decimal comma in %s', async (field) => {
    h.rows.jobs = [{ _id: 'J1', id: 'A1B2C3D4', cust: 'Noura Al-Qahtani', customerId: 'C1' }]
    h.rows.estimates = []
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner', route: '/invoice-create?job=J1' })
    await user.type(await screen.findByLabelText('Description'), 'Oil service')
    await user.type(screen.getByLabelText('Unit Price'), '20000')
    const typed = screen.getByLabelText(field)
    await user.clear(typed)
    await user.type(typed, '1234,50')
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))
    expect(
      (await screen.findAllByText(field === 'Discount' ? 'That is not an amount.' : 'Every line needs a unit price of zero or more.')).length,
    ).toBeGreaterThan(0)
    expect(h.created).toHaveLength(0)
  })

  it('refuses a draft that names no customer', async () => {
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })

    await user.click(await screen.findByRole('button', { name: 'Save Draft' }))

    expect(await screen.findByText('Name the customer this invoice bills.')).toBeInTheDocument()
    expect(h.created).toHaveLength(0)
  })

  it('opens with one empty line and 0.00 SAR, and refuses to save it that way (P0-3)', async () => {
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })

    // No demo rows reach the draft: one empty line, nothing priced.
    expect(screen.getAllByLabelText('Description')).toHaveLength(1)
    expect(screen.getAllByText('0.00 SAR').length).toBeGreaterThan(0)
    expect(screen.queryByText('Brake Pads (Front) — Repair')).not.toBeInTheDocument()

    await user.type(await screen.findByLabelText(/Customer/), 'Noura Al-Qahtani')
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))

    expect(await screen.findByText('Every line needs a description.')).toBeInTheDocument()
    expect(h.created).toHaveLength(0)
  })

  it('sends the typed line to the server and prints the figures the server priced', async () => {
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })

    await user.type(await screen.findByLabelText(/Customer/), 'Noura Al-Qahtani')
    await user.type(screen.getByLabelText('Description'), 'Front brake pads')
    await user.type(screen.getByLabelText('Unit Price'), '310')
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))

    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ customerName: 'Noura Al-Qahtani' })
    const lines = h.created[0].lines as { description: string; qty: number; unitPriceHalalas: number }[]
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ description: 'Front brake pads', qty: 1, unitPriceHalalas: 31_000 })

    // The server's own total, not the client's preview of it.
    expect(await screen.findByText('2,288.50 SAR')).toBeInTheDocument()
    expect(screen.getByText('Draft saved')).toBeInTheDocument()
  })

  it('takes a percentage off the provisional total and sends it', async () => {
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })

    await user.type(await screen.findByLabelText(/Customer/), 'Noura Al-Qahtani')
    await user.type(screen.getByLabelText('Description'), 'Front brake pads')
    await user.type(screen.getByLabelText('Unit Price'), '200')
    await user.type(screen.getByLabelText('Discount %'), '12.5')
    // 200.00 less 25.00, plus 15% VAT.
    expect(screen.getByText('201.25 SAR')).toBeInTheDocument()

    // The amount is worth more than the percentage, so it is the one applied.
    await user.type(screen.getByLabelText('Discount'), '50')
    expect(screen.getByText('172.50 SAR')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Save Draft' }))
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ discountHalalas: 5_000, discountPercent: 12.5 })
  })

  it('refuses a percentage the server could not take exactly', async () => {
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })
    await user.type(await screen.findByLabelText('Discount %'), '12.345')
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))
    expect(
      await screen.findByText('Enter a percentage from 0 to 100, with at most two decimals.'),
    ).toBeInTheDocument()
    expect(h.created).toHaveLength(0)
  })

  it('shows the server refusal on the form when the draft is refused', async () => {
    const user = userEvent.setup()
    h.rejectCreate = new RepositoryError(
      'rule_violated',
      'The customer already has an unpaid invoice for this job.',
      { status: 422 }
    )
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })

    await user.type(await screen.findByLabelText(/Customer/), 'Noura Al-Qahtani')
    // A real line, so the client's own validation passes and the refusal the
    // test is about is the SERVER's, not the empty-line one.
    await user.type(screen.getByLabelText('Description'), 'Front brake pads')
    await user.type(screen.getByLabelText('Unit Price'), '310')
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))

    expect(
      await screen.findByText('The customer already has an unpaid invoice for this job.'),
    ).toBeInTheDocument()
  })
})
