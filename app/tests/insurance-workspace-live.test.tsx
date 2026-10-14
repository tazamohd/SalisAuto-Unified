import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'

/** The insurance workspace on a live build.
 *
 *  The accessors are mocked to return data and to observe the lifecycle calls,
 *  so the list, the claim lifecycle and its refusal mapping are all proven
 *  without a server. The fixture path — accessors null, an honest "connect the
 *  API" state and no reachable action — is its sibling file.
 */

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
    useCreate: () => ({
      mutateAsync: createIncident,
      isPending: false,
    }),
  }
})

const { RepositoryError } = await import('@/data/repository')
const { InsuranceClaims } = await import('@/screens/insurance/InsuranceClaims')

function submittedClaim(over: Record<string, unknown> = {}) {
  return {
    _id: '01CLAIM0001',
    claimNumber: 'CLM-2026-0007',
    policyId: '01POLICY',
    policyNumber: 'POL-2026-0003',
    vehicleId: '01VEH',
    vehicleLabel: 'Toyota Camry 2022 · RUH 4821',
    jobCardId: null,
    amountClaimed: 'SAR 15,000.00',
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
      premium: 'SAR 3,200.00',
      premiumHalalas: 320_000,
      coverage: 'SAR 90,000.00',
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

describe('the claims list', () => {
  it('lists the claim with its number, policy, vehicle and claimed amount', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    expect(screen.getByText('CLM-2026-0007')).toBeInTheDocument()
    expect(screen.getByText('POL-2026-0003')).toBeInTheDocument()
    expect(screen.getByText('Toyota Camry 2022 · RUH 4821')).toBeInTheDocument()
    expect(screen.getByText('SAR 15,000.00')).toBeInTheDocument()
  })

  it('filters the list by status', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('radio', { name: 'paid' }))
    expect(screen.queryByText('CLM-2026-0007')).not.toBeInTheDocument()
    expect(screen.getByText('No claims match this status.')).toBeInTheDocument()
  })
})

describe('the claim lifecycle', () => {
  it('shows the server’s case answers when the detail opens', async () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))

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
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))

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

  it('refuses an approved amount above the claim without calling the server', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.change(screen.getByLabelText('Approved amount (SAR)'), {
      target: { value: '20,000.00' },
    })
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
    expect(screen.getByText('Enter an amount between 0 and the claimed figure.')).toBeInTheDocument()
    expect(claimsApi.approve).not.toHaveBeenCalled()
  })

  it('requires a reason to reject, then posts it', async () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))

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
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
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
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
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
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))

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
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.queryByLabelText('Authorized amount (SAR)')).not.toBeInTheDocument()
  })

  it('requests a supplement on an open claim with the amount in halalas', async () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))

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
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))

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

describe('filing a claim', () => {
  it('submits against a chosen policy with the claimed amount in halalas', async () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'New claim' }))

    fireEvent.change(screen.getByLabelText('Policy'), { target: { value: '01POLICY' } })
    fireEvent.change(screen.getByLabelText('Amount claimed (SAR)'), { target: { value: '8,500' } })
    fireEvent.change(screen.getByLabelText('Incident date'), { target: { value: '2026-08-10' } })
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Windscreen crack' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'File claim' }))

    await waitFor(() =>
      expect(claimsApi.submit).toHaveBeenCalledWith(
        expect.objectContaining({
          policyId: '01POLICY',
          amountClaimedHalalas: 850_000,
          incidentDate: '2026-08-10',
          description: 'Windscreen crack',
        }),
        undefined,
      ),
    )
  })

  it('links a recorded incident and carries its NS7 case fields into the submit', async () => {
    rows.insuranceIncidents = [
      {
        _id: '01INC1',
        incidentNumber: 'INS-INC-0001',
        occurredAt: '2026-08-01T10:00:00.000Z',
        location: 'Car park B',
        city: 'Riyadh',
        description: 'Rear bumper collision.',
        incidentType: 'collision',
        faultStatus: 'shared',
        reportSource: 'manual',
        reportReference: 'NJM-99',
        reportDate: '2026-08-01',
        customerId: null,
      },
    ]
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: 'New claim' }))

    fireEvent.change(screen.getByLabelText('Policy'), { target: { value: '01POLICY' } })
    fireEvent.change(screen.getByLabelText('Incident (optional)'), { target: { value: '01INC1' } })

    // Choosing the incident fills the date and description from the record.
    expect((screen.getByLabelText('Incident date') as HTMLInputElement).value).toBe('2026-08-01')
    expect((screen.getByLabelText('Description') as HTMLTextAreaElement).value).toBe(
      'Rear bumper collision.',
    )
    // The select option and the "Filing against" note both name the incident.
    expect(screen.getAllByText(/INS-INC-0001/).length).toBeGreaterThan(0)

    fireEvent.change(screen.getByLabelText('Amount claimed (SAR)'), { target: { value: '15,000' } })
    fireEvent.click(screen.getByRole('button', { name: 'File claim' }))

    await waitFor(() =>
      expect(claimsApi.submit).toHaveBeenCalledWith(
        expect.objectContaining({
          policyId: '01POLICY',
          amountClaimedHalalas: 1_500_000,
          incidentDate: '2026-08-01',
          description: 'Rear bumper collision.',
          incidentId: '01INC1',
          incidentType: 'collision',
          faultStatus: 'shared',
          reportSource: 'manual',
          reportReference: 'NJM-99',
        }),
        undefined,
      ),
    )
  })
})

