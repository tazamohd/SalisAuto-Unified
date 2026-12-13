import { describe, expect, it } from 'vitest'
import {
  PURCHASE_ORDER_STATUS_TRANSITIONS,
  purchaseOrderSendBody,
  purchaseOrderStatus,
} from '../src'
import { checkPurchaseOrderSendable } from '../src/rules'

/** The send step of the purchase-order lifecycle (F-022).
 *
 *  Sending publishes an approved order to the supplier's portal. The defect
 *  this pins: no route ever wrote `sent`, while the supplier portal reads
 *  exactly the orders whose status is `sent` or later
 *  (`0069_portal_scopes.sql`) — so a supplier never saw their own order, and
 *  the handoff from the buyer's books to the supplier's screen did not exist.
 *
 *  The approval stays the control (the ceiling, the segregation of duties),
 *  so nothing but an approved order may be sent. */

describe('purchaseOrderSendBody', () => {
  it('takes an empty body — sending is an ordinary step, not an exception', () => {
    expect(purchaseOrderSendBody.parse({})).toEqual({})
  })

  it('keeps a reason when one is given', () => {
    expect(purchaseOrderSendBody.parse({ reason: 'price agreed by phone' })).toEqual({
      reason: 'price agreed by phone',
    })
  })

  it('refuses a reason that is not a string', () => {
    expect(purchaseOrderSendBody.safeParse({ reason: 7 }).success).toBe(false)
  })
})

describe('checkPurchaseOrderSendable', () => {
  it('lets an approved order be sent', () => {
    expect(checkPurchaseOrderSendable('approved')).toBeNull()
  })

  it('refuses an unapproved order — the approval is the control', () => {
    const failure = checkPurchaseOrderSendable('draft')
    expect(failure?.code).toBe('rule_violated')
    expect(failure?.message).toContain('approve it first')
  })

  it('names an order that has already been sent', () => {
    expect(checkPurchaseOrderSendable('sent')?.message).toContain('already been sent')
  })

  it('refuses an order that is already receiving or received', () => {
    expect(checkPurchaseOrderSendable('receiving')?.code).toBe('rule_violated')
    expect(checkPurchaseOrderSendable('received')?.code).toBe('rule_violated')
  })
})

describe('PURCHASE_ORDER_STATUS_TRANSITIONS', () => {
  it('sends an approved order, and never a draft one', () => {
    expect(PURCHASE_ORDER_STATUS_TRANSITIONS.approved).toContain('sent')
    expect(PURCHASE_ORDER_STATUS_TRANSITIONS.draft).not.toContain('sent')
  })

  it('names every state the enum knows', () => {
    for (const status of purchaseOrderStatus.options) {
      expect(PURCHASE_ORDER_STATUS_TRANSITIONS[status]).toBeDefined()
    }
  })
})
