import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { CustomerNotes, CustomerProfile } from '@contract'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** The customer profile with a server behind it (BOARD-012): what
 *  `GET /customer-register/:id` adds, and who the page's actions are for. The
 *  rest of the page is `crm-detail-screens.test.tsx`. */
const CUSTOMER = '01JAAAAAAAAAAAAAAAAAAAAAC1'
const ELANTRA = '01JAAAAAAAAAAAAAAAAAAAAAV1'
const CAMRY = '01JAAAAAAAAAAAAAAAAAAAAAV2'

const h = vi.hoisted(() => ({
  collections: {} as Record<string, Record<string, unknown>[]>,
  profile: null as unknown,
  sent: [] as string[],
  sendFails: false,
  notes: { customerId: '', total: 0, rows: [] } as CustomerNotes,
  noteFails: false,
  created: [] as { key: string; input: Record<string, unknown> }[],
}))

vi.mock('@/data/repository/apis-customer-register', () => ({
  customerRegisterApi: {
    async profile() {
      if (h.profile instanceof Error) throw h.profile
      return h.profile
    },
    async notes() {
      return h.notes
    },
    async addNote(_id: string, body: string) {
      if (h.noteFails) throw new Error('Offline')
      const row = { id: `N${h.notes.total}`, body, authorName: 'Sara Al-Harbi', createdAt: '2026-12-20T09:00:00.000Z' }
      h.notes = { ...h.notes, total: h.notes.total + 1, rows: [row, ...h.notes.rows] }
      return h.notes
    },
    async sendReminder(id: string) {
      if (h.sendFails) throw new Error('No provider')
      h.sent.push(id)
      return {}
    },
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      const rows = h.collections[key] ?? []
      return { rows, page: { page: 1, pageSize: 100, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = (h.collections[key] ?? []).find((candidate) => candidate._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'Not found')
      return row
    },
    async create(input: Record<string, unknown>) {
      h.created.push({ key, input })
      return { ...input, _id: 'NEW', id: 'NEW' }
    },
  })
  return { ...actual, isLive: true, repository: new Proxy({}, { get: (_t, key: string) => collection(key) }) }
})

const { CustomerDetail } = await import('@/screens/registry/CustomerDetail')

const PROFILE: CustomerProfile = {
  loyaltyTier: 'Platinum',
  visits: 311,
  averageInvoiceHalalas: 134_732,
  balanceHalalas: 154_675,
  vehicles: [
    {
      id: ELANTRA,
      inShop: false,
      reminder: { id: 'R1', serviceType: 'Major service', dueKm: 85_000, dueDate: null, kmLeft: 600, due: false },
    },
    { id: CAMRY, inShop: true, reminder: null },
  ],
  declined: [
    { id: 'D1', description: 'Rear discs', vehicleLabel: 'Toyota Camry', valueHalalas: 42_000, declinedAt: '2026-12-01T09:00:00.000Z', estimateId: 'E1' },
  ],
  reviews: [{ id: 'F1', rating: 5, comment: 'Quick and clear', createdAt: '2026-11-01T09:00:00.000Z' }],
  contact: { language: 'ar', channels: ['whatsapp'] },
  marketing: [
    { channel: 'email', granted: null, decidedAt: null },
    { channel: 'sms', granted: false, decidedAt: '2026-10-05T09:00:00.000Z' },
    { channel: 'whatsapp', granted: true, decidedAt: '2026-09-02T09:00:00.000Z' },
  ],
  messaging: { configured: true, mock: false },
}
const due = (over: Partial<CustomerProfile> = {}): CustomerProfile => ({
  ...PROFILE,
  vehicles: [
    PROFILE.vehicles![0]!,
    { id: CAMRY, inShop: true, reminder: { id: 'R2', serviceType: 'Oil change', dueKm: null, dueDate: '2026-12-01', kmLeft: null, due: true } },
  ],
  ...over,
})

const open = (role: 'owner' | 'technician' | 'accountant' = 'owner') =>
  renderWithProviders(<CustomerDetail />, { role, route: `/customer-detail?id=${CUSTOMER}` })

beforeEach(() => {
  h.profile = PROFILE
  h.sent = []
  h.sendFails = false
  h.notes = { customerId: CUSTOMER, total: 0, rows: [] }
  h.noteFails = false
  h.created = []
  h.collections = {
    customers: [{ _id: CUSTOMER, name: 'Ahmed Al-Rashid', phone: '+966 55 482 1190', type: 'individual', totalSpentHalalas: 1_482_050 }],
    vehicles: [
      { _id: ELANTRA, plate: 'RUH 7782', make: 'Hyundai Elantra', owner: 'Ahmed Al-Rashid', customerId: CUSTOMER, mileage: '84,400 km', status: 'active' },
      { _id: CAMRY, plate: 'RUH 4821', make: 'Toyota Camry', owner: 'Ahmed Al-Rashid', customerId: CUSTOMER, mileage: '48,200 km', status: 'active' },
    ],
  }
  act(() => setViewportWidth(1280))
})

describe('CustomerDetail — what the server adds', () => {
  it('shows the tier and the figures over every record, not over the rows on the page', async () => {
    open()
    expect(await screen.findByText('Platinum')).toBeInTheDocument()
    const summary = screen.getByRole('region', { name: 'Summary' })
    expect(summary).toHaveTextContent('311')
    expect(summary).toHaveTextContent('1,347.32')
    expect(summary).toHaveTextContent('1,546.75')
  })

  it('opens the invoices from the balance', async () => {
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Show invoices' }))
    expect(screen.getByRole('tab', { name: 'Invoices' })).toHaveAttribute('aria-selected', 'true')
  })

  it('lists declined work and ratings in the activity', async () => {
    open()
    expect(await screen.findByText('Rear discs')).toBeInTheDocument()
    expect(screen.getByText('Quick and clear')).toBeInTheDocument()
    expect(screen.getByText('5/5')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View' })).toHaveAttribute('href', '/estimate-detail?id=E1')
  })

  it('says which car is in the shop and which has a service soon', async () => {
    open()
    const elantra = (await screen.findByText('Service soon', { selector: 'li *' })).closest('li')!
    expect(elantra).toHaveTextContent('RUH 7782')
    expect(screen.getByText('In shop').closest('li')).toHaveTextContent('RUH 4821')
  })

  it('leaves unknown what this person may not read', async () => {
    h.profile = { ...PROFILE, loyaltyTier: null, visits: null, averageInvoiceHalalas: null, balanceHalalas: null, declined: null, reviews: null }
    open('technician')
    const summary = await screen.findByRole('region', { name: 'Summary' })
    await waitFor(() => expect(within(summary).getAllByText('—')).toHaveLength(3))
    expect(screen.queryByText('Rear discs')).toBeNull()
  })
})

describe('CustomerDetail — how they asked to be contacted', () => {
  it('says it on the card and in the consent panel, with nothing to switch', async () => {
    open()
    expect(await screen.findByText('Contact preference: WhatsApp · Arabic')).toBeInTheDocument()
    const panel = screen.getByRole('heading', { name: 'Consent' }).parentElement!
    expect(within(panel).getByText('Service updates').parentElement).toHaveTextContent('WhatsApp')
    const row = (channel: string) => within(panel).getByText(channel, { selector: 'li *' }).closest('li')!
    expect(row('WhatsApp')).toHaveTextContent('Agreed')
    expect(row('SMS')).toHaveTextContent('Consent withdrawn')
    expect(row('Email')).toHaveTextContent('No decision yet')
    expect(within(panel).queryByRole('switch')).toBeNull()
    expect(within(panel).queryByRole('button')).toBeNull()
  })

  it('says it on a phone too', async () => {
    act(() => setViewportWidth(390))
    open()
    expect(await screen.findByText('Contact preference: WhatsApp · Arabic')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Consent' })).toBeInTheDocument()
  })

  it('says no channel was chosen, and nothing at all where it cannot be read', async () => {
    h.profile = { ...PROFILE, contact: { language: null, channels: [] } }
    const { unmount } = open()
    expect(await screen.findByText('No channel chosen')).toBeInTheDocument()
    expect(screen.queryByText(/Contact preference/)).toBeNull()
    unmount()
    h.profile = { ...PROFILE, contact: null }
    open('technician')
    expect(await screen.findByRole('heading', { name: 'Consent' })).toBeInTheDocument()
    expect(screen.queryByText('Service updates')).toBeNull()
  })
})

describe('CustomerDetail — staff notes', () => {
  const notesTab = async () => userEvent.click(await screen.findByRole('tab', { name: 'Notes' }))

  it('adds a note and shows it with its author', async () => {
    open()
    await notesTab()
    expect(await screen.findByText('No notes yet')).toBeInTheDocument()
    const box = screen.getByRole('textbox', { name: 'New note' })
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Write a note first.')
    await userEvent.type(box, 'Prefers a call after 4')
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }))
    const note = (await screen.findByText('Prefers a call after 4', { selector: 'p' })).closest('li')!
    expect(note).toHaveTextContent('Sara Al-Harbi')
    expect(box).toHaveValue('')
  })

  it('keeps the text when it could not be saved', async () => {
    h.noteFails = true
    open()
    await notesTab()
    const box = await screen.findByRole('textbox', { name: 'New note' })
    await userEvent.type(box, 'Bring the spare key')
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Offline')
    expect(box).toHaveValue('Bring the spare key')
  })

  it('lets a role that may not change customers read, and not write', async () => {
    h.notes = {
      customerId: CUSTOMER,
      total: 120,
      rows: [{ id: 'N1', body: 'Pays by transfer', authorName: null, createdAt: '2026-12-20T09:00:00.000Z' }],
    }
    open('accountant')
    await notesTab()
    expect(await screen.findByText('Pays by transfer')).toBeInTheDocument()
    expect(screen.getByText('Showing the newest 1 of 120 notes.')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'New note' })).toBeNull()
  })
})

