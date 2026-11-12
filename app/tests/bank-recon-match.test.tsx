import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
import { matchedReceiptIds, suggestionsFor } from '@/screens/finance/bank-recon-match'
import type { Receipt, Statement } from '@/screens/finance/bank-recon-parts'

/** The finance-flow BankRec board's desktop panels: the statement lines beside
 *  the match for the selected line, the stage rail and the three counts.
 *
 *  `isLive` is toggled through a mock of `@/data/repository`, the collections
 *  are mocked, and the one write — `matchStatementLine` — is a spy, so what is
 *  under test is which receipt the screen sends, never a network call. */

const flags = vi.hoisted(() => ({ live: true }))
const rows = vi.hoisted(() => ({
  receipts: [] as Record<string, unknown>[],
  bankStatements: [] as Record<string, unknown>[],
}))
const api = vi.hoisted(() => ({ match: vi.fn(async () => ({})) }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return flags.live
    },
  }
})

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: (rows as Record<string, Record<string, unknown>[]>)[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

vi.mock('@/screens/finance/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/finance/api')>()
  return { ...mod, matchStatementLine: api.match }
})

function line(over: Partial<Statement> = {}): Statement {
  return {
    _id: 'L1',
    date: '2026-11-02',
    description: 'Incoming transfer',
    reference: 'REF-1',
    account: 'Main',
    amount: '9,840 SAR',
    amountHalalas: 984_000,
    direction: 'credit',
    matched: false,
    matchedReceiptId: null,
    ...over,
  } as Statement
}

function receipt(over: Record<string, unknown> = {}): Receipt {
  return {
    _id: 'R1',
    id: 'RCT-0377',
    customer: 'Fleet Co',
    invoice: 'INV-0377',
    status: 'pending',
    amountHalalas: 984_000,
    ...over,
  } as unknown as Receipt
}

describe('suggestionsFor', () => {
  it('offers a receipt of exactly the same halalas for money in', () => {
    const found = suggestionsFor(line(), [receipt(), receipt({ _id: 'R2', id: 'RCT-2', amountHalalas: 984_001 })], new Set())
    expect(found.map((r) => r.id)).toEqual(['RCT-0377'])
  })

  it('offers nothing for money out, a matched line, or a receipt already taken', () => {
    expect(suggestionsFor(line({ direction: 'debit' }), [receipt()], new Set())).toEqual([])
    expect(suggestionsFor(line({ matched: true }), [receipt()], new Set())).toEqual([])
    expect(suggestionsFor(line(), [receipt()], new Set(['R1']))).toEqual([])
  })

  it('collects the receipts lines are already matched to', () => {
    const ids = matchedReceiptIds([line({ matched: true, matchedReceiptId: 'R9' }), line({ _id: 'L2' })])
    expect([...ids]).toEqual(['R9'])
  })
})

describe('BankReconciliation — finance-flow desktop', () => {
  beforeEach(() => {
    flags.live = true
    api.match.mockClear()
    setViewportWidth(1280)
    rows.receipts = [receipt()]
    rows.bankStatements = [
      line({ _id: 'L0', reference: 'REF-0', description: 'Bank fee', direction: 'debit', amountHalalas: 3_450, matched: true }),
      line(),
    ]
  })

  afterEach(() => {
    flags.live = false
    rows.receipts = []
    rows.bankStatements = []
  })

  it('shows the counts, not a sum, and puts the rail on Match while a line is open', async () => {
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })
    const open = screen.getByText('To reconcile').closest('div')?.parentElement as HTMLElement
    expect(within(open).getByText('1')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Workflow' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Step 2 of 4: Match — /)).toHaveAttribute('aria-current', 'step')
  })

  it('marks the open line suggested and pre-selects the same-amount receipt', async () => {
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })
    expect(screen.getByRole('button', { name: /Incoming transfer/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Suggested')).toBeInTheDocument()
    expect(screen.getByText('Same amount')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Reconcile$/ }))
    await waitFor(() => expect(api.match).toHaveBeenCalledWith('L1', 'R1'))
  })

  it('sends no receipt when the reader chooses "no receipt"', async () => {
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })
    fireEvent.click(screen.getByRole('radio', { name: /No receipt/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Reconcile$/ }))
    await waitFor(() => expect(api.match).toHaveBeenCalledWith('L1', undefined))
  })

  it('shows a matched line as matched, with no reconcile action', async () => {
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: /Bank fee/ }))
    expect(screen.getByText('Matched with no receipt')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Reconcile$/ })).not.toBeInTheDocument()
  })

  it('keeps the workshop-flow phone composition below the breakpoint', async () => {
    setViewportWidth(390)
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })
    // The phone board's decision panel, not the desktop's match panel or menu.
    expect(screen.getByText('Needs your decision')).toBeInTheDocument()
    expect(screen.queryByText('Match the selected line')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Accounting menu' })).not.toBeInTheDocument()
  })
})
