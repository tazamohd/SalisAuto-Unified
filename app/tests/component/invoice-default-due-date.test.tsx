import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { onlineManager, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { InvoiceCreate } from '@/screens/finance/InvoiceCreate'
import { DeliveryBilling } from '@/screens/workshop/DeliveryBilling'
import { RepositoryError, type EstimateRow } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The due date a new invoice opens with, on the two screens that raise one.
 *
 *  It comes from the organization's default payment term (D-002) through
 *  `GET /invoices/default-due-date`. Pinned here: a set term fills the field,
 *  the person can still change it, no term keeps each screen's own default,
 *  and a read that failed leaves the field empty instead of guessing. */

const h = vi.hoisted(() => ({
  read: vi.fn<() => Promise<{ invoiceDate: string; dueDate: string | null }>>(),
  created: [] as Record<string, unknown>[],
  fromEstimate: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = () => ({
    async list() {
      return { rows: [], page: { page: 1, pageSize: 1, total: 0, totalPages: 1 } }
    },
    async create(input: Record<string, unknown>) {
      h.created.push(input)
      return { ...input, _id: 'INV-1', id: 'INV-1', status: 'draft' }
    },
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: collection }),
    invoiceDueDefaultApi: { read: h.read },
  } as unknown as typeof import('@/data/repository')
})

vi.mock('@/screens/finance/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/finance/api')>()),
  invoiceFromEstimate: h.fromEstimate,
  issueInvoice: async () => ({ id: 'INV-1' }),
}))

const TERM = { invoiceDate: '2026-12-25', dueDate: '2027-01-01' }
const NO_TERM = { invoiceDate: '2026-12-25', dueDate: null }
const FAILED = new RepositoryError('internal', 'Unavailable.', { status: 500 })

beforeEach(() => {
  h.read.mockReset()
  h.created = []
  h.fromEstimate.mockReset().mockResolvedValue({ _id: 'INV-1', id: 'INV-1' })
})

afterEach(() => onlineManager.setOnline(true))

/** Hands a test the client the screen reads through, to refetch on demand. */
let client: QueryClient
function Probe() {
  client = useQueryClient()
  return null
}

describe('Create invoice — default due date', () => {
  const open = () => renderWithProviders(<InvoiceCreate />, { role: 'frontdesk' })

  it('opens with the date the default payment term sets, and sends it', async () => {
    h.read.mockResolvedValue(TERM)
    const user = userEvent.setup()
    open()
    expect(await screen.findByLabelText(/Due date/)).toHaveValue('2027-01-01')

    await user.type(screen.getByLabelText(/Customer/), 'Noura Al-Qahtani')
    await user.type(screen.getByLabelText('Description'), 'Front brake pads')
    await user.type(screen.getByLabelText('Unit Price'), '310')
    await user.click(screen.getByRole('button', { name: 'Save Draft' }))
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ dueDate: '2027-01-01' })
  })

  it('lets the person change it', async () => {
    h.read.mockResolvedValue(TERM)
    const user = userEvent.setup()
    open()
    const field = await screen.findByLabelText(/Due date/)
    await user.clear(field)
    await user.type(field, '2027-02-10')
    expect(field).toHaveValue('2027-02-10')
  })

  it('keeps 30 days, counted from the workshop’s day, when no term is set', async () => {
    h.read.mockResolvedValue(NO_TERM)
    open()
    expect(await screen.findByLabelText(/Due date/)).toHaveValue('2027-01-24')
  })

  it('leaves the date for the person to give when the default could not be read', async () => {
    h.read.mockRejectedValue(FAILED)
    open()
    expect(await screen.findByLabelText(/Due date/)).toHaveValue('')
    expect(screen.getByText('The default due date could not be read. Enter the due date.')).toBeInTheDocument()
  })

  it('does not guess 30 days while the browser is offline', async () => {
    h.read.mockRejectedValue(FAILED)
    onlineManager.setOnline(false)
    open()
    expect(await screen.findByLabelText(/Due date/)).toHaveValue('')
  })

  it('keeps what was typed when the default is read again after a failure', async () => {
    h.read.mockRejectedValueOnce(FAILED).mockResolvedValue(TERM)
    const user = userEvent.setup()
    renderWithProviders(<><Probe /><InvoiceCreate /></>, { role: 'frontdesk' })
    await user.type(await screen.findByLabelText(/Customer/), 'Noura Al-Qahtani')
    await act(() => client.invalidateQueries())
    expect(h.read).toHaveBeenCalledTimes(2)
    expect(screen.getByLabelText(/Customer/)).toHaveValue('Noura Al-Qahtani')
  })
})

describe('Delivery and billing — default due date', () => {
  const estimates = [{ _id: 'E1', id: 'EST-1', status: 'approved' }] as unknown as EstimateRow[]
  const open = () => renderWithProviders(<DeliveryBilling invoices={[]} estimates={estimates} />, { role: 'owner' })

  it('raises the invoice on the date the default payment term sets', async () => {
    h.read.mockResolvedValue(TERM)
    const user = userEvent.setup()
    open()
    await waitFor(() => expect(screen.getByLabelText('Due date')).toHaveValue('2027-01-01'))
    await user.click(screen.getByRole('button', { name: 'Raise invoice' }))
    await waitFor(() => expect(h.fromEstimate).toHaveBeenCalledTimes(1))
    expect(h.fromEstimate.mock.calls[0]?.[1]).toEqual({ dueDate: '2027-01-01' })
  })

  it('keeps the date it read when a later read fails', async () => {
    h.read.mockResolvedValueOnce(TERM).mockRejectedValue(FAILED)
    renderWithProviders(<><Probe /><DeliveryBilling invoices={[]} estimates={estimates} /></>, { role: 'owner' })
    await waitFor(() => expect(screen.getByLabelText('Due date')).toHaveValue('2027-01-01'))
    await act(() => client.invalidateQueries())
    expect(h.read).toHaveBeenCalledTimes(2)
    // Let the screen render the failed read before looking at it.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(screen.getByLabelText('Due date')).toHaveValue('2027-01-01')
  })

  it('stays due today when no term is set', async () => {
    h.read.mockResolvedValue(NO_TERM)
    open()
    await waitFor(() => expect(screen.getByLabelText('Due date')).toHaveValue('2026-12-25'))
  })

  it('asks for the date, and raises nothing, when the default could not be read', async () => {
    h.read.mockRejectedValue(FAILED)
    const user = userEvent.setup()
    open()
    expect(await screen.findByText('The default due date could not be read. Enter the due date.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Raise invoice' }))
    expect(h.fromEstimate).not.toHaveBeenCalled()
  })
})
