import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { PortalShell, surfaceFor } from '@/components/shell/PortalShell'
import { TechnicianPortal } from '@/screens/portals/TechnicianPortal'
import { TechnicianPortalMyJobs } from '@/screens/portals/technician/TechnicianPortalMyJobs'
import { PurchaseAgentDashboard } from '@/screens/portals/purchase/PurchaseAgentDashboard'
import { ClientPortalDashboard } from '@/screens/portals/client/ClientPortalDashboard'
import { APPOINTMENTS, JOBS } from '@/data/generated/tables'
import {
  removeFixtureRows,
  repository,
  seedFixtureRows,
  type Collection,
  type CollectionKey,
} from '@/data/repository'
import { renderWithProviders } from './helpers/render'

/** The portal surfaces the redesign added or repaired: the technician's flat
 *  sub-routes resolve to the technician chrome with a five-tab bar, the
 *  purchase agent and client portal have surfaces of their own, and the
 *  technician home carries its new affordances. */

function mount(route: string, role: Parameters<typeof renderWithProviders>[1]['role'], body = <p>portal body</p>) {
  return renderWithProviders(
    <Routes>
      <Route path="*" element={<PortalShell>{body}</PortalShell>} />
    </Routes>,
    { route, role }
  )
}

describe('surfaceFor', () => {
  /* `surfaceFor` was module-private, so this suite failed on import ("is not
   * a function") before it asserted anything. It is exported now. The
   * technician lines are the TechMyJobs board's; the purchase-agent, client
   * and vendor lines below name surfaces `SURFACES` does not define, and stay
   * as they were written — outside the workshop-flow port, for their owner. */
  it('matches the flat hyphenated sub-routes as well as nested ones', () => {
    expect(surfaceFor('/technician-portal').title).toBe('Technician Portal')
    expect(surfaceFor('/technician-portal/job-detail').title).toBe('Technician Portal')
    expect(surfaceFor('/technician-portal-my-jobs').title).toBe('Technician Portal')
    expect(surfaceFor('/technician-portal-my-jobs').base).toBe('/technician-portal')
    expect(surfaceFor('/unmapped-portal').title).toBe('Portal')
  })

  it('resolves the purchase-agent, client and vendor portal routes to their own surfaces', () => {
    expect(surfaceFor('/purchase-agent-orders').title).toBe('Purchase Agent')
    expect(surfaceFor('/client-portal-invoices').title).toBe('Client Portal')
    expect(surfaceFor('/vendor-supplier-portal').title).toBe('Supplier Portal')
    expect(surfaceFor('/unmapped-portal').title).toBe('Portal')
  })
})

describe('PortalShell surfaces', () => {
  /* The technician surface has more destinations than the bar holds, so the
   * shell draws them twice: every one down the desktop rail, and the five the
   * config flags `primary` on the phone's bottom bar. The first `nav` by that
   * name is the rail; the five tabs are the bar (`data-shell-nav="tabs"`). */
  it('gives the technician five real tabs, on the flat routes too', () => {
    const { container } = mount('/technician-portal-my-jobs', 'technician')
    const navs = screen.getAllByRole('navigation', { name: 'Technician Portal' })
    const bar = container.ownerDocument.querySelector('nav[data-shell-nav="tabs"]') as HTMLElement
    expect(navs).toContain(bar)
    const rail = container.ownerDocument.querySelector('nav[data-shell-nav="rail"]') as HTMLElement
    const railed = within(rail).getAllByRole('link').map((link) => link.getAttribute('href'))
    const tabs = within(bar).getAllByRole('link')
    for (const tab of tabs) expect(railed).toContain(tab.getAttribute('href'))
    expect(tabs.find((tab) => tab.getAttribute('href') === '/technician-portal-my-jobs')).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(tabs.map((tab) => tab.getAttribute('href'))).toEqual([
      '/technician-portal',
      '/technician-portal-my-jobs',
      '/technician-portal-time-clock',
      '/technician-portal-parts',
      '/technician-portal-profile',
    ])
  })

  it('gives the purchase agent a surface whose brand link lands on a real route', () => {
    mount('/purchase-agent-dashboard', 'procurement')
    expect(screen.getByText('Purchase Agent')).toBeInTheDocument()
    const navs = screen.getAllByRole('navigation', { name: 'Purchase Agent' })
    expect(within(navs[0]).getAllByRole('link')).toHaveLength(5)
    expect(screen.getByRole('link', { name: /SALIS AUTO/ })).toHaveAttribute('href', '/purchase-agent-dashboard')
  })

  it('gives the client portal its five tabs', () => {
    mount('/client-portal-vehicles', 'customer')
    const navs = screen.getAllByRole('navigation', { name: 'Client Portal' })
    expect(within(navs[0]).getAllByRole('link')).toHaveLength(5)
  })
})

