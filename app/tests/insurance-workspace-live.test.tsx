import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
import { can, canScreen } from '@/data/rbac'
import { designNavFor } from '@/data/design-nav'

/** The insurance workspace on a live build.
 *
 *  The accessors are mocked to return data, so the claims list (the Claims
 *  board), its stage filter, the role gate and the browse tabs are proven
 *  without a server. The claim's lifecycle moved with the drawer to its own
 *  screen and is proven in `claim-detail.test.tsx`; filing moved with the
 *  modal and is proven in `claim-submit.test.tsx`. The fixture path — accessors null, an honest "connect the
 *  API" state and no reachable action — is its sibling file.
 */

const WORKSPACE = ['Insurance-Claims', 'Claim-Settlement', 'ClaimDetail', 'ClaimSubmit']
const insuranceTabs = (role: string) =>
  designNavFor((name) => canScreen(name, role), () => false, (mod, action) => can(mod, action, role))
    .flatMap((group) => group.items)
    .flatMap((item) => item.tabs ?? [])
    .map((tab) => tab.screen)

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

describe('the claims list', () => {
  it('lists the claim with its number, holder, insurer, vehicle and value', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    const table = screen.getByRole('table')
    expect(within(table).getByText('CLM-2026-0007')).toBeInTheDocument()
    // The holder and the insurer come from the claim's policy, not the claim.
    expect(within(table).getByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(within(table).getByText('Tawuniya')).toBeInTheDocument()
    expect(within(table).getByText('Toyota Camry 2022 · RUH 4821')).toBeInTheDocument()
    expect(within(table).getByText('15,000.00 SAR')).toBeInTheDocument()
  })

  it('links each claim to its own page', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    expect(screen.getByRole('link', { name: 'CLM-2026-0007' })).toHaveAttribute(
      'href',
      '/claims/detail?id=01CLAIM0001',
    )
  })

  it('counts the open claims and their value on the first tile', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    const tile = screen.getByRole('group', { name: /Open claims/ })
    expect(within(tile).getByText('1')).toBeInTheDocument()
    expect(within(tile).getByText('15,000.00 SAR')).toBeInTheDocument()
  })

  it('filters the list by stage from the stage rail', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: /paid$/ }))
    expect(screen.queryByText('CLM-2026-0007')).not.toBeInTheDocument()
    expect(screen.getByText('No claims match this status.')).toBeInTheDocument()
  })

  it('hides paid claims under Open and shows them under All', () => {
    rows.insuranceClaims = [submittedClaim({ status: 'paid', amountApprovedHalalas: 1_400_000 })]
    renderScreen(InsuranceClaims, { role: 'accountant' })
    expect(screen.queryByText('CLM-2026-0007')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'All (1)' }))
    expect(screen.getByText('CLM-2026-0007')).toBeInTheDocument()
  })
})

describe('the role gate is UX, honestly surfaced', () => {
  it('opens the new-claim screen for a role that may file', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    expect(screen.getByRole('button', { name: 'New claim' })).toBeEnabled()
  })

  it('disables filing for a role without the accounting create grant', () => {
    // `technician` holds no accounting grant, so the create button is off and says why.
    renderScreen(InsuranceClaims, { role: 'technician' })
    const fileButton = screen.getByRole('button', { name: 'New claim' })
    expect(fileButton).toBeDisabled()
    expect(fileButton).toHaveAttribute('title', 'Your role cannot file claims')
  })

  it('gives a role without accounting view no workspace entry, and keeps the job-card claim', () => {
    for (const screenName of WORKSPACE) expect(canScreen(screenName, 'advisor'), screenName).toBe(false)
    expect(canScreen('Insurance-Job-Claim', 'advisor')).toBe(true)
    expect(insuranceTabs('advisor')).not.toContain('Insurance-Claims')
    expect(insuranceTabs('advisor')).toContain('Insurance-Job-Claim')
  })

  it('gives the accountant the full workspace', () => {
    for (const screenName of WORKSPACE) expect(canScreen(screenName, 'accountant'), screenName).toBe(true)
    expect(insuranceTabs('accountant')).toContain('Insurance-Claims')
    renderScreen(InsuranceClaims, { role: 'accountant' })
    expect(screen.getByRole('radio', { name: 'Repair authorization' })).toBeInTheDocument()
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
