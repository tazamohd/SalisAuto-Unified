/** S3-T4 — the credit-note arithmetic, pure.
 *
 *  The property that matters is not "one note is priced right" but "no run of
 *  notes can ever credit more than the invoice, and crediting everything
 *  returns the invoice to the halala". Pricing each note on its own drifts a
 *  halala per note; `computeCreditNoteTotals` differences cumulative totals so
 *  the notes telescope. The worked vector pins the rounding, and the seeded
 *  property loop pins the invariant across random invoices and partitions.
 */
import { describe, expect, it } from 'vitest'
import {
  applyCreditToInvoice,
  checkCreditQuantity,
  checkPayment,
  computeCreditNoteTotals,
  computeInvoiceTotals,
  creditedTotals,
  quantityToMilli,
  type InvoiceTotals,
  type LineInput,
} from '@salis/contract/rules'
import { creditNoteCreate, creditQuantity } from '@salis/contract'

const ZERO = { subtotalHalalas: 0, discountHalalas: 0, taxHalalas: 0, totalHalalas: 0 }

function add(a: InvoiceTotals, b: InvoiceTotals): InvoiceTotals {
  return {
    subtotalHalalas: a.subtotalHalalas + b.subtotalHalalas,
    discountHalalas: a.discountHalalas + b.discountHalalas,
    taxHalalas: a.taxHalalas + b.taxHalalas,
    totalHalalas: a.totalHalalas + b.totalHalalas,
  }
}

/** Credits `steps` (line index, milli-qty) in order against `lines`, and
 *  returns every note plus their sum. */
function creditRun(
  header: InvoiceTotals,
  lines: readonly LineInput[],
  steps: readonly (readonly [number, number])[],
) {
  const credited = lines.map(() => 0)
  const notes: InvoiceTotals[] = []
  let sum: InvoiceTotals = ZERO
  for (const [index, milli] of steps) {
    const before = lines.map((l, i) => ({ qty: credited[i]! / 1000, unitPriceHalalas: l.unitPriceHalalas }))
    credited[index]! += milli
    const after = lines.map((l, i) => ({ qty: credited[i]! / 1000, unitPriceHalalas: l.unitPriceHalalas }))
    const note = computeCreditNoteTotals(header, before, after)
    notes.push(note)
    sum = add(sum, note)
  }
  return { notes, sum }
}

describe('computeCreditNoteTotals — the worked rounding vector', () => {
  /* L1 3 × 33.33, L2 1 × 10.01, discount 5.00. Header 11000 / 500 / 1575 / 12075. */
  const lines: LineInput[] = [
    { qty: 3, unitPriceHalalas: 3333 },
    { qty: 1, unitPriceHalalas: 1001 },
  ]
  const header = computeInvoiceTotals(lines, 500)

  it('has the header the vector assumes', () => {
    expect(header).toEqual({ subtotalHalalas: 11000, discountHalalas: 500, taxHalalas: 1575, totalHalalas: 12075 })
  })

  it('prices 1×L1, then 2×L1, then L2 to exactly the header', () => {
    const { notes, sum } = creditRun(header, lines, [
      [0, 1000],
      [0, 2000],
      [1, 1000],
    ])
    expect(notes[0]).toEqual({ subtotalHalalas: 3333, discountHalalas: 152, taxHalalas: 477, totalHalalas: 3658 })
    expect(notes[1]).toEqual({ subtotalHalalas: 6666, discountHalalas: 303, taxHalalas: 955, totalHalalas: 7318 })
    expect(notes[2]).toEqual({ subtotalHalalas: 1001, discountHalalas: 45, taxHalalas: 143, totalHalalas: 1099 })
    expect(sum).toEqual(header)
  })

  it('credits everything at once to exactly the header', () => {
    expect(creditedTotals(header, lines)).toEqual(header)
  })

  it('each note keeps total = subtotal − discount + tax', () => {
    const { notes } = creditRun(header, lines, [
      [1, 1000],
      [0, 1000],
      [0, 1000],
      [0, 1000],
    ])
    for (const n of notes) {
      expect(n.totalHalalas).toBe(n.subtotalHalalas - n.discountHalalas + n.taxHalalas)
    }
  })
})

