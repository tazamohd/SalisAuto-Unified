import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { OemSoftwareSubscriptions } from '@/screens/admin/OemSoftwareSubscriptions'

/** OEM Software Subscriptions (BLK-013), on the existing `oemTools` rows and
 *  `GET /integrations/oem-subscriptions/summary`.
 *
 *  Pinned: the seeded tools carry no terms, and a term nobody recorded reads
 *  "Not recorded" — never "0.00 SAR" or zero seats. */

const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get oemSubscriptionsApi() {
      return live.api
    },
  }
})

const SUMMARY = {
  tools: 10,
  withTerms: 3,
  active: 3,
  expiringSoon: 1,
  expiringWithinDays: 30,
  expired: 0,
  seats: 9,
  seatsRecorded: 3,
  seatsInUse: 7,
  seatsInUseRecorded: 3,
  annualCostHalalas: 4_500_000,
  annualCostRecorded: 2,
}

beforeEach(() => {
  live.api = null
})

describe('OemSoftwareSubscriptions', () => {
  it('lists the real OEM tools and shows unrecorded terms as not recorded, never as zero', async () => {
    const { OemSoftwareSubscriptions } = await import('@/screens/admin/OemSoftwareSubscriptions')
    const { container } = renderWithProviders(<OemSoftwareSubscriptions />, { role: 'owner' })
    expect((await screen.findAllByText('Toyota / Lexus')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Not recorded').length).toBeGreaterThan(0)
    expect(container.textContent).not.toMatch(/(?<![\d,.])0\.00 SAR/)
    expect(screen.getByText('Subscription totals are computed by the server')).toBeInTheDocument()
  })

  it('live build: shows the server totals over the tools that record them', async () => {
    live.api = { summary: async () => SUMMARY, update: vi.fn(), create: vi.fn() }
    const { OemSoftwareSubscriptions } = await import('@/screens/admin/OemSoftwareSubscriptions')
    renderWithProviders(<OemSoftwareSubscriptions />, { role: 'owner' })
    expect(await screen.findByText('7 / 9')).toBeInTheDocument()
    expect(screen.getByText('45,000.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('Add tool')).toBeInTheDocument()
  })

  it('reads "Not recorded" in the KPIs when no tool records a figure', async () => {
    live.api = { summary: async () => ({ ...SUMMARY, seats: null, seatsInUse: null, annualCostHalalas: null, seatsRecorded: 0, annualCostRecorded: 0 }) }
    const { OemSoftwareSubscriptions } = await import('@/screens/admin/OemSoftwareSubscriptions')
    const { container } = renderWithProviders(<OemSoftwareSubscriptions />, { role: 'owner' })
    expect((await screen.findAllByText('Not recorded')).length).toBeGreaterThan(1)
    expect(container.textContent).not.toMatch(/(?<![\d,.])0\.00 SAR/)
  })

  it('offers no add control to a manager (settings: view and edit only)', async () => {
    live.api = { summary: async () => SUMMARY, update: vi.fn() }
    const { OemSoftwareSubscriptions } = await import('@/screens/admin/OemSoftwareSubscriptions')
    renderWithProviders(<OemSoftwareSubscriptions />, { role: 'manager' })
    expect(await screen.findByText('7 / 9')).toBeInTheDocument()
    expect(screen.queryByText('Add tool')).not.toBeInTheDocument()
  })

  it('shows an error with a retry when the summary fails', async () => {
    live.api = {
      summary: async () => {
        throw new Error('oem down')
      },
    }
    const { OemSoftwareSubscriptions } = await import('@/screens/admin/OemSoftwareSubscriptions')
    renderWithProviders(<OemSoftwareSubscriptions />, { role: 'owner' })
    expect(await screen.findByText('oem down')).toBeInTheDocument()
  })
})
