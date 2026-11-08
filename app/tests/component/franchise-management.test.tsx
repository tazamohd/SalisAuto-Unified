import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type CollectionKey, type RoyaltySummary } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Franchise Management (BLK-013). Units come from `franchiseUnits`; the
 *  royalty due comes only from `GET /franchise/royalty-summary`, computed from
 *  the branch's issued invoices. The cases that matter: a fixture build names
 *  the missing aggregate instead of computing one, a unit whose agreement is
 *  not in force reads "Not in force" rather than 0, SAR and the old fixture's
 *  network revenue / compliance score never reappear. */

const live = vi.hoisted(() => ({ api: null as unknown }))
vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get adminRemainderApi() {
      return live.api
    },
  }
})

type Writable = Record<CollectionKey, { create: (input: unknown) => Promise<unknown>; list: (...args: unknown[]) => Promise<unknown> }>
const seed = (patch: Record<string, unknown>) => (repository as unknown as Writable).franchiseUnits.create(patch)

const SUMMARY: RoyaltySummary = {
  range: { from: '2026-09-01', to: '2026-09-26' },
  timezone: 'Asia/Riyadh',
  units: [
    {
      code: 'FRN-0001',
      branchId: '01JBRANCH00000000000000002',
      branchName: 'Jeddah',
      franchiseeName: 'Al-Noor Auto',
      status: 'active',
      royaltyRateBps: 750,
      feeHalalas: 0,
      window: { from: '2026-09-01', to: '2026-09-26' },
      invoiceCount: 2,
      revenueHalalas: 133_333,
      royaltyDueHalalas: 9_999,
    },
    {
      code: 'FRN-0002',
      branchId: '01JBRANCH00000000000000003',
      branchName: 'Dammam',
      franchiseeName: 'Prospective Partner',
      status: 'prospect',
      royaltyRateBps: 500,
      feeHalalas: 0,
      window: null,
      invoiceCount: null,
      revenueHalalas: null,
      royaltyDueHalalas: null,
    },
  ],
  totals: { units: 2, unitsWithWindow: 1, revenueHalalas: 133_333, royaltyDueHalalas: 9_999 },
  royaltyBase: 'issued_invoices_net_of_discount_ex_vat',
  royaltyPaidTracked: false,
  feeCollectedTracked: false,
}

beforeEach(() => {
  live.api = null
})

describe('FranchiseManagement', () => {
  it('shows the empty state and names the missing royalty aggregate on a fixture build', async () => {
    const { FranchiseManagement } = await import('@/screens/enterprise/FranchiseManagement')
    const { container } = renderWithProviders(<FranchiseManagement />, { role: 'owner' })
    expect(await screen.findByText('No franchise units yet')).toBeInTheDocument()
    expect(screen.getByText('franchise/royalty-summary')).toBeInTheDocument()
    for (const gone of ['Compliance', 'New Applications', 'Network total', '0%']) {
      expect(container.textContent).not.toContain(gone)
    }
  })

  it('lists a recorded unit with its rate in basis points shown as a percentage', async () => {
    await seed({
      id: 'FRN-0009',
      code: 'FRN-0009',
      branchId: '01JBRANCH00000000000000009',
      franchiseeName: 'Gulf Motors Franchise',
      franchiseeContact: null,
      agreementStart: '2026-01-01',
      agreementEnd: null,
      royaltyRateBps: 625,
      feeHalalas: 0,
      fee: '0 SAR',
      status: 'active',
      notes: null,
    })
    const { FranchiseManagement } = await import('@/screens/enterprise/FranchiseManagement')
    renderWithProviders(<FranchiseManagement />, { role: 'owner' })
    expect(await screen.findByText('Gulf Motors Franchise')).toBeInTheDocument()
    expect(screen.getByText('6.25%')).toBeInTheDocument()
  })

  it('live: shows the server’s royalty, and "Not in force" rather than 0 SAR for a prospect', async () => {
    live.api = { royaltySummary: async () => SUMMARY }
    const { FranchiseManagement } = await import('@/screens/enterprise/FranchiseManagement')
    renderWithProviders(<FranchiseManagement />, { role: 'owner' })
    expect((await screen.findAllByText('99.99 SAR')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Not in force').length).toBeGreaterThan(0)
    expect(screen.getByText(/no outstanding balance is shown/)).toBeInTheDocument()
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
  })

  it('live: renders the royalty error state when the aggregate fails', async () => {
    live.api = {
      royaltySummary: async () => {
        throw new Error('royalty unavailable')
      },
    }
    const { FranchiseManagement } = await import('@/screens/enterprise/FranchiseManagement')
    renderWithProviders(<FranchiseManagement />, { role: 'owner' })
    expect(await screen.findByText('royalty unavailable')).toBeInTheDocument()
  })
})
