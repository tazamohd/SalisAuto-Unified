/** RT5 — a technician has one menu.
 *
 *  The routes are read from the router's own table, so a screen added later is
 *  checked without anybody adding it here. Each is mounted behind the guard
 *  and shell the table gives it, with a stand-in for the screen: the menu is
 *  the shell's, and loading hundreds of screens would not change it. */
import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { SessionProvider } from '@/providers/SessionProvider'
import { RepositoryProvider } from '@/providers/RepositoryProvider'
import { ModalProvider } from '@/components/ui/Modal'
import { ToastProvider } from '@/components/ui/Toast'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { AppRouteTable } from '@/routes'
import { RequireAccess } from '@/routes/RequireAccess'
import { useRouteTables } from '@/routes/routeTables'
import { canScreen, featureOff } from '@/data/rbac'
import { STORAGE_KEYS } from '@/lib/storage'
import { routeForRole } from '@/lib/technician-routes'
import { setViewportWidth } from '@/test-setup'
import { arabic } from './helpers/render'

/** The addresses that hand a technician to their own version. */
const OWN_VERSION: Record<string, string> = {
  '/dashboard': '/technician-portal',
  '/job-cards': '/technician-portal-my-jobs',
}

type Guarded = { path: string; screen: string; shell: Parameters<typeof RequireAccess>[0]['shell'] }

let GUARDED: Guarded[] = []

/** Every `<Route>` in the table whose element is the guard. */
function guardedRoutes(node: ReactNode, out: Guarded[]) {
  if (Array.isArray(node)) return node.forEach((child) => guardedRoutes(child, out))
  if (!isValidElement(node)) return
  const props = node.props as { path?: string; element?: ReactElement; children?: ReactNode }
  if (props.element?.type === RequireAccess) {
    const { screen: name, shell } = props.element.props as Guarded
    out.push({ path: props.path as string, screen: name, shell })
  }
  guardedRoutes(props.children, out)
}

function Probe() {
  const { pathname, search } = useLocation()
  return <span data-testid="at">{pathname + search}</span>
}

function mount(role: string, at: string, element: ReactNode, language = 'en') {
  window.localStorage.setItem(STORAGE_KEYS.role, role)
  window.localStorage.setItem(STORAGE_KEYS.lang, language)
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PreferencesProvider>
        <SessionProvider>
          <RepositoryProvider>
            <ToastProvider>
              <ModalProvider>
                <MemoryRouter initialEntries={[at]}>
                  <Routes>
                    <Route path="*" element={element} />
                  </Routes>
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

function TableReader() {
  /* The route tables arrive in their own chunk; `AppRouteTable` suspends on
   * them, so it is called only once they have. */
  useRouteTables()
  const table = AppRouteTable()
  GUARDED = []
  guardedRoutes((table.props as { children: ReactNode }).children, GUARDED)
  return <span>read</span>
}

beforeAll(async () => {
  const { Suspense } = await import('react')
  render(
    <Suspense fallback={null}>
      <TableReader />
    </Suspense>,
  )
  await screen.findByText('read', undefined, { timeout: 30_000 })
  cleanup()
}, 40_000)

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  cleanup()
  setViewportWidth(1280)
  window.localStorage.clear()
})

const at = () => screen.getByTestId('at').textContent
const shellOf = (container: HTMLElement) => container.querySelector('[data-shell]')?.getAttribute('data-shell')

function guard(route: Guarded) {
  return (
    <RequireAccess screen={route.screen} shell={route.shell}>
      <p>screen body</p>
    </RequireAccess>
  )
}

const openTo = (role: string) =>
  GUARDED.filter((route) => canScreen(route.screen, role) && !featureOff(route.screen))

describe('every screen a technician can open', () => {
  it('draws the technician menu, or hands over to the technician version', () => {
    const routes = openTo('technician')
    /* A table that read as empty would pass everything. */
    expect(routes.length).toBeGreaterThan(50)
    for (const path of ['/dashboard', '/job-cards', '/workshop-check-in', '/technician-app-home']) {
      expect(routes.map((r) => r.path)).toContain(path)
    }

    const wrong: string[] = []
    for (const route of routes) {
      const address = route.path.replace(/:\w+/g, 'x')
      const { container, unmount } = mount('technician', address, guard(route))
      const own = OWN_VERSION[route.path]
      if (own) {
        if (at() !== own) wrong.push(`${route.path}: at ${at()}, expected ${own}`)
      } else {
        const menu = within(container).queryAllByRole('navigation', { name: 'Technician Portal' })
        if (at() !== address || shellOf(container) !== 'portal' || menu.length === 0) {
          wrong.push(`${route.path}: at ${at()}, shell ${shellOf(container)}`)
        }
      }
      unmount()
    }
    expect(wrong).toEqual([])
  }, 120_000)

  it('includes every page that has a technician version', () => {
    const paths = openTo('technician').map((r) => r.path)
    for (const own of ['/dashboard', '/job-cards']) expect(paths).toContain(own)
  })
})

