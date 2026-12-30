import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
import { matchedReceiptIds, suggestionsFor } from '@/screens/finance/bank-recon-match'
import type { Receipt, Statement } from '@/screens/finance/bank-recon-parts'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { BankReconciliation } from '@/screens/finance/BankReconciliation'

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
const api = vi.hoisted(() => ({
  match: vi.fn(async () => ({})),
  /** `GET /bank-statements/match-queue`. Empty by default, so the cases that
   *  predate finance F2-10 exercise exactly what they did before: the
   *  same-amount receipt options the browser derives. */
  queue: vi.fn(async () => ({
    minScore: 40,
    suggestionLimit: 5,
    totals: { openCount: 0, matchedCount: 0, openCreditHalalas: 0, openCredit: '0.00 SAR', openDebitHalalas: 0, openDebit: '0.00 SAR' },
    linesWithSuggestions: 0,
    truncated: false,
    rows: [] as unknown[],
  })),
}))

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
    useWholeCollection: (key: string) => ({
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
  return { ...mod, matchStatementLine: api.match, bankMatchQueue: api.queue }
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
    matchedAccountPaymentId: null,
    matchedJournalEntryId: null,
    matchKind: 'none',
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
    api.queue.mockClear()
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
    await waitFor(() => expect(api.match).toHaveBeenCalledWith('L1', { kind: 'receipt', id: 'R1' }))
  })

  it('calls a receipt reconciled only when a statement line is matched to it', async () => {
    rows.receipts = [
      receipt({ _id: 'R1', id: 'RCT-1', status: 'cleared' }),
      receipt({ _id: 'R2', id: 'RCT-2', status: 'cleared' }),
    ]
    rows.bankStatements = [line({ matched: true, matchKind: 'receipt', matchedReceiptId: 'R2' })]
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })
    const table = screen.getByRole('table', { name: /book side/ })
    const rowOf = (code: string) => within(table).getByText(code).closest('tr') as HTMLElement
    expect(within(rowOf('RCT-1')).getByText('Received')).toBeInTheDocument()
    expect(within(rowOf('RCT-2')).getByText('Reconciled')).toBeInTheDocument()
    expect(within(table).queryByText('Cleared')).toBeNull()
  })

  it('sends no book entry when the reader chooses "no receipt"', async () => {
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })
    fireEvent.click(screen.getByRole('radio', { name: /No receipt/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Reconcile$/ }))
    await waitFor(() => expect(api.match).toHaveBeenCalledWith('L1', { kind: 'none' }))
  })

  it('shows a matched line as matched, with no reconcile action', async () => {
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })
    fireEvent.click(screen.getByRole('button', { name: /Bank fee/ }))
    expect(screen.getByText('Matched with no book entry')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Reconcile$/ })).not.toBeInTheDocument()
  })

  it('offers the server\u2019s ranked candidates, with their reasons, and sends the right kind', async () => {
    api.queue.mockResolvedValue({
      minScore: 40,
      suggestionLimit: 5,
      totals: { openCount: 1, matchedCount: 1, openCreditHalalas: 984_000, openCredit: '9,840.00 SAR', openDebitHalalas: 0, openDebit: '0.00 SAR' },
      linesWithSuggestions: 1,
      truncated: false,
      rows: [
        {
          _id: 'L1',
          statementDate: '2026-11-02',
          description: 'Incoming transfer',
          reference: 'REF-1',
          bankAccount: 'Main',
          amountHalalas: 984_000,
          amount: '9,840.00 SAR',
          direction: 'credit',
          suggestions: [
            {
              id: 'P7',
              kind: 'account_payment',
              code: null,
              label: 'Fleet Co on account',
              onDate: '2026-11-02',
              amountHalalas: 984_000,
              amount: '9,840.00 SAR',
              reference: 'REF-1',
              score: 100,
              confidence: 'high',
              reasons: ['amount_exact', 'same_day', 'reference_exact'],
              amountDeltaHalalas: 0,
              dayGap: 0,
            },
          ],
        },
      ],
    } as never)

    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })

    /* The server's wording, not a browser re-derivation: the kind, the
     * confidence and each reason it gave. */
    const ranked = await screen.findByRole('radio', { name: /Fleet Co on account/ })
    expect(ranked).toBeChecked()
    expect(screen.getByText('Strong match')).toBeInTheDocument()
    expect(screen.getByText(/Same amount · Same day · Same reference/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Reconcile$/ }))
    await waitFor(() => expect(api.match).toHaveBeenCalledWith('L1', { kind: 'account_payment', id: 'P7' }))
  })

  it('names what a matched line is matched to, by kind', async () => {
    rows.bankStatements = [
      line({ _id: 'L5', reference: 'REF-5', description: 'Supplier payment', direction: 'debit', matched: true, matchKind: 'journal_entry', matchedJournalEntryId: 'JE7' }),
    ]
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    renderScreen(BankReconciliation, { role: 'accountant' })
    expect(screen.getByText('Matched to a journal entry')).toBeInTheDocument()
  })

  it('reveals the import panel from the header, and only on a live build', async () => {
    const { BankReconciliation } = await import('@/screens/finance/BankReconciliation')
    const view = renderScreen(BankReconciliation, { role: 'accountant' })
    expect(screen.queryByText('Import a statement')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Import statement' }))
    expect(screen.getByText('Import a statement')).toBeInTheDocument()
    expect(
      screen.getByText(
        'No bank feed is connected, so lines are not fetched automatically. Import the statement your bank exports instead.',
      ),
    ).toBeInTheDocument()

    view.unmount()
    flags.live = false
    renderScreen(BankReconciliation, { role: 'accountant' })
    expect(screen.getByRole('button', { name: 'Import statement' })).toBeDisabled()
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
