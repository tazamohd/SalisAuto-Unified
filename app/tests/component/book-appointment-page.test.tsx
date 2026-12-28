import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { RepositoryError, repository, type CollectionKey } from '@/data/repository'
import { fixtureRows } from '@/data/repository/mock'
import { addDays, weekdayOf } from '@/screens/workshop/booking-availability'
import { labelOfMinute } from '@/screens/workshop/schedule'
import { workshopToday } from '@/lib/workshopTimeZone'
import { arrange } from '../helpers/fixture-arrange'
import { renderWithProviders } from '../helpers/render'

/** The booking page against a workshop with hours, saved vehicles and a
 *  reminder list (BookAppointment.dc.html, BOARD-042). */

const live = vi.hoisted(() => ({
  settings: { effective: vi.fn() },
  appointments: { createSeries: vi.fn() },
  reminders: { schedule: vi.fn(), list: vi.fn(), send: vi.fn() },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return { ...mod, orgSettingsApi: live.settings, isLive: true, appointmentsApi: live.appointments, remindersApi: live.reminders }
})

const today = workshopToday()
/** The day in the strip the bookings below are on: never today, whose early
 *  times may have passed. */
const DAY = addDays(today, 2)
const CLOSED = addDays(today, 4)

const CUSTOMER = { _id: 'CUS1', _version: 1, name: 'Sultan Al-Harbi', phone: '+966 55 913 4470', vehicles: 1, spent: '0.00', last: '', type: 'individual' }
const TUCSON = {
  _id: 'VEH1', _version: 1, plate: 'RUH 3417', make: 'Hyundai Tucson 2021', owner: 'Sultan Al-Harbi', mileage: '61,400 km',
  last: '', status: 'active', vin: null, vehicleBrand: 'Hyundai', vehicleSeries: 'Tucson', vehicleModel: null, vehicleYear: 2021,
}
const bay = (code: string, over = {}) => ({ _id: code, id: code, code, name: code, nameAr: null, kind: 'general', status: 'active', ...over })
const service = (label: string, over = {}) => ({ _version: 1, icon: 'Wrench', label, labelAr: null, durationMins: null, priceHalalas: null, ...over })
const OIL = service('Oil', { labelAr: 'زيت', durationMins: 45, priceHalalas: 18000 })
const BRAKES = service('Brakes', { durationMins: 90, priceHalalas: 27050 })
/** Neither timed nor priced. */
const LOOK = service('A look')
const booked = (over: object) => ({
  _id: Math.random().toString(36), time: '9:00 AM', startMinute: 540, mins: 60, cust: 'Someone', veh: 'Car', plate: 'ABC 1', svc: 'Repair',
  status: 'confirmed', tech: '', technicianId: null, scheduledDate: DAY, ...over,
})

/** The id the fixture store gave the row it holds under `value`. */
const idOf = (key: CollectionKey, field: string, value: string) =>
  (fixtureRows(repository[key] as never) as Record<string, unknown>[]).find((row) => row[field] === value)!._id as string
const ownVehicles = (...rows: object[]) =>
  arrange('vehicles', rows.map((row) => ({ ...row, customerId: idOf('customers', 'name', CUSTOMER.name) })))

function setHours(hours: unknown) {
  live.settings.effective.mockResolvedValue({ settings: { businessHours: hours, timezone: null }, sources: {}, branchId: null })
}

beforeEach(() => {
  setHours(
    [0, 1, 2, 3, 4, 5, 6].map((day) =>
      day === weekdayOf(CLOSED)
        ? { day, closed: true, opensAt: null, closesAt: null }
        : { day, closed: false, opensAt: '08:00', closesAt: '18:00' },
    ),
  )
  live.reminders.schedule.mockReset().mockResolvedValue({})
  arrange('customers', [CUSTOMER])
  ownVehicles(TUCSON)
  arrange('serviceBays', [bay('Bay 1'), bay('Bay 2'), bay('Bay 3', { status: 'blocked' })])
  arrange('technicians', [
    { _id: 'T1', name: 'Nawaf', specialty: '', jobs: 0, active: true },
    { _id: 'T2', name: 'Omar', specialty: '', jobs: 0, active: false },
  ])
  arrange('appointments', [booked({ bay: 'Bay 1' })])
  arrange('serviceCatalog', [OIL, BRAKES, LOOK])
})
afterEach(() => vi.restoreAllMocks())

async function openPage(
  route = `/book-appointment?customerId=${idOf('customers', 'name', CUSTOMER.name)}&customerName=${encodeURIComponent(CUSTOMER.name)}`,
) {
  const { BookAppointment } = await import('@/screens/workshop/BookAppointment')
  renderWithProviders(<BookAppointment />, { role: 'owner', route })
  return screen.findByRole('radiogroup', { name: 'Day' })
}
const pickDay = async (user: ReturnType<typeof userEvent.setup>, index: number) =>
  user.click(within(screen.getByRole('radiogroup', { name: 'Day' })).getAllByRole('radio')[index]!)
/** Their only car is drawn as a choice for one render before it is picked, so
 *  its plate alone may be the copy in the list that is about to go. «Other
 *  vehicle» is there only once the car is on the booking. */
const onlyCarPicked = () => screen.findByRole('button', { name: /^Other vehicle/ })
const services = () => within(screen.getByRole('group', { name: 'Services' }))
const times = () => within(screen.getByRole('radiogroup', { name: 'Time' }))

describe('BookAppointment: the workshop’s own days and times', () => {
  it('marks the closed day, and will not take it', async () => {
    const user = userEvent.setup()
    const days = await openPage()
    const closed = await within(days).findByRole('radio', { name: /Closed/ })
    expect(closed).toBe(within(days).getAllByRole('radio')[4])
    expect(closed).toHaveAttribute('aria-disabled', 'true')
    await user.click(closed)
    expect(closed).toHaveAttribute('aria-checked', 'false')
  })

  it('offers the times between opening and closing, and says which end too late', async () => {
    const user = userEvent.setup()
    const days = await openPage()
    await within(days).findByRole('radio', { name: /Closed/ })
    await pickDay(user, 2)
    const all = times().getAllByRole('radio')
    expect(all[0]).toHaveAccessibleName(/^8:00 AM/)
    expect(all.at(-1)).toHaveAccessibleName('5:30 PM · Ends after closing')
    expect(all.at(-1)).toHaveAttribute('aria-disabled', 'true')
  })

  it('offers 7:00 AM to 9:00 PM when no hours are set', async () => {
    setHours(null)
    const user = userEvent.setup()
    await openPage()
    await pickDay(user, 2)
    expect(times().getAllByRole('radio')).toHaveLength(29)
    expect(screen.queryByText('Closed')).toBeNull()
  })

  it('says so when the hours cannot be read, and still books', async () => {
    live.settings.effective.mockRejectedValue(new Error('down'))
    const user = userEvent.setup()
    await openPage()
    await pickDay(user, 2)
    expect(await screen.findByText('Could not read the opening hours, so they are not applied here.', undefined, { timeout: 8000 })).toBeInTheDocument()
    expect(times().getByRole('radio', { name: '7:00 AM · Free' })).toBeInTheDocument()
  }, 12_000)

  it('is worked by arrow keys, skipping what cannot be picked', async () => {
    const user = userEvent.setup()
    const days = await openPage()
    await within(days).findByRole('radio', { name: /Closed/ })
    await pickDay(user, 3)
    await user.keyboard('{ArrowRight}')
    const radios = within(days).getAllByRole('radio')
    expect(radios[5]).toHaveAttribute('aria-checked', 'true')
    expect(radios[5]).toHaveFocus()
  })
})

describe('BookAppointment: a page left open', () => {
  afterEach(() => vi.useRealTimers())
  it('stops offering a time once it has passed', async () => {
    const start = new Date(`${today}T06:20:00Z`) // 9:20 in Riyadh
    vi.useFakeTimers({ shouldAdvanceTime: true, now: start })
    setHours(null)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await openPage()
    await pickDay(user, 0)
    expect(times().getByRole('radio', { name: /^9:30 AM/ })).toHaveAccessibleName('9:30 AM · Free')
    await act(async () => { await vi.advanceTimersByTimeAsync(11 * 60_000) })
    const passed = times().getByRole('radio', { name: '9:30 AM · Time passed' })
    expect(passed).toHaveAttribute('aria-disabled', 'true')
  })
})

describe('BookAppointment: the suggestion', () => {
  it('suggests a free bay and technician, and fills them in when used', async () => {
    const user = userEvent.setup()
    await openPage()
    await pickDay(user, 2)
    await user.click(times().getByRole('radio', { name: /^9:00 AM/ }))
    const card = await screen.findByRole('region', { name: 'Suggestion only' })
    expect(card).toHaveTextContent('Bay 2 · Nawaf — free for the whole visit')
    await user.click(within(card).getByRole('button', { name: 'Use this suggestion' }))
    /* The Bay field is the shared picker: its value is the bay row's identity,
       and the chosen option names Bay 2. */
    const baySelect = screen.getByLabelText(/^Bay/)
    expect(baySelect).toHaveValue(idOf('serviceBays', 'name', 'Bay 2'))
    expect(baySelect).toHaveDisplayValue(/Bay 2/)
    expect(screen.getByLabelText(/^Technician/)).toHaveValue(idOf('technicians', 'name', 'Nawaf'))
    expect(screen.getByLabelText(/^Technician/)).toHaveFocus()
    expect(screen.queryByRole('region', { name: 'Suggestion only' })).toBeNull()
  })

  it('drops a picked time a longer visit no longer fits, and says so', async () => {
    const user = userEvent.setup()
    const days = await openPage()
    await within(days).findByRole('radio', { name: /Closed/ })
    await pickDay(user, 2)
    await user.click(times().getByRole('radio', { name: /^5:00 PM/ }))
    expect(times().getByRole('radio', { name: /^5:00 PM/ })).toHaveAttribute('aria-checked', 'true')
    await user.clear(screen.getByLabelText(/^Duration/))
    await user.type(screen.getByLabelText(/^Duration/), '120')
    expect(await screen.findByText(/5:00 PM.* is no longer free for this booking/)).toBeInTheDocument()
    expect(times().queryByRole('radio', { checked: true })).toBeNull()
    expect(screen.getByText('No time yet')).toBeInTheDocument()
  })
})

describe('BookAppointment: the customer on record', () => {
  it('fills in their only car, and gives the fields back for another', async () => {
    const user = userEvent.setup()
    await openPage()
    await onlyCarPicked()
    expect(screen.getByText('RUH 3417')).toBeInTheDocument()
    expect(screen.getByText('+966 55 913 4470')).toBeInTheDocument()
    expect(screen.queryByLabelText(/^Plate/)).toBeNull()
    await user.click(screen.getByRole('button', { name: /^Other vehicle/ }))
    const plate = await screen.findByLabelText(/^Plate/)
    expect(plate).toHaveValue('')
    await waitFor(() => expect(plate).toHaveFocus())
    // The car is offered, not forced back.
    expect(within(screen.getByRole('list', { name: 'Their vehicles' })).getAllByRole('button')).toHaveLength(1)
  })

  it('asks which car when there are several', async () => {
    ownVehicles(TUCSON, { ...TUCSON, _id: 'VEH2', plate: 'JED 9000', make: 'Toyota Hilux 2019', vehicleBrand: 'Toyota', vehicleSeries: 'Hilux', vehicleYear: 2019 })
    const user = userEvent.setup()
    await openPage()
    const list = await screen.findByRole('list', { name: 'Their vehicles' })
    expect(screen.getByLabelText(/^Plate/)).toHaveValue('')
    await user.click(within(list).getByRole('button', { name: /JED 9000/ }))
    expect(screen.queryByLabelText(/^Plate/)).toBeNull()
    expect(screen.getByText('JED 9000')).toBeInTheDocument()
  })

  it('does not leave the last customer’s car on a booking for someone else', async () => {
    const user = userEvent.setup()
    await openPage()
    await onlyCarPicked()
    await user.clear(screen.getByLabelText(/^Customer/))
    await user.type(screen.getByLabelText(/^Customer/), 'Walk-in')
    expect(await screen.findByLabelText(/^Plate/)).toHaveValue('')
  })
})

describe('BookAppointment: several services, a note and a number', () => {
  const pick = (user: ReturnType<typeof userEvent.setup>, name: RegExp) =>
    user.click(services().getByRole('checkbox', { name }))
  const summary = () => within(screen.getByRole('complementary', { name: 'Summary' }))

  it('adds up the times and prices of what is picked', async () => {
    const user = userEvent.setup()
    await openPage()
    expect(services().getByRole('checkbox', { name: /^Oil/ })).toHaveTextContent('45 min')
    expect(summary().getByText('Estimated cost before VAT', { exact: false }).closest('div')).toHaveTextContent('—')

    await pick(user, /^Oil/)
    await pick(user, /^Brakes/)
    expect(screen.getByLabelText(/^Duration/)).toHaveValue(135)
    expect(summary().getByText('450.50 SAR').parentElement).toHaveTextContent('from 450.50 SAR')

    await pick(user, /^Oil/)
    expect(services().getByRole('checkbox', { name: /^Oil/ })).not.toBeChecked()
    expect(screen.getByLabelText(/^Duration/)).toHaveValue(90)
    expect(summary().getByText('270.50 SAR')).toBeInTheDocument()
  })

  it('says when a service has no time, and does not call one without a price free', async () => {
    const user = userEvent.setup()
    await openPage()
    await pick(user, /^A look/)
    expect(screen.getByLabelText(/^Duration/)).toHaveValue(60)
    expect(screen.getByText('Not every service here has a set time. Check the duration.')).toBeInTheDocument()
    expect(summary().queryByText(/SAR/)).toBeNull()
    await pick(user, /^Oil/)
    expect(summary().getByText('180.00 SAR')).toBeInTheDocument()
  })

  it('sends them in order with the note, and confirms with the number', async () => {
    const create = vi
      .spyOn(repository.appointments, 'create')
      .mockImplementation(async (input) => ({ ...(input as object), _id: 'APT1', _version: 1, number: 'APT-26-00007' }) as never)
    const user = userEvent.setup()
    await openPage()
    await screen.findByText('RUH 3417')
    await pick(user, /^Brakes/)
    await pick(user, /^Oil/)
    await user.type(screen.getByLabelText(/^Notes/), ' Noise from the front ')
    await pickDay(user, 2)
    await user.click(times().getByRole('radio', { name: /^11:00 AM/ }))
    await user.click(await screen.findByRole('button', { name: 'Use this suggestion' }))
    await user.click(screen.getByRole('button', { name: /Confirm booking/ }))

    const done = (await screen.findByRole('heading', { name: 'Booking made' })).parentElement!
    expect(done).toHaveTextContent('APT-26-00007')
    expect(create.mock.calls[0]![0]).toMatchObject({
      serviceIds: [idOf('serviceCatalog', 'label', 'Brakes'), idOf('serviceCatalog', 'label', 'Oil')],
      serviceLabel: 'Brakes + Oil',
      durationMins: 135,
      notes: 'Noise from the front',
    })
  })

  it('will not book with none picked, and says so by the services', async () => {
    const create = vi.spyOn(repository.appointments, 'create')
    const user = userEvent.setup()
    await openPage()
    await pick(user, /^Oil/)
    await pick(user, /^Oil/)
    await user.click(screen.getByRole('button', { name: /Confirm booking/ }))
    expect(screen.getByRole('group', { name: 'Services' })).toHaveAccessibleDescription('Select the service.')
    expect(create).not.toHaveBeenCalled()
  })

  it('takes a typed service where the workshop has no list', async () => {
    arrange('serviceCatalog', [])
    await openPage()
    expect(screen.queryByRole('group', { name: 'Services' })).toBeNull()
    expect(screen.getByRole('combobox', { name: /^Service/ })).toBeInTheDocument()
  })
})

describe('BookAppointment: booking with reminders', () => {
  async function book(user: ReturnType<typeof userEvent.setup>) {
    await openPage()
    await screen.findByText('RUH 3417')
    await user.click(services().getAllByRole('checkbox')[0]!)
    await pickDay(user, 2)
    await user.click(times().getByRole('radio', { name: new RegExp(`^${labelOfMinute(600)}`) }))
    await user.click(await screen.findByRole('button', { name: 'Use this suggestion' }))
  }
  const created = () =>
    vi.spyOn(repository.appointments, 'create').mockImplementation(async (input) => ({ ...(input as object), _id: 'APT1', _version: 1 }) as never)

  it('books the saved car and puts the ticked reminders on the list', async () => {
    const create = created()
    const user = userEvent.setup()
    await book(user)
    await user.click(screen.getByRole('checkbox', { name: /SMS 2 hours before/ }))
    await user.click(screen.getByRole('button', { name: /Confirm booking/ }))
    expect(await screen.findByText('Booking made')).toBeInTheDocument()
    expect(create.mock.calls[0]![0]).toMatchObject({
      customerId: idOf('customers', 'name', CUSTOMER.name),
      vehicleId: idOf('vehicles', 'plate', 'RUH 3417'),
      plate: 'RUH 3417',
      bay: 'Bay 1',
      technicianId: idOf('technicians', 'name', 'Nawaf'),
    })
    expect(live.reminders.schedule.mock.calls).toEqual([['APT1', { channel: 'whatsapp', offsetMinutes: 1440 }]])
    expect(screen.getByText('Reminders added to the list. Staff send them when they fall due.')).toBeInTheDocument()
  })

  it.each([
    ['of a customer on record', true],
    ['of someone not on record', false],
  ])('shows the number %s and goes back to the call with the booking', async (_, onRecord) => {
    created()
    const user = userEvent.setup()
    const customerId = idOf('customers', 'name', CUSTOMER.name)
    const { BookAppointment } = await import('@/screens/workshop/BookAppointment')
    const back: { state: unknown }[] = []
    function Console() {
      back.push(useLocation())
      return null
    }
    const call = { direction: 'inbound', phone: '0559134470', customer: onRecord ? { id: customerId, label: CUSTOMER.name } : null, appointment: null }
    renderWithProviders(
      <Routes>
        <Route path="/" element={<BookAppointment />} />
        <Route path="/call-center" element={<Console />} />
      </Routes>,
      { role: 'callcenter', routerState: { call } },
    )
    expect(await screen.findByText('0559134470')).toBeInTheDocument()
    await user.type(await screen.findByRole('combobox', { name: /^Customer/ }), 'Sultan')
    await user.click(await screen.findByRole('option', { name: /Sultan Al-Harbi/ }))
    await screen.findByText('RUH 3417')
    await user.click(services().getAllByRole('checkbox')[0]!)
    await pickDay(user, 2)
    await user.click(times().getByRole('radio', { name: new RegExp(`^${labelOfMinute(600)}`) }))
    await user.click(await screen.findByRole('button', { name: 'Use this suggestion' }))
    await user.click(screen.getByRole('button', { name: /Confirm booking/ }))
    expect(await screen.findByRole('link', { name: 'View in calendar' })).toHaveAttribute('href', `/appointment-calendar?date=${DAY}`)
    await user.click(screen.getByRole('button', { name: 'Back to the call' }))
    expect(back[0]!.state).toMatchObject({ call: { phone: '0559134470', appointment: { id: 'APT1' } } })
  })

  it('does not call a refused technician list an empty roster', async () => {
    vi.spyOn(repository.technicians, 'list').mockRejectedValue(new RepositoryError('forbidden', 'No.'))
    await openPage()
    expect(await screen.findByText('The technician list is not available to you. The workshop can assign one later.')).toBeInTheDocument()
    expect(screen.queryByText('No technicians on the roster yet.')).toBeNull()
  })

  it('keeps the booking and says so when a reminder is refused', async () => {
    created()
    live.reminders.schedule.mockRejectedValueOnce(new Error('no'))
    const user = userEvent.setup()
    await book(user)
    await user.click(screen.getByRole('button', { name: /Confirm booking/ }))
    expect(await screen.findByText('Booking made')).toBeInTheDocument()
    expect(screen.getByText('The booking is made, but not every reminder was saved. Add it from the reminders screen.')).toBeInTheDocument()
  })

  it('offers no reminder for a customer who is not on record', async () => {
    await openPage('/book-appointment')
    expect(await screen.findByRole('checkbox', { name: /WhatsApp 1 day before/ })).toBeDisabled()
    expect(screen.getByText('Pick a customer on record to add reminders.')).toBeInTheDocument()
  })

  it('moves focus to the confirmation, then to the new form', async () => {
    created()
    const user = userEvent.setup()
    await book(user)
    await user.click(screen.getByRole('button', { name: /Confirm booking/ }))
    expect(await screen.findByRole('heading', { name: 'Booking made' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Book another' }))
    await waitFor(() => expect(screen.getByLabelText(/^Customer/)).toHaveFocus())
  })
})

describe('BookAppointment: a booking that repeats', () => {
  async function bookSeries(user: ReturnType<typeof userEvent.setup>) {
    await openPage()
    await screen.findByText('RUH 3417')
    await user.click(services().getAllByRole('checkbox')[0]!)
    await pickDay(user, 2)
    await user.click(times().getByRole('radio', { name: /^10:00 AM/ }))
    await user.click(await screen.findByRole('button', { name: 'Use this suggestion' }))
    await user.selectOptions(screen.getByLabelText('Repeat'), 'weekly')
    await user.type(screen.getByLabelText('Repeat Until'), addDays(DAY, 21))
    await user.click(screen.getByRole('button', { name: /Confirm booking/ }))
  }

  it('says which dates clashed, and does not name a first date that was not booked', async () => {
    live.appointments.createSeries.mockResolvedValue({ booked: 3, conflicts: [{ date: DAY, message: 'taken' }] })
    const user = userEvent.setup()
    await bookSeries(user)
    const card = (await screen.findByRole('heading', { name: 'Booking made' })).parentElement!
    expect(card).toHaveTextContent('Dates booked: 3. Dates not booked because the bay is taken: 1.')
    expect(card).toHaveTextContent(`Bay 1 · 10:00 AM`)
    expect(within(card).getByText(DAY)).toBeInTheDocument()
  })

  it('does not call it a booking when every date clashed', async () => {
    live.appointments.createSeries.mockResolvedValue({ booked: 0, conflicts: [{ date: DAY, message: 'taken' }] })
    const user = userEvent.setup()
    await bookSeries(user)
    expect((await screen.findAllByText(/Nothing was booked/)).length).toBeGreaterThan(0)
    expect(screen.queryByText('Booking made')).toBeNull()
    expect(screen.getByText('RUH 3417')).toBeInTheDocument()
  })
})

describe('AppointmentForm: editing a booking with services', () => {
  const edit = async (over: object) => {
    const update = vi.spyOn(repository.appointments, 'update').mockImplementation(async (_id, patch) => patch as never)
    const { AppointmentForm } = await import('@/screens/workshop/AppointmentForm')
    renderWithProviders(<AppointmentForm open onClose={() => {}} existingRecord={booked({ _id: 'APT9', bay: 'Bay 1', ...over }) as never} />, { role: 'owner' })
    await screen.findByRole('group', { name: 'Services' })
    return { update, user: userEvent.setup() }
  }
  const line = (label: string, serviceId = idOf('serviceCatalog', 'label', label)) => ({ serviceId, label, labelAr: null, durationMins: 30 })

  it('shows its number and note, and an edit elsewhere does not touch its services', async () => {
    const { update, user } = await edit({ svc: 'Oil + Brakes', services: [line('Oil'), line('Brakes')], number: 'APT-26-00003', notes: 'Call first' })
    expect(screen.getByText('APT-26-00003')).toBeInTheDocument()
    expect(services().getByRole('checkbox', { name: /^Oil/ })).toBeChecked()
    await user.clear(screen.getByLabelText(/^Notes/))
    await user.click(screen.getAllByRole('button', { name: /Save Changes/ })[0]!)
    await waitFor(() => expect(update).toHaveBeenCalled())
    const patch = update.mock.calls[0]![1] as Record<string, unknown>
    expect(patch).toMatchObject({ notes: null, serviceLabel: 'Oil + Brakes' })
    expect(patch).not.toHaveProperty('serviceIds')
  })

  it('keeps a service since taken off the list while another is added', async () => {
    const { update, user } = await edit({ svc: 'Wash', services: [line('Wash', 'GONE')] })
    expect(services().getByRole('checkbox', { name: /^Wash/ })).toBeChecked()
    await user.click(services().getByRole('checkbox', { name: /^Oil/ }))
    await user.click(screen.getAllByRole('button', { name: /Save Changes/ })[0]!)
    await waitFor(() => expect(update).toHaveBeenCalled())
    expect(update.mock.calls[0]![1]).toMatchObject({ serviceIds: ['GONE', idOf('serviceCatalog', 'label', 'Oil')], serviceLabel: 'Wash + Oil' })
  })

  it('keeps the words of a booking made before services were picked', async () => {
    await edit({ svc: 'Something old' })
    expect(screen.getByText('Something old')).toBeInTheDocument()
    expect(services().queryByRole('checkbox', { checked: true })).toBeNull()
  })
})
