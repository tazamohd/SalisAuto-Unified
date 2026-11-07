/** The bank-reconciliation screen's transcribed rules, against the rules the
 *  server actually runs — Phase 3 of docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  `app/src/screens/finance/bank-api.ts` and
 *  `app/src/data/repository/apis-bank.ts` carry transcriptions, because the
 *  contract package is not one of the app's dependencies (the same constraint
 *  `receivables-parity.test.ts` exists for):
 *
 *   - `compareSuggestions`      ← `compareBankMatches`, `packages/contract/src/rules/bank-reconciliation.ts`
 *   - `BANK_MATCH_KIND_KEYS`    ← `BANK_MATCH_KINDS`, `packages/contract/src/entities/bank-reconciliation.ts`
 *   - `BANK_MATCH_REASON_KEYS`  ← `BANK_MATCH_REASONS`, the rules file
 *   - `BANK_IMPORT_COLUMNS`     ← `BANK_STATEMENT_IMPORT_SPEC.columns`, the entity file
 *   - `importTemplateCsv()`     ← `BANK_STATEMENT_IMPORT_HEADER`, the same file
 *
 *  A second copy of an ordering that decides which book entry a bank line is
 *  offered as, or of the column set a file must carry, is only safe while
 *  something proves the two agree. This is that something: the contract
 *  modules are imported directly — the same files the server calls — and each
 *  pair is driven over the same cases.
 *
 *  It also pins the one thing the app deliberately does **not** transcribe:
 *  there is no second scorer, because every score arrives from the server.
 *
 *  **If this file is deleted, those transcriptions must be deleted with it**
 *  and the list left in the order the server sent it.
 */
import { describe, expect, it } from 'vitest'
import { BANK_IMPORT_COLUMNS, BANK_MATCH_KIND_KEYS, BANK_MATCH_REASON_KEYS } from '@/data/repository'
import {
  MATCH_KIND_LABEL,
  MATCH_REASON_LABEL,
  compareSuggestions,
  importTemplateCsv,
  rankSuggestions,
  targetFor,
} from '@/screens/finance/bank-api'
import {
  BANK_MATCH_KINDS,
  BANK_STATEMENT_IMPORT_HEADER,
  BANK_STATEMENT_IMPORT_SPEC,
} from '../../packages/contract/src/entities/bank-reconciliation'
import {
  BANK_MATCH_REASONS,
  compareBankMatches,
  scoreBankMatch,
} from '../../packages/contract/src/rules/bank-reconciliation'

describe('the vocabularies are the contract’s, not the app’s own list', () => {
  it('the four match kinds agree, in order', () => {
    expect(BANK_MATCH_KIND_KEYS).toEqual([...BANK_MATCH_KINDS])
  })

  it('the seven scoring reasons agree, in order', () => {
    expect(BANK_MATCH_REASON_KEYS).toEqual([...BANK_MATCH_REASONS])
  })

  it('the import columns agree with the spec the server validates against', () => {
    expect(BANK_IMPORT_COLUMNS).toEqual(BANK_STATEMENT_IMPORT_SPEC.columns.map((column) => column.name))
  })

  it('the downloadable template’s header is the contract’s header, exactly', () => {
    expect(importTemplateCsv().split('\n')[0]).toBe(BANK_STATEMENT_IMPORT_HEADER)
  })

  it('every reason and every kind has a label, and no label names one that does not exist', () => {
    /* An orphaned label is a string with no Arabic counterpart to prune and a
     * reason the screen would render as a raw key. */
    expect(Object.keys(MATCH_REASON_LABEL).sort()).toEqual([...BANK_MATCH_REASONS].sort())
    expect(Object.keys(MATCH_KIND_LABEL).sort()).toEqual([...BANK_MATCH_KINDS].sort())
  })
})

