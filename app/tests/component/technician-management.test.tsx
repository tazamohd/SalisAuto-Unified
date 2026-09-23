import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TechnicianManagement } from '@/screens/hr/TechnicianManagement'
import { repository, type CollectionKey } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Technicians (BLK-013). Previously an honest GAP state (BLK-004 bucket C)
 *  because nothing served it; `technicians` is real and already carries
 *  `name`, `specialty`, `jobs` and `rating` — the same collection
 *  `/technicians` (`Registries.tsx`) lists and the same
 *  `TechnicianFormModal` that screen already creates, edits and deletes
 *  through. */
async function seed(patch: Partial<Record<string, unknown>>): Promise<void> {
  await (repository as unknown as Record<CollectionKey, { create: (input: unknown) => Promise<unknown> }>)
    .technicians.create(patch)
}

describe('TechnicianManagement (fixture build)', () => {
  it('lists a real technician with its real specialty and job count', async () => {
    await seed({ name: 'Zafer Al-Ghamdi', specialty: 'Suspension & Brakes', jobs: 6, rating: '4.8' })
    renderWithProviders(<TechnicianManagement />, { role: 'owner' })

    expect(await screen.findByText('Zafer Al-Ghamdi')).toBeInTheDocument()
    expect(screen.getByText('Suspension & Brakes')).toBeInTheDocument()
  })

  it('opens the real edit form on row click and saves a change for real', async () => {
    await seed({ name: 'Raed Al-Shehri', specialty: 'Electrical', jobs: 2, rating: '4.5' })
    const user = userEvent.setup()
    renderWithProviders(<TechnicianManagement />, { role: 'owner' })

    const name = await screen.findByText('Raed Al-Shehri')
    await user.click(name)

    expect(await screen.findByText('Edit Technician')).toBeInTheDocument()
    const specialtyInput = screen.getByLabelText(/^Specialization/)
    await user.clear(specialtyInput)
    await user.type(specialtyInput, 'Transmission')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => {
      expect(screen.queryByText('Edit Technician')).not.toBeInTheDocument()
    })
    await waitFor(() => {
      expect(screen.getByText('Transmission')).toBeInTheDocument()
    })
  })

  it('creates a new technician for real through the Add Technician button', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TechnicianManagement />, { role: 'owner' })

    await user.click(screen.getByRole('button', { name: 'Add Technician' }))
    await user.type(screen.getByLabelText(/^Technician Name/), 'Nasser Al-Dosari')
    const addButtons = screen.getAllByRole('button', { name: 'Add Technician' })
    await user.click(addButtons[addButtons.length - 1])

    await waitFor(() => {
      expect(screen.getAllByText('Nasser Al-Dosari').length).toBeGreaterThan(0)
    })
  })
})
