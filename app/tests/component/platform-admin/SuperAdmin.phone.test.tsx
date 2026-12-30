import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { SuperAdmin } from '@/screens/admin/SuperAdmin'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

const live = vi.hoisted(() => ({ api: null as Record<string, () => Promise<unknown>> | null }))

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  get platformApi() {
    return live.api
  },
}))
// The impersonation panel reads its own API and has its own suite.
vi.mock('@/screens/admin/ImpersonationPanel', () => ({ ImpersonationPanel: () => null }))

const api = {
  listOrganizations: async () => ({
    rows: [
      {
        id: 'o1',
        name: 'Sample Garage',
        nameAr: null,
        plan: 'starter',
        status: 'active',
        createdAt: '2026-09-01T08:00:00.000Z',
        users: { total: 3, active: 3 },
      },
    ],
    summary: { organizations: 12, active: 11, suspended: 1, users: 340, activeUsers: 301 },
  }),
  listAudit: async () => ({ rows: [] }),
}

/** Platform console at 390px: the phone header, the KPIs two to a row and a
 *  full-width way into the organization directory. */
describe('SuperAdmin on a phone', () => {
  it('draws a two-column KPI grid and a full-width directory link, in both languages', async () => {
    setViewportWidth(390)
    live.api = api
    await forEachLanguage(
      SuperAdmin,
      async ({ t, label }) => {
        expect(await screen.findByText('Sample Garage'), label).toBeInTheDocument()
        expect(headingText(), label).toBe(t('Super Admin'))
        expect(screen.queryByTestId('page-header'), label).toBeNull()
        const kpi = screen.getByText(t('Organizations'))
        expect(kpi.closest('.grid')?.className, label).toContain('grid-cols-2')
        expect(screen.getByRole('link', { name: t('View all organizations') }).className, label).toContain('min-h-11')
        expect(screen.getByText(t('No platform activity yet')), label).toBeInTheDocument()
      },
      { role: 'superadmin' },
    )
  })

  it('keeps the demo build’s empty state', async () => {
    setViewportWidth(390)
    live.api = null
    await forEachLanguage(
      SuperAdmin,
      async ({ t, label }) => {
        expect(await screen.findByText(t('Platform administration needs the live API')), label).toBeInTheDocument()
        expect(headingText(), label).toBe(t('Super Admin'))
      },
      { role: 'superadmin' },
    )
  })
})
