import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { InvoiceCreate } from '@/screens/finance/InvoiceCreate'
import { DeliveryBilling } from '@/screens/workshop/DeliveryBilling'
import { WorkshopDelivery } from '@/screens/workshop/WorkshopDelivery'
import { RepositoryError, type EstimateRow } from '@/data/repository'
import { createInvoiceDueDefaultApi } from '@/data/repository/apis-invoice-defaults'
import { renderWithProviders } from '../helpers/render'

/** A new invoice's due date starts from the customer's own payment term.
 *
 *  The ledger already uses that term when the invoice is issued, so a form
 *  showing the organization's default would promise the customer one date and
 *  book another. Pinned here, on both screens that raise an invoice: the date
 *  follows the customer, a typed date is never overwritten, and nothing is
 *  saved with the date of a customer who is no longer the one chosen. */

interface Answer {
  invoiceDate: string
  dueDate: string | null
}

const h = vi.hoisted(() => ({
  read: vi.fn<(customerId?: string) => Promise<unknown>>(),
  created: [] as Record<string, unknown>[],
  refuseCreate: null as unknown,
  fromEstimate: vi.fn(),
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
      const row = (h.rows[key] ?? []).find((r) => r._id === id || r.id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      if (h.refuseCreate) throw h.refuseCreate
      h.created.push(input)
      return { ...input, _id: 'INV-1', id: 'INV-1', status: 'draft' }
    },
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
    invoiceDueDefaultApi: { read: h.read },
  } as unknown as typeof import('@/data/repository')
})

vi.mock('@/screens/finance/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/finance/api')>()),
  invoiceFromEstimate: h.fromEstimate,
  issueInvoice: async () => ({ id: 'INV-1' }),
}))

const NOURA = 'Noura Al-Qahtani'
const FAHAD = 'Fahad Al-Harbi'
/** Counted from today: a date that has passed is asked about before issuing
 *  (FI14), so a written-down one would change what these tests exercise. */
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
const DATES: Record<string, string> = { C1: inDays(14), C2: inDays(90) }
const DEFAULT = inDays(30)
const answerFor = (customerId?: string): Answer => ({
  invoiceDate: inDays(0),
  dueDate: customerId ? DATES[customerId]! : DEFAULT,
})
const FAILED = new RepositoryError('internal', 'Unavailable.', { status: 500 })
const UNREAD = 'The default due date could not be read. Enter the due date.'

/** An answer the test releases when it wants to. */
function held() {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  return { gate, release }
}

beforeEach(() => {
  h.read.mockReset().mockImplementation(async (customerId) => answerFor(customerId))
  h.created = []
  h.refuseCreate = null
  h.fromEstimate.mockReset().mockResolvedValue({ _id: 'INV-1', id: 'INV-1' })
  h.rows = {
    customers: [
      { _id: 'C1', name: NOURA, phone: '+966500000001' },
      { _id: 'C2', name: FAHAD, phone: '+966500000002' },
    ],
  }
})

const due = () => screen.getByLabelText(/Due date/)
const customer = () => screen.getByLabelText(/Customer/)
const save = () => screen.getByRole('button', { name: 'Save Draft' })
const name = (value: string) => fireEvent.change(customer(), { target: { value } })

/** The client the screen reads through, to refetch on demand. */
let client: QueryClient
function Probe() {
  client = useQueryClient()
  return null
}

/** Opens the form on the organization's default, with one priced line. */
async function openForm(route = '/invoice-create') {
  const user = userEvent.setup()
  const view = renderWithProviders(<><Probe /><InvoiceCreate /></>, { role: 'frontdesk', route })
  await screen.findByLabelText(/Due date/)
  return { user, ...view }
}
function fillLine() {
  fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Front brake pads' } })
  fireEvent.change(screen.getByLabelText('Unit Price'), { target: { value: '310' } })
}

