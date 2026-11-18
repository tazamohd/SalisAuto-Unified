import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { KioskCheckIn } from '@/screens/portals/KioskCheckIn'
import { renderWithProviders } from './helpers/render'

/** The kiosk's own chrome. A build with no API cannot look anybody up or file
 *  a check-in, so the kiosk says so and sends the walk-in to the front desk
 *  rather than walking them through a check-in nobody records. With an API the
 *  identify step and the idle reset work. The identify logic
 *  itself — exact plate and phone matching — is `kiosk-identify.test.tsx`. */

const flags = vi.hoisted(() => ({ live: false }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return flags.live
    },
  }
})

describe('KioskCheckIn', () => {
  beforeEach(() => {
    flags.live = false
  })

  it('says it cannot check anyone in without the live server, and keeps Find disabled', async () => {
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'owner' })

    expect(screen.getByRole('heading', { name: 'Self Check-In' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/needs the workshop’s live server/)

    const phone = screen.getByLabelText('Phone Number')
    expect(phone).toHaveAttribute('type', 'tel')
    expect(screen.getByLabelText('License Plate')).toHaveAttribute('dir', 'ltr')

    await user.type(phone, '0501234567')
    expect(screen.getByRole('button', { name: /Find My Vehicle/ })).toBeDisabled()
  })

  describe('idle reset', () => {
    beforeEach(() => {
      flags.live = true
      vi.useFakeTimers({ shouldAdvanceTime: true })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('announces the countdown and clears the flow after a minute untouched', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'owner' })
      expect(screen.queryByText(/needs the workshop’s live server/)).not.toBeInTheDocument()

      await user.type(screen.getByLabelText('Phone Number'), '0501234567')
      await user.click(screen.getByRole('button', { name: /Find My Vehicle/ }))
      // No record matches this number, so the walk-in is offered a plain visit.
      expect(await screen.findByRole('button', { name: /Continue as a walk-in/ })).toBeInTheDocument()

      await act(async () => {
        vi.advanceTimersByTime(50_000)
      })
      expect(screen.getByText(/Screen resets in/)).toBeInTheDocument()

      await act(async () => {
        vi.advanceTimersByTime(12_000)
      })
      expect(screen.getByText('Identify Yourself')).toBeInTheDocument()
      expect(screen.getByLabelText('Phone Number')).toHaveValue('')
    })
  })
})
