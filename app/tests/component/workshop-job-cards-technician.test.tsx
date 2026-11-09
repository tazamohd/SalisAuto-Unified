import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { JobCards } from '@/screens/workshop/JobCards'
import { repository, type CollectionKey } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Who is on the job, in the list.
 *
 *  The Workshop Flow canvas's board carries a Technician column and the job
 *  card has carried `assignedTechId` all along — the list simply never read
 *  it, so finding out whether anyone was on a card meant opening it. */
async function seed(key: CollectionKey, row: Record<string, unknown>): Promise<{ _id: string }> {
  return (
    repository as unknown as Record<CollectionKey, { create: (input: unknown) => Promise<{ _id: string }> }>
  )[key].create(row)
}

describe('the job card list’s technician', () => {
  it('names the technician a card is assigned to, and says so when none is', async () => {
    const tech = await seed('technicians', {
      name: 'Saeed Al-Zahrani',
      specialty: 'Brakes',
      status: 'available',
    })
    await seed('jobs', {
      id: 'JC-TECH-01',
      cust: 'Ahmed Al-Rashid',
      veh: 'Toyota Camry 2022',
      svc: 'maintenance',
      st: 'in_progress',
      pr: 'medium',
      assignedTechId: tech._id,
    })

    renderWithProviders(<JobCards />, { role: 'owner' })

    expect(await screen.findByText('Saeed Al-Zahrani')).toBeInTheDocument()
    // The seeded fixture cards carry no assignment, and the column says that
    // rather than leaving the cell blank — a blank cell reads as missing data.
    expect(screen.getAllByText('Unassigned').length).toBeGreaterThan(0)
  })
})
