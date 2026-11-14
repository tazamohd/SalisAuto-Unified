import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders, arabic } from './helpers/render'
import { AgingPanel } from '@/screens/accounting/AgingPanel'
import { PartnerLedger } from '@/screens/accounting/PartnerLedger'

/** The panel reads nothing until a partner is chosen, so every ledger case
 *  chooses one first — the same two clicks a reader makes. */
function choosePartner(label: string, id: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value: id } })
}

/** The aging panel and the partner ledger (finance F2-09).
 *
 *  Both render only what the server sent. What is pinned here is that neither
 *  recomputes it: the panel prints the server's buckets and its as-of date and
 *  does not re-bucket the rows against the browser's clock, and the ledger
 *  prints the server's running balance and opening balance rather than walking
 *  the rows itself. A screen that summed its own rows would report a page's
 *  worth of debt as the whole (§A10) — so the figures are asserted against the
 *  mocked response, and a response whose numbers do not add up is rendered as
 *  sent rather than quietly corrected.
 *
 *  Both are also checked in Arabic, since every string they own is theirs. */

const aging = vi.hoisted(() => ({ data: null as Record<string, unknown> | null }))
const ledger = vi.hoisted(() => ({ data: null as Record<string, unknown> | null }))
const partners = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }))
/** Which collection hook the partner picker reached for. The paged one sends
 *  no `pageSize`, so a live server answers with its default of 25 and a
 *  workshop's twenty-sixth partner cannot be chosen at all; the picker has no
 *  search and no pager to reach past it. Counted rather than asserted on the
 *  rendered options, because the fixture repository answers both hooks with
 *  everything and the difference only appears against an API. */
const reads = vi.hoisted(() => ({ whole: 0, paged: 0 }))

vi.mock('@/screens/accounting/useFinanceReports', () => ({
  useAging: () => ({ data: aging.data, isLoading: false, isError: false, error: null, refetch: () => undefined }),
  usePartnerLedger: () => ({ data: ledger.data, isLoading: false, isError: false, error: null, refetch: () => undefined }),
}))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...mod,
    useCollection: () => {
      reads.paged += 1
      return { data: partners.rows, isLoading: false, isError: false, error: null, refetch: () => undefined }
    },
    useWholeCollection: () => {
      reads.whole += 1
      return { data: partners.rows, isLoading: false, isError: false, error: null, refetch: () => undefined }
    },
  }
})

const BUCKETS = ['current', 'd1_30', 'd31_60', 'd61_90', 'd90_plus'] as const

function buckets(amounts: Partial<Record<(typeof BUCKETS)[number], number>>) {
  return BUCKETS.map((bucket) => ({ bucket, count: amounts[bucket] ? 1 : 0, balanceHalalas: amounts[bucket] ?? 0 }))
}

describe('the aging panel', () => {
  it('prints the server buckets, its as-of date, and its per-partner split', () => {
    aging.data = {
      side: 'receivable',
      asOf: '2026-06-30',
      totalHalalas: 1_500_00,
      openCount: 3,
      buckets: buckets({ current: 500_00, d90_plus: 1_000_00 }),
      partners: [
        { partnerId: 'P1', partnerName: 'Late Fleet Co', buckets: buckets({ d90_plus: 1_000_00 }), totalHalalas: 1_000_00 },
        { partnerId: null, partnerName: 'Walk-in', buckets: buckets({ current: 500_00 }), totalHalalas: 500_00 },
      ],
    }
    renderWithProviders(<AgingPanel side="receivable" />)

    /* The server's own as-of date, not today's. */
    expect(screen.getByText('(2026-06-30)')).toBeTruthy()
    expect(screen.getAllByText('1,000.00 SAR').length).toBeGreaterThan(0)
    expect(screen.getAllByText('500.00 SAR').length).toBeGreaterThan(0)
    /* A walk-in keeps its own row rather than being folded into one bucket. */
    expect(screen.getByText('Walk-in')).toBeTruthy()
    expect(screen.getByText('Late Fleet Co')).toBeTruthy()
  })

  it('renders the server order as given, without re-ranking the partners', () => {
    aging.data = {
      side: 'payable',
      asOf: '2026-06-30',
      totalHalalas: 300_00,
      openCount: 2,
      buckets: buckets({ current: 300_00 }),
      /* Deliberately not in the order the panel would choose: the smaller
       * total first. The panel must not reorder — the server ranked these. */
      partners: [
        { partnerId: 'S1', partnerName: 'Aaa Supplier', buckets: buckets({ current: 100_00 }), totalHalalas: 100_00 },
        { partnerId: 'S2', partnerName: 'Zzz Supplier', buckets: buckets({ current: 200_00 }), totalHalalas: 200_00 },
      ],
    }
    const { container } = renderWithProviders(<AgingPanel side="payable" buckets={false} />)
    const names = [...container.querySelectorAll('tbody tr')].map((row) => row.textContent ?? '')
    expect(names[0]).toContain('Aaa Supplier')
    expect(names[1]).toContain('Zzz Supplier')
    /* `buckets={false}` drops the strip the Accounts Payable summary already
     * prints, and keeps the per-supplier split. */
    expect(screen.queryByText('(2026-06-30)')).toBeNull()
  })

  it('says nothing is owed, in Arabic, when the report is empty', () => {
    aging.data = {
      side: 'receivable',
      asOf: '2026-06-30',
      totalHalalas: 0,
      openCount: 0,
      buckets: buckets({}),
      partners: [],
    }
    renderWithProviders(<AgingPanel side="receivable" />, { language: 'ar' })
    expect(screen.getByText(arabic('Nothing is owed to the workshop'))).toBeTruthy()
    expect(screen.getByText(arabic('By customer'))).toBeTruthy()
  })
})

