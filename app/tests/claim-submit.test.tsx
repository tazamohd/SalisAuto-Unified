import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ClaimSubmit } from '@/screens/insurance/ClaimSubmit'

/** `ClaimSubmit` (insurance/ClaimSubmit.tsx), the new-claim page at
 *  `/claims/new` — the «File a claim» modal of `Insurance-Claims`, moved here
 *  with its tests.
 *
 *  The accessors are mocked to observe the submit. Beyond the moved tests this
 *  proves the two boundaries the board crosses: the Najm number is typed and
 *  only its shape is checked (G-09, nothing calls Najm), and the success panel
 *  never says the insurer received the claim — no insurer integration exists. */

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
const { ClaimSubmit } = await import('@/screens/insurance/ClaimSubmit')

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

describe('filing a claim', () => {
  it('shows an empty state, not a form, when no policy is on record', async () => {
    rows.insurancePolicies = []
    renderScreen(ClaimSubmit, { role: 'accountant', route: '/claims/new' })

    expect(await screen.findByText('No insurance policies yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to insurance claims' })).toHaveAttribute('href', '/insurance-claims')
    expect(screen.queryByLabelText('Policy')).toBeNull()
    expect(screen.queryByRole('button', { name: 'File claim' })).toBeNull()
  })

  it('submits against a chosen policy with the claimed amount in halalas', async () => {
    renderScreen(ClaimSubmit, { role: 'accountant', route: '/claims/new' })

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

  it.each(['abc', '12abc', '1234,50'])('refuses the amount "%s" and says why', (typed) => {
    renderScreen(ClaimSubmit, { role: 'accountant', route: '/claims/new' })
    fireEvent.change(screen.getByLabelText('Policy'), { target: { value: '01POLICY' } })
    fireEvent.change(screen.getByLabelText('Amount claimed (SAR)'), { target: { value: typed } })
    fireEvent.change(screen.getByLabelText('Incident date'), { target: { value: '2026-08-10' } })
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Windscreen crack' } })
    expect(screen.getByRole('button', { name: 'File claim' })).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an amount such as 6500.00.')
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
    renderScreen(ClaimSubmit, { role: 'accountant', route: '/claims/new' })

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

describe('the Najm report number (G-09)', () => {
  function fillValid() {
    fireEvent.change(screen.getByLabelText('Policy'), { target: { value: '01POLICY' } })
    fireEvent.change(screen.getByLabelText('Amount claimed (SAR)'), { target: { value: '8,500' } })
    fireEvent.change(screen.getByLabelText('Incident date'), { target: { value: '2026-08-10' } })
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Front collision' } })
  }

  it('refuses a number that is not two letters and eight digits, and says why', () => {
    renderScreen(ClaimSubmit, { role: 'accountant', route: '/claims/new' })
    fillValid()
    fireEvent.change(screen.getByLabelText('Najm report no.'), { target: { value: 'RD1234' } })
    expect(screen.getByRole('button', { name: 'File claim' })).toBeDisabled()
    expect(screen.getByText('The accident report number is two letters and eight digits')).toBeInTheDocument()
    expect(claimsApi.submit).not.toHaveBeenCalled()
  })

  it('sends a typed number as a Najm report reference, upper-cased, and calls nothing else', async () => {
    renderScreen(ClaimSubmit, { role: 'accountant', route: '/claims/new' })
    fillValid()
    fireEvent.change(screen.getByLabelText('Najm report no.'), { target: { value: 'rd 24518873' } })
    expect(screen.getByText('Valid format. Typed from the printed report; not checked with Najm.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'File claim' }))
    await waitFor(() =>
      expect(claimsApi.submit).toHaveBeenCalledWith(
        expect.objectContaining({ reportSource: 'najm', reportReference: 'RD24518873' }),
        undefined,
      ),
    )
  })
})

describe('the insurer boundary', () => {
  it('records the claim and says plainly that nothing was sent to the insurer', async () => {
    renderScreen(ClaimSubmit, { role: 'accountant', route: '/claims/new' })
    fireEvent.change(screen.getByLabelText('Policy'), { target: { value: '01POLICY' } })
    fireEvent.change(screen.getByLabelText('Amount claimed (SAR)'), { target: { value: '8,500' } })
    fireEvent.change(screen.getByLabelText('Incident date'), { target: { value: '2026-08-10' } })
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Front collision' } })
    fireEvent.click(screen.getByRole('button', { name: 'File claim' }))

    const status = await screen.findByRole('status')
    expect(within(status).getByText('Claim recorded')).toBeInTheDocument()
    expect(within(status).getByText('CLM-2026-0007')).toBeInTheDocument()
    expect(within(status).getByText(/Electronic submission to the insurer is not connected/)).toBeInTheDocument()
    expect(within(status).queryByText(/sent to the insurer/i)).not.toBeInTheDocument()
    expect(within(status).getByRole('link', { name: 'Open claim' })).toHaveAttribute(
      'href',
      '/claims/detail?id=01CLAIM0001',
    )
  })

  it('keeps the primary off until the form is complete, and names what is missing', () => {
    renderScreen(ClaimSubmit, { role: 'accountant', route: '/claims/new' })
    expect(screen.getByRole('button', { name: 'File claim' })).toBeDisabled()
    expect(screen.getByText('Choose the policy the claim is against')).toBeInTheDocument()
  })

  it('refuses a role without the insurance create grant, naming the reason', () => {
    renderScreen(ClaimSubmit, { role: 'advisor', route: '/claims/new' })
    expect(screen.getByRole('button', { name: 'File claim' })).toBeDisabled()
    expect(screen.getByText('Your role cannot file claims')).toBeInTheDocument()
  })
})
