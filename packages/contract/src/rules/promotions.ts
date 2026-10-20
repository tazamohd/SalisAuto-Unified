/** Promotions and discount codes (MM-11 · N32): how much a code is worth on a
 *  given subtotal, and whether it may be used at all right now.
 *
 *  These are pure functions because both sides need the same answer and the
 *  server is the one that has to be believed: the screen shows the discount a
 *  code will produce, and the route stores exactly that figure. A rule that
 *  lived only in the form would be a rule a second screen contradicts.
 *
 *  **Money stays in halalas and the arithmetic stays integer.** A percentage is
 *  carried in basis points (1500 = 15 %), exactly as `VAT_RATE_BPS` carries the
 *  VAT rate, and the product `subtotal × bps` is computed on BigInt and divided
 *  once, half-up — the same rule `computeInvoiceTotals` applies to a line sum.
 *  A float would round a 10 % discount on SAR 1,840.10 to 184.01 instead of
 *  184.01 — or, worse, to a number that does not reconcile with the invoice
 *  header the same code computed a second later.
 *
 *  **A discount never exceeds the subtotal.** `computeInvoiceTotals` clamps it
 *  as the last line of defence, but a code that silently gave away more than the
 *  document is worth would leave the stored `discount_halalas` and the stored
 *  total disagreeing with what the cap arithmetic said, so the cap is applied
 *  here, once, where the code's own value is known.
 *
 *  **ZATCA.** Nothing here changes how a discount reaches the authority. The
 *  figure these rules produce is the one field the invoice header already
 *  carries (`discount_halalas`), which `ubl.ts` renders as a document-level
 *  `cac:AllowanceCharge` while VAT is computed on the *net* — `total = subtotal
 *  + tax − discount`. The XML, the hash chain and the QR are untouched by a
 *  promotion; the hash is taken over whatever document was signed, and a
 *  discount is not a reason to re-sign anything differently.
 */
import type { RuleFailure } from './money'

/** 100 % in basis points. A code cannot be worth more than the document. */
export const PERCENT_MAX_BPS = 10_000

const BPS_DIVISOR = 10_000n

export type DiscountKind = 'percent' | 'fixed'

/** What a code is worth, in the terms the route and the screen both hold. */
export interface DiscountValue {
  kind: DiscountKind
  /** Basis points for `percent` (1500 = 15 %), halalas for `fixed`. */
  value: number
  /** An offer with a ceiling: the most this code may ever take off one
   *  document, whatever the percentage or fixed figure works out to. Null for
   *  no ceiling. */
  maxDiscountHalalas?: number | null
}

/** `n × bps / 10000`, rounded half-up once, in integer arithmetic. `subtotal`
 *  can be 9.0e15 and bps 1e4, so the product passes 2^53 long before the total
 *  does — the reason this is BigInt and not `roundHalfUp(subtotal * bps / …)`. */
function percentOf(subtotalHalalas: number, bps: number): number {
  const product = BigInt(subtotalHalalas) * BigInt(bps)
  const negative = product < 0n
  const abs = negative ? -product : product
  const q = (abs + BPS_DIVISOR / 2n) / BPS_DIVISOR
  return Number(negative ? -q : q)
}

/** The discount a code takes off a subtotal: never negative, never more than
 *  the subtotal, and never more than the code's own ceiling.
 *
 *  A subtotal of zero is worth 0 — a document with nothing on it is not made
 *  cheaper by a code, and a percentage of nothing is not a rounding error to
 *  be carried into a total. */
export function discountHalalasFor(subtotalHalalas: number, code: DiscountValue): number {
  if (!Number.isSafeInteger(subtotalHalalas) || subtotalHalalas < 0) {
    throw new RangeError('subtotalHalalas must be a non-negative integer count of halalas')
  }
  if (!Number.isSafeInteger(code.value) || code.value <= 0) {
    throw new RangeError('a discount code must be worth something')
  }
  const raw =
    code.kind === 'percent' ? percentOf(subtotalHalalas, Math.min(code.value, PERCENT_MAX_BPS)) : code.value
  const ceiling = code.maxDiscountHalalas ?? null
  return Math.min(raw, ceiling ?? Number.MAX_SAFE_INTEGER, subtotalHalalas)
}

/** Crockford-ish alphabet for a code that gets read aloud across a counter and
 *  typed on a phone: no `I`, `L`, `O`, `U`, so a code cannot be mistyped into a
 *  different code. Mirrors `REFERRAL_CODE_ALPHABET`, which exists for the same
 *  reason. */
export const DISCOUNT_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ'

/** Normalizes a typed code for lookup and for storage: trimmed, upper-cased,
 *  spaces and dashes removed. `save 10` and `SAVE-10` are the same code. */
export function normalizeDiscountCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[\s-]/g, '')
}

/** A code a customer can use. */
export type DiscountCodeStatus = 'active' | 'paused'

/** Everything the eligibility rules need about one code, read under the
 *  caller's lock. Plain values, so the same rules run from the route and from a
 *  unit test. */
export interface DiscountFacts {
  status: DiscountCodeStatus
  /** ISO instants; null means "no lower bound" / "no upper bound". */
  startsAt: string | null
  endsAt: string | null
  minSubtotalHalalas: number | null
  /** Total redemptions allowed across the whole organization; null for
   *  unlimited. */
  maxRedemptions: number | null
  /** Live redemptions so far, across every customer. */
  redeemedCount: number
  /** Redemptions one customer may hold; null for unlimited. */
  maxPerCustomer: number | null
  /** That customer's live redemptions. Zero when the document has no customer
   *  behind it (a walk-in), because a walk-in cannot be counted against a
   *  per-customer cap it does not belong to. */
  customerRedemptionCount: number
}

