import { skuKey } from '../primitives'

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

/* ── stock movements and the chart of accounts ───────────────────────────── */

/** The accounts a stock movement posts to, by the code the seeded chart uses.
 *
 *  Every code here is in the seeded chart (`1200`, `2000`, `5000`, `6000`), so
 *  the posting lands on accounts an organization already has rather than on
 *  ones it has to be given first. `5000` is the chart's "Cost of Services" and
 *  is the only cost-of-sales account the chart carries: parts consumed on a
 *  job are cost of sales, and a chart without a second cost account has one
 *  home for it. */
export const STOCK_ACCOUNT = {
  /** 1200 — Inventory: the stock itself. */
  inventory: '1200',
  /** 2000 — Accounts Payable: what a receipt is owed to a supplier. */
  accountsPayable: '2000',
  /** 5000 — Cost of Services: the chart's cost-of-sales account. */
  costOfSales: '5000',
  /** 6000 — Operating Expenses: write-offs and count differences. */
  operatingExpenses: '6000',
} as const

export interface StockPostingLine {
  accountCode: string
  debitHalalas: number
  creditHalalas: number
}

export interface StockPosting {
  /** What the movement is worth, in halalas. */
  valueHalalas: number
  lines: StockPostingLine[]
}

/** The moving-average unit cost after stock arrives at a stated cost.
 *
 *  The first valued receipt into an empty part establishes its basis. Later
 *  receipts against known positive stock average the old and new value, rounded
 *  to the nearest halala. Positive stock whose existing cost is unknown stays
 *  unknown rather than pretending the new receipt valued the old units too.
 *  Negative-stock receipts retain their existing basis; backorder settlement
 *  needs its own accounting policy and must not be hidden in this average. */
export function nextMovingAverageCost(args: {
  onHand: number
  costHalalas: number | null
  incomingQty: number
  incomingUnitCostHalalas: number
}): number | null {
  if (args.onHand === 0) return args.incomingUnitCostHalalas
  if (args.onHand < 0 || args.costHalalas === null) return args.costHalalas
  const nextQty = args.onHand + args.incomingQty
  return Math.round(
    (args.onHand * args.costHalalas + args.incomingQty * args.incomingUnitCostHalalas) / nextQty,
  )
}

/** What a stock movement does to the chart of accounts.
 *
 *  A movement is a quantity until it is valued, and a valued movement is a
 *  double entry: stock is an asset, so every movement that changes what the
 *  organization holds has to move an asset and something else by the same
 *  amount. Without this rule the stock ledger and the trial balance describe
 *  two different organizations — the quantity is right and the value is
 *  missing, which is the failure this function exists to remove.
 *
 *  Returns null when the movement posts nothing:
 *
 *   - A transfer. The stock leaves one branch and arrives at another inside
 *     the same organization, so the organization's inventory does not change
 *     and an entry would only move value between two of its own rows.
 *   - A movement whose value is unknown. An unknown cost is not a zero cost:
 *     a zero-valued entry would leave the books looking right and the stock
 *     wrong, and the caller is told why instead.
 */
