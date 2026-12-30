import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { PortalShell, portalShellFor } from '@/components/shell/PortalShell'
import { renderWithProviders } from './helpers/render'

/** The wave-granted shell (F-009's root cause). Portals are single-audience
 *  surfaces: narrow nav, the signed-in identity, sign-out through the
 *  confirmation screen, and a bottom tab bar on phone widths instead of the
 *  28-module sidebar. */

function mount(route: string, role: Parameters<typeof renderWithProviders>[1]['role']) {
  return renderWithProviders(
    <Routes>
      <Route
        path="*"
        element={
          <PortalShell>
            <p>portal body</p>
          </PortalShell>
        }
      />
    </Routes>,
    { route, role }
  )
}

describe('PortalShell', () => {
  it('renders the screen inside portal chrome with the audience named', () => {
    mount('/customer-portal', 'customer')
    expect(screen.getByText('portal body')).toBeInTheDocument()
    expect(screen.getByText('SALIS AUTO')).toBeInTheDocument()
    expect(screen.getByText('Customer Portal')).toBeInTheDocument()
    // The operational sidebar's module groups must not leak in.
    expect(screen.queryByText('Workshop')).toBeNull()
  })

  it('resolves the surface from the route', () => {
    mount('/technician-portal', 'technician')
    expect(screen.getByText('Technician Portal')).toBeInTheDocument()
  })

  it('carries the session affordances: identity and a confirmed sign-out', () => {
    mount('/technician-portal', 'technician')
    // The technician role's demo identity, from the session provider.
    expect(screen.getByText('Technician')).toBeInTheDocument()
    const logout = screen.getAllByRole('link', { name: /Logout/ })[0]
    expect(logout).toHaveAttribute('href', '/logout-confirmation')
  })

  it('gives the customer portal its three real destinations and no more', () => {
    mount('/customer-portal', 'customer')
    // Header nav and bottom tab bar both render; each named after the surface.
    const navs = screen.getAllByRole('navigation', { name: 'Customer Portal' })
    expect(navs.length).toBeGreaterThanOrEqual(1)
    const tabs = within(navs[0]).getAllByRole('link')
    expect(tabs.map((tab) => tab.getAttribute('href'))).toEqual([
      '/customer-portal',
      '/customer-portal/vehicles',
      '/customer-portal/booking',
    ])
  })

  it('filters nav items by the RBAC screen gate', () => {
    // A technician holds nothing on portalcustomer, so the customer surface
    // offers them no destinations at all — hidden, never greyed.
    mount('/customer-portal', 'technician')
    expect(screen.queryByRole('navigation', { name: 'Customer Portal' })).toBeNull()
  })

  it('toggles the interface language from the header', async () => {
    const user = userEvent.setup()
    mount('/customer-portal', 'customer')
    // Named by its aria-label: below `sm` the button shows only the globe.
    await user.click(screen.getByRole('button', { name: 'Switch language' }))
    expect(await screen.findByRole('button', { name: 'تبديل اللغة' })).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('binds an unregistered surface through portalShellFor without editing the table', () => {
    // procurement-portal was this example until F-024 gave it a real SURFACES
    // entry (it was AppShell, not PortalShell, until then) — a made-up route
    // keeps this test about the escape hatch itself, not a real surface.
    const Bound = portalShellFor({
      base: '/vendor-portal',
      title: 'Vendor Portal',
      icon: 'Package',
      nav: [],
    })
    renderWithProviders(
      <Routes>
        <Route
          path="*"
          element={
            <Bound>
              <p>vendor body</p>
            </Bound>
          }
        />
      </Routes>,
      { route: '/vendor-portal', role: 'procurement' }
    )
    expect(screen.getByText('Vendor Portal')).toBeInTheDocument()
    expect(screen.getByText('vendor body')).toBeInTheDocument()
  })

  it('claims the technician screens registered as flat routes', () => {
    // These are `/technician-portal-my-jobs`, not `/technician-portal/my-jobs`,
    // so matching on `base` plus a path separator missed all fifteen of them
    // and they rendered as UNREGISTERED: chrome titled "Portal", no nav.
    mount('/technician-portal-my-jobs', 'technician')
    expect(screen.getByText('Technician Portal')).toBeInTheDocument()
    expect(screen.queryByText('Portal')).toBeNull()
  })

  it('gives a technician the one menu on the phone app screens too (RT5)', () => {
    mount('/technician-app-lookup', 'technician')
    expect(screen.getAllByRole('navigation', { name: 'Technician Portal' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('navigation', { name: 'Technician App' })).toBeNull()
  })

  it('keeps the technician app surface for everyone else', () => {
    mount('/technician-app-lookup', 'owner')
    const nav = screen.getAllByRole('navigation', { name: 'Technician App' })[0]
    expect(within(nav).getAllByRole('link').length).toBeGreaterThan(0)
  })

  it('gives a deep nav a rail, and the phone bar only its primary tabs', () => {
    mount('/technician-portal', 'technician')
    const rail = document.querySelector('[data-shell-nav="rail"]')
    expect(rail).not.toBeNull()
    /* Every built technician portal destination a technician may open, down
     * the side. Eleven, not ten, since CC-01 added the job timer; the twelfth
     * item in the surface, the pause-approval queue, is deliberately absent —
     * it carries `requires: timeclock:a`, which a technician's `vc` does not
     * include, so the nav does not offer a tab that opens on "No approval
     * access".
     *
     * Thirteen since 4.3.3 (RT5): the two workshop screens the technician opens
     * from the operational sidebar — the schedule and the knowledge base —
     * wear the technician's chrome now, so the technician's own nav has to be
     * able to reach them.
     *
     * Fourteen since staff certificates: every technician can open their own
     * certificates and training. */
    const railLinks = within(rail as HTMLElement).getAllByRole('link')
    expect(railLinks).toHaveLength(14)
    expect(railLinks.map((link) => link.textContent)).toContain('Job Timer')
    expect(railLinks.map((link) => link.textContent)).toContain('Workshop schedule')
    expect(railLinks.map((link) => link.textContent)).toContain('Knowledge base')
    expect(within(rail as HTMLElement).queryByText('Pause Approvals')).toBeNull()
    // Inline header tabs would not fit beside the identity block, so a railed
    // surface does not render them.
    expect(document.querySelector('[data-shell-nav="inline"]')).toBeNull()
    /* The phone bar narrows to the destinations that named themselves
     * primary, each still wide enough to hit. Seven, not five: the schedule
     * and the knowledge base used to be reachable on a phone through the
     * operational shell's drawer, and the portal chrome has no drawer - so
     * both flag themselves primary or they would be reachable on a desktop
     * and lost on a phone. */
    const tabs = document.querySelector('[data-shell-nav="tabs"]')
    const tabLinks = within(tabs as HTMLElement).getAllByRole('link')
    expect(tabLinks).toHaveLength(7)
    expect(tabLinks.map((tab) => tab.textContent)).toContain('Workshop schedule')
    expect(tabLinks.map((tab) => tab.textContent)).toContain('Knowledge base')
  })

  it('keeps every allowed tab when RBAC shrinks a deep nav back under the threshold', () => {
    // `parts` can open only the job-card destinations of the ten. Narrowing the
    // bar to the primary ones would drop "Technician Dashboard" for a nav short
    // enough to have no rail, leaving the screen reachable from nowhere.
    mount('/technician-portal', 'parts')
    expect(document.querySelector('[data-shell-nav="rail"]')).toBeNull()
    const inline = document.querySelector('[data-shell-nav="inline"]') as HTMLElement
    const tabs = document.querySelector('[data-shell-nav="tabs"]') as HTMLElement
    const allowed = within(inline).getAllByRole('link')
    expect(allowed.length).toBeGreaterThan(1)
    expect(within(tabs).getAllByRole('link')).toHaveLength(allowed.length)
  })

  it('leaves the short portals on inline tabs, with no rail', () => {
    mount('/customer-portal', 'customer')
    expect(document.querySelector('[data-shell-nav="rail"]')).toBeNull()
    expect(document.querySelector('[data-shell-nav="inline"]')).not.toBeNull()
    // No item flags itself primary, so the bar keeps all three.
    const tabs = document.querySelector('[data-shell-nav="tabs"]')
    expect(within(tabs as HTMLElement).getAllByRole('link')).toHaveLength(3)
  })

  it('still renders working chrome for a portal route nobody registered', () => {
    mount('/unmapped-portal', 'owner')
    expect(screen.getByText('portal body')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Logout/ })[0]).toHaveAttribute(
      'href',
      '/logout-confirmation'
    )
  })
})
