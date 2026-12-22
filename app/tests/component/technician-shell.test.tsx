import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { TechnicianShell } from '@/components/shell/TechnicianShell'
import { surfaceFor } from '@/components/shell/PortalShell'
import { renderWithProviders } from '../helpers/render'

/** 4.3.3 (RT5) — the technician stays in one shell.
 *
 *  Two of the technician's screens are workshop screens — the schedule and the
 *  knowledge base — and they used to draw the operational shell, so the
 *  technician's chrome changed shape every time they opened one. The shell is
 *  role-aware because the route cannot decide: the same schedule is a
 *  technician screen for the technician and a workshop screen for the advisor
 *  who plans the week. */
function mount(role: 'technician' | 'manager') {
  return renderWithProviders(
    <Routes>
      <Route path="*" element={<TechnicianShell><p>screen body</p></TechnicianShell>} />
    </Routes>,
    { route: '/technician-schedule', role },
  )
}

describe("the technician's chrome", () => {
  it('is the portal chrome on the workshop screens the technician opens', () => {
    mount('technician')

    expect(screen.getAllByRole('navigation', { name: 'Technician Portal' }).length).toBeGreaterThan(0)
    expect(screen.getByText('screen body')).toBeInTheDocument()
  })

  it('leaves another role the operational shell', () => {
    mount('manager')

    expect(screen.queryByRole('navigation', { name: 'Technician Portal' })).toBeNull()
    expect(screen.getByText('screen body')).toBeInTheDocument()
  })
})

describe('the technician surface', () => {
  it('claims the two workshop screens the technician opens', () => {
    expect(surfaceFor('/technician-schedule', 'technician').title).toBe('Technician Portal')
    expect(surfaceFor('/technician-kb', 'technician').title).toBe('Technician Portal')
  })

  it("is the technician's own chrome on any other screen they may open", () => {
    /* The health-check report is mapped to `jobcards`, so the technician may
     * open it — and the customer portal's chrome had nothing in it for them,
     * because every destination in that surface was filtered away. */
    expect(surfaceFor('/customer-portal/health-check-report', 'technician').title).toBe('Technician Portal')
    expect(surfaceFor('/customer-portal/health-check-report').title).toBe('Customer Portal')
  })

  it('leaves every other role the surface the route belongs to', () => {
    expect(surfaceFor('/technician-portal-my-jobs').title).toBe('Technician Portal')
    expect(surfaceFor('/client-portal-invoices').title).toBe('Customer Portal')
  })
})