describe('computeCreditNoteTotals — property: never negative, never over, exact when complete', () => {
  /* A small deterministic PRNG, so a failure reproduces. */
  function mulberry32(seed: number) {
    let a = seed >>> 0
    return () => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  it('holds for 400 random invoices, partitions and orders', () => {
    const rand = mulberry32(0x5a11_5a)
    const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1))
    for (let trial = 0; trial < 400; trial++) {
      const lineCount = int(1, 6)
      const lines: LineInput[] = []
      for (let i = 0; i < lineCount; i++) {
        /* Quantities to three decimals, including fractions like 0.7. */
        lines.push({ qty: int(1, 5000) / 1000 + int(0, 4), unitPriceHalalas: int(0, 250_000) })
      }
      const subtotal = computeInvoiceTotals(lines, 0).subtotalHalalas
      const discount = rand() < 0.3 ? 0 : int(0, subtotal)
      const header = computeInvoiceTotals(lines, discount)

      /* Split each line's quantity into 1–4 random chunks, then shuffle. */
      const steps: [number, number][] = []
      lines.forEach((line, index) => {
        let left = quantityToMilli(line.qty)
        const parts = int(1, 4)
        for (let p = 0; p < parts - 1 && left > 1; p++) {
          const chunk = int(1, left - 1)
          steps.push([index, chunk])
          left -= chunk
        }
        steps.push([index, left])
      })
      for (let i = steps.length - 1; i > 0; i--) {
        const j = int(0, i)
        ;[steps[i], steps[j]] = [steps[j]!, steps[i]!]
      }

      const { notes, sum } = creditRun(header, lines, steps)
      let running: InvoiceTotals = ZERO
      for (const note of notes) {
        expect(note.subtotalHalalas).toBeGreaterThanOrEqual(0)
        expect(note.discountHalalas).toBeGreaterThanOrEqual(0)
        expect(note.taxHalalas).toBeGreaterThanOrEqual(0)
        expect(note.totalHalalas).toBeGreaterThanOrEqual(0)
        running = add(running, note)
        expect(running.totalHalalas).toBeLessThanOrEqual(header.totalHalalas)
        expect(running.taxHalalas).toBeLessThanOrEqual(header.taxHalalas)
      }
      expect(sum, `trial ${trial}`).toEqual(header)
    }
  })

  it('credits 0.7 × 3 lines one line at a time to exactly the header', () => {
    const lines: LineInput[] = [
      { qty: 0.7, unitPriceHalalas: 45 },
      { qty: 0.7, unitPriceHalalas: 45 },
      { qty: 0.7, unitPriceHalalas: 45 },
    ]
    const header = computeInvoiceTotals(lines, 0)
    expect(header.subtotalHalalas).toBe(95)
    const { sum } = creditRun(header, lines, [
      [0, 700],
      [1, 700],
      [2, 700],
    ])
    expect(sum).toEqual(header)
  })

  it('a fully discounted invoice credits tax 0 without dividing by zero', () => {
    const lines: LineInput[] = [{ qty: 2, unitPriceHalalas: 1000 }]
    const header = computeInvoiceTotals(lines, 2000)
    expect(header).toEqual({ subtotalHalalas: 2000, discountHalalas: 2000, taxHalalas: 0, totalHalalas: 0 })
    const { notes, sum } = creditRun(header, lines, [
      [0, 1000],
      [0, 1000],
    ])
    expect(notes[0]!.taxHalalas).toBe(0)
    expect(notes[0]!.totalHalalas).toBe(0)
    expect(sum).toEqual(header)
  })

  it('a zero-priced invoice credits to zero', () => {
    const lines: LineInput[] = [{ qty: 1, unitPriceHalalas: 0 }]
    const header = computeInvoiceTotals(lines, 0)
    expect(creditedTotals(header, lines)).toEqual(ZERO)
  })
})

describe('checkCreditQuantity', () => {
  it('refuses 0.001 over the remaining quantity, naming lines.<i>.qty', () => {
    const failure = checkCreditQuantity({ invoiceQty: 2.5, creditedQty: 1.2, requestedQty: 1.301, index: 3 })
    expect(failure?.field).toBe('lines.3.qty')
    expect(failure?.message).toMatch(/1\.3 left to credit/)
  })

  it('accepts exactly the remaining quantity, in thousandths not floats', () => {
    expect(checkCreditQuantity({ invoiceQty: 0.3, creditedQty: 0.1, requestedQty: 0.2, index: 0 })).toBeNull()
    expect(checkCreditQuantity({ invoiceQty: 3, creditedQty: 0, requestedQty: 3, index: 0 })).toBeNull()
  })

  it('refuses a line already credited in full, and a non-positive quantity', () => {
    expect(checkCreditQuantity({ invoiceQty: 1, creditedQty: 1, requestedQty: 0.001, index: 0 })?.message).toMatch(
      /already been credited in full/,
    )
    expect(checkCreditQuantity({ invoiceQty: 1, creditedQty: 0, requestedQty: 0, index: 1 })?.field).toBe('lines.1.qty')
  })
})

