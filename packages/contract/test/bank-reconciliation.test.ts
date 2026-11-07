/** The reconciliation ranking, and the import schema it feeds — Phase 3 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  Pure, no database. What is pinned here is the *ordering* promise the server
 *  route and the screen both rely on: a stronger signal never ranks below a
 *  weaker one, nothing is suggestable on coincidence alone, and nothing in
 *  this file auto-accepts anything at any score.
 */
import { describe, expect, it } from 'vitest'
import {
  BANK_STATEMENT_IMPORT_HEADER,
  BANK_STATEMENT_IMPORT_SPEC,
  bankStatementImportRow,
  bankStatementMatch,
} from '../src/entities'
import {
  BANK_MATCH_AMOUNT_TOLERANCE_HALALAS,
  BANK_MATCH_MIN_SCORE,
  bankDayGap,
  compareBankMatches,
  normaliseBankReference,
  scoreBankMatch,
} from '../src/rules'

const base = {
  lineAmountHalalas: 184_000,
  lineDate: '2026-07-20',
  lineReference: 'TRF-2026/0041',
  candidateAmountHalalas: 184_000,
  candidateDate: '2026-07-20',
  candidateReference: 'TRF 2026 0041',
}

describe('scoreBankMatch', () => {
  it('scores a full agreement at 100 and still does not decide', () => {
    const judged = scoreBankMatch(base)
    expect(judged.score).toBe(100)
    expect(judged.confidence).toBe('high')
    expect(judged.reasons).toEqual(['amount_exact', 'same_day', 'reference_exact'])
    expect(judged.suggestable).toBe(true)
    /* There is no `accept` or `autoMatch` field, by design: four identical
     * payments on one Tuesday produce four of these for one statement line. */
    expect(Object.keys(judged)).not.toContain('accept')
  })

  it('ranks the amount above the date above the reference', () => {
    const amountOnly = scoreBankMatch({
      ...base,
      candidateDate: '2026-09-01',
      candidateReference: null,
    })
    const dateOnly = scoreBankMatch({
      ...base,
      candidateAmountHalalas: 999_999,
      candidateReference: null,
    })
    const referenceOnly = scoreBankMatch({
      ...base,
      candidateAmountHalalas: 999_999,
      candidateDate: '2026-09-01',
    })
    expect(amountOnly.score).toBeGreaterThan(dateOnly.score)
    expect(dateOnly.score).toBeGreaterThan(referenceOnly.score)
  })

  it('makes an exact amount suggestable on its own, and a near amount not', () => {
    expect(
      scoreBankMatch({ ...base, candidateDate: '2026-12-31', candidateReference: null }).suggestable,
    ).toBe(true)
    const near = scoreBankMatch({
      ...base,
      candidateAmountHalalas: base.lineAmountHalalas - BANK_MATCH_AMOUNT_TOLERANCE_HALALAS,
      candidateDate: '2026-12-31',
      candidateReference: null,
    })
    expect(near.reasons).toEqual(['amount_near'])
    expect(near.score).toBeLessThan(BANK_MATCH_MIN_SCORE)
    expect(near.suggestable).toBe(false)
  })

  it('suggests a near amount once the date agrees', () => {
    const judged = scoreBankMatch({
      ...base,
      candidateAmountHalalas: base.lineAmountHalalas - 50,
      candidateReference: null,
    })
    expect(judged.reasons).toEqual(['amount_near', 'same_day'])
    expect(judged.amountDeltaHalalas).toBe(50)
    expect(judged.suggestable).toBe(true)
  })

  it('scores nothing for an amount outside the tolerance or a date outside the window', () => {
    const judged = scoreBankMatch({
      lineAmountHalalas: 184_000,
      lineDate: '2026-07-20',
      lineReference: null,
      candidateAmountHalalas: 184_000 + BANK_MATCH_AMOUNT_TOLERANCE_HALALAS + 1,
      candidateDate: '2026-08-20',
      candidateReference: null,
    })
    expect(judged.score).toBe(0)
    expect(judged.reasons).toEqual([])
    expect(judged.suggestable).toBe(false)
  })

  it('bands the date: same day, three days, seven days, then nothing', () => {
    const at = (date: string) =>
      scoreBankMatch({ ...base, candidateAmountHalalas: 1, candidateReference: null, candidateDate: date })
    expect(at('2026-07-20').reasons).toEqual(['same_day'])
    expect(at('2026-07-23').reasons).toEqual(['within_three_days'])
    expect(at('2026-07-27').reasons).toEqual(['within_seven_days'])
    expect(at('2026-07-28').reasons).toEqual([])
    /* Symmetric: a book entry dated after the bank line scores the same as one
     * dated before it. A card batch can post either way round. */
    expect(at('2026-07-17').reasons).toEqual(['within_three_days'])
  })

  it('does not throw on an unparseable date — it scores no date points', () => {
    const judged = scoreBankMatch({ ...base, candidateDate: 'not-a-date' })
    expect(judged.reasons).toEqual(['amount_exact', 'reference_exact'])
    expect(judged.dayGap).toBe(-1)
  })

  it('reads a partially matching reference, but not two short numbers coinciding', () => {
    const partial = scoreBankMatch({
      ...base,
      lineReference: 'TRF20260041',
      candidateReference: '0041',
    })
    expect(partial.reasons).toContain('reference_partial')
    const tooShort = scoreBankMatch({ ...base, lineReference: 'TRF20260041', candidateReference: '41' })
    expect(tooShort.reasons).not.toContain('reference_partial')
    expect(tooShort.reasons).not.toContain('reference_exact')
  })

  it('scores no reference points when either side has none', () => {
    expect(scoreBankMatch({ ...base, lineReference: null }).reasons).toEqual(['amount_exact', 'same_day'])
    expect(scoreBankMatch({ ...base, candidateReference: '  ' }).reasons).toEqual(['amount_exact', 'same_day'])
  })
})

