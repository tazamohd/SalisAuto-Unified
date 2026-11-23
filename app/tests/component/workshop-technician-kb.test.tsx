import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TechnicianKB } from '@/screens/workshop/TechnicianKB'
import { renderWithProviders } from '../helpers/render'

/** The knowledge base is entirely real `kbProcedures` data — search, category
 *  filter and a modal that renders the loaded row. */
describe('TechnicianKB', () => {
  it('renders the seeded procedures', async () => {
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    expect(await screen.findByText(/Front brake pad & rotor replacement/)).toBeInTheDocument()
  })

  it('filters by search term', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    await screen.findByText(/Front brake pad & rotor replacement/)
    await user.type(
      screen.getByPlaceholderText(/Search by procedure/),
      'zzz-no-such-procedure'
    )
    expect(await screen.findByText('Nothing matches')).toBeInTheDocument()
  })

  it('selects a procedure and shows its torque spec, with the step checklist honestly not available', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    await user.click(await screen.findByText(/Front brake pad & rotor replacement/))
    const detail = await screen.findByRole('region', { name: 'Repair guide' })
    expect(within(detail).getByText('Torque specification')).toBeInTheDocument()
    // The table holds a step count only: the checklist is a not-available panel, never invented steps.
    expect(within(detail).getByRole('group', { name: 'Step checklist · Not available yet' })).toBeInTheDocument()
    expect(within(detail).queryAllByRole('checkbox')).toHaveLength(0)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('is titled as the board draws it, with the service-bulletin chip translated', async () => {
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Repair guide' })).toBeInTheDocument()
    await screen.findByText(/Front brake pad & rotor replacement/)
    expect(screen.getAllByText('TSB').length).toBeGreaterThan(0)
  })

  it('shows a step count only when one is recorded, never "undefined" or a zero', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianKB />, { role: 'technician' })
    await user.click(await screen.findByText(/Front brake pad & rotor replacement/))
    const detail = await screen.findByRole('region', { name: 'Repair guide' })
    expect(within(detail).getByText('9')).toBeInTheDocument()
    expect(detail.textContent).not.toContain('undefined')
  })
})
