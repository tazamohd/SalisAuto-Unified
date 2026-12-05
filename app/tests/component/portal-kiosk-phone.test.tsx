import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { KioskCheckIn, maskName } from '@/screens/portals/KioskCheckIn'

/** The self-service kiosk on a phone.
 *
 *  The kiosk is a touch terminal, and a phone is a touch terminal too, so
 *  the flow has to survive the narrow viewport: the same four steps, the same
 *  plate or phone-number lookup, the same confirmation. What changes is the
 *  composition — a compact header, and one service per row rather than two,
 *  so the service name is not two words wide. */

const h = vi.hoisted(() => ({
  live: { value: true },
  state: {
    vehicles: [] as Record<string, unknown>[],
    customers: [] as Record<string, unknown>[],
    created: [] as Record<string, unknown>[],
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  const { state } = h
  const page = (rows: readonly unknown[]) => ({
    rows,
    page: { page: 1, pageSize: 20, total: rows.length, totalPages: 1 },
  })
  return {
    ...mod,
    get isLive() {
      return h.live.value
    },
    repository: {
      ...mod.repository,
      vehicles: {
        ...mod.repository.vehicles,
        async list() {
          return page(state.vehicles)
        },
      },
      customers: {
        ...mod.repository.customers,
        async list() {
          return page(state.customers)
        },
      },
      appointments: {
        ...mod.repository.appointments,
        async create(input: Record<string, unknown>) {
          state.created.push(input)
          return { ...input, _id: 'apt-1' }
        },
      },
    },
  }
})

const CAMRY = {
  _id: 'veh-ahmed',
  plate: 'ABC 1234',
  make: 'Toyota Camry 2023',
  owner: 'Ahmed Al-Rashid',
  customerId: 'cus-ahmed',
}
const AHMED = { _id: 'cus-ahmed', name: 'Ahmed Al-Rashid', phone: '+966 55 210 4471' }

beforeEach(() => {
  h.live.value = true
  h.state.vehicles = [{ ...CAMRY }]
  h.state.customers = [{ ...AHMED }]
  h.state.created = []
})

describe('KioskCheckIn — the phone composition', () => {
  it('names the workshop in its header, before and once a walk-in starts typing', async () => {
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'frontdesk' })

    act(() => setViewportWidth(390))

    expect(screen.getByRole('heading', { name: 'Self Check-In' })).toBeInTheDocument()
    // The phone used to drop the workshop's name from the header to save room,
    // which left the terminal carrying no brand at all. It is there at step
    // one, and still there once a plate is being typed. (jsdom does no layout,
    // so this holds that the line is rendered on a phone, not that it fits.)
    expect(screen.getByText('SALIS AUTO Workshop')).toBeVisible()

    await user.type(screen.getByLabelText('License Plate'), 'ABC 1234')

    expect(screen.getByText('SALIS AUTO Workshop')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Identify Yourself' })).toBeInTheDocument()
  })

  it('runs the whole flow on a phone: identify, vehicle, service, confirmation', async () => {
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'frontdesk' })

    act(() => setViewportWidth(390))

    await user.type(screen.getByLabelText('Phone Number'), '0552104471')
    await user.click(screen.getByRole('button', { name: /Find My Vehicle/ }))

    expect(await screen.findByRole('heading', { name: 'Select Your Vehicle' })).toBeInTheDocument()
    // Masked: a public terminal cannot hand a full identity to whoever typed.
    expect(screen.getByText(`Welcome back, ${maskName('Ahmed Al-Rashid')}`)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Toyota Camry 2023/ }))

    const service = await screen.findByRole('button', { name: 'Maintenance' })
    // One service per row on a phone, so the name is not two words wide.
    expect(service.parentElement?.className).toContain('flex-col')
    expect(service.parentElement?.className).not.toContain('grid-cols-2')
    await user.click(service)
    expect(service).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: /Confirm Check-In/ }))

    expect(await screen.findByRole('heading', { name: 'Check-In Complete' })).toBeInTheDocument()
    expect(h.state.created).toHaveLength(1)
    expect(h.state.created[0]).toMatchObject({
      serviceLabel: 'Maintenance',
      plate: 'ABC 1234',
      customerId: 'cus-ahmed',
    })
  })

  it('keeps the wide terminal on a desktop: the workshop name and two services up', async () => {
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'frontdesk' })

    expect(screen.getByText('SALIS AUTO Workshop')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Phone Number'), '0552104471')
    await user.click(screen.getByRole('button', { name: /Find My Vehicle/ }))
    await user.click(await screen.findByRole('button', { name: /Toyota Camry 2023/ }))

    const service = await screen.findByRole('button', { name: 'Maintenance' })
    expect(service.parentElement?.className).toContain('grid-cols-2')
  })

  it('stays closed at step one when there is no workshop server to check against', async () => {
    h.live.value = false
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'frontdesk' })

    act(() => setViewportWidth(390))

    await user.type(screen.getByLabelText('Phone Number'), '0552104471')
    expect(screen.getByRole('button', { name: /Find My Vehicle/ })).toBeDisabled()
    // Being unavailable is a state of the lookup, not of the workshop's name.
    expect(screen.getByText('SALIS AUTO Workshop')).toBeVisible()
  })
})
