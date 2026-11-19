import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { PortalShell } from '@/components/shell/PortalShell'
import { TechnicianPortal } from '@/screens/portals/TechnicianPortal'
import { TechnicianPortalMyJobs } from '@/screens/portals/technician/TechnicianPortalMyJobs'
import { PurchaseAgentDashboard } from '@/screens/portals/purchase/PurchaseAgentDashboard'
import { ClientPortalDashboard } from '@/screens/portals/client/ClientPortalDashboard'
import { JOBS } from '@/data/generated/tables'
import { renderWithProviders } from './helpers/render'

/** The portal surfaces: the technician's flat sub-routes resolve to the
 *  technician chrome, whose phone tab bar carries the five primary tabs; a
 *  portal route no surface claims still gets working chrome; and the portal
 *  screens read their collections rather than constants.
 *
 *  `surfaceFor` is private to PortalShell, so route resolution is asserted
 *  through the chrome it produces — the portal name under the brand. */

function mount(route: string, role: Parameters<typeof renderWithProviders>[1]['role'], body = <p>portal body</p>) {
  return renderWithProviders(
    <Routes>
      <Route path="*" element={<PortalShell>{body}</PortalShell>} />
    </Routes>,
    { route, role }
  )
}

/** The brand chip: «SALIS AUTO» over the portal's name, linking to its home. */
function brand() {
  return screen.getByRole('link', { name: /SALIS AUTO/ })
}

describe('PortalShell route resolution', () => {
  it.each([
    ['/technician-portal', 'Technician Portal', '/technician-portal'],
    ['/technician-portal/job-detail', 'Technician Portal', '/technician-portal'],
    ['/technician-portal-my-jobs', 'Technician Portal', '/technician-portal'],
    ['/technician-app-clock', 'Technician App', '/technician-app-home'],
    ['/supplier-portal/orders', 'Supplier Portal', '/supplier-portal'],
  ])('dresses %s as the %s', (route, title, home) => {
    mount(route, 'owner')
    expect(within(brand()).getByText(title)).toBeInTheDocument()
    expect(brand()).toHaveAttribute('href', home)
  })

  it('does not let a base swallow a sibling route that merely shares its prefix', () => {
    mount('/technician-portal-unknown', 'owner')
    expect(within(brand()).getByText('Portal')).toBeInTheDocument()
  })
})

describe('PortalShell surfaces', () => {
  it('gives the technician five primary tabs on the phone bar, on the flat routes too', () => {
    const { container } = mount('/technician-portal-my-jobs', 'technician')
    const bar = container.querySelector<HTMLElement>('nav[data-shell-nav="tabs"]')!
    expect(bar).toHaveAccessibleName('Technician Portal')
    expect(within(bar).getAllByRole('link').map((tab) => tab.getAttribute('href'))).toEqual([
      '/technician-portal',
      '/technician-portal-my-jobs',
      '/technician-portal-time-clock',
      '/technician-portal-parts',
      '/technician-portal-profile',
    ])
  })

  it('keeps the approval queue out of a technician\'s rail, which lists every other destination', () => {
    const { container } = mount('/technician-portal', 'technician')
    const rail = container.querySelector<HTMLElement>('nav[data-shell-nav="rail"]')!
    const hrefs = within(rail).getAllByRole('link').map((tab) => tab.getAttribute('href'))
    expect(hrefs).toContain('/technician-portal-job-timer')
    expect(hrefs).not.toContain('/supervisor-job-timer-approvals')
  })

  /* No surface claims the purchase-agent or client-portal routes yet, so they
   * get the unregistered chrome: the shell still renders, with identity and
   * sign-out, and no nav. The purchase-agent and client-portal routes those
   * cases used to stand for now carry their own surfaces in `SURFACES`
   * (titles, nav, real destinations), so the fallback is pinned here on
   * routes genuinely nobody claims. */
  it.each([
    ['/unmapped-portal-demo', 'owner'],
    ['/another-unclaimed-portal', 'technician'],
  ] as const)('still gives an unclaimed portal route (%s) working chrome', (route, role) => {
    mount(route, role)
    expect(within(brand()).getByText('Portal')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Logout' })).toHaveAttribute('href', '/logout-confirmation')
    expect(screen.getByText('portal body')).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).toBeNull()
  })
})

describe('the surfaces this shell now claims', () => {
  /* The routes the fix lane recorded as "unclaimed — yet": real, built
   * screens that fell through to the generic chrome until the surfaces
   * below landed. Each gets its own title and its five real destinations. */
  it.each([
    ['/purchase-agent-dashboard', 'procurement', 'Purchase Agent'],
    ['/client-portal-vehicles', 'customer', 'Client Portal'],
  ] as const)('claims (%s) with its own surface', (route, role, title) => {
    mount(route, role)
    expect(within(brand()).getByText(title)).toBeInTheDocument()
    /* Desktop inline tabs and the phone bar both carry the surface's name —
     * one navigation at least is the claim being asserted. */
    expect(screen.getAllByRole('navigation', { name: title }).length).toBeGreaterThan(0)
  })
})

describe('TechnicianPortal', () => {
  const CURRENT = JOBS.find((job) => job.st === 'in_progress')!

  it('holds the figures while the collections load, then shows the job in hand', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    // Before the reads resolve, no figure is a number nobody counted: each
    // stat tile holds a skeleton block, never an ellipsis a reader could
    // parse as data or a screen reader could announce.
    const skeletons = () => document.querySelectorAll('dd span[aria-hidden]')
    expect(skeletons().length).toBeGreaterThan(0)
    await screen.findByText(CURRENT.cust)
    expect(skeletons()).toHaveLength(0)
    expect(screen.queryByText('…')).toBeNull()
    expect(screen.getByText('Current Job')).toBeInTheDocument()
  })

  it('opens the current job on its detail route and shows where it stands on the rail', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    await screen.findByText(CURRENT.cust)
    expect(screen.getByRole('link', { name: /Open Job/ })).toHaveAttribute(
      'href',
      `/technician-portal/job-detail?id=${encodeURIComponent(CURRENT.id)}`
    )
    expect(screen.getByRole('progressbar', { name: 'Stage' })).toBeInTheDocument()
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
    expect(screen.getByRole('heading', { name: 'My Dashboard' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('…')).toBeNull())
    expect(screen.getByText('My Vehicles')).toBeInTheDocument()
    expect(screen.getByText('Open Invoices')).toBeInTheDocument()
    expect(screen.getByText('Recent Activity has no data source yet')).toBeInTheDocument()
    expect(screen.queryByText('Invoice #INV-4821 Payment Due')).toBeNull()
  })
})
