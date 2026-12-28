/** The duplicate-concept routes hand off to their canonical screen.
 *
 *  `route-redirects.json` is the one list; the router, the registry and the
 *  smoke runner read it. The pairs are spelled out here as well so that losing
 *  one from the file fails this suite rather than shrinking it. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { RepositoryProvider } from '@/providers/RepositoryProvider'
import { ModalProvider } from '@/components/ui/Modal'
import { ToastProvider } from '@/components/ui/Toast'
import { STORAGE_KEYS } from '@/lib/storage'
import { AppRoutes } from '@/routes'
import { ROUTE_REDIRECTS } from '@/routes/redirects'
import { SCREENS } from '@/data/generated/screens'
import { REGISTRY } from '@/data/generated/master-registry'

const PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['/customers-list', '/customers'],
  ['/vehicles-list', '/vehicles'],
  ['/inventory-management', '/inventory'],
  ['/dashboard-home', '/dashboard'],
  ['/dashboard-main', '/dashboard'],
  ['/system-settings', '/settings'],
  ['/user-settings', '/profile'],
  ['/job-detail', '/job-card-detail'],
]

const LANDING = { timeout: 15_000 }

function Probe() {
  const navigate = useNavigate()
  return (
    <>
      <span data-testid="path">{useLocation().pathname}</span>
      <span data-testid="search">{useLocation().search}</span>
      <button type="button" onClick={() => void navigate(-1)}>
        probe back
      </button>
    </>
  )
}

function mount(entries: string[], role: string | null) {
  if (role) window.localStorage.setItem(STORAGE_KEYS.role, role)
  window.localStorage.setItem(STORAGE_KEYS.lang, 'en')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <PreferencesProvider>
        <SessionProvider>
          <RepositoryProvider>
            <ToastProvider>
              <ModalProvider>
                <MemoryRouter initialEntries={entries}>
                  <AppRoutes />
                  <Probe />
                </MemoryRouter>
              </ModalProvider>
            </ToastProvider>
          </RepositoryProvider>
        </SessionProvider>
      </PreferencesProvider>
    </QueryClientProvider>,
  )
}

const path = () => screen.getByTestId('path').textContent

beforeEach(() => window.localStorage.clear())
afterEach(() => window.localStorage.clear())

describe('duplicate-concept routes', () => {
  it('are exactly the pairs in route-redirects.json', () => {
    expect([...ROUTE_REDIRECTS]).toEqual(PAIRS)
  })

  it.each(PAIRS)('%s opens %s', async (from, to) => {
    mount([from], 'owner')
    await waitFor(() => expect(path()).toBe(to), LANDING)
  }, 20_000)

  it.each(PAIRS)('%s is recorded as a redirect to a real screen (%s)', (from, to) => {
    expect(REGISTRY.find((entry) => entry.route === from)).toMatchObject({ category: 'REDIRECT', status: 'REDIRECT' })
    expect(SCREENS.some((entry) => entry.route === to)).toBe(true)
    // No chains and no loops: the destination renders its own screen.
    expect(ROUTE_REDIRECTS.has(to)).toBe(false)
  })

  it('keeps the query string, so /job-detail?id= still names its card', async () => {
    mount(['/job-detail?id=A3F8B2C1'], 'owner')
    await waitFor(() => expect(path()).toBe('/job-card-detail'), LANDING)
    expect(screen.getByTestId('search')).toHaveTextContent('?id=A3F8B2C1')
  }, 20_000)

  it('replaces the old address, so Back skips it', async () => {
    mount(['/about', '/customers-list'], 'owner')
    await waitFor(() => expect(path()).toBe('/customers'), LANDING)
    screen.getByRole('button', { name: 'probe back' }).click()
    await waitFor(() => expect(path()).toBe('/about'), LANDING)
  }, 35_000)
})

describe('access is still decided at the destination', () => {
  it('a role the canonical screen refuses is refused through the old address', async () => {
    mount(['/system-settings'], 'technician')
    await waitFor(() => expect(path()).toBe('/unauthorized'), LANDING)
  }, 20_000)

  it('a visitor who is not signed in is sent to sign in', async () => {
    mount(['/customers-list'], null)
    await waitFor(() => expect(path()).toBe('/login'), LANDING)
  }, 20_000)
})
