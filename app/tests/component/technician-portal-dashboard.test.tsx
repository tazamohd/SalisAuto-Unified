import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { TechnicianPortalDashboard } from '@/screens/portals/technician/TechnicianPortalDashboard'
import { renderWithProviders } from '../helpers/render'

/** The technician's own dashboard.
 *
 *  It reads the `jobs` collection — which the technician's row-level security
 *  already narrows to their own cards — and counts two things over the very
 *  rows it renders, so the figures and the table can never disagree. The two
 *  figures the design invented (hours logged today, parts pending) are not
 *  here, because nothing computes them.
 */

describe('TechnicianPortalDashboard', () => {
  it('renders the job cards the technician can see, with their vehicle and status', async () => {
    renderWithProviders(<TechnicianPortalDashboard />, { role: 'technician' })
    expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
    expect(screen.getByText('Toyota Camry 2022')).toBeInTheDocument()
    expect(screen.getByText('Nissan Patrol 2021')).toBeInTheDocument()
  })

  it('counts the cards it renders rather than quoting a number of its own', async () => {
    renderWithProviders(<TechnicianPortalDashboard />, { role: 'technician' })
    await screen.findByText('A3F8B2C1')
    /* "Assigned" is the number of rows the table holds and "Completed" the
     * number of those already at a finished stage. */
    expect(screen.getByText('Assigned Jobs')).toBeInTheDocument()
    expect(screen.getByText('Completed')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    /* The design's two invented figures are absent, not shown as zeros. */
    expect(screen.queryByText('Hours Logged Today')).not.toBeInTheDocument()
    expect(screen.queryByText('Parts Pending')).not.toBeInTheDocument()
  })

  it('names the service on each card, not only its code', async () => {
    renderWithProviders(<TechnicianPortalDashboard />, { role: 'technician' })
    await screen.findByText('A3F8B2C1')
    expect(screen.getByText('maintenance')).toBeInTheDocument()
    expect(screen.getByText('repair')).toBeInTheDocument()
  })
})