describe('normaliseBankReference', () => {
  it('reads the three spellings one bank uses for one reference as one', () => {
    expect(normaliseBankReference('TRF-2026/0041')).toBe('TRF20260041')
    expect(normaliseBankReference('TRF 2026 0041')).toBe('TRF20260041')
    expect(normaliseBankReference('trf20260041')).toBe('TRF20260041')
  })

  it('is empty for nothing', () => {
    expect(normaliseBankReference(null)).toBe('')
    expect(normaliseBankReference(undefined)).toBe('')
    expect(normaliseBankReference(' --- ')).toBe('')
  })
})

describe('bankDayGap', () => {
  it('counts whole days, in either order, and spans a month end', () => {
    expect(bankDayGap('2026-07-20', '2026-07-20')).toBe(0)
    expect(bankDayGap('2026-07-20', '2026-07-23')).toBe(3)
    expect(bankDayGap('2026-07-23', '2026-07-20')).toBe(3)
    expect(bankDayGap('2026-07-31', '2026-08-02')).toBe(2)
  })

  it('is null for a date that is not one', () => {
    expect(bankDayGap('yesterday', '2026-07-20')).toBeNull()
  })
})

describe('compareBankMatches', () => {
  it('orders by score, then amount, then date, then id — and is stable', () => {
    const rows = [
      { id: 'c', score: 60, amountDeltaHalalas: 0, dayGap: 5 },
      { id: 'a', score: 100, amountDeltaHalalas: 0, dayGap: 0 },
      { id: 'b', score: 60, amountDeltaHalalas: 0, dayGap: 1 },
      { id: 'd', score: 60, amountDeltaHalalas: 0, dayGap: 1 },
    ]
    expect([...rows].sort(compareBankMatches).map((r) => r.id)).toEqual(['a', 'b', 'd', 'c'])
    /* Same input, same order, every time: a queue that reshuffled between two
     * reads of one statement would make the accountant distrust all of it. */
    expect([...rows].reverse().sort(compareBankMatches).map((r) => r.id)).toEqual(['a', 'b', 'd', 'c'])
  })
})

describe('the import row', () => {
  it('accepts a line and rejects one that is not a movement', () => {
    expect(
      bankStatementImportRow.safeParse({
        statementDate: '2026-07-20',
        description: 'Card settlement batch',
        amountHalalas: 894_000,
        direction: 'credit',
      }).success,
    ).toBe(true)
    expect(
      bankStatementImportRow.safeParse({
        statementDate: '2026-07-20',
        description: 'Nothing happened',
        amountHalalas: 0,
        direction: 'credit',
      }).success,
    ).toBe(false)
  })

  it('refuses a negative amount — the direction carries the sign', () => {
    expect(
      bankStatementImportRow.safeParse({
        statementDate: '2026-07-20',
        description: 'Fee',
        amountHalalas: -5_000,
        direction: 'debit',
      }).success,
    ).toBe(false)
  })

  it('refuses a direction that is neither', () => {
    expect(
      bankStatementImportRow.safeParse({
        statementDate: '2026-07-20',
        description: 'Fee',
        amountHalalas: 5_000,
        direction: 'outgoing',
      }).success,
    ).toBe(false)
  })

  it('publishes a template header that is exactly the accepted columns', () => {
    expect(BANK_STATEMENT_IMPORT_HEADER.split(',')).toEqual(
      BANK_STATEMENT_IMPORT_SPEC.columns.map((column) => column.name),
    )
  })
})

describe('the match body', () => {
  it('takes one book-side reference, or none', () => {
    const id = '01JAAAAAAAAAAAAAAAAAAAAAA1'
    expect(bankStatementMatch.safeParse({}).success).toBe(true)
    expect(bankStatementMatch.safeParse({ receiptId: id }).success).toBe(true)
    expect(bankStatementMatch.safeParse({ paymentId: id }).success).toBe(true)
    expect(bankStatementMatch.safeParse({ journalEntryId: id }).success).toBe(true)
  })

  it('refuses two, because a line is one movement', () => {
    const id = '01JAAAAAAAAAAAAAAAAAAAAAA1'
    const other = '01JAAAAAAAAAAAAAAAAAAAAAA2'
    expect(bankStatementMatch.safeParse({ receiptId: id, paymentId: other }).success).toBe(false)
    expect(bankStatementMatch.safeParse({ paymentId: id, journalEntryId: other }).success).toBe(false)
  })

  it('refuses anything else, so a match cannot smuggle an amount', () => {
    expect(bankStatementMatch.safeParse({ amountHalalas: 1 }).success).toBe(false)
  })
})