describe('CustomerDetail — the service suggestion', () => {
  it('names the nearest service and says it cannot be sent yet', async () => {
    open()
    const card = (await screen.findByText('Suggestion only')).parentElement!
    expect(card).toHaveTextContent('Hyundai Elantra')
    expect(card).toHaveTextContent('85,000 km')
    expect(card).toHaveTextContent('600 km')
    expect(card).toHaveTextContent('once the service is due')
    expect(screen.queryByRole('button', { name: 'Send reminder by text' })).toBeNull()
  })

  it('puts a due service first and sends its reminder', async () => {
    h.profile = due()
    open()
    const card = (await screen.findByText('Suggestion only')).parentElement!
    expect(card).toHaveTextContent('Toyota Camry')
    await userEvent.click(within(card).getByRole('button', { name: 'Send reminder by text' }))
    await waitFor(() => expect(h.sent).toEqual(['R2']))
    expect(await screen.findByText('Reminder sent')).toBeInTheDocument()
  })

  it('says so when the reminder did not go', async () => {
    h.profile = due()
    h.sendFails = true
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Send reminder by text' }))
    expect(await screen.findByText('The reminder was not sent')).toBeInTheDocument()
    expect(screen.queryByText('Reminder sent')).toBeNull()
  })

  it('offers no send without a provider, or to a role that may not change vehicles', async () => {
    h.profile = due({ messaging: { configured: false, mock: false } })
    const { unmount } = open()
    expect(await screen.findByText(/Text messages are not set up/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send reminder by text' })).toBeNull()
    unmount()
    h.profile = due()
    open('accountant')
    await screen.findByText('Suggestion only')
    expect(screen.queryByRole('button', { name: 'Send reminder by text' })).toBeNull()
  })
})

describe('CustomerDetail — actions for this customer', () => {
  it('opens a WhatsApp chat with their mobile, and offers none for a landline', async () => {
    const { unmount } = open()
    expect(await screen.findByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', 'https://wa.me/966554821190')
    unmount()
    h.collections.customers![0]!.phone = '+966 11 460 2200'
    open()
    await screen.findByRole('link', { name: 'Call' })
    expect(screen.queryByRole('link', { name: 'WhatsApp' })).toBeNull()
  })

  it('opens a job card already in their name', async () => {
    open()
    await userEvent.click(await screen.findByRole('button', { name: /New job card/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('textbox', { name: /^Customer/ })).toHaveValue('Ahmed Al-Rashid')
  })

  it('adds a vehicle as theirs', async () => {
    open()
    await userEvent.click(await screen.findByRole('button', { name: /Add vehicle/ }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText(/Plate/), 'RUH 9001')
    await userEvent.type(within(dialog).getByLabelText(/Make & Model/), 'Kia Sportage')
    await userEvent.click(within(dialog).getAllByRole('button', { name: 'Add Vehicle' })[0]!)
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ key: 'vehicles', input: { customerId: CUSTOMER, ownerName: 'Ahmed Al-Rashid' } })
  })

  it('puts the suggestion before the vehicles on a phone', async () => {
    act(() => setViewportWidth(390))
    open()
    const suggestion = await screen.findByText('Suggestion only')
    const vehicles = screen.getByRole('heading', { name: /Vehicles/ })
    expect(suggestion.compareDocumentPosition(vehicles) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toBeInTheDocument()
  })
})