describe('the role gate is UX, honestly surfaced', () => {
  it('disables filing for a role without the accounting create grant', () => {
    // `advisor` holds no accounting grant, so the create button is off and says why.
    renderScreen(InsuranceClaims, { role: 'advisor' })
    const fileButton = screen.getByRole('button', { name: 'New claim' })
    expect(fileButton).toBeDisabled()
    expect(fileButton).toHaveAttribute('title', 'Your role cannot file claims')
  })

  it('shows policies as read-only context in the Policies tab', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('radio', { name: 'Policies' }))
    const table = screen.getByRole('table')
    expect(within(table).getByText('POL-2026-0003')).toBeInTheDocument()
    expect(within(table).getByText('Comprehensive')).toBeInTheDocument()
  })
})

describe('NS7 incident and provider browse tabs', () => {
  beforeEach(() => {
    rows.insuranceIncidents = [
      {
        _id: '01INC1',
        incidentNumber: 'INS-INC-0001',
        occurredAt: '2026-08-01T10:00:00.000Z',
        location: 'Car park B',
        city: 'Riyadh',
        description: 'Rear bumper collision.',
        incidentType: 'collision',
        faultStatus: 'shared',
        reportSource: 'manual',
        reportReference: null,
        reportDate: null,
        customerId: null,
      },
    ]
    rows.insuranceProviders = [
      {
        _id: '01PRV1',
        code: 'TAWUNIYA',
        name: 'Tawuniya',
        category: 'insurer',
        deliveryMode: 'MANUAL',
        readiness: 'UNVERIFIED',
        capabilities: [],
        officialUrl: null,
        evidenceDate: null,
        activationBlocker: 'No contract on file.',
      },
      {
        _id: '01PRV2',
        code: 'NAJM',
        name: 'Najm',
        category: 'najm',
        deliveryMode: 'HANDOFF',
        readiness: 'SANDBOX',
        capabilities: [],
        officialUrl: 'https://example.invalid',
        evidenceDate: null,
        activationBlocker: null,
      },
    ]
  })

  it('lists incidents with their number, type and fault on the Incidents tab', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('radio', { name: 'Incidents' }))
    const table = screen.getByRole('table')
    expect(within(table).getByText('INS-INC-0001')).toBeInTheDocument()
    expect(within(table).getByText('collision')).toBeInTheDocument()
    expect(within(table).getByText('shared')).toBeInTheDocument()
    expect(within(table).getByText('Riyadh · Car park B')).toBeInTheDocument()
  })

  it('records an incident through the collection seam with the typed fields', async () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('radio', { name: 'Incidents' }))
    fireEvent.click(screen.getByRole('button', { name: 'Record incident' }))

    fireEvent.change(screen.getByLabelText('Occurred at'), {
      target: { value: '2026-09-01T09:30' },
    })
    fireEvent.change(screen.getByLabelText('Incident type'), { target: { value: 'theft' } })
    fireEvent.change(screen.getByLabelText('Fault'), { target: { value: 'own_fault' } })
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Jeddah' } })
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Mirror stolen overnight.' },
    })

    // After the form opens the toggle becomes "Close"; the remaining
    // "Record incident" button is the submit control.
    fireEvent.click(screen.getByRole('button', { name: 'Record incident' }))

    await waitFor(() =>
      expect(createIncident).toHaveBeenCalledWith({
        input: expect.objectContaining({
          incidentType: 'theft',
          faultStatus: 'own_fault',
          city: 'Jeddah',
          description: 'Mirror stolen overnight.',
          reportSource: 'manual',
        }),
      }),
    )
  })

  it('lists providers with delivery mode separate from readiness', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('radio', { name: 'Providers' }))
    const table = screen.getByRole('table')
    expect(within(table).getByText('TAWUNIYA')).toBeInTheDocument()
    expect(within(table).getByText('Najm')).toBeInTheDocument()
    expect(within(table).getAllByText('MANUAL').length).toBeGreaterThan(0)
    expect(within(table).getAllByText('UNVERIFIED').length).toBeGreaterThan(0)
    expect(within(table).getAllByText('SANDBOX').length).toBeGreaterThan(0)
    expect(within(table).getByText('No contract on file.')).toBeInTheDocument()
    expect(within(table).getAllByText('HANDOFF').length).toBeGreaterThan(0)
  })
})
