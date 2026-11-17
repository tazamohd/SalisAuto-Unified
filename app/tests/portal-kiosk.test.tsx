import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { KioskCheckIn } from '@/screens/portals/KioskCheckIn'
import { renderWithProviders } from './helpers/render'

/** The kiosk's surface on either side of the API, and what it does when the
 *  person who identified themselves walks away.
 *
 *  Without a live API the kiosk stays closed at step one (BLK-002): there are
 *  no workshop records to identify a walk-in against. With one, the identify
 *  step puts a customer's name and vehicles on a public screen — so an
 *  untouched screen past step one must clear itself. `kiosk-identify.test.tsx`
 *  pins the matching rules; this pins the surface around them. */

const live = vi.hoisted(() => ({ value: false }))
/** A booking the test answers by hand, so one can still be in flight when the
 *  terminal resets. */
const booking = vi.hoisted(() => ({ settle: null as null | ((row: unknown) => void) }))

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
      services: {
        ...mod.repository.services,
        async list() {
          return page([['Wrench', 'Oil Change']])
        },
      },
      appointments: {
        ...mod.repository.appointments,
        create(input: object) {
          return new Promise((resolve) => {
            booking.settle = () => resolve({ _id: 'apt-ahmed', ...input })
          })
        },
      },
    },
  }
})

beforeEach(() => {
  live.value = false
  booking.settle = null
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

  describe('idle reset', () => {
    const MINUTE = 60_000
    const COUNTDOWN = 15_000
    const WARNING = /This screen clears in 15 seconds/

    beforeEach(() => {
      live.value = true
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

    /** Identifies Ahmed, which puts his name and car on the screen. */
    async function identifyAhmed() {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'frontdesk' })
      await user.type(screen.getByLabelText('Phone Number'), '0552104471')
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
      expect(screen.getByLabelText('Phone Number')).toHaveValue('')
      expect(screen.queryByText(/Ahmed Al-Rashid/)).toBeNull()
      expect(screen.queryByText('Toyota Camry 2023')).toBeNull()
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
      const user = await identifyAhmed()
      await user.click(screen.getByRole('button', { name: /Toyota Camry 2023/ }))
      await user.click(await screen.findByRole('button', { name: /Oil Change/ }))
      await user.click(screen.getByRole('button', { name: /Confirm Check-In/ }))
      expect(booking.settle).not.toBeNull()

      // The server is slow; Ahmed walks away and the screen clears itself.
      await advance(MINUTE + COUNTDOWN)
      expect(screen.getByRole('heading', { name: 'Identify Yourself' })).toBeInTheDocument()

      // His booking finally lands: it must not put his ticket on the blank terminal.
      await act(async () => {
        booking.settle?.(null)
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
