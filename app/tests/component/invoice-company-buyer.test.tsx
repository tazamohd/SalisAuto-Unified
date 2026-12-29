import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { Route, Routes } from 'react-router'
import { InvoiceCreate } from '@/screens/finance/InvoiceCreate'
import { InvoiceDetail } from '@/screens/finance/InvoiceDetail'
import { Invoices } from '@/screens/finance/Invoices'
import { DeliveryBilling } from '@/screens/workshop/DeliveryBilling'
import { RepositoryError, type InvoiceRow } from '@/data/repository'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** ZATCA-2: a company customer's invoice carries the VAT number and national
 *  address it needs to be issued. The new-invoice form starts from the
 *  customer's record, a draft's page corrects them, and a refusal for a missing
 *  address leads to those fields from wherever the invoice was issued. */

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  buyer: vi.fn(),
  created: [] as Record<string, unknown>[],
  update: vi.fn(),
  issue: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => {
    const rows = () => h.rows[key] ?? []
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
        h.created.push(input)
        return { ...input, _id: 'NEW-1', id: 'INV-NEW', status: 'draft' }
      },
    }
  }
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
    invoiceBuyerDefaultApi: { read: h.buyer },
  } as unknown as typeof import('@/data/repository')
})

vi.mock('@/screens/finance/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/finance/api')>()),
  updateInvoice: h.update,
  issueInvoice: h.issue,
}))

const VAT = '311111111100003'
const OTHER_VAT = '322222222200003'
const ADDRESS = { street: 'Test Street', buildingNumber: '7788', district: 'Test District', city: 'Riyadh', postalCode: '12611' }
const RECORD = { buyerVatNumber: VAT, ...ADDRESS, additionalNumber: null }
const NO_RECORD = Object.fromEntries(Object.keys(RECORD).map((key) => [key, null]))
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

const DRAFT = {
  _id: 'ROW-1',
  id: 'INV-DRAFT',
  cust: 'Test Company',
  customerId: 'C1',
  due: inDays(20),
  dueDate: inDays(20),
  status: 'draft',
  subtotalHalalas: 20_000,
  taxHalalas: 3_000,
  totalHalalas: 23_000,
  paidHalalas: 0,
  balanceHalalas: 23_000,
  buyerVatNumber: VAT,
  buyerAddress: null,
}
const MISSING = new RepositoryError('rule_violated', 'needs the address', { status: 422, field: 'buyerAddress' })

beforeEach(() => {
  h.rows = {
    customers: [
      { _id: 'C1', name: 'Test Company', phone: '+966500000001' },
      { _id: 'C2', name: 'Test Person', phone: '+966500000002' },
    ],
    invoices: [{ ...DRAFT }],
  }
  h.created = []
  h.buyer.mockReset().mockImplementation(async (id: string) => (id === 'C1' ? RECORD : NO_RECORD))
  h.update.mockReset().mockResolvedValue({})
  h.issue.mockReset().mockRejectedValue(MISSING)
})

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } })

