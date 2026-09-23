import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TechnicianPortalGuides } from '@/screens/portals/technician/TechnicianPortalGuides'
import { renderWithProviders } from '../helpers/render'

/** Repair Guides (BLK-013). Previously an honest GAP state (BLK-004 bucket C)
 *  because `kbProcedures` was believed to have no collection behind it; the
 *  same collection `TechnicianKB.tsx` (`/technician-kb`) already lists is
 *  real, so this portal surface reads and shows it too. */
describe('TechnicianPortalGuides', () => {
  it('renders the seeded procedures', async () => {
    renderWithProviders(<TechnicianPortalGuides />, { role: 'technician' })
    expect(await screen.findByText(/Front brake pad & rotor replacement/)).toBeInTheDocument()
  })

  it('filters by search term', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianPortalGuides />, { role: 'technician' })
    await screen.findByText(/Front brake pad & rotor replacement/)
    await user.type(
      screen.getByPlaceholderText(/Search by procedure/),
      'zzz-no-such-procedure',
    )
    expect(await screen.findByText('No repair guides match')).toBeInTheDocument()
  })

  it('opens a procedure in a modal with its torque spec', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianPortalGuides />, { role: 'technician' })
    await user.click(await screen.findByText(/Front brake pad & rotor replacement/))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Torque specification')).toBeInTheDocument()
  })
})
