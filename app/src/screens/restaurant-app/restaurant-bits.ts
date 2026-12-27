import { RepositoryError } from '@/data/repository'

/* ── Restaurant management · the panel's own small tables ──
 * The capability groups, the template list, the CAD formatter and the
 * error text. Nothing here derives staffing, stations, tickets or money —
 * those come from the server, and this file only says how they are drawn. */

/** One capability the operator turns on or off. */
export interface RestaurantCapability {
  key: string
  label: string
}

/** A group of related capabilities, as the panel draws them. */
export interface RestaurantCapabilityGroup {
  id: string
  label: string
  capabilities: RestaurantCapability[]
}

/** A named capability set a branch can be started from. */
export interface RestaurantTemplate {
  id: string
  label: string
}

/** The templates the server knows by id. */
export const RESTAURANT_TEMPLATES: RestaurantTemplate[] = [
  { id: 'pizza_two_staff', label: 'Pizza shop — two staff' },
  { id: 'one_person_operator', label: 'One-person operator' },
  { id: 'full_service_waiter', label: 'Full service with waiters' },
  { id: 'two_kitchen_house', label: 'Two-kitchen house' },
  { id: 'bar_and_kitchen', label: 'Bar and kitchen' },
  { id: 'ghost_kitchen', label: 'Ghost kitchen' },
  { id: 'drinks_only', label: 'Drinks only' },
  { id: 'food_truck', label: 'Food truck' },
]

/** Every capability the panel offers, in the groups it offers them. */
export const CAPABILITY_GROUPS: RestaurantCapabilityGroup[] = [
  {
    id: 'channels',
    label: 'Order channels',
    capabilities: [
      { key: 'channel_delivery', label: 'Delivery' },
      { key: 'channel_pickup', label: 'Pickup' },
      { key: 'channel_dine_in', label: 'Dine in' },
    ],
  },
  {
    id: 'kitchen',
    label: 'Kitchen and stations',
    capabilities: [
      { key: 'kitchen_one', label: 'Kitchen 1' },
      { key: 'kitchen_two', label: 'Kitchen 2' },
      { key: 'station_cashier', label: 'Cashier station' },
      { key: 'station_waiter', label: 'Waiter station' },
      { key: 'station_bar', label: 'Bar station' },
    ],
  },
  {
    id: 'surface',
    label: 'Dining surface',
    capabilities: [
      { key: 'service_counter', label: 'Counter service' },
      { key: 'service_table', label: 'Table service' },
      { key: 'service_self_serve', label: 'Self-serve' },
      { key: 'surface_tables', label: 'Tables' },
    ],
  },
  {
    id: 'sessions',
    label: 'Sessions',
    capabilities: [
      { key: 'session_client', label: 'Client session' },
      { key: 'session_waiter', label: 'Waiter session' },
      { key: 'session_kitchen', label: 'Kitchen session' },
      { key: 'session_admin', label: 'Admin session' },
    ],
  },
  {
    id: 'hardware',
    label: 'Hardware',
    capabilities: [
      { key: 'hardware_printer', label: 'Order printer' },
      { key: 'hardware_barcode', label: 'Barcode scanner' },
      { key: 'hardware_pos', label: 'POS terminal' },
      { key: 'hardware_card_terminal', label: 'Card terminal' },
    ],
  },
  {
    id: 'payments',
    label: 'Payments and tips',
    capabilities: [
      { key: 'pay_cash', label: 'Cash' },
      { key: 'pay_debit', label: 'Debit (Interac)' },
      { key: 'pay_credit', label: 'Credit card' },
      { key: 'pay_online', label: 'Online payment' },
      { key: 'tip_percentage', label: 'Tip by percentage' },
      { key: 'tip_fixed_value', label: 'Tip by fixed value' },
      { key: 'split_bill', label: 'Split bill' },
    ],
  },
  {
    id: 'promotions',
    label: 'Promotions',
    capabilities: [
      { key: 'promo_birthday', label: 'Birthday promotion' },
      { key: 'promo_anniversary', label: 'Anniversary promotion' },
      { key: 'promo_loyalty', label: 'Loyalty promotion' },
      { key: 'loyalty_points', label: 'Loyalty points' },
    ],
  },
]

const CAD = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' })

/** Canadian money, as the server sends it: integer cents.
 *
 *  The shared `<Money>` component renders SAR only, so this vertical formats
 *  CAD itself rather than handing a Canadian amount to a Saudi formatter. The
 *  amount is the server's — nothing is added or subtracted here. */
export function formatCad(cents: number): string {
  return CAD.format(cents / 100)
}

/** The server's own message when it sent one, in the reader's language. */
export function failureText(error: unknown, language: string, fallback: string): string {
  if (error instanceof RepositoryError) {
    const pair = localised(error)
    const chosen = language === 'ar' ? pair.ar : pair.en
    if (chosen) return chosen
  }
  return messageOf(error) ?? fallback
}

/** The localised pair a `RepositoryError` carries, read defensively: the
 *  panel shows the server's wording, but never at the cost of a crash. */
function localised(error: unknown): { en?: string; ar?: string } {
  if (typeof error !== 'object' || error === null) return {}
  const messages = (error as { messages?: unknown }).messages
  if (typeof messages !== 'object' || messages === null) return {}
  const pair = messages as { en?: unknown; ar?: unknown }
  return {
    en: typeof pair.en === 'string' ? pair.en : undefined,
    ar: typeof pair.ar === 'string' ? pair.ar : undefined,
  }
}

/** The plain message a thrown error carries, when it has one. */
function messageOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  const message = (error as { message?: unknown }).message
  return typeof message === 'string' && message ? message : undefined
}
