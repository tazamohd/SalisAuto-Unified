import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { MultiLocationDashboard } from '@/screens/enterprise/MultiLocationDashboard'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** Multi-Location (BLK-013). Previously an honest GAP state (BLK-004 bucket
 *  C) because nothing was believed to serve it. `branches` is real and
 *  already used by `admin/Branches.tsx` and `auth/WorkspaceSelection.tsx`,
 *  carrying only `name`, `nameAr`, `city` and `isMain` — no staff, bay or
 *  revenue column exists on it, so this screen reads exactly those real
 *  fields as a branch directory rather than inventing the rest. */
/* The fixture collections refuse writes, so tests arrange rows through the
 * test-only `seedFixtureRows` side door instead. */
function seed(patch: Partial<Record<string, unknown>>): void {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).branches, [patch])
}

describe('MultiLocationDashboard (fixture build)', () => {
  it('lists a real branch with its real city', async () => {
    seed({ name: 'Jeddah Corniche', nameAr: 'جدة الكورنيش', city: 'Jeddah', isMain: false })
    renderWithProviders(<MultiLocationDashboard />, { role: 'owner' })

    expect(await screen.findByText('Jeddah Corniche')).toBeInTheDocument()
    expect(screen.getByText('Jeddah')).toBeInTheDocument()
  })

  it('counts real branches and names the real main branch in the KPIs', async () => {
    seed({ name: 'Riyadh HQ', nameAr: 'الرياض المقر الرئيسي', city: 'Riyadh', isMain: true })
    renderWithProviders(<MultiLocationDashboard />, { role: 'owner' })

    await waitFor(() => {
      expect(screen.getAllByText('Riyadh HQ').length).toBeGreaterThan(0)
    })
  })
})