describe('Create invoice: the due date follows the customer', () => {
  it('moves to a matched customer, to the next one, and back to the default when cleared', async () => {
    await openForm()
    expect(due()).toHaveValue(DEFAULT)
    name(NOURA)
    await waitFor(() => expect(due()).toHaveValue(DATES.C1!))
    name(FAHAD)
    await waitFor(() => expect(due()).toHaveValue(DATES.C2!))
    name('')
    await waitFor(() => expect(due()).toHaveValue(DEFAULT))
  })

  it('moves to a customer picked from the list, and sends that date with their id', async () => {
    const { user } = await openForm()
    fillLine()
    await user.type(customer(), 'Noura')
    await user.click(await screen.findByRole('option', { name: new RegExp(NOURA) }))
    await waitFor(() => expect(due()).toHaveValue(DATES.C1!))
    await user.click(save())
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ customerId: 'C1', dueDate: DATES.C1 })
  })

  it("opens on the job card's customer without asking for the default first", async () => {
    h.rows.jobs = [{ _id: 'J1', id: 'A1B2C3D4', cust: NOURA, customerId: 'C1' }]
    await openForm('/invoice-create?job=A1B2C3D4')
    expect(due()).toHaveValue(DATES.C1!)
    expect(h.read.mock.calls).toEqual([['C1']])
  })

  it('never overwrites a typed date', async () => {
    const { user } = await openForm()
    fireEvent.change(due(), { target: { value: '2027-02-10' } })
    fillLine()
    name(NOURA)
    await waitFor(() => expect(h.read).toHaveBeenCalledWith('C1'))
    expect(due()).toHaveValue('2027-02-10')
    await user.click(save())
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ customerId: 'C1', dueDate: '2027-02-10' })
  })

  it("saves nothing while the chosen customer's date is on its way, then saves theirs", async () => {
    const { user, container } = await openForm()
    fillLine()
    name(NOURA)
    await waitFor(() => expect(due()).toHaveValue(DATES.C1!))

    const late = held()
    h.read.mockImplementation(async (id) => {
      await late.gate
      return answerFor(id)
    })
    name(FAHAD)
    /* Neither the previous customer's date nor a way to send it. */
    expect(due()).toHaveValue('')
    expect(save()).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Send Invoice' })).toBeDisabled()
    fireEvent.submit(container.querySelector('form')!)
    expect(h.created).toHaveLength(0)

    late.release()
    await waitFor(() => expect(due()).toHaveValue(DATES.C2!))
    /* The refusal above was about a date that has now arrived. */
    expect(screen.queryByText('Give a due date.')).not.toBeInTheDocument()
    await user.click(save())
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ customerId: 'C2', dueDate: DATES.C2 })
  })

  it('keeps the form, and what was typed in it, while another customer is read', async () => {
    await openForm()
    fillLine()
    const field = customer()
    h.read.mockReturnValue(new Promise(() => {}))
    name(NOURA)
    expect(customer()).toBe(field)
    expect(field).toHaveValue(NOURA)
    expect(screen.getByLabelText('Description')).toHaveValue('Front brake pads')
    expect(screen.getByLabelText('Unit Price')).toHaveValue('310')
  })

  it("leaves the date empty, and says so, when the customer's date could not be read", async () => {
    h.read.mockImplementation(async (customerId) => {
      if (customerId === 'C1') throw FAILED
      return answerFor(customerId)
    })
    const { user } = await openForm()
    fillLine()
    name(NOURA)
    expect(await screen.findByText(UNREAD)).toBeInTheDocument()
    expect(due()).toHaveValue('')
    await user.click(save())
    expect(h.created).toHaveLength(0)

    fireEvent.change(due(), { target: { value: '2027-02-10' } })
    expect(screen.queryByText(UNREAD)).not.toBeInTheDocument()
    await user.click(save())
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ dueDate: '2027-02-10' })
  })

  it('shows a saved draft on the date it was saved with', async () => {
    const { user } = await openForm()
    fillLine()
    name(NOURA)
    await waitFor(() => expect(due()).toHaveValue(DATES.C1!))
    await user.click(save())
    await screen.findByRole('button', { name: 'Issue Invoice' })
    h.read.mockResolvedValue({ invoiceDate: '2026-12-26', dueDate: '2027-01-09' })
    await act(() => client.refetchQueries({ queryKey: ['invoice-default-due-date'] }))
    expect(h.read.mock.calls.length).toBeGreaterThan(2)
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(due()).toHaveValue(DATES.C1!)
  })

  it('is not an unsaved change: leaving an untouched form asks nothing', async () => {
    h.rows.jobs = [{ _id: 'J1', id: 'A1B2C3D4', cust: NOURA, customerId: 'C1' }]
    const { user } = await openForm('/invoice-create?job=A1B2C3D4')
    h.read.mockResolvedValue({ invoiceDate: '2026-12-26', dueDate: '2027-01-09' })
    await act(() => client.refetchQueries({ queryKey: ['invoice-default-due-date'] }))
    await waitFor(() => expect(due()).toHaveValue('2027-01-09'))
    await user.click(screen.getByRole('button', { name: 'Invoices' }))
    expect(screen.queryByText('Discard your changes?')).not.toBeInTheDocument()
  })

  it('still asks before a typed date is lost', async () => {
    const { user } = await openForm()
    fireEvent.change(due(), { target: { value: '2027-02-10' } })
    await user.click(screen.getByRole('button', { name: 'Invoices' }))
    expect(await screen.findByText('Discard your changes?')).toBeInTheDocument()
  })
})

