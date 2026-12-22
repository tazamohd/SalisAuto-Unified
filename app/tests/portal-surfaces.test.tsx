import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { PortalShell, surfaceFor } from '@/components/shell/PortalShell'
import { TechnicianPortal } from '@/screens/portals/TechnicianPortal'
import { TechnicianPortalMyJobs } from '@/screens/portals/technician/TechnicianPortalMyJobs'
import { PurchaseAgentDashboard } from '@/screens/portals/purchase/PurchaseAgentDashboard'
import { ClientPortalDashboard } from '@/screens/portals/client/ClientPortalDashboard'
import { JOBS } from '@/data/generated/tables'
import { repository } from '@/data/repository'
import { renderWithProviders } from './helpers/render'

/** The portal surfaces: every flat-registered portal route resolves to its own
 *  chrome rather than the nameless `UNREGISTERED` fallback, a railed surface
 *  keeps a five-tab phone bar, and the portal screens read their collections
 *  instead of constants. */

function mount(route: string, role: Parameters<typeof renderWithProviders>[1]['role'], body = <p>portal body</p>) {
  return renderWithProviders(
    <Routes>
      <Route path="*" element={<PortalShell>{body}</PortalShell>} />
    </Routes>,
    { route, role }
  )
}

/** The phone tab bar of the surface named `name`. A railed surface draws two
 *  navs with that name — the desktop rail and the phone bar — and only the bar
 *  is capped at the thumb-sized five. */
function tabBar(name: string): HTMLElement {
  const bar = screen
    .getAllByRole('navigation', { name })
    .find((nav) => nav.getAttribute('data-shell-nav') === 'tabs')
  if (!bar) throw new Error(`no tab bar named ${name}`)
  return bar
}

function rail(name: string): HTMLElement | undefined {
  return screen
    .getAllByRole('navigation', { name })
    .find((nav) => nav.getAttribute('data-shell-nav') === 'rail')
}

describe('surfaceFor', () => {
  it('matches the flat hyphenated sub-routes as well as nested ones', () => {
    expect(surfaceFor('/technician-portal').title).toBe('Technician Portal')
    expect(surfaceFor('/technician-portal/job-detail').title).toBe('Technician Portal')
    expect(surfaceFor('/technician-portal-my-jobs').title).toBe('Technician Portal')
    expect(surfaceFor('/purchase-agent-orders').title).toBe('Procurement Agent')
    expect(surfaceFor('/purchase-agent-orders').base).toBe('/purchase-agent-dashboard')
    expect(surfaceFor('/client-portal-invoices').base).toBe('/client-portal-dashboard')
    expect(surfaceFor('/vendor-supplier-portal').title).toBe('Supplier Portal')
    expect(surfaceFor('/unmapped-portal').title).toBe('Portal')
  })

  it('never lets a prefix swallow a longer sibling route', () => {
    // `/technician-portal` must not claim `/technician-portal-dashboard` by a
    // bare startsWith; it resolves through the technician `routes` list, and an
    // unknown sibling stays unclaimed.
    expect(surfaceFor('/technician-portal-dashboard').base).toBe('/technician-portal')
    expect(surfaceFor('/technician-portal-nonexistent').title).toBe('Portal')
  })
})