function instantOf(value: string | null): number | null {
  if (value === null) return null
  const parsed = Date.parse(value)
  if (Number.isNaN(parsed)) throw new RangeError(`not an instant: ${value}`)
  return parsed
}

/** Whether `code` may be applied to a document worth `subtotalHalalas` at
 *  `nowIso`, and if not, why — in the order a person would say it. Dates and
 *  status first (the code is not running), then the money floor, then the two
 *  caps.
 *
 *  The failure names `code` because that is the field the request body carries;
 *  the caller renames nothing. A caller that wants a different field (a form
 *  with `promoCode`) rewrites it once, where it knows the name. */
/** Why a code was refused.
 *
 *  `cap_reached` and `customer_cap_reached` are set apart from the rest on
 *  purpose: they are not a rule the caller can fix by changing the request, they
 *  are the answer "someone else got there first" — the same condition the
 *  database guard raises when an apply loses the race. Everything else is a
 *  property of the code or the document the caller can act on. The route maps
 *  the two groups onto different HTTP answers, and reads this field rather than
 *  matching on the message, so rewording a refusal cannot silently change a
 *  status code. */
export type DiscountRefusalReason =
  | 'paused'
  | 'document_has_code'
  | 'not_started'
  | 'ended'
  | 'min_subtotal'
  | 'cap_reached'
  | 'customer_cap_reached'

/** A `RuleFailure` that also says which refusal it is. The `code`/`message`/
 *  `field` shape is unchanged, so every existing reader keeps working. */
export type DiscountCodeFailure = RuleFailure & { reason: DiscountRefusalReason }

export function checkDiscountCode(args: {
  facts: DiscountFacts
  subtotalHalalas: number
  nowIso: string
  /** Set when a document already carries a code — one code per document. */
  documentHasCode?: boolean
}): DiscountCodeFailure | null {
  const { facts } = args
  if (facts.status !== 'active') {
    return { code: 'rule_violated', reason: 'paused', message: 'That discount code is paused.', field: 'code' }
  }
  if (args.documentHasCode) {
    return {
      code: 'rule_violated',
      reason: 'document_has_code',
      message: 'This document already has a discount code on it.',
      field: 'code',
    }
  }
  const now = instantOf(args.nowIso)
  const startsAt = instantOf(facts.startsAt)
  const endsAt = instantOf(facts.endsAt)
  if (startsAt !== null && now !== null && now < startsAt) {
    return {
      code: 'rule_violated',
      reason: 'not_started',
      message: `That discount code starts on ${facts.startsAt}.`,
      field: 'code',
    }
  }
  if (endsAt !== null && now !== null && now > endsAt) {
    return {
      code: 'rule_violated',
      reason: 'ended',
      message: `That discount code ended on ${facts.endsAt}.`,
      field: 'code',
    }
  }
  if (facts.minSubtotalHalalas !== null && args.subtotalHalalas < facts.minSubtotalHalalas) {
    return {
      code: 'rule_violated',
      reason: 'min_subtotal',
      message: `That discount code needs a subtotal of at least ${facts.minSubtotalHalalas} halalas.`,
      field: 'code',
    }
  }
  if (facts.maxRedemptions !== null && facts.redeemedCount >= facts.maxRedemptions) {
    return {
      code: 'rule_violated',
      reason: 'cap_reached',
      message: 'That discount code has reached its limit.',
      field: 'code',
    }
  }
  if (facts.maxPerCustomer !== null && facts.customerRedemptionCount >= facts.maxPerCustomer) {
    return {
      code: 'rule_violated',
      reason: 'customer_cap_reached',
      message: 'That customer has already used this discount code.',
      field: 'code',
    }
  }
  return null
}

/** How much of a code is left, for a screen that shows "4 of 10 used" and for
 *  the validation endpoint. Null is "no limit", which is different from zero
 *  ("none left") and is not the same thing on screen. */
export interface DiscountAvailability {
  redeemedCount: number
  maxRedemptions: number | null
  redemptionsRemaining: number | null
  customerRedemptionCount: number
  maxPerCustomer: number | null
  customerRedemptionsRemaining: number | null
}

export function discountAvailability(facts: DiscountFacts): DiscountAvailability {
  return {
    redeemedCount: facts.redeemedCount,
    maxRedemptions: facts.maxRedemptions,
    redemptionsRemaining:
      facts.maxRedemptions === null ? null : Math.max(0, facts.maxRedemptions - facts.redeemedCount),
    customerRedemptionCount: facts.customerRedemptionCount,
    maxPerCustomer: facts.maxPerCustomer,
    customerRedemptionsRemaining:
      facts.maxPerCustomer === null ? null : Math.max(0, facts.maxPerCustomer - facts.customerRedemptionCount),
  }
}

/** What a code is worth right now on a document worth `subtotalHalalas`, or the
 *  failure that says why it may not be used. The route stores the
 *  `discountHalalas` from here and never a figure the client sent. */
export function quoteDiscountCode(args: {
  facts: DiscountFacts
  value: DiscountValue
  subtotalHalalas: number
  nowIso: string
  documentHasCode?: boolean
}): { discountHalalas: number; totals: { subtotalHalalas: number; discountHalalas: number } } | DiscountCodeFailure {
  const failure = checkDiscountCode({
    facts: args.facts,
    subtotalHalalas: args.subtotalHalalas,
    nowIso: args.nowIso,
    documentHasCode: args.documentHasCode,
  })
  if (failure) return failure
  const discountHalalas = discountHalalasFor(args.subtotalHalalas, args.value)
  return {
    discountHalalas,
    totals: { subtotalHalalas: args.subtotalHalalas, discountHalalas },
  }
}