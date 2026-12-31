import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { CreditNoteListRow, CreditNotesPage } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { RefundManagement } from '@/screens/accounting/RefundManagement'

/** Refund Management (BLK-013, Batch 4 pack S). Previously the feature kit's
 *  zero-stat page; it now reads `GET /credit-notes` and drives the existing
 *  credit-note actions.
 *
 *  Demo build: `creditNotesApi` is null, so the screen shows its empty state
 *  and the reason — no rows. Live build (accessor and `isLive` mocked): the
 *  rows and the server's whole-scope summary render, a refund goes out with an
 *  idempotency key, and a note whose refund is above the caller's ceiling has
 *  its button disabled with the ceiling the SERVER reported in `standing`. */

const live = vi.hoisted(() => ({
  isLive: false,
  api: null as Record<string, ReturnType<typeof vi.fn>> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return live.isLive
    },
    get creditNotesApi() {
      return live.api
    },
  }
})

function note(overrides: Partial<CreditNoteListRow>): CreditNoteListRow {
  return {
    _id: '01JCREDITNOTEXXXXXXXXXXXX1',
    id: 'CN-2031-0001',
    code: 'CN-2031-0001',
    invoiceId: '01JINVOICEXXXXXXXXXXXXXXX1',
    invoiceCode: 'INV-2031-0042',
    customerName: 'Ahmed Al-Rashid',
    status: 'issued',
    reasonCode: 'cancellation',
    reason: 'Supply cancelled',
    totalHalalas: 115_000,
    amount: '1,150 SAR',
    taxHalalas: 15_000,
    refundableHalalas: 115_000,
    refundedHalalas: 0,
    refundBalanceHalalas: 115_000,
    issuedAt: '2031-06-01T09:00:00.000Z',
    standing: {
      ceilingHalalas: 2_500_000,
      issueWithinCeiling: true,
      refundWithinCeiling: true,
      canIssue: false,
      canCancel: false,
      canRefund: true,
    },
    ...overrides,
  }
}

function page(rows: CreditNoteListRow[]): CreditNotesPage {
  return {
    rows,
    page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 },
    summary: {
      draftCount: 7,
      issuedCount: 31,
      cancelledCount: 2,
      refundOutstandingHalalas: 4_321_000,
      refundedHalalas: 876_500,
    },
  }
}

beforeEach(() => {
  live.isLive = false
  live.api = null
})

describe('RefundManagement — demo build', () => {
  it('shows the empty state and the live-API note, and no rows', async () => {
    const { RefundManagement } = await import('@/screens/accounting/RefundManagement')
    const { container } = renderWithProviders(<RefundManagement />, { role: 'accountant' })

    expect(await screen.findByText('No credit notes yet')).toBeInTheDocument()
    expect(screen.getByText('Refund Management')).toBeInTheDocument()
    expect(screen.getAllByText('Credit notes and refunds need the live API').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /New credit note/ })).toBeDisabled()
    expect(container.textContent).not.toContain('CN-')
    expect(container.textContent).not.toContain('Rejected')
  })
})

describe('RefundManagement — live build', () => {
  it('renders the rows and the server summary', async () => {
    live.isLive = true
    const list = vi.fn(async () => page([note({})]))
    live.api = { list }
    const { RefundManagement } = await import('@/screens/accounting/RefundManagement')
    renderWithProviders(<RefundManagement />, { role: 'accountant' })

    expect(await screen.findByText('CN-2031-0001')).toBeInTheDocument()
    expect(screen.getByText('INV-2031-0042')).toBeInTheDocument()
    expect(screen.getByText('Drafts awaiting issue')).toBeInTheDocument()
    expect(screen.getByText('31')).toBeInTheDocument()
    expect(screen.getByText('43,210.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('8,765.00 SAR')).toBeInTheDocument()
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ page: 1, pageSize: 25 }))
  })

  it('pays a refund with an idempotency key, defaulting to the refund balance', async () => {
    live.isLive = true
    const refund = vi.fn(async () => ({}))
    live.api = { list: vi.fn(async () => page([note({})])), refund }
    const { RefundManagement } = await import('@/screens/accounting/RefundManagement')
    renderWithProviders(<RefundManagement />, { role: 'accountant' })

    fireEvent.click(await screen.findByRole('button', { name: 'Refund CN-2031-0001' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Pay refund' }))
    await waitFor(() => expect(refund).toHaveBeenCalledTimes(1))
    const [id, input, key] = refund.mock.calls[0] as unknown as [string, { amountHalalas: number; method: string }, string]
    expect(id).toBe('01JCREDITNOTEXXXXXXXXXXXX1')
    expect(input).toMatchObject({ amountHalalas: 115_000, method: 'Bank transfer' })
    expect(key).toMatch(/^refund-.{8,}/)
  })

  it.each(['abc', '12abc', '1234,50'])('will not pay a refund of "%s"', async (typed) => {
    live.isLive = true
    /* A balance large enough that 1234,50 read as 123,450 would have passed. */
    live.api = { list: vi.fn(async () => page([note({ refundBalanceHalalas: 20_000_000 })])), refund: vi.fn() }
    renderWithProviders(<RefundManagement />, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Refund CN-2031-0001' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText(/Amount/), { target: { value: typed } })
    expect(within(dialog).getByRole('button', { name: 'Pay refund' })).toBeDisabled()
  })

  it('disables a refund above the ceiling the server reported, and says so', async () => {
    live.isLive = true
    live.api = {
      list: vi.fn(async () =>
        page([
          note({
            refundBalanceHalalas: 2_530_000,
            refundableHalalas: 2_530_000,
            standing: {
              ceilingHalalas: 2_500_000,
              issueWithinCeiling: true,
              refundWithinCeiling: false,
              canIssue: false,
              canCancel: false,
              canRefund: false,
            },
          }),
        ]),
      ),
    }
    const { RefundManagement } = await import('@/screens/accounting/RefundManagement')
    renderWithProviders(<RefundManagement />, { role: 'accountant' })

    const button = await screen.findByRole('button', { name: 'Refund CN-2031-0001' })
    expect(button).toBeDisabled()
    expect(screen.getAllByText(/Above your approval ceiling of 25,000\.00 SAR/).length).toBeGreaterThan(0)
  })

  it('issues a draft through the API', async () => {
    live.isLive = true
    const issue = vi.fn(async () => ({}))
    live.api = {
      list: vi.fn(async () =>
        page([
          note({
            status: 'draft',
            issuedAt: null,
            refundableHalalas: 0,
            refundBalanceHalalas: 0,
            standing: {
              ceilingHalalas: 2_500_000,
              issueWithinCeiling: true,
              refundWithinCeiling: true,
              canIssue: true,
              canCancel: true,
              canRefund: false,
            },
          }),
        ]),
      ),
      issue,
    }
    const { RefundManagement } = await import('@/screens/accounting/RefundManagement')
    renderWithProviders(<RefundManagement />, { role: 'accountant' })

    fireEvent.click(await screen.findByRole('button', { name: 'Issue CN-2031-0001' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Issue credit note' }))
    await waitFor(() => expect(issue).toHaveBeenCalledWith('01JCREDITNOTEXXXXXXXXXXXX1'))
  })
})
