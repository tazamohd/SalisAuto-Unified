import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { DashboardWidgets } from '@/screens/admin/DashboardWidgets'

/** Dashboard Widgets (BLK-004). Previously nine hardcoded widgets with a
 *  fabricated `enabled`/`position`, identical for every org, with no
 *  interaction wired at all. The catalog (name/description/icon/size/
 *  category) stays static product content; what is real now is
 *  `dashboardWidgets` (`GET /dashboard-widgets`) for the per-org overrides
 *  and `dashboardWidgetsApi.setPref` (`PUT /dashboard-widgets/:widgetKey`)
 *  for toggling one.
 *
 *  `dashboardWidgetsApi` is `null` on the fixture build — same reason
 *  `partsNetwork` is for accepting a quotation: there is no server to
 *  upsert against. The fixture case below proves the toggle is honestly
 *  disabled rather than faking persistence; the live case mocks the api to
 *  prove a real toggle round-trips through it. */

const live = vi.hoisted(() => ({ api: null as { setPref: ReturnType<typeof vi.fn> } | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get dashboardWidgetsApi() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

describe('DashboardWidgets', () => {
  it('fixture: shows the catalog defaults and disables the toggle rather than faking a write', async () => {
    const { DashboardWidgets } = await import('@/screens/admin/DashboardWidgets')
    renderWithProviders(<DashboardWidgets />, { role: 'owner' })

    expect(await screen.findByText('Revenue Overview')).toBeInTheDocument()
    expect(screen.getByText('Widget visibility can only be changed on a live deployment.')).toBeInTheDocument()

    for (const toggle of screen.getAllByRole('switch')) expect(toggle).toBeDisabled()
  })

  it('live: toggling a widget calls the real upsert endpoint', async () => {
    const setPref = vi.fn().mockResolvedValue({ widgetKey: 'active-jobs', enabled: false, position: 2 })
    live.api = { setPref }
    const user = userEvent.setup()
    const { DashboardWidgets } = await import('@/screens/admin/DashboardWidgets')
    renderWithProviders(<DashboardWidgets />, { role: 'owner' })

    expect(screen.queryByText('Widget visibility can only be changed on a live deployment.')).not.toBeInTheDocument()

    await screen.findByText('Active Jobs')
    /* Sorted by catalog position ascending: Revenue Overview (1), Active
     * Jobs (2), ... — so the second switch is Active Jobs' own toggle. */
    const toggles = screen.getAllByRole('switch')
    await user.click(toggles[1])

    await waitFor(() => {
      expect(setPref).toHaveBeenCalledWith('active-jobs', { enabled: false, position: 2 })
    })
  })
})
