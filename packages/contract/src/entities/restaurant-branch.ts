/** A restaurant branch and the capabilities that shape it.
 *
 *  A branch is **not** a restaurant type. It is a set of capabilities, and
 *  everything a branch shows - its staffing, its stations, its tickets, its
 *  sessions, its payment methods and its promotions - is *derived* from that
 *  set. A two-person pizza shop, a one-person counter and a delivery kitchen
 *  are three capability sets, not three kinds of branch, which is why one
 *  panel covers all of them.
 *
 *  **Money.** This vertical operates in Canada, so the minor unit is the
 *  Canadian cent, not the halala: `CAD 18.40` is `1840`. The rule the
 *  platform follows is the one that matters - an integer count of minor
 *  units, never a float and never a currency in a column - and the currency
 *  is carried explicitly on the branch so a screen cannot format a Canadian
 *  total as riyals.
 *
 *  **Capabilities and their counterparts.** Turning one on does not leave the
 *  branch half-wired: the server applies the counterpart rules (a dine-in
 *  branch has tables, a branch with waiters has tables, a second kitchen
 *  implies the first) and returns the freshly derived profile. The panel
 *  never derives anything itself.
 */
import { z } from 'zod'
import { ulid } from '../primitives'

/** Integer Canadian cents. Money is never a float and never a decimal. */
export const restaurantCents = z
  .number()
  .int('money must be an integer count of cents')
  .min(0, 'money cannot be negative')
  .max(Number.MAX_SAFE_INTEGER)

export const restaurantSignedCents = z
  .number()
  .int('money must be an integer count of cents')
  .min(-Number.MAX_SAFE_INTEGER)
  .max(Number.MAX_SAFE_INTEGER)

/** Every capability the drop-down can add to a branch. */
export const RESTAURANT_CAPABILITIES = [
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
] as const

export type RestaurantCapability = (typeof RESTAURANT_CAPABILITIES)[number]

export const restaurantCapability = z.enum(RESTAURANT_CAPABILITIES)

/** The templates a branch can be created from. A scratch branch starts empty. */
export const RESTAURANT_TEMPLATES = [
  'pizza_two_staff',
  'one_person_operator',
  'full_service_waiter',
  'two_kitchen_house',
  'bar_and_kitchen',
  'ghost_kitchen',
  'drinks_only',
  'food_truck',
] as const

export type RestaurantTemplate = (typeof RESTAURANT_TEMPLATES)[number]

export const restaurantTemplate = z.enum(RESTAURANT_TEMPLATES)

/** The four sessions a branch can offer. */
export const RESTAURANT_SESSION_KINDS = ['client', 'waiter', 'kitchen', 'admin'] as const

export type RestaurantSessionKind = (typeof RESTAURANT_SESSION_KINDS)[number]

export const restaurantSessionKind = z.enum(RESTAURANT_SESSION_KINDS)

export const RESTAURANT_CHANNELS = ['delivery', 'pickup', 'dine_in'] as const

export type RestaurantChannel = (typeof RESTAURANT_CHANNELS)[number]

export const restaurantChannel = z.enum(RESTAURANT_CHANNELS)

export const RESTAURANT_PAYMENT_METHODS = ['cash', 'debit', 'credit', 'online'] as const

export type RestaurantPaymentMethod = (typeof RESTAURANT_PAYMENT_METHODS)[number]

export const restaurantPaymentMethod = z.enum(RESTAURANT_PAYMENT_METHODS)

export const RESTAURANT_TIP_MODES = ['none', 'percentage', 'fixed_value'] as const

export type RestaurantTipMode = (typeof RESTAURANT_TIP_MODES)[number]

export const restaurantTipMode = z.enum(RESTAURANT_TIP_MODES)

/** How a branch was created: from a template or from nothing. */
export const restaurantBranchSource = z.enum(['template', 'scratch'])

/** A branch as it is stored. */
export const restaurantBranch = z
  .object({
    id: ulid,
    restaurantId: ulid,
    name: z.string().min(1).max(120),
    province: z.string().min(2).max(32),
    /** Canadian dollars. The minor unit is the cent. */
    currency: z.literal('CAD'),
    templateId: z.string().nullable(),
    source: restaurantBranchSource,
    capabilities: z.array(restaurantCapability),
    /** Named menu sections - a shawarma counter, a dessert station - each
     *  becomes a prep station of its own. */
    sections: z.array(z.string().min(1).max(64)),
    tables: z.number().int().min(0).max(500),
    /** The tax profile is operator data per province, never a hardcoded rate. */
    taxProfileCode: z.string().min(1).max(64),
    createdAt: z.string(),
  })
  .strict()

export type RestaurantBranch = z.infer<typeof restaurantBranch>

/** One member of staff and what they run. */
export const restaurantDerivedStaff = z
  .object({
    role: z.string(),
    station: z.string(),
    device: z.string(),
  })
  .strict()

export type RestaurantDerivedStaff = z.infer<typeof restaurantDerivedStaff>

/** A station, the ticket it prints and what it makes. */
export const restaurantDerivedStation = z
  .object({
    station: z.string(),
    ticket: z.string(),
    printer: z.string(),
    items: z.string(),
  })
  .strict()

export type RestaurantDerivedStation = z.infer<typeof restaurantDerivedStation>

/** A promotion as the panel shows it. */
export const restaurantDerivedPromotion = z
  .object({
    kind: z.enum(['birthday', 'anniversary', 'loyalty']),
    effect: z.string(),
    scope: z.string(),
    frequency: z.string(),
  })
  .strict()

export type RestaurantDerivedPromotion = z.infer<typeof restaurantDerivedPromotion>

/** Everything the panel shows, derived by the server from the capabilities. */
export const restaurantDerivedBranch = z
  .object({
    archetype: z.string(),
    channels: z.array(restaurantChannel),
    kitchens: z.number().int().min(0).max(2),
    tables: z.number().int().min(0),
    staff: z.array(restaurantDerivedStaff),
    stations: z.array(restaurantDerivedStation),
    sessions: z.array(restaurantSessionKind),
    payments: z.array(restaurantPaymentMethod),
    tipMode: restaurantTipMode,
    tipValue: z.number().nullable(),
    promotions: z.array(restaurantDerivedPromotion),
  })
  .strict()

export type RestaurantDerivedBranch = z.infer<typeof restaurantDerivedBranch>

/** The branch profile the panel reads. */
export const restaurantBranchProfile = z
  .object({
    branchId: ulid,
    name: z.string(),
    province: z.string(),
    currency: z.literal('CAD'),
    templateId: z.string().nullable(),
    source: restaurantBranchSource,
    capabilities: z.array(restaurantCapability),
    derived: restaurantDerivedBranch,
  })
  .strict()

export type RestaurantBranchProfile = z.infer<typeof restaurantBranchProfile>

/** A branch as it is created. */
export const restaurantBranchCreate = z
  .object({
    restaurantId: ulid,
    name: z.string().min(1).max(120),
    province: z.string().min(2).max(32),
    templateId: z.string().nullable(),
    capabilities: z.array(restaurantCapability).default([]),
  })
  .strict()

export type RestaurantBranchCreate = z.infer<typeof restaurantBranchCreate>

/** A capability turned on or off. */
export const restaurantCapabilityToggle = z
  .object({
    capability: restaurantCapability,
    enabled: z.boolean(),
  })
  .strict()

export type RestaurantCapabilityToggle = z.infer<typeof restaurantCapabilityToggle>

export const restaurantBranchParams = z.object({ id: ulid }).strict()
