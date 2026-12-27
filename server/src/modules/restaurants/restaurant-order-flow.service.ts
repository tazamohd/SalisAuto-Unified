/** The seven steps of a restaurant order, the tickets that leave for them,
 *  and the table that belongs to a waiter once the order is accepted.
 *
 *  An order walks: the session opens, the order is placed, the order is
 *  accepted, the ticket goes to the kitchen, the kitchen accepts it, the food
 *  is ready, and the order is settled. Which session may perform each step
 *  depends on the branch: a branch with waiters has a waiter accept the
 *  order and serve it, a branch without waiters has the guest do both.
 *
 *  **The table belongs to the waiter who accepted the order.** A colleague
 *  can take it over, but only with the current owner's agreement - the
 *  handover is recorded, not assumed.
 *
 *  **A table can hold several guests.** Each guest has their own session and
 *  their own bill; one of them holds the table's admin session and may order
 *  for the others. The split is therefore a property of the sessions on an
 *  order, and the money is split with it - the parts always add up to the
 *  whole, because a cent that goes missing is a cent the guest is charged.
 */
import type {
  RestaurantCapability,
  RestaurantFlowStep,
  RestaurantOrder,
  RestaurantOrderEvent,
  RestaurantOrderLine,
  RestaurantOrderStage,
  RestaurantPaymentMethod,
  RestaurantSessionBill,
  RestaurantSessionKind,
  RestaurantTicket,
} from '@salis/contract'

/** The step an event moves an order to, or null when the event ends it. */
export function nextOrderStage(
  stage: RestaurantOrderStage,
  event: RestaurantOrderEvent,
): RestaurantOrderStage | null {
  if (event === 'reject' || event === 'cancel') return null
  const order: readonly RestaurantOrderStage[] = [
    'session_opened',
    'order_placed',
    'order_accepted',
    'sent_to_kitchen',
    'kitchen_accepted',
    'ready_to_serve',
    'settled',
  ]
  const index = order.indexOf(stage)
  if (index < 0) return null
  const target = ORDER_EVENT_TARGET[event]
  const targetIndex = order.indexOf(target)
  if (targetIndex !== index + 1) return null
  return target
}

const ORDER_EVENT_TARGET: Record<RestaurantOrderEvent, RestaurantOrderStage> = {
  open_session: 'session_opened',
  place_order: 'order_placed',
  accept_order: 'order_accepted',
  send_to_kitchen: 'sent_to_kitchen',
  accept_in_kitchen: 'kitchen_accepted',
  serve: 'ready_to_serve',
  settle: 'settled',
  reject: 'session_opened',
  cancel: 'session_opened',
}

/** The sessions that may perform an event on this branch. */
export function actorsForEvent(
  event: RestaurantOrderEvent,
  capabilities: readonly RestaurantCapability[],
): RestaurantSessionKind[] {
  const caps = new Set(capabilities)
  const hasWaiter = caps.has('station_waiter')
  const hasClient = caps.has('session_client')
  const hasKitchen = caps.has('kitchen_one') || caps.has('station_bar')

  switch (event) {
    case 'open_session':
      return hasClient ? ['client', 'waiter'] : hasWaiter ? ['waiter'] : []
    case 'place_order':
      return hasClient ? ['client', 'waiter'] : hasWaiter ? ['waiter'] : []
    case 'accept_order':
      return hasWaiter ? ['waiter'] : hasClient ? ['client'] : []
    case 'send_to_kitchen':
      return hasWaiter ? ['waiter', 'client'] : hasClient ? ['client'] : []
    case 'accept_in_kitchen':
      return hasKitchen ? ['kitchen'] : []
    case 'serve':
      return hasWaiter ? ['waiter'] : []
    case 'settle':
      return hasWaiter ? ['waiter', 'client'] : hasClient ? ['client'] : []
    default:
      return []
  }
}

