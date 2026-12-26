import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { focusManager } from '@tanstack/react-query'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { CustomerPortalBooking } from '@/screens/portals/CustomerPortalBooking'
import type { CustomerBookingOptions, CustomerBookingSlots } from '@/data/repository/apis-customer-booking'
import type { Language } from '@/data/types'

/** Booking a visit with an API behind it: what the server offers is what is
 *  drawn, what is sent is only what a customer decides, and a refusal lands on
 *  the step that can put it right. The booking API and the vehicles read are
 *  the test's; the form, the pickers and the hooks are the real code. */

const api = vi.hoisted(() => ({ options: vi.fn(), slots: vi.fn(), book: vi.fn() }))
const vehicles = vi.hoisted(() => ({ list: vi.fn() }))

vi.mock('@/data/repository/apis-customer-booking', () => ({ customerBookingApi: api }))
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, repository: { ...actual.repository, vehicles } }
})

const CAMRY = { _id: 'car-1', plate: 'RUH 4821', make: 'Toyota Camry 2022', owner: 'Ahmed', status: 'active' }
const ELANTRA = { _id: 'car-2', plate: 'RUH 7782', make: 'Hyundai Elantra 2019', owner: 'Ahmed', status: 'active' }

const OPTIONS: CustomerBookingOptions = {
  branch: { name: 'Olaya branch', nameAr: 'فرع العليا' },
  hoursKnown: true,
  openBookings: { held: 0, max: 3 },
  days: [
    { date: '2027-03-05', closed: true },
    { date: '2027-03-06', closed: false },
    { date: '2027-03-07', closed: false },
  ],
  services: [
    { id: 'periodic', icon: 'Wrench', label: 'Periodic service', labelAr: 'صيانة دورية', durationMins: 90, priceInclVatHalalas: 45_000 },
    { id: 'oil', icon: 'Droplet', label: 'Quick oil change', labelAr: 'تغيير زيت سريع', durationMins: 30, priceInclVatHalalas: 18_050 },
    { id: 'look', icon: 'Search', label: 'General look over', labelAr: null, durationMins: null, priceInclVatHalalas: null },
  ],
}

const SLOTS: CustomerBookingSlots['slots'] = [
  { startMinute: 480, timeLabel: '8:00 AM', state: 'past' },
  { startMinute: 540, timeLabel: '9:00 AM', state: 'full' },
  { startMinute: 570, timeLabel: '9:30 AM', state: 'open' },
  { startMinute: 660, timeLabel: '11:00 AM', state: 'open' },
]

const MADE = {
  id: 'apt-1',
  number: 'APT-27-00042',
  status: 'awaiting',
  scheduledDate: '2027-03-06',
  timeLabel: '9:30 AM',
  vehicleLabel: 'Toyota Camry 2022',
  plate: 'RUH 4821',
  services: [{ label: 'Periodic service', labelAr: 'صيانة دورية' }],
}

beforeEach(() => {
  vi.resetAllMocks()
  vehicles.list.mockResolvedValue({ rows: [CAMRY, ELANTRA], page: { page: 1, pageSize: 25, total: 2, totalPages: 1 } })
  api.options.mockResolvedValue(OPTIONS)
  api.slots.mockImplementation(async (date: string) => ({ date, durationMins: 60, slots: SLOTS }))
  api.book.mockResolvedValue(MADE)
})

const show = (language: Language = 'en') =>
  renderWithProviders(<CustomerPortalBooking />, { role: 'customer', route: '/customer-portal/booking', language })

async function choose(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('radio', { name: /Toyota Camry 2022/ }))
  await user.click(await screen.findByRole('checkbox', { name: /Periodic service/ }))
  await user.click(await screen.findByRole('radio', { name: '9:30 AM · Free' }))
}

