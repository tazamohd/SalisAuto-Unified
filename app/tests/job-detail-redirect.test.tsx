/** The old job screen's URL now lands on the job card detail (4.1.1).
 *
 *  `/job-detail` answered on a screen of its own. The job card detail
 *  (`/job-card-detail`) replaced it, so the old URL was retired rather than
 *  left to answer with a screen nobody links to any more.
 *
 *  A redirect that dropped the query string would land on the job card
 *  **list** instead of the card the caller asked for — the id is in `?id=` —
 *  so the id travelling with the redirect is the behaviour under test, not a
 *  detail. */
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { RepositoryProvider } from '@/providers/RepositoryProvider'
import { ToastProvider } from '@/components/ui/Toast'
import { STORAGE_KEYS } from '@/lib/storage'
import { AppRoutes } from '@/routes'

const OLD_ROUTE = '/job-detail'
const KEPT_ROUTE = '/job-card-detail'

function Probe() {
  const location = useLocation()
  return (
    <span data-testid="path">
      {location.pathname}
      {location.search}
    </span>
  )
}

function mount(route: string) {
  window.localStorage.setItem(STORAGE_KEYS.role, 'owner')
  window.localStorage.setItem(STORAGE_KEYS.lang, 'en')
  const client = new QueryClient({ default: { queries: { retry: false } } })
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

describe('the retired job screen URL', () => {
  it('lands on the job card detail', async () => {
    mount(OLD_ROUTE)
    /* The redirect lands once the job card detail's lazy chunk has been
     * transformed and loaded. The window is generous on purpose: the full
     * suite runs hundreds of files in parallel and the transform takes
     * seconds there. */
    await waitFor(() => expect(screen.getByTestId('path').textContent).toContain(KEPT_ROUTE), { timeout: 15_000 })
  }, 20_000)

  it('carries the id it was given, so the card opens and not the list', async () => {
    mount(`${OLD_ROUTE}?id=A3F8B2C1`)
    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe(`${KEPT_ROUTE}?id=A3F8B2C1`), {
      timeout: 15_000,
    })
  }, 20_000)
})
