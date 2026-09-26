import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Customer Loyalty (BLK-013 wave 2, pack AG). Graduated from a FeatureDef of
 *  literal zeros onto the append-only points ledger. The balance shown is the
 *  server's SUM over the ledger; an earn offers the server's own points for a
 *  paid invoice and sends only the invoice id. */

const live = vi.hoisted(() => ({ api: null as Record<string, ReturnType<typeof vi.fn>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get loyaltyApi() {
      return live.api
    },
  }
})

const MEMBER = {
  customerId: '01ARZ3NDEKTSV4RRFFQ69G5FC1',
  name: 'Layla Haddad',
  phone: '+966500000001',
  balance: 640,
  lifetime: 1200,
  entries: 3,
  tier: 'Gold',
  lastEntryAt: '2026-09-20T10:00:00.000Z',
}

const LEDGER = {
  customer: { id: MEMBER.customerId, name: 'Layla Haddad', phone: '+966500000001' },
  balance: 640,
  lifetime: 1200,
  entryCount: 2,
  tier: { name: 'Gold', minLifetimePoints: 1000 },
  nextTier: null,
  entries: [
    {
      id: '01ARZ3NDEKTSV4RRFFQ69G5FE2',
      kind: 'redeem',
      points: -560,
      source: 'staff',
      spendHalalas: null,
      invoiceId: null,
      invoiceCode: null,
      reversesEntryId: null,
      reversedByEntryId: null,
      note: 'Free oil change',
      createdAt: '2026-09-20T10:00:00.000Z',
      createdBy: null,
    },
    {
      id: '01ARZ3NDEKTSV4RRFFQ69G5FE1',
      kind: 'earn',
      points: 1200,
      source: 'invoice',
      spendHalalas: 120_000,
      invoiceId: '01ARZ3NDEKTSV4RRFFQ69G5FI1',
      invoiceCode: 'INV-2026-0901',
      reversesEntryId: null,
      reversedByEntryId: null,
      note: null,
      createdAt: '2026-09-19T10:00:00.000Z',
      createdBy: null,
    },
  ],
  earnableInvoices: [{ id: '01ARZ3NDEKTSV4RRFFQ69G5FI2', code: 'INV-2026-0950', status: 'paid', paidHalalas: 45_000, points: 450 }],
}

beforeEach(() => {
  live.api = null
})

describe('CustomerLoyalty', () => {
  it('fixture: names the missing API instead of inventing members', async () => {
    const { CustomerLoyalty } = await import('@/screens/marketing/CustomerLoyalty')
    const { container } = renderWithProviders(<CustomerLoyalty />, { role: 'advisor' })
    expect(await screen.findByText('Customer loyalty needs the live API')).toBeInTheDocument()
    /* The old FeatureDef tiles, which were literal zeros. */
    for (const gone of ['Enrolled Members', 'Points Issued', 'Expiring Soon']) {
      expect(container.textContent).not.toContain(gone)
    }
  })

  it('live: an empty ledger is an empty state, not a zero row', async () => {
    live.api = { members: vi.fn().mockResolvedValue({ total: 0, limit: 200, rows: [] }) }
    const { CustomerLoyalty } = await import('@/screens/marketing/CustomerLoyalty')
    renderWithProviders(<CustomerLoyalty />, { role: 'advisor' })
    expect(await screen.findByText('No loyalty members yet')).toBeInTheDocument()
  })

  it('live: a failed read is an error state', async () => {
    live.api = { members: vi.fn().mockRejectedValue(new Error('boom')) }
    const { CustomerLoyalty } = await import('@/screens/marketing/CustomerLoyalty')
    renderWithProviders(<CustomerLoyalty />, { role: 'advisor' })
    expect(await screen.findByText('boom')).toBeInTheDocument()
  })

  it('live: lists members, opens a ledger, and shows the server’s balance and entries', async () => {
    live.api = {
      members: vi.fn().mockResolvedValue({ total: 1, limit: 200, rows: [MEMBER] }),
      customerLedger: vi.fn().mockResolvedValue(LEDGER),
      addEntry: vi.fn(),
      reverse: vi.fn(),
    }
    const user = userEvent.setup()
    const { CustomerLoyalty } = await import('@/screens/marketing/CustomerLoyalty')
    renderWithProviders(<CustomerLoyalty />, { role: 'advisor' })
    await user.click(await screen.findByText('Layla Haddad'))
    expect(await screen.findByText('INV-2026-0901')).toBeInTheDocument()
    expect(live.api.customerLedger).toHaveBeenCalledWith(MEMBER.customerId)
    expect(screen.getByText('-560')).toBeInTheDocument()
    expect(screen.getByText('+1,200')).toBeInTheDocument()
    expect(screen.getByText('The ledger is append-only')).toBeInTheDocument()
  })

  it('live: earning sends only the invoice id — the points are the server’s', async () => {
    live.api = {
      members: vi.fn().mockResolvedValue({ total: 1, limit: 200, rows: [MEMBER] }),
      customerLedger: vi.fn().mockResolvedValue(LEDGER),
      addEntry: vi.fn().mockResolvedValue({ entry: LEDGER.entries[1], balance: 1090 }),
      reverse: vi.fn(),
    }
    const user = userEvent.setup()
    const { CustomerLoyalty } = await import('@/screens/marketing/CustomerLoyalty')
    renderWithProviders(<CustomerLoyalty />, { role: 'advisor' })
    await user.click(await screen.findByText('Layla Haddad'))
    await screen.findByText('INV-2026-0950')
    await user.click(screen.getByRole('button', { name: /Earn 450/ }))
    await waitFor(() => {
      expect(live.api!.addEntry).toHaveBeenCalledWith(MEMBER.customerId, { kind: 'earn', invoiceId: '01ARZ3NDEKTSV4RRFFQ69G5FI2' })
    })
  })

  it('live: reversing an entry calls the reversal endpoint, never an edit', async () => {
    live.api = {
      members: vi.fn().mockResolvedValue({ total: 1, limit: 200, rows: [MEMBER] }),
      customerLedger: vi.fn().mockResolvedValue(LEDGER),
      addEntry: vi.fn(),
      reverse: vi.fn().mockResolvedValue({ entry: LEDGER.entries[0], balance: 1200 }),
    }
    const user = userEvent.setup()
    const { CustomerLoyalty } = await import('@/screens/marketing/CustomerLoyalty')
    renderWithProviders(<CustomerLoyalty />, { role: 'advisor' })
    await user.click(await screen.findByText('Layla Haddad'))
    await screen.findByText('INV-2026-0901')
    await user.click(screen.getAllByRole('button', { name: /Reverse/ })[0]!)
    await waitFor(() => expect(live.api!.reverse).toHaveBeenCalledWith('01ARZ3NDEKTSV4RRFFQ69G5FE2'))
  })
})
