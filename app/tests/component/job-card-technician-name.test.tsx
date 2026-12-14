import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { JobCards } from '@/screens/workshop/JobCards'
import { JobCardPrint } from '@/screens/workshop/JobCardPrint'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** The job card names the technician working on it — for a role that may read
 *  the card but not the technician roster.
 *
 *  The technician roster is a module of its own, and a role that may read a
 *  job card does not necessarily hold it: the accountant may read the card
 *  and bill it, and holds no roster grant at all. Resolving the name in the
 *  browser left such a role looking at a card that plainly had a technician on
 *  it — the card said so in its own ids — and being told "no technician
 *  assigned yet". That is a false statement about the workshop's own work.
 *
 *  The name therefore comes off the card, and this is the test of it: the
 *  card carries the name, and the list shows it. */

/* The fixture collections refuse writes, so tests arrange rows through the
 * test-only `seedFixtureRows` side door instead. */
function seed(key: CollectionKey, row: Record<string, unknown>): { _id: string } {
  return seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key],
    [row],
  )[0] as { _id: string }
}

describe('the job card names its technician without the roster', () => {
  it('shows the name the card carries, for a role that holds no roster grant', async () => {
    /* A technician the roster knows nothing about — the point is that the
     * card alone is enough. */
    seed('jobs', {
      id: 'JC-NAME-01',
      cust: 'Ahmed Al-Rashid',
      veh: 'Toyota Camry 2022',
      svc: 'maintenance',
      st: 'in_progress',
      pr: 'medium',
      assignedTechId: '01JAAAAAAAAAAAAAAAAAAAAA1',
      assignedTechName: 'Saeed Al-Zahrani',
    })

    renderWithProviders(<JobCards />, { role: 'accountant' })

    expect((await screen.findAllByText('Saeed Al-Zahrani')).length).toBeGreaterThan(0)
    /* The card said so, so the screen does not fall back to saying that
     * nobody is on it — the row for this card, and only this card. */
    const row = screen.getByText('JC-NAME-01').closest('tr')
    expect(row, 'the card has a row').not.toBeNull()
    expect(row!.textContent).toContain('Saeed Al-Zahrani')
    expect(row!.textContent).not.toContain('Unassigned')
  })

  it('prints the card with that name when the roster record cannot be read', async () => {
    const { _id } = seed('jobs', {
      id: 'JC-NAME-03',
      cust: 'Ahmed Al-Rashid',
      veh: 'Toyota Camry 2022',
      svc: 'maintenance',
      st: 'in_progress',
      pr: 'medium',
      assignedTechId: '01JAAAAAAAAAAAAAAAAAAAAA1',
      assignedTechName: 'Saeed Al-Zahrani',
    })

    renderWithProviders(<JobCardPrint />, { role: 'accountant', route: `/print/job-card?id=${_id}` })

    expect((await screen.findAllByText('Saeed Al-Zahrani')).length).toBeGreaterThan(0)
  })

  it('says nobody is on a card that carries no name', async () => {
    seed('jobs', {
      id: 'JC-NAME-02',
      cust: 'Ahmed Al-Rashid',
      veh: 'Toyota Camry 2022',
      svc: 'maintenance',
      st: 'in_progress',
      pr: 'medium',
      assignedTechId: null,
      assignedTechName: null,
    })

    renderWithProviders(<JobCards />, { role: 'accountant' })

    expect((await screen.findAllByText('Unassigned')).length).toBeGreaterThan(0)
  })
})
