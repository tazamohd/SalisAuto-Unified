import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
import { TechnicianPortalProfile } from '@/screens/portals/technician/TechnicianPortalProfile'
import { addDays, weekRangeOf } from '@/screens/portals/technician/technician-profile-board-parts'

/** The TechnicianProfile board on the technician's own profile: a hero with the
 *  person and a way to their jobs, the week's hours, and honest states where the
 *  time clock cannot answer. */
describe('TechnicianPortalProfile on the TechnicianProfile board', () => {
  it('draws the hero with the name as the page heading and a link to My Jobs', async () => {
    renderWithProviders(<TechnicianPortalProfile />, { role: 'technician' })
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'My Jobs' })).toHaveAttribute('href', '/technician-portal-my-jobs')
  })

  it('says the hours need the live time clock instead of drawing a chart, on a build with no API', async () => {
    renderWithProviders(<TechnicianPortalProfile />, { role: 'technician' })
    expect(await screen.findByText('Hours are measured by the live time clock, which needs the API.')).toBeInTheDocument()
    expect(screen.queryAllByRole('img')).toHaveLength(0)
  })
})

describe('weekRangeOf', () => {
  it('opens the week on Saturday and closes it on Friday', () => {
    // 2026-11-16 is a Monday.
    expect(weekRangeOf('2026-11-16')).toEqual({ from: '2026-11-14', to: '2026-11-20' })
    expect(weekRangeOf('2026-11-14').from).toBe('2026-11-14')
    expect(weekRangeOf(addDays('2026-11-14', -1)).to).toBe('2026-11-13')
  })
})
