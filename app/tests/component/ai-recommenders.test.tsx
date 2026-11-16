import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import {
  AIScheduling,
  PredictiveDiagnostics,
  PredictiveMaintenance,
  SmartAssignment,
  SmartPartsRecommender,
  SmartPartsRecommendations,
} from '@/screens/ai/Recommenders'
import { repository, seedFixtureRows, type CollectionKey, type Collection } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The six AI recommender screens the registry still could not see as tested.
 *
 *  They live in one file (`app/src/screens/ai/Recommenders.tsx`) because they
 *  share one frame, one picker and one result card, and the registry counts a
 *  screen as tested by the named import of its component — so one import
 *  statement listing all six is what covers all six.
 *
 *  Two builds are exercised, because the screen behaves differently in each and
 *  only the second is the interesting one:
 *
 *  - **the fixture build** (`aiApi` is null, which is the default when
 *    `VITE_API_URL` is not set): the screen must say that it needs the live
 *    API and show nothing else. A recommender that rendered invented parts,
 *    technicians or dates here would be the fiction this repository refuses to
 *    ship.
 *  - **the live build** (`aiApi` mocked with a real response): the screen must
 *    render exactly what the server returned, including the facts it was
 *    based on, and must not add a number the server did not send.
 */

const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get aiApi() {
      return live.api as never
    },
  }
})

beforeEach(() => {
  live.api = null
})

/** The recommenders ask the server about a *subject* — a job card or a vehicle
 *  — and the query is disabled until one is chosen. So the picker has to be
 *  driven before the screen can show anything, which is also the honest shape
 *  of the interaction: no subject, no recommendation.
 *
 *  The subject itself is seeded through the repository's test-seeding door, so
 *  the row on screen is a real row with a real id rather than an option the
 *  test made up inside the DOM. */
function seed(key: CollectionKey, row: Record<string, unknown>): void {
  seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key],
    [row],
  )
}

async function pickSubject(label: string): Promise<void> {
  const select = screen.getByLabelText(label)
  /* The collection read is asynchronous, so the options are not there on the
   * first paint; wait for the subject to arrive rather than reading an empty
   * list and calling it a missing subject. */
  await waitFor(() => {
    const options = Array.from((select as HTMLSelectElement).options)
    if (!options.some((o) => o.value !== '')) throw new Error(`the ${label} picker has no subject to choose`)
  })
  const option = Array.from((select as HTMLSelectElement).options).find((o) => o.value !== '')
  fireEvent.change(select, { target: { value: option!.value } })
}

describe('the AI recommender screens on a build with no live API', () => {
  it('SmartPartsRecommendations says it needs the API and invents no parts', async () => {
    renderWithProviders(<SmartPartsRecommendations />, { role: 'advisor' })
    expect(await screen.findByText('Smart Parts Recommendations')).toBeInTheDocument()
    expect(screen.getByText('This screen needs the live API')).toBeInTheDocument()
    expect(screen.queryByText(/recommendations? for this service/)).not.toBeInTheDocument()
  })

  it('SmartPartsRecommender is the same screen under the feature map’s other name', async () => {
    renderWithProviders(<SmartPartsRecommender />, { role: 'advisor' })
    expect(await screen.findByText('Smart Parts Recommender')).toBeInTheDocument()
    expect(screen.getByText('This screen needs the live API')).toBeInTheDocument()
  })

  it('SmartAssignment says it needs the API and names nobody as assigned', async () => {
    renderWithProviders(<SmartAssignment />, { role: 'manager' })
    expect(await screen.findByText('Smart Assignment')).toBeInTheDocument()
    expect(screen.getByText('This screen needs the live API')).toBeInTheDocument()
    expect(screen.queryByText(/Specialty matches/)).not.toBeInTheDocument()
  })

  it('AIScheduling says it needs the API and proposes no bay', async () => {
    renderWithProviders(<AIScheduling />, { role: 'advisor' })
    expect(await screen.findByText('AI Scheduling')).toBeInTheDocument()
    expect(screen.getByText('This screen needs the live API')).toBeInTheDocument()
  })

  it('PredictiveMaintenance says it needs the API and predicts no date', async () => {
    renderWithProviders(<PredictiveMaintenance />, { role: 'advisor' })
    expect(await screen.findByText('Predictive Maintenance')).toBeInTheDocument()
    expect(screen.getByText('This screen needs the live API')).toBeInTheDocument()
    expect(screen.queryByText('Predicted next service')).not.toBeInTheDocument()
  })

  it('PredictiveDiagnostics says it needs the API and predicts no fault code', async () => {
    renderWithProviders(<PredictiveDiagnostics />, { role: 'advisor' })
    expect(await screen.findByText('Predictive Diagnostics')).toBeInTheDocument()
    expect(screen.getByText('This screen needs the live API')).toBeInTheDocument()
    expect(screen.queryByText('Recurring on this vehicle')).not.toBeInTheDocument()
  })
})

