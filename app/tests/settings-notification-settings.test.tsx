import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { NotificationSettings } from '@/screens/settings/NotificationSettings'

/** `NotificationSettings` (settings/NotificationSettings.tsx), over
 *  `GET|PUT /notification-preferences` and `GET /devices/push-tokens`.
 *
 *  Push is the only channel that exists, so there is one switch per category
 *  and email/SMS are said to be unavailable rather than drawn as switches that
 *  would save nothing. Without an API the screen says so and shows no
 *  preferences it could not have read.
 */
const { list, setPush, devices } = vi.hoisted(() => ({ list: vi.fn(), setPush: vi.fn(), devices: vi.fn() }))

vi.mock('@/data/repository/apis-notification-preferences', () => ({
  notificationPreferencesApi: { list, setPush, devices },
}))

const { NotificationSettings } = await import('@/screens/settings/NotificationSettings')

const ROWS = [
  { category: 'job', push: true },
  { category: 'appointment', push: true },
  { category: 'invoice', push: false },
  { category: 'stock', push: true },
  { category: 'system', push: true },
]

beforeEach(() => {
  list.mockReset().mockResolvedValue({ rows: ROWS })
  setPush.mockReset().mockResolvedValue(undefined)
  devices.mockReset().mockResolvedValue({ rows: [] })
})

describe('NotificationSettings', () => {
  it('draws one switch per category with the server default filled in', async () => {
    renderScreen(NotificationSettings, { role: 'owner' })

    const invoices = await screen.findByRole('switch', { name: /Invoices/ })
    expect(invoices).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('switch', { name: /Job cards/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getAllByRole('switch')).toHaveLength(5)
  })

  it('saves the new value for that category and nothing else', async () => {
    renderScreen(NotificationSettings, { role: 'owner' })

    fireEvent.click(await screen.findByRole('switch', { name: /Stock/ }))

    await waitFor(() => expect(setPush).toHaveBeenCalledTimes(1))
    expect(setPush).toHaveBeenCalledWith('stock', false)
  })

  it('says email and SMS are unavailable and offers no switch for them', async () => {
    renderScreen(NotificationSettings, { role: 'owner' })

    await screen.findByRole('switch', { name: /Invoices/ })
    expect(screen.getByText(/Email and SMS notices are not available/)).toBeInTheDocument()
    expect(screen.queryByRole('switch', { name: /Email|SMS/ })).toBeNull()
  })

  it('says plainly when no phone is registered, and lists one that is', async () => {
    renderScreen(NotificationSettings, { role: 'owner' })
    expect(await screen.findByText('No devices registered')).toBeInTheDocument()

    devices.mockResolvedValue({
      rows: [{ id: '01D', platform: 'android', provider: 'fcm', locale: 'ar', lastSeenAt: '2026-11-01T08:30:00.000Z' }],
    })
    renderScreen(NotificationSettings, { role: 'owner' })
    const device = (await screen.findByText('Android')).closest('li')!
    expect(within(device).getByText('2026-11-01 08:30')).toBeInTheDocument()
  })

  it('shows a retryable error when the preferences cannot be read', async () => {
    list.mockRejectedValue(new Error('boom'))
    renderScreen(NotificationSettings, { role: 'owner' })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('switch')).toBeNull()
  })
})