describe('PortalShell surfaces', () => {
  it('gives the technician seven real tabs on the phone bar, on the flat routes too', () => {
    mount('/technician-portal-my-jobs', 'technician')
    const tabs = within(tabBar('Technician Portal')).getAllByRole('link')
    /* Seven, not five: the schedule and the knowledge base wear the
     * technician's chrome now, and the portal chrome has no drawer to reach
     * them on a phone - so they are on the bar. */
    expect(tabs.map((tab) => tab.getAttribute('href'))).toEqual([
      '/technician-portal',
      '/technician-portal-my-jobs',
      '/technician-portal-time-clock',
      '/technician-portal-parts',
      '/technician-schedule',
      '/technician-kb',
      '/technician-portal-profile',
    ])
    // The desktop rail carries the rest of the workspace beyond those seven.
    expect(within(rail('Technician Portal')!).getAllByRole('link').length).toBeGreaterThan(7)
  })

  it('gives the purchase agent a surface whose brand link lands on a real route', () => {
    mount('/purchase-agent-orders', 'procurement')
    const brand = screen.getByRole('link', { name: /SALIS AUTO/ })
    expect(brand).toHaveTextContent('Procurement Agent')
    expect(brand).toHaveAttribute('href', '/purchase-agent-dashboard')
    const tabs = within(tabBar('Procurement Agent')).getAllByRole('link')
    expect(tabs).toHaveLength(5)
    expect(tabs.every((tab) => tab.getAttribute('href')?.startsWith('/purchase-agent-'))).toBe(true)
  })

  /* No surface claims these routes, so they get the unregistered chrome: the
   * shell still renders, with identity and sign-out, and no nav. The
   * purchase-agent and client-portal routes these cases used to stand for are
   * claimed in `SURFACES` now, so the fallback is pinned on routes genuinely
   * nobody claims. */
  it.each([
    ['/unmapped-portal-demo', 'owner'],
  ] as const)('still gives an unclaimed portal route (%s) working chrome', (route, role) => {
    mount(route, role)
    expect(screen.getByRole('link', { name: /SALIS AUTO/ })).toHaveTextContent('Portal')
    expect(screen.getByRole('link', { name: 'Logout' })).toHaveAttribute('href', '/logout-confirmation')
    expect(screen.getByText('portal body')).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).toBeNull()
  })

  /* The technician is the exception (4.3.3 · RT5): their chrome is their own
   * on every screen they can open, so a route no surface claims does not
   * leave them standing in a nameless frame with no nav in it at all. */
  it('gives the technician their own chrome on a route no surface claims', () => {
    mount('/another-unclaimed-portal', 'technician')
    expect(screen.getByRole('link', { name: /SALIS AUTO/ })).toHaveTextContent('Technician Portal')
    expect(screen.getByText('portal body')).toBeInTheDocument()
    expect(screen.getAllByRole('navigation', { name: 'Technician Portal' }).length).toBeGreaterThan(0)
  })

  it('gives the client portal its five tabs, home first', () => {
    mount('/client-portal-vehicles', 'customer')
    const tabs = within(tabBar('Customer Portal')).getAllByRole('link')
    expect(tabs).toHaveLength(5)
    expect(tabs[0]).toHaveAttribute('href', '/client-portal-dashboard')
    expect(screen.getByRole('link', { name: /SALIS AUTO/ })).toHaveAttribute('href', '/client-portal-dashboard')
  })
})

describe('the surfaces this shell claims', () => {
  /* Real, built screens that fell through to the generic chrome until these
   * surfaces landed. Each gets its own title and its own destinations; the
   * titles are the ones the single entry per base carries. */
  it.each([
    ['/purchase-agent-dashboard', 'procurement', 'Procurement Agent'],
    ['/client-portal-vehicles', 'customer', 'Customer Portal'],
  ] as const)('claims (%s) with its own surface', (route, role, title) => {
    mount(route, role)
    expect(screen.getByRole('link', { name: /SALIS AUTO/ })).toHaveTextContent(title)
    /* Desktop inline tabs and the phone bar both carry the surface's name --
     * one navigation at least is the claim being asserted. */
    expect(screen.getAllByRole('navigation', { name: title }).length).toBeGreaterThan(0)
  })
})

const CURRENT_JOB = JOBS.find((job) => job.st === 'in_progress')!

