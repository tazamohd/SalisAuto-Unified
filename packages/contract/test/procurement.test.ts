import { describe, expect, it } from 'vitest'
import {
  OPEN_PURCHASE_ORDER_STATUSES,
  PURCHASE_ORDER_STATUS_TRANSITIONS,
  purchaseOrderSendBody,
  purchaseOrderStatus,
} from '../src'
import {
  checkPurchaseOrderAmendment,
  checkPurchaseOrderExpectedDate,
  checkPurchaseOrderSendDate,
  checkPurchaseOrderSendable,
} from '../src/rules'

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

/** The expected delivery date cannot fall before the order date.
 *
 *  An order cannot be expected to arrive before it was placed. The order date
 *  is the server's own — it stamps `orderedAt` — so the check lives here and
 *  both the server and the form read it. */
describe('checkPurchaseOrderExpectedDate', () => {
  it('lets an expected date on or after the order date through', () => {
    expect(checkPurchaseOrderExpectedDate({ expectedDate: '2026-12-15', orderedOn: '2026-12-15' })).toBeNull()
    expect(checkPurchaseOrderExpectedDate({ expectedDate: '2026-12-20', orderedOn: '2026-12-15' })).toBeNull()
  })

  it('refuses an expected date before the order date', () => {
    const failure = checkPurchaseOrderExpectedDate({ expectedDate: '2026-12-10', orderedOn: '2026-12-15' })
    expect(failure?.code).toBe('rule_violated')
    expect(failure?.field).toBe('expectedDate')
    expect(failure?.message).toContain('before the order date')
  })

  it('checks nothing when there is no expected date, or no order date', () => {
    expect(checkPurchaseOrderExpectedDate({ expectedDate: null, orderedOn: '2026-12-15' })).toBeNull()
    expect(checkPurchaseOrderExpectedDate({ expectedDate: '2026-12-10', orderedOn: null })).toBeNull()
    expect(checkPurchaseOrderExpectedDate({ expectedDate: '', orderedOn: '' })).toBeNull()
  })

  it('says the same thing every time, so the screen can translate it', () => {
    const one = checkPurchaseOrderExpectedDate({ expectedDate: '2026-12-10', orderedOn: '2026-12-15' })
    const two = checkPurchaseOrderExpectedDate({ expectedDate: '2020-01-01', orderedOn: '2026-12-15' })
    expect(one?.message).toBe(two?.message)
  })
})

/** The send step places a draft order with the supplier, so its order date is
 *  the day it is sent. The person sending typed neither date, so the refusal
 *  says what went wrong in their terms. */
describe('checkPurchaseOrderSendDate', () => {
  it('lets an expected date on or after the day the order is placed through', () => {
    expect(checkPurchaseOrderSendDate({ expectedDate: '2026-12-15', orderedOn: '2026-12-15' })).toBeNull()
    expect(checkPurchaseOrderSendDate({ expectedDate: null, orderedOn: '2026-12-15' })).toBeNull()
  })

  it('refuses an expected date that has passed, with the send step\'s own sentence', () => {
    const failure = checkPurchaseOrderSendDate({ expectedDate: '2026-12-10', orderedOn: '2026-12-15' })
    expect(failure).toEqual({
      code: 'rule_violated',
      field: 'expectedDate',
      message: 'The expected delivery date has passed, so this order cannot be sent to the supplier. Choose today or a later date, then send the order.',
    })
  })
})

describe('checkPurchaseOrderAmendment', () => {
  it('lets a draft change anything', () => {
    expect(checkPurchaseOrderAmendment('draft', ['supplierName', 'lines', 'expectedDate'])).toBeNull()
  })

  it('lets an approved order change its expected date and nothing else', () => {
    expect(checkPurchaseOrderAmendment('approved', ['expectedDate'])).toBeNull()
    for (const fields of [['lines'], ['expectedDate', 'supplierId'], []]) {
      expect(checkPurchaseOrderAmendment('approved', fields)?.message).toBe(
        'Only the expected date of an approved purchase order can be changed.',
      )
    }
  })

  it.each(['sent', 'receiving', 'received', 'closed'])('lets a %s order change nothing', (status) => {
    expect(checkPurchaseOrderAmendment(status, ['expectedDate'])?.message).toBe(
      'Only a draft purchase order can be edited.',
    )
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

/** The one list of open purchase orders (PP7).
 *
 *  The status list was written out by hand in the procurement reports, the
 *  procurement portal and the two role dashboards, and the copies disagreed:
 *  the portal counted only `sent` and `receiving`, so an approved order
 *  that had not been sent yet was missing from its open-orders figure. The
 *  list lives here, once, and every one of those places reads it.
 *
 *  The rule it states: an order is open while its goods have not all
 *  arrived. A received order is not open — its goods are in — and a draft is
 *  a proposal that commits nothing. */
describe('OPEN_PURCHASE_ORDER_STATUSES', () => {
  it('is exactly the orders whose goods have not all arrived', () => {
    expect(OPEN_PURCHASE_ORDER_STATUSES).toEqual(['approved', 'sent', 'receiving'])
  })

  it('does not count a received order as open', () => {
    expect(OPEN_PURCHASE_ORDER_STATUSES).not.toContain('received')
  })

  it('does not count a draft or a closed order as open', () => {
    expect(OPEN_PURCHASE_ORDER_STATUSES).not.toContain('draft')
    expect(OPEN_PURCHASE_ORDER_STATUSES).not.toContain('closed')
  })

  it('names only statuses the purchase-order enum knows', () => {
    for (const status of OPEN_PURCHASE_ORDER_STATUSES) {
      expect(purchaseOrderStatus.options).toContain(status)
    }
  })

  it('leaves every status it does not name outside the open set', () => {
    const closed = purchaseOrderStatus.options.filter((status) => !OPEN_PURCHASE_ORDER_STATUSES.includes(status))
    expect(closed.sort()).toEqual(['closed', 'draft', 'received'])
  })
})
