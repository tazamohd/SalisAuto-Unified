import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { CannedJobs } from '@/screens/workshop/CannedJobs'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText, OWNER } from './_helpers/renderScreen'

/* The demo catalog is empty and read-only, so these cards come from a mock that
 * answers the `q` parameter the way the server's name search does. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  isLive: true,
}))
vi.mock('@/data/useCollection', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/useCollection')>()),
  useCollection: (_key: string, query?: { q?: string }) => ({
    data: [{ _id: 'c1', name: 'Sample Package', category: 'Maintenance', priceHalalas: 25000, lineCount: 2, active: true }].filter(
      (row) => !query?.q || row.name.includes(query.q),
    ),
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  }),
}))

/** Canned Jobs at 390px: search above the list, one card per package with its
 *  actions, and the editor as a full-screen sheet. */
describe('CannedJobs on a phone', () => {
  it('puts search first, then New Package, then a card per package, in both languages', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      CannedJobs,
      async ({ t, label }) => {
        expect(await screen.findByText('Sample Package'), label).toBeInTheDocument()
        expect(headingText(), label).toBe(t('Canned Jobs'))
        expect(screen.queryByTestId('page-header'), label).toBeNull()
        const search = screen.getByRole('searchbox')
        const create = screen.getByRole('button', { name: new RegExp(t('New Package')) })
        expect(search.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING, label).toBeTruthy()
        expect(screen.getByRole('button', { name: new RegExp(t('Edit')) }), label).toBeInTheDocument()
        fireEvent.click(create)
        const sheet = screen.getByRole('dialog')
        expect(within(sheet).getByRole('button', { name: t('Save Package') }), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })

  it('says so when the search matches no package', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      CannedJobs,
      async ({ t, label }) => {
        fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'zzz' } })
        expect(await screen.findByText(t('No packages match the search')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })
})