describe('the new-invoice form', () => {
  const vat = () => screen.getByLabelText('VAT registration')

  async function open(customer: string) {
    renderWithProviders(<InvoiceCreate />, { role: 'frontdesk' })
    type(await screen.findByLabelText(/Customer/), customer)
    type(screen.getByLabelText('Description'), 'Front brake pads')
    type(screen.getByLabelText('Unit Price'), '310')
    type(screen.getByLabelText(/Due date/), inDays(20))
  }
  async function save() {
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }))
    await waitFor(() => expect(h.created).toHaveLength(1))
    return h.created[0]!
  }

  it('shows the company’s own details, and leaves the filling to the server when nobody typed', async () => {
    await open('Test Company')
    await waitFor(() => expect(vat()).toHaveValue(VAT))
    expect(screen.getByLabelText('Street')).toHaveValue('Test Street')
    expect(screen.getByLabelText('Postal code')).toHaveValue('12611')
    const sent = await save()
    expect(sent).toMatchObject({ customerId: 'C1' })
    expect(sent).not.toHaveProperty('buyerVatNumber')
    expect(sent).not.toHaveProperty('buyerAddress')
  })

  it('sends the whole buyer as shown once a field is changed', async () => {
    await open('Test Company')
    await waitFor(() => expect(vat()).toHaveValue(VAT))
    type(screen.getByLabelText('Street'), 'Another Street')
    expect(await save()).toMatchObject({ buyerVatNumber: VAT, buyerAddress: { ...ADDRESS, street: 'Another Street', country: 'SA' } })
  })

  it('says the invoice has no company buyer when the VAT number is cleared', async () => {
    await open('Test Company')
    await waitFor(() => expect(vat()).toHaveValue(VAT))
    type(vat(), '')
    expect(screen.queryByLabelText('Street')).toBeNull()
    expect(await save()).toMatchObject({ buyerVatNumber: null, buyerAddress: null })
  })

  it('asks a person for no address, and drops a company’s details when the customer changes', async () => {
    await open('Test Company')
    await waitFor(() => expect(vat()).toHaveValue(VAT))
    type(vat(), OTHER_VAT)
    type(screen.getByLabelText(/Customer/), 'Test Person')
    await waitFor(() => expect(vat()).toHaveValue(''))
    expect(screen.queryByLabelText('Street')).toBeNull()
    expect(await save()).not.toHaveProperty('buyerVatNumber')
  })

  it('refuses a half-typed address, but not a record that is incomplete', async () => {
    h.buyer.mockResolvedValue({ ...RECORD, postalCode: null })
    await open('Test Company')
    await waitFor(() => expect(vat()).toHaveValue(VAT))
    type(screen.getByLabelText('City'), 'Jeddah')
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }))
    expect(await screen.findByText('A postal code is 5 digits.')).toBeInTheDocument()
    expect(h.created).toHaveLength(0)
  })

  it('saves over an incomplete record nobody touched', async () => {
    h.buyer.mockResolvedValue({ ...RECORD, postalCode: null })
    await open('Test Company')
    await waitFor(() => expect(vat()).toHaveValue(VAT))
    expect(await save()).not.toHaveProperty('buyerAddress')
  })

  it('shows the address fields in Arabic on a phone', async () => {
    setViewportWidth(390)
    renderWithProviders(<InvoiceCreate />, { role: 'frontdesk', language: 'ar' })
    type(await screen.findByLabelText(new RegExp(arabic('Customer'))), 'Test Company')
    expect(await screen.findByLabelText(arabic('Street'))).toHaveValue('Test Street')
    expect(screen.getByRole('group', { name: arabic('Buyer’s national address') })).toBeInTheDocument()
  })
})

