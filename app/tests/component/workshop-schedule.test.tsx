import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppointmentCalendar } from '@/screens/workshop/AppointmentCalendar'
import { TechnicianSchedule } from '@/screens/workshop/TechnicianSchedule'
import { renderWithProviders } from '../helpers/render'

/** The footer's Book button — not the `sr-only` submit that keeps Enter
 *  working from any field, which carries the same name. */
function bookButton(dialog: HTMLElement): HTMLElement {
  const button = within(dialog)
    .getAllByRole('button', { name: /Book Appointment/ })
    .find((candidate) => candidate.getAttribute('type') === 'button')
  if (!button) throw new Error('no Book Appointment button in the footer')
  return button
}

/** The two schedule views over the real `appointments` collection. */
describe('AppointmentCalendar', () => {
  it('renders the calendar with a day/week toggle', async () => {
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    expect(await screen.findByRole('heading', { name: 'Calendar' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Day' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Week' })).toBeInTheDocument()
  })

  it('places real appointments on the grid', async () => {
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    await screen.findByRole('heading', { name: 'Calendar' })
    // A seeded customer name appears as an appointment block once loaded.
    expect((await screen.findAllByText(/Ahmed Al-Rashid/)).length).toBeGreaterThan(0)
  })

  it('gates New Appointment on the create grant', async () => {
    renderWithProviders(<AppointmentCalendar />, { role: 'technician' })
    await screen.findByRole('heading', { name: 'Calendar' })
    expect(screen.queryByRole('button', { name: /New Appointment/ })).toBeNull()
  })

  it('opens a booking form and creates an appointment', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New Appointment/ }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/^Customer/), 'Test Customer')
    await user.type(within(dialog).getByLabelText(/^Plate/), 'RUH 1234')
    /* The vehicle is four fields now. The brand picker and the year are
     * selects (the brand's native one sits behind the visual control), the
     * series is a combobox that also takes typing. */
    await user.selectOptions(within(dialog).getByLabelText(/^Brand/), 'toyota')
    await user.type(within(dialog).getByLabelText(/^Series/), 'Corolla')
    await user.selectOptions(within(dialog).getByLabelText(/^Model Year/), '2020')
    /* The service is one of the garage's own list, never typed. */
    await user.selectOptions(within(dialog).getByLabelText(/^Service/), 'Maintenance')
    await user.type(within(dialog).getByLabelText(/^Date/), '2026-08-20')
    await user.selectOptions(within(dialog).getByLabelText(/^Time/), '9:00 AM')
    await user.type(within(dialog).getByLabelText(/^Bay/), 'Bay 1')
    await user.click(bookButton(dialog))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  it('refuses to book without a time, a service or a vehicle', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New Appointment/ }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/^Customer/), 'Test Customer')
    await user.click(bookButton(dialog))
    expect(await screen.findByText(/Pick a time\./)).toBeInTheDocument()
    expect(screen.getByText(/Select the service\./)).toBeInTheDocument()
    expect(screen.getByText(/Select the brand\./)).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('opens a booking from the grid for editing, with Open Job Card held back off-line', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    await screen.findByRole('heading', { name: 'Calendar' })
    const [block] = await screen.findAllByText(/Ahmed Al-Rashid/)
    await user.click(block)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: /Edit Appointment/ })).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/^Customer/)).toHaveValue('Ahmed Al-Rashid')
    /* The fixture build has no API, so the hand-off that posts to
     * `/appointments/:id/job-card` is not offered rather than offered and
     * broken. */
    expect(within(dialog).queryByRole('button', { name: /Open Job Card/ })).toBeNull()
  })

  it('keeps a booking’s own time when it is not on the half-hour grid', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    await screen.findByRole('heading', { name: 'Calendar' })
    /* The 11:45 AM booking predates the slot list; its edit form must still
     * show 11:45 rather than an empty select that refuses every other edit
     * until the booking is rescheduled. (Saving a fixture row is not tested:
     * the design bundle's rows carry no id, so the mock cannot address one.) */
    const [block] = await screen.findAllByText(/Fatima Al-Zahrani/)
    await user.click(block)
    const dialog = await screen.findByRole('dialog')
    const time = within(dialog).getByLabelText(/^Time/) as HTMLSelectElement
    expect(time.value).toBe('11:45 AM')
    const values = Array.from(time.options).map((option) => option.value)
    expect(values).toContain('11:45 AM')
    /* In its place among the slots, not bolted on at the end. */
    expect(values.indexOf('11:45 AM')).toBe(values.indexOf('11:30 AM') + 1)
    expect(values.indexOf('12:00 PM')).toBe(values.indexOf('11:45 AM') + 1)
  })
})

describe('TechnicianSchedule', () => {
  it('lists technicians with a utilization bar', async () => {
    renderWithProviders(<TechnicianSchedule />, { role: 'owner' })
    await screen.findByRole('heading', { name: 'Technician Schedule' })
    // Every technician is listed, with a utilization progressbar each.
    expect((await screen.findAllByRole('progressbar')).length).toBeGreaterThan(0)
  })

  it("groups a technician's appointments under them", async () => {
    renderWithProviders(<TechnicianSchedule />, { role: 'owner' })
    await screen.findByRole('heading', { name: 'Technician Schedule' })
    // Saeed Al-Zahrani appears via the appointment union (seed has no id link).
    expect(await screen.findByText('Saeed Al-Zahrani')).toBeInTheDocument()
  })
})
