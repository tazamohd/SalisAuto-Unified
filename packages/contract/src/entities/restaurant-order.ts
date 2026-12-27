/** The restaurant order: its sessions, its seven steps and its promotions.
 *
 *  An order walks seven steps, and every step names the session that may
 *  perform it:
 *
 *    1  session_opened    a guest scans the table code, or a waiter opens the table
 *    2  order_placed      items are in a session - the guest's own, or the waiter's
 *    3  order_accepted    someone accepts the order
 *    4  sent_to_kitchen   the ticket is printed to the prep stations
 *    5  kitchen_accepted  the kitchen has taken the ticket
 *    6  ready_to_serve    the food is on the pass
 *    7  settled           paid - card terminal, cash or online - with the tip
 *
 *  A table can hold several guests at once, each with their own session and
 *  their own bill; one of them holds the table's admin session and may order
 *  for the others. Splitting the bill is therefore a property of the sessions
 *  on an order, not a separate kind of order.
 *
 *  **Money** is integer Canadian cents, as in the branch entity.
 */
import { z } from 'zod'
import { ulid } from '../primitives'
import { restaurantCents, restaurantPaymentMethod } from './restaurant-branch'

/** The seven steps of an order, in order. */
export const RESTAURANT_ORDER_STAGES = [
  'session_opened',
  'order_placed',
  'order_accepted',
  'sent_to_kitchen',
  'kitchen_accepted',
  'ready_to_serve',
  'settled',
] as const

export type RestaurantOrderStage = (typeof RESTAURANT_ORDER_STAGES)[number]

export const restaurantOrderStage = z.enum(RESTAURANT_ORDER_STAGES)

/** What can happen to an order. */
export const RESTAURANT_ORDER_EVENTS = [
  'open_session',
  'place_order',
  'accept_order',
  'send_to_kitchen',
  'accept_in_kitchen',
  'serve',
  'settle',
  'reject',
  'cancel',
] as const

export type RestaurantOrderEvent = (typeof RESTAURANT_ORDER_EVENTS)[number]

export const restaurantOrderEvent = z.enum(RESTAURANT_ORDER_EVENTS)

/** A session on an order. */
export const restaurantOrderSession = z
  .object({
    id: ulid,
    kind: z.enum(['client', 'waiter', 'kitchen', 'admin']),
    /** The guest whose session this is, for a client session. */
    customerId: z.string().nullable(),
    /** The table this session sits at, for a dine-in order. */
    tableId: z.string().nullable(),
    /** The admin session of a table may order for the other guests. */
    isTableAdmin: z.boolean(),
  })
  .strict()

export type RestaurantOrderSession = z.infer<typeof restaurantOrderSession>

/** One item on an order. */
export const restaurantOrderLine = z
  .object({
    id: ulid,
    name: z.string().min(1).max(120),
    quantity: z.number().int().min(1).max(99),
    /** Unit price in cents. */
    unitCents: restaurantCents,
    /** The section the item belongs to, which decides the prep station. */
    section: z.string().min(1).max(64),
    /** The session that added the line - it decides whose bill it lands on. */
    sessionId: ulid,
  })
  .strict()

export type RestaurantOrderLine = z.infer<typeof restaurantOrderLine>

/** A ticket printed at one prep station. */
export const restaurantTicket = z
  .object({
    id: ulid,
    orderId: ulid,
    station: z.string(),
    printer: z.string(),
    /** The lines this ticket carries. */
    lineIds: z.array(ulid),
    /** The barcode the kitchen scans, when the branch has a scanner. */
    barcode: z.string().nullable(),
    printedAt: z.string().nullable(),
  })
  .strict()

export type RestaurantTicket = z.infer<typeof restaurantTicket>

/** An order as it is stored. */
export const restaurantOrder = z
  .object({
    id: ulid,
    branchId: ulid,
    tableId: z.string().nullable(),
    channel: z.enum(['delivery', 'pickup', 'dine_in']),
    stage: restaurantOrderStage,
    sessions: z.array(restaurantOrderSession),
    lines: z.array(restaurantOrderLine),
    tickets: z.array(restaurantTicket),
    /** The waiter who owns the table once the order was accepted. */
    ownerWaiterId: z.string().nullable(),
  })
  .strict()

export type RestaurantOrder = z.infer<typeof restaurantOrder>

/** How a promotion pays out. */
export const restaurantPromotionEffect = z.union([
  z.object({ type: z.literal('percent'), value: z.number().min(0).max(100) }).strict(),
  z.object({ type: z.literal('fixed_amount'), valueCents: restaurantCents }).strict(),
])

