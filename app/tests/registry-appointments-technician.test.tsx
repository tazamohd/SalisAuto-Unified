import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'

/** The appointment list's technician picker (RD6).
 *
 *  The technician was free text: the board printed whatever name the row
 *  carried, a booking could name somebody who had left, and nothing on this
 *  screen could change it. The technician is now picked from the
 *  organization's own roster - the active ones only, so a name cannot
 *  outlive the person it named - and the choice is written to the booking.
 *
 *  The rows are faked at the repository seam: the design fixtures carry a
 *  name and no id, so there is nothing to write to there. */
const h = vi.hoisted(() => ({ apptList: vi.fn(), techList: vi.fn(), update: vi.fn() }))

const APPOINTMENT = {
  _id: '01APPTAAAAAAAAAAAAAAAAAAAA',
  time: '9:00 AM',
  cust: 'Customer One',
  veh: 'Camry',
  plate: 'RUH 4821',
  svc: 'Maintenance',
  status: 'confirmed',
  bay: 'Bay 1',
  tech: 'Omar Tech',
  mins: 90,
  scheduledDate: '2026-10-24',
  technicianId: '01TECHAAAAAAAAAAAAAAAAAAAA',
}

/* On the roster and still here. */
const TECH_ACTIVE = {
  _id: '01TECHAAAAAAAAAAAAAAAAAAAA',
  name: 'Omar Tech',
  specialty: 'Brakes',
  jobs: 1,
  rating: '4.5',
  active: true,
}

/* On the roster, but the staff account behind them was disabled: somebody
 *  who has left, and not a technician a booking may be given to. */
const TECH_LEFT = {
  _id: '01TECHBBBBBBBBBBBBBBBBBBBB',
  name: 'Sami Tech',
  specialty: 'Engine',
  jobs: 0,
  rating: '',
  active: false,
}

/* On the roster with no flag at all - a fixture row, or a server that
 *  predates the field. The roster is then the list of people working here. */
const TECH_NO_FLAG = {
  _id: '01TECHCCCCCCCCCCCCCCCCCCCC',
  name: 'Noor Tech',
  specialty: '',
  jobs: 0,
  rating: '',
}

const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 } })

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      appointments: { ...actual.repository.appointments, list: h.apptList, update: h.update },
      technicians: { ...actual.repository.technicians, list: h.techList },
    },
  }
})

const { Appointments } = await import('@/screens/registry/Appointments')

beforeEach(() => {
  h.apptList.mockReset()
  h.techList.mockReset()
  h.update.mockReset()
  h.apptList.mockResolvedValue(page([APPOINTMENT]))
  h.techList.mockResolvedValue(page([TECH_ACTIVE, TECH_LEFT, TECH_NO_FLAG]))
  h.update.mockImplementation(async (id: string, patch: Record<string, unknown>) => ({ ...APPOINTMENT, ...patch }))
})

describe('The appointment list - the technician picker', () => {
  it('offers the technicians who are still here, and not the ones who have left', async () => {
    renderWithProviders(<Appointments />, { role: 'owner' })

    const picker = await screen.findByLabelText('Technician')
    expect(picker).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('option', { name: /Omar Tech/ })).toBeInTheDocument())
    expect(screen.getByRole('option', { name: /Noor Tech/ })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Sami Tech/ })).not.toBeInTheDocument()
  })

  it('writes the chosen technician to the booking, by id and by name', async () => {
    renderWithProviders(<Appointments />, { role: 'owner' })

    const picker = await screen.findByLabelText('Technician')
    await waitFor(() => expect(screen.getByRole('option', { name: /Noor Tech/ })).toBeInTheDocument())
    await userEvent.selectOptions(picker, TECH_NO_FLAG._id)

    await waitFor(() => expect(h.update).toHaveBeenCalledTimes(1))
    expect(h.update).toHaveBeenCalledWith(
      APPOINTMENT._id,
      { technicianId: TECH_NO_FLAG._id, technicianName: TECH_NO_FLAG.name },
      {},
    )
  })

  it('takes the technician off the booking when Unassigned is chosen', async () => {
    /* The booking has a technician. "Unassigned" names no roster row, and
     * used to be dropped for that reason - so an assignment, once made,
     * could never be cleared from the board. Both fields go as null: the
     * contract reads null as "no technician any more". */
    renderWithProviders(<Appointments />, { role: 'owner' })

    const picker = await screen.findByLabelText('Technician')
    await waitFor(() => expect((picker as HTMLSelectElement).value).toBe(APPOINTMENT.technicianId))
    await userEvent.selectOptions(picker, '')

    await waitFor(() => expect(h.update).toHaveBeenCalledTimes(1))
    expect(h.update).toHaveBeenCalledWith(APPOINTMENT._id, { technicianId: null, technicianName: null }, {})
  })

  it('shows the typed name for a booking that carries no roster id', async () => {
    /* A booking raised before the roster was linked names its technician in
     * free text and carries no id. The picker's value is that id, so
     * without care the control falls back to "Unassigned" — and the board
     * would say that nobody was assigned to a car that has a technician
     * named on it. */
    h.apptList.mockResolvedValue(page([{ ...APPOINTMENT, tech: 'Typed Name', technicianId: null }]))
    renderWithProviders(<Appointments />, { role: 'owner' })

    const picker = await screen.findByLabelText('Technician')
    await waitFor(() => expect(screen.getByRole('option', { name: /Typed Name/ })).toBeInTheDocument())
    expect(screen.getByRole('option', { name: /Typed Name/ })).toHaveProperty('selected', true)
    expect((picker as HTMLSelectElement).value).not.toBe('')
  })

  it('reads the name instead of a control for a role that may not edit bookings', async () => {
    renderWithProviders(<Appointments />, { role: 'technician' })

    expect(await screen.findByText('Omar Tech')).toBeInTheDocument()
    expect(screen.queryByLabelText('Technician')).not.toBeInTheDocument()
  })
})
