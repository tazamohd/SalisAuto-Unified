import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite for the screen below (build-registry.mjs reads this exact form). */
import { WorkshopEstimate } from '@/screens/workshop/WorkshopEstimate'

/** The estimate board's validity line (FIX-010).
 *
 *  The board draws "Valid until 31 Oct 2026" with its Hijri reading under the
 *  summary. The date is the estimate's own `validUntil`, read as a day in
 *  Riyadh; a lapsed quote says so in words and is not offered for approval
 *  (the server refuses it); an estimate with no date says that, and no period
 *  is assumed for it. */

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rows = (key: string) => h.rows[key] ?? []
  const collection = (key: string) => ({
    async list() {
      return { rows: rows(key), page: { page: 1, pageSize: 200, total: rows(key).length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = rows(key).find((r: { _id?: string; id?: string }) => r._id === id || r.id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW', _version: 1 }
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

function board(estimate: Record<string, unknown>) {
  h.rows = {
    jobs: [
      { _id: 'J1', id: 'A1B2C3D4', cust: 'Noura Al-Qahtani', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'in_progress', pr: 'medium', stage: 'estimate' },
    ],
    estimates: [
      {
        _id: 'E1', id: 'EST-9001', cust: 'Noura Al-Qahtani', veh: 'Toyota Camry 2022', amount: '1,150 SAR',
        status: 'sent', jobCardId: 'J1', subtotalHalalas: 100_000, taxHalalas: 15_000, totalHalalas: 115_000,
        ...estimate,
      },
    ],
    inspectionFindings: [],
    cannedJobs: [],
    parts: [],
  }
}

const render = () =>
  renderWithProviders(<WorkshopEstimate />, { role: 'manager', route: '/workshop-estimate?id=A1B2C3D4' })

beforeEach(() => board({}))

describe('WorkshopEstimate — the quote’s validity (FIX-010)', () => {
  it('shows the day the price holds until, in both calendars, read in Riyadh', async () => {
    // 20:59:59Z is 23:59:59 in Riyadh on 31 October; a UTC reading would say
    // the same day, but 21:30Z would not — see the next case.
    board({ validUntil: '2099-10-31T20:59:59.000Z' })
    render()
    const line = (await screen.findByText('Valid until')).closest('p') as HTMLElement
    expect(line.textContent).toContain('31 Oct 2099')
    expect(line.textContent).toMatch(/هـ/)
  })

  it('reads a late-evening UTC instant as the next day in Riyadh', async () => {
    board({ validUntil: '2099-10-31T21:30:00.000Z' })
    render()
    const line = (await screen.findByText('Valid until')).closest('p') as HTMLElement
    expect(line.textContent).toContain('1 Nov 2099')
  })

  it('offers approval of a quote that is still valid', async () => {
    board({ validUntil: '2099-10-31T20:59:59.000Z' })
    render()
    await screen.findByText('Valid until')
    expect(screen.queryByText('This estimate has expired')).toBeNull()
    expect(screen.getByRole('button', { name: /Approve Estimate/i })).toBeEnabled()
  })

  it('says a lapsed quote has expired, with the date, and does not offer it for approval', async () => {
    board({ validUntil: '2020-01-31T20:59:59.000Z' })
    render()
    expect(await screen.findByText('This estimate has expired')).toBeInTheDocument()
    expect(screen.getByText(/It was valid until/).textContent).toContain('31 Jan 2020')
    expect(screen.getByRole('button', { name: /Approve Estimate/i })).toBeDisabled()
    expect(
      screen.getByText('This quote has lapsed, so it cannot be approved. The customer needs a quote with a current date.'),
    ).toBeInTheDocument()
    // Not the draft explanation, which is about a different state.
    expect(screen.queryByText(/A draft is not a quote yet/)).toBeNull()
  })

  it('treats an estimate marked expired as lapsed even with a future date', async () => {
    board({ status: 'expired', validUntil: '2099-10-31T20:59:59.000Z' })
    render()
    expect(await screen.findByText('This estimate has expired')).toBeInTheDocument()
    expect(screen.queryByText('Valid until')).toBeNull()
    expect(screen.getByRole('button', { name: /Approve Estimate/i })).toBeDisabled()
  })

  it('says when no date was set, and assumes no period', async () => {
    board({ validUntil: null })
    render()
    expect(await screen.findByText('No validity date was set on this estimate.')).toBeInTheDocument()
    expect(screen.queryByText('Valid until')).toBeNull()
    expect(screen.queryByText(/30 days/)).toBeNull()
  })

  it('states nothing about validity for a row that does not carry the field', async () => {
    render()
    await screen.findByText('Grand Total')
    await screen.findByRole('button', { name: /Approve Estimate/i })
    expect(screen.queryByText('Valid until')).toBeNull()
    expect(screen.queryByText('No validity date was set on this estimate.')).toBeNull()
    expect(screen.queryByText('This estimate has expired')).toBeNull()
  })
})
