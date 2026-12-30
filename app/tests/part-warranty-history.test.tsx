import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { repository } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { coverOf, localToday } from '@/screens/workshop/PartWarrantyCover'
import { renderScreen } from './helpers/render'

/** GL-07 — a fitted part's warranty expiry on the vehicle history.
 *
 *  The fixture build serves `partWarranties` empty (nothing is invented), so a
 *  row is seeded through `seedFixtureRows`, the test-only arrange path, and the
 *  screen must show its part, its warranty end and its cover state. */
const { VehicleHistory } = await import('@/screens/workshop/VehicleHistory')

describe('part warranty cover', () => {
  it('reads the end date as inclusive and the last 30 days as ending soon', () => {
    expect(coverOf('2026-01-01', '2026-12-31', '2026-06-01')).toBe('active')
    expect(coverOf('2026-01-01', '2026-12-31', '2026-12-01')).toBe('expiring')
    expect(coverOf('2026-01-01', '2026-12-31', '2026-12-31')).toBe('expiring')
    expect(coverOf('2026-01-01', '2026-12-31', '2027-01-01')).toBe('expired')
    expect(coverOf('2026-01-01', '2026-12-31', '2025-12-31')).toBe('not_started')
  })

  it('formats today as the device calendar date', () => {
    expect(localToday(new Date(2026, 9, 5, 23, 30))).toBe('2026-10-05')
  })
})

describe('VehicleHistory · part warranties', () => {
  it('shows each fitted part with its warranty expiry', async () => {
    seedFixtureRows(repository.partWarranties, [
      {
        jobCardId: '01JWPWJOB0000000000000001',
        jobCardCode: 'PW-JOB-1',
        vehicleId: '01JWPWVEH0000000000000001',
        vehicleLabel: 'Toyota Camry · RUH 2002',
        customerId: null,
        invoiceLineId: null,
        partId: null,
        supplierId: null,
        partNumber: 'ALT-120A-TY',
        partName: 'Alternator 120A',
        serialNumber: null,
        manufactureDate: '2026-06-01',
        warrantyStart: '2020-01-01',
        warrantyEnd: '2021-01-01',
        labourWarrantyEnd: null,
        status: 'fitted',
        fittedAt: '2020-01-01T10:00:00Z',
        fittedBy: null,
        notes: null,
      } as never,
    ])

    renderScreen(VehicleHistory, { role: 'manager' })

    expect(await screen.findByText('Alternator 120A')).toBeInTheDocument()
    expect(screen.getByText('ALT-120A-TY')).toBeInTheDocument()
    expect(screen.getByText('PW-JOB-1')).toBeInTheDocument()
    expect(screen.getAllByText('Warranty expired').length).toBeGreaterThan(0)
  })
})
