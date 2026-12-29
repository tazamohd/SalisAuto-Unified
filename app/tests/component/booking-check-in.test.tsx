import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Language, RoleId } from '@contract'
import { RepositoryError } from '@/data/repository/types'
import { ReceptionQueue } from '@/screens/workshop-ops/ReceptionQueue'
import { arabic, renderWithProviders } from '../helpers/render'

/** WF2: a booking at the counter becomes its own job card. "Start check-in" on
 *  a booked ticket shows what the server copies, asks for the service and the
 *  priority, and serves the ticket with the card. No second card is asked for
 *  once there is one. */

const APPOINTMENT = '01JAPPT0000000000000000001'
const TICKET = '01JTICKET00000000000000001'
const CARD = { id: 'JC-WF2-1', _id: '01JCARD0000000000000000001', cust: 'Hind Al-Qarni', veh: 'Toyota RAV4 2023', stage: 'checkin' }

const today = new Date().toISOString().slice(0, 10)
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

const ticket = (over: Record<string, unknown> = {}) => ({
  id: TICKET,
  ticketNumber: 4,
  serviceDate: today,
  source: 'appointment',
  appointmentId: APPOINTMENT,
  appointmentTime: '9:00 AM',
  customerId: '01JCUST0000000000000000001',
  customerName: 'Hind Al-Qarni',
  phone: null,
  vehicleId: null,
  vehicleLabel: 'Toyota RAV4 2023',
  plate: 'ABJ 1188',
  reason: 'Brake inspection',
  status: 'called',
  arrivedAt: minutesAgo(10),
  calledAt: minutesAgo(5),
  servedAt: null,
  leftAt: null,
  jobCardId: null,
  position: null,
  waitedMinutes: 5,
  ...over,
})

const booking = (over: Record<string, unknown> = {}) => ({
  _id: APPOINTMENT,
  time: '9:00 AM',
  cust: 'Hind Al-Qarni',
  veh: 'Toyota RAV4 2023',
  vehicleBrand: 'Toyota',
  vehicleSeries: 'RAV4',
  vehicleYear: 2023,
  plate: 'ABJ 1188',
  svc: 'Oil change',
  status: 'confirmed',
  bay: 'Bay 1',
  tech: 'Omar Technician',
  scheduledDate: today,
  ...over,
})

const { floor, appointments, getBooking, listJobs } = vi.hoisted(() => ({
  floor: { queue: vi.fn(), displays: vi.fn(async () => ({ rows: [] })), moveTicket: vi.fn() },
  appointments: { openJobCard: vi.fn() },
  getBooking: vi.fn(),
  listJobs: vi.fn(),
}))
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    workshopFloorApi: floor,
    appointmentsApi: { ...actual.appointmentsApi, ...appointments },
    repository: {
      ...actual.repository,
      appointments: { ...actual.repository.appointments, get: getBooking },
      jobs: { ...actual.repository.jobs, list: listJobs },
    },
  }
})

const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 1, total: rows.length, totalPages: 1 } })

beforeEach(() => {
  vi.clearAllMocks()
  floor.queue.mockResolvedValue({
    serviceDate: today,
    generatedAt: minutesAgo(0),
    entries: [ticket()],
    expected: [],
    settled: [],
    requests: [],
    figures: { booked: 1, arrived: 1, expected: 0, late: 0, noShow: 0, requests: 0 },
  })
  floor.moveTicket.mockResolvedValue(ticket({ status: 'served', jobCardId: CARD._id }))
  appointments.openJobCard.mockResolvedValue(CARD)
  getBooking.mockResolvedValue(booking())
  listJobs.mockResolvedValue(page([]))
})

afterEach(() => vi.unstubAllGlobals())

/** A phone: every min-width query answers no. */
function onPhone() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: !query.includes('min-width'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
    onchange: null,
  }))
}

function Where() {
  const { pathname, search } = useLocation()
  return <output data-testid="where">{pathname + search}</output>
}

async function openDialog({ role = 'frontdesk', language = 'en' }: { role?: RoleId; language?: Language } = {}) {
  const say = language === 'ar' ? arabic : (source: string) => source
  renderWithProviders(
    <>
      <ReceptionQueue />
      <Where />
    </>,
    { role, language },
  )
  fireEvent.click(await screen.findByRole('button', { name: say('Start check-in') }))
  const dialog = await screen.findByRole('dialog')
  return { dialog, say }
}

