import { describe, expect, it } from 'vitest'
import {
  fleetApprovalDecision,
  fleetRequestRespond,
  fleetServiceRequestCreate,
  fleetVehicleCreate,
  fleetVehicleHealth,
  fleetVehicleUpdate,
} from '../src/entities'

const ID = '01JABCDEFGHJKMNPQRSTVWXYZ0'
const ID2 = '01JABCDEFGHJKMNPQRSTVWXYZ1'

describe('fleetVehicleHealth', () => {
  const base = {
    odometerKm: 59_600,
    serviceIntervalKm: 10_000,
    lastServiceKm: 50_000,
    registrationExpiresOn: null,
    insuranceExpiresOn: null,
    inspectionExpiresOn: null,
  }

  it('counts the kilometres to the next service and flags it inside the warning window', () => {
    const h = fleetVehicleHealth(base, '2026-11-12', 1000)
    expect(h.kmToService).toBe(400)
    expect(h.serviceDue).toBe(true)
    expect(fleetVehicleHealth({ ...base, odometerKm: 55_000 }, '2026-11-12', 1000).serviceDue).toBe(false)
  })

  it('reports an overdue service as negative kilometres', () => {
    const h = fleetVehicleHealth({ ...base, odometerKm: 61_000 }, '2026-11-12')
    expect(h.kmToService).toBe(-1000)
    expect(h.serviceDue).toBe(true)
  })

  it('claims nothing when the interval or the last service was never recorded', () => {
    expect(fleetVehicleHealth({ ...base, serviceIntervalKm: null }, '2026-11-12')).toMatchObject({
      kmToService: null,
      serviceDue: false,
    })
    expect(fleetVehicleHealth({ ...base, lastServiceKm: null }, '2026-11-12')).toMatchObject({
      kmToService: null,
      serviceDue: false,
    })
  })

  it('lists documents inside the window and past it, and leaves the far ones out', () => {
    const h = fleetVehicleHealth(
      { ...base, registrationExpiresOn: '2026-11-10', insuranceExpiresOn: '2026-12-01', inspectionExpiresOn: '2027-06-01' },
      '2026-11-12',
      1000,
      30,
    )
    expect(h.expiringDocuments).toEqual([
      { kind: 'registration', expiresOn: '2026-11-10', daysLeft: -2 },
      { kind: 'insurance', expiresOn: '2026-12-01', daysLeft: 19 },
    ])
  })
})

describe('fleet request and decision bodies', () => {
  const ok = { workshopOrgId: ID, serviceKind: 'maintenance', logistics: 'driver', vehicleIds: [ID] }

  it('needs at least one vehicle, and names each once', () => {
    expect(fleetServiceRequestCreate.safeParse(ok).success).toBe(true)
    expect(fleetServiceRequestCreate.safeParse({ ...ok, vehicleIds: [] }).success).toBe(false)
    expect(fleetServiceRequestCreate.safeParse({ ...ok, vehicleIds: [ID, ID] }).success).toBe(false)
    expect(fleetServiceRequestCreate.safeParse({ ...ok, vehicleIds: [ID, ID2] }).success).toBe(true)
  })

  it('takes a budget as whole halalas only', () => {
    expect(fleetServiceRequestCreate.safeParse({ ...ok, budgetHalalas: 150_000 }).success).toBe(true)
    expect(fleetServiceRequestCreate.safeParse({ ...ok, budgetHalalas: 1500.5 }).success).toBe(false)
    expect(fleetServiceRequestCreate.safeParse({ ...ok, budgetHalalas: -1 }).success).toBe(false)
  })

  it('makes a decline say why, for the workshop and for the fleet', () => {
    expect(fleetRequestRespond.safeParse({ decision: 'decline' }).success).toBe(false)
    expect(fleetRequestRespond.safeParse({ decision: 'decline', note: 'Fully booked.' }).success).toBe(true)
    expect(fleetRequestRespond.safeParse({ decision: 'accept' }).success).toBe(true)
    expect(fleetApprovalDecision.safeParse({ decision: 'decline', note: '  ' }).success).toBe(false)
    expect(fleetApprovalDecision.safeParse({ decision: 'approve' }).success).toBe(true)
  })
})

describe('fleetVehicleCreate', () => {
  it('upper-cases a VIN and refuses the letters a VIN never uses', () => {
    const parsed = fleetVehicleCreate.parse({ plate: 'RUH 2290', makeModel: 'Camry', vin: 'jtdkn3du0a0123456' })
    expect(parsed.vin).toBe('JTDKN3DU0A0123456')
    expect(fleetVehicleCreate.safeParse({ plate: 'RUH 2290', makeModel: 'Camry', vin: 'JTDKN3DU0A012345O' }).success).toBe(false)
  })

  it('refuses an empty update', () => {
    expect(fleetVehicleUpdate.safeParse({}).success).toBe(false)
    expect(fleetVehicleUpdate.safeParse({ odometerKm: 60_100 }).success).toBe(true)
  })
})