describe('compareSuggestions agrees with the contract’s compareBankMatches', () => {
  const suggestion = (
    id: string,
    score: number,
    amountDeltaHalalas: number,
    dayGap: number,
  ) => ({
    id,
    kind: 'receipt' as const,
    code: id,
    label: id,
    onDate: '2026-08-20',
    amountHalalas: 1_000,
    amount: 'SAR 10',
    reference: null,
    score,
    confidence: 'high' as const,
    reasons: [],
    amountDeltaHalalas,
    dayGap,
  })

  const cases = [
    [suggestion('a', 100, 0, 0), suggestion('b', 60, 0, 0)],
    [suggestion('a', 60, 0, 0), suggestion('b', 60, 50, 0)],
    [suggestion('a', 60, 0, 1), suggestion('b', 60, 0, 5)],
    [suggestion('a', 60, 0, 0), suggestion('b', 60, 0, 0)],
    [suggestion('z', 60, 0, 0), suggestion('a', 60, 0, 0)],
  ]

  it('returns the same sign on every pair', () => {
    for (const [left, right] of cases) {
      expect(Math.sign(compareSuggestions(left!, right!))).toBe(
        Math.sign(compareBankMatches(left!, right!)),
      )
      expect(Math.sign(compareSuggestions(right!, left!))).toBe(
        Math.sign(compareBankMatches(right!, left!)),
      )
    }
  })

  it('sorts a whole list into the same order', () => {
    const rows = [
      suggestion('c', 60, 0, 5),
      suggestion('a', 100, 0, 0),
      suggestion('b', 60, 0, 1),
      suggestion('d', 60, 0, 1),
    ]
    expect(rankSuggestions(rows).map((row) => row.id)).toEqual(
      [...rows].sort(compareBankMatches).map((row) => row.id),
    )
  })

  it('does not mutate the list it was given', () => {
    const rows = [suggestion('b', 60, 0, 0), suggestion('a', 100, 0, 0)]
    rankSuggestions(rows)
    expect(rows.map((row) => row.id)).toEqual(['b', 'a'])
  })
})

describe('targetFor sends exactly one reference, by kind', () => {
  const of = (kind: 'receipt' | 'payment' | 'journal_entry') => ({
    id: '01JAAAAAAAAAAAAAAAAAAAAAA1',
    kind,
    code: null,
    label: 'x',
    onDate: '2026-08-20',
    amountHalalas: 1,
    amount: 'SAR 0.01',
    reference: null,
    score: 60,
    confidence: 'low' as const,
    reasons: [],
    amountDeltaHalalas: 0,
    dayGap: 0,
  })

  it('names the right field and only that field', () => {
    expect(targetFor(of('receipt'))).toEqual({ receiptId: '01JAAAAAAAAAAAAAAAAAAAAAA1' })
    expect(targetFor(of('payment'))).toEqual({ paymentId: '01JAAAAAAAAAAAAAAAAAAAAAA1' })
    expect(targetFor(of('journal_entry'))).toEqual({ journalEntryId: '01JAAAAAAAAAAAAAAAAAAAAAA1' })
    for (const kind of ['receipt', 'payment', 'journal_entry'] as const) {
      expect(Object.keys(targetFor(of(kind)))).toHaveLength(1)
    }
  })
})

describe('the app deliberately does not score a match itself', () => {
  it('the contract is the only scorer, and the app module exports no equivalent', async () => {
    /* Every score, band, delta and gap on the screen is the server's. A second
     * scorer here would be a second opinion about which book entry a bank line
     * is, and the two would drift the first time a weight changed. */
    const module = (await import('@/screens/finance/bank-api')) as Record<string, unknown>
    expect(Object.keys(module).some((name) => /score/i.test(name))).toBe(false)
    /* And the contract's scorer still works, so the omission is a choice and
     * not a missing import. */
    expect(
      scoreBankMatch({
        lineAmountHalalas: 1_000,
        lineDate: '2026-08-20',
        lineReference: null,
        candidateAmountHalalas: 1_000,
        candidateDate: '2026-08-20',
        candidateReference: null,
      }).score,
    ).toBe(85)
  })
})