describe('applyCreditToInvoice', () => {
  const base = { totalHalalas: 1150, paidHalalas: 0, creditedHalalas: 0, creditAppliedHalalas: 0 }

  it('unpaid, partial credit: status unchanged, all of it applied to the receivable', () => {
    const r = applyCreditToInvoice({ ...base, status: 'unpaid', creditTotalHalalas: 300 })
    expect(r).toEqual({ appliedHalalas: 300, refundableHalalas: 0, creditedHalalas: 300, creditAppliedHalalas: 300, nextStatus: 'unpaid' })
  })

  it('unpaid, full credit: credited', () => {
    const r = applyCreditToInvoice({ ...base, status: 'unpaid', creditTotalHalalas: 1150 })
    expect(r.nextStatus).toBe('credited')
    expect(r.appliedHalalas).toBe(1150)
    expect(r.refundableHalalas).toBe(0)
  })

  it('overdue, full credit: credited', () => {
    expect(applyCreditToInvoice({ ...base, status: 'overdue', creditTotalHalalas: 1150 }).nextStatus).toBe('credited')
  })

  it('paid, full credit: stays paid, all of it refundable', () => {
    const r = applyCreditToInvoice({ ...base, status: 'paid', paidHalalas: 1150, creditTotalHalalas: 1150 })
    expect(r).toEqual({ appliedHalalas: 0, refundableHalalas: 1150, creditedHalalas: 1150, creditAppliedHalalas: 0, nextStatus: 'paid' })
  })

  it('partial (400 of 1150 paid), full credit: 750 applied, 400 refundable, credited', () => {
    const r = applyCreditToInvoice({ ...base, status: 'partial', paidHalalas: 400, creditTotalHalalas: 1150 })
    expect(r).toEqual({ appliedHalalas: 750, refundableHalalas: 400, creditedHalalas: 1150, creditAppliedHalalas: 750, nextStatus: 'credited' })
  })

  it('partial, payments plus a partial credit settling the rest: paid', () => {
    const r = applyCreditToInvoice({ ...base, status: 'partial', paidHalalas: 850, creditTotalHalalas: 300 })
    expect(r).toEqual({ appliedHalalas: 300, refundableHalalas: 0, creditedHalalas: 300, creditAppliedHalalas: 300, nextStatus: 'paid' })
  })

  it('partial, a credit larger than the balance but short of the total: paid, the excess refundable', () => {
    const r = applyCreditToInvoice({ ...base, status: 'partial', paidHalalas: 1000, creditTotalHalalas: 500 })
    expect(r).toEqual({ appliedHalalas: 150, refundableHalalas: 350, creditedHalalas: 500, creditAppliedHalalas: 150, nextStatus: 'paid' })
  })
})

describe('checkPayment on a credited invoice', () => {
  it('refuses with its own words', () => {
    const failure = checkPayment({ amountHalalas: 100, balanceHalalas: 0, invoiceStatus: 'credited' })
    expect(failure?.message).toBe('A fully credited invoice cannot take a payment.')
  })
})

describe('creditNoteCreate / creditQuantity', () => {
  const id1 = '01JAAAAAAAAAAAAAAAAAAAAAB1'
  it('allows a remaining 0.005 (lineQuantity would refuse it)', () => {
    expect(creditQuantity.safeParse(0.005).success).toBe(true)
    expect(creditQuantity.safeParse(0.0005).success).toBe(false)
    expect(creditQuantity.safeParse(0).success).toBe(false)
  })
  it('refuses a duplicate invoice line at lines.<i>.invoiceLineId', () => {
    const parsed = creditNoteCreate.safeParse({
      reasonCode: 'returned',
      reason: 'Returned part',
      lines: [
        { invoiceLineId: id1, qty: 1 },
        { invoiceLineId: id1, qty: 1 },
      ],
    })
    expect(parsed.success).toBe(false)
    expect(parsed.error?.issues[0]?.path.join('.')).toBe('lines.1.invoiceLineId')
  })
  it('requires a reason', () => {
    expect(creditNoteCreate.safeParse({ reasonCode: 'other', reason: '   ' }).success).toBe(false)
  })
})
