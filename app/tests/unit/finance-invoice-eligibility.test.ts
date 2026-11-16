import { describe, expect, it } from 'vitest'
import {
  invoiceMayCancel as contractMayCancel,
  invoiceMayIssue as contractMayIssue,
  invoiceMayPay as contractMayPay,
  invoiceStatus,
} from '@contract'
import {
  invoiceEligibility,
  invoiceMayCancel,
  invoiceMayIssue,
  invoiceMayPay,
  type PayableInvoice,
} from '@/screens/finance/eligibility'
import { invoiceActionsFor } from '@/screens/finance/InvoiceActions'
import { paymentBlockedReason } from '@/screens/finance/RecordPaymentModal'
import { INVOICES } from '@/data/generated/tables'

/** Which actions an invoice's state allows (SAL-07).
 *
 *  The app does not depend on `@salis/contract`, so the eligibility rule is
 *  transcribed into `screens/finance/eligibility.ts`. That copy is only safe
 *  while it agrees with the contract, and this file is what holds it there:
 *  it imports the contract's own helpers and compares them for every status
 *  the contract declares.
 *
 *  The behaviour it protects is a paid invoice. `INVOICES` carries two —
 *  INV-2026-0140 and INV-2026-0138 — and both used to offer **Cancel** and
 *  **Record payment**: the row action excluded only `cancelled`, and the
 *  payment dialog refused a zero balance, which a fixture row — carrying no
 *  balance column — never had. */

const EVERY_STATUS = invoiceStatus.options

function invoice(status: string, extra: Partial<PayableInvoice> = {}): PayableInvoice {
  return { id: 'INV-TEST', cust: 'Test Customer', status, ...extra }
}

describe('the app copy agrees with the contract (SAL-07)', () => {
  it('decides pay, issue and cancel identically for every status', () => {
    for (const status of EVERY_STATUS) {
      expect(invoiceMayPay(status), `pay ${status}`).toBe(contractMayPay(status))
      expect(invoiceMayIssue(status), `issue ${status}`).toBe(contractMayIssue(status))
      expect(invoiceMayCancel(status), `cancel ${status}`).toBe(contractMayCancel(status))
    }
  })

  it('fails closed on a status the contract does not declare', () => {
    for (const status of ['not-a-status', '', 'PAID']) {
      expect(invoiceMayPay(status), status).toBe(contractMayPay(status))
      expect(invoiceMayIssue(status), status).toBe(contractMayIssue(status))
      expect(invoiceMayCancel(status), status).toBe(contractMayCancel(status))
    }
  })
})

describe('invoice eligibility', () => {
  it('offers a final invoice neither a payment nor a cancellation', () => {
    for (const status of ['paid', 'cancelled', 'credited']) {
      const allowed = invoiceEligibility(invoice(status))
      expect(allowed.pay, status).toBe(false)
      expect(allowed.cancel, status).toBe(false)
      expect(allowed.issue, status).toBe(false)
      expect(allowed.paymentBlock, status).not.toBeNull()
    }
  })

  it('offers a draft an issue and a cancellation, and no payment', () => {
    const allowed = invoiceEligibility(invoice('draft'))
    expect(allowed.issue).toBe(true)
    expect(allowed.cancel).toBe(true)
    expect(allowed.pay).toBe(false)
    expect(allowed.paymentBlock).toMatch(/must be issued/i)
  })

  it('offers an open invoice a payment and nothing else', () => {
    for (const status of ['unpaid', 'partial', 'overdue']) {
      const allowed = invoiceEligibility(invoice(status))
      expect(allowed.pay, status).toBe(true)
      expect(allowed.issue, status).toBe(false)
      expect(allowed.cancel, status).toBe(false)
      expect(allowed.paymentBlock, status).toBeNull()
    }
  })

  it('blocks a payment on an invoice the server says is settled', () => {
    const allowed = invoiceEligibility(
      invoice('unpaid', { totalHalalas: 184_000, paidHalalas: 184_000, balanceHalalas: 0 }),
    )
    expect(allowed.pay).toBe(false)
    expect(allowed.paymentBlock).toMatch(/settled in full/i)
  })

  it('does not guess a balance for a row that has none', () => {
    /* A fixture row carries no balance column. Inventing one would refuse
     * payments the server would have accepted — so the status alone decides,
     * and an open invoice stays payable. */
    const allowed = invoiceEligibility(invoice('unpaid', { amount: 'SAR 1,840' }))
    expect(allowed.pay).toBe(true)
    expect(allowed.paymentBlock).toBeNull()
  })
})

describe('the fixture invoices (SAL-07)', () => {
  const paid = INVOICES.filter((row) => row.status === 'paid')

  it('carries paid invoices to prove the case exists', () => {
    expect(paid.length).toBeGreaterThan(0)
  })

  it('offers a paid invoice neither a payment nor a cancellation', () => {
    for (const row of paid) {
      const allowed = invoiceEligibility(row as unknown as PayableInvoice)
      expect(allowed.pay, row.id).toBe(false)
      expect(allowed.cancel, row.id).toBe(false)
      expect(allowed.issue, row.id).toBe(false)
    }
  })

  it('shows no row action on a paid invoice, whatever the role holds', () => {
    for (const row of paid) {
      const actions = invoiceActionsFor(row as unknown as PayableInvoice, () => true)
      expect(actions.pay, row.id).toBe(false)
      expect(actions.cancel, row.id).toBe(false)
      expect(actions.issue, row.id).toBe(false)
    }
  })

  it('still offers a payment on an unpaid invoice', () => {
    const open = INVOICES.find((row) => row.status === 'unpaid')
    expect(open).toBeDefined()
    const actions = invoiceActionsFor(open as unknown as PayableInvoice, () => true)
    expect(actions.pay).toBe(true)
  })

  it('refuses a payment on a paid invoice in the dialog too, not only in the row', () => {
    for (const row of paid) {
      expect(paymentBlockedReason(row as unknown as PayableInvoice), row.id).not.toBeNull()
    }
  })
})
