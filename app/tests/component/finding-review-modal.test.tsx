import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { FindingReviewModal } from '@/screens/workshop/FindingReviewModal'
import type { InspectionFindingReviewStatus, InspectionFindingRow } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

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
})
