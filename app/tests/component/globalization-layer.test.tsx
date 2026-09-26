import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { AR } from '@/data/generated/ar'
import { AR_SUPPLEMENT } from '@/data/ar-supplement'
import { AR_OVERRIDES } from '@/data/ar-overrides'
import { measureDictionaries } from '@/screens/enterprise/translation-coverage'
import { renderWithProviders } from '../helpers/render'

/** Globalization Layer (BLK-013). The locale settings are the organization's
 *  own row (`GET /organization/locale`); the translation coverage is measured
 *  from the dictionaries the app ships. The number on screen must be the
 *  measured one — recomputed here from the same three maps — and currency
 *  must read as a fixed fact, not a setting. */

const live = vi.hoisted(() => ({ api: null as unknown }))
vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get adminRemainderApi() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

describe('GlobalizationLayer', () => {
  it('fixture build: names the missing settings read, and still measures coverage', async () => {
    const { GlobalizationLayer } = await import('@/screens/enterprise/GlobalizationLayer')
    renderWithProviders(<GlobalizationLayer />, { role: 'owner' })
    expect(await screen.findByText('organization/locale')).toBeInTheDocument()
    const expected = measureDictionaries(AR, AR_SUPPLEMENT, AR_OVERRIDES)
    expect(await screen.findByText(String(expected.translated))).toBeInTheDocument()
    expect(screen.getByText('Translation coverage')).toBeInTheDocument()
  })

  it('live: shows the organization’s real settings, with currency fixed', async () => {
    live.api = {
      orgLocale: async () => ({
        defaultLanguage: 'ar',
        timezone: 'Asia/Riyadh',
        calendar: 'both',
        numberFormat: 'latn',
        currency: 'SAR',
        currencyConfigurable: false,
      }),
    }
    const { GlobalizationLayer } = await import('@/screens/enterprise/GlobalizationLayer')
    renderWithProviders(<GlobalizationLayer />, { role: 'owner' })
    expect(await screen.findByDisplayValue('Asia/Riyadh')).toBeInTheDocument()
    expect(screen.getByText(/Currency: SAR, fixed/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save locale settings' })).toBeInTheDocument()
  })

  it('live: refuses to save a time zone the runtime does not know', async () => {
    live.api = {
      orgLocale: async () => ({
        defaultLanguage: 'en',
        timezone: 'Asia/Dubai',
        calendar: 'gregorian',
        numberFormat: 'arab',
        currency: 'SAR',
        currencyConfigurable: false,
      }),
    }
    const { GlobalizationLayer } = await import('@/screens/enterprise/GlobalizationLayer')
    renderWithProviders(<GlobalizationLayer />, { role: 'manager' })
    const zone = await screen.findByDisplayValue('Asia/Dubai')
    fireEvent.change(zone, { target: { value: 'Mars/Olympus_Mons' } })
    expect(screen.getByText('Not a recognised IANA time zone.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save locale settings' })).toBeDisabled()
  })

  it('live: renders the error state when the settings read fails', async () => {
    live.api = {
      orgLocale: async () => {
        throw new Error('locale unavailable')
      },
    }
    const { GlobalizationLayer } = await import('@/screens/enterprise/GlobalizationLayer')
    renderWithProviders(<GlobalizationLayer />, { role: 'owner' })
    expect(await screen.findByText('locale unavailable')).toBeInTheDocument()
  })
})
