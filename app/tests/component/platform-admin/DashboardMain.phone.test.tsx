import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { DashboardMain } from '@/screens/dashboard/DashboardMain'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/* The demo job cards carry no totals, so the trend chart would not draw. These
 * two do. */
vi.mock('@/data/useCollection', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/useCollection')>()),
  useCollection: (key: string) => ({
    data:
      key === 'jobs'
        ? [
            { id: 'JOB-1', st: 'completed', total: 'SAR 1,200' },
            { id: 'JOB-2', st: 'checkin', total: 'SAR 900' },
          ]
        : [{ name: 'Sample Technician', rating: 4.5, jobs: 2 }],
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  }),
}))

/** Dashboard (analytics) at 390px: the compact phone header, KPI tiles two to a
 *  row, a full-width trend chart and the technician ranking as cards. */
describe('DashboardMain on a phone', () => {
  it('draws the phone header, a two-column KPI grid and a full-width chart in both languages', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      DashboardMain,
      async ({ t, label }) => {
        const chart = await screen.findByRole('img', { name: t('Revenue sparkline') })
        expect(chart.getAttribute('class'), label).toContain('w-full')
        expect(chart.getAttribute('class'), label).not.toContain('max-w-')
        expect(headingText(), label).toBe(t('Dashboard'))
        expect(screen.queryByRole('table'), label).toBeNull()
        const figures = screen.getByRole('region', { name: t('Key figures') })
        expect(figures.className, label).toContain('grid-cols-2')
        expect(figures.children, label).toHaveLength(4)
        expect(screen.getByText(t('Top Technicians')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })
})
