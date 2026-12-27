/** The order flow: the seven steps, the tickets that leave for them, the
 *  table that belongs to a waiter and the bill each guest at a table gets.
 */
import { describe, expect, it } from 'vitest'
import type { RestaurantCapability, RestaurantOrder } from '@salis/contract'
import {
  acceptTable,
  actorsForEvent,
  handoverTable,
  nextOrderStage,
  prepStationForLine,
  restaurantFlowSteps,
  routeOrderTickets,
  settleOrder,
} from '../src/modules/restaurants/restaurant-order-flow.service'

const CAPS: readonly RestaurantCapability[] = [
  'channel_dine_in',
  'kitchen_one',
  'station_cashier',
  'station_waiter',
  'surface_tables',
  'session_client',
  'session_waiter',
  'session_kitchen',
  'session_admin',
  'hardware_printer',
  'hardware_barcode',
  'pay_debit',
  'tip_percentage',
]

const order: RestaurantOrder = {
  id: '01JOB000000000000000000001',
  branchId: '01JOB000000000000000000002',
  tableId: 'T-4',
  channel: 'dine_in',
  stage: 'order_accepted',
  sessions: [
    {
      id: '01JOB000000000000000000010',
      kind: 'client',
      customerId: 'cust-1',
      tableId: 'T-4',
      isTableAdmin: true,
    },
    {
      id: '01JOB000000000000000000011',
      kind: 'client',
      customerId: 'cust-2',
      tableId: 'T-4',
      isTableAdmin: false,
    },
  ],
  lines: [
    {
      id: '01JOB000000000000000000020',
      name: 'Large pepperoni',
      quantity: 1,
      unitCents: 1800,
      section: 'pizza',
      sessionId: '01JOB000000000000000000010',
    },
    {
      id: '01JOB000000000000000000021',
      name: 'Soft drink',
      quantity: 2,
      unitCents: 275,
      section: 'drinks',
      sessionId: '01JOB000000000000000000011',
    },
  ],
  tickets: [],
  ownerWaiterId: null,
}

describe('the seven steps', () => {
  it('runs from the session opening to the settlement', () => {
    const steps = restaurantFlowSteps(CAPS, 'dine_in')
    expect(steps.map((step) => step.key)).toEqual([
      'session_opened',
      'order_placed',
      'order_accepted',
      'sent_to_kitchen',
      'kitchen_accepted',
      'ready_to_serve',
      'settled',
    ])
  })

  it('lets the waiter accept and serve when the branch has waiters', () => {
    const steps = restaurantFlowSteps(CAPS, 'dine_in')
    expect(steps.find((step) => step.key === 'order_accepted')?.actor).toBe('waiter')
    expect(steps.find((step) => step.key === 'ready_to_serve')?.actor).toBe('kitchen')
  })

  it('lets the guest accept their own order when there is no waiter', () => {
    const steps = restaurantFlowSteps(
      ['channel_pickup', 'kitchen_one', 'session_client', 'session_kitchen'] as const,
      'pickup',
    )
    expect(steps.find((step) => step.key === 'order_accepted')?.actor).toBe('client')
    expect(steps.find((step) => step.key === 'ready_to_serve')?.actor).toBe('kitchen')
  })

  it('moves an order one step at a time', () => {
    expect(nextOrderStage('session_opened', 'place_order')).toBe('order_placed')
    expect(nextOrderStage('order_placed', 'accept_order')).toBe('order_accepted')
    expect(nextOrderStage('kitchen_accepted', 'settle')).toBeNull()
  })

  it('ends an order that is rejected or cancelled', () => {
    expect(nextOrderStage('order_placed', 'reject')).toBeNull()
    expect(nextOrderStage('order_placed', 'cancel')).toBeNull()
  })

  it('lets the kitchen accept and nobody else', () => {
    expect(actorsForEvent('accept_in_kitchen', CAPS)).toEqual(['kitchen'])
    expect(actorsForEvent('accept_in_kitchen', ['channel_pickup'] as const)).toEqual([])
  })
})

