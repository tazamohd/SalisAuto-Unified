import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ClaimSettlement } from '@/screens/insurance/ClaimSettlement'

/** `ClaimSettlement` (insurance/ClaimSettlement.tsx).
 *
 *  Live build, with the accessors mocked: the four tiles are the server's own
 *  summary, the table lists approved and paid claims, and "Record settlement"
 *  is the one orange action — enabled only once an approved claim is chosen,
 *  and only after a confirmation names the claim. A second payment is the
 *  server's 409, which the screen shows in the server's words. */

const claimsApi = vi.hoisted(() => ({ pay: vi.fn() }))
const summary = vi.hoisted(() => vi.fn())
const rows = vi.hoisted(() => ({ insuranceClaims: [] as Record<string, unknown>[] }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    insuranceClaimsApi: claimsApi,
    productReports: { insuranceClaimsSummary: summary, loansSummary: vi.fn() },
  }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: key === 'insuranceClaims' ? rows.insuranceClaims : [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

const { RepositoryError } = await import('@/data/repository')
const { ClaimSettlement } = await import('@/screens/insurance/ClaimSettlement')

function claim(over: Record<string, unknown> = {}) {
  return {
    _id: '01CLAIM0001',
    claimNumber: 'CLM-2026-0007',
    policyId: '01POLICY',
    policyNumber: 'POL-2026-0003',
    vehicleId: '01VEH',
    vehicleLabel: 'Toyota Camry 2022 · RUH 4821',
    jobCardId: null,
    amountClaimed: '15,000.00 SAR',
    amountClaimedHalalas: 1_500_000,
    amountApproved: '14,000.00 SAR',
    amountApprovedHalalas: 1_400_000,
    status: 'approved',
    incidentDate: '2026-08-01',
    description: 'Rear bumper collision.',
    submittedBy: 'Layla Front-Desk',
    approvedBy: 'Omar Manager',
    ...over,
  }
}

beforeEach(() => {
  rows.insuranceClaims = [
    claim(),
    claim({ _id: '01CLAIM0002', claimNumber: 'CLM-2026-0004', status: 'paid', amountApprovedHalalas: 600_000 }),
    claim({ _id: '01CLAIM0003', claimNumber: 'CLM-2026-0009', status: 'submitted', amountApprovedHalalas: null }),
  ]
  summary.mockResolvedValue({
    count: 3,
    claimedHalalas: 4_500_000,
    approvedHalalas: 2_000_000,
    paidHalalas: 600_000,
    byStatus: [],
  })
  claimsApi.pay.mockResolvedValue(claim({ status: 'paid' }))
})

afterEach(() => {
  vi.clearAllMocks()
  setViewportWidth(1280)
})

describe('ClaimSettlement', () => {
  it('shows the server totals: approved, claimed, paid and what still waits', async () => {
    renderScreen(ClaimSettlement, { role: 'accountant' })

    const approved = await screen.findByRole('group', { name: 'Approved' })
    await waitFor(() => expect(within(approved).getByText('20,000.00 SAR')).toBeInTheDocument())
    expect(within(screen.getByRole('group', { name: 'Claimed' })).getByText('45,000.00 SAR')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Paid' })).getByText('6,000.00 SAR')).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'Awaiting settlement' })).getByText('14,000.00 SAR'),
    ).toBeInTheDocument()
  })

  it('lists only the approved claim by default and the paid one under Paid', async () => {
    renderScreen(ClaimSettlement, { role: 'accountant' })

    expect(await screen.findByText('CLM-2026-0007')).toBeInTheDocument()
    expect(screen.queryByText('CLM-2026-0004')).toBeNull()
    expect(screen.queryByText('CLM-2026-0009')).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: 'Paid' }))
    expect(screen.getByText('CLM-2026-0004')).toBeInTheDocument()
    expect(screen.queryByText('CLM-2026-0007')).toBeNull()
  })

  it('keeps the single orange action off until an approved claim is chosen, and says why', async () => {
    renderScreen(ClaimSettlement, { role: 'accountant' })

    const record = await screen.findByRole('button', { name: /Record settlement/ })
    expect(record).toBeDisabled()
    expect(screen.getByText('Choose an approved claim first')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Choose CLM-2026-0007' }))
    expect(record).toBeEnabled()
  })

  it('pays only after the confirmation, and posts the chosen claim', async () => {
    renderScreen(ClaimSettlement, { role: 'accountant' })

    fireEvent.click(await screen.findByRole('radio', { name: 'Choose CLM-2026-0007' }))
    fireEvent.click(screen.getByRole('button', { name: /Record settlement/ }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/14,000\.00 SAR/)).toBeInTheDocument()
    expect(claimsApi.pay).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Record settlement' }))
    await waitFor(() => expect(claimsApi.pay).toHaveBeenCalledWith('01CLAIM0001'))
    expect(await screen.findByText('Settlement recorded')).toBeInTheDocument()
  })

  it('does not pay when the confirmation is cancelled', async () => {
    renderScreen(ClaimSettlement, { role: 'accountant' })

    fireEvent.click(await screen.findByRole('radio', { name: 'Choose CLM-2026-0007' }))
    fireEvent.click(screen.getByRole('button', { name: /Record settlement/ }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(claimsApi.pay).not.toHaveBeenCalled()
  })

  it('shows the server’s 409 when the claim was already paid', async () => {
    claimsApi.pay.mockRejectedValue(new RepositoryError('conflict', 'This claim has already been paid.'))
    renderScreen(ClaimSettlement, { role: 'accountant' })

    fireEvent.click(await screen.findByRole('radio', { name: 'Choose CLM-2026-0007' }))
    fireEvent.click(screen.getByRole('button', { name: /Record settlement/ }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record settlement' }))

    expect(await screen.findByText('This claim has already been paid.')).toBeInTheDocument()
    expect(screen.getByText('Settlement failed')).toBeInTheDocument()
  })

  it('refuses a role without insurance edit, naming the reason', async () => {
    renderScreen(ClaimSettlement, { role: 'technician' })

    const record = await screen.findByRole('button', { name: /Record settlement/ })
    expect(record).toBeDisabled()
    expect(screen.getByText('Your role cannot record settlements')).toBeInTheDocument()
  })
})
