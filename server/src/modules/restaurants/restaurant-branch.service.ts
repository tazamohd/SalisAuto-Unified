/** The rules that turn a set of capabilities into a working branch.
 *
 *  Everything here is a pure function of the capability set: no database, no
 *  clock, no request. That is what lets one implementation answer the panel's
 *  "what does this branch look like now" question, the order flow's "which
 *  station makes this item" question and the test suite's questions, instead
 *  of three that can drift apart.
 *
 *  **The counterpart rules live in `applyCapabilityChange`.** Turning a
 *  capability on adds what it cannot work without - a dine-in branch has
 *  tables, a branch with waiters has tables, a second kitchen implies the
 *  first, a card terminal implies card payment - so the panel can never show a
 *  branch that is half-wired. The panel renders what this returns; it never
 *  derives anything itself.
 */
import type {
  RestaurantCapability,
  RestaurantChannel,
  RestaurantDerivedBranch,
  RestaurantPaymentMethod,
  RestaurantPromotionRule,
  RestaurantSessionKind,
  RestaurantTipMode,
} from '@salis/contract'

/** A branch template: a named capability set an operator can start from. */
export interface BranchTemplateProfile {
  id: string
  label: string
  capabilities: RestaurantCapability[]
  tables: number
  tipMode: RestaurantTipMode
  /**
   * Percentage points when the mode is `percentage`, cents when it is
   * `fixed_value`. One field, two units, named by the mode - a fixed tip of
   * CAD 3.00 is `300` here and `15` is fifteen percent.
   */
  tipValue: number | null
}

/** The templates the panel offers. */
export const BRANCH_TEMPLATE_PROFILES: readonly BranchTemplateProfile[] = [
  {
    id: 'pizza_two_staff',
    label: 'Pizza shop - two staff',
    capabilities: [
      'channel_pickup',
      'channel_delivery',
      'kitchen_one',
      'station_cashier',
      'session_kitchen',
      'session_admin',
      'hardware_printer',
      'hardware_barcode',
      'hardware_pos',
      'pay_cash',
      'pay_debit',
      'pay_credit',
      'tip_percentage',
      'promo_birthday',
    ],
    tables: 0,
    tipMode: 'percentage',
    tipValue: 15,
  },
  {
    id: 'one_person_operator',
    label: 'One-person operator',
    capabilities: [
      'channel_pickup',
      'channel_delivery',
      'kitchen_one',
      'session_kitchen',
      'session_admin',
      'hardware_printer',
      'hardware_barcode',
      'hardware_pos',
      'pay_cash',
      'pay_debit',
      'pay_credit',
      'tip_percentage',
      'promo_birthday',
    ],
    tables: 0,
    tipMode: 'percentage',
    tipValue: 10,
  },
  {
    id: 'full_service_waiter',
    label: 'Full service - waiter and tables',
    capabilities: [
      'channel_dine_in',
      'channel_pickup',
      'channel_delivery',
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
      'hardware_pos',
      'hardware_card_terminal',
      'pay_cash',
      'pay_debit',
      'pay_credit',
      'tip_percentage',
      'promo_birthday',
      'split_bill',
    ],
    tables: 14,
    tipMode: 'percentage',
    tipValue: 18,
  },
  {
    id: 'two_kitchen_house',
    label: 'Two-kitchen house',
    capabilities: [
      'channel_dine_in',
      'channel_pickup',
      'channel_delivery',
      'kitchen_one',
      'kitchen_two',
      'station_cashier',
      'station_waiter',
      'station_bar',
      'station_expo',
      'surface_tables',
      'session_client',
      'session_waiter',
      'session_kitchen',
      'session_admin',
      'hardware_printer',
      'hardware_barcode',
      'hardware_pos',
      'hardware_card_terminal',
      'pay_cash',
      'pay_debit',
      'pay_credit',
      'tip_percentage',
      'promo_birthday',
      'promo_anniversary',
      'split_bill',
    ],
    tables: 20,
    tipMode: 'percentage',
    tipValue: 18,
  },
  {
    id: 'bar_and_kitchen',
    label: 'Bar and kitchen',
    capabilities: [
      'channel_dine_in',
      'channel_pickup',
      'channel_delivery',
      'kitchen_one',
      'station_cashier',
      'station_waiter',
      'station_bar',
      'surface_tables',
      'session_client',
      'session_waiter',
      'session_kitchen',
      'session_admin',
      'hardware_printer',
      'hardware_barcode',
      'hardware_pos',
      'hardware_card_terminal',
      'pay_debit',
      'pay_credit',
      'tip_percentage',
      'promo_birthday',
    ],
    tables: 10,
    tipMode: 'percentage',
    tipValue: 15,
  },
  {
    id: 'ghost_kitchen',
    label: 'Ghost kitchen - delivery only',
    capabilities: [
      'channel_delivery',
      'kitchen_one',
      'session_kitchen',
      'session_admin',
      'hardware_printer',
      'hardware_barcode',
      'hardware_pos',
      'pay_debit',
      'pay_credit',
    ],
    tables: 0,
    tipMode: 'none',
    tipValue: null,
  },
  {
    id: 'drinks_only',
    label: 'Drinks only',
    capabilities: [
      'channel_pickup',
      'channel_delivery',
      'station_bar',
      'session_client',
      'session_kitchen',
      'session_admin',
      'hardware_printer',
      'hardware_pos',
      'pay_debit',
      'pay_credit',
    ],
    tables: 0,
    tipMode: 'none',
    tipValue: null,
  },
  {
    id: 'food_truck',
    label: 'Food truck',
    capabilities: [
      'channel_pickup',
      'kitchen_one',
      'station_cashier',
      'session_kitchen',
      'session_admin',
      'hardware_printer',
      'hardware_barcode',
      'hardware_pos',
      'pay_cash',
      'pay_debit',
      'tip_fixed_value',
    ],
    tables: 0,
    tipMode: 'fixed_value',
    tipValue: 300,
  },
]