describe('the AI recommender screens on a live build', () => {
  it('renders the parts the server recommended, with the basis it was computed from', async () => {
    live.api = {
      recommendParts: async () => ({
        service: 'maintenance',
        makeModel: 'Toyota Camry 2022',
        basis: { serviceEstimates: 12, makeEstimates: 5 },
        confidence: 'high',
        recommendations: [
          {
            sku: 'BRK-001',
            name: 'Brake pad set',
            score: 0.91,
            serviceSupport: 0.8,
            makeSupport: 0.6,
            available: 7,
            inStock: true,
            priceHalalas: 40000,
          },
        ],
      }),
    }
    seed('jobs', { id: 'A3F8B2C1', cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'in_progress', pr: 'medium' })
    renderWithProviders(<SmartPartsRecommendations />, { role: 'advisor' })
    await pickSubject('Job card')
    expect(await screen.findByText('Brake pad set')).toBeInTheDocument()
    expect(screen.getByText('BRK-001')).toBeInTheDocument()
    /* The basis is the server's, shown as it was sent — the screen does not
     * recompute how many estimates it looked at. */
    expect(screen.getByText(/12/)).toBeInTheDocument()
    expect(screen.getByText(/5/)).toBeInTheDocument()
  })

  it('renders the technician ranking, and says the ranking assigns nobody', async () => {
    live.api = {
      recommendAssignment: async () => ({
        jobCardId: 'A3F8B2C1',
        service: 'maintenance',
        confidence: 'medium',
        ranking: [
          { techId: 't1', name: 'Saeed Al-Zahrani', score: 0.88, specialtyMatch: true, serviceHistory: 24, openJobs: 2 },
          { techId: 't2', name: 'Majed Al-Otaibi', score: 0.51, specialtyMatch: false, serviceHistory: 9, openJobs: 5 },
        ],
      }),
    }
    seed('jobs', { id: 'A3F8B2C1', cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'in_progress', pr: 'medium' })
    renderWithProviders(<SmartAssignment />, { role: 'manager' })
    await pickSubject('Job card')
    /* The rank number and the name share one element, so the name is matched
     * as a pattern rather than an exact string. */
    expect(await screen.findByText(/Saeed Al-Zahrani/)).toBeInTheDocument()
    expect(screen.getByText(/Majed Al-Otaibi/)).toBeInTheDocument()
    expect(screen.getByText('Specialty matches')).toBeInTheDocument()
    expect(screen.getByText('No specialty match')).toBeInTheDocument()
    /* The ranking is advice, not an assignment: the screen says so in words. */
    expect(screen.getByText(/This ranking does not assign anyone/)).toBeInTheDocument()
  })

  it('renders the predicted next service and the interval it was computed from', async () => {
    live.api = {
      predictMaintenance: async () => ({
        vehicleId: 'v1',
        basis: 'vehicle',
        visits: 6,
        meanIntervalDays: 180,
        stddevDays: 12,
        lastVisit: '2026-03-01',
        predictedNext: '2026-09-01',
        window: { earliest: '2026-08-20', latest: '2026-09-12' },
        confidence: 'high',
      }),
    }
    seed('vehicles', { plate: 'RUH 4821', make: 'Toyota Camry 2022', owner: 'Ahmed Al-Rashid', mileage: '42,180 km', last: '2 weeks ago', status: 'active' })
    renderWithProviders(<PredictiveMaintenance />, { role: 'advisor' })
    await pickSubject('Vehicle')
    expect(await screen.findByText('2026-09-01')).toBeInTheDocument()
    expect(screen.getByText('2026-08-20 – 2026-09-12')).toBeInTheDocument()
    expect(screen.getByText(/180/)).toBeInTheDocument()
  })

  it('renders the recurring fault codes and the peers’ likely ones', async () => {
    live.api = {
      predictDiagnostics: async () => ({
        vehicleId: 'v1',
        makeModel: 'Toyota Camry 2022',
        peerVehicles: 40,
        confidence: 'medium',
        recurring: [{ code: 'P0420', description: 'Catalytic efficiency', reads: 6, recurrences: 2, lastRead: '2026-08-01' }],
        likely: [{ code: 'P0301', description: 'Misfire', probability: 0.22, peers: 40 }],
      }),
    }
    seed('vehicles', { plate: 'RUH 4821', make: 'Toyota Camry 2022', owner: 'Ahmed Al-Rashid', mileage: '42,180 km', last: '2 weeks ago', status: 'active' })
    renderWithProviders(<PredictiveDiagnostics />, { role: 'advisor' })
    await pickSubject('Vehicle')
    expect(await screen.findByText('P0420')).toBeInTheDocument()
    expect(screen.getByText('P0301')).toBeInTheDocument()
    expect(screen.getByText(/Likely, from/)).toBeInTheDocument()
  })

  it('renders the free bay windows the server proposed', async () => {
    live.api = {
      recommendSchedule: async () => ({
        date: '2026-09-01',
        durationMins: 60,
        bays: ['Bay 1', 'Bay 2'],
        confidence: 'high',
        slots: [{ bay: 'Bay 1', startMinute: 540, timeLabel: '9:00 AM', freeTechnicianIds: ['t1'] }],
      }),
    }
    renderWithProviders(<AIScheduling />, { role: 'advisor' })
    await waitFor(() => expect(screen.getByText('Bay 1')).toBeInTheDocument())
    expect(screen.getByText('9:00 AM')).toBeInTheDocument()
  })
})
