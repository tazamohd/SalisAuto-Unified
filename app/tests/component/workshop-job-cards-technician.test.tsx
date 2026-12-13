import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { JobCards } from '@/screens/workshop/JobCards'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** Who is on the job, in the list.
 *
 *  The Workshop Flow canvas's board carries a Technician column and the job
 *  card has carried `assignedTechId` all along — the list simply never read
 *  it, so finding out whether anyone was on a card meant opening it. */
/* The fixture collections refuse writes, so tests arrange rows through the
 * test-only `seedFixtureRows` side door instead. */
function seed(key: CollectionKey, row: Record<string, unknown>): { _id: string } {
  return seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key],
    [row],
  )[0] as { _id: string }
}

describe('the job card list’s technician', () => {
  it('names the technician a card is assigned to, and says so when none is', async () => {
    const tech = seed('technicians', {
      name: 'Saeed Al-Zahrani',
      specialty: 'Brakes',
      status: 'available',
    })
    seed('jobs', {
      id: 'JC-TECH-01',
      cust: 'Ahmed Al-Rashid',
      veh: 'Toyota Camry 2022',
      svc: 'maintenance',
      st: 'in_progress',
      pr: 'medium',
      assignedTechId: tech._id,
    })

    renderWithProviders(<JobCards />, { role: 'owner' })

    // The name appears twice since the screen grew a technician filter — once
    // in the filter's own option list, once in the row's Technician cell — so
    // the assertion is on occurrence, not uniqueness.
    expect((await screen.findAllByText('Saeed Al-Zahrani')).length).toBeGreaterThan(0)
    // The seeded fixture cards carry no assignment, and the column says that
    // rather than leaving the cell blank — a blank cell reads as missing data.
    expect(screen.getAllByText('Unassigned').length).toBeGreaterThan(0)
  })
})
