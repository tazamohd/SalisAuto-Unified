/** Pricing rules (BLK-013 wave 2, pack AJ): gross margin and a margin-band
 *  price suggestion, for Dynamic Pricing and the Intelligent Price Optimizer.
 *  (Forecasting and recommendation are batch 8's, `server/src/ai/`.)
 *
 *  **There is no trained model here, and nothing pretends to be one.** Each
 *  function is a transparent, deterministic method over recorded figures, so a
 *  screen can name the method beside each figure and a person can check it by
 *  hand. The margin band is passed in by the caller from an organization
 *  setting with no default (`entities/org-decisions.ts`, a `[D]` row); none is
 *  chosen here.
 *
 *  Pure functions only: no clock, no I/O. Money is integer halalas, shares are
 *  integer basis points (10 000 = 100 %). */

/* ═══════════════════════════════════════════════════════════════ margins */

/** Gross margin on the sell price, `(price − cost) / price`, in basis points
 *  rounded toward zero. `null` when either figure is missing or the price is
 *  not positive — a margin on a zero price is not a number. */
export function marginBps(priceHalalas: number | null, costHalalas: number | null): number | null {
  if (priceHalalas == null || costHalalas == null || priceHalalas <= 0) return null
  return Math.trunc(((priceHalalas - costHalalas) * 10_000) / priceHalalas)
}

/** The lowest whole-halala sell price that earns at least `targetBps` gross
 *  margin on `costHalalas`. `null` for a target of 100 % or more, which no
 *  finite price reaches. */
export function priceForMarginBps(costHalalas: number, targetBps: number): number | null {
  if (targetBps >= 10_000) return null
  return Math.ceil((costHalalas * 10_000) / (10_000 - targetBps) - 1e-9)
}

export type MarginPosition = 'below' | 'within' | 'above'

/** Where a part's margin sits against the organization's target band, and the
 *  price that would bring it to the nearest edge. A suggestion only — nothing
 *  here changes a price. `null` when the margin cannot be computed or the band
 *  is inverted. */
export function marginSuggestion(args: {
  priceHalalas: number
  costHalalas: number | null
  minBps: number
  maxBps: number
}): { position: MarginPosition; marginBps: number; suggestedPriceHalalas: number | null } | null {
  if (args.minBps > args.maxBps) return null
  const margin = marginBps(args.priceHalalas, args.costHalalas)
  if (margin === null || args.costHalalas == null) return null
  if (margin < args.minBps) {
    return { position: 'below', marginBps: margin, suggestedPriceHalalas: priceForMarginBps(args.costHalalas, args.minBps) }
  }
  if (margin > args.maxBps) {
    /* The highest price still inside the band is the lowest price that earns
     * more than `max`, less one halala; the rounding in `priceForMarginBps`
     * goes up, so step back while it overshoots. */
    let price = priceForMarginBps(args.costHalalas, args.maxBps)
    if (price !== null) {
      while (price > 0 && (marginBps(price, args.costHalalas) ?? 0) > args.maxBps) price -= 1
    }
    return { position: 'above', marginBps: margin, suggestedPriceHalalas: price }
  }
  return { position: 'within', marginBps: margin, suggestedPriceHalalas: null }
}