describe('a draft’s page', () => {
  const EDIT = 'Edit the buyer’s details'
  const open = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
    renderWithProviders(<InvoiceDetail />, { role: 'accountant', route: '/invoice-detail?id=ROW-1', ...options })

  it('starts from what the customer has on record and saves a whole address', async () => {
    h.buyer.mockResolvedValue({ ...RECORD, postalCode: null })
    open()
    expect(await screen.findByText('No national address on this invoice.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: EDIT }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByLabelText('Street')).toHaveValue('Test Street'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('A postal code is 5 digits.')).toBeInTheDocument()
    expect(h.update).not.toHaveBeenCalled()

    type(within(dialog).getByLabelText('Postal code'), '12611')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(h.update).toHaveBeenCalledWith('ROW-1', { buyerVatNumber: VAT, buyerAddress: { ...ADDRESS, country: 'SA' } }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  const REASON = { en: 'Only a draft can be edited.', ar: 'يمكن تعديل المسودة فقط.' }
  it('keeps the dialog and says why when the server refuses', async () => {
    h.update.mockRejectedValue(new RepositoryError('rule_violated', REASON.en, { status: 422, messages: REASON }))
    open({ route: '/invoice-detail?id=ROW-1&edit=buyer' })
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByLabelText('Street')).toHaveValue('Test Street'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText(/Only a draft can be edited/)).toBeInTheDocument()
  })

  it('offers no editing without invoices:e, or once issued', async () => {
    const first = open({ role: 'advisor' })
    expect(await screen.findByText(VAT)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: EDIT })).toBeNull()
    first.unmount()

    h.rows.invoices = [{ ...DRAFT, status: 'unpaid', buyerAddress: { ...ADDRESS, country: 'SA' } }]
    open({ route: '/invoice-detail?id=ROW-1&edit=buyer' })
    expect(await screen.findByText('Test Street')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: EDIT })).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('edits in Arabic on a phone', async () => {
    setViewportWidth(390)
    open({ language: 'ar' })
    fireEvent.click(await screen.findByRole('button', { name: arabic(EDIT) }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText(arabic('Postal code'))).toBeInTheDocument()
    expect(dialog).toHaveTextContent(arabic('Leave the VAT number empty for an individual.'))
  })
})

describe('issuing refused because the address is missing', () => {
  const TITLE = 'The buyer’s address is missing'
  const pages = (first: ReactNode) => (
    <Routes>
      <Route path="/start" element={first} />
      <Route path="/invoice-detail" element={<InvoiceDetail />} />
    </Routes>
  )
  const desk = <DeliveryBilling invoices={[DRAFT as unknown as InvoiceRow]} estimates={[]} />

  it.each([
    ['the register', '/start', <Invoices key="r" />, 'Issue'],
    ['the invoice page', '/invoice-detail?id=ROW-1', null, /^Issue/],
    ['the delivery desk', '/start', desk, 'Issue invoice'],
  ] as const)('says so from %s, once, and leads to the fields', async (name, route, first, button) => {
    renderWithProviders(pages(first), { role: 'owner', route })
    fireEvent.click(await screen.findByRole('button', { name: button }))
    if (name !== 'the delivery desk') {
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Issue invoice' }))
    }
    const dialog = await screen.findByRole('dialog', { name: new RegExp(TITLE) })
    expect(dialog).toHaveTextContent('INV-DRAFT')
    expect(screen.queryByText('needs the address')).toBeNull()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Add the address' }))
    const editor = await screen.findByRole('dialog', { name: /Buyer’s VAT number and address/ })
    expect(within(editor).getByLabelText('Postal code')).toBeInTheDocument()
  })

  it('says so from the new-invoice form, which keeps the saved draft', async () => {
    renderWithProviders(pages(<InvoiceCreate />), { role: 'accountant', route: '/start' })
    type(await screen.findByLabelText(/Customer/), 'Test Company')
    type(screen.getByLabelText('Description'), 'Front brake pads')
    type(screen.getByLabelText('Unit Price'), '310')
    type(screen.getByLabelText(/Due date/), inDays(20))
    fireEvent.click(screen.getByRole('button', { name: 'Send Invoice' }))
    const dialog = await screen.findByRole('dialog', { name: new RegExp(TITLE) })
    expect(dialog).toHaveTextContent('INV-NEW')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Not now' }))
    expect(await screen.findByRole('button', { name: 'Issue Invoice' })).toBeInTheDocument()
    expect(h.created).toHaveLength(1)
  })

  it('says so in Arabic on a phone, from the delivery desk', async () => {
    setViewportWidth(390)
    renderWithProviders(pages(desk), { role: 'owner', route: '/start', language: 'ar' })
    fireEvent.click(await screen.findByRole('button', { name: arabic('Issue invoice') }))
    const dialog = await screen.findByRole('dialog', { name: new RegExp(arabic(TITLE)) })
    expect(within(dialog).getByRole('button', { name: arabic('Add the address') })).toBeInTheDocument()
  })
})
