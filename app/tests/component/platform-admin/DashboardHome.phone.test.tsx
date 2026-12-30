import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { DashboardHome } from '@/screens/dashboard/DashboardHome'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Dashboard (home) at 390px: the compact phone header, the four KPI tiles two
 *  to a row, and the two lists as cards instead of tables. */
describe('DashboardHome on a phone', () => {
  it('draws the phone header, a two-column KPI grid and job cards in both languages', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      DashboardHome,
      async ({ t, label }) => {
        expect(await screen.findByText('A3F8B2C1'), label).toBeInTheDocument()
        expect(headingText(), label).toBe(t('Dashboard'))
        expect(screen.queryByTestId('page-header'), label).toBeNull()
        expect(screen.queryByRole('table'), label).toBeNull()
        const figures = screen.getByRole('region', { name: t('Key figures') })
        expect(figures.className, label).toContain('grid-cols-2')
        expect(figures.children, label).toHaveLength(4)
      },
      { role: OWNER },
    )
  })
})
