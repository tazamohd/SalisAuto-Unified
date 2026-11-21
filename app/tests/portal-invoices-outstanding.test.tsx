import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { ClientPortalInvoices } from '@/screens/portals/client/ClientPortalInvoices'
import { PortalInvoices } from '@/screens/portals/misc/PortalInvoices'
import { renderWithProviders } from './helpers/render'

/** "Amount Due" / "Outstanding" used to be a permanent dash although
 *  `GET /portal/customer/summary` already returns the customer's outstanding
 *  balance, summed by the server over their own invoices. The tiles now show
 *  that figure, and still the "not known" mark when there is no answer. */

const api = vi.hoisted(() => ({
  present: true,
  summary: vi.fn(),
}))

vi.mock('@/data/repository/apis-finance-portal', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository/apis-finance-portal')>()
  return {
    ...mod,
    get portalApi() {
      return api.present ? { customerSummary: api.summary } : null
    },
  }
})

const summary = (outstandingHalalas: number) => ({
  counts: {
    activeJobs: 0,
    readyJobs: 0,
    estimatesAwaiting: 0,
    estimatesAwaitingHalalas: 0,
    invoicesOutstanding: 2,
    outstandingHalalas,
    upcomingAppointments: 0,
  },
  jobs: [],
  nextAppointment: null,
  latestReplies: [],
})

beforeEach(() => {
  api.present = true
  api.summary.mockReset()
})

describe.each([
  ['ClientPortalInvoices', ClientPortalInvoices, 'Amount Due'],
  ['PortalInvoices', PortalInvoices, 'Outstanding'],
] as const)('%s', (_name, Screen, label) => {
  it(`shows the server's outstanding balance on "${label}"`, async () => {
    api.summary.mockResolvedValue(summary(1_234_550))
    renderWithProviders(<Screen />, { role: 'customer' })
    expect(await screen.findByText(/12,345\.50/)).toBeInTheDocument()
    expect(api.summary).toHaveBeenCalled()
  })

  it('keeps the not-known mark when there is no API to ask', async () => {
    api.present = false
    renderWithProviders(<Screen />, { role: 'customer' })
    expect(await screen.findByText(label)).toBeInTheDocument()
    expect(screen.queryByText(/12,345\.50/)).not.toBeInTheDocument()
    expect(api.summary).not.toHaveBeenCalled()
  })
})
