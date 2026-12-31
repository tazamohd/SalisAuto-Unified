import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ClaimDetail } from '@/screens/insurance/ClaimDetail'

/** `ClaimDetail` (insurance/ClaimDetail.tsx), the claim's own page at
 *  `/claims/detail?id=` — the lifecycle that used to live in the drawer of
 *  `Insurance-Claims`, moved here with its tests.
 *
 *  The accessors are mocked to return data and to observe the lifecycle calls,
 *  so the decision, the NS7 case answers and actions, and the refusal mapping
 *  are all proven without a server. The record is read by id (`useEntity`),
 *  mocked to answer from the same rows. */

const claimsApi = vi.hoisted(() => ({
  submit: vi.fn(),
  approve: vi.fn(),
  reject: vi.fn(),
  pay: vi.fn(),
  caseSummary: vi.fn(),
  authorize: vi.fn(),
  requestSupplement: vi.fn(),
  respondToSupplement: vi.fn(),
}))

const createIncident = vi.hoisted(() => vi.fn())

const rows = vi.hoisted(
  () =>
    ({
      insuranceClaims: [] as Record<string, unknown>[],
      insurancePolicies: [] as Record<string, unknown>[],
      insuranceIncidents: [] as Record<string, unknown>[],
      insuranceProviders: [] as Record<string, unknown>[],
      loanContracts: [] as Record<string, unknown>[],
      loanRepayments: [] as Record<string, unknown>[],
    }) as Record<string, Record<string, unknown>[]>,
)

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, insuranceClaimsApi: claimsApi, productReports: null }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: rows[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useEntity: (key: string, id: string | undefined) => {
      const row = id ? (rows[key] ?? []).find((r) => r._id === id || r.claimNumber === id) : undefined
      return {
        data: row,
        isLoading: false,
        isError: Boolean(id) && !row,
        error: id && !row ? notFound : null,
        refetch: () => undefined,
      }
    },
    useCreate: () => ({
      mutateAsync: createIncident,
      isPending: false,
    }),
  }
})

const { RepositoryError } = await import('@/data/repository')
const { ClaimDetail } = await import('@/screens/insurance/ClaimDetail')
const notFound = new RepositoryError('not_found', 'Not found')

function submittedClaim(over: Record<string, unknown> = {}) {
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
    amountApproved: null,
    amountApprovedHalalas: null,
    status: 'submitted',
    incidentDate: '2026-08-01',
    description: 'Rear bumper collision in a car park.',
    submittedBy: 'Layla Front-Desk',
    approvedBy: null,
    ...over,
  }
}

beforeEach(() => {
  rows.insuranceClaims = [submittedClaim()]
  rows.insurancePolicies = [
    {
      _id: '01POLICY',
      policyNumber: 'POL-2026-0003',
      insurer: 'Tawuniya',
      type: 'comprehensive',
      holder: 'Ahmed Al-Rashid',
      customerId: '01CUST',
      vehicleId: '01VEH',
      vehicleLabel: 'Toyota Camry 2022 · RUH 4821',
      premium: '3,200.00 SAR',
      premiumHalalas: 320_000,
      coverage: '90,000.00 SAR',
      coverageHalalas: 9_000_000,
      start: '2026-03-14',
      end: '2027-03-14',
      status: 'active',
    },
  ]
  createIncident.mockReset()
  createIncident.mockResolvedValue({
    _id: '01INC2',
    incidentNumber: 'INS-INC-0002',
  })
  claimsApi.submit.mockResolvedValue(submittedClaim())
  claimsApi.approve.mockResolvedValue(submittedClaim({ status: 'approved' }))
  claimsApi.reject.mockResolvedValue(submittedClaim({ status: 'rejected' }))
  claimsApi.pay.mockResolvedValue(submittedClaim({ status: 'paid' }))
  claimsApi.authorize.mockResolvedValue({
    _id: '01AUTH1',
    authorizationNumber: 'INS-RAA-0001',
    status: 'authorized',
  })
  claimsApi.requestSupplement.mockResolvedValue({
    _id: '01SUPP1',
    supplementNumber: 'INS-SUP-0001',
    status: 'submitted',
  })
  claimsApi.respondToSupplement.mockResolvedValue({
    _id: '01SUPP1',
    supplementNumber: 'INS-SUP-0001',
    status: 'approved',
  })
  claimsApi.caseSummary.mockResolvedValue({
    _id: '01CLAIM0001',
    whatHappened: 'Rear bumper collision in a car park. (collision, shared fault).',
    coverageSummary: 'Claim status: submitted. Coverage: pending. Liability: confirmed.',
    whoActsNext: 'Insurer — coverage and liability review.',
    missingItems: ['Coverage decision on the claim.'],
    nextUpdateDue: null,
    verifiedContributionHalalas: 0,
    closureRequirements: [
      'Insurer coverage decision.',
      'Repair authorization and workshop completion.',
      'Settlement applied to the customer invoice.',
    ],
    incidentType: 'collision',
    liabilityStatus: 'confirmed',
    coverageStatus: 'pending',
    incident: null,
    parties: [],
    repairAuthorizations: [],
    supplements: [],
    timeline: [
      {
        _id: '01EVENT1',
        eventType: 'claim_submitted',
        summary: 'Claim CLM-2026-0007 submitted.',
      },
    ],
  })
})

