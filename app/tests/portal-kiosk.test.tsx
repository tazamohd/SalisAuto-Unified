import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { KioskCheckIn, maskName } from '@/screens/portals/KioskCheckIn'
import { renderWithProviders } from './helpers/render'

/** The kiosk's flow end to end, and its honesty on either side of the API.
 *
 *  Without a live API the kiosk stays closed at step one (BLK-002): there are
 *  no workshop records to identify a walk-in against, so "Find My Vehicle"
 *  never unlocks. With one, a walk-in goes from identify to a ticket, the
 *  service they picked is announced as picked, and the ticket promises no wait
 *  that nothing computed. `kiosk-identify.test.tsx` pins the matching rules;
 *  this pins the surface around them. */

const live = vi.hoisted(() => ({ value: false }))
const created = vi.fn()

const CAMRY = {
  _id: 'veh-ahmed', plate: 'ABC 1234', make: 'Toyota Camry 2023',
  owner: 'Ahmed Al-Rashid', customerId: 'cus-ahmed',
}
const AHMED = { _id: 'cus-ahmed', name: 'Ahmed Al-Rashid', phone: '+966 55 210 4471' }

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  const page = (rows: readonly unknown[]) => ({
    rows, page: { page: 1, pageSize: 20, total: rows.length, totalPages: 1 },
  })
  return {
    ...mod,
    get isLive() {
      return live.value
    },
    repository: {
      ...mod.repository,
      vehicles: {
        ...mod.repository.vehicles,
        async list() {
          return page([CAMRY])
        },
      },
      customers: {
        ...mod.repository.customers,
        async list() {
          return page([AHMED])
        },
      },
      appointments: {
        ...mod.repository.appointments,
        create: (input: Record<string, unknown>) => {
          created(input)
          return Promise.resolve({ ...input, _id: 'apt-1' }) as Promise<never>
        },
      },
    },
  }
})

beforeEach(() => {
  created.mockClear()
  live.value = false
})

describe('KioskCheckIn', () => {
  it('stays closed at step one when there are no workshop records to check against', async () => {
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'frontdesk' })

    expect(screen.getByRole('heading', { name: 'Self Check-In' })).toBeInTheDocument()
    const phone = screen.getByLabelText('Phone Number')
    // Touch keyboards: the phone field asks for the dial pad, and both
    // identifiers stay left-to-right in an Arabic layout.
    expect(phone).toHaveAttribute('type', 'tel')
    expect(phone).toHaveAttribute('dir', 'ltr')
    expect(screen.getByLabelText('License Plate')).toHaveAttribute('dir', 'ltr')

    await user.type(phone, '0552104471')
    expect(screen.getByRole('button', { name: /Find My Vehicle/ })).toBeDisabled()
  })

  it('checks a walk-in through to a ticket that promises no invented wait', async () => {
    live.value = true
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'frontdesk' })

    const find = screen.getByRole('button', { name: /Find My Vehicle/ })
    expect(find).toBeDisabled()
    await user.type(screen.getByLabelText('Phone Number'), '0552104471')
    await user.click(find)

    expect(await screen.findByRole('heading', { name: 'Select Your Vehicle' })).toBeInTheDocument()
    /* Masked, by the screen's own exported mask: a public terminal cannot
     * hand a full identity to whoever typed the phone number. */
    expect(screen.getByText(`Welcome back, ${maskName('Ahmed Al-Rashid')}`)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Toyota Camry 2023/ }))

    const service = await screen.findByRole('button', { name: /Maintenance/ })
    expect(service).toHaveAttribute('aria-pressed', 'false')
    await user.click(service)
    expect(service).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: /Confirm Check-In/ }))

    expect(await screen.findByRole('heading', { name: 'Check-In Complete' })).toBeInTheDocument()
    expect(created).toHaveBeenCalledTimes(1)
    // No server computed a wait, so none is shown.
    expect(screen.queryByText('Estimated Wait Time')).toBeNull()
    expect(screen.queryByText(/\b15\b/)).toBeNull()
  })

  it('says so when nothing is on file, and offers to go on as a walk-in', async () => {
    live.value = true
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'frontdesk' })

    await user.type(screen.getByLabelText('Phone Number'), '0599999999')
    await user.click(screen.getByRole('button', { name: /Find My Vehicle/ }))

    expect(await screen.findByRole('heading', { name: 'No vehicle on file' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Toyota/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Continue as a walk-in' }))
    expect(await screen.findByRole('heading', { name: 'Select Service' })).toBeInTheDocument()
  })
})