/** The seven steps, with the branch they run on. */
export function restaurantFlowSteps(
  capabilities: readonly RestaurantCapability[],
  channel: 'delivery' | 'pickup' | 'dine_in',
): RestaurantFlowStep[] {
  const caps = new Set(capabilities)
  const hasWaiter = caps.has('station_waiter')
  const hasClient = caps.has('session_client')
  const hasKitchen = caps.has('kitchen_one') || caps.has('station_bar')
  const hasPrinter = caps.has('hardware_printer')
  const handoff =
    channel === 'delivery'
      ? 'The courier takes the bag and goes'
      : channel === 'dine_in'
        ? 'The waiter runs the plate to the table and closes the bill'
        : 'The order goes on the pickup shelf and the guest is called'

  return [
    {
      key: 'session_opened',
      label: 'Session opened',
      actor: hasClient ? 'client' : 'waiter',
      detail: hasClient
        ? 'The guest scans the table code and gets a session of their own'
        : 'The waiter opens the table',
    },
    {
      key: 'order_placed',
      label: 'Order placed',
      actor: hasClient ? 'client' : 'waiter',
      detail: 'Items are added to a session; the table admin may order for the others',
    },
    {
      key: 'order_accepted',
      label: 'Order accepted',
      actor: hasWaiter ? 'waiter' : 'client',
      detail: hasWaiter
        ? 'The waiter accepts the order and the table becomes theirs'
        : 'The guest accepts their own order',
    },
    {
      key: 'sent_to_kitchen',
      label: 'Sent to the kitchen',
      actor: hasWaiter ? 'waiter' : 'client',
      detail: hasPrinter
        ? 'The ticket prints at every prep station that has items on it'
        : 'The order appears on the prep screens',
    },
    {
      key: 'kitchen_accepted',
      label: 'Kitchen accepted',
      actor: hasKitchen ? 'kitchen' : 'waiter',
      detail: 'The kitchen takes the ticket and starts on it',
    },
    {
      key: 'ready_to_serve',
      label: 'Ready to serve',
      actor: hasKitchen ? 'kitchen' : 'waiter',
      detail: 'The food is on the pass and the table is called',
    },
    {
      key: 'settled',
      label: 'Settled',
      actor: hasWaiter ? 'waiter' : 'client',
      detail: handoff,
    },
  ]
}

/** The prep station an item belongs to. */
export function prepStationForLine(
  line: Pick<RestaurantOrderLine, 'section'>,
  capabilities: readonly RestaurantCapability[],
  sections: readonly string[] = [],
): string {
  const caps = new Set(capabilities)
  const section = line.section.toLowerCase()
  if (section === 'bar' || section === 'drinks') {
    return caps.has('station_bar') ? 'Bar' : 'Kitchen A'
  }
  if (section === 'kitchen_b' || section === 'grill') {
    return caps.has('kitchen_two') ? 'Kitchen B' : 'Kitchen A'
  }
  const named = sections.find((candidate) => candidate.toLowerCase() === section)
  if (named) return `Section: ${named}`
  return 'Kitchen A'
}

/** The printer that prints a station's ticket. */
function printerForStation(
  station: string,
  capabilities: readonly RestaurantCapability[],
): string {
  const caps = new Set(capabilities)
  if (!caps.has('hardware_printer')) return ''
  if (station === 'Cashier') return 'Receipt printer'
  if (station === 'Kitchen A') return 'Kitchen printer'
  if (station === 'Kitchen B') return 'Kitchen 2 printer'
  if (station === 'Bar') return 'Bar printer'
  if (station === 'Dining floor') return 'Table printer'
  if (station === 'Expo') return ''
  if (station.startsWith('Section: ')) return `${station.slice('Section: '.length)} printer`
  return ''
}

/**
 * Split an order into one ticket per prep station that has items on it.
 *
 * A branch with one kitchen prints one ticket; a branch with two kitchens and
 * a bar prints three, and the items that belong to each station travel only
 * with that station's ticket.
 */
export function routeOrderTickets(
  order: Pick<RestaurantOrder, 'id' | 'lines'>,
  capabilities: readonly RestaurantCapability[],
  sections: readonly string[] = [],
): RestaurantTicket[] {
  const caps = new Set(capabilities)
  const byStation = new Map<string, string[]>()
  for (const line of order.lines) {
    const station = prepStationForLine(line, capabilities, sections)
    const list = byStation.get(station) ?? []
    list.push(line.id)
    byStation.set(station, list)
  }

  const barcode = caps.has('hardware_barcode')
  const tickets: RestaurantTicket[] = []
  let index = 0
  for (const [station, lineIds] of byStation) {
    index += 1
    tickets.push({
      id: `${order.id}-T${index}`,
      orderId: order.id,
      station,
      printer: printerForStation(station, capabilities),
      lineIds,
      barcode: barcode ? `BC-${order.id}-${index}` : null,
      printedAt: null,
    })
  }
  return tickets
}

/** Who owns a table. */
export interface TableOwnership {
  tableId: string
  ownerWaiterId: string | null
}

/** The table becomes the accepting waiter's. */
export function acceptTable(tableId: string, waiterId: string): TableOwnership {
  return { tableId, ownerWaiterId: waiterId }
}

/** The outcome of a handover attempt. */
export type TableHandover =
  | { ok: true; ownership: TableOwnership }
  | { ok: false; reason: 'no_current_owner' | 'owner_did_not_agree' | 'same_waiter' }

/**
 * Hand a table to another waiter.
 *
 * The current owner has to agree - a colleague cannot take a table away, and
 * the handover is recorded so the order that follows belongs to the right
 * waiter.
 */
