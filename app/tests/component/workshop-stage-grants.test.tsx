import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { WorkshopCheckIn } from '@/screens/workshop/WorkshopCheckIn'
import { renderWithProviders } from '../helpers/render'

/** Which stage move each role may ask for (P1-5, the client half).
 *
 *  `POST /jobs/:id/transition` has taken `jobcards:c` for `checkin →
 *  inspection` since P1-5 — intake is priced by no one, and the matrix gives
 *  `frontdesk` exactly `vc` on job cards. The screen did not follow: it asked
 *  for `e || a` for every move alike, so the receptionist who had just opened
 *  the card met a permanently disabled «Complete Check-In» under the notice
 *  "your role does not hold edit on job cards". The one move that is theirs
 *  could not be made from the UI at all, and `e2e/live/journey.full.spec.ts`
 *  timed out waiting for that button.
 *
 *  These pin the mirror, both ways round: the grant that now carries the move,
 *  and the two places it must NOT reach — a card past check-in, and a role
 *  holding only the approval grant.
 */
const card = vi.hoisted(() => ({ stage: 'checkin' }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      jobs: {
        ...actual.repository.jobs,
        get: async () => ({
          id: 'P15CARD1',
          _id: '01JOB00000000000000000P15',
          cust: 'Ahmed Al-Rashid',
          veh: 'Toyota Camry 2022',
          svc: 'maintenance',
          st: 'pending',
          pr: 'medium',
          stage: card.stage,
        }),
      },
    },
  }
})

const NO_EDIT = /does not hold edit on job cards/
const route = '/workshop-check-in?id=P15CARD1'

beforeEach(() => {
  card.stage = 'checkin'
})

describe('completing a check-in', () => {
  it('is offered to the front desk, whose grant is `c` and nothing more', async () => {
    renderWithProviders(<WorkshopCheckIn />, { role: 'frontdesk', route })

    expect(await screen.findByRole('link', { name: 'P15CARD1' })).toBeInTheDocument()
    expect(screen.queryByText(NO_EDIT)).toBeNull()
  })

  it('is offered to a technician, whose `e` carries it as it always did', async () => {
    renderWithProviders(<WorkshopCheckIn />, { role: 'technician', route })

    expect(await screen.findByRole('link', { name: 'P15CARD1' })).toBeInTheDocument()
    expect(screen.queryByText(NO_EDIT)).toBeNull()
  })

  it('is not offered to the front desk on a card already past check-in', async () => {
    /* The stage graph allows `estimate → inspection` — sending a priced quote
     * back for another look — and the route holds that move to `e`
     * (`before.stage !== 'checkin'`). It is not intake, so `c` must not reach
     * it here either. */
    card.stage = 'estimate'
    renderWithProviders(<WorkshopCheckIn />, { role: 'frontdesk', route })

    expect(await screen.findByText(NO_EDIT)).toBeInTheDocument()
  })

  it('is not offered to the QC inspector, who holds `a` without `e`', async () => {
    /* F-014 gives qc `va` for the QC gate's approvals, never for a workflow
     * move, and the route refuses `a` alone here. The screen used to offer it:
     * its old test was `e || a`. */
    renderWithProviders(<WorkshopCheckIn />, { role: 'qc', route })

    expect(await screen.findByText(NO_EDIT)).toBeInTheDocument()
  })
})