describe('Start check-in on a booked ticket', () => {
  it('shows what is copied, asks only for the service and the priority, and opens the card at check-in', async () => {
    const { dialog } = await openDialog()
    const facts = await within(dialog).findByRole('region', { name: 'Copied from the booking' })
    for (const value of ['Hind Al-Qarni', 'Toyota RAV4 2023', '2023', 'ABJ 1188', 'Omar Technician']) {
      expect(within(facts).getByText(value)).toBeInTheDocument()
    }
    expect(within(dialog).queryAllByRole('textbox')).toEqual([])
    /* Guessed from the booking's own words. */
    expect(within(dialog).getByLabelText('Service')).toHaveValue('oil_change')
    fireEvent.change(within(dialog).getByLabelText('Service'), { target: { value: 'repair' } })
    fireEvent.change(within(dialog).getByLabelText('Priority'), { target: { value: 'high' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open Job Card' }))

    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(`/workshop-check-in?id=${CARD.id}`))
    expect(appointments.openJobCard).toHaveBeenCalledExactlyOnceWith(APPOINTMENT, { service: 'repair', priority: 'high' })
    expect(floor.moveTicket).toHaveBeenCalledExactlyOnceWith(TICKET, 'served', CARD._id)
  })

  it('says the card exists and links to it when the ticket fails, and pressing again opens no second card', async () => {
    floor.moveTicket.mockRejectedValueOnce(new RepositoryError('network', 'offline'))
    const { dialog } = await openDialog()
    await within(dialog).findByRole('region', { name: 'Copied from the booking' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open Job Card' }))

    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent('The job card was opened, but the ticket was not updated.')
    expect(alert).toHaveTextContent('The server could not be reached.')
    expect(within(alert).getByRole('link', { name: /JC-WF2-1/ })).toHaveAttribute('href', `/job-card-detail?id=${CARD.id}`)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Serve the ticket and continue' }))
    await waitFor(() => expect(floor.moveTicket).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/workshop-check-in'))
    expect(appointments.openJobCard).toHaveBeenCalledTimes(1)
  })

  it('uses the card a booking already has', async () => {
    listJobs.mockResolvedValue(page([{ ...CARD, stage: 'inspection' }]))
    const { dialog } = await openDialog()
    expect(await within(dialog).findByText('This booking already has a job card. A second one will not be made.')).toBeInTheDocument()
    expect(listJobs).toHaveBeenCalledWith(expect.objectContaining({ filter: { appointmentId: APPOINTMENT } }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Serve the ticket and continue' }))
    await waitFor(() => expect(floor.moveTicket).toHaveBeenCalledWith(TICKET, 'served', CARD._id))
    expect(appointments.openJobCard).not.toHaveBeenCalled()
  })

  it('finds the card another counter opened first when the server refuses a second', async () => {
    appointments.openJobCard.mockRejectedValue(new RepositoryError('conflict', 'This appointment already opened job card JC-WF2-1.'))
    listJobs.mockResolvedValueOnce(page([])).mockResolvedValue(page([CARD]))
    const { dialog } = await openDialog()
    await within(dialog).findByRole('region', { name: 'Copied from the booking' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open Job Card' }))
    expect(await within(dialog).findByRole('link', { name: /JC-WF2-1/ })).toBeInTheDocument()
    expect(floor.moveTicket).not.toHaveBeenCalled()
  })

  it('keeps the form and says why when the card is refused', async () => {
    appointments.openJobCard.mockRejectedValue(new RepositoryError('forbidden', 'no'))
    const { dialog } = await openDialog()
    await within(dialog).findByRole('region', { name: 'Copied from the booking' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open Job Card' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Your role cannot change this.')
    expect(within(dialog).getByRole('button', { name: 'Open Job Card' })).toBeEnabled()
    expect(floor.moveTicket).not.toHaveBeenCalled()
  })

  it('opens no card from a booking cancelled after the visitor arrived', async () => {
    getBooking.mockResolvedValue(booking({ status: 'cancelled' }))
    const { dialog } = await openDialog()
    expect(await within(dialog).findByText(/This booking was cancelled or marked a no-show/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Open Job Card' })).toBeDisabled()
  })

  it('tells a role that cannot open job cards why it has no button', async () => {
    renderWithProviders(<ReceptionQueue />, { role: 'callcenter' })
    expect(await screen.findByText(/Starting check-in needs permission to open job cards/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start check-in' })).toBeNull()
  })

  it('reads in Arabic on a phone, from the ticket to the open card', async () => {
    onPhone()
    const { dialog, say } = await openDialog({ language: 'ar' })
    const facts = await within(dialog).findByRole('region', { name: say('Copied from the booking') })
    expect(say('Copied from the booking')).toMatch(/[\u0600-\u06FF]/)
    expect(within(facts).getByText('ABJ 1188')).toHaveAttribute('dir', 'ltr')
    expect(document.querySelector('table')).toBeNull()
    floor.moveTicket.mockRejectedValueOnce(new RepositoryError('network', 'offline'))
    fireEvent.click(within(dialog).getByRole('button', { name: say('Open Job Card') }))
    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent(say('The job card was opened, but the ticket was not updated.'))
    expect(alert.textContent).not.toMatch(/ticket was not|server could/)
  })
})
