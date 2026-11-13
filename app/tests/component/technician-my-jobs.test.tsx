import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { TechnicianPortalMyJobs } from '@/screens/portals/technician/TechnicianPortalMyJobs'
import { renderWithProviders } from '../helpers/render'

/** The technician mobile workflow's entry point, `TechnicianPortal.MyJobs`.
 *
 *  Was a table of invented work orders (`WO-8830`…) with no backing
 *  collection and no way to open a real job. Now reads the same `jobs`
 *  collection the front desk board reads — on the live API narrowed to the
 *  technician's own assigned job cards by row-level security, and here on
 *  the fixture build, the real seeded job codes rather than fabricated
 *  ones. Each row opens the real job detail, which is where the actual
 *  stage actions (start repair, mark complete, hand to QC) already live. */
describe('TechnicianPortalMyJobs', () => {
  it('lists real job cards, not fabricated work orders', async () => {
    renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
    expect(screen.queryByText('WO-8830')).toBeNull()
  })

  it('renders each job as a reachable link, wired to open that job', async () => {
    renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    await screen.findByText('A3F8B2C1')
    // Each job is one whole-card link to the technician's job screen (the
    // floor tablet's touch card), carrying the job code in its href — a real
    // focusable, navigable element, not a click handler on static markup.
    const links = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.startsWith('/technician-portal/job-detail?id='))
    expect(links.length).toBeGreaterThan(0)
    expect(links.some((link) => link.getAttribute('href') === '/technician-portal/job-detail?id=A3F8B2C1')).toBe(true)
  })
})
