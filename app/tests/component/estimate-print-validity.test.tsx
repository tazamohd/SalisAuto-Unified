import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite for the screen below (build-registry.mjs reads this exact form). */
import { EstimatePrint } from '@/screens/workshop/EstimatePrint'

/** The printed estimate's validity (FIX-010).
 *
 *  This sheet goes to the customer. It used to print the raw stored instant
 *  (`2026-10-31T20:59:59.000Z`) when a date was set, and "30 days from date of
 *  issue" when none was — a term nobody had set. It now prints the day in
 *  Riyadh with its Hijri reading, or says no date was set. */

const h = vi.hoisted(() => ({ estimate: {} as Record<string, unknown> }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rows = (key: string) => (key === 'estimates' ? [h.estimate] : [])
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
  return { ...actual, fetchEstimateLines: async () => ({ rows: [] }) }
})

const base = {
  _id: 'E1', id: 'EST-9001', cust: 'Noura Al-Qahtani', veh: 'Toyota Camry 2022', amount: '1,150 SAR',
  status: 'sent', subtotalHalalas: 100_000, taxHalalas: 15_000, totalHalalas: 115_000,
}

const render = () => renderWithProviders(<EstimatePrint />, { role: 'advisor', route: '/estimate-print?id=E1' })

beforeEach(() => {
  h.estimate = { ...base }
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