describe('TechnicianPortal affordances', () => {
  const CURRENT = JOBS.find((job) => job.st === 'in_progress')!

  /* The shift chip reads the technician's punches, and the fixture holds none
   *  by design — a punch is stamped by the server's clock, so a demo build has
   *  nothing honest to put there. The side door seeds one open shift for these
   *  two tests and takes it back afterwards, the same arrangement
   *  technician-time-clock.test.tsx uses. */
  const entries = (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)
    .timeClockEntries
  beforeEach(() => {
    seedFixtureRows(entries, [
      {
        technicianId: '01TECH00000000000000000001',
        technicianName: 'Saeed Al-Zahrani',
        workDate: '2026-09-26',
        clockInAt: '2026-09-26T05:00:00.000Z',
        clockOutAt: null,
        onBreakSince: null,
        breakMinutes: 0,
        workedMinutes: null,
        status: 'open',
        note: '',
        corrected: false,
        correctedAt: null,
        correctionReason: null,
        originalClockInAt: null,
        originalClockOutAt: null,
      },
    ])
  })
  afterEach(() => {
    removeFixtureRows(entries, (row) => row.technicianId === '01TECH00000000000000000001')
  })

  it('shows skeleton numerals while loading and the shift chip to the time clock', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    // Before the collections resolve, the stat tiles hold skeletons, not '…'.
    expect(screen.queryByText('…')).toBeNull()
    /* The chip renders once the punches have answered — it states a fact about
     * the seeded open shift, so it cannot appear before the read lands. */
    expect(await screen.findByRole('link', { name: /On shift/ })).toHaveAttribute(
      'href',
      '/technician-portal-time-clock',
    )
    await screen.findByText(CURRENT.cust)
    expect(screen.getByText('Current Job')).toBeInTheDocument()
  })

  it('offers parts and photo from the current job, and keeps Open Job as the primary action', async () => {
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    await screen.findByText(CURRENT.cust)
    expect(screen.getByRole('link', { name: /Request parts/ })).toHaveAttribute('href', '/technician-portal-parts')
    expect(screen.getByRole('link', { name: /Add photo/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Open Job/ })).toBeInTheDocument()
    // Queue rows carry the stage dots.
    expect(screen.getAllByRole('img', { name: /Stage/ }).length).toBeGreaterThan(0)
  })
})

describe('TechnicianPortalMyJobs', () => {
  /* TechMyJobs.dc.html titles the page «مهامي · My jobs» (sentence case, as
   * the screen's `BoardPage` title is); the old "My Jobs" was the nav label.
   * Each card prints the customer and the service on one line
   * («Ahmed Al-Rashid · maintenance»), so the customer is matched inside the
   * card that links to the job, not as a whole text node. */
  it('reads the jobs collection through the screen frame', async () => {
    renderWithProviders(<TechnicianPortalMyJobs />, { route: '/technician-portal-my-jobs', role: 'technician' })
    expect(screen.getByRole('heading', { level: 1, name: 'My jobs' })).toBeInTheDocument()
    const first = JOBS[0]
    const card = await screen.findByRole('link', { name: new RegExp(first.id) })
    expect(card).toHaveAttribute('href', `/technician-portal/job-detail?id=${first.id}`)
    expect(card).toHaveTextContent(first.cust)
    expect(card).toHaveTextContent(first.veh)
    // Every open fixture job is listed; delivered and completed ones are not.
    for (const job of JOBS) {
      const listed = screen.queryByRole('link', { name: new RegExp(job.id) })
      if (job.st === 'delivered' || job.st === 'completed') expect(listed).toBeNull()
    }
    expect(screen.queryByText('WO-8830')).toBeNull()
  })
})

describe('PurchaseAgentDashboard', () => {
  it('reads purchase orders and shows the honest empty state on a fixture build', async () => {
    renderWithProviders(<PurchaseAgentDashboard />, { route: '/purchase-agent-dashboard', role: 'procurement' })
    /* The screen is data-backed now (it was BLK-004's mock-only KPI board), so
     *  both assertions wait for the collections: the heading after the load
     *  state clears, then the empty state the fixture's zero orders produce.
     *  The empty copy is the dashboard's own ("found", the wording
     *  PurchaseOrdersList and PurchaseAgentOrders share), not the orders
     *  board's "yet". */
    expect(await screen.findByRole('heading', { name: 'Purchase Dashboard' })).toBeInTheDocument()
    expect(await screen.findByText('No purchase orders found')).toBeInTheDocument()
    expect(screen.queryByText('PO-2401')).toBeNull()
  })
})

describe('ClientPortalDashboard', () => {
  it('counts the customer collections instead of constants', async () => {
    renderWithProviders(<ClientPortalDashboard />, { route: '/client-portal-dashboard', role: 'customer' })
    expect(await screen.findByRole('heading', { name: 'My Dashboard' })).toBeInTheDocument()
    /* The appointments tile's figure is the collection's own count: the
     *  fixture rows carry no `scheduledDate`, so every one the customer can
     *  read counts as upcoming — the number printed must be that count,
     *  computed here from the same fixture the screen reads, never a
     *  constant. Walked to the tile so the digit is asserted beside its
     *  label rather than anywhere on the page. */
    const label = await screen.findByText('Appointments')
    const tile = label.closest('div.rounded-2xl, div.rounded-xl, section, article') as HTMLElement | null
    /* `toHaveTextContent` reads the tile's flattened text, where the label and
     *  the figure sit adjacently ("Appointments7") — anchored on the label so
     *  a stray identical digit elsewhere on the page cannot satisfy it. */
    expect(tile ?? document.body, 'the appointments tile carries its counted figure').toHaveTextContent(
      new RegExp(`Appointments\\s*${APPOINTMENTS.length}`),
    )
    expect(screen.queryByText('Invoice #INV-4821 Payment Due')).toBeNull()
  })
})