afterEach(() => {
  vi.clearAllMocks()
  setViewportWidth(1280)
})

function renderDetail(id = '01CLAIM0001') {
  return renderScreen(ClaimDetail, { role: 'accountant', route: `/claims/detail?id=${encodeURIComponent(id)}` })
}

describe('the claim page', () => {
  it('heads the page with the claim number, the holder and the insurer from its policy', () => {
    renderDetail()
    expect(screen.getByRole('heading', { level: 1, name: 'CLM-2026-0007' })).toBeInTheDocument()
    expect(screen.getByText(/Ahmed Al-Rashid/)).toBeInTheDocument()
    expect(screen.getByText(/Tawuniya/)).toBeInTheDocument()
  })

  it('opens by claim number as well as by id', () => {
    renderDetail('CLM-2026-0007')
    expect(screen.getByRole('heading', { level: 1, name: 'CLM-2026-0007' })).toBeInTheDocument()
  })

  it('says the claim was not found rather than showing another one', () => {
    renderDetail('01NOSUCHCLAIM')
    expect(screen.getByText('Claim not found')).toBeInTheDocument()
    expect(screen.queryByText('CLM-2026-0007')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All claims' })).toHaveAttribute('href', '/insurance-claims')
  })

  it('treats a missing id as not found, never as the first claim', () => {
    renderScreen(ClaimDetail, { role: 'accountant', route: '/claims/detail' })
    expect(screen.getByText('Claim not found')).toBeInTheDocument()
    expect(screen.queryByText('CLM-2026-0007')).not.toBeInTheDocument()
  })

  it('shows the stored customer contribution, and derives no VAT split', () => {
    rows.insuranceClaims = [submittedClaim({ customerContributionHalalas: 50_000 })]
    renderDetail()
    expect(screen.getByText('Customer contribution')).toBeInTheDocument()
    expect(screen.getByText('500.00 SAR')).toBeInTheDocument()
    expect(screen.queryByText(/VAT/)).not.toBeInTheDocument()
  })
})

describe('the claim lifecycle', () => {
  it('shows the server’s case answers when the detail opens', async () => {
    renderDetail()

    expect(await screen.findByText('Case')).toBeInTheDocument()
    expect(
      screen.getByText('Rear bumper collision in a car park. (collision, shared fault).'),
    ).toBeInTheDocument()
    expect(screen.getByText('Who acts next:')).toBeInTheDocument()
    expect(screen.getByText('Insurer — coverage and liability review.')).toBeInTheDocument()
    expect(screen.getByText('Coverage decision on the claim.')).toBeInTheDocument()
    expect(screen.getByText('claim submitted')).toBeInTheDocument()
    await waitFor(() =>
      expect(claimsApi.caseSummary).toHaveBeenCalledWith('01CLAIM0001'),
    )
  })

  it('approves a claim for an amount not exceeding the claimed figure', async () => {
    renderDetail()

    const amount = screen.getByLabelText('Approved amount (SAR)') as HTMLInputElement
    expect(amount.value).toBe('15,000.00')
    fireEvent.change(amount, { target: { value: '12,000.00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))

    // The wrapper posts the approved figure as the action body; the underlying
    // accessor (this mock) receives it wrapped.
    await waitFor(() =>
      expect(claimsApi.approve).toHaveBeenCalledWith('01CLAIM0001', {
        approvedAmountHalalas: 1_200_000,
      }),
    )
  })

  it.each(['abc', '12abc', '1234,50'])('refuses the approved amount "%s"', (typed) => {
    renderDetail()
    fireEvent.change(screen.getByLabelText('Approved amount (SAR)'), { target: { value: typed } })
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
    expect(screen.getByText('Enter an amount between 0 and the claimed figure.')).toBeInTheDocument()
  })

  it('refuses an approved amount above the claim without calling the server', () => {
    renderDetail()
    fireEvent.change(screen.getByLabelText('Approved amount (SAR)'), {
      target: { value: '20,000.00' },
    })
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
    expect(screen.getByText('Enter an amount between 0 and the claimed figure.')).toBeInTheDocument()
    expect(claimsApi.approve).not.toHaveBeenCalled()
  })

  it('requires a reason to reject, then posts it', async () => {
    renderDetail()

    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Rejection reason'), {
      target: { value: 'Damage predates the policy.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))

    await waitFor(() =>
      expect(claimsApi.reject).toHaveBeenCalledWith('01CLAIM0001', 'Damage predates the policy.'),
    )
  })

  it('pays an approved claim', async () => {
    rows.insuranceClaims = [
      submittedClaim({ status: 'approved', amountApprovedHalalas: 1_400_000, approvedBy: 'Omar Manager' }),
    ]
    renderDetail()
    fireEvent.click(screen.getByRole('button', { name: 'Pay claim' }))
    await waitFor(() => expect(claimsApi.pay).toHaveBeenCalledWith('01CLAIM0001'))
  })

  it('maps a segregation-of-duties refusal to the server’s own words', async () => {
    claimsApi.approve.mockRejectedValue(
      new RepositoryError(
        'rule_violated',
        'A claim you submitted must be approved by a different approver.',
      ),
    )
    renderDetail()
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))

    expect(
      await screen.findByText('A claim you submitted must be approved by a different approver.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Segregation of duties')).toBeInTheDocument()
  })
})

describe('NS7 case-layer actions', () => {
  it('authorizes a repair on an approved claim with the ceiling in halalas', async () => {
    rows.insuranceClaims = [
      submittedClaim({ status: 'approved', amountApprovedHalalas: 1_400_000 }),
    ]
    claimsApi.caseSummary.mockResolvedValue({
      _id: '01CLAIM0001',
      whatHappened: 'Rear bumper collision.',
      coverageSummary: 'Claim status: approved. Coverage: covered.',
      whoActsNext: 'Workshop — proceed under the repair authorization.',
      missingItems: [],
      nextUpdateDue: null,
      verifiedContributionHalalas: 0,
      closureRequirements: ['Repair authorization and workshop completion.'],
      incidentType: 'collision',
      liabilityStatus: 'confirmed',
      coverageStatus: 'covered',
      incident: null,
      parties: [],
      repairAuthorizations: [],
      supplements: [],
      timeline: [],
    })
    renderDetail()

    expect(await screen.findByLabelText('Authorized amount (SAR)')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Authorized amount (SAR)'), {
      target: { value: '9,000.00' },
    })
    fireEvent.change(screen.getByLabelText('Scope'), {
      target: { value: 'Rear bumper replacement' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Authorize repair' }))

    await waitFor(() =>
      expect(claimsApi.authorize).toHaveBeenCalledWith('01CLAIM0001', {
        claimId: '01CLAIM0001',
        authorizedHalalas: 900_000,
        scopeSummary: 'Rear bumper replacement',
        authorizedRepairer: undefined,
        notes: undefined,
      }),
    )
  })

  it('does not show the authorize form on a submitted claim', () => {
    renderDetail()
    expect(screen.queryByLabelText('Authorized amount (SAR)')).not.toBeInTheDocument()
  })

  it('requests a supplement on an open claim with the amount in halalas', async () => {
    renderDetail()

    expect(await screen.findByLabelText('Supplement amount (SAR)')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Supplement amount (SAR)'), {
      target: { value: '1,500.00' },
    })
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Additional parts for the bumper' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Request supplement' }))

    await waitFor(() =>
      expect(claimsApi.requestSupplement).toHaveBeenCalledWith('01CLAIM0001', {
        claimId: '01CLAIM0001',
        description: 'Additional parts for the bumper',
        amountHalalas: 150_000,
        authorizationId: undefined,
      }),
    )
  })

  it('responds to a pending supplement as the insurer', async () => {
    claimsApi.caseSummary.mockResolvedValue({
      _id: '01CLAIM0001',
      whatHappened: 'Rear bumper collision.',
      coverageSummary: 'Claim status: approved. Coverage: covered.',
      whoActsNext: 'Insurer — respond to the pending supplement(s).',
      missingItems: [],
      nextUpdateDue: null,
      verifiedContributionHalalas: 0,
      closureRequirements: [],
      incidentType: 'collision',
      liabilityStatus: 'confirmed',
      coverageStatus: 'covered',
      incident: null,
      parties: [],
      repairAuthorizations: [],
      supplements: [
        {
          _id: '01SUPP1',
          supplementNumber: 'INS-SUP-0001',
          description: 'Additional parts',
          amountHalalas: 150_000,
          status: 'submitted',
          insurerResponse: null,
        },
      ],
      timeline: [],
    })
    renderDetail()

    expect(await screen.findByText('INS-SUP-0001')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Respond' }))

    await waitFor(() =>
      expect(claimsApi.respondToSupplement).toHaveBeenCalledWith('01SUPP1', {
        insurerResponse: 'approved',
        responseNotes: undefined,
        approvedAmountHalalas: undefined,
      }),
    )
  })
})

