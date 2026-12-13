import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'

/** A stage action is gated by the move *it* makes, not by the card's next one.
 *
 *  `useJobStage` used to answer one question — may this role make the move the
 *  card's stage makes next — and every action on every stage screen was gated
 *  on that single boolean. The grants differ per target (`jobcards:a` to
 *  approve, `e` to edit the work, `c` to complete the check-in), so an action
 *  whose own target is not the card's next stage was gated on the wrong
 *  permission, in whichever direction the two happened to differ.
 *
 *  These are the two cases where they differ, driven through the real hook
 *  against a real role from the matrix — not a stubbed boolean, because the
 *  defect lives in the composition of the hook with the screen.
 */
const { transitionJob, recordQcResult, fetchQcChecklist } = vi.hoisted(() => ({
  transitionJob: vi.fn(),
  recordQcResult: vi.fn(),
  fetchQcChecklist: vi.fn().mockResolvedValue({ configured: true, items: [{ key: 'cleaned', label: 'Cleaned' }] }),
}))

/** The job card the screens read, at whichever stage a test puts it. */
const job = { id: 'JC-GATE', _id: '01JOB0000000000000000GATE', cust: 'Hind', veh: 'Lexus ES', svc: 'repair', st: 'in_progress', pr: 'medium', stage: 'qc' }

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, history: null }
})
vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useRecord: (key: string) =>
      key === 'jobs'
        ? { data: job, isLoading: false, isError: false, error: null, refetch: () => undefined }
        : { data: undefined, isLoading: false, isError: false, error: null, refetch: () => undefined },
  }
})
vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, transitionJob, recordQcResult, fetchQcChecklist }
})

const { WorkshopQC } = await import('@/screens/workshop/WorkshopQC')
const { WorkshopDelivery } = await import('@/screens/workshop/WorkshopDelivery')

describe('a stage action is gated by its own target', () => {
  it('offers «Return to Repair» to the technician the server accepts for it', async () => {
    /* The technician holds `jobcards: ve`. Returning a card to repair is an
     * edit of the work: `server/src/routes/workshop.ts` requires `e` for every
     * target but `delivery` and `closed`, and `qc-results.ts` takes `e` or `a`
     * for recording the return. The card's *next* stage from `qc` is
     * `delivery`, which needs `a` — a grant the technician does not hold and
     * does not need for this button. */
    job.stage = 'qc'
    renderWithProviders(<WorkshopQC />, { role: 'technician', route: `/workshop-qc?id=${job.id}` })

    const reason = await screen.findByLabelText(/Why does it go back to repair/)
    await userEvent.type(reason, 'Brake noise still present on the road test')
    expect(screen.getByRole('button', { name: /Return to Repair/ })).toBeEnabled()
  })

  it('offers «Return to Repair» to the QC inspector, the role the screen is named for', async () => {
    /* `qc` holds `jobcards: va`. Failing QC is the other outcome of the gate
     * it approves - `JOB_STAGE_TRANSITIONS` gives `qc` exactly two exits,
     * `delivery` and `repair` - so the route takes `a` for the move and
     * `qc-results.ts` already took `a` for the record. Before that route fix
     * the inspector could pass a car and not fail one: the record was written
     * and the move came back 403, leaving the card at `qc`. */
    job.stage = 'qc'
    renderWithProviders(<WorkshopQC />, { role: 'qc', route: `/workshop-qc?id=${job.id}` })

    const reason = await screen.findByLabelText(/Why does it go back to repair/)
    await userEvent.type(reason, 'Wheel nuts not torqued to spec')
    expect(screen.getByRole('button', { name: /Return to Repair/ })).toBeEnabled()
  })

  it('still withholds the QC approval from the technician, who holds no `a`', async () => {
    /* The other direction of the same rule: the approval out of QC really is
     * `jobcards:a` (`workshop.ts`, `qc → delivery`), so per-target gating must
     * not hand it to a role without it. */
    job.stage = 'qc'
    renderWithProviders(<WorkshopQC />, { role: 'technician', route: `/workshop-qc?id=${job.id}` })

    await screen.findByLabelText(/Why does it go back to repair/)
    expect(screen.getByRole('button', { name: /Approve QC/ })).toBeDisabled()
  })

  it('still lets the advisor complete a delivery on a card sitting at delivery', async () => {
    job.stage = 'delivery'
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor', route: `/workshop-delivery?id=${job.id}` })

    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    expect(screen.getByRole('button', { name: /Complete Delivery/ })).toBeEnabled()
  })

  it('still offers «Complete Delivery» once payment and the sign-off have closed the card', async () => {
    /* D-218: payment plus the customer's signature close the card by
     * themselves, and `completeDelivery` is written for it — past `delivery`
     * it saves the checklist and the outgoing odometer and asks for no move at
     * all. There is no next stage after `closed`, so the single next-stage
     * gate disabled the button and the last record of the hand-back could not
     * be saved. */
    job.stage = 'closed'
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor', route: `/workshop-delivery?id=${job.id}` })

    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    expect(screen.getByRole('button', { name: /Complete Delivery/ })).toBeEnabled()
  })
})
