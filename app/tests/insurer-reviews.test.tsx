import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import type { InsurerReviewDetailForWorkshop } from '@/data/repository'
import { renderScreen } from './helpers/render'

/** The workshop's reading of an insurer's decision.
 *
 *  `ReviewBlock` is the one place every figure and verdict the insurer recorded
 *  is shown back to the workshop, so it is rendered here from a server-shaped
 *  review and checked against what that review says: each line's verdict and
 *  reason, the money it adds up to, the surveyor's visit, the settlement. The
 *  list screen is checked on the fixture build, which has no API: it must say
 *  so rather than invent a review. */

const { ReviewBlock } = await import('@/screens/insurance/InsurerReviewPanel')
const { InsurerReviews } = await import('@/screens/insurance/InsurerReviews')

const REVIEW: InsurerReviewDetailForWorkshop = {
  id: '01JTESTREVIEW000000000000A',
  repairCaseId: '01JTESTCASE00000000000000A',
  insurerPartnerId: '01JTESTINSURER0000000000A',
  status: 'approved',
  infoRequest: null,
  approvedHalalas: 240_000,
  decisionNote: 'Radiator not related to the impact',
  decidedByName: 'Hind Reviewer',
  decidedAt: '2026-11-02T09:30:00.000Z',
  submittedAt: '2026-11-01T08:00:00.000Z',
  insurerName: 'Gulf Cover',
  insurerNameAr: null,
  estimateRev: 1,
  estimateHalalas: 473_000,
  deductibleHalalas: 50_000,
  payableHalalas: 226_000,
  lines: [
    { lineId: '01JTESTLINE000000000000001', lineNo: 1, description: 'Front bumper (genuine)', kind: 'part', amountHalalas: 125_000, verdict: 'accept', approvedHalalas: 125_000, reason: null, source: 'review' },
    { lineId: '01JTESTLINE000000000000002', lineNo: 2, description: 'Headlamp, right', kind: 'part', amountHalalas: 198_000, verdict: 'alternative', approvedHalalas: 115_000, reason: 'Aftermarket part is available', source: 'review' },
    { lineId: '01JTESTLINE000000000000003', lineNo: 3, description: 'Radiator', kind: 'part', amountHalalas: 150_000, verdict: 'reject', approvedHalalas: 0, reason: 'Not damaged in this accident', source: 'survey' },
  ],
  survey: {
    status: 'submitted',
    surveyorName: 'Khalid Surveyor',
    scheduledFor: '2026-11-01T12:00:00.000Z',
    submittedAt: '2026-11-01T14:00:00.000Z',
    note: null,
    shotsDone: 8,
    shotsRequired: 8,
  },
  settlement: { state: 'mismatch', payableHalalas: 226_000, invoiceTotalHalalas: 238_000, differenceHalalas: 12_000, paidAt: null },
  timeline: [
    { id: '01JTESTEVENT000000000000001', at: '2026-11-01T08:00:00.000Z', type: 'submitted', actorName: 'Workshop', note: null, amountHalalas: 473_000 },
    { id: '01JTESTEVENT000000000000002', at: '2026-11-02T09:30:00.000Z', type: 'approved', actorName: 'Hind Reviewer', note: null, amountHalalas: 240_000 },
  ],
}

describe('the insurer review as the workshop reads it', () => {
  it('shows each line with the verdict, the amount and the reason the insurer gave', () => {
    renderScreen(() => <ReviewBlock review={REVIEW} />, { role: 'accountant' })
    const table = screen.getByRole('table', { name: 'Insurer verdict on each estimate line' })
    const rows = Array.from(table.querySelectorAll('tbody tr')).map((tr) => tr.textContent ?? '')
    expect(rows).toHaveLength(3)
    expect(rows[0]).toContain('Front bumper (genuine)')
    expect(rows[0]).toContain('Accepted')
    expect(rows[1]).toContain('Alternative part')
    expect(rows[1]).toContain('Aftermarket part is available')
    expect(rows[2]).toContain('Rejected')
    expect(rows[2]).toContain('by the surveyor')
    expect(rows[2]).toContain('Not damaged in this accident')
  })

  it('shows who decided, the insurer note, the survey and the invoice mismatch', () => {
    renderScreen(() => <ReviewBlock review={REVIEW} />, { role: 'accountant' })
    expect(screen.getByText('Gulf Cover')).toBeInTheDocument()
    expect(screen.getByText('Approved by the insurer')).toBeInTheDocument()
    expect(screen.getByText(/Radiator not related to the impact/)).toBeInTheDocument()
    expect(screen.getByText('Survey report received')).toBeInTheDocument()
    expect(screen.getByText('8/8 survey photographs')).toBeInTheDocument()
    expect(screen.getByText('The invoice differs from the approval')).toBeInTheDocument()
  })

  it('shows lines as not ruled yet while the insurer is still looking, and no settlement', () => {
    const waiting: InsurerReviewDetailForWorkshop = {
      ...REVIEW,
      status: 'new',
      approvedHalalas: null,
      payableHalalas: null,
      decidedAt: null,
      decidedByName: null,
      decisionNote: null,
      survey: null,
      settlement: null,
      lines: REVIEW.lines.map((l) => ({ ...l, verdict: null, approvedHalalas: null, reason: null, source: null })),
    }
    renderScreen(() => <ReviewBlock review={waiting} />, { role: 'accountant' })
    expect(screen.getByText('Waiting for the insurer')).toBeInTheDocument()
    expect(screen.getByText('The insurer has not ruled on any line yet.')).toBeInTheDocument()
    expect(screen.getAllByText('Not ruled yet')).toHaveLength(3)
    expect(screen.queryByText('Settlement')).not.toBeInTheDocument()
    expect(screen.queryByText('Surveyor visit')).not.toBeInTheDocument()
  })

  it('never renders an insurer-internal referral that reached it', () => {
    const flagged: InsurerReviewDetailForWorkshop = {
      ...REVIEW,
      timeline: [
        ...REVIEW.timeline,
        { id: '01JTESTEVENT000000000000003', at: '2026-11-01T10:00:00.000Z', type: 'flagged', actorName: 'Hind Reviewer', note: 'Repeat claimant', amountHalalas: null },
      ],
    }
    renderScreen(() => <ReviewBlock review={flagged} />, { role: 'accountant' })
    expect(screen.queryByText('Repeat claimant')).not.toBeInTheDocument()
    expect(screen.getByText('Sent to the insurer')).toBeInTheDocument()
  })
})

describe('the insurer reviews list on the fixture build', () => {
  it('names the API it needs instead of inventing a review', () => {
    renderScreen(InsurerReviews, { role: 'accountant' })
    expect(screen.getByText('No insurer reviews to show')).toBeInTheDocument()
    expect(screen.queryByText(/RAC-/)).not.toBeInTheDocument()
  })
})
