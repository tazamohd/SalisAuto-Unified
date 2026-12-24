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

/** The two refusals a cap produces, named because they are answered differently
 *  from the rest. A paused code, a closed window or a subtotal below the floor
 *  is a request that may not be made — 422. A cap already spent is a state
 *  somebody else put the code in; nothing about the request is malformed and
 *  retrying it never helps, which is a 409. `discount_code_redeem_guard()`
 *  refuses the same two conditions at the moment of insert and the server
 *  translates its wording to the same pair, so the request that loses a race
 *  gets the status the request that checks first gets.
 *
 *  Kept as one constant so the sentence the rules return and the sentence the
 *  predicate below matches cannot drift apart. */
const DISCOUNT_CAP_REFUSALS = {
  total: 'That discount code has reached its limit.',
  perCustomer: 'That customer has already used this discount code.',
} as const

/** Whether a refusal from `checkDiscountCode` is one of the two cap refusals. */
export function isDiscountCapRefusal(failure: RuleFailure): boolean {
  return (
    failure.message === DISCOUNT_CAP_REFUSALS.total ||
    failure.message === DISCOUNT_CAP_REFUSALS.perCustomer
  )
}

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

/** The discount a typed document takes when it is given an amount, a percentage
 *  of the subtotal, or both: the greater of the two, never more than the
 *  subtotal. `percent` is 0 to 100 with at most two decimals, so it is a whole
 *  number of basis points; the result is rounded half-up once. */
export function greaterDiscountHalalas(
  subtotalHalalas: number,
  discount: { discountHalalas?: number; discountPercent?: number },
): number {
  const bps = Math.min(Math.round((discount.discountPercent ?? 0) * 100), PERCENT_MAX_BPS)
  const fromPercent = bps > 0 ? percentOf(subtotalHalalas, bps) : 0
  return Math.min(Math.max(discount.discountHalalas ?? 0, fromPercent), subtotalHalalas)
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
export function checkDiscountCode(args: {
  facts: DiscountFacts
  subtotalHalalas: number
  nowIso: string
  /** Set when a document already carries a code — one code per document. */
  documentHasCode?: boolean
}): RuleFailure | null {
  const { facts } = args
  if (facts.status !== 'active') {
    return { code: 'rule_violated', message: 'That discount code is paused.', field: 'code' }
  }
  if (args.documentHasCode) {
    return {
      code: 'rule_violated',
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
      message: `That discount code starts on ${facts.startsAt}.`,
      field: 'code',
    }
  }
  if (endsAt !== null && now !== null && now > endsAt) {
    return {
      code: 'rule_violated',
      message: `That discount code ended on ${facts.endsAt}.`,
      field: 'code',
    }
  }
  if (facts.minSubtotalHalalas !== null && args.subtotalHalalas < facts.minSubtotalHalalas) {
    return {
      code: 'rule_violated',
      message: `That discount code needs a subtotal of at least ${facts.minSubtotalHalalas} halalas.`,
      field: 'code',
    }
  }
  if (facts.maxRedemptions !== null && facts.redeemedCount >= facts.maxRedemptions) {
    return { code: 'rule_violated', message: DISCOUNT_CAP_REFUSALS.total, field: 'code' }
  }
  if (facts.maxPerCustomer !== null && facts.customerRedemptionCount >= facts.maxPerCustomer) {
    return {
      code: 'rule_violated',
      message: DISCOUNT_CAP_REFUSALS.perCustomer,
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
}): { discountHalalas: number; totals: { subtotalHalalas: number; discountHalalas: number } } | RuleFailure {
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