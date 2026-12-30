/** The technician's job list is one screen: `/technician-portal-my-jobs`.
 *
 *  `/technician-app-jobs` and `/technician-mobile` were two more doors to the
 *  same `jobs` collection. They are gone from the screen list and the
 *  navigation, and their old URLs still land on the kept list. */
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { RepositoryProvider } from '@/providers/RepositoryProvider'
import { ToastProvider } from '@/components/ui/Toast'
import { STORAGE_KEYS } from '@/lib/storage'
import { AppRoutes } from '@/routes'
import { JOBS } from '@/data/generated/tables'
import { SCREENS } from '@/data/generated/screens'
import { SPEC_SCREENS } from '@/data/generated/spec-screens'
import { REGISTRY } from '@/data/generated/master-registry'

const KEPT = '/technician-portal-my-jobs'
const RETIRED = ['/technician-app-jobs', '/technician-mobile']

function Probe() {
  return <span data-testid="path">{useLocation().pathname}</span>
}

function mount(route: string) {
  window.localStorage.setItem(STORAGE_KEYS.role, 'technician')
  window.localStorage.setItem(STORAGE_KEYS.lang, 'en')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <PreferencesProvider>
        <SessionProvider>
          <RepositoryProvider>
            <ToastProvider>
              <MemoryRouter initialEntries={[route]}>
                <AppRoutes />
                <Probe />
              </MemoryRouter>
            </ToastProvider>
          </RepositoryProvider>
        </SessionProvider>
      </PreferencesProvider>
    </QueryClientProvider>,
  )
}

describe('retired technician job lists', () => {
  it('are no longer registered as screens', () => {
    const routes = [...SCREENS.map((s) => s.route), ...SPEC_SCREENS.map((s) => s.route), ...REGISTRY.map((r) => r.route)]
    for (const retired of RETIRED) expect(routes).not.toContain(retired)
    expect(routes).toContain(KEPT)
  })

  it.each(RETIRED)('%s redirects to the one job list', async (route) => {
    mount(route)
    /* The redirect only lands once the kept screen's lazy chunk has been
     * transformed and loaded. On a loaded machine (the full suite runs 384
     * files in parallel) that transform takes seconds, so the default one-
     * second waitFor window failed the test here while the same test passed
     * in isolation — a flake in the test's window, not a behaviour change.
     * The assertion is unchanged; only the window is generous. */
    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe(KEPT), { timeout: 15_000 })
  }, 20_000)

  it('the kept list renders real job cards with counts, the open ones up next', async () => {
    mount(KEPT)
    expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
    expect(screen.getByText('Active Jobs')).toBeInTheDocument()
    expect(screen.getByText('Assigned Jobs')).toBeInTheDocument()
    /* The TechMyJobs board has no per-job progress bar (WAVE-0, BOARD-015):
     * the group a card is in says where it stands. A seeded job carries no
     * stage, so every open one is up next and the finished ones are not. */
    const upNext = within(screen.getByRole('region', { name: 'Up next' }))
      .getAllByRole('link')
      .map((link) => link.textContent ?? '')
    const open = JOBS.filter((job) => !['completed', 'delivered', 'cancelled'].includes(job.st))
    expect(upNext).toHaveLength(open.length)
    for (const job of open) expect(upNext.some((text) => text.includes(job.id))).toBe(true)
  })
})
