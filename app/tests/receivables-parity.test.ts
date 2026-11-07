/** The receivables screens' transcribed rules, against the rules the server
 *  actually runs — Phase 2 of docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  `app/src/screens/accounting/receivables-api.ts` carries transcriptions of
 *  three contract rules, because the contract package is not one of the app's
 *  dependencies (the same constraint `ledger-balance.test.ts` exists for):
 *
 *   - `dueDateFor`     ← `packages/contract/src/entities/receivables.ts`
 *   - `checkAllocation`← `checkAllocationTotal`, `packages/contract/src/rules/receivables.ts`
 *   - `unallocatedOf`  ← `unallocatedHalalas`, the same file
 *
 *  and `apis-receivables.ts` carries the two vocabularies as constants
 *  (`AGING_BUCKET_KEYS`, `PAYMENT_TERM_KEYS`). A second implementation of a
 *  rule that decides whether money moves is only safe while something proves
 *  the two agree, and this is that something: the contract modules are
 *  imported directly — the same files the server calls — and each pair is
 *  driven over the same cases.
 *
 *  **If this file is deleted, those transcriptions must be deleted with it**
 *  and the forms left to the server's refusal.
 */
import { describe, expect, it } from 'vitest'
import {
  AGING_BUCKET_KEYS,
  PAYMENT_TERM_DAYS,
  PAYMENT_TERM_KEYS,
  checkAllocation,
  dueDateFor,
  unallocatedOf,
} from '@/screens/accounting/receivables-api'
import {
  AGING_BUCKETS,
  PAYMENT_TERMS,
  PAYMENT_TERM_DAYS as CONTRACT_TERM_DAYS,
  dueDateFor as contractDueDateFor,
} from '../../packages/contract/src/entities/receivables'
import {
  checkAllocationTotal,
  unallocatedHalalas,
} from '../../packages/contract/src/rules/receivables'

describe('the vocabularies are the contract’s, not the app’s own list', () => {
  it('the five aging buckets match, in order', () => {
    /* The app's constant exists only so a type can name a bucket — the figures
     * themselves come from the server, which carries the list in its own
     * response. It must still be the contract's list, in the contract's
     * order, or a table would render its columns in a different order from
     * the figures beside them. */
    expect(AGING_BUCKET_KEYS).toEqual([...AGING_BUCKETS])
  })

  it('the three payment terms and their day counts match', () => {
    expect(PAYMENT_TERM_KEYS).toEqual([...PAYMENT_TERMS])
    expect(PAYMENT_TERM_DAYS).toEqual(CONTRACT_TERM_DAYS)
  })
})

describe('dueDateFor agrees with the contract', () => {
  /* Dates chosen at the edges a day-arithmetic bug shows up: a month end, a
   * leap day, a year end, and a date in a month shorter than the term. */
  const DATES = [
    '2026-01-01',
    '2026-01-31',
    '2026-02-28',
    '2028-02-29',
    '2026-11-07',
    '2026-12-31',
    '2027-12-20',
  ]

  for (const date of DATES) {
    for (const term of PAYMENT_TERMS) {
      it(`${date} on ${term}`, () => {
        expect(dueDateFor(date, term)).toBe(contractDueDateFor(date, term))
      })
    }
  }

  it('a date the contract refuses, the form declines to preview rather than guessing', () => {
    /* The contract throws (a derived date from nonsense is worse than a
     * refusal); the form returns null, because a half-typed date is normal in
     * a form. Both decline — neither invents a date. */
    expect(() => contractDueDateFor('07-11-2026', 'net_30')).toThrow()
    expect(dueDateFor('07-11-2026', 'net_30')).toBeNull()
  })
})

describe('the allocation rule agrees with the contract', () => {
  const CASES: {
    name: string
    args: {
      amountHalalas: number
      allocatedHalalas: number
      lines: { invoiceId: string; amountHalalas: number }[]
    }
  }[] = [
    { name: 'no lines', args: { amountHalalas: 10_000, allocatedHalalas: 0, lines: [] } },
    {
      name: 'exactly the unallocated balance',
      args: {
        amountHalalas: 10_000,
        allocatedHalalas: 0,
        lines: [{ invoiceId: 'A', amountHalalas: 10_000 }],
      },
    },
    {
      name: 'one halala over',
      args: {
        amountHalalas: 10_000,
        allocatedHalalas: 0,
        lines: [{ invoiceId: 'A', amountHalalas: 10_001 }],
      },
    },
    {
      name: 'over, counting what is already allocated',
      args: {
        amountHalalas: 10_000,
        allocatedHalalas: 6_000,
        lines: [{ invoiceId: 'A', amountHalalas: 5_000 }],
      },
    },
    {
      name: 'two invoices, within the balance',
      args: {
        amountHalalas: 10_000,
        allocatedHalalas: 0,
        lines: [
          { invoiceId: 'A', amountHalalas: 4_000 },
          { invoiceId: 'B', amountHalalas: 6_000 },
        ],
      },
    },
    {
      name: 'the same invoice twice',
      args: {
        amountHalalas: 10_000,
        allocatedHalalas: 0,
        lines: [
          { invoiceId: 'A', amountHalalas: 1_000 },
          { invoiceId: 'A', amountHalalas: 2_000 },
        ],
      },
    },
    {
      name: 'a zero line',
      args: {
        amountHalalas: 10_000,
        allocatedHalalas: 0,
        lines: [{ invoiceId: 'A', amountHalalas: 0 }],
      },
    },
    {
      name: 'a negative line',
      args: {
        amountHalalas: 10_000,
        allocatedHalalas: 0,
        lines: [{ invoiceId: 'A', amountHalalas: -1 }],
      },
    },
    {
      name: 'nothing left to allocate',
      args: {
        amountHalalas: 10_000,
        allocatedHalalas: 10_000,
        lines: [{ invoiceId: 'A', amountHalalas: 1 }],
      },
    },
  ]

  for (const { name, args } of CASES) {
    it(name, () => {
      const contract = checkAllocationTotal(args)
      const form = checkAllocation(args)
      /* Both refuse, or neither does. */
      expect(form === null).toBe(contract === null)
      if (contract === null || form === null) return
      if ('message' in form) {
        /* The two fixed sentences must be the same sentence. */
        expect(form.message).toBe(contract.message)
      } else {
        /* The over-allocation sentence carries formatted money, so the form
         * returns the two figures and the caller formats them. What must
         * agree is the figures the contract put in its own sentence. */
        expect(contract.message).toContain(String(form.over.unallocatedHalalas / 100))
        expect(contract.message).toContain(String(form.over.askedHalalas / 100))
      }
    })
  }

  it('the unallocated balance is the same subtraction on both sides', () => {
    for (const [amount, allocated] of [
      [10_000, 0],
      [10_000, 10_000],
      [10_000, 3_333],
      [0, 0],
    ]) {
      expect(unallocatedOf({ amountHalalas: amount!, allocatedHalalas: allocated! })).toBe(
        unallocatedHalalas({ amountHalalas: amount!, allocatedHalalas: allocated! }),
      )
    }
  })
})
