import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite for the screen below (build-registry.mjs reads this exact form). */
import { EstimatePrint } from '@/screens/workshop/EstimatePrint'
import { EstimateDetail } from '@/screens/workshop/EstimateDetail'
import { Quotes } from '@/screens/finance/Quotes'
import { VehicleDetail } from '@/screens/registry/VehicleDetail'

/** The printed estimate's validity (FIX-010).
 *
 *  This sheet goes to the customer. It used to print the raw stored instant
 *  (`2026-10-31T20:59:59.000Z`) when a date was set, and "30 days from date of
 *  issue" when none was — a term nobody had set. It now prints the day in
 *  Riyadh with its Hijri reading, or says no date was set. */

const h = vi.hoisted(() => ({ estimate: {} as Record<string, unknown>, lines: [] as Record<string, unknown>[], vehicle: null as Record<string, unknown> | null, job: null as Record<string, unknown> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rows = (key: string) => 
    key === 'estimates' ? [h.estimate] : key === 'vehicles' && h.vehicle ? [h.vehicle] : key === 'jobs' && h.job ? [h.job] : []
  const collection = (key: string) => ({
    async list() {
      return { rows: rows(key), page: { page: 1, pageSize: 200, total: rows(key).length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = rows(key).find((r: { _id?: string; id?: string }) => r._id === id || r.id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create() {
      return {}
    },
    async update() {
      return {}
    },
    async delete() {},
    async bulkCreate() {
      return []
    },
    async bulkUpdate() {
      return []
    },
    async bulkDelete() {},
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, fetchEstimateLines: async () => ({ rows: h.lines }) }
})

const base = {
  _id: 'E1', id: 'EST-9001', cust: 'Noura Al-Qahtani', veh: 'Toyota Camry 2022', amount: '1,150 SAR',
  status: 'sent', subtotalHalalas: 100_000, taxHalalas: 15_000, totalHalalas: 115_000,
}

const render = () => renderWithProviders(<EstimatePrint />, { role: 'advisor', route: '/estimate-print?id=E1' })

beforeEach(() => {
  h.estimate = { ...base }
  h.lines = []
})

describe('EstimatePrint — validity (FIX-010)', () => {
  it('prints the day in Riyadh with its Hijri reading, not the raw instant', async () => {
    h.estimate = { ...base, validUntil: '2026-10-31T20:59:59.000Z' }
    render()
    const line = (await screen.findByText(/Valid Until/)).closest('p') as HTMLElement
    expect(line.textContent).toContain('31 Oct 2026')
    expect(line.textContent).toMatch(/هـ/)
    expect(line.textContent).not.toContain('T20:59')
  })

  it('says no date was set rather than printing a period nobody agreed', async () => {
    h.estimate = { ...base, validUntil: null }
    render()
    const line = (await screen.findByText(/Valid Until/)).closest('p') as HTMLElement
    expect(line.textContent).toContain('Not set')
    expect(screen.queryByText(/30 days/)).toBeNull()
  })
})

/** The server sends a technician the estimate with its prices as null. */
describe('an estimate whose prices the server withheld', () => {
  beforeEach(() => {
    h.estimate = { ...base, amount: null, subtotalHalalas: null, taxHalalas: null, discountHalalas: null, totalHalalas: null, validUntil: null }
    h.lines = [{ id: 'L1', description: 'Front pads', kind: 'part', qty: 2, unitPriceHalalas: null, partSku: null, sort: 0 }]
  })

  const noZero = () => expect(document.body.textContent).not.toMatch(/(^|[^\d.,])0(\.00)? SAR/)

  it('prints the work and says the prices are hidden', async () => {
    renderWithProviders(<EstimatePrint />, { role: 'technician', route: '/estimate-print?id=E1' })
    expect(await screen.findByText('Front pads')).toBeInTheDocument()
    expect(screen.getAllByText('Hidden for your role')).toHaveLength(3)
    noZero()
  })

  it('opens the estimate, lists its lines and offers no decision', async () => {
    renderWithProviders(<EstimateDetail />, { role: 'technician', route: '/estimate-detail?id=E1' })
    expect(await screen.findByText('Front pads')).toBeInTheDocument()
    expect(screen.getAllByText('Hidden for your role').length).toBeGreaterThan(1)
    expect(screen.queryByRole('button', { name: /Approve/ })).toBeNull()
    noZero()
  })

  it('lists the quote', async () => {
    renderWithProviders(<Quotes />, { role: 'technician', route: '/quotes' })
    expect(await screen.findByText('EST-9001')).toBeInTheDocument()
    expect(screen.getByText('Hidden for your role')).toBeInTheDocument()
    noZero()
  })

  it("lists it on the vehicle's page", async () => {
    h.vehicle = { _id: 'V1', id: 'V1', plate: 'RUH 4821', make: 'Toyota', model: 'Camry', year: 2022, cust: base.cust, owner: base.cust }
    h.estimate = { ...h.estimate, vehicleId: 'V1', jobCardId: 'J1' }
    h.job = { _id: 'J1', id: 'JC-1', vehicleId: 'V1', cust: base.cust, veh: base.veh, svc: 'repair', st: 'in_progress', pr: 'medium', stage: 'estimate' }
    renderWithProviders(<VehicleDetail />, { role: 'technician', route: '/vehicle-detail?id=V1' })
    expect(await screen.findByText('EST-9001')).toBeInTheDocument()
    expect(screen.getByText('Hidden for your role')).toBeInTheDocument()
    noZero()
  })
})
