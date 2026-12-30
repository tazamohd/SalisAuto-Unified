/** Stock movements and the general ledger.
 *
 *  A movement is a quantity; the books need a value. Before this module a
 *  movement wrote a row to `inventory_movements` and stopped there, so the
 *  stock ledger and the trial balance described two different organizations:
 *  the quantity was right and the value was missing. The only thing that ever
 *  credited 1200 Inventory was a goods receipt against a purchase order, so a
 *  part consumed on a job left the balance sheet carrying stock that was gone.
 *
 *  The rule that says what a movement is worth lives in the contract
 *  (`stockMovementPosting`), because it is a business rule and both sides of
 *  the wire should be able to read it. This module is the part that needs the
 *  database: it values the movement, provisions the chart if the tenant has
 *  never opened its books, and posts the entry.
 */
import type { MovementType } from '@salis/contract'
import { STOCK_ACCOUNT, stockMovementPosting } from '@salis/contract/rules'
import { orgDay } from '../db/org-timezone'
import type { Principal, Tx } from '../db/tenant'
import { ensureBaseChart } from './chart'
import { postOnce } from './posting'

/** Which account each side of the contract's stock rule lands on.
 *
 *  The rule names the base chart's accounts so both sides of the wire can read
 *  it, but a posting resolves accounts the way every other posting rule does:
 *  by the organization's default account for the role (finance F1-03,
 *  `company_accounting_settings`). An accountant who maps Inventory to 1210
 *  moves the goods receipt with it (`procurement.ts`, `role: 'inventory'`),
 *  and a stock issue has to credit that same account or the two disagree.
 *
 *  Cost of sales is the one side with no role in `ACCOUNT_ROLES` yet, so it
 *  stays on the chart's account by code until one is added. */
type StockLineTarget = { role: 'inventory' | 'payable' | 'expense' } | { accountCode: string }

const STOCK_LINE_TARGET: Readonly<Record<string, StockLineTarget>> = {
  [STOCK_ACCOUNT.inventory]: { role: 'inventory' },
  [STOCK_ACCOUNT.accountsPayable]: { role: 'payable' },
  [STOCK_ACCOUNT.operatingExpenses]: { role: 'expense' },
  [STOCK_ACCOUNT.costOfSales]: { accountCode: STOCK_ACCOUNT.costOfSales },
}

function stockLineTarget(accountCode: string): StockLineTarget {
  return STOCK_LINE_TARGET[accountCode] ?? { accountCode }
}

/** The source a stock movement's entry is filed under.
 *
 *  The movement's own id is the `sourceId`, so the ledger can be traced back
 *  to the exact row that caused it — and so a second posting of the same
 *  movement is refused by the unique index rather than double-counted. */
export const STOCK_POSTING_SOURCE = 'inventory_movement'
/** The journal stock movements post to. `MISC` is the general journal that
 *  non-invoice postings such as expenses already use, so stock is not mixed
 *  into the sales (`INV`) or purchase (`BILL`) journals. */
export const STOCK_POSTING_JOURNAL = 'MISC'

/** Why a movement posted nothing. */
export type StockPostingReason =
  /** The stock moved between branches of the same organization, so what the
   *  organization holds did not change and an entry would only move value
   *  between two of its own rows. */
  | 'transfer'
  /** Nobody knows what a unit is worth. An unknown cost is not a zero cost:
   *  the movement is recorded and the stock is right, but nothing is posted
   *  and the gap is reported rather than papered over with a zero entry. */
  | 'no_cost'
  /** The posting was already made for this movement. */
  | 'already_posted'

export interface StockPostingResult {
  /** The journal entry the movement posted to, or null when it posted
   *  nothing. */
  entryId: string | null
  /** What the movement was valued at, in halalas. Zero when it was not
   *  valued. */
  valueHalalas: number
  /** Why it posted nothing, when it posted nothing. */
  reason: StockPostingReason | null
}

/** Posts one stock movement to the chart of accounts.
 *
 *  Runs inside the caller's transaction, next to the movement it belongs to:
 *  a movement that reaches the ledger but not the books, or the other way
 *  round, is a ledger that disagrees with itself. A posting that fails takes
 *  the movement with it — a half-posted stock ledger is worse than an
 *  unposted one.
 *
 *  The chart is provisioned first when the tenant has no accounts yet, the
 *  way an opening balance does it: the operator's first stock movement should
 *  be the thing that opens the books rather than something that has to be
 *  preceded by a hidden seed.
 */
export async function postStockMovement(
  tx: Tx,
  principal: Principal,
  args: {
    /** The `inventory_movements` row this posting belongs to. */
    movementId: string
    type: MovementType
    qty: number
    /** What one unit is worth, in halalas. Null when the cost is not known. */
    unitCostHalalas: number | null
    /** The part the stock belongs to, for the narration. */
    partSku: string
    /** The document the movement came against, if it named one. */
    ref: string | null
    /** The day the entry belongs to. Defaults to today in the organization's
     *  own zone. */
    entryDate?: string
  },
): Promise<StockPostingResult> {
  const posting = stockMovementPosting({
    type: args.type,
    qty: args.qty,
    unitCostHalalas: args.unitCostHalalas,
  })
  if (!posting) {
    return {
      entryId: null,
      valueHalalas: 0,
      reason: args.type === 'transfer' ? 'transfer' : 'no_cost',
    }
  }

  await ensureBaseChart(tx, principal)

  const entryId = await postOnce(tx, principal, {
    entryDate: args.entryDate ?? (await orgDay(tx, principal.orgId)),
    ref: args.ref,
    narration: `Stock ${args.type} — ${args.partSku} × ${args.qty}`,
    journal: STOCK_POSTING_JOURNAL,
    source: STOCK_POSTING_SOURCE,
    sourceId: args.movementId,
    lines: posting.lines.map((line) => ({
      ...stockLineTarget(line.accountCode),
      debitHalalas: line.debitHalalas,
      creditHalalas: line.creditHalalas,
    })),
  })

  return {
    entryId,
    valueHalalas: posting.valueHalalas,
    reason: entryId ? null : 'already_posted',
  }
}
