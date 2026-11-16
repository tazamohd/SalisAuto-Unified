import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** `UserSettings` (settings/UserSettings.tsx, F-226).
 *
 *  Previously showed one hardcoded person ("Ahmed Al-Rashid",
 *  ahmed@salisauto.com, "+966 50 123 4567") regardless of who was signed in,
 *  plus a "System" theme value `PreferencesProvider` never offers (only
 *  light/dark). The point of this file: the name comes from the session in
 *  force, language/theme are the live preferences and this screen changes
 *  them, and the notification summary is the caller's own server rows — with
 *  honest loading, error and no-API states rather than an invented count.
 */
const api = vi.hoisted(() => ({
  current: null as null | { list: ReturnType<typeof vi.fn>; setPush: ReturnType<typeof vi.fn>; devices: ReturnType<typeof vi.fn> },
}))

vi.mock('@/data/repository/apis-notification-preferences', () => ({
  get notificationPreferencesApi() {
    return api.current
  },
}))

const { UserSettings } = await import('@/screens/settings/UserSettings')

const ROWS = [
  { category: 'job', push: true },
  { category: 'appointment', push: true },
  { category: 'invoice', push: false },
  { category: 'stock', push: true },
  { category: 'system', push: false },
]

beforeEach(() => {
  api.current = null
})

describe('UserSettings', () => {
  it("renders the demo role's own name and real language/theme, not the old fixed person", async () => {
    renderScreen(UserSettings, { role: 'manager', language: 'en' })

    expect(screen.queryByText('Ahmed Al-Rashid')).toBeNull()
    expect(screen.queryByText('ahmed@salisauto.com')).toBeNull()
    expect(screen.queryByText('System')).toBeNull()
    expect(screen.queryByText('+966 50 123 4567')).toBeNull()
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('reflects Arabic once the language preference is Arabic', async () => {
    renderScreen(UserSettings, { role: 'manager', language: 'ar' })
    expect(screen.getByRole('button', { name: 'العربية' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('changes the theme and the language for real', async () => {
    renderScreen(UserSettings, { role: 'manager', language: 'en' })

    fireEvent.click(screen.getByRole('button', { name: 'Light' }))
    expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'العربية' }))
    expect(screen.getByRole('button', { name: 'العربية' })).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
  })

  it('without the live service says so and shows no invented notification count', async () => {
    renderScreen(UserSettings, { role: 'manager', language: 'en' })
    expect(screen.getByText(/nothing to show without the live service/)).toBeInTheDocument()
    expect(screen.queryByText(/\d+\/\d+/)).toBeNull()
  })

  it("summarises the caller's own push preferences from the server", async () => {
    api.current = { list: vi.fn().mockResolvedValue({ rows: ROWS }), setPush: vi.fn(), devices: vi.fn() }
    renderScreen(UserSettings, { role: 'technician', language: 'en' })

    expect(await screen.findByText('3/5')).toBeInTheDocument()
    expect(api.current.list).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('link', { name: /Manage notifications/ })).toHaveAttribute('href', '/notification-settings')
  })

  it('shows an error with a retry when the preferences cannot be read', async () => {
    api.current = { list: vi.fn().mockRejectedValue(new Error('500')), setPush: vi.fn(), devices: vi.fn() }
    renderScreen(UserSettings, { role: 'manager', language: 'en' })

    expect(await screen.findByRole('button', { name: /Retry|Try again/ })).toBeInTheDocument()
    expect(screen.queryByText(/\d+\/\d+/)).toBeNull()
  })
})