describe('Delivery and billing: the billed customer sets the due date', () => {
  const ESTIMATE = { _id: 'E1', id: 'EST-1', cust: NOURA, customerId: 'C1', status: 'approved', jobCardId: 'J1' }
  const desk = (...estimates: Record<string, unknown>[]) =>
    renderWithProviders(
      <DeliveryBilling
        invoices={[]}
        estimates={(estimates.length ? estimates : [ESTIMATE]) as unknown as EstimateRow[]}
      />,
      { role: 'owner' },
    )

  it("raises the invoice on the customer's own date", async () => {
    const user = userEvent.setup()
    desk()
    await waitFor(() => expect(due()).toHaveValue(DATES.C1!))
    await user.click(screen.getByRole('button', { name: 'Raise invoice' }))
    await waitFor(() => expect(h.fromEstimate).toHaveBeenCalledTimes(1))
    expect(h.fromEstimate.mock.calls[0]?.[1]).toEqual({ dueDate: DATES.C1 })
  })

  it('raises nothing while the date is on its way, and keeps a typed one when it arrives', async () => {
    const late = held()
    h.read.mockImplementation(async (id) => {
      await late.gate
      return answerFor(id)
    })
    const user = userEvent.setup()
    desk()
    await user.click(screen.getByRole('button', { name: 'Raise invoice' }))
    expect(h.fromEstimate).not.toHaveBeenCalled()
    fireEvent.change(due(), { target: { value: '2027-02-10' } })
    late.release()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Raise invoice' })).not.toHaveAttribute('aria-busy', 'true'))
    expect(due()).toHaveValue('2027-02-10')
    await user.click(screen.getByRole('button', { name: 'Raise invoice' }))
    await waitFor(() => expect(h.fromEstimate).toHaveBeenCalledTimes(1))
    expect(h.fromEstimate.mock.calls[0]?.[1]).toEqual({ dueDate: '2027-02-10' })
  })

  it('gives each billed customer their own date when one card bills two', async () => {
    const user = userEvent.setup()
    desk(ESTIMATE, { ...ESTIMATE, _id: 'E2', id: 'EST-2', cust: FAHAD, customerId: 'C2' }, { ...ESTIMATE, _id: 'E3', id: 'EST-3' })
    await waitFor(() => expect(screen.getByLabelText(`Due date · ${NOURA}`)).toHaveValue(DATES.C1!))
    await waitFor(() => expect(screen.getByLabelText(`Due date · ${FAHAD}`)).toHaveValue(DATES.C2!))

    await user.click(screen.getByRole('button', { name: `Raise invoice · ${FAHAD}` }))
    await waitFor(() => expect(h.fromEstimate).toHaveBeenCalledTimes(1))
    expect(h.fromEstimate.mock.calls[0]?.slice(0, 2)).toEqual(['E2', { dueDate: DATES.C2 }])

    await waitFor(() => expect(screen.getByRole('button', { name: `Raise invoice · ${NOURA}` })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: `Raise invoice · ${NOURA}` }))
    await waitFor(() => expect(h.fromEstimate).toHaveBeenCalledTimes(3))
    expect(h.fromEstimate.mock.calls.slice(1).map((call) => call.slice(0, 2))).toEqual([
      ['E1', { dueDate: DATES.C1 }],
      ['E3', { dueDate: DATES.C1 }],
    ])
  })

  it("asks for the organization's default when the estimate bills nobody on file", async () => {
    desk({ ...ESTIMATE, customerId: null })
    await waitFor(() => expect(due()).toHaveValue(DEFAULT))
    expect(h.read.mock.calls).toEqual([[undefined]])
  })

  it("asks for the estimate's customer, not the job card's, from the delivery screen", async () => {
    h.rows.jobs = [{ _id: 'J1', id: 'A1B2C3D4', cust: FAHAD, customerId: 'C2', stage: 'delivery' }]
    h.rows.estimates = [ESTIMATE]
    renderWithProviders(<WorkshopDelivery />, { role: 'owner', route: '/workshop-delivery?id=A1B2C3D4' })
    await waitFor(() => expect(screen.getByLabelText('Due date')).toHaveValue(DATES.C1!))
    expect(h.read.mock.calls).toEqual([['C1']])
  })
})

describe('the request', () => {
  it('names the customer only when there is one', async () => {
    const fetched = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(answerFor()))
    const api = createInvoiceDueDefaultApi('https://api.test/v1/')
    await api.read()
    await api.read('C1')
    expect(fetched.mock.calls.map(([url]) => String(url))).toEqual([
      'https://api.test/v1/invoices/default-due-date',
      'https://api.test/v1/invoices/default-due-date?customerId=C1',
    ])
    fetched.mockRestore()
  })
})
