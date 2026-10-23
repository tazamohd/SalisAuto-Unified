import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Recurring appointments (MM-10) — the booking that repeats.
 *
 *  Two things are proved here, and they are the two halves of the feature:
 *
 *  - a new booking with "Every week" and a last date is **one** write to the
 *    series endpoint, not one write per date — the server books the dates and
 *    checks the bay, so the client never decides what is booked;
 *  - a booking that belongs to a series offers the three things a counter can
 *    do with one date of it — skip it, cancel it, or stop the series here —
 *    and each asks the server to act.
 */

const live = vi.hoisted(() => ({ api: null as Record<string, ReturnType<typeof vi.fn>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return true
    },
    get appointmentsApi() {
      return live.api
    },
  }
})

const SERIES = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FQ1',
  frequency: 'weekly',
  scheduledDate: '2032-03-02',
  endDate: '2032-03-23',
  status: 'active',
  bay: 'Bay 1',
  time: '9:00 AM',
  cust: 'Saeed Al-Otaibi',
  plate: 'RSC 4821',
  svc: 'Oil Change',
  tech: 'Omar Haddad',
  occurrences: [
    { date: '2032-03-02', state: 'booked', appointmentId: 'A1', status: 'awaiting', timeLabel: '9:00 AM', reason: null },
    { date: '2032-03-09', state: 'booked', appointmentId: 'A2', status: 'awaiting', timeLabel: '9:00 AM', reason: null },
    { date: '2032-03-16', state: 'skipped', appointmentId: null, status: null, timeLabel: '9:00 AM', reason: 'Travelling' },
  ],
}

const BOOKING = {
  _id: '01ARZ3NDEKTSV4RRFFQ69G5FA1',
  _version: 1,
  _createdAt: '2032-02-01T07:00:00.000Z',
  _updatedAt: '2032-02-01T07:00:00.000Z',
  time: '9:00 AM',
  cust: 'Saeed Al-Otaibi',
  veh: 'Toyota Camry 2021',
  plate: 'RSC 4821',
  svc: 'Oil Change',
  bay: 'Bay 1',
  status: 'awaiting',
  mins: 60,
  scheduledDate: '2032-03-02',
  startMinute: 540,
  seriesId: SERIES.id,
} as never

beforeEach(() => {
  live.api = null
})

/** Sets a form control by its field name — the name the schema uses. */
function setField(name: string, value: string) {
  const control = document.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)
  if (!control) throw new Error(`no control named ${name}`)
  fireEvent.change(control, { target: { value } })
}

/** Waits for the form to settle.
 *
 *  The service list arrives from the collection, so the field starts as a
 *  select with nothing in it and fills a moment later. Setting a value on the
 *  empty one would land on a control that is about to be replaced. */
async function waitForForm(): Promise<void> {
  await waitFor(() => {
    const control = document.querySelector<HTMLSelectElement>('[name="serviceLabel"]')
    expect(control?.options.length ?? 0).toBeGreaterThan(1)
  })
}

/** Clicks the modal's own submit button — the footer's, not the form's
 *  screen-reader-only twin, which carries the same name. */
async function submit(user: ReturnType<typeof userEvent.setup>) {
  const buttons = await screen.findAllByRole('button', { name: /Book Appointment/ })
  await user.click(buttons[buttons.length - 1]!)
}

/** Answers the confirmation a destructive action raises, by its title — the
 *  dialog's own button, not the panel's, which can carry the same name. The
 *  dialog's confirm button is the last of the buttons it carries, because
 *  "Cancel" is both what the dialog is called and what it asks for. */
async function answerDialog(
  user: ReturnType<typeof userEvent.setup>,
  title: string,
  button: RegExp,
): Promise<void> {
  const heading = await screen.findByText(title)
  const dialog = heading.closest('[role="dialog"]') as HTMLElement
  const buttons = within(dialog).getAllByRole('button', { name: button })
  await user.click(buttons[buttons.length - 1]!)
}

