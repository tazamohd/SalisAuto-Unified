import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Customer app · Insurance (NS7 portal slice). Reads
 *  `GET /customer-app/insurance` — the customer's own cover, claims and
 *  incidents, self-scoped on the server. The cases that matter: the fixture
 *  build names the endpoint, a live overview renders policy/claim/incident
 *  cards, filing is never offered (the customer role holds no `insurance:c`),
 *  and an empty overview says so rather than inventing a policy. */

const live = vi.hoisted(() => ({
  api: null as { overview: ReturnType<typeof vi.fn> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get customerInsuranceApi() {
      return live.api
    },
  }
})

const POLICY = {
  id: '01POL1',
  policyNumber: 'INS-POL-0001',
  insurer: 'Tawuniya',
  type: 'comprehensive',
  holder: 'Ahmed Al-Rashid',
  vehicleId: '01VEH1',
  vehicleLabel: 'Toyota Camry 2022',
  coverageHalalas: 12_000_000,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  status: 'active',
}

const CLAIM = {
  id: '01CLM1',
  claimNumber: 'INS-CLM-0001',
  policyNumber: 'INS-POL-0001',
  vehicleLabel: 'Toyota Camry 2022',
  amountClaimedHalalas: 500_000,
  amountApprovedHalalas: null,
  status: 'submitted',
  incidentDate: '2026-07-10',
  description: 'Front bumper and headlamp damage from a car-park collision.',
  incidentType: 'collision',
  faultStatus: 'own_fault',
  coverageStatus: 'pending',
  nextAction: 'Insurer — coverage and liability review.',
  nextUpdateDue: null,
}

const INCIDENT = {
  id: '01INC1',
  incidentNumber: 'INS-INC-0001',
  occurredAt: '2026-07-10T08:30:00.000Z',
  location: 'Car park, Al Olaya',
  city: 'Riyadh',
  description: 'Front bumper and headlamp damage from a car-park collision.',
  incidentType: 'collision',
  faultStatus: 'own_fault',
  reportSource: 'najm',
  reportReference: 'NJM-2026-77412',
}

function overview(policies: unknown[] = [POLICY], claims: unknown[] = [CLAIM], incidents: unknown[] = [INCIDENT]) {
  return { policies, claims, incidents, canFileClaim: false as const }
}

beforeEach(() => {
  live.api = null
})

async function mount() {
  const { CustomerAppInsurance } = await import('@/screens/customer-app/CustomerAppInsurance')
  return renderWithProviders(<CustomerAppInsurance />, { role: 'customer' })
}

describe('CustomerAppInsurance', () => {
  it('fixture build: names the endpoint it needs', async () => {
    await mount()
    expect(screen.getByText('customer-app/insurance')).toBeInTheDocument()
  })

  it('renders the active policy, the claim and the incident the overview returns', async () => {
    live.api = { overview: vi.fn().mockResolvedValue(overview()) }
    await mount()
    /* Policy number and insurer appear on the hero and the card; the claim
     * description and the incident description share the seeded sentence. */
    expect((await screen.findAllByText('INS-POL-0001')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Tawuniya').length).toBeGreaterThan(0)
    expect(screen.getAllByText('INS-CLM-0001').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/car-park collision/).length).toBeGreaterThan(0)
    expect(screen.getAllByText('INS-INC-0001').length).toBeGreaterThan(0)
    expect(screen.getByText('NJM-2026-77412')).toBeInTheDocument()
    expect(screen.getByText(/Insurer — coverage and liability review/)).toBeInTheDocument()
  })

  it('never offers to file a claim, and names who does', async () => {
    live.api = { overview: vi.fn().mockResolvedValue(overview()) }
    await mount()
    await screen.findByText('INS-CLM-0001')
    expect(screen.queryByRole('button', { name: /file a claim/i })).not.toBeInTheDocument()
    expect(screen.getByText(/Claims are filed by the workshop or your insurer/)).toBeInTheDocument()
  })

  it('an empty overview says so rather than inventing a policy', async () => {
    live.api = { overview: vi.fn().mockResolvedValue(overview([], [], [])) }
    const { container } = await mount()
    expect(await screen.findByText('No active policy')).toBeInTheDocument()
    expect(screen.getByText('No claims yet')).toBeInTheDocument()
    expect(screen.getByText('No incidents yet')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/INS-POL-/)
  })
})
