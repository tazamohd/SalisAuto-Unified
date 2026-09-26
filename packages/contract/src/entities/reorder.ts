/** Auto-reorder rules (BLK-013 wave 2, pack AB).
 *
 *  One rule per part: the point at which available stock (`on_hand -
 *  reserved`) is low enough to reorder, how many to ask for, and — optionally —
 *  which supplier a person would prefer it came from. All three are values a
 *  person records against the part; nothing here is a default the code picks.
 *
 *  A rule never buys anything. The evaluation (`POST
 *  /procurement/reorder/evaluate`) turns a due rule into a **draft**
 *  requisition in the existing procurement model — the same `requisitions`
 *  table, the same `REQ-0001` codes, the same submit → approve → raise-PO
 *  lifecycle with its ceiling and segregation-of-duties checks. It never
 *  submits, never approves, never raises or sends a purchase order: those stay
 *  human decisions, taken on the requisition like any other.
 *
 *  Why the reorder point lives here and not only on `parts.reorder_level`:
 *  `reorder_level` is the low-stock *alert* the inventory screens already
 *  colour a row by; a reorder rule is the narrower decision to *draft a
 *  purchase* automatically, which not every part with an alert level should
 *  have. The rule form pre-fills from the part's alert level so the two start
 *  out agreeing, but the rule's own figure is what the evaluation reads.
 *
 *  The lifecycle is explicit and tiny — `active` ⇄ `paused` — so pausing a rule
 *  (a part being phased out, a supplier on hold) is a recorded state with a
 *  derived `pausedAt`, not a deleted row. */
import { z } from 'zod'
import { nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

export const reorderRuleStatus = z.enum(['active', 'paused'])
export type ReorderRuleStatus = z.infer<typeof reorderRuleStatus>

/** Every allowed move. Anything absent is refused server-side (`writers.ts`);
 *  staying in the same status is not a transition and is always allowed. */
export const REORDER_RULE_TRANSITIONS: Readonly<Record<ReorderRuleStatus, readonly ReorderRuleStatus[]>> = {
  active: ['paused'],
  paused: ['active'],
}

export function canTransitionReorderRule(from: ReorderRuleStatus, to: ReorderRuleStatus): boolean {
  return from === to || REORDER_RULE_TRANSITIONS[from].includes(to)
}

export const reorderRuleCreate = z.object({
  /** The `parts` row (ULID) the rule watches. One live rule per part. */
  partId: ulid,
  /** Reorder when available stock is at or below this many units. */
  reorderPoint: z.number().int().min(0).max(1_000_000),
  /** How many units the drafted requisition asks for. */
  reorderQty: z.number().int().min(1).max(1_000_000),
  /** A `suppliers` row. Carried onto the drafted requisition's notes; the
   *  supplier is chosen for real when a person raises the purchase order. */
  preferredSupplierId: ulid.optional(),
  status: reorderRuleStatus.optional(),
  notes: z.string().max(2000).optional(),
})
export type ReorderRuleCreate = z.infer<typeof reorderRuleCreate>

/** The part is fixed once a rule exists — a rule for a different part is a
 *  different rule. `preferredSupplierId: null` clears the preference. */
export const reorderRuleUpdate = reorderRuleCreate
  .omit({ partId: true, preferredSupplierId: true })
  .partial()
  .extend({ preferredSupplierId: ulid.nullable().optional() })
export type ReorderRuleUpdate = z.infer<typeof reorderRuleUpdate>

export const reorderRuleRow = appRow({
  partId: ulid,
  reorderPoint: z.number().int().min(0),
  reorderQty: z.number().int().min(1),
  preferredSupplierId: ulid.nullable(),
  status: reorderRuleStatus,
  /** Derived from the transition, never posted. */
  pausedAt: z.string().nullable(),
  /** Written by the evaluation, never posted. */
  lastTriggeredAt: z.string().nullable(),
  lastRequisitionId: ulid.nullable(),
  notes: z.string().nullable(),
})
export type ReorderRuleRow = z.infer<typeof reorderRuleRow>

/** What one evaluation did, rule by rule. `created` rows are always drafts. */
export const reorderEvaluationResult = z.object({
  evaluatedAt: z.string(),
  rulesEvaluated: z.number().int().min(0),
  created: z.array(
    z.object({
      ruleId: ulid,
      partSku: nonEmpty,
      requisitionId: ulid,
      requisitionCode: z.string(),
      qty: z.number().int().min(1),
      /** Where the estimated unit price came from: the last purchase-order
       *  price recorded for the SKU, or `none` (estimate left at zero for a
       *  person to fill in on the draft). */
      priceSource: z.enum(['last_purchase_order', 'none']),
    }),
  ),
  /** Due, but an open requisition or purchase order already carries the SKU. */
  covered: z.array(z.object({ ruleId: ulid, partSku: z.string(), coveredBy: z.string() })),
  notDue: z.number().int().min(0),
  paused: z.number().int().min(0),
  /** `procurement.reorderLeadTimeDays` (D-030). Null when unconfigured, in
   *  which case the drafts carry no needed-by date rather than a guessed one. */
  leadTimeDays: z.number().int().nullable(),
})
export type ReorderEvaluationResult = z.infer<typeof reorderEvaluationResult>