describe('booking something that repeats', () => {
  it('offers the repeat controls on a new booking, and only where a series can be booked', async () => {
    live.api = { createSeries: vi.fn() }
    const { AppointmentForm } = await import('@/screens/workshop/AppointmentForm')
    renderWithProviders(<AppointmentForm open onClose={() => {}} defaultDate="2032-03-02" />, {
      role: 'frontdesk',
    })
    expect(await screen.findByText('Repeat This Booking')).toBeInTheDocument()
    expect(screen.getByLabelText('Repeat')).toBeInTheDocument()
    expect(screen.getByLabelText('Repeat Until')).toBeInTheDocument()
    expect(screen.getByLabelText('When A Date Clashes')).toBeInTheDocument()
  })

  it('books one series rather than one booking per date', async () => {
    const createSeries = vi.fn().mockResolvedValue({
      id: SERIES.id,
      booked: 4,
      conflicts: [{ date: '2032-03-16', message: 'Bay 1 is already booked for that time.' }],
    })
    live.api = { createSeries }
    const user = userEvent.setup()
    const { AppointmentForm } = await import('@/screens/workshop/AppointmentForm')
    renderWithProviders(<AppointmentForm open onClose={() => {}} defaultDate="2032-03-02" />, {
      role: 'frontdesk',
    })

    await waitForForm()
    setField('customerName', 'Saeed Al-Otaibi')
    setField('plate', 'RSC 4821')
    setField('vehicleBrand', 'toyota')
    setField('vehicleYear', '2024')
    setField('serviceLabel', 'Oil Change')
    setField('scheduledDate', '2032-03-02')
    setField('timeLabel', '9:00 AM')
    setField('durationMins', '60')
    setField('bay', 'Bay 1')
    setField('repeat', 'weekly')
    setField('repeatUntil', '2032-03-23')
    setField('onConflict', 'skip')

    await submit(user)

    await waitFor(() => expect(createSeries).toHaveBeenCalled())
    expect(createSeries.mock.calls[0]![0]).toMatchObject({
      customerName: 'Saeed Al-Otaibi',
      plate: 'RSC 4821',
      bay: 'Bay 1',
      timeLabel: '9:00 AM',
      durationMins: 60,
      scheduledDate: '2032-03-02',
      frequency: 'weekly',
      endDate: '2032-03-23',
      onConflict: 'skip',
    })
  })

  it('refuses a series whose last date is before its first date', async () => {
    const createSeries = vi.fn()
    live.api = { createSeries }
    const user = userEvent.setup()
    const { AppointmentForm } = await import('@/screens/workshop/AppointmentForm')
    renderWithProviders(<AppointmentForm open onClose={() => {}} defaultDate="2032-03-02" />, {
      role: 'frontdesk',
    })

    await waitForForm()
    setField('customerName', 'Saeed Al-Otaibi')
    setField('plate', 'RSC 4821')
    setField('vehicleBrand', 'toyota')
    setField('vehicleYear', '2024')
    setField('serviceLabel', 'Oil Change')
    setField('scheduledDate', '2032-03-02')
    setField('timeLabel', '9:00 AM')
    setField('durationMins', '60')
    setField('bay', 'Bay 1')
    setField('repeat', 'weekly')
    setField('repeatUntil', '2032-02-23')

    await submit(user)

    expect(await screen.findByText('The last date of the series cannot be before its first date.')).toBeInTheDocument()
    expect(createSeries).not.toHaveBeenCalled()
  })
})

describe('one date of a series', () => {
  it('lists what the series holds and what stands against each date', async () => {
    live.api = { seriesOccurrences: vi.fn().mockResolvedValue(SERIES) }
    const { AppointmentForm } = await import('@/screens/workshop/AppointmentForm')
    renderWithProviders(<AppointmentForm open onClose={() => {}} existingRecord={BOOKING} />, {
      role: 'frontdesk',
    })

    expect(await screen.findByText('This booking repeats')).toBeInTheDocument()
    expect(screen.getByText('2032-03-02')).toBeInTheDocument()
    expect(screen.getByText('2032-03-16')).toBeInTheDocument()
    expect(screen.getByText('Skipped')).toBeInTheDocument()
  })

  it('skips the date after the counter confirms it', async () => {
    const skipOccurrence = vi.fn().mockResolvedValue({
      date: '2032-03-02',
      status: 'skipped',
      cancelledAppointmentId: 'A1',
    })
    live.api = {
      seriesOccurrences: vi.fn().mockResolvedValue(SERIES),
      skipOccurrence,
    }
    const user = userEvent.setup()
    const { AppointmentForm } = await import('@/screens/workshop/AppointmentForm')
    renderWithProviders(<AppointmentForm open onClose={() => {}} existingRecord={BOOKING} />, {
      role: 'frontdesk',
    })

    await user.click(await screen.findByRole('button', { name: 'Skip This Date' }))
    await answerDialog(user, 'Skip this date?', /^Skip$/)

    await waitFor(() => expect(skipOccurrence).toHaveBeenCalledWith(SERIES.id, { date: '2032-03-02' }))
  })

  it('cancels the date, and stops the series after it', async () => {
    const cancelOccurrence = vi.fn().mockResolvedValue({
      date: '2032-03-02',
      status: 'cancelled',
      cancelledAppointmentId: 'A1',
    })
    const endSeries = vi.fn().mockResolvedValue({ id: SERIES.id, endDate: '2032-03-02', status: 'ended', cancelled: [] })
    live.api = {
      seriesOccurrences: vi.fn().mockResolvedValue(SERIES),
      cancelOccurrence,
      endSeries,
    }
    const user = userEvent.setup()
    const { AppointmentForm } = await import('@/screens/workshop/AppointmentForm')
    renderWithProviders(<AppointmentForm open onClose={() => {}} existingRecord={BOOKING} />, {
      role: 'frontdesk',
    })

    await user.click(await screen.findByRole('button', { name: 'Cancel This Date' }))
    await answerDialog(user, 'Cancel this date?', /^Cancel$/)
    await waitFor(() => expect(cancelOccurrence).toHaveBeenCalledWith(SERIES.id, { date: '2032-03-02' }))

    await user.click(screen.getByRole('button', { name: 'Stop Repeating' }))
    await answerDialog(user, 'Stop repeating after this date?', /^Stop Repeating$/)
    await waitFor(() => expect(endSeries).toHaveBeenCalledWith(SERIES.id, { endDate: '2032-03-02' }))
  })
})