export function stockMovementPosting(args: {
  type: MovementType
  qty: number
  /** What one unit is worth, in halalas. Null when the cost is not known. */
  unitCostHalalas: number | null
}): StockPosting | null {
  if (args.type === 'transfer') return null
  if (args.unitCostHalalas === null || args.unitCostHalalas <= 0) return null
  const value = args.qty * args.unitCostHalalas
  const debit = (accountCode: string): StockPostingLine => ({
    accountCode,
    debitHalalas: value,
    creditHalalas: 0,
  })
  const credit = (accountCode: string): StockPostingLine => ({
    accountCode,
    debitHalalas: 0,
    creditHalalas: value,
  })

  switch (args.type) {
    /* A receipt brings stock in and owes a supplier for it. Crediting 2000
     * rather than a separate goods-received-not-invoiced account is the same
     * treatment the goods receipt already gives (mapping doc §6). */
    case 'in':
      return {
        valueHalalas: value,
        lines: [debit(STOCK_ACCOUNT.inventory), credit(STOCK_ACCOUNT.accountsPayable)],
      }
    /* Stock consumed on a job is cost of sales, and the stock it came from
     * leaves the balance sheet. */
    case 'out':
      return {
        valueHalalas: value,
        lines: [debit(STOCK_ACCOUNT.costOfSales), credit(STOCK_ACCOUNT.inventory)],
      }
    /* What comes back onto the shelf is stock again, and the cost of sales it
     * was carrying comes back with it. The credit to the customer is the
     * credit note's own entry, not this one's. */
    case 'return':
      return {
        valueHalalas: value,
        lines: [debit(STOCK_ACCOUNT.inventory), credit(STOCK_ACCOUNT.costOfSales)],
      }
    /* A write-off is an expense, and the stock leaves the balance sheet. */
    case 'damage':
      return {
        valueHalalas: value,
        lines: [debit(STOCK_ACCOUNT.operatingExpenses), credit(STOCK_ACCOUNT.inventory)],
      }
    /* A count that found more than the books show: stock up, and the
     * difference lands in operating expenses as the variance it is. */
    case 'adjust':
      return {
        valueHalalas: value,
        lines: [debit(STOCK_ACCOUNT.inventory), credit(STOCK_ACCOUNT.operatingExpenses)],
      }
    /* The other direction of the same variance. */
    case 'adjust_down':
      return {
        valueHalalas: value,
        lines: [debit(STOCK_ACCOUNT.operatingExpenses), credit(STOCK_ACCOUNT.inventory)],
      }
  }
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


/* ── part-request identity: the description and the catalogue SKU ───────── */

/** A part name reduced to the words that identify it: letters and digits
 *  only, lower-cased, runs of spacing/punctuation folded to one space.
 *  Arabic-Indic digits fold to ASCII the same way `salis_sku_key` folds a
 *  SKU, so "Brake Pads (Front)", "brake pads — front" and "BRAKE PADS FRONT"
 *  are the same part name. Used only to compare a request's description with
 *  the catalogue part its SKU names — never to look a part up. */
export function partNameKey(name: string): string {
  return name
    .normalize('NFKC')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .toLowerCase()
    .replace(/[\u0640]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** Whether a part request's description names the catalogue part its SKU
 *  binds it to.
 *
 *  A technician can ask for "Air filter" and bind the request to a brake-pad
 *  SKU; the row then says one thing in words and another in its SKU, and a
 *  storekeeper issuing "the part the request names" hands over brake pads for
 *  an air-filter request (RP10). New requests take the catalogue part's own
 *  name as their description, so they always match; this rule is what the
 *  issue step checks so a row that says something else — an older row, or one
 *  written by hand — is refused until it is corrected rather than issued. */
export function partRequestDescriptionMatches(description: string, partName: string): boolean {
  const wanted = partNameKey(description)
  return wanted.length > 0 && wanted === partNameKey(partName)
}

/** How many units of each issued part no approved estimate line covers.
 *
 *  Matched on SKU and quantity, in the order given (oldest issue first): two
 *  brake pads quoted and three issued leaves one uncovered, on the last issue.
 *  A part with no SKU, or a quoted line with none, matches nothing: the two
 *  descriptions are words, and words are not proof the part was quoted. */
export function uncoveredIssuedQty(
  quoted: readonly { partSku: string | null; qty: number }[],
  issued: readonly { sku: string | null; qty: number }[],
): number[] {
  const left = new Map<string, number>()
  for (const line of quoted) {
    const key = line.partSku === null ? null : skuKey(line.partSku)
    if (key) left.set(key, (left.get(key) ?? 0) + line.qty)
  }
  return issued.map((part) => {
    const key = part.sku === null ? null : skuKey(part.sku)
    const available = key ? (left.get(key) ?? 0) : 0
    const covered = Math.min(available, part.qty)
    if (key) left.set(key, available - covered)
    return part.qty - covered
  })
}

/** Whether a sell price is below what the part cost.
 *
 *  False while either figure is unknown: an unknown cost is not zero, and
 *  nothing can be said about a margin nobody can compute. It warns and never
 *  blocks — a clearance price is a decision a workshop may take. Only shown to
 *  a role that may see cost. */
export function sellsBelowCost(
  priceHalalas: number | null | undefined,
  costHalalas: number | null | undefined,
): boolean {
  if (priceHalalas == null || costHalalas == null) return false
  return priceHalalas < costHalalas
}
