/** A technician's part request has an approver surface the parts role can
 *  reach (audit: request JPR-… "appears on no screen and has no approver").
 *
 *  The surface itself has existed since GL-05 — `PartRequestsPanel` on
 *  Inventory Management, with approve / decline / issue wired to
 *  `GET/POST /part-requests` — but no sidebar link or tab pointed at
 *  `/inventory-management`, so in the parts role's journey the queue sat on a
 *  screen nothing led to. The Inventory nav item now carries a
 *  «Part requests · طلبات القطع» tab. This pins:
 *
 *  - the design nav offers the tab to the parts role (and to the owner);
 *  - following it as the parts role renders the Inventory Management screen
 *    with the part-requests queue section on it.
 *
 *  The queue's own behaviour — D-096 named while unset, approve and decline
 *  calling the server, a decline needing its note — is pinned by
 *  `tests/component/technician-part-requests.test.tsx`, and the server's
 *  transitions by `server/tests/part-requests.test.ts`. */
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
import { designNavFor } from '@/data/design-nav'
import { canScreen } from '@/data/rbac'

const MANAGEMENT = '/inventory-management'

function navTabsFor(role: string) {
  return designNavFor((s) => canScreen(s, role), () => false)
    .flatMap((g) => g.items)
    .flatMap((i) => i.tabs ?? [])
}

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

describe('part-request approver surface is reachable', () => {
  it('the sidebar offers the parts role a tab to Inventory Management', () => {
    for (const role of ['parts', 'owner', 'manager']) {
      const tab = navTabsFor(role).find((t) => t.route === MANAGEMENT)
      expect(tab?.screen, role).toBe('Inventory-Management')
      expect(tab?.ar, role).toMatch(/[؀-ۿ]/)
    }
  })

  it('a role without inventory access is not offered the tab', () => {
    // `Inventory-Management` maps to the `inventory` module, which frontdesk
    // holds no letter of — the tab must be gone, not greyed, for them.
    expect(canScreen('Inventory-Management', 'frontdesk')).toBe(false)
    expect(navTabsFor('frontdesk').some((t) => t.route === MANAGEMENT)).toBe(false)
  })

  it('following the tab as the parts role renders the part-requests queue', async () => {
    mount(MANAGEMENT, 'parts')
    // The queue section's own heading, on the screen the tab opens. On the
    // fixture build it says the queue needs a live server — it never invents
    // requests nobody raised.
    expect(await screen.findByText('Technician part requests')).toBeInTheDocument()
    expect(screen.getByText('Part requests need a live server')).toBeInTheDocument()
  })
})
