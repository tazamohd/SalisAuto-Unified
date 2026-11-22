/** The shared vehicle-history link must open for someone with no session.
 *
 *  A buyer opening an owner's link has never signed in. The server mints the
 *  link as `…/shared-vehicle-history?token=…` (`VEHICLE_HISTORY_URL_BASE`), so
 *  that path has to sit outside `RequireAccess`, which sends anyone without a
 *  session to /login. The staff timeline at `/vehicle-history` must keep
 *  doing exactly that: the new page is a second door, not a change to the
 *  first. */
import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { RepositoryProvider } from '@/providers/RepositoryProvider'
import { ToastProvider } from '@/components/ui/Toast'
import { STORAGE_KEYS } from '@/lib/storage'
import { AppRoutes } from '@/routes'

function Probe() {
  const location = useLocation()
  return <span data-testid="path">{location.pathname + location.search}</span>
}

function mount(route: string) {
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

beforeEach(() => {
  // No role, no token: nobody is signed in.
  window.localStorage.clear()
  window.localStorage.setItem(STORAGE_KEYS.lang, 'en')
})

describe('/shared-vehicle-history routing', () => {
  it('renders the shared page with no session and stays on its own URL', async () => {
    const route = '/shared-vehicle-history?token=tok-0123456789abcdef0123456789abcdef'
    mount(route)
    /* The suite runs with no VITE_API_URL, so the page reaches its honest
     * "not available" state — which it can only do if it rendered at all. */
    expect(await screen.findByText('Shared vehicle history is not available here')).toBeInTheDocument()
    expect(screen.getByTestId('path').textContent).toBe(route)
  })

  it('leaves the staff timeline at /vehicle-history behind sign-in', async () => {
    mount('/vehicle-history?token=tok-0123456789abcdef0123456789abcdef')
    /* The redirect to /login happens once the login screen's lazy chunk has
     * been transformed and loaded. Under the full parallel suite that
     * transform takes seconds, so the default one-second waitFor window
     * failed here while passing in isolation — a flake in the window, not a
     * behaviour change. Same assertion, generous window. */
    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe('/login'), { timeout: 15_000 })
  }, 20_000)
})