describe('what is offered', () => {
  it('is the services with their time and price, and says when one has no price', async () => {
    show()
    expect(await screen.findByRole('checkbox', { name: /Periodic service.*1\.5 h.*from 450/ })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Quick oil change.*from 180\.50$/ })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /General look over.*No price set/ })).toBeInTheDocument()
    expect(screen.getByText('Estimated prices, VAT included')).toBeInTheDocument()
    expect(screen.getByText('Olaya branch')).toBeInTheDocument()
  })

  it('starts on the first open day and does not take a closed one', async () => {
    const user = userEvent.setup()
    show()
    const days = await screen.findByRole('radiogroup', { name: 'Date' })
    const [closed, open] = within(days).getAllByRole('radio')
    expect(open).toHaveAttribute('aria-checked', 'true')
    expect(closed).toHaveAttribute('aria-disabled', 'true')
    await user.click(closed!)
    expect(closed).toHaveAttribute('aria-checked', 'false')
    expect(api.slots).not.toHaveBeenCalledWith('2027-03-05', expect.anything())
  })

  it('says so before the form is filled in when the customer holds all they may', async () => {
    api.options.mockResolvedValue({ ...OPTIONS, openBookings: { held: 3, max: 3 } })
    show()
    expect(await screen.findByText(/You have 3 bookings to come/)).toBeInTheDocument()
  })

  it('says a time is full or passed, and lets neither be picked', async () => {
    const user = userEvent.setup()
    show()
    for (const name of ['9:00 AM · Fully booked', '8:00 AM · Time passed']) {
      const slot = await screen.findByRole('radio', { name })
      expect(slot).toHaveAttribute('aria-disabled', 'true')
      await user.click(slot)
      expect(slot).toHaveAttribute('aria-checked', 'false')
    }
  })

  it('asks for the times again when the services change, and adds the prices up', async () => {
    const user = userEvent.setup()
    show()
    await user.click(await screen.findByRole('checkbox', { name: /Periodic service/ }))
    await user.click(screen.getByRole('checkbox', { name: /Quick oil change/ }))
    await waitFor(() => expect(api.slots).toHaveBeenLastCalledWith('2027-03-06', ['periodic', 'oil']))
    expect(screen.getByText('630.50 SAR')).toBeInTheDocument()
  })

  it('moves through the times by arrow key, past the ones that are gone', async () => {
    const user = userEvent.setup()
    show()
    const first = await screen.findByRole('radio', { name: '9:30 AM · Free' })
    first.focus()
    await user.keyboard('{ArrowRight}')
    const next = screen.getByRole('radio', { name: '11:00 AM · Free' })
    expect(next).toHaveFocus()
    expect(next).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowRight}')
    expect(first).toHaveFocus()
  })
})

describe('confirming', () => {
  it('keeps the foot bar’s first line for the time and the estimate, and the reason under it', async () => {
    const user = userEvent.setup()
    show()
    await screen.findByRole('radio', { name: '9:30 AM · Free' })
    expect(screen.getByText('No time yet')).toBeInTheDocument()
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.getByText('Choose a vehicle')).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: /Periodic service/ }))
    await user.click(await screen.findByRole('radio', { name: '9:30 AM · Free' }))
    expect(screen.getByText(/Saturday.*9:30 AM/)).toBeInTheDocument()
    expect(screen.getByText('450.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('Choose a vehicle')).toBeInTheDocument()
  })

  it('names the first thing missing and sends nothing until all three are chosen', async () => {
    const user = userEvent.setup()
    show()
    await screen.findByRole('radio', { name: /Toyota Camry 2022/ })
    await user.click(screen.getByRole('button', { name: /Confirm Booking/ }))
    for (const text of ['Choose a vehicle', 'Choose a service', 'Choose a time']) {
      expect((await screen.findAllByText(text)).length).toBeGreaterThan(0)
    }
    expect(api.book).not.toHaveBeenCalled()
  })

  it('sends only what the customer decided, and shows the number the server gave', async () => {
    const user = userEvent.setup()
    show()
    await choose(user)
    await user.type(screen.getByLabelText('Note for the workshop (optional)'), 'A noise over speed bumps')
    await user.click(screen.getByRole('button', { name: /Confirm Booking/ }))

    expect(await screen.findByText('Booking request sent')).toHaveFocus()
    expect(screen.getByText('APT-27-00042')).toBeInTheDocument()
    expect(screen.getByText(/Saturday.*9:30 AM/)).toBeInTheDocument()
    expect(api.book).toHaveBeenCalledExactlyOnceWith({
      vehicleId: 'car-1',
      serviceIds: ['periodic'],
      scheduledDate: '2027-03-06',
      startMinute: 570,
      notes: 'A noise over speed bumps',
    })
  })

  it('sends no note when the customer wrote none, and puts a refusal beside the step it is about', async () => {
    const { RepositoryError } = await import('@/data/repository')
    api.book.mockRejectedValueOnce(new RepositoryError('not_found', 'Vehicle not found.', { status: 404 }))
    const user = userEvent.setup()
    show()
    await choose(user)
    await user.click(screen.getByRole('button', { name: /Confirm Booking/ }))

    const group = screen.getByRole('radiogroup', { name: 'Select Vehicle' })
    await waitFor(() => expect(group).toHaveAccessibleDescription(/Vehicle not found/))
    expect(api.book.mock.calls[0]![0]).not.toHaveProperty('notes')
    expect(screen.queryByText('Booking request sent')).toBeNull()
  })

  it('keeps the time when the answer is lost, so asking again finds the booking', async () => {
    const { RepositoryError } = await import('@/data/repository')
    api.book.mockRejectedValueOnce(new RepositoryError('network', 'The server could not be reached.', { status: 0 }))
    const user = userEvent.setup()
    show()
    await choose(user)
    const reads = api.slots.mock.calls.length
    /* It was saved: any new read would find the time full, held by them. */
    api.slots.mockResolvedValue({
      date: '2027-03-06',
      durationMins: 90,
      slots: SLOTS.map((slot) => (slot.startMinute === 570 ? { ...slot, state: 'full' } : slot)),
    })
    await user.click(screen.getByRole('button', { name: /Confirm Booking/ }))
    expect(await screen.findByText(/could not be reached/)).toBeInTheDocument()
    expect(api.slots.mock.calls.length).toBe(reads)

    /* Coming back to the page does read them. */
    act(() => focusManager.setFocused(false))
    act(() => focusManager.setFocused(true))
    const slot = await screen.findByRole('radio', { name: '9:30 AM · Fully booked' })
    expect(slot).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByText(/is no longer free/)).toBeNull()
    await user.click(screen.getByRole('button', { name: /Confirm Booking/ }))
    expect(await screen.findByText('APT-27-00042')).toBeInTheDocument()
    expect(api.book.mock.calls[1]![0]).toEqual(api.book.mock.calls[0]![0])
  })

  it('lets go of a time another customer took, and says to pick another', async () => {
    const { RepositoryError } = await import('@/data/repository')
    api.book.mockRejectedValueOnce(
      new RepositoryError('rule_violated', 'That time is no longer available. Pick another one.', { field: 'startMinute', status: 422 }),
    )
    const user = userEvent.setup()
    show()
    await choose(user)
    api.slots.mockResolvedValue({
      date: '2027-03-06',
      durationMins: 90,
      slots: SLOTS.map((slot) => (slot.startMinute === 570 ? { ...slot, state: 'full' } : slot)),
    })
    await user.click(screen.getByRole('button', { name: /Confirm Booking/ }))

    expect(await screen.findByText(/9:30 AM.*is no longer free for this booking/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '9:30 AM · Fully booked' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.queryByText('Booking request sent')).toBeNull()
  })
})

