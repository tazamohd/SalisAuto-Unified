/** The AI2 arithmetic, pinned. Pure functions, fixed inputs, exact outputs:
 *  a recommender whose ranking could drift between two identical calls would
 *  be the thing this batch set out not to build. */
import { describe, expect, it } from 'vitest'
import {
  confidenceFor,
  forecastInventory,
  freeSlots,
  mean,
  predictDiagnostics,
  predictMaintenance,
  rankParts,
  rankTechnicians,
  specialtyMatches,
  stddev,
  timeLabelOf,
} from '../src/ai/algorithms'
import { operationFor } from '../src/ai/damage'
import { conditionHolds, interpolate, ruleMatches } from '../src/ai/automation'
import { isPersonalKey, minimise } from '../src/ai/minimise'

describe('statistics', () => {
  it('computes mean and sample standard deviation', () => {
    expect(mean([2, 4, 4, 4, 5, 5, 7, 9])).toBe(5)
    expect(stddev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3)
    expect(stddev([3])).toBe(0)
    expect(mean([])).toBe(0)
  })

  it('grades confidence by sample size', () => {
    expect(confidenceFor(3)).toBe('low')
    expect(confidenceFor(8)).toBe('medium')
    expect(confidenceFor(30)).toBe('high')
  })
})

describe('parts recommender', () => {
  const stock = new Map([
    ['OIL-5W30', { sku: 'OIL-5W30', name: 'Engine oil 5W-30', onHand: 10, reserved: 2, priceHalalas: 4500 }],
    ['FLT-OIL', { sku: 'FLT-OIL', name: 'Oil filter', onHand: 0, reserved: 0, priceHalalas: 3500 }],
  ])

  it('weights service support 70/30 over make support and breaks ties by SKU', () => {
    const result = rankParts({
      service: 'oil_change',
      makeModel: 'Toyota Camry',
      serviceEstimates: 10,
      makeEstimates: 4,
      usage: [
        { sku: 'FLT-OIL', serviceHits: 8, makeHits: 4 },
        { sku: 'OIL-5W30', serviceHits: 8, makeHits: 4 },
        { sku: 'WIPER', serviceHits: 0, makeHits: 0 },
      ],
      stock,
    })
    expect(result.recommendations.map((r) => r.sku)).toEqual(['FLT-OIL', 'OIL-5W30'])
    expect(result.recommendations[0]).toMatchObject({ score: 0.86, serviceSupport: 0.8, makeSupport: 1, inStock: false, available: 0 })
    expect(result.recommendations[1]).toMatchObject({ available: 8, inStock: true, priceHalalas: 4500 })
    expect(result.confidence).toBe('medium')
  })

  it('returns nothing, honestly, with no history', () => {
    const result = rankParts({ service: 'repair', makeModel: null, serviceEstimates: 0, makeEstimates: 0, usage: [], stock })
    expect(result.recommendations).toEqual([])
    expect(result.confidence).toBe('low')
  })
})

describe('technician ranking', () => {
  it('prefers skill, penalises load, and is deterministic', () => {
    const input = {
      jobCardId: 'J1',
      service: 'body_paint',
      technicians: [
        { id: 'T2', name: 'Bilal', specialty: 'Engine', openJobs: 0, serviceHistory: 0 },
        { id: 'T1', name: 'Amal', specialty: 'Body & Paint', openJobs: 2, serviceHistory: 5 },
        { id: 'T3', name: 'Carim', specialty: 'Paint shop', openJobs: 0, serviceHistory: 5 },
      ],
    }
    const first = rankTechnicians(input)
    expect(first.ranking.map((r) => r.techId)).toEqual(['T3', 'T1', 'T2'])
    expect(first.ranking[0]).toMatchObject({ score: 0.75, specialtyMatch: true })
    expect(rankTechnicians(input)).toEqual(first)
  })

  it('matches specialties by keyword', () => {
    expect(specialtyMatches('tire_service', 'Tyres and alignment')).toBe(true)
    expect(specialtyMatches('diagnostic', 'Electrical')).toBe(true)
    expect(specialtyMatches('ac_service', null)).toBe(false)
  })
})

describe('scheduling', () => {
  it('finds the earliest free bay windows and the technicians free across them', () => {
    const result = freeSlots({
      date: '2026-10-01',
      durationMins: 60,
      bays: ['Bay 2', 'Bay 1'],
      technicianIds: ['A', 'B'],
      booked: [
        { bay: 'Bay 1', technicianId: 'A', startMinute: 480, durationMins: 90 },
        { bay: 'Bay 2', technicianId: 'B', startMinute: 510, durationMins: 30 },
      ],
      limit: 4,
    })
    expect(result.slots.map((s) => `${s.bay}@${s.timeLabel}`)).toEqual([
      'Bay 2@9:00 AM',
      'Bay 1@9:30 AM',
      'Bay 2@9:30 AM',
      'Bay 1@10:00 AM',
    ])
    expect(result.slots[0]?.freeTechnicianIds).toEqual(['B'])
  })

  it('formats wall-clock labels the appointment contract accepts', () => {
    expect(timeLabelOf(0)).toBe('12:00 AM')
    expect(timeLabelOf(12 * 60 + 5)).toBe('12:05 PM')
    expect(timeLabelOf(13 * 60 + 30)).toBe('1:30 PM')
  })
})