export type RestaurantPromotionEffect = z.infer<typeof restaurantPromotionEffect>

/** When a promotion may be used. */
export const RESTAURANT_PROMOTION_FREQUENCIES = ['per_year', 'per_visit'] as const

export type RestaurantPromotionFrequency = (typeof RESTAURANT_PROMOTION_FREQUENCIES)[number]

export const restaurantPromotionFrequency = z.enum(RESTAURANT_PROMOTION_FREQUENCIES)

/** What a promotion applies to. */
export const RESTAURANT_PROMOTION_SCOPES = ['order', 'item'] as const

export type RestaurantPromotionScope = (typeof RESTAURANT_PROMOTION_SCOPES)[number]

export const restaurantPromotionScope = z.enum(RESTAURANT_PROMOTION_SCOPES)

/** A promotion rule on a branch. */
export const restaurantPromotionRule = z
  .object({
    id: ulid,
    kind: z.enum(['birthday', 'anniversary', 'loyalty']),
    effect: restaurantPromotionEffect,
    scope: restaurantPromotionScope,
    frequency: restaurantPromotionFrequency,
    /** Two promotions may apply to the same order only when both say so. */
    stackable: z.boolean(),
    /** Whether a manager has to approve it before it is applied. */
    requiresManagerOverride: z.boolean(),
    /** For a loyalty rule, the points a guest needs before it applies. */
    minPoints: z.number().int().min(0).nullable(),
    active: z.boolean(),
  })
  .strict()

export type RestaurantPromotionRule = z.infer<typeof restaurantPromotionRule>

/** What the restaurant knows about a guest. */
export const restaurantCustomerContext = z
  .object({
    customerId: z.string(),
    /** ISO dates. Null when the guest has not given them. */
    birthDate: z.string().nullable(),
    anniversaryDate: z.string().nullable(),
    loyaltyPoints: z.number().int().min(0),
    tier: z.string().nullable(),
    /** The promotions already used, so a per-year rule can be used once. */
    redemptions: z.array(
      z
        .object({
          ruleId: ulid,
          /** The year the rule was used in, for a per-year rule. */
          period: z.string(),
        })
        .strict(),
    ),
  })
  .strict()

export type RestaurantCustomerContext = z.infer<typeof restaurantCustomerContext>

/** A discount the rule engine applied, and why. */
export const restaurantAppliedPromotion = z
  .object({
    ruleId: ulid,
    kind: z.enum(['birthday', 'anniversary', 'loyalty']),
    /** The phrase the ticket and the receipt print - a translation key. */
    reason: z.string(),
    /** The discount, in cents. Never more than the order is worth. */
    amountCents: restaurantCents,
  })
  .strict()

export type RestaurantAppliedPromotion = z.infer<typeof restaurantAppliedPromotion>

/** One guest's share of an order. */
export const restaurantSessionBill = z
  .object({
    sessionId: ulid,
    subtotalCents: restaurantCents,
    discountCents: restaurantCents,
    tipCents: restaurantCents,
    totalCents: restaurantCents,
    promotions: z.array(restaurantAppliedPromotion),
  })
  .strict()

export type RestaurantSessionBill = z.infer<typeof restaurantSessionBill>

/** What an order costs and how it is paid. */
export const restaurantSettlement = z
  .object({
    orderId: ulid,
    subtotalCents: restaurantCents,
    discountCents: restaurantCents,
    tipCents: restaurantCents,
    totalCents: restaurantCents,
    method: restaurantPaymentMethod,
    /** The bills, one per session - the split of a table. */
    bills: z.array(restaurantSessionBill),
    promotions: z.array(restaurantAppliedPromotion),
  })
  .strict()

export type RestaurantSettlement = z.infer<typeof restaurantSettlement>

/** A step of the flow, as the panel shows it. */
export const restaurantFlowStep = z
  .object({
    key: z.string(),
    label: z.string(),
    actor: z.enum(['client', 'waiter', 'kitchen', 'admin']),
    detail: z.string(),
  })
  .strict()

export type RestaurantFlowStep = z.infer<typeof restaurantFlowStep>

/** The routing plan of a branch: which station prints what. */
export const restaurantTicketPlan = z
  .object({
    station: z.string(),
    printer: z.string(),
    items: z.string(),
  })
  .strict()

export const restaurantOrderFlowResponse = z
  .object({
    steps: z.array(restaurantFlowStep),
    tickets: z.array(restaurantTicketPlan),
  })
  .strict()

export type RestaurantOrderFlowResponse = z.infer<typeof restaurantOrderFlowResponse>

export const restaurantOrderParams = z.object({ id: ulid }).strict()