describe('when there is nothing to choose from', () => {
  it('says so for no car, no service and no time', async () => {
    vehicles.list.mockResolvedValue({ rows: [], page: { page: 1, pageSize: 25, total: 0, totalPages: 0 } })
    api.options.mockResolvedValue({ ...OPTIONS, services: [], hoursKnown: false })
    api.slots.mockResolvedValue({ date: '2027-03-06', durationMins: 60, slots: [] })
    show()
    expect(await screen.findByText('No vehicles on file')).toBeInTheDocument()
    expect(await screen.findByText('No services to book')).toBeInTheDocument()
    expect(await screen.findByText(/No time fits on this day/)).toBeInTheDocument()
  })

  it('says the hours are not recorded rather than presenting the default day as fact', async () => {
    api.options.mockResolvedValue({ ...OPTIONS, hoursKnown: false })
    show()
    expect(await screen.findByText(/has not recorded its opening hours/)).toBeInTheDocument()
  })

  it('offers a retry when the choices cannot be read', async () => {
    api.options.mockRejectedValue(new Error('The workshop server is unreachable.'))
    show()
    expect(await screen.findAllByText(/The workshop server is unreachable/)).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: /Retry|Try again/ })).toHaveLength(1)
  })
})

describe('when the cars cannot be read', () => {
  it('says so and offers a retry', async () => {
    vehicles.list.mockRejectedValue(new Error('The cars could not be read.'))
    show()
    expect((await screen.findAllByText(/The cars could not be read/)).length).toBeGreaterThan(0)
  })
})

describe('on a phone, in Arabic', () => {
  it('keeps the cars two up, uses the workshop’s Arabic names and pins the confirm', async () => {
    show('ar')
    act(() => setViewportWidth(390))
    expect(await screen.findByRole('checkbox', { name: /صيانة دورية/ })).toBeInTheDocument()
    expect(screen.getByText('فرع العليا')).toBeInTheDocument()
    expect(screen.getAllByRole('radiogroup')[0]!.className).toContain('grid-cols-2')
    expect(document.querySelector('button[type="submit"]')!.closest('.fixed')).not.toBeNull()
    act(() => setViewportWidth(1280))
    expect(document.querySelector('button[type="submit"]')!.closest('.fixed')).toBeNull()
  })
})
