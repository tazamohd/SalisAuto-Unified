import { describe, expect, it } from 'vitest'
import {
  CHECK_IN_BELONGINGS,
  FUEL_LEVELS,
  FUEL_LEVEL_EIGHTHS,
  jobCheckInIntake,
  jobTransitionBody,
  odometerKm,
} from '../src'

describe('check-in intake contract', () => {
  const intake = {
    odometerKm: 41_250,
    fuelLevel: 'quarter',
    belongings: ['documents', 'spare_key'],
    reportedIssues: 'Grinding from the front left when braking',
    addOnsAccepted: ['Brake fluid change'],
  }

  it('carries every field the counter records, and tolerates a partial intake', () => {
    expect(jobCheckInIntake.parse(intake)).toEqual(intake)
    expect(jobCheckInIntake.parse({})).toEqual({})
    /* A card with nothing read yet can still be checked in. */
    expect(jobCheckInIntake.parse({ fuelLevel: 'half' })).toEqual({ fuelLevel: 'half' })
  })

  it('tells a blank odometer (null) from a zero reading, and refuses what can never be a reading', () => {
    expect(jobCheckInIntake.parse({ odometerKm: null }).odometerKm).toBeNull()
    expect(jobCheckInIntake.parse({ odometerKm: 0 }).odometerKm).toBe(0)
    for (const bad of [-1, 1.5, 10_000_000, '41250']) {
      expect(odometerKm.safeParse(bad).success, String(bad)).toBe(false)
    }
  })

  it('offers the five fuel levels and the five belongings, and nothing outside them', () => {
    expect(FUEL_LEVELS).toEqual(['empty', 'quarter', 'half', 'three_quarter', 'full'])
    expect(FUEL_LEVEL_EIGHTHS).toEqual({ empty: 0, quarter: 2, half: 4, three_quarter: 6, full: 8 })
    expect(CHECK_IN_BELONGINGS).toEqual(['sunglasses', 'phone_charger', 'documents', 'spare_key', 'gps_device'])
    expect(jobCheckInIntake.safeParse({ fuelLevel: 'E' }).success).toBe(false)
    expect(jobCheckInIntake.safeParse({ fuelLevel: 'almost full' }).success).toBe(false)
    expect(jobCheckInIntake.safeParse({ belongings: ['Documents'] }).success).toBe(false)
    expect(jobCheckInIntake.safeParse({ belongings: ['documents', 'documents', 'phone_charger', 'spare_key', 'gps_device', 'sunglasses'] }).success).toBe(false)
  })

  it('names no vehicle: the card decides whose mileage moves, not the caller', () => {
    const parsed = jobTransitionBody.parse({
      to: 'inspection',
      vehicleId: '01VEHICLE0000000000000000B',
      intake: { ...intake, vehicleId: '01VEHICLE0000000000000000B' },
    })
    expect(parsed).not.toHaveProperty('vehicleId')
    expect(parsed.intake).not.toHaveProperty('vehicleId')
  })

  it('rides only on the transition body, where the server reads it for the check-in edge alone', () => {
    const parsed = jobTransitionBody.parse({ to: 'inspection', reason: 'customer waiting', intake })
    expect(parsed.reason).toBe('customer waiting')
    expect(parsed.intake).toEqual(intake)
    expect(jobTransitionBody.parse({ to: 'qc' })).toEqual({ to: 'qc' })
  })
})
