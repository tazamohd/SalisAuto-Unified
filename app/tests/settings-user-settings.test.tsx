import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserPreferencesView } from '@/data/repository'
import { renderScreen } from './helpers/render'
import { UserSettings } from '@/screens/settings/UserSettings'

/** `UserSettings` (settings/UserSettings.tsx), F-226.
 *
 *  Previously showed one hardcoded person ("Ahmed Al-Rashid",
 *  ahmed@salisauto.com, "+966 50 123 4567") regardless of who was signed in,
 *  plus a "System" theme value `PreferencesProvider` never offers (only
 *  light/dark) and a notification preference, date format and time format no
 *  column tracks.
 *
 *  What it does now, and what this file pins:
 *  - name and email come from the signed-in user's own account record, read
 *    by `GET /user-preferences` — not from the token's copy alone;
 *  - language and theme are choices the screen applies immediately through
 *    `PreferencesProvider` and persists server-side per user (`user_prefs`),
 *    so they follow the account across devices;
 *  - an anonymous/demo session (no live session) keeps the local values and
 *    says so;
 *  - the name and password belong to D-Profile and notifications to
 *    D-Notification-Settings — the screen links there and duplicates neither.
 */
const { read, update } = vi.hoisted(() => ({ read: vi.fn(), update: vi.fn() }))

vi.mock('@/data/repository', async (original) => ({
  ...await original<typeof import('@/data/repository')>(),
  userPreferencesApi: { read, update },
}))

function view(overrides: Partial<UserPreferencesView> = {}): UserPreferencesView {
  return { name: 'Branch Manager', email: 'manager@salisauto.sa', language: null, theme: null, ...overrides }
}

beforeEach(() => {
  read.mockReset().mockResolvedValue(view())
  update.mockReset().mockImplementation((patch: Partial<UserPreferencesView>) =>
    Promise.resolve({ ...view(), ...patch }),
  )
})

describe('UserSettings (demo session, no server)', () => {
  it("renders the demo role's own name and real language/theme, not the old fixed person", async () => {
    renderScreen(UserSettings, { role: 'manager', language: 'en' })

    expect(screen.queryByText('Ahmed Al-Rashid')).toBeNull()
    expect(screen.queryByText('ahmed@salisauto.com')).toBeNull()
    expect(screen.queryByText('System')).toBeNull()
    expect(screen.queryByText('+966 50 123 4567')).toBeNull()
    expect((await screen.findAllByText('English')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Dark').length).toBeGreaterThan(0)
  })

  it('reflects Arabic once the language preference is Arabic', async () => {
    renderScreen(UserSettings, { role: 'manager', language: 'ar' })
    expect((await screen.findAllByText('العربية')).length).toBeGreaterThan(0)
  })

  it('says the demo has no server behind it', async () => {
    renderScreen(UserSettings, { role: 'manager', language: 'en' })
    /* The note is keyed on the build's own `live` flag — the same condition a
     * demo build runs under — so it shows here even though this file's mock
     * hands the query an accessor. */
    expect(await screen.findByText('Not signed in to a server: your language and theme stay as they are on this device.'))
      .toBeInTheDocument()
  })
})

describe('UserSettings (live session)', () => {
  it('takes display name and email from the account record the server returns', async () => {
    read.mockResolvedValue(view({ name: 'Salma Al-Harbi', email: 'salma@salisauto.sa' }))
    renderScreen(UserSettings, { role: 'manager', language: 'en' })

    expect(await screen.findByText('Salma Al-Harbi')).toBeInTheDocument()
    expect(screen.getByText('salma@salisauto.sa')).toBeInTheDocument()
  })

  it("applies the account's saved language and theme when they differ from this device", async () => {
    read.mockResolvedValue(view({ language: 'ar', theme: 'light' }))
    renderScreen(UserSettings, { role: 'manager', language: 'en' })

    await waitFor(() => expect(document.documentElement.dir).toBe('rtl'))
    await waitFor(() => expect(document.documentElement.classList.contains('dark')).toBe(false))
  })

  it('saves a choice through the server and applies it immediately', async () => {
    const user = userEvent.setup()
    renderScreen(UserSettings, { role: 'manager', language: 'en' })
    await screen.findAllByText('Display Name')

    await user.click(screen.getByRole('button', { name: /Dark/ }))
    await waitFor(() => expect(update).toHaveBeenCalledWith({ theme: 'dark' }))
  })

  it('keeps the local values and says so when the read fails offline', async () => {
    read.mockRejectedValueOnce(Object.assign(new Error('The server could not be reached.'), { status: 0 }))
    renderScreen(UserSettings, { role: 'manager', language: 'en' })

    /* The failure is a note on the screen, and the choices stay — the offline
     * user keeps their local values and can still change them. */
    expect(await screen.findByText('You are offline. Your language and theme stay as they are on this device.'))
      .toBeInTheDocument()
    expect(screen.getAllByText('English').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Dark').length).toBeGreaterThan(0)
  })

  it('links to D-Profile for name and password and to D-Notification-Settings, duplicating neither', async () => {
    renderScreen(UserSettings, { role: 'manager', language: 'en' })

    const profileLink = await screen.findByRole('link', { name: 'Edit name and password' })
    expect(profileLink.getAttribute('href')).toBe('/profile')
    const notificationsLink = screen.getByRole('link', { name: 'Notification settings' })
    expect(notificationsLink.getAttribute('href')).toBe('/notification-settings')
    expect(screen.queryByText('Current Password')).toBeNull()
  })
})
