import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import type { RoleId } from '@/data/types'
import { arabic, renderWithProviders } from '../helpers/render'

/** A driver's licence and residence permit are for the staff who may change
 *  vehicles. The server withholds them from everyone else; these cases check
 *  that the screens then leave the space out rather than show blanks. */
const driver = vi.hoisted(() => ({ row: {} as Record<string, unknown> }))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  const query = (data: unknown) => ({ data, isLoading: false, isError: false, error: null, refetch: vi.fn() })
  return {
    ...actual,
    usePagedCollection: () => query({ rows: [driver.row], page: { total: 1 } }),
    useRecord: () => query(driver.row),
  }
})

const { Drivers } = await import('@/screens/registry/Drivers')
const { DriverDetail } = await import('@/screens/registry/DriverDetail')

const NAME = 'Salem Al-Harbi'
const PAPERS = {
  licenceNumber: 'D-1234567',
  licenceExpiresOn: '2031-04-05',
  licenceState: 'valid',
  licenceDaysRemaining: 900,
  iqamaNumber: 'IQ-7654321',
  iqamaExpiresOn: '2031-06-07',
  iqamaState: 'valid',
  iqamaDaysRemaining: 960,
}
const LIMITED =
  'Read-only — your role can view this driver but not change it, or see the licence and residence permit.'

function show(role: RoleId, withPapers: boolean) {
  const papers = withPapers ? PAPERS : Object.fromEntries(Object.keys(PAPERS).map((key) => [key, null]))
  driver.row = {
    _id: '01DRV000000000000000000001', name: NAME, ...papers,
    vehicleId: null, vehicleLabel: 'Toyota Camry', vehiclePlate: null, phone: null, status: 'active', notes: null,
  }
  return { role }
}

describe('a driver’s licence and residence permit', () => {
  beforeEach(() => window.localStorage.clear())

  it.each<RoleId>(['owner', 'manager', 'advisor', 'frontdesk'])('are on both screens for %s', (role) => {
    const roster = renderWithProviders(<Drivers />, show(role, true))
    expect(screen.getByText(PAPERS.licenceNumber)).toBeInTheDocument()
    expect(screen.getByText('Needs Attention')).toBeInTheDocument()
    roster.unmount()
    renderWithProviders(<DriverDetail />, { ...show(role, true), route: '/driver-detail?id=01DRV000000000000000000001' })
    expect(screen.getAllByText(PAPERS.licenceNumber).length).toBeGreaterThan(0)
    expect(screen.getByText(PAPERS.iqamaNumber)).toBeInTheDocument()
  })

  it.each<RoleId>(['technician', 'qc', 'accountant', 'callcenter'])('are left out for %s, who still sees the driver', (role) => {
    const roster = renderWithProviders(<Drivers />, show(role, false))
    expect(screen.getByText(NAME)).toBeInTheDocument()
    expect(screen.queryByText('Licence')).not.toBeInTheDocument()
    expect(screen.queryByText('Licence Expiry')).not.toBeInTheDocument()
    expect(screen.queryByText('Needs Attention')).not.toBeInTheDocument()
    roster.unmount()
    renderWithProviders(<DriverDetail />, { ...show(role, false), route: '/driver-detail?id=01DRV000000000000000000001' })
    expect(screen.getByText(NAME)).toBeInTheDocument()
    expect(screen.queryByText('Documents')).not.toBeInTheDocument()
    expect(screen.queryByText('Days Left')).not.toBeInTheDocument()
    expect(screen.getByText(LIMITED)).toBeInTheDocument()
  })

  it('says why in Arabic', () => {
    renderWithProviders(<DriverDetail />, {
      ...show('technician', false),
      language: 'ar',
      route: '/driver-detail?id=01DRV000000000000000000001',
    })
    expect(arabic(LIMITED)).not.toBe(LIMITED)
    expect(screen.getByText(arabic(LIMITED))).toBeInTheDocument()
  })
})
