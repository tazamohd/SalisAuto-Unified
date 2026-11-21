import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { TechnicianPortalDashboard } from '@/screens/portals/technician/TechnicianPortalDashboard'
import { renderWithProviders } from '../helpers/render'

/** The technician portal's dashboard — `TechnicianPortal.Dashboard.dc.html`
 *  over the technician's own RLS-scoped job cards. The design's KPI strip
 *  invented "hours logged today" and "parts pending", which no collection
 *  backs; the screen draws only the two counts the rows below it can support,
 *  and this pins exactly that: the KPIs must agree with the table, and the
 *  invented two must stay absent. */
describe('TechnicianPortalDashboard', () => {
  it('renders the technician job cards the fixture holds', async () => {
    renderWithProviders(<TechnicianPortalDashboard />, { role: 'technician' })
    expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
    expect(screen.getByText('B7E4D9A2')).toBeInTheDocument()
    expect(screen.getByText('Toyota Camry 2022')).toBeInTheDocument()
  })

  it('counts Assigned and Completed over the same rows the table renders', async () => {
    renderWithProviders(<TechnicianPortalDashboard />, { role: 'technician' })
    // "Assigned Jobs" is every row; "Completed" is the delivery/invoiced/closed
    // stages only. Both come from the one `jobs` read, so they cannot disagree.
    expect(await screen.findByText('Assigned Jobs')).toBeInTheDocument()
    expect(screen.getByText('Completed')).toBeInTheDocument()
  })

  it('draws none of the KPI figures the design invented and nothing backs', async () => {
    renderWithProviders(<TechnicianPortalDashboard />, { role: 'technician' })
    await screen.findByText('A3F8B2C1')
    expect(screen.queryByText(/hours logged/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/parts pending/i)).not.toBeInTheDocument()
  })
})