describe('the partner ledger panel', () => {
  it('offers every partner, not the first page of them', () => {
    reads.whole = 0
    reads.paged = 0
    partners.rows = [{ _id: 'P1', name: 'Alpha Garage' }]
    renderWithProviders(<PartnerLedger />)
    expect(reads.whole, 'the picker reads the whole collection').toBeGreaterThan(0)
    expect(reads.paged, 'and not one page of it').toBe(0)
  })

  it('asks for a partner before reading anything', () => {
    ledger.data = null
    partners.rows = [{ _id: 'P1', name: 'Late Fleet Co' }]
    renderWithProviders(<PartnerLedger />)
    expect(screen.getByText('Choose a partner to read their account')).toBeTruthy()
  })

  it('prints the server running balance rather than walking the rows itself', () => {
    partners.rows = [{ _id: 'P1', name: 'Late Fleet Co' }]
    /* A response whose balance column does NOT follow from the debits and
     * credits: if the panel recomputed, it would print 100.00 on the second
     * row. The server owns the running balance — including an opening balance
     * the panel was never sent the rows for — so what must appear is 999.00. */
    ledger.data = {
      partnerId: 'P1',
      partnerName: 'Late Fleet Co',
      from: null,
      to: null,
      openingBalanceHalalas: 50_00,
      closingBalanceHalalas: 999_00,
      residualHalalas: 400_00,
      rows: [
        {
          lineId: 'L1',
          entryId: 'E1',
          entryCode: 'BILL-2026-0001',
          entryDate: '2026-02-01',
          journalCode: 'BILL',
          accountCode: '2000',
          accountName: 'Accounts Payable',
          ref: 'SUP-INV-1',
          narration: null,
          debitHalalas: 0,
          creditHalalas: 100_00,
          balanceHalalas: 1_050_00,
          residualHalalas: 400_00,
          matchingNumber: null,
        },
        {
          lineId: 'L2',
          entryId: 'E2',
          entryCode: 'PAY-2026-0001',
          entryDate: '2026-03-01',
          journalCode: 'BNK1',
          accountCode: '2000',
          accountName: 'Accounts Payable',
          ref: null,
          narration: 'Part payment',
          debitHalalas: 51_00,
          creditHalalas: 0,
          balanceHalalas: 999_00,
          residualHalalas: 0,
          matchingNumber: 'M0001',
        },
      ],
    }
    renderWithProviders(<PartnerLedger />)
    choosePartner('Choose the partner whose account to read', 'P1')

    /* The opening and closing balances the server computed. */
    expect(screen.getAllByText('50.00 SAR').length).toBeGreaterThan(0)
    expect(screen.getAllByText('999.00 SAR').length).toBeGreaterThan(0)
    /* The first row's balance is the server's, not debit − credit. */
    expect(screen.getByText('1,050.00 SAR')).toBeTruthy()
    /* A settled line reads as matched; an open one shows what is left. */
    expect(screen.getByText('Matched')).toBeTruthy()
    expect(screen.getByText('M0001')).toBeTruthy()
    expect(screen.getAllByText('400.00 SAR').length).toBeGreaterThan(0)
  })

  it('names the direction of the balance in words, in Arabic', () => {
    partners.rows = [{ _id: 'P1', name: 'Late Fleet Co' }]
    ledger.data = {
      partnerId: 'P1',
      partnerName: 'Late Fleet Co',
      from: null,
      to: null,
      openingBalanceHalalas: 0,
      closingBalanceHalalas: -250_00,
      residualHalalas: 0,
      rows: [],
    }
    const { container } = renderWithProviders(<PartnerLedger />, { language: 'ar' })
    choosePartner(arabic('Choose the partner whose account to read'), 'P1')
    /* A credit balance is money the workshop owes; a bare negative number is
     * read wrong as often as right, so the direction is said in words. */
    /* The direction sits in the same line as the amount, so the assertion is
     * on the rendered text rather than on an element of its own. */
    expect(container.textContent).toContain(arabic('owed by the workshop'))
    expect(screen.getByText(arabic('No movement on this account in this range'))).toBeTruthy()
  })
})
