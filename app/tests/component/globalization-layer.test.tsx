import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { AR } from '@/data/generated/ar'
import { AR_SUPPLEMENT } from '@/data/ar-supplement'
import { loadArOverrides } from '@/data/ar-overrides'
import { measureDictionaries } from '@/screens/enterprise/translation-coverage'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { GlobalizationLayer } from '@/screens/enterprise/GlobalizationLayer'

const AR_OVERRIDES = await loadArOverrides()

/** Globalization Layer (BLK-013). The locale settings are shown from the org
 *  row of `org_settings` (`GET /org-settings/effective`) and edited only in
 *  Advanced Settings; the translation coverage is measured from the
 *  dictionaries the app ships. The number on screen must be the measured one —
 *  recomputed here from the same three maps — a setting nobody chose must read
 *  as not set, and currency must read as a fixed fact, not a setting. */

const live = vi.hoisted(() => ({ api: null as unknown }))
vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get orgSettingsApi() {
      return live.api
    },
  }
})

const UNSET = {
  contactPhone: null,
  businessHours: null,
  notifyEmail: null,
  notifySms: null,
  invoiceTerms: null,
  invoiceTermsAr: null,
  invoiceFooter: null,
  invoiceFooterAr: null,
  defaultLanguage: null,
  timezone: null,
  calendar: null,
  displayPrefixes: null,
}

function effective(values: Partial<typeof UNSET>) {
  return { settings: { ...UNSET, ...values }, sources: {}, branchId: null }
}

beforeEach(() => {
  live.api = null
})

describe('GlobalizationLayer', () => {
  it('fixture build: names the missing settings read, and still measures coverage', async () => {
    const { GlobalizationLayer } = await import('@/screens/enterprise/GlobalizationLayer')
    renderWithProviders(<GlobalizationLayer />, { role: 'owner' })
    expect(await screen.findByText('org-settings/effective')).toBeInTheDocument()
    const expected = measureDictionaries(AR, AR_SUPPLEMENT, AR_OVERRIDES)
    expect(await screen.findByText(String(expected.translated))).toBeInTheDocument()
    expect(screen.getByText('Translation coverage')).toBeInTheDocument()
  })

  it('live: shows the recorded settings read-only, with currency fixed and a link to edit them', async () => {
    live.api = {
      effective: async () =>
        effective({ defaultLanguage: 'ar', timezone: 'Asia/Dubai', calendar: 'islamic-umalqura' }),
    }
    const { GlobalizationLayer } = await import('@/screens/enterprise/GlobalizationLayer')
    renderWithProviders(<GlobalizationLayer />, { role: 'owner' })
    expect(await screen.findByText('Asia/Dubai')).toBeInTheDocument()
    expect(screen.getByText('Arabic')).toBeInTheDocument()
    expect(screen.getByText('Hijri (Umm al-Qura)')).toBeInTheDocument()
    expect(screen.getByText(/Currency: SAR, fixed/)).toBeInTheDocument()
    /* One editor for the locale, not two. */
    expect(screen.queryByRole('button', { name: /save/i })).toBeNull()
    expect(screen.getByRole('link', { name: 'Change these in Advanced Settings' })).toHaveAttribute('href', '/advanced-settings')
  })

  it('live: an unset setting reads as not set, and names the zone dates fall back to', async () => {
    live.api = { effective: async () => effective({}) }
    const { GlobalizationLayer } = await import('@/screens/enterprise/GlobalizationLayer')
    renderWithProviders(<GlobalizationLayer />, { role: 'advisor' })
    expect(await screen.findAllByText('Not set')).toHaveLength(3)
    expect(screen.getByText(/Asia\/Riyadh/)).toBeInTheDocument()
    /* A role that cannot edit settings is not offered the link. */
    expect(screen.queryByRole('link', { name: 'Change these in Advanced Settings' })).toBeNull()
  })

  it('live: renders the error state when the settings read fails', async () => {
    live.api = {
      effective: async () => {
        throw new Error('locale unavailable')
      },
    }
    const { GlobalizationLayer } = await import('@/screens/enterprise/GlobalizationLayer')
    renderWithProviders(<GlobalizationLayer />, { role: 'owner' })
    expect(await screen.findByText('locale unavailable')).toBeInTheDocument()
  })
})