/** A template by id, or null when there is no such template. */
export function branchTemplateProfile(id: string): BranchTemplateProfile | null {
  return BRANCH_TEMPLATE_PROFILES.find((profile) => profile.id === id) ?? null
}

/** The counterpart rules: what a capability cannot work without. */
const REQUIRES: Record<string, readonly string[]> = {
  kitchen_two: ['kitchen_one'],
  channel_dine_in: ['surface_tables', 'session_client'],
  surface_tables: ['channel_dine_in'],
  station_waiter: ['surface_tables', 'session_waiter'],
  session_client: ['surface_tables'],
  split_bill: ['session_client'],
  session_kitchen: ['kitchen_one'],
  station_bar: ['session_kitchen'],
  station_expo: ['kitchen_one'],
  pay_cash: ['hardware_pos'],
  pay_debit: ['hardware_pos', 'hardware_card_terminal'],
  pay_credit: ['hardware_pos', 'hardware_card_terminal'],
  pay_online: ['hardware_pos'],
  hardware_card_terminal: ['pay_debit'],
  promo_loyalty: ['loyalty_points'],
}

/** What goes when a capability goes. */
const REQUIRES_REMOVE: Record<string, readonly string[]> = {
  kitchen_one: ['kitchen_two', 'session_kitchen', 'station_expo'],
  surface_tables: ['split_bill', 'station_waiter'],
  tip_percentage: [],
  tip_fixed_value: [],
}

/** A capability change and the branch it leaves behind. */
export interface BranchCapabilityChange {
  capabilities: RestaurantCapability[]
  tables: number
}

/**
 * Turn a capability on or off and return the branch that results.
 *
 * The counterpart rules are the point of the function: a branch is never left
 * with a waiter and no tables, or a second kitchen and no first.
 */
export function applyCapabilityChange(
  capabilities: readonly RestaurantCapability[],
  capability: RestaurantCapability,
  enabled: boolean,
  tables: number,
): BranchCapabilityChange {
  const next = new Set(capabilities)

  if (enabled) {
    next.add(capability)
    for (const required of REQUIRES[capability] ?? []) {
      next.add(required as RestaurantCapability)
    }
    if (capability === 'tip_percentage') next.delete('tip_fixed_value')
    if (capability === 'tip_fixed_value') next.delete('tip_percentage')
  } else {
    next.delete(capability)
    for (const dependent of REQUIRES_REMOVE[capability] ?? []) {
      next.delete(dependent as RestaurantCapability)
    }
    for (const dependents of Object.values(REQUIRES)) {
      if (dependents.includes(capability)) {
        for (const dependent of dependents) next.delete(dependent as RestaurantCapability)
      }
    }
    if (capability === 'tip_percentage') next.delete('tip_fixed_value')
    if (capability === 'tip_fixed_value') next.delete('tip_percentage')
  }

  let nextTables = tables
  if (enabled && capability === 'channel_dine_in' && !capabilities.includes('surface_tables')) {
    nextTables = Math.max(tables, 8)
  }
  if (enabled && capability === 'station_waiter' && !capabilities.includes('surface_tables')) {
    nextTables = Math.max(tables, 6)
  }
  if (!next.has('surface_tables')) nextTables = 0

  return {
    capabilities: RESTAURANT_CAPABILITY_ORDER.filter((item) => next.has(item)),
    tables: nextTables,
  }
}

