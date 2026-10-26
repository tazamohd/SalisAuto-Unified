/** Stock invariants (`MASTER_BUSINESS_RULES.md` §Inventory). */
import type { MovementType } from '../entities/part'
import type { RuleFailure } from './money'

/** The sign a movement type applies to on-hand quantity.
 *
 *  For a transfer this is the sign of the *debit* row. The route writes the
 *  paired credit row (+qty against the destination branch) in the same
 *  transaction, so the org's books conserve; this function answers "what does
 *  the requested row do", which is also the feasibility question the guard
 *  below asks. */
export function movementDelta(type: MovementType, qty: number): number {
  switch (type) {
    case 'in':
    case 'return':
      return qty
    case 'out':
    case 'damage':
    case 'transfer':
    case 'adjust_down':
      return -qty
    case 'adjust':
      return qty
  }
}

/** No negative stock unless the part is explicitly backorderable, and never a
 *  consumption larger than what is unreserved — unless it consumes a
 *  reservation, in which case the reservation is the bound. */
export function checkMovement(args: {
  type: MovementType
  qty: number
  onHand: number
  reserved: number
  backorderable: boolean
  fromReservation?: boolean
}): RuleFailure | null {
  if (args.qty <= 0) {
    return { code: 'rule_violated', message: 'A movement quantity must be positive.', field: 'qty' }
  }
  /* The reservation is the bound the caller chose, so it is the message they
   * get — checked before the generic negative-stock guard, which would name
   * the symptom rather than the limit. */
  if (args.type === 'out' && args.fromReservation && args.qty > args.reserved) {
    return {
      code: 'rule_violated',
      message: 'Cannot consume more than is reserved.',
      field: 'qty',
    }
  }
  const next = args.onHand + movementDelta(args.type, args.qty)
  if (next < 0 && !args.backorderable) {
    return {
      code: 'rule_violated',
      message: 'This movement would take stock negative and the part is not backorderable.',
      field: 'qty',
    }
  }
  if ((args.type === 'out' && !args.fromReservation) || args.type === 'transfer') {
    const available = args.onHand - args.reserved
    if (args.qty > available && !args.backorderable) {
      return {
        code: 'rule_violated',
        message: 'Only unreserved stock can be consumed or transferred.',
        field: 'qty',
      }
    }
  }
  return null
}

/** `Reserved ≤ Available`. */
export function checkReservation(args: {
  qty: number
  onHand: number
  reserved: number
}): RuleFailure | null {
  if (args.reserved + args.qty > args.onHand) {
    return {
      code: 'rule_violated',
      message: 'Cannot reserve more than is on hand.',
      field: 'qty',
    }
  }
  return null
}

/** A release cannot give back more than is held. */
export function checkReservationRelease(args: {
  qty: number
  reserved: number
}): RuleFailure | null {
  if (args.qty > args.reserved) {
    return {
      code: 'rule_violated',
      message: 'Cannot release more than is reserved.',
      field: 'qty',
    }
  }
  return null
}

/** Receiving quantity ≤ ordered quantity; over-receipt needs approval. */
export function checkReceipt(args: {
  receivingQty: number
  orderedQty: number
  alreadyReceivedQty: number
  approved: boolean
}): RuleFailure | null {
  const total = args.alreadyReceivedQty + args.receivingQty
  if (total > args.orderedQty && !args.approved) {
    return {
      code: 'rule_violated',
      message: 'Receiving more than was ordered needs an approval.',
      field: 'receivingQty',
    }
  }
  return null
}

/** How a quantity leaving a branch's shelf is sourced (2030-XBS, 0137).
 *
 *  A branch draws first on its own shelf and then on the stock not yet
 *  allocated to any branch — the stock a part created organization-wide, or
 *  held before 0137 on a part with no home branch, still has. It never draws
 *  on another branch's shelf: that stock has to be transferred first, which
 *  is the whole reason the split exists. A backorderable part may go past
 *  zero, and the shortfall lands in the unallocated remainder, never on a
 *  shelf. `branchHeld` is null when the movement names no branch at all, so
 *  only the unallocated remainder is in play. */
export function shelfDraw(args: {
  qty: number
  branchHeld: number | null
  unallocated: number
  backorderable: boolean
}): { fromBranch: number; fromUnallocated: number } | RuleFailure {
  const held = Math.max(args.branchHeld ?? 0, 0)
  const fromBranch = Math.min(held, args.qty)
  const fromUnallocated = args.qty - fromBranch
  if (fromUnallocated > Math.max(args.unallocated, 0) && !args.backorderable) {
    const usable = held + Math.max(args.unallocated, 0)
    return {
      code: 'rule_violated',
      message: `Only ${usable} can be taken from here; the rest is on other branches’ shelves. Transfer it here first.`,
      field: 'qty',
    }
  }
  return { fromBranch, fromUnallocated }
}