describe('the tickets that leave', () => {
  it('prints one ticket per prep station that has items on it', () => {
    const tickets = routeOrderTickets(order, [...CAPS, 'station_bar'], [])
    expect(tickets.map((ticket) => ticket.station)).toEqual(['Kitchen A', 'Bar'])
    expect(tickets[0].printer).toBe('Kitchen printer')
    expect(tickets[1].printer).toBe('Bar printer')
  })

  it('carries only its own items', () => {
    const tickets = routeOrderTickets(order, [...CAPS, 'station_bar'], [])
    expect(tickets[0].lineIds).toEqual(['01JOB000000000000000000020'])
    expect(tickets[1].lineIds).toEqual(['01JOB000000000000000000021'])
  })

  it('scans the barcode only when the branch has a scanner', () => {
    expect(routeOrderTickets(order, CAPS, [])[0].barcode).not.toBeNull()
    const withoutScanner = routeOrderTickets(order, CAPS.filter((cap) => cap !== 'hardware_barcode'), [])
    expect(withoutScanner[0].barcode).toBeNull()
  })

  it('prints nothing when the branch has no printer', () => {
    const tickets = routeOrderTickets(order, CAPS.filter((cap) => cap !== 'hardware_printer'), [])
    expect(tickets[0].printer).toBe('')
  })

  it('gives a named section a station of its own', () => {
    const line = { id: 'x', name: 'Shawarma', quantity: 1, unitCents: 900, section: 'shawarma', sessionId: 's' }
    expect(prepStationForLine(line, CAPS, ['shawarma'])).toBe('Section: shawarma')
  })

  it('sends drinks to the bar, or to the kitchen when there is no bar', () => {
    const line = { id: 'x', name: 'Soft drink', quantity: 1, unitCents: 275, section: 'drinks', sessionId: 's' }
    expect(prepStationForLine(line, CAPS, [])).toBe('Kitchen A')
    expect(prepStationForLine(line, [...CAPS, 'station_bar'], [])).toBe('Bar')
  })
})

describe('the table that belongs to a waiter', () => {
  it('belongs to the waiter who accepted the order', () => {
    expect(acceptTable('T-4', 'waiter-1')).toEqual({ tableId: 'T-4', ownerWaiterId: 'waiter-1' })
  })

  it('is handed over when the owner agrees', () => {
    const handover = handoverTable(
      { tableId: 'T-4', ownerWaiterId: 'waiter-1' },
      'waiter-2',
      ['waiter-1'],
    )
    expect(handover).toEqual({
      ok: true,
      ownership: { tableId: 'T-4', ownerWaiterId: 'waiter-2' },
    })
  })

  it('is not taken away without the owner', () => {
    const handover = handoverTable(
      { tableId: 'T-4', ownerWaiterId: 'waiter-1' },
      'waiter-2',
      [],
    )
    expect(handover).toEqual({ ok: false, reason: 'owner_did_not_agree' })
  })

  it('cannot be handed to the waiter who already owns it', () => {
    const handover = handoverTable(
      { tableId: 'T-4', ownerWaiterId: 'waiter-1' },
      'waiter-1',
      ['waiter-1'],
    )
    expect(handover).toEqual({ ok: false, reason: 'same_waiter' })
  })
})

describe('the bill of each guest at a table', () => {
  const settlement = settleOrder({
    order,
    discounts: [
      {
        ruleId: '01JOB000000000000000000030',
        kind: 'birthday',
        reason: 'Birthday discount',
        sessionId: null,
        amountCents: 235,
      },
    ],
    tipMode: 'percentage',
    tipValue: 10,
    method: 'debit',
  })

  it('adds up to the whole', () => {
    const sum = settlement.bills.reduce((acc, bill) => acc + bill.totalCents, 0)
    expect(sum).toBe(settlement.totalCents)
    expect(settlement.totalCents).toBe(2350)
  })

  it('gives each guest their own bill', () => {
    expect(settlement.bills).toHaveLength(2)
    expect(settlement.bills[0].subtotalCents).toBe(1800)
    expect(settlement.bills[1].subtotalCents).toBe(550)
  })

  it('splits the discount and the tip by what each guest ordered', () => {
    expect(settlement.bills[0].discountCents).toBe(180)
    expect(settlement.bills[1].discountCents).toBe(55)
    expect(settlement.bills[0].tipCents).toBe(180)
    expect(settlement.bills[1].tipCents).toBe(55)
  })

  it('splits a fixed tip evenly and keeps the last cent', () => {
    const fixed = settleOrder({
      order,
      discounts: [],
      tipMode: 'fixed_value',
      tipValue: 301,
      method: 'cash',
    })
    expect(fixed.bills[0].tipCents + fixed.bills[1].tipCents).toBe(301)
    expect(fixed.totalCents).toBe(2350 + 301)
  })
});