/** Every capability, in the order the panel lists them. */
const RESTAURANT_CAPABILITY_ORDER: readonly RestaurantCapability[] = [
  'channel_delivery',
  'channel_pickup',
  'channel_dine_in',
  'kitchen_one',
  'kitchen_two',
  'service_counter',
  'service_table',
  'service_self_serve',
  'surface_tables',
  'station_cashier',
  'station_waiter',
  'station_bar',
  'station_expo',
  'session_client',
  'session_waiter',
  'session_kitchen',
  'session_admin',
  'hardware_printer',
  'hardware_barcode',
  'hardware_pos',
  'hardware_card_terminal',
  'pay_cash',
  'pay_debit',
  'pay_credit',
  'pay_online',
  'tip_percentage',
  'tip_fixed_value',
  'promo_birthday',
  'promo_anniversary',
  'promo_loyalty',
  'split_bill',
  'loyalty_points',
]

/** What the branch is, in one line, given what it can do. */
export function branchArchetype(input: {
  capabilities: readonly RestaurantCapability[]
  tables: number
}): string {
  const caps = new Set(input.capabilities)
  const kitchens = caps.has('kitchen_two') ? 2 : caps.has('kitchen_one') ? 1 : 0
  const tables = input.tables
  const channels = (
    ['channel_delivery', 'channel_pickup', 'channel_dine_in'] as const
  ).filter((channel) => caps.has(channel))

  if (kitchens === 2) return 'Two-kitchen house'
  if (caps.has('station_bar') && kitchens === 0) return 'Drinks only'
  if (caps.has('station_bar')) return 'Bar and kitchen'
  if (caps.has('station_waiter')) return 'Full service'
  if (channels.length === 1 && channels[0] === 'channel_delivery' && tables === 0) {
    return 'Ghost kitchen'
  }
  if (!caps.has('station_cashier') && kitchens <= 1 && tables === 0) return 'One-person operator'
  if (caps.has('station_cashier') && kitchens >= 1 && tables === 0) return 'Two-person pizza shop'
  return 'Counter branch'
}

