import { describe, expect, it } from 'vitest'
import {
  INVOICE_STATUS_TRANSITIONS,
  invoiceMayCancel,
  invoiceMayIssue,
  invoiceMayPay,
  invoiceStatus,
} from '../src/entities/invoice'
import { checkPayment } from '../src/rules/money'

/** The invoice lifecycle's action eligibility (SAL-07).
 *
 *  A screen has to know whether an invoice may still be issued, paid or
 *  cancelled, and the answer has to be the same answer the API gives. These
 *  are the three helpers the contract exposes for that, and the rule they
 *  encode: `paid`, `cancelled` and `credited` are final, so a settled
 *  invoice exposes neither a payment nor a cancellation. */

const EVERY_STATUS = invoiceStatus.options

describe('invoice eligibility', () => {
  it('issues a draft and nothing else', () => {
    expect(invoiceMayIssue('draft')).toBe(true)
    for (const status of EVERY_STATUS.filter((s) => s !== 'draft')) {
      expect(invoiceMayIssue(status), status).toBe(false)
    }
  })

  it('cancels a draft and nothing else', () => {
    expect(invoiceMayCancel('draft')).toBe(true)
    for (const status of EVERY_STATUS.filter((s) => s !== 'draft')) {
      expect(invoiceMayCancel(status), status).toBe(false)
    }
  })

  it('pays an open invoice and nothing else', () => {
    for (const status of ['unpaid', 'partial', 'overdue']) {
      expect(invoiceMayPay(status), status).toBe(true)
    }
    for (const status of ['draft', 'pending_clearance', 'rejected', 'paid', 'cancelled', 'credited']) {
      expect(invoiceMayPay(status), status).toBe(false)
    }
  })

  it('exposes neither a payment nor a cancellation on a final invoice', () => {
    for (const status of ['paid', 'cancelled', 'credited']) {
      expect(invoiceMayPay(status), status).toBe(false)
      expect(invoiceMayCancel(status), status).toBe(false)
      expect(invoiceMayIssue(status), status).toBe(false)
    }
  })

  it('fails closed on a status the table does not name', () => {
    for (const helper of [invoiceMayPay, invoiceMayCancel, invoiceMayIssue]) {
      expect(helper('not-a-status'), 'not-a-status').toBe(false)
      expect(helper(''), 'empty').toBe(false)
    }
  })

  it('agrees with the lifecycle table it is derived from', () => {
    /* A payment is the move to `paid`, so the payable states are exactly the
     * ones whose table lists it — the helper cannot drift from the table
     * without this failing. */
    const payableFromTable = EVERY_STATUS.filter((status) =>
      (INVOICE_STATUS_TRANSITIONS[status] ?? []).includes('paid'),
    )
    expect(payableFromTable).toEqual(['unpaid', 'partial', 'overdue'])
    for (const status of EVERY_STATUS) {
      expect(invoiceMayPay(status), status).toBe(payableFromTable.includes(status))
    }
  })
})

describe('checkPayment refuses what the screen hides (SAL-07)', () => {
  it('refuses every state that is not payable, and says why', () => {
    const reasons: Record<string, RegExp> = {
      cancelled: /cancelled invoice cannot take a payment/i,
      credited: /credited invoice cannot take a payment/i,
      draft: /must be issued before/i,
      pending_clearance: /awaiting ZATCA clearance/i,
      rejected: /ZATCA rejected this invoice/i,
      paid: /already paid in full/i,
    }
    for (const [status, reason] of Object.entries(reasons)) {
      const failure = checkPayment({
        amountHalalas: 10_000,
        balanceHalalas: 10_000,
        invoiceStatus: status,
      })
      expect(failure, status).not.toBeNull()
      expect(failure!.message, status).toMatch(reason)
      expect(invoiceMayPay(status), status).toBe(false)
    }
  })

  it('accepts a payment on an open invoice', () => {
    for (const status of ['unpaid', 'partial', 'overdue']) {
      const failure = checkPayment({
        amountHalalas: 10_000,
        balanceHalalas: 50_000,
        invoiceStatus: status,
      })
      expect(failure, status).toBeNull()
      expect(invoiceMayPay(status), status).toBe(true)
    }
  })

  it('refuses a paid invoice even when the amount would fit a stale balance', () => {
    /* The status is the reason, not the arithmetic: a balance left over from
     * a credit note must not make a settled invoice payable again. */
    const failure = checkPayment({
      amountHalalas: 1,
      balanceHalalas: 100_000,
      invoiceStatus: 'paid',
    })
    expect(failure).not.toBeNull()
    expect(failure!.message).toMatch(/already paid in full/i)
  })
})
