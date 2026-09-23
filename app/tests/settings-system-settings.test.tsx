import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { STORAGE_KEYS } from '@/lib/storage'

/** `SystemSettings` (BLK-004).
 *
 *  General previously carried a `Timezone: 'Asia/Riyadh (UTC+3)'` no org row
 *  or column tracks, and a `Currency: 'SAR'` restating a fact
 *  `FinancialSettings` already shows — both dropped. `Company Name` and
 *  `Language` are real: the first from `organizationApi.taxProfile()`, the
 *  second from `usePreferences()` exactly as `UserSettings.tsx` reads it.
 *
 *  Notifications held three separate channel toggles (`Email`/`SMS`/`Push`),
 *  none backed by anything — no per-channel preference exists anywhere. What's
 *  real is the single opt-in `usePreferences().notifications`
 *  (`LanguageSelection.tsx` is where it's set), so the fiction becomes one
 *  honest row.
 *
 *  Security held a `Session Timeout` no session model has, a `2FA Required`
 *  this system cannot enforce, and a `Password Policy: 'Strong'` naming no
 *  actual rule. Replaced with three real fields from `GET /security/summary`,
 *  the same accessor `SecuritySettings.tsx` reads.
 */

const flags = vi.hoisted(() => ({ live: false }))
const org = vi.hoisted(() => ({
  profile: null as Record<string, unknown> | null,
})
)
const security = vi.hoisted(() => ({
  summary: null as Record<string, unknown> | null,
  fail: false,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return flags.live
    },
    get organizationApi() {
      return org.profile
        ? {
            taxProfile: async () => org.profile,
          }
        : null
    },
    get securityApi() {
      return security.summary || security.fail
        ? {
            summary: async () => {
              if (security.fail) throw new Error('boom')
              return security.summary
            },
          }
        : null
    },
  }
})

const PROFILE = {
  name: 'SALIS AUTO Riyadh',
  nameAr: null,
  vatNumber: '300123456700003',
  crNumber: '1010999888',
  vatRateBps: 1500,
  vatRateSource: 'deployment-configuration',
}

const SUMMARY = {
  passwordMinLength: 12,
  loginMaxAttempts: 8,
  loginLockoutSeconds: 300,
  refreshTokenTtlDays: 30,
  activeSessions: 3,
}

const FABRICATED = [
  'Asia/Riyadh (UTC+3)',
  'Email Notifications',
  'SMS Notifications',
  'Push Notifications',
  'Session Timeout',
  '2FA Required',
  'Password Policy',
  'Strong',
]

beforeEach(() => {
  flags.live = false
  org.profile = null
  security.summary = null
  security.fail = false
  window.localStorage.clear()
})

describe('SystemSettings', () => {
  it('fixture: reads no company name or security policy rather than showing hand-picked ones', async () => {
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    expect(screen.getByText(/can only be read from the API/)).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })

  it('live: shows the real company name and language, not the old fixed strings', async () => {
    flags.live = true
    org.profile = PROFILE
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner', language: 'en' })
    expect(await screen.findByText('SALIS AUTO Riyadh')).toBeInTheDocument()
    expect(screen.getByText('English')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })

  it('live: reflects the real single notifications opt-in, not three fake channels', async () => {
    flags.live = true
    org.profile = PROFILE
    window.localStorage.setItem(STORAGE_KEYS.notifications, 'off')
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    expect(await screen.findByText('Off')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })

  it('live: shows the real enforced password, lockout and session figures', async () => {
    flags.live = true
    org.profile = PROFILE
    security.summary = SUMMARY
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    expect(await screen.findByText('12 characters')).toBeInTheDocument()
    expect(screen.getByText('8')).toBeInTheDocument()
    expect(screen.getByText('30 days')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })

  it('live: a failed security read is an error state, never a substituted policy', async () => {
    flags.live = true
    org.profile = PROFILE
    security.fail = true
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    expect(await screen.findByText('Could not read the security policy')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})
