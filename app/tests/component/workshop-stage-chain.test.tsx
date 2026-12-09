import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { WorkshopCheckIn } from '@/screens/workshop/WorkshopCheckIn'
import { WorkshopInspection } from '@/screens/workshop/WorkshopInspection'
import { WorkshopEstimate } from '@/screens/workshop/WorkshopEstimate'
import { WorkshopQC } from '@/screens/workshop/WorkshopQC'
import { JOBS } from '@/data/generated/tables'
import { renderWithProviders } from '../helpers/render'

const FIRST = JOBS[0]

/** The six-stage loop used to hold its progress in component state: every
 *  screen showed a toast and navigated on a timer, and nothing recorded that
 *  anything had happened. These pin the replacement — the primary action is a
 *  request, and with nowhere to send it the screen says so and stays put.
 *
 *  The request shape and the server's refusals are covered by
 *  `tests/unit/workshop-api.test.ts`, which can supply a live API; this file
 *  covers what a build with no API behind it must do, which is the build these
 *  tests and every default `npm run build` actually produce. */
const STAGES = [
  { name: 'Check-In', Screen: WorkshopCheckIn, action: /Complete Check-In/ },
  { name: 'Inspection', Screen: WorkshopInspection, action: /Submit Inspection/ },
  { name: 'Estimate', Screen: WorkshopEstimate, action: /Approve Estimate/ },
] as const

describe.each(STAGES)('$name', ({ Screen, action }) => {
  it('reads the job card from the query string instead of the design’s demo row', async () => {
    const second = JOBS[1]
    renderWithProviders(<Screen />, { route: `/x?id=${second.id}` })
    // The id is drawn twice on a stage desk: in the header and as the card's
    // crumb in the trail above it (the boards' «Job cards / JC-… / page»).
    expect((await screen.findAllByText(new RegExp(second.id))).length).toBeGreaterThan(0)
    expect(screen.queryByText(/JC-A3F8B2C1/)).toBeNull()
  })

  it('will not claim a stage change it cannot persist', async () => {
    renderWithProviders(<Screen />, { route: `/x?id=${FIRST.id}`, role: 'owner' })
    // The notice appears once the job card resolves — the screen's own body is
    // readable throughout rather than blanked behind a spinner.
    expect(
      await screen.findByText(/does not hold edit on job cards, or this build is not connected to the workshop's server\.$/)
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: action })).toBeDisabled()
  })

  it('opened with no job card, shows the first one but will not save against it', async () => {
    renderWithProviders(<Screen />, { route: '/x', role: 'owner' })
    // The first card is still shown for reference…
    // The id is drawn twice on a stage desk: in the header and as the card's
    // crumb in the trail above it (the boards' «Job cards / JC-… / page»).
    expect((await screen.findAllByText(new RegExp(FIRST.id))).length).toBeGreaterThan(0)
    // …but the screen says no card was chosen and points to the floor board.
    expect(await screen.findByText('No job card chosen')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open the floor board' })).toHaveAttribute('href', '/floor-board')
    expect(screen.getByRole('button', { name: action })).toBeDisabled()
  })

  it('opened with no job card, offers a picker into this same screen and a new-card path (audit H9)', async () => {
    renderWithProviders(<Screen />, { route: '/x', role: 'owner' })
    await screen.findByText('No job card chosen')
    // Each open card links back into the screen the user is standing on, with
    // that card chosen — picking never changes which stage desk is open.
    const second = JOBS[1]
    const link = await screen.findByRole('link', { name: new RegExp(second.id) })
    expect(link).toHaveAttribute('href', `/x?id=${second.id}`)
    // The registry link and the creation path the job queue already uses.
    expect(screen.getByRole('link', { name: 'Open job cards' })).toHaveAttribute('href', '/job-cards')
    expect(screen.getByRole('button', { name: /New Job Card/ })).toBeInTheDocument()
  })
})

describe('WorkshopQC', () => {
  it('offers no quality decision on a card that is not at repair or QC', async () => {
    // Fixture rows carry no stage, so the card reads as still at check-in.
    renderWithProviders(<WorkshopQC />, { route: '/x', role: 'manager' })
    // The board port dual-labels the heading, so the accessible name now
    // carries both languages — match on the English half.
    await screen.findByRole('heading', { level: 1, name: /Quality Check/ })

    expect(
      screen.getByText(/not at a stage quality control can act on/)
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Approve QC/ })).toBeDisabled()
    // Returning to repair is only offered from QC, so it is absent here.
    expect(screen.queryByRole('button', { name: /Return to Repair/ })).toBeNull()
  })

  it('still warns a technician about the duty conflict before any request', async () => {
    renderWithProviders(<WorkshopQC />, { route: '/x', role: 'technician' })
    expect(await screen.findByText('Segregation of duties')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Approve QC/ })).toBeDisabled()
  })

  it('shows the record it is judging, not a constant', async () => {
    renderWithProviders(<WorkshopQC />, { route: '/x' })
    // The id is drawn twice on a stage desk: in the header and as the card's
    // crumb in the trail above it (the boards' «Job cards / JC-… / page»).
    expect((await screen.findAllByText(new RegExp(FIRST.id))).length).toBeGreaterThan(0)
    // The prototype's technician, work summary and prices were module
    // constants — the same three lines for every job card in the database.
    expect(screen.queryByText('Yousef Al-Otaibi')).toBeNull()
    expect(screen.getByText('No billed work yet')).toBeInTheDocument()
  })

  it('gives every checklist row the board’s bilingual status chip', async () => {
    renderWithProviders(<WorkshopQC />, { route: '/x', role: 'manager' })
    await screen.findByRole('heading', { level: 1, name: /Quality Check/ })
    // Six unanswered rows, each wearing the board’s Pending chip in both
    // languages — the joined form the canvas draws on a dense row. The rows
    // are three-way result controls, disabled here because the fixture card
    // is not at QC; the chip following a row's own answer is pinned in
    // `workshop-qc-recorded.test.tsx`, where the card is.
    expect(screen.getAllByText('Pending · معلّق')).toHaveLength(6)
    expect(screen.queryByText('QC Pass · اجتياز الفحص')).toBeNull()
  })
})