/** What the branch needs, given what it can do. */
export function deriveBranchState(input: {
  capabilities: readonly RestaurantCapability[]
  tables: number
  sections?: readonly string[]
  tipValue?: number | null
  rules?: readonly RestaurantPromotionRule[]
}): RestaurantDerivedBranch {
  const caps = new Set(input.capabilities)
  const has = (capability: RestaurantCapability): boolean => caps.has(capability)
  const kitchens = has('kitchen_two') ? 2 : has('kitchen_one') ? 1 : 0
  const tables = has('surface_tables') ? input.tables : 0
  const printing = has('hardware_printer')
  const barcode = has('hardware_barcode')

  const channels: RestaurantChannel[] = (
    ['delivery', 'pickup', 'dine_in'] as const
  ).filter((channel) => {
    if (channel === 'delivery') return has('channel_delivery')
    if (channel === 'pickup') return has('channel_pickup')
    return has('channel_dine_in')
  })

  const staff: RestaurantDerivedBranch['staff'] = []
  const solo =
    channels.length > 0 &&
    !has('station_cashier') &&
    !has('station_waiter') &&
    !has('station_bar') &&
    kitchens <= 1 &&
    tables === 0

  if (solo) {
    staff.push({
      role: 'Owner-operator',
      station: kitchens >= 1 ? 'Cashier + Kitchen A' : 'Counter',
      device: 'POS terminal',
    })
  } else if (channels.length > 0) {
    if (has('station_waiter')) {
      staff.push({ role: 'Waiter', station: 'Dining floor', device: 'Waiter handheld' })
    }
    if (has('station_cashier')) {
      staff.push({ role: 'Cashier', station: 'Cashier', device: 'POS terminal + receipt printer' })
    }
    if (kitchens >= 1) {
      staff.push({
        role: 'Cook',
        station: 'Kitchen A',
        device: barcode ? 'KDS screen + barcode scanner' : 'KDS screen',
      })
    }
    if (kitchens === 2) {
      staff.push({ role: 'Grill cook', station: 'Kitchen B', device: 'KDS screen' })
    }
    if (has('station_bar')) {
      staff.push({ role: 'Bartender', station: 'Bar', device: 'KDS screen' })
    }
    if (has('station_expo') || kitchens === 2) {
      staff.push({ role: 'Expo', station: 'Expo', device: 'Merge screen' })
    }
  }

  const stations: RestaurantDerivedBranch['stations'] = []
  if (has('station_cashier')) {
    stations.push({
      station: 'Cashier',
      ticket: printing ? 'Order ticket + payment receipt' : 'Screen only',
      printer: printing ? 'Receipt printer' : '',
      items: 'Every order line (intake)',
    })
  }
  if (kitchens >= 1) {
    stations.push({
      station: 'Kitchen A',
      ticket: printing ? (barcode ? 'Kitchen ticket + barcode' : 'Kitchen ticket') : 'KDS only',
      printer: printing ? 'Kitchen printer' : '',
      items: 'Pizza, hot food, dessert',
    })
  }
  if (kitchens === 2) {
    stations.push({
      station: 'Kitchen B',
      ticket: printing ? 'Split ticket - grill items' : 'KDS only',
      printer: printing ? 'Kitchen 2 printer' : '',
      items: 'Grill and shawarma items',
    })
  }
  if (has('station_bar')) {
    stations.push({
      station: 'Bar',
      ticket: printing ? 'Drinks ticket' : 'KDS only',
      printer: printing ? 'Bar printer' : '',
      items: 'Drinks (age-restricted items flagged)',
    })
  }
  if (has('station_expo') || kitchens === 2) {
    stations.push({
      station: 'Expo',
      ticket: 'No ticket - merges Kitchen A and Kitchen B',
      printer: '',
      items: 'Call and bag',
    })
  }
  if (has('station_waiter')) {
    stations.push({
      station: 'Dining floor',
      ticket: printing ? 'Table ticket' : 'Screen only',
      printer: printing ? 'Table printer' : '',
      items: 'Table orders',
    })
  }
  for (const section of input.sections ?? []) {
    stations.push({
      station: `Section: ${section}`,
      ticket: printing ? `Named-section ticket (${section})` : 'KDS only',
      printer: printing ? `${section} printer` : '',
      items: `Items in ${section}`,
    })
  }

  const sessions: RestaurantSessionKind[] = []
  if (has('session_client')) sessions.push('client')
  if (has('session_waiter')) sessions.push('waiter')
  if (kitchens >= 1 || has('station_bar')) sessions.push('kitchen')
  if (has('session_admin')) sessions.push('admin')

  const payments: RestaurantPaymentMethod[] = []
  if (has('pay_cash')) payments.push('cash')
  if (has('pay_debit')) payments.push('debit')
  if (has('pay_credit')) payments.push('credit')
  if (has('pay_online')) payments.push('online')

  const tipMode: RestaurantTipMode = has('tip_percentage')
    ? 'percentage'
    : has('tip_fixed_value')
      ? 'fixed_value'
      : 'none'

  const promotions = derivePromotions(input.rules ?? [], caps)

  return {
    archetype: branchArchetype({ capabilities: input.capabilities, tables }),
    channels,
    kitchens,
    tables,
    staff,
    stations,
    sessions,
    payments,
    tipMode,
    tipValue: tipMode === 'none' ? null : (input.tipValue ?? null),
    promotions,
  }
}

/** The promotions a branch offers, from its rules when it has them. */
function derivePromotions(
  rules: readonly RestaurantPromotionRule[],
  caps: ReadonlySet<RestaurantCapability>,
): RestaurantDerivedBranch['promotions'] {
  const kinds = (['birthday', 'anniversary', 'loyalty'] as const).filter((kind) =>
    caps.has(kind === 'birthday' ? 'promo_birthday' : kind === 'anniversary' ? 'promo_anniversary' : 'promo_loyalty'),
  )
  return kinds.map((kind) => {
    const rule = rules.find((candidate) => candidate.kind === kind && candidate.active)
    if (!rule) {
      const fallback: Record<string, { effect: string; scope: string; frequency: string }> = {
        birthday: { effect: '10% off the order', scope: 'order', frequency: 'per_year' },
        anniversary: { effect: '5.00 CAD off the order', scope: 'order', frequency: 'per_year' },
        loyalty: { effect: 'Points reward', scope: 'item', frequency: 'per_visit' },
      }
      return { kind, ...fallback[kind] }
    }
    const effect =
      rule.effect.type === 'percent'
        ? `${rule.effect.value}% off the ${rule.scope}`
        : `${(rule.effect.valueCents / 100).toFixed(2)} CAD off the ${rule.scope}`
    return { kind, effect, scope: rule.scope, frequency: rule.frequency }
  })
}
