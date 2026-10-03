import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Customer app · Insurance (NS7 portal slice). Reads
 *  `GET /customer-app/insurance` — the customer's own cover, claims and
 *  incidents, self-scoped on the server. The cases that matter: the fixture
 *  build names the endpoint, a live overview renders policy/claim/incident
 *  cards, filing is never offered (the customer role holds no `insurance:c`),
 *  an empty overview says so rather than inventing a policy, and the
 *  incident form submits to `recordIncident` without a customerId. */

const live = vi.hoisted(() => ({
  api: null as {
    overview: ReturnType<typeof vi.fn>
    recordIncident: ReturnType<typeof vi.fn>
  } | null,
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

const RECORDED = {
  id: '01INC2',
  incidentNumber: 'INS-INC-0002',
  occurredAt: '2026-09-01T10:15:00.000Z',
  location: 'Parking garage, King Fahd Road',
  city: 'Riyadh',
  description: 'Rear bumper scrape while reversing out of a bay.',
  incidentType: 'collision',
  faultStatus: 'unknown',
  reportSource: 'manual',
  reportReference: null,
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
    live.api = { overview: vi.fn().mockResolvedValue(overview()), recordIncident: vi.fn() }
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
    live.api = { overview: vi.fn().mockResolvedValue(overview()), recordIncident: vi.fn() }
    await mount()
    await screen.findByText('INS-CLM-0001')
    expect(screen.queryByRole('button', { name: /file a claim/i })).not.toBeInTheDocument()
    expect(screen.getByText(/Claims are filed by the workshop or your insurer/)).toBeInTheDocument()
  })

  it('an empty overview says so rather than inventing a policy', async () => {
    live.api = { overview: vi.fn().mockResolvedValue(overview([], [], [])), recordIncident: vi.fn() }
    const { container } = await mount()
    expect(await screen.findByText('No active policy')).toBeInTheDocument()
    expect(screen.getByText('No claims yet')).toBeInTheDocument()
    expect(screen.getByText('No incidents yet')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/INS-POL-/)
  })

  it('records an incident: posts to recordIncident without a customerId, then refreshes', async () => {
    live.api = {
      overview: vi.fn().mockResolvedValue(overview()),
      recordIncident: vi.fn().mockResolvedValue(RECORDED),
    }
    const user = userEvent.setup()
    await mount()
    await screen.findByText('INS-INC-0001')

    await user.click(screen.getByRole('button', { name: /record incident/i }))
    await user.type(screen.getByLabelText(/description/i), 'Rear bumper scrape.')
    /* Occurred at is required by the form; fill it through the label. */
    const when = screen.getByLabelText(/occurred at/i)
    await user.clear(when)
    await user.type(when, '2026-09-01T10:15')

    await user.click(screen.getByRole('button', { name: /^record incident$/i }))

    await waitFor(() => {
      expect(live.api!.recordIncident).toHaveBeenCalledTimes(1)
    })
    const input = live.api!.recordIncident.mock.calls[0]?.[0] as Record<string, unknown>
    expect(input.description).toBe('Rear bumper scrape.')
    expect(input.incidentType).toBe('collision')
    expect(input.faultStatus).toBe('unknown')
    expect(input.reportSource).toBe('manual')
    /* The session stamps the customer; the form never sends one. */
    expect(input).not.toHaveProperty('customerId')

    await waitFor(() => {
      expect(live.api!.overview.mock.calls.length).toBeGreaterThan(1)
    })
  })

  it('surfaces a record failure without losing the overview', async () => {
    live.api = {
      overview: vi.fn().mockResolvedValue(overview()),
      recordIncident: vi.fn().mockRejectedValue(new Error('Network down.')),
    }
    const user = userEvent.setup()
    await mount()
    await screen.findByText('INS-INC-0001')

    await user.click(screen.getByRole('button', { name: /record incident/i }))
    await user.type(screen.getByLabelText(/description/i), 'Something happened.')
    const when = screen.getByLabelText(/occurred at/i)
    await user.clear(when)
    await user.type(when, '2026-09-01T10:15')
    await user.click(screen.getByRole('button', { name: /^record incident$/i }))

    expect(await screen.findByText(/Network down/i)).toBeInTheDocument()
    expect(screen.getAllByText('INS-INC-0001').length).toBeGreaterThan(0)
  })
})
