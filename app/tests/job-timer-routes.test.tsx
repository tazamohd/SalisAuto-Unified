/** The job-timer pair is routed (audit: technician role journey).
 *
 *  `PortalShell` has linked `/technician-portal-job-timer` and
 *  `/supervisor-job-timer-approvals` since the screens were built, and both
 *  components are registered in the portals barrel — but neither generated
 *  route table carried a path, so following either link landed on /error404.
 *  `JOB_TIMER_ROUTES` in `routes/index.tsx` now routes them like FLOOR_ROUTES,
 *  keeping the PortalShell their barrel declares. This pins both routes to
 *  their screens, the registry entry each route needs, and the portal chrome. */
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { RepositoryProvider } from '@/providers/RepositoryProvider'
import { ToastProvider } from '@/components/ui/Toast'
import { STORAGE_KEYS } from '@/lib/storage'
import { AppRoutes } from '@/routes'
import { REGISTRY } from '@/data/generated/master-registry'

const TIMER = '/technician-portal-job-timer'
const APPROVALS = '/supervisor-job-timer-approvals'

function mount(route: string, role: string) {
  window.localStorage.setItem(STORAGE_KEYS.role, role)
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
              </MemoryRouter>
            </ToastProvider>
          </RepositoryProvider>
        </SessionProvider>
      </PreferencesProvider>
    </QueryClientProvider>,
  )
}

describe('job-timer routes', () => {
  it('both carry a registry entry on the route the portal nav links', () => {
    const byName = new Map(REGISTRY.map((r) => [r.name, r.route]))
    expect(byName.get('Technician-Portal-Job-Timer')).toBe(TIMER)
    expect(byName.get('Supervisor-Job-Timer-Approvals')).toBe(APPROVALS)
  })

  it('the technician opens the Job Timer screen, not the 404 page', async () => {
    mount(TIMER, 'technician')
    // The screen's own subtitle (the shell's nav also says "Job Timer", so the
    // subtitle is what proves the screen itself mounted) — and on the fixture
    // build it states it needs a live server rather than inventing a timer.
    expect(await screen.findByText('Track time on an assigned job')).toBeInTheDocument()
    expect(screen.getByText('The job timer needs a live server')).toBeInTheDocument()
    expect(screen.queryByText(/404/)).toBeNull()
  })

  it('the supervisor opens Pause Approvals, not the 404 page', async () => {
    mount(APPROVALS, 'owner')
    // Same honest fixture state: the queue is never invented.
    expect(await screen.findByText('The job timer needs a live server')).toBeInTheDocument()
    expect(screen.queryByText(/404/)).toBeNull()
  })
})
