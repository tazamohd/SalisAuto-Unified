import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Pack AJ (BLK-013 wave 2): the forecasting, recommendation and pricing
 *  screens. Each reads a server aggregate through `predictiveApi`, which is
 *  null on a fixture build — so every screen is pinned twice: with no API it
 *  names the endpoint instead of inventing a forecast, and with one it renders
 *  what the server returned, including "not configured" with the decision id
 *  when a parameter is unset. The two writes the screens lead to — assigning a
 *  technician, changing a price — go through the ordinary collection update. */

type Api = Record<string, (...args: unknown[]) => Promise<unknown>>
const live = vi.hoisted(() => ({ api: null as Api | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get predictiveApi() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

const setting = (key: string, decision: string, value: unknown = null) => ({ key, decision, configured: value !== null, value })
const page = (total: number) => ({ page: 1, pageSize: 50, total, totalPages: 1 })

describe('fixture build: every screen names its endpoint instead of inventing figures', () => {
  it.each([
    ['SmartInventoryForecasting', '@/screens/ai/SmartInventoryForecasting', 'predictive/inventory-forecast'],
    ['SmartPartsRecommendations', '@/screens/ai/SmartPartsRecommendations', 'predictive/parts-associations'],
    ['SmartPartsRecommender', '@/screens/ai/SmartPartsRecommender', 'predictive/parts-recommendations/:id'],
    ['PredictiveMaintenance', '@/screens/ai/PredictiveMaintenance', 'predictive/maintenance'],
    ['PredictiveDiagnostics', '@/screens/ai/PredictiveDiagnostics', 'predictive/diagnostics'],
    ['SmartAssignment', '@/screens/ai/SmartAssignment', 'predictive/assignment'],
    ['AIScheduling', '@/screens/ai/AIScheduling', 'predictive/scheduling'],
    ['DynamicPricing', '@/screens/parts/DynamicPricing', 'predictive/pricing'],
    ['IntelligentPriceOptimizer', '@/screens/ai/IntelligentPriceOptimizer', 'predictive/pricing'],
  ])('%s', async (name, path, endpoint) => {
    const mod = (await import(path)) as Record<string, () => JSX.Element>
    const Screen = mod[name]!
    renderWithProviders(<Screen />, { role: 'owner' })
    expect(await screen.findByText(endpoint)).toBeInTheDocument()
  })
})

describe('Routing Optimizer', () => {
  it('stays an honest gap and says why: no location is recorded and no maps service is connected', async () => {
    const { RoutingOptimizer } = await import('@/screens/ai/RoutingOptimizer')
    renderWithProviders(<RoutingOptimizer />, { role: 'owner' })
    expect(screen.getByText(/no geocoding or maps service is connected/)).toBeInTheDocument()
    expect(screen.getByText('routes')).toBeInTheDocument()
    expect(screen.queryByText(/Distance Saved/)).toBeNull()
  })
})

const forecastSettings = (configured: boolean) => ({
  method: setting('forecast.method', 'D-200', configured ? 'moving_average' : null),
  window: setting('forecast.windowWeeks', 'D-201', configured ? 3 : null),
  alpha: setting('forecast.smoothingAlphaPct', 'D-202'),
  horizon: setting('forecast.horizonDays', 'D-203', configured ? 30 : null),
  leadTime: setting('procurement.reorderLeadTimeDays', 'D-030', configured ? 14 : null),
})

describe('Smart Inventory Forecasting', () => {
  it('says the method is not configured, names the decision, and forecasts nothing', async () => {
    live.api = {
      inventoryForecast: async () => ({
        method: 'm', demandSource: 'd', configured: false, missing: ['forecast.method', 'forecast.windowWeeks'],
        settings: forecastSettings(false), summary: null, page: page(0), rows: [],
      }),
    }
    const { SmartInventoryForecasting } = await import('@/screens/ai/SmartInventoryForecasting')
    renderWithProviders(<SmartInventoryForecasting />, { role: 'parts' })
    expect(await screen.findByText('No forecast until the method and window are configured')).toBeInTheDocument()
    expect(screen.getByText('D-200')).toBeInTheDocument()
    expect(screen.getByText('D-201')).toBeInTheDocument()
    expect(screen.getAllByText('Not configured').length).toBeGreaterThanOrEqual(2)
  })

  it('shows the recorded weekly series, the forecast and the server’s totals', async () => {
    live.api = {
      inventoryForecast: async () => ({
        method: 'm', demandSource: 'd', configured: true, missing: [], settings: forecastSettings(true),
        summary: { parts: 212, withDemand: 40, shortfalls: 7, unitsIssuedInWindow: 1234 },
        page: page(1),
        rows: [
          { _id: 'p1', sku: 'AJ-FC-1', name: 'Oil filter', onHand: 10, reserved: 2, available: 8, weeklySeries: [2, 4, 6], issuedInWindow: 12,
            weeklyForecast: 4, dailyForecast: 0.57, daysOfCover: 14, projectedNeed: 18, shortfall: 10, suggestedReorderPoint: 8,
            reorderRule: { reorderPoint: 5, status: 'active' } },
        ],
      }),
    }
    const { SmartInventoryForecasting } = await import('@/screens/ai/SmartInventoryForecasting')
    renderWithProviders(<SmartInventoryForecasting />, { role: 'parts' })
    expect(await screen.findByText('Oil filter')).toBeInTheDocument()
    expect(screen.getByText('2 · 4 · 6')).toBeInTheDocument()
    expect(screen.getByText(/Moving average of weekly issues/)).toBeInTheDocument()
    /* Tiles are the server's counts over every part, not the one row held. */
    expect(screen.getByText('212')).toBeInTheDocument()
    expect(screen.getByText('1234')).toBeInTheDocument()
    expect(screen.getByText(/short by/)).toBeInTheDocument()
  })
})

describe('Smart Parts Recommendations', () => {
  it('lists each pairing with the invoice counts it rests on', async () => {
    live.api = {
      partsAssociations: async () => ({
        method: 'm', basketSource: 'b', configured: true, missing: [],
        settings: { minSupport: setting('recommend.minSupportCount', 'D-204', 2), minConfidence: setting('recommend.minConfidenceBps', 'D-205', 5000) },
        baskets: 31, truncated: false, totals: { rules: 1, byMakeModel: 0, byService: 0 },
        rules: [{ antecedent: 'AJ-A', consequent: 'AJ-B', antecedentName: 'Brake pads', consequentName: 'Brake fluid', support: 2, antecedentCount: 3, confidenceBps: 6666 }],
        byMakeModel: [], byService: [],
      }),
    }
    const { SmartPartsRecommendations } = await import('@/screens/ai/SmartPartsRecommendations')
    renderWithProviders(<SmartPartsRecommendations />, { role: 'parts' })
    expect(await screen.findByText('Brake fluid')).toBeInTheDocument()
    expect(screen.getByText('66.66%')).toBeInTheDocument()
    expect(screen.getByText('31')).toBeInTheDocument()
  })

  it('recommends nothing until the thresholds are configured', async () => {
    live.api = {
      partsAssociations: async () => ({
        method: 'm', basketSource: 'b', configured: false, missing: ['recommend.minSupportCount'],
        settings: { minSupport: setting('recommend.minSupportCount', 'D-204'), minConfidence: setting('recommend.minConfidenceBps', 'D-205', 5000) },
        baskets: 31, truncated: false, rules: [], byMakeModel: [], byService: [],
      }),
    }
    const { SmartPartsRecommendations } = await import('@/screens/ai/SmartPartsRecommendations')
    renderWithProviders(<SmartPartsRecommendations />, { role: 'parts' })
    expect(await screen.findByText('Nothing is recommended until both thresholds are configured')).toBeInTheDocument()
    expect(screen.getByText('D-204')).toBeInTheDocument()
  })
})

describe('Smart Parts Recommender', () => {
  it('asks for the chosen job and shows each suggestion’s reasons', async () => {
    const asked: unknown[] = []
    live.api = {
      jobPartsRecommendations: async (jobId) => {
        asked.push(jobId)
        return {
          method: 'm', configured: true, missing: [],
          settings: { minSupport: setting('recommend.minSupportCount', 'D-204', 2), minConfidence: setting('recommend.minConfidenceBps', 'D-205', 5000) },
          job: { _id: 'j', code: String(jobId), vehicleLabel: 'Toyota Camry 2022', makeModel: 'Toyota Camry', service: 'repair', partsOnJob: [{ sku: 'AJ-A', name: 'Brake pads' }] },
          baskets: 9,
          suggestions: [
            { sku: 'AJ-B', name: 'Brake fluid', partId: 'p', available: 4, topSupport: 2,
              reasons: [{ kind: 'co_occurrence', with: 'AJ-A', support: 2, confidenceBps: 6666, baseCount: 3 }] },
          ],
        }
      },
    }
    const { SmartPartsRecommender } = await import('@/screens/ai/SmartPartsRecommender')
    renderWithProviders(<SmartPartsRecommender />, { role: 'advisor' })
    expect(screen.getByText('Choose a job card to see suggested parts')).toBeInTheDocument()
    const select = await screen.findByLabelText('Job card')
    await waitFor(() => expect((select as HTMLSelectElement).options.length).toBeGreaterThan(1))
    fireEvent.change(select, { target: { value: 'A3F8B2C1' } })
    expect(await screen.findByText('Brake fluid')).toBeInTheDocument()
    expect(asked).toEqual(['A3F8B2C1'])
    expect(screen.getByText(/Brake pads \(AJ-A\)/)).toBeInTheDocument()
  })
})

describe('Predictive Maintenance', () => {
  it('labels each projection by its method and says mileage is not used', async () => {
    live.api = {
      maintenance: async () => ({
        method: 'm', serviceSource: 's', mileageTracked: false, today: '2026-09-26',
        settings: {
          minIntervals: setting('maintenance.minRecordedIntervals', 'D-206', 2),
          dueSoon: setting('maintenance.dueSoonDays', 'D-207'),
          interval: setting('portal.serviceIntervalDays', 'D-050', 90),
        },
        summary: { vehicles: 3, projected: 2, ownAverage: 1, configuredInterval: 1, overdue: 1, dueSoon: null, booked: 0 },
        page: page(2),
        rows: [
          { _id: 'v1', plate: 'ABC 1234', makeModel: 'Toyota Camry', recordedServices: 3, recordedIntervals: 2, lastServiceOn: '2026-07-01', method: 'own_average', reason: null, intervalDays: 70, dueOn: '2026-09-09', daysUntilDue: -17, status: 'overdue', nextBooking: null },
          { _id: 'v2', plate: 'XYZ 9', makeModel: 'Nissan Patrol', recordedServices: 0, recordedIntervals: 0, lastServiceOn: null, method: null, reason: 'no_service_recorded', intervalDays: null, dueOn: null, daysUntilDue: null, status: 'no_projection', nextBooking: null },
        ],
      }),
    }
    const { PredictiveMaintenance } = await import('@/screens/ai/PredictiveMaintenance')
    renderWithProviders(<PredictiveMaintenance />, { role: 'advisor' })
    expect(await screen.findByText('Toyota Camry')).toBeInTheDocument()
    expect(screen.getByText(/Own average of/)).toBeInTheDocument()
    expect(screen.getByText('No service recorded')).toBeInTheDocument()
    expect(screen.getByText(/no odometer reading is recorded/)).toBeInTheDocument()
    expect(screen.getByText('D-207')).toBeInTheDocument()
  })
})

describe('Predictive Diagnostics', () => {
  it('is a frequency count, labelled as one, with no likelihood', async () => {
    live.api = {
      diagnostics: async () => ({
        method: 'm', dtcSource: 's', dtcAttribution: 'device', mockReadingsExcluded: 1,
        dtc: [{ code: 'P0300', description: 'Misfire', severity: 'high', readings: 3, devices: 2, lastReadAt: '2026-09-20T10:00:00.000Z' }],
        findings: [{ makeModel: 'Toyota Camry', category: 'Brakes', item: 'Pads worn', occurrences: 2, jobs: 2, vehicles: 1, inspectedJobs: 4, shareBps: 5000, worstSeverity: 'urgent', lastRecordedAt: '2026-09-20T10:00:00.000Z' }],
        summary: { distinctCodes: 1, readings: 3, makeModelsInspected: 1, recurringFindings: 1 },
      }),
    }
    const { PredictiveDiagnostics } = await import('@/screens/ai/PredictiveDiagnostics')
    renderWithProviders(<PredictiveDiagnostics />, { role: 'qc' })
    expect(await screen.findByText('Brakes · Pads worn')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(screen.getByText(/no likelihood or failure window is predicted/)).toBeInTheDocument()
    expect(screen.queryByText(/Model Confidence/)).toBeNull()
  })
})

describe('Smart Assignment', () => {
  it('ranks on request and assigns through the ordinary job-card update', async () => {
    const { repository } = await import('@/data/repository')
    const update = vi.spyOn(repository.jobs, 'update').mockResolvedValue({ id: 'JOB1' } as never)
    live.api = {
      assignmentQueue: async () => ({
        techniciansIncluded: true, totals: { open: 5, unassigned: 3 }, truncated: false,
        jobs: [{ _id: '01JOBULID000000000000000001', code: 'JOB1', customerName: 'Ahmed', vehicleLabel: 'Toyota Camry', service: 'repair', status: 'pending', stage: 'checkin', priority: 'high', assignedTechId: null, assignedTechName: null, version: 4, openedAt: null }],
        technicians: [{ _id: 't1', name: 'Bandar', specialty: 'Brakes', openJobs: 1, appointmentsToday: 0 }],
      }),
      assignmentRanking: async () => ({
        method: 'm', settings: { specialties: setting('assignment.serviceSpecialties', 'D-208') }, skillMatchUsed: false,
        qualifyingSpecialties: null, mayAssign: true,
        job: { _id: '01JOBULID000000000000000001', code: 'JOB1', customerName: 'Ahmed', vehicleLabel: 'Toyota Camry', service: 'repair', status: 'pending', priority: 'high', assignedTechId: null, version: 4 },
        candidates: [{ id: 't1', name: 'Bandar', specialty: 'Brakes', openJobs: 1, sameServiceCompleted: 6, rank: 1, skillMatch: null, appointmentsToday: 0, current: false }],
      }),
    }
    const { SmartAssignment } = await import('@/screens/ai/SmartAssignment')
    renderWithProviders(<SmartAssignment />, { role: 'manager' })
    fireEvent.click(await screen.findByRole('button', { name: /Recommend a technician for JOB1/ }))
    expect(await screen.findByText('Ranked technicians', { selector: 'caption' })).toBeInTheDocument()
    expect(screen.getByText('D-208')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Assign Bandar' }))
    await waitFor(() => expect(update).toHaveBeenCalled())
    const [id, patch, options] = update.mock.calls[0]!
    expect(id).toBe('01JOBULID000000000000000001')
    expect(patch).toEqual({ assignedTechId: 't1' })
    expect(options).toMatchObject({ version: 4 })
  })
})

describe('AI Scheduling', () => {
  it('suggests nothing until bays and hours are configured', async () => {
    live.api = {
      scheduling: async () => ({
        method: 'm',
        settings: {
          bays: setting('scheduling.bays', 'D-209'), start: setting('scheduling.workdayStartMinute', 'D-210'),
          end: setting('scheduling.workdayEndMinute', 'D-211'), specialties: setting('assignment.serviceSpecialties', 'D-208'),
        },
        configured: false, missing: ['scheduling.bays'], invertedHours: false, techniciansIncluded: true,
        date: '2031-01-15', durationMins: 60, service: null, appointmentsOnDate: 2, utilisationBps: null, suggestions: [],
      }),
    }
    const { AIScheduling } = await import('@/screens/ai/AIScheduling')
    renderWithProviders(<AIScheduling />, { role: 'advisor' })
    expect(await screen.findByText('No slots until the bays and working hours are configured')).toBeInTheDocument()
    expect(screen.getByText('D-209')).toBeInTheDocument()
  })

  it('lists the free slots and who is free for them', async () => {
    live.api = {
      scheduling: async () => ({
        method: 'm',
        settings: {
          bays: setting('scheduling.bays', 'D-209', ['Bay 1']), start: setting('scheduling.workdayStartMinute', 'D-210', 480),
          end: setting('scheduling.workdayEndMinute', 'D-211', 720), specialties: setting('assignment.serviceSpecialties', 'D-208'),
        },
        configured: true, missing: [], invertedHours: false, techniciansIncluded: true, date: '2031-01-15', durationMins: 60,
        service: null, appointmentsOnDate: 1, bookedMinutes: 60, capacityMinutes: 240, utilisationBps: 2500, totalSuggestions: 1,
        suggestions: [{ bay: 'Bay 1', startMinute: 540, endMinute: 600, gapEndMinute: 720, freeTechnicianCount: 1,
          freeTechnicians: [{ id: 't1', name: 'Bandar', specialty: null, openJobs: 0, sameServiceCompleted: 0, rank: 1, skillMatch: null }] }],
      }),
    }
    const { AIScheduling } = await import('@/screens/ai/AIScheduling')
    renderWithProviders(<AIScheduling />, { role: 'advisor' })
    expect(await screen.findByText('09:00–10:00')).toBeInTheDocument()
    expect(screen.getByText('25%')).toBeInTheDocument()
    expect(screen.getByText('1. Bandar')).toBeInTheDocument()
  })
})

const pricingReport = (overrides: Record<string, unknown> = {}) => ({
  method: 'm', costVisible: true, bandConfigured: true, invertedBand: false,
  settings: { min: setting('pricing.targetMarginMinBps', 'D-212', 2500), max: setting('pricing.targetMarginMaxBps', 'D-213', 3500) },
  summary: { parts: 212, costRecorded: 200, invoicedParts: 50, below: 12, within: 100, above: 88 },
  mayChangePrice: true,
  page: page(1),
  rows: [
    { _id: '01JPARTULID00000000000001', sku: 'AJ-PR-LO', name: 'Wiper blade', version: 2, priceHalalas: 7000, costHalalas: 6000, marginBps: 1428,
      invoiced: { lines: 3, qty: 3, minUnitPriceHalalas: 6500, maxUnitPriceHalalas: 7000, lastUnitPriceHalalas: 7000, lastInvoicedAt: '2026-09-01T00:00:00.000Z' },
      position: 'below', suggestedPriceHalalas: 8000 },
  ],
  ...overrides,
})

describe('Dynamic Pricing', () => {
  it('shows cost, sell and margin with the server’s counts, and withholds cost from a hidden role', async () => {
    live.api = { pricing: async () => pricingReport() }
    const { DynamicPricing } = await import('@/screens/parts/DynamicPricing')
    const { unmount } = renderWithProviders(<DynamicPricing />, { role: 'parts' })
    expect(await screen.findByText('Wiper blade')).toBeInTheDocument()
    expect(screen.getByText('14.28%')).toBeInTheDocument()
    expect(screen.getByText('Below band')).toBeInTheDocument()
    expect(screen.getByText('212')).toBeInTheDocument()
    unmount()

    live.api = { pricing: async () => pricingReport({ costVisible: false, rows: [{ ...pricingReport().rows[0], costHalalas: null, marginBps: null, position: null }] }) }
    renderWithProviders(<DynamicPricing />, { role: 'advisor' })
    expect(await screen.findByText('Cost and margin are not shown to your role.')).toBeInTheDocument()
    expect(screen.queryByText('Margin', { selector: 'th' })).toBeNull()
  })
})

describe('Intelligent Price Optimizer', () => {
  it('suggests nothing until the band is configured', async () => {
    live.api = { pricing: async () => pricingReport({ bandConfigured: false, settings: { min: setting('pricing.targetMarginMinBps', 'D-212'), max: setting('pricing.targetMarginMaxBps', 'D-213') } }) }
    const { IntelligentPriceOptimizer } = await import('@/screens/ai/IntelligentPriceOptimizer')
    renderWithProviders(<IntelligentPriceOptimizer />, { role: 'parts' })
    expect(await screen.findByText('No suggestions until the target margin band is configured')).toBeInTheDocument()
    expect(screen.getByText('D-212')).toBeInTheDocument()
  })

  it('applies a suggestion only through a person’s part update', async () => {
    const { repository } = await import('@/data/repository')
    const update = vi.spyOn(repository.parts, 'update').mockResolvedValue({} as never)
    live.api = { pricing: async () => pricingReport() }
    const { IntelligentPriceOptimizer } = await import('@/screens/ai/IntelligentPriceOptimizer')
    renderWithProviders(<IntelligentPriceOptimizer />, { role: 'parts' })
    expect(await screen.findByText('Wiper blade')).toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Update price · AJ-PR-LO' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('New sell price (SAR)')).toHaveValue('80')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save price' }))
    await waitFor(() => expect(update).toHaveBeenCalled())
    const [id, patch, options] = update.mock.calls[0]!
    expect(id).toBe('01JPARTULID00000000000001')
    expect(patch).toEqual({ priceHalalas: 8000 })
    expect(options).toMatchObject({ version: 2 })
  })
})