describe('a job card link', () => {
  /* The card page holds things a technician may do and the technician's job
   * page does not offer yet: notes, replaced parts, the link into each stage.
   * So the card opens as itself, inside the technician's menu. */
  it.each(['/job-card-detail', '/Job-Card-Detail/'])('%s opens the card itself, in the technician menu', (from) => {
    const route = GUARDED.find((r) => r.path === '/job-card-detail')!
    const { container } = mount('technician', `${from}?id=A3F8B2C1`, guard(route))
    expect(at()).toBe(`${from}?id=A3F8B2C1`)
    expect(shellOf(container)).toBe('portal')
    expect(within(container).queryAllByRole('navigation', { name: 'Technician Portal' }).length).toBeGreaterThan(0)
  })

  it('is offered to a technician unchanged', () => {
    expect(routeForRole('/job-card-detail?id=A3F8B2C1', 'technician')).toBe('/job-card-detail?id=A3F8B2C1')
    expect(routeForRole('/job-detail?id=A3F8B2C1', 'technician')).toBe('/job-detail?id=A3F8B2C1')
  })
})

describe('other roles', () => {
  it.each(['advisor', 'manager'])('%s keeps the main shell and the pages they asked for', (role) => {
    for (const path of ['/dashboard', '/job-cards', '/job-card-detail', '/technician-schedule', '/inventory']) {
      const route = openTo(role).find((r) => r.path === path)
      if (!route) continue
      const { container, unmount } = mount(role, `${path}?id=A3F8B2C1`, guard(route))
      expect(at(), path).toBe(`${path}?id=A3F8B2C1`)
      expect(shellOf(container), path).toBe('app')
      unmount()
    }
    expect(openTo(role).map((r) => r.path)).toEqual(
      expect.arrayContaining(['/dashboard', '/job-cards', '/job-card-detail']),
    )
  })

  it('are offered the same addresses as before', () => {
    expect(routeForRole('/job-cards', 'advisor')).toBe('/job-cards')
    expect(routeForRole('/dashboard?x=1', 'technician')).toBe('/technician-portal?x=1')
    expect(routeForRole('/inventory', 'technician')).toBe('/inventory')
  })
})

/** A workshop screen as it talks to the phone's top bar. */
function StageLike() {
  useMobileAppBar({ title: 'Inspection' })
  return (
    <Breadcrumbs
      items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Job Cards', to: '/job-cards' }, { label: 'X' }]}
    />
  )
}

describe('a workshop screen in the technician shell', () => {
  const stage = () => (
    <RequireAccess screen="WorkshopInspection">
      <StageLike />
    </RequireAccess>
  )

  it('links home and to the job list by the technician addresses', () => {
    mount('technician', '/workshop-inspection', stage())
    const trail = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(trail).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/technician-portal',
      '/technician-portal-my-jobs',
    ])
  })

  it('keeps search, notifications and a way back on a phone, in Arabic', async () => {
    setViewportWidth(390)
    const user = userEvent.setup()
    mount('technician', '/workshop-inspection', stage(), 'ar')

    expect(screen.getAllByRole('navigation', { name: arabic('Technician Portal') }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: arabic('Back') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: arabic('Notifications') })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: arabic('Search') }))
    expect(await screen.findByRole('dialog', {}, { timeout: 15_000 })).toBeInTheDocument()
  }, 20_000)

  it('has a search that offers the technician job list, not the workshop one', async () => {
    const user = userEvent.setup()
    mount('technician', '/workshop-inspection', stage())
    await user.click(screen.getByRole('button', { name: 'Search' }))
    const dialog = await screen.findByRole('dialog', {}, { timeout: 15_000 })
    await user.type(within(dialog).getByRole('textbox'), 'A3F8B2C1')
    await user.click(await within(dialog).findByRole('option', { name: /A3F8B2C1/ }, { timeout: 15_000 }))
    expect(at()).toBe('/technician-portal-my-jobs')
  }, 40_000)

  it('offers no back button on a screen that is in the menu', () => {
    setViewportWidth(390)
    mount('technician', '/technician-schedule', guard({ path: '/technician-schedule', screen: 'TechnicianSchedule', shell: undefined }))
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
  })

  it('goes back to the technician home when there is nothing behind it', async () => {
    setViewportWidth(390)
    const user = userEvent.setup()
    mount('technician', '/workshop-inspection', stage())
    await user.click(screen.getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(at()).toBe('/technician-portal'))
  })
})
