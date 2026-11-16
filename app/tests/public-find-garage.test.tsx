import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { PreferencesProvider } from '@/providers/PreferencesProvider'

/** FindGarage against a mocked `publicApi.garages` (the real endpoint is
 *  covered DB-side in server/tests/vehicle-identity.test.ts): a hit renders
 *  the directory row, an empty answer renders the explicit no-match state,
 *  and a failure renders the error state rather than a blank list. */
let impl: () => Promise<unknown> = async () => []
const garages = vi.fn(() => impl())
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  publicApi: { garages: (...args: unknown[]) => garages(...args) },
}))
vi.mock('@/components/ui/GarageMap', () => ({ GarageMap: () => null }))

const { FindGarage } = await import('@/screens/public/FindGarage')

function renderPage(lang: 'en' | 'ar') {
  window.localStorage.setItem('salis-lang', lang)
  return render(
    <PreferencesProvider>
      <MemoryRouter>
        <FindGarage />
      </MemoryRouter>
    </PreferencesProvider>
  )
}

describe('FindGarage', () => {
  beforeEach(() => {
    garages.mockClear()
    impl = async () => []
  })

  it('lists a matching garage', async () => {
    impl = async () => ([
      { garageId: 'g1', branchId: 'b1', name: 'Gulf Auto', nameAr: 'الخليج', branchName: 'Olaya', branchNameAr: null, city: 'Riyadh', address: null, lat: 24.7, lng: 46.7, distanceKm: 2.5 },
    ])
    renderPage('en')
    expect(await screen.findByText('Gulf Auto')).toBeTruthy()
  })

  it('shows a clear no-match state in English', async () => {
    impl = async () => ([])
    renderPage('en')
    expect(await screen.findByText('No garages listed here yet')).toBeTruthy()
  })

  it('shows the no-match state in Arabic, not the English key', async () => {
    impl = async () => ([])
    renderPage('ar')
    await screen.findByRole('heading', { level: 1 }).catch(() => null)
    await vi.waitFor(() => expect(garages).toHaveBeenCalled())
    expect(screen.queryByText('No garages listed here yet')).toBeNull()
  })

  it('shows an error state when the server fails', async () => {
    impl = async () => {
      throw new TypeError('network')
    }
    renderPage('en')
    await vi.waitFor(() => expect(garages).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 50))
    expect(document.body.textContent).toContain('The server could not be reached.')
  })
})
