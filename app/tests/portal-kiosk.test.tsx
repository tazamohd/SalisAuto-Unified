import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { KioskCheckIn } from '@/screens/portals/KioskCheckIn'
import { renderWithProviders } from './helpers/render'

/** `isLive` decides whether the kiosk will look anyone up or file a check-in.
 *  It is a build-time fact (an API URL was configured), so the test flips it
 *  here and keeps the in-memory repository underneath: the flow then runs end
 *  to end against the same fixtures the rest of the suite reads. */
const transport = vi.hoisted(() => ({ live: false }))
/** When `hold` is set, a check-in is left in flight until the test settles it
 *  by hand, so one can still be pending when the terminal resets itself. */
const booking = vi.hoisted(() => ({ hold: false, settle: null as null | (() => void) }))
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const appointments = {
    ...actual.repository.appointments,
    create(input: Parameters<typeof actual.repository.appointments.create>[0]) {
      if (!booking.hold) return actual.repository.appointments.create(input)
      return new Promise((resolve) => {
        booking.settle = () => resolve({ _id: 'apt-held', ...input } as never)
      })
    },
  }
  const mocked = { ...actual, repository: { ...actual.repository, appointments } }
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
    booking.hold = false
    booking.settle = null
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
    expect(screen.getByText(/Welcome back, Ahmed Al-Rashid/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Toyota Camry 2022/ }))

    expect(await screen.findByRole('heading', { name: 'Select Service' })).toBeInTheDocument()
    const confirm = screen.getByRole('button', { name: /Confirm Check-In/ })
    expect(confirm).toBeDisabled()
    await user.click(await screen.findByRole('button', { name: 'Oil Change' }))
    expect(confirm).toBeEnabled()

    // The in-memory repository refuses writes, and the kiosk says so on the
    // step rather than showing a ticket nobody filed.
    await user.click(confirm)
    expect(await screen.findByRole('alert')).toHaveTextContent(/Saving needs the API/)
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

  /** The identify step puts a customer's name and vehicles on a public
   *  screen, so an untouched screen past step one must clear itself. */
  describe('idle reset', () => {
    const MINUTE = 60_000
    const COUNTDOWN = 15_000
    const WARNING = /This screen clears in 15 seconds/

    beforeEach(() => {
      transport.live = true
      vi.useFakeTimers({ shouldAdvanceTime: true })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    async function advance(ms: number) {
      await act(async () => {
        vi.advanceTimersByTime(ms)
      })
    }

    /** Identifies Ahmed by plate, which puts his name and car on the screen. */
    async function identifyAhmed() {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'frontdesk' })
      await user.type(screen.getByLabelText('License Plate'), 'ruh-4821')
      await user.click(screen.getByRole('button', { name: /Find My Vehicle/ }))
      expect(await screen.findByRole('heading', { name: 'Select Your Vehicle' })).toBeInTheDocument()
      expect(screen.getByText(/Ahmed Al-Rashid/)).toBeInTheDocument()
      return user
    }

    it('announces the countdown politely after a minute untouched', async () => {
      await identifyAhmed()
      const status = screen.getByRole('status')
      expect(status).toHaveAttribute('aria-live', 'polite')
      expect(status).toHaveTextContent('')

      await advance(MINUTE - 1_000)
      expect(screen.queryByText(WARNING)).toBeNull()

      await advance(1_000)
      expect(status).toHaveTextContent(WARNING)
      // Nothing is cleared while the warning is up.
      expect(screen.getByText(/Ahmed Al-Rashid/)).toBeInTheDocument()
    })

    it('clears the customer and returns to step one when the countdown runs out', async () => {
      await identifyAhmed()

      await advance(MINUTE + COUNTDOWN)

      expect(screen.getByRole('heading', { name: 'Identify Yourself' })).toBeInTheDocument()
      expect(screen.getByLabelText('License Plate')).toHaveValue('')
      expect(screen.queryByText(/Ahmed Al-Rashid/)).toBeNull()
      expect(screen.queryByText(/Toyota Camry/)).toBeNull()
      expect(screen.queryByText(WARNING)).toBeNull()
    })

    it('restarts the minute on any touch, key or pointer input', async () => {
      await identifyAhmed()

      await advance(MINUTE - 5_000)
      fireEvent.pointerDown(document.body)
      await advance(10_000)
      expect(screen.queryByText(WARNING)).toBeNull()

      fireEvent.keyDown(document.body, { key: 'Tab' })
      await advance(MINUTE - 1_000)
      expect(screen.queryByText(WARNING)).toBeNull()

      await advance(1_000)
      expect(screen.getByText(WARNING)).toBeInTheDocument()
    })

    it('cancels a running countdown when someone touches the screen', async () => {
      await identifyAhmed()

      await advance(MINUTE + 5_000)
      expect(screen.getByText(WARNING)).toBeInTheDocument()

      fireEvent.touchStart(document.body)
      expect(screen.queryByText(WARNING)).toBeNull()

      await advance(COUNTDOWN)
      expect(screen.getByRole('heading', { name: 'Select Your Vehicle' })).toBeInTheDocument()
      expect(screen.getByText(/Ahmed Al-Rashid/)).toBeInTheDocument()
    })

    it('drops a booking that answers after the terminal has reset', async () => {
      booking.hold = true
      const user = await identifyAhmed()
      await user.click(screen.getByRole('button', { name: /Toyota Camry 2022/ }))
      await user.click(await screen.findByRole('button', { name: 'Oil Change' }))
      await user.click(screen.getByRole('button', { name: /Confirm Check-In/ }))
      expect(booking.settle).not.toBeNull()

      // The server is slow; Ahmed walks away and the screen clears itself.
      await advance(MINUTE + COUNTDOWN)
      expect(screen.getByRole('heading', { name: 'Identify Yourself' })).toBeInTheDocument()

      // His booking finally lands: it must not put his ticket on the blank terminal.
      await act(async () => {
        booking.settle?.()
      })
      expect(screen.queryByRole('heading', { name: 'Check-In Complete' })).toBeNull()
      expect(screen.getByRole('heading', { name: 'Identify Yourself' })).toBeInTheDocument()
    })

    it('does not run on step one, where nobody has been identified', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'frontdesk' })
      await user.type(screen.getByLabelText('Phone Number'), '055')

      await advance(MINUTE + COUNTDOWN)

      expect(screen.queryByText(WARNING)).toBeNull()
      expect(screen.getByLabelText('Phone Number')).toHaveValue('055')
    })
  })
})