describe('maintenance prediction', () => {
  it('projects the next visit from the vehicle’s own intervals with an 80% band', () => {
    const result = predictMaintenance({
      vehicleId: 'V1',
      visitDays: ['2026-01-01', '2026-04-01', '2026-07-01', '2026-04-01'],
      fleetIntervalsDays: [30],
    })
    expect(result).toMatchObject({ basis: 'vehicle', visits: 3, meanIntervalDays: 90.5, lastVisit: '2026-07-01' })
    expect(result.predictedNext).toBe('2026-09-29')
    expect(result.window?.earliest).toBe('2026-09-28')
    expect(result.window?.latest).toBe('2026-09-30')
  })

  it('borrows the fleet interval with one visit, and says so', () => {
    const result = predictMaintenance({ vehicleId: 'V1', visitDays: ['2026-01-01'], fleetIntervalsDays: [100, 120] })
    expect(result).toMatchObject({ basis: 'fleet', predictedNext: '2026-04-21', confidence: 'low' })
  })

  it('predicts nothing with no history at all', () => {
    expect(predictMaintenance({ vehicleId: 'V1', visitDays: [], fleetIntervalsDays: [90] })).toMatchObject({
      basis: 'none',
      predictedNext: null,
    })
  })
})

describe('diagnostics prediction', () => {
  it('ranks peer codes by Laplace-smoothed share and recurring codes by recurrence', () => {
    const result = predictDiagnostics({
      vehicleId: 'V1',
      makeModel: 'Nissan Patrol',
      peerVehicles: 8,
      peerCodes: [
        { code: 'P0300', description: 'Misfire', peers: 1 },
        { code: 'P0420', description: 'Catalyst', peers: 4 },
      ],
      history: [
        { code: 'P0171', description: 'Lean', reads: 3, recurrences: 0, lastRead: '2026-01-01' },
        { code: 'P0420', description: 'Catalyst', reads: 2, recurrences: 1, lastRead: '2026-02-01' },
      ],
    })
    expect(result.likely.map((l) => [l.code, l.probability])).toEqual([
      ['P0420', 0.5],
      ['P0300', 0.2],
    ])
    expect(result.recurring.map((r) => r.code)).toEqual(['P0420', 'P0171'])
    expect(result.confidence).toBe('medium')
  })
})

describe('inventory forecast', () => {
  it('computes safety stock, reorder point and a suggested order from daily usage', () => {
    const usage = Array.from({ length: 30 }, (_, i) => (i % 2 === 0 ? 2 : 0))
    const result = forecastInventory({
      leadTimeDays: 7,
      horizonDays: 30,
      parts: [
        { partId: 'P1', sku: 'A', name: 'Pads', onHand: 5, reserved: 1, reorderLevel: 2, dailyUsage: usage },
        { partId: 'P2', sku: 'B', name: 'Bulb', onHand: 50, reserved: 0, reorderLevel: 5, dailyUsage: Array(30).fill(0) },
      ],
    })
    const pads = result.rows[0]
    expect(pads).toMatchObject({ sku: 'A', available: 4, meanDailyUsage: 1, daysOfCover: 4, belowReorderPoint: true })
    /* σ ≈ 1.017, SS = ceil(1.645·1.017·√7) = 5, ROP = 7 + 5 = 12, target = 37 + 5 = 42 */
    expect(pads).toMatchObject({ safetyStock: 5, reorderPoint: 12, suggestedOrderQty: 38 })
    expect(result.rows[1]).toMatchObject({ sku: 'B', daysOfCover: null, suggestedOrderQty: 0, belowReorderPoint: false })
  })
})

describe('damage operations table', () => {
  it('replaces broken or cracked glass, repairs minor dents, refinishes scratches', () => {
    expect(operationFor({ zone: 'windshield', type: 'crack', severity: 'minor' })).toEqual({ operation: 'replace', minutes: 60 })
    expect(operationFor({ zone: 'hood', type: 'dent', severity: 'minor' })).toEqual({ operation: 'repair', minutes: 60 })
    expect(operationFor({ zone: 'hood', type: 'dent', severity: 'severe' })).toEqual({ operation: 'replace', minutes: 150 })
    expect(operationFor({ zone: 'roof', type: 'scratch', severity: 'moderate' })).toEqual({ operation: 'refinish', minutes: 90 })
  })
})

describe('automation conditions', () => {
  const payload = { service: 'body_paint', priority: 'high', available: 2, customerName: 'Ahmed Al-Rashid' }

  it('evaluates each operator', () => {
    expect(conditionHolds({ field: 'service', op: 'eq', value: 'body_paint' }, payload)).toBe(true)
    expect(conditionHolds({ field: 'service', op: 'neq', value: 'body_paint' }, payload)).toBe(false)
    expect(conditionHolds({ field: 'priority', op: 'in', value: ['high', 'urgent'] }, payload)).toBe(true)
    expect(conditionHolds({ field: 'customerName', op: 'contains', value: 'rashid' }, payload)).toBe(true)
    expect(conditionHolds({ field: 'available', op: 'lte', value: 2 }, payload)).toBe(true)
    expect(conditionHolds({ field: 'available', op: 'gt', value: 'x' }, payload)).toBe(false)
    expect(ruleMatches([], payload)).toBe(true)
  })

  it('interpolates payload fields and nothing else', () => {
    expect(interpolate('Job for {{customerName}} ({{missing}})', payload)).toBe('Job for Ahmed Al-Rashid ()')
  })
})

describe('minimisation', () => {
  it('drops contact, identity and payment keys at any depth', () => {
    expect(isPersonalKey('customerPhone')).toBe(true)
    expect(isPersonalKey('name')).toBe(false)
    expect(
      minimise({ rows: [{ name: 'A', phone: '+966', email: 'a@b', vin: 'X', nationalId: '1', nested: { iban: 'SA' }, plate: 'ABC' }] }),
    ).toEqual({ rows: [{ name: 'A', nested: {}, plate: 'ABC' }] })
  })
})
