/** `openingBalanceRequest` — the validation a pilot's opening entry gets before
 *  it can touch the ledger.
 *
 *  Pure schema tests: no database. The route's own proof (chart provisioned,
 *  entry posted once, balances moved, tenants isolated) is
 *  `server/tests/opening-balances.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import { openingBalanceRequest } from '../src/entities/opening-balance'

/** A line of a trial balance: both sides are named, and exactly one of them is
 *  non-zero. The schema defaults the other side to 0, so naming it here says
 *  the same thing — but it also gives the fixture a type the compiler can
 *  check, which is the point of pinning this at all: `creditHalalas` is a
 *  `number` here rather than `number | undefined`, so the arithmetic the
 *  duplicate-account case performs cannot quietly produce `NaN`. */
interface Line {
  accountCode: string
  debitHalalas: number
  creditHalalas: number
}

const valid: { entryDate: string; ref: string; narration: string; lines: Line[] } = {
  entryDate: '2026-10-24',
  ref: 'TB-2026-10-24',
  narration: 'Opening balances as at 24 October 2026',
  lines: [
    { accountCode: '1000', debitHalalas: 84_250_000, creditHalalas: 0 },
    { accountCode: '1100', debitHalalas: 15_620_000, creditHalalas: 0 },
    { accountCode: '1200', debitHalalas: 23_480_000, creditHalalas: 0 },
    { accountCode: '2000', debitHalalas: 0, creditHalalas: 9_840_000 },
    { accountCode: '3000', debitHalalas: 0, creditHalalas: 113_510_000 },
  ],
}

const parse = (body: unknown) => openingBalanceRequest.safeParse(body)
const messages = (body: unknown): string[] => {
  const parsed = parse(body)
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.message)
}

describe('openingBalanceRequest', () => {
  it('accepts a balanced entry and keeps the line signs as separate integers', () => {
    const parsed = parse(valid)
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true)
    if (!parsed.success) return
    expect(parsed.data.lines[0]).toEqual({ accountCode: '1000', debitHalalas: 84_250_000, creditHalalas: 0 })
    expect(parsed.data.lines[4].creditHalalas).toBe(113_510_000)
    expect(parsed.data.lines[4].debitHalalas).toBe(0)
  })

  it('refuses an entry whose debits and credits differ', () => {
    const body = structuredClone(valid)
    body.lines[4].creditHalalas = 113_510_001
    expect(messages(body)).toContain('Journal entry debits must equal credits.')
  })

  it('refuses a single-line entry — double entry needs two sides', () => {
    const body = { ...valid, lines: [{ accountCode: '1000', debitHalalas: 100 }] }
    expect(messages(body).join(' ')).toMatch(/at least two lines/)
  })

  it('refuses a line that carries both a debit and a credit, or neither', () => {
    const both = structuredClone(valid)
    both.lines[0].creditHalalas = 1
    expect(messages(both)).toContain('a line carries either a debit or a credit, and a non-zero one')

    const neither = structuredClone(valid)
    neither.lines[0].debitHalalas = 0
    expect(messages(neither)).toContain('a line carries either a debit or a credit, and a non-zero one')
  })

  it('refuses the same account twice, so the entry reads as one balance per account', () => {
    const body = structuredClone(valid)
    body.lines.push({ accountCode: '1000', debitHalalas: 1, creditHalalas: 0 })
    body.lines[4].creditHalalas += 1
    expect(messages(body)).toContain('account 1000 appears more than once')
  })

  it('refuses money that is not an integer count of halalas', () => {
    const body = structuredClone(valid)
    body.lines[0].debitHalalas = 84_250_000.5
    expect(messages(body).join(' ')).toMatch(/integer count of halalas/)
  })

  it('refuses a negative amount rather than guessing the side', () => {
    const body = structuredClone(valid)
    body.lines[3].creditHalalas = -9_840_000
    expect(messages(body).join(' ')).toMatch(/money cannot be negative/)
  })

  it('refuses an account code that is not a chart code', () => {
    const body = structuredClone(valid)
    body.lines[0].accountCode = 'CASH'
    expect(messages(body)).toContain('an account code is 4 to 6 digits')
  })

  it('refuses a date that is not a calendar date', () => {
    expect(messages({ ...valid, entryDate: '2026-02-30' })).toContain('that calendar date does not exist')
    expect(messages({ ...valid, entryDate: '24/10/2026' })).toContain('a date is written YYYY-MM-DD')
  })

  it('refuses a zero-value entry', () => {
    const body = {
      ...valid,
      lines: [
        { accountCode: '1000', debitHalalas: 0 },
        { accountCode: '3000', creditHalalas: 0 },
      ],
    }
    expect(messages(body)).toContain('an opening entry needs a non-zero total')
  })

  it('refuses unknown keys rather than silently ignoring them', () => {
    expect(messages({ ...valid, orgId: '01JZZZZZZZZZZZZZZZZZZZZZZZ' }).join(' ')).toMatch(/Unrecognized key/)
  })
})
