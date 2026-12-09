import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient } from '@tanstack/react-query'
import { FindingReviewModal } from '@/screens/workshop/FindingReviewModal'
import type { InspectionFindingReviewStatus, InspectionFindingRow } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The advisor-release test needs an open estimate to release onto, and a
 *  release call that succeeds without a server. Everything else in the module
 *  stays real. */
const wire = vi.hoisted(() => ({
  estimateRows: null as null | Record<string, unknown>[],
  releaseFinding: null as null | ((id: string, input: unknown) => Promise<unknown>),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    repository: {
      ...mod.repository,
      estimates: {
        ...mod.repository.estimates,
        list: (query?: unknown) =>
          wire.estimateRows
            ? Promise.resolve({
                rows: wire.estimateRows,
                page: { page: 1, pageSize: 50, total: wire.estimateRows.length, totalPages: 1 },
              })
            : mod.repository.estimates.list(query as never),
      },
    },
  }
})

vi.mock('@/screens/workshop/inspection-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/inspection-api')>()
  return {
    ...actual,
    releaseFinding: (id: string, input: unknown) =>
      wire.releaseFinding ? wire.releaseFinding(id, input) : actual.releaseFinding(id, input as never),
  }
})

afterEach(() => {
  wire.estimateRows = null
  wire.releaseFinding = null
  vi.restoreAllMocks()
})

/** GL-06: the review modal offers only the one action the finding's stage
 *  allows, and only to a role holding that action's grant — so the screen
 *  never shows a button that would skip a gate. The server refuses either way;
 *  this pins that the screen does not invite the refusal. */
function finding(reviewStatus: InspectionFindingReviewStatus): InspectionFindingRow {
  return {
    _id: '01JGL06MODALFINDING000001',
    jobCardId: 'A3F8B2C1',
    category: 'Brakes & Suspension',
    categoryAr: null,
    item: 'Brake Pads',
    itemAr: null,
    severity: 'attention',
    internalNote: null,
    customerNote: null,
    estimateLineId: null,
    recordedBy: null,
    reviewStatus,
    checkRequestedBy: null,
    checkRequestedAt: reviewStatus === 'recorded' ? null : '2026-10-19T08:00:00.000Z',
    checkRequestNote: null,
    supervisorDecidedBy: null,
    supervisorDecidedAt: null,
    supervisorNote: null,
    advisorReleasedBy: null,
    advisorReleasedAt: null,
    customerPriceHalalas: null,
    customerDecidedBy: null,
    customerDecidedAt: null,
    customerDecisionSource: null,
  } as InspectionFindingRow
}

describe('FindingReviewModal', () => {
  it.each([
    { stage: 'recorded', role: 'technician', action: 'Ask supervisor' },
    { stage: 'check_requested', role: 'manager', action: 'Worth telling' },
    { stage: 'supervisor_approved', role: 'advisor', action: 'Release to customer' },
  ] as const)('offers "$action" at $stage to $role', ({ stage, role, action }) => {
    renderWithProviders(<FindingReviewModal finding={finding(stage)} onClose={() => {}} />, { role })
    expect(screen.getByRole('button', { name: action })).toBeInTheDocument()
  })

  it('offers a technician no supervisor decision on a requested check', () => {
    renderWithProviders(<FindingReviewModal finding={finding('check_requested')} onClose={() => {}} />, {
      role: 'technician',
    })
    expect(screen.queryByRole('button', { name: 'Worth telling' })).toBeNull()
    expect(screen.getByText('Nothing for you to do at this stage.')).toBeInTheDocument()
  })

  it('offers nothing once the customer has answered', () => {
    renderWithProviders(<FindingReviewModal finding={finding('customer_declined')} onClose={() => {}} />, {
      role: 'manager',
    })
    expect(screen.getByText('Nothing for you to do at this stage.')).toBeInTheDocument()
  })

  it('invalidates the released estimate’s line cache after a successful release (Codex finding 5)', async () => {
    /* The release appends a line server-side. An estimate screen left open
     * holds its lines under ['estimate-lines', estimate._id] and its editor
     * saves by full replace — so a release that does not invalidate that key
     * leaves an editor that will drop the released line on its next save. */
    const user = userEvent.setup()
    wire.estimateRows = [
      { _id: 'id-EST-8001', id: 'EST-8001', cust: 'Ahmed', veh: 'Camry', amount: '100 SAR', status: 'draft' },
    ]
    wire.releaseFinding = vi.fn(() => Promise.resolve(finding('advisor_released')))
    const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries')

    renderWithProviders(<FindingReviewModal finding={finding('supervisor_approved')} onClose={() => {}} />, {
      role: 'advisor',
    })
    await screen.findByRole('button', { name: 'Release to customer' })
    await user.type(screen.getByLabelText('Customer wording'), 'Front pads are worn to the wear bar.')
    await user.type(screen.getByLabelText('Price (SAR)'), '350.00')
    await user.click(screen.getByRole('button', { name: 'Release to customer' }))

    expect(wire.releaseFinding).toHaveBeenCalledWith(
      '01JGL06MODALFINDING000001',
      expect.objectContaining({ estimateId: 'id-EST-8001' })
    )
    // The exact key the estimate screens read their lines under.
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['estimate-lines', 'id-EST-8001'] })
  })
})
