import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { WorkshopEstimate } from '@/screens/workshop/WorkshopEstimate'
import { renderWithProviders } from '../helpers/render'

/** Applying a canned job to an estimate (build-order item 5).
 *
 *  `WorkshopEstimate.tsx` gained an "Apply a Canned Job" picker that copies
 *  a package's lines onto the estimate through the same full-replace
 *  `PATCH /estimates/:id` editing an estimate already runs
 *  (`server/tests/canned-jobs.test.ts` covers the write path end to end).
 *  This runs against the fixture repository (`isLive` is false, same as
 *  every other stage screen), where the seeded job carries no linked
 *  estimate — the honest state is that the picker does not appear at all,
 *  never one offered against a record that is not there. */
describe('WorkshopEstimate — applying a canned job (fixture build)', () => {
  it('renders the real seeded job', async () => {
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    expect(await screen.findByRole('heading', { level: 1, name: /Cost Estimate/ })).toBeInTheDocument()
  })

  it('offers no canned-job picker without a linked estimate to apply one to', async () => {
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    await screen.findByRole('heading', { level: 1, name: /Cost Estimate/ })
    expect(screen.queryByText('Apply a Canned Job')).toBeNull()
  })
})

/** The estimate board's summary (D-WorkshopEstimate).
 *
 *  The recorded finding was a 0.00 fallback: with no server-computed total
 *  the board showed a subtotal, a VAT line and a grand total of 0.00 — a
 *  number the browser invented, and one that reads as "this job costs
 *  nothing" rather than "no total has been computed". The browser may not
 *  derive them (§5b), so the board shows the server's figures or no summary
 *  at all. */
describe('WorkshopEstimate — the board\'s money and the stage it does not move', () => {
  /** The board has finished its read: one of the honest empty states is up,
   *  so an assertion about what is absent is about the settled board and not
   *  about a page that has not loaded yet. */
  const settled = async () => {
    await screen.findAllByText(
      /No estimate is linked to this job card yet\.|Line items are read from the workshop's server|This estimate has no line items yet\./,
    )
  }

  it('shows the server\'s labelled figures and no parts or labour subtotal before there are lines', async () => {
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    await settled()

    // A 0.00 beside Parts would mean "no lines loaded", not "no parts". The
    // panel titles read "Parts · القطع", so an exact match reaches only a
    // summary row.
    expect(screen.queryByText('Parts')).not.toBeInTheDocument()
    expect(screen.queryByText('Labor')).not.toBeInTheDocument()
    // The server's own figures are still shown, zeroed and labelled.
    expect(screen.getByText('Subtotal')).toBeInTheDocument()
    expect(screen.getByText('VAT (15%)')).toBeInTheDocument()
    expect(screen.getByText('Grand Total')).toBeInTheDocument()
  })

  it('offers no approval while there is no estimate, and moves no stage of its own', async () => {
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    await settled()

    expect(screen.getByRole('button', { name: /Approve Estimate/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Preview Customer Approval/i })).toBeDisabled()
  })
})
