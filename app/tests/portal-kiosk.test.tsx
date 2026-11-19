import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { KioskCheckIn, maskName } from '@/screens/portals/KioskCheckIn'
import { renderWithProviders } from './helpers/render'

/** `isLive` decides whether the kiosk will look anyone up or file a check-in.
 *  It is a build-time fact (an API URL was configured), so the test flips it
 *  here and keeps the in-memory repository underneath: the flow then runs end
 *  to end against the same fixtures the rest of the suite reads. */
const transport = vi.hoisted(() => ({ live: false }))
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const mocked = { ...actual }
  Object.defineProperty(mocked, 'isLive', { get: () => transport.live, enumerable: true })
  return mocked
})

/** The kiosk as it stands: identify by phone or plate, pick one of the
 *  vehicles that lookup really found (never a sample car), pick a service,
 *  confirm.
 *
 *  A fixture build (`isLive` false) draws the identify step and offers no
 *  lookup. The in-memory repository refuses writes, so the ticket step is not
 *  reachable from this suite; the refusal itself is asserted instead. */
describe('KioskCheckIn', () => {
  afterEach(() => {
    transport.live = false
  })

  it('draws the identify step on a fixture build and offers no lookup without a server', async () => {
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'owner' })

    expect(screen.getByRole('heading', { name: 'Self Check-In' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Identify Yourself' })).toBeInTheDocument()

    const phone = screen.getByLabelText('Phone Number')
    expect(phone).toHaveAttribute('type', 'tel')
    expect(phone).toHaveAttribute('dir', 'ltr')
    expect(screen.getByLabelText('License Plate')).toHaveAttribute('dir', 'ltr')

    await user.type(phone, '0552104471')
    expect(screen.getByRole('button', { name: /Find My Vehicle/ })).toBeDisabled()
  })

  it('finds the vehicle by its plate in any formatting and carries it to the service step', async () => {
    transport.live = true
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'owner' })

    const find = screen.getByRole('button', { name: /Find My Vehicle/ })
    expect(find).toBeDisabled()

    // Stored as "RUH 4821"; typed with a dash and in lower case.
    await user.type(screen.getByLabelText('License Plate'), 'ruh-4821')
    await user.click(find)

    expect(await screen.findByRole('heading', { name: 'Select Your Vehicle' })).toBeInTheDocument()
    /* The kiosk greets by a masked name: a public terminal cannot hand a full
     *  identity to whoever typed the phone number. The screen's own mask
     *  function defines what appears. */
    expect(screen.getByText(`Welcome back, ${maskName('Ahmed Al-Rashid')}`)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Toyota Camry 2022/ }))

    expect(await screen.findByRole('heading', { name: 'Select Service' })).toBeInTheDocument()
    const confirm = screen.getByRole('button', { name: /Confirm Check-In/ })
    expect(confirm).toBeDisabled()
    await user.click(await screen.findByRole('button', { name: 'Oil Change' }))
    expect(confirm).toBeEnabled()

    // The in-memory repository refuses writes, and the kiosk says so on the
    // step rather than showing a ticket nobody filed.
    await user.click(confirm)
    expect(await screen.findByRole('alert')).toHaveTextContent(/Saving needs the workshop's server/)
    expect(screen.queryByRole('heading', { name: 'Check-In Complete' })).toBeNull()

    // Back from the service step returns to the vehicles this lookup found.
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(await screen.findByRole('heading', { name: 'Select Your Vehicle' })).toBeInTheDocument()
  })

  it('says so when nothing is on file, and offers to go on as a walk-in', async () => {
    transport.live = true
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'owner' })

    await user.type(screen.getByLabelText('Phone Number'), '0599999999')
    await user.click(screen.getByRole('button', { name: /Find My Vehicle/ }))

    expect(await screen.findByRole('heading', { name: 'No vehicle on file' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Toyota/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Continue as a walk-in' }))
    expect(await screen.findByRole('heading', { name: 'Select Service' })).toBeInTheDocument()
  })
})