export function handoverTable(
  ownership: TableOwnership,
  toWaiterId: string,
  agreedByWaiterIds: readonly string[] = [],
): TableHandover {
  if (!ownership.ownerWaiterId) return { ok: false, reason: 'no_current_owner' }
  if (ownership.ownerWaiterId === toWaiterId) return { ok: false, reason: 'same_waiter' }
  if (!agreedByWaiterIds.includes(ownership.ownerWaiterId)) {
    return { ok: false, reason: 'owner_did_not_agree' }
  }
  return { ok: true, ownership: { tableId: ownership.tableId, ownerWaiterId: toWaiterId } }
}

/** Split an amount into parts that add up to it exactly. */
function allocate(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((acc, weight) => acc + weight, 0)
  if (sum <= 0) return weights.map(() => 0)
  const exact = weights.map((weight) => (total * weight) / sum)
  const floored = exact.map((value) => Math.floor(value))
  let remainder = total - floored.reduce((acc, value) => acc + value, 0)
  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index)
  let cursor = 0
  while (remainder > 0 && order.length > 0) {
    floored[order[cursor % order.length].index] += 1
    remainder -= 1
    cursor += 1
  }
  return floored
}

/** What an order costs, and how it is split between the guests at a table. */
export interface SettlementInput {
  order: Pick<RestaurantOrder, 'id' | 'lines' | 'sessions'>
  /** Discounts already applied, with the session each one lands on. */
  discounts: readonly {
    ruleId: string
    kind: 'birthday' | 'anniversary' | 'loyalty'
    reason: string
    sessionId: string | null
    amountCents: number
  }[]
  tipMode: 'none' | 'percentage' | 'fixed_value'
  /** Percentage points for `percentage`, cents for `fixed_value`. */
  tipValue: number | null
  method: RestaurantPaymentMethod
  /** Tax in cents, already computed from the branch's tax profile. */
  taxCents?: number
}

/**
 * What an order comes to, and the bill of each guest at the table.
 *
 * The whole is always the sum of its parts: an order-level discount and the
 * tip are allocated by what each guest ordered, and the last cent goes to the
 * largest bill rather than to nobody.
 */
export function settleOrder(input: SettlementInput): {
  orderId: string
  subtotalCents: number
  discountCents: number
  tipCents: number
  taxCents: number
  totalCents: number
  method: RestaurantPaymentMethod
  bills: RestaurantSessionBill[]
} {
  const sessionIds = input.order.sessions.map((session) => session.id)
  const subtotals = new Map<string, number>()
  for (const line of input.order.lines) {
    subtotals.set(line.sessionId, (subtotals.get(line.sessionId) ?? 0) + line.quantity * line.unitCents)
  }
  for (const sessionId of sessionIds) {
    if (!subtotals.has(sessionId)) subtotals.set(sessionId, 0)
  }

  const subtotalCents = [...subtotals.values()].reduce((acc, value) => acc + value, 0)
  const billIds = [...subtotals.keys()]
  const weights = billIds.map((id) => subtotals.get(id) ?? 0)

  const orderDiscount = input.discounts
    .filter((discount) => discount.sessionId === null)
    .reduce((acc, discount) => acc + discount.amountCents, 0)
  const orderDiscountParts = allocate(orderDiscount, weights)

  const tipCents =
    input.tipMode === 'percentage'
      ? Math.round((subtotalCents * (input.tipValue ?? 0)) / 100)
      : input.tipMode === 'fixed_value'
        ? (input.tipValue ?? 0)
        : 0
  const tipParts = allocate(tipCents, weights)
  const taxParts = allocate(input.taxCents ?? 0, weights)

  const bills: RestaurantSessionBill[] = billIds.map((sessionId, index) => {
    const sessionSubtotal = subtotals.get(sessionId) ?? 0
    const sessionOrderDiscount = orderDiscountParts[index]
    const sessionItemDiscount = input.discounts
      .filter((discount) => discount.sessionId === sessionId)
      .reduce((acc, discount) => acc + discount.amountCents, 0)
    const discountCents = sessionOrderDiscount + sessionItemDiscount
    const promotions = input.discounts
      .filter(
        (discount) =>
          discount.sessionId === sessionId ||
          (discount.sessionId === null && sessionSubtotal > 0),
      )
      .map((discount) => ({
        ruleId: discount.ruleId,
        kind: discount.kind,
        reason: discount.reason,
        amountCents: discount.amountCents,
      }))
    return {
      sessionId,
      subtotalCents: sessionSubtotal,
      discountCents,
      tipCents: tipParts[index],
      totalCents: sessionSubtotal - discountCents + tipParts[index] + taxParts[index],
      promotions,
    }
  })

  const discountCents = input.discounts.reduce((acc, discount) => acc + discount.amountCents, 0)

  return {
    orderId: input.order.id,
    subtotalCents,
    discountCents,
    tipCents,
    taxCents: input.taxCents ?? 0,
    totalCents: subtotalCents - discountCents + tipCents + (input.taxCents ?? 0),
    method: input.method,
    bills,
  }
}
