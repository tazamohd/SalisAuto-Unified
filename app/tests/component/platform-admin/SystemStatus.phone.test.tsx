import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { SystemStatus } from '@/screens/admin/SystemStatus'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

vi.mock('@/data/repository/apis-system-status', () => ({
  systemStatusApi: {
    get: async () => ({
      checkedAt: '2026-11-07T08:00:00.000Z',
      database: { ready: true },
      health: null,
      retention: null,
      backupDrill: null,
      integrations: { total: 0, healthy: 0, failing: 0, unchecked: 0 },
    }),
  },
}))
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  integrationCenterApi: { list: async () => ({ integrations: [] }) },
}))

/** System status at 390px: the phone header, Refresh full width under it, the
 *  tiles and the lists in one column. */
describe('SystemStatus on a phone', () => {
  it('draws the phone header, a full-width Refresh and the tiles, in both languages', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      SystemStatus,
      async ({ t, label }) => {
        expect(await screen.findByText(t('Never run')), label).toBeInTheDocument()
        expect(headingText(), label).toBe(t('System status'))
        expect(screen.queryByTestId('page-header'), label).toBeNull()
        expect(screen.getByRole('button', { name: t('Refresh') }).className, label).toContain('w-full')
        expect(await screen.findByText(t('No integrations')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })
})
