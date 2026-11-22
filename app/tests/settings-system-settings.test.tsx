import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { STORAGE_KEYS } from '@/lib/storage'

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
/** What `GET /diagnostics/integrations` answers, as the banner reads it. */
const delivery = vi.hoisted(() => ({
  statuses: null as { id: string; configured: boolean; requires: string[]; state: string; dependency: string }[] | null,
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
    get diagnostics() {
      return delivery.statuses || delivery.fail
        ? {
            integrations: async () => {
              if (delivery.fail) throw new Error('refused')
              return { integrations: delivery.statuses }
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
  delivery.statuses = null
  delivery.fail = false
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

/** The message-delivery banner (P0-1): while the deployment has no SMS or
 *  email provider, Settings must say so in Arabic and English — password
 *  resets, staff invites and estimate approval codes otherwise refuse with 503
 *  and the garage owner has nowhere to learn why. The banner reads
 *  `GET /diagnostics/integrations` (`diagnostics.integrations()`), whose
 *  `otp_sms`/`messaging`/`email` entries carry the honest `configured` flag
 *  and the env keys the deployment is missing. The fixtures below mirror what
 *  that endpoint answers when unconfigured and when live. */
describe('SystemSettings message-delivery banner', () => {
  const BANNER_TITLE = 'No message provider is configured on this deployment'

  const UNCONFIGURED_DELIVERY = [
    {
      id: 'email',
      configured: false,
      requires: ['SMTP_HOST', 'EMAIL_FROM', 'APP_PUBLIC_URL'],
      state: 'unconfigured: invites, resets and receipts refuse with 503 until SMTP is configured',
      dependency: 'SMTP relay',
    },
    {
      id: 'messaging',
      configured: false,
      requires: ['MESSAGING_PROVIDER_URL', 'MESSAGING_PROVIDER_TOKEN', 'MESSAGING_SENDER_ID', 'MESSAGING_WEBHOOK_SECRET'],
      state: 'unconfigured: campaign, automation and reminder dispatch refuse with 503 until a provider is deployed',
      dependency: 'SMS/WhatsApp provider (Unifonic)',
    },
    {
      id: 'otp_sms',
      configured: false,
      requires: ['OTP_TRANSPORT', 'SMS provider credentials'],
      state: 'unconfigured: approval OTP refuses with 503 until a messaging provider is set',
      dependency: 'SMS messaging provider',
    },
  ]

  const CONFIGURED_DELIVERY = [
    {
      id: 'email',
      configured: true,
      requires: ['SMTP_HOST', 'EMAIL_FROM', 'APP_PUBLIC_URL'],
      state: 'live: SMTP via smtp.salisauto.test:587, TLS required',
      dependency: 'SMTP relay',
    },
    {
      id: 'messaging',
      configured: true,
      requires: ['MESSAGING_PROVIDER_URL', 'MESSAGING_PROVIDER_TOKEN', 'MESSAGING_SENDER_ID', 'MESSAGING_WEBHOOK_SECRET'],
      state: 'live: Unifonic SMS (WhatsApp not configured); 5 messages per number per hour',
      dependency: 'SMS/WhatsApp provider (Unifonic)',
    },
    {
      id: 'otp_sms',
      configured: true,
      requires: ['OTP_TRANSPORT', 'SMS provider credentials'],
      state: 'live transport: codes are delivered',
      dependency: 'SMS messaging provider',
    },
  ]

  it('live: warns that nothing can be sent while SMS and email are unconfigured', async () => {
    flags.live = true
    org.profile = PROFILE
    security.summary = SUMMARY
    delivery.statuses = UNCONFIGURED_DELIVERY
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    const banner = await screen.findByRole('alert')
    expect(banner.textContent).toContain(BANNER_TITLE)
    /* What cannot go out, named per channel rather than one blurred sentence. */
    expect(banner.textContent).toContain('Password-reset emails and staff invitations cannot be sent.')
    expect(banner.textContent).toContain("Estimate approval codes cannot reach the customer's phone.")
    /* The env keys the deployment has to set, shown as keys, not prose. */
    expect(banner.textContent).toContain('SMTP_HOST')
    expect(banner.textContent).toContain('MESSAGING_PROVIDER_URL')
    expect(banner.textContent).toContain('OTP_TRANSPORT')
  })

  it('live: the same banner speaks Arabic', async () => {
    flags.live = true
    org.profile = PROFILE
    security.summary = SUMMARY
    delivery.statuses = UNCONFIGURED_DELIVERY
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner', language: 'ar' })
    const banner = await screen.findByRole('alert')
    expect(banner.textContent).toContain('لا يوجد مزوّد لإرسال الرسائل مُهيّأ في هذا النشر')
    expect(banner.textContent).toContain('لا يمكن إرسال رسائل إعادة تعيين كلمة المرور ودعوات الموظفين.')
    expect(banner.textContent).toContain('لا يمكن وصول رموز الموافقة على عرض السعر إلى هاتف العميل.')
    expect(banner.textContent).toContain('عيّن مفاتيح المزوّد على هذا النشر ثم أعد تشغيل الواجهة البرمجية.')
  })

  it('live: every delivery channel configured — no banner', async () => {
    flags.live = true
    org.profile = PROFILE
    security.summary = SUMMARY
    delivery.statuses = CONFIGURED_DELIVERY
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    await screen.findByText('SALIS AUTO Riyadh')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByText(BANNER_TITLE)).not.toBeInTheDocument()
  })

  it('live: a refused diagnostics read omits the banner and leaves the cards working', async () => {
    flags.live = true
    org.profile = PROFILE
    security.summary = SUMMARY
    delivery.fail = true
    const { SystemSettings } = await import('@/screens/settings/SystemSettings')
    renderScreen(SystemSettings, { role: 'owner' })
    await screen.findByText('SALIS AUTO Riyadh')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(await screen.findByText('12 characters')).toBeInTheDocument()
  })
})