describe('TechnicianPortal affordances', () => {
  const CURRENT = JOBS.find((job) => job.st === 'in_progress')!

  /* The shift chip and the parts/photo shortcuts this case once asked for
   * belong to the TechMyJobs board (`project/workshop-flow/TechMyJobs.dc.html`),
   * which no screen has been ported to yet; they are not asserted here. */
  it('shows skeleton numerals while loading, then the current job with Open Job as its action', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    // Before the reads resolve, no figure is a number nobody counted: each
    // stat tile holds a skeleton block, never an ellipsis a reader could
    // parse as data or a screen reader could announce.
    const skeletons = () => document.querySelectorAll('dd span[aria-hidden]')
    expect(skeletons().length).toBeGreaterThan(0)
    await screen.findByText(CURRENT.cust)
    expect(skeletons()).toHaveLength(0)
    expect(screen.queryByText('…')).toBeNull()
    expect((await screen.findAllByText(CURRENT.cust)).length).toBeGreaterThan(0)
    expect(screen.getByText('Current Job')).toBeInTheDocument()
    const open = screen.getByRole('link', { name: /Open Job/ })
    expect(open.getAttribute('href')).toMatch(/^\/technician-portal\/job-detail\?id=/)
  })
})

describe('TechnicianPortal for a QC inspector', () => {
  it('does not read the schedule a QC login has no grant for, and shows no schedule', async () => {
    /* It read `appointments` for every login, so a QC inspector's home made a
     * request the server refuses with 403 on every visit. */
    const list = vi.spyOn(repository.appointments, 'list')
    onTestFinished(() => list.mockRestore())
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'qc' })
    expect((await screen.findAllByText(CURRENT_JOB.cust)).length).toBeGreaterThan(0)
    expect(list).not.toHaveBeenCalled()
    expect(screen.queryByText("Today's Schedule")).toBeNull()
  })
})

describe('TechnicianPortalMyJobs', () => {
  it('reads the jobs collection through the screen frame', async () => {
    renderWithProviders(<TechnicianPortalMyJobs />, { route: '/technician-portal-my-jobs', role: 'technician' })
    expect(screen.getByRole('heading', { name: /My jobs/ })).toBeInTheDocument()
    // A card's second line is the customer and the service, «Ahmed Al-Rashid · maintenance».
    expect(await screen.findByText(new RegExp(`^${JOBS[0].cust} · `))).toBeInTheDocument()
    expect(screen.queryByText('WO-8830')).toBeNull()
  })
})

describe('PurchaseAgentDashboard', () => {
  it('reads purchase orders and shows the honest empty state on a fixture build', async () => {
    renderWithProviders(<PurchaseAgentDashboard />, { route: '/purchase-agent-dashboard', role: 'procurement' })
    expect(await screen.findByRole('heading', { name: 'Purchase Dashboard' })).toBeInTheDocument()
    expect(await screen.findByText('No purchase orders found')).toBeInTheDocument()
    expect(screen.queryByText('PO-2401')).toBeNull()
  })
})

describe('ClientPortalDashboard', () => {
  it('counts the customer collections instead of constants', async () => {
    renderWithProviders(<ClientPortalDashboard />, { route: '/client-portal-dashboard', role: 'customer' })
    expect(screen.getByRole('heading', { name: /My Dashboard/ })).toBeInTheDocument()
    // Every figure settles from its collection; none stays a placeholder, and
    // the vehicle count is the collection's length, not a constant.
    await waitFor(() => expect(screen.queryByText('…')).toBeNull())
    const { rows: vehicles } = await repository.vehicles.list()
    expect(vehicles.length).toBeGreaterThan(0)
    // The KPI tile holding the "My Vehicles" label: the nearest ancestor that
    // also holds a figure.
    let tile: HTMLElement | null = screen.getAllByText('My Vehicles')[0]
    while (tile && !tile.querySelector('p > span[dir="ltr"]')) tile = tile.parentElement
    expect(tile?.querySelector('p > span[dir="ltr"]')).toHaveTextContent(String(vehicles.length))
    // The activity feed has no collection, so it says so instead of inventing rows.
    expect(screen.getByText('Recent Activity has no data source yet')).toBeInTheDocument()
    expect(screen.queryByText('Invoice #INV-4821 Payment Due')).toBeNull()
  })
})
