import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { STORAGE_KEYS } from '@/lib/storage'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { SystemSettings } from '@/screens/settings/SystemSettings'

/** `SystemSettings` (BLK-004 bucket K).
 *
 *  Previously eleven hand-picked values across three sections, none read
 *  from anywhere: `Company Name: 'SALIS Auto'`, `Timezone: 'Asia/Riyadh
 *  (UTC+3)'`, `Language: 'English'`, `Currency: 'SAR'`,
 *  `Email`/`SMS`/`Push Notifications` toggles, and a `Session Timeout`/`2FA
 *  Required`/`Password Policy` trio that duplicated `SecuritySettings`'
 *  own (previously fabricated) fields.
 *
 *  Checked directly like `SecuritySettings`/`FinancialSettings` before it:
 *  `Company Name` (`organizationApi.taxProfile()`), `Language`
 *  (`usePreferences()`) and `Currency` (the same enforced fact
 *  `FinancialSettings` shows) are real. `Timezone` has no backing anywhere
 *  in the schema and is dropped. `Security` now shows three of
 *  `SecuritySettings`' own real fields (`GET /security/summary`) rather
 *  than the fabricated 2FA toggle and "Strong" password-policy label.
 *
 *  The per-channel `Email`/`SMS`/`Push Notifications` toggles stay dropped
 *  (no per-channel preference exists), but the single real, persisted
 *  `usePreferences().notifications` opt-in — already set from
 *  `LanguageSelection.tsx` during onboarding, previously not surfaced
 *  anywhere in Settings — is now shown as one honest `Notifications` row.
 */

const flags = vi.hoisted(() => ({ live: false }))
const org = vi.hoisted(() => ({
  profile: null as Record<string, unknown> | null,
  fail: false,
  /** The server answers 404: no organization row for this account. */
  missing: false,
}))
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
      return org.profile || org.fail || org.missing
        ? {
            taxProfile: async () => {
              if (org.fail) throw new Error('boom')
              if (org.missing) throw new mod.RepositoryError('not_found', 'Organization not found.', { status: 404 })
              return org.profile
            },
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

const FABRICATED = ['Asia/Riyadh (UTC+3)', 'Email Notifications', 'SMS Notifications', 'Push Notifications', '2FA Required', 'Strong', '30 minutes']

beforeEach(() => {
  flags.live = false
  org.profile = null
  org.fail = false
  org.missing = false
  security.summary = null
  security.fail = false
  window.localStorage.clear()
})

describe('SystemSettings', () => {
  it('fixture: reads nothing at all rather than showing hand-picked values', async () => {
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    expect(screen.getAllByText(/can only be read from the API/).length).toBeGreaterThan(0)
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })

  it('live: shows the real organization name and language, not the old fixed values', async () => {
    flags.live = true
    org.profile = PROFILE
    security.summary = SUMMARY
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner', language: 'en' })
    expect(await screen.findByText('SALIS AUTO Riyadh')).toBeInTheDocument()
    expect(screen.getByText('English')).toBeInTheDocument()
    expect(screen.queryByText('SALIS Auto')).not.toBeInTheDocument()
  })

  it('live: shows the real enforced security fields, not the fabricated 2FA/policy trio', async () => {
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

  it('live: reflects the real single notifications opt-in, not a fabricated channel', async () => {
    flags.live = true
    org.profile = PROFILE
    security.summary = SUMMARY
    window.localStorage.setItem(STORAGE_KEYS.notifications, 'off')
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    await screen.findByText('SALIS AUTO Riyadh')
    expect(screen.getByText('Off')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })

  it('live: a failed organization read is an error state, never a substituted name', async () => {
    flags.live = true
    org.fail = true
    security.summary = SUMMARY
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    expect(await screen.findByText('Could not read organization details')).toBeInTheDocument()
  })

  it('live: a missing organization record is an empty state, and the security card still loads', async () => {
    flags.live = true
    org.missing = true
    security.summary = SUMMARY
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    expect(await screen.findByText('Organization not set up yet')).toBeInTheDocument()
    expect(screen.queryByText('Could not read organization details')).not.toBeInTheDocument()
    expect(await screen.findByText('12 characters')).toBeInTheDocument()
  })

  it('live: a failed security read is an error state, never a substituted policy', async () => {
    flags.live = true
    org.profile = PROFILE
    security.fail = true
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    expect(await screen.findByText('Could not read the security policy')).toBeInTheDocument()
  })
})
