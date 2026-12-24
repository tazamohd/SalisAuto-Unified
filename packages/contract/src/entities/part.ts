/** Parts and stock.
 *
 *  Stock changes only through a movement, never by writing `stock` directly —
 *  that is what makes `OnHand = Opening + Received + TransferIn − Consumed
 *  − TransferOut ± Adjustments − Damaged` an invariant instead of a hope. */
import { z } from 'zod'
import { halalas, nonEmpty } from '../primitives'
import { appRow } from './common'

export const partCreate = z.object({
  name: nonEmpty.max(160),
  sku: nonEmpty.max(64),
  /** Sell price in halalas. */
  priceHalalas: halalas,
  /** Cost price in halalas — redacted from roles that may not see margin.
   *
   *  **Required on a new part.** A part with no cost on record cannot be
   *  valued when it moves: its stock never reaches the chart of accounts,
   *  and the stock figure is short by whatever that stock is worth. So the
   *  cost is recorded once, when the part is added, and the stock it holds
   *  is worth something from the first movement onward.
   *
   *  The parts already in a workshop's catalogue are left as they are.
   *  Filling in what they cost is a separate decision, taken when somebody
   *  decides how — and it is not this rule's business: a rule that priced
   *  the whole catalogue by itself would be a number nobody chose. */
  costHalalas: halalas,
  reorderLevel: z.number().int().min(0).default(0),
  backorderable: z.boolean().default(false),
  /** Opening quantity. Later changes go through `/inventory/:id/movement`. */
  openingStock: z.number().int().min(0).default(0),
  /** Which warehouse zone this part is stored in — a `warehouseZones.code`
   *  in this same tenant, refused otherwise (`server/src/writers.ts`). Null
   *  means "not put away yet", which `InternalWarehouse.tsx` reports as
   *  unassigned stock rather than silently dropping it from the zone totals.
   *
   *  This is the field that makes a zone's item count and utilisation
   *  *derived* (BLK-004): the count is the parts actually assigned to the
   *  zone, so it cannot drift from the stock it describes. */
  zoneCode: z.string().max(16).nullable().optional(),
})

export const partUpdate = partCreate.omit({ openingStock: true }).partial()

export type PartCreate = z.infer<typeof partCreate>
export type PartUpdate = z.infer<typeof partUpdate>

/** `return` is its own type so a customer return is never booked as receiving
 *  — §A11 tracks `Returned` as its own quantity, and folding it into `in`
 *  would corrupt the receiving total and make "no double receiving" unprovable
 *  from the ledger. `adjust_down` rather than a signed `adjust` quantity,
 *  because "qty is always positive; the type decides the sign" is the rule
 *  that stops a caller turning a receipt into a consumption, and a signed
 *  adjust would be the one exception every attacker looks for (F-017). */
export const movementType = z.enum([
  'in',
  'out',
  'transfer',
  'adjust',
  'adjust_down',
  'return',
  'damage',
])
export type MovementType = z.infer<typeof movementType>

export const movementCreate = z
  .object({
    type: movementType,
    /** Always positive; `type` decides the sign. A negative quantity would let
     *  a caller turn a receipt into a consumption. */
    qty: z.number().int().min(1).max(1_000_000),
    ref: z.string().max(64).optional(),
    reason: z.string().max(500).optional(),
    toBranchId: z.string().length(26).optional(),
    /** The branch whose shelf this movement touches (`part_branch_stock`,
     *  0137). Omitted, it is a branch-scoped caller's own branch, or for an
     *  organization-wide caller the part's home branch, then the session's.
     *  A branch-scoped account may name only its own branch. Not used by a
     *  transfer, which names its source in `fromBranchId`. */
    branchId: z.string().length(26).optional(),
    /** A transfer's source branch, defaulted like `branchId`. `null` sends from
     *  the stock not yet allocated to any branch — an organization-wide
     *  account's way of placing that stock on a branch's shelf. */
    fromBranchId: z.string().length(26).nullable().optional(),
    /** A consumption that draws down a reservation instead of competing with
     *  it: `reserved` falls with `onHand`, and the quantity is bounded by the
     *  reservation rather than by the unreserved balance. */
    fromReservation: z.boolean().optional(),
    /** What one unit is worth, in halalas, stated on the movement itself.
     *
     *  This is how a part with no recorded cost is valued, and how a receipt
     *  states the price it was actually bought at. It is accepted only on a
     *  receipt, a return or an upward count: stock that *leaves* the shelf is
     *  released at the cost the books already carry, so the person issuing it
     *  cannot choose the cost of sales. */
    unitCostHalalas: halalas.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.type === 'transfer' && !value.toBranchId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['toBranchId'],
        message: 'A transfer needs a destination branch.',
      })
    }
    if (value.type === 'transfer' && value.branchId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['branchId'],
        message: 'A transfer names its source in fromBranchId.',
      })
    }
    if (value.type !== 'transfer' && value.fromBranchId !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fromBranchId'],
        message: 'Only a transfer has a source branch.',
      })
    }
    if (value.fromReservation && value.type !== 'out') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fromReservation'],
        message: 'Only a consumption can draw on a reservation.',
      })
    }
    if (value.unitCostHalalas !== undefined && !UNIT_COST_MAY_BE_STATED.includes(value.type)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['unitCostHalalas'],
        message:
          'Only a receipt, a return or an upward count can state a unit cost. Stock that leaves the shelf is valued at the cost the books already carry.',
      })
    }
  })

export type MovementCreate = z.infer<typeof movementCreate>

/** The movement types that may state the cost of what they move in.
 *
 *  A receipt, a return and an upward count all bring stock *in*, so the price
 *  is a fact about the movement. A consumption, a write-off and a downward
 *  count release stock the books already value, and a transfer moves it
 *  between branches without changing what the organization holds. */
const UNIT_COST_MAY_BE_STATED: readonly MovementType[] = ['in', 'return', 'adjust']

/** `POST /inventory/:id/reservation` and its DELETE — the writes that make
 *  `parts.reserved` real instead of a column nothing sets (F-017). */
export const reservationBody = z.object({
  qty: z.number().int().min(1).max(1_000_000),
  ref: z.string().max(64).optional(),
  reason: z.string().max(500).optional(),
})

export type ReservationBody = z.infer<typeof reservationBody>

/** One row of `GET /inventory/:id/movements`: the stock ledger row, and what it
 *  posted to the chart of accounts.
 *
 *  The posting is part of the row because the row is the movement: a movement
 *  that changed the stock and did not reach the books is half a fact, and the
 *  screen that shows the ledger has to be able to say which half it is. */
export const movementLedgerRow = z.object({
  id: z.string(),
  type: movementType,
  qty: z.number().int(),
  /** The signed effect the server recorded. */
  delta: z.number().int(),
  ref: z.string().nullable(),
  reason: z.string().nullable(),
  toBranchId: z.string().nullable(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
  /** The journal entry this movement posted, or null when it posted nothing —
   *  a transfer, or a movement whose cost was not known. */
  journalEntryId: z.string().nullable(),
  /** The entry's code, e.g. `JE-2026-0042`. */
  journalEntryCode: z.string().nullable(),
  /** What the movement was valued at, in halalas. Zero when it was not
   *  valued: an unknown cost is not a zero cost, so nothing was posted. */
  valuedHalalas: z.number().int().min(0),
  /** The accounts it posted to, in posting order. */
  postedAccounts: z.array(z.string()),
})

export type MovementLedgerRow = z.infer<typeof movementLedgerRow>

export const partRow = appRow({
  name: z.string(),
  sku: z.string(),
  stock: z.number().int(),
  reorder: z.number().int(),
  /** `"45 SAR"`. */
  price: z.string(),
  priceHalalas: z.number().int().min(0),
  /** Null when the role may not see cost or margin (`FIELD_RULES`). */
  costHalalas: z.number().int().min(0).nullable(),
  reserved: z.number().int().min(0),
  available: z.number().int(),
  /** The `warehouseZones.code` this part is stored in, or null when it has
   *  not been put away yet. */
  zoneCode: z.string().nullable(),
})

export type PartRow = z.infer<typeof partRow>


/* ─────────────────────────────────────────────────────── valuation (A10) */

/** The authoritative stock valuation and the low-stock KPIs.
 *
 *  Aggregated by the server over **every** part the caller can see, never
 *  over the page the caller happens to hold: the list endpoints cap
 *  `pageSize` at 200, so a screen summing its own rows would report a
 *  page's worth of stock as the whole (F-054, D-Inventory).
 *
 *  Money is integer halalas throughout — the sums are computed in SQL over
 *  `cost_halalas * on_hand`, so no figure is ever rounded through a float.
 *
 *  The two values are the same stock priced two ways: at the cost the books
 *  carry, and at the price the workshop sells it for. Either may be `null`:
 *  `FIELD_RULES` hides cost from a role that may not see margin and the
 *  sell price from a role that may not see purchase prices, and **a null here
 *  means "this role may not see it", never "it is zero"**.
 *
 *  `basis` is the server's own decision, so the screen and the API cannot
 *  disagree about which figure is on screen: **cost**, whenever the role may
 *  see it — a part with no cost on record counts as zero, and the count of
 *  those parts is reported beside the figure, so the screen can say the
 *  figure is a lower bound instead of quietly changing the basis; the sell
 *  price when the role may see that and not the cost; the units on hand when
 *  the role may see neither.
 */
export const stockValuation = z.object({
  /** When the figures were read. */
  asOf: z.string(),
  /** Parts in scope — the server's own count, not the length of a page. */
  trackedSkus: z.number().int().min(0),
  /** Units on hand across every part in scope. */
  unitsOnHand: z.number().int().min(0),
  /** Units held for jobs. Reserved stock is on hand but not free to issue. */
  unitsReserved: z.number().int().min(0),
  /** On hand minus reserved. */
  unitsAvailable: z.number().int().min(0),
  /** Parts at or below their reorder point (`on_hand <= reorder_level`). */
  lowCount: z.number().int().min(0),
  /** Parts with nothing on hand. */
  outCount: z.number().int().min(0),
  /** Parts above their reorder point. */
  inStockCount: z.number().int().min(0),
  /** Stock at cost, in halalas. Null when the role may not see cost. */
  costValueHalalas: z.number().int().min(0).nullable(),
  /** Stock at the sell price, in halalas. Null when the role may not see it. */
  retailValueHalalas: z.number().int().min(0).nullable(),
  /**
   * Which of the three figures the screen prints.
   *
   *  `cost` whenever the role may see the cost, even where some parts carry
   *  none: the stock is valued at what the books say it cost, and a part
   *  nobody priced counts as zero rather than moving the figure onto a
   *  different basis. `retail` and `units` are for a role that may not see
   *  the cost at all.
   */
  basis: z.enum(['cost', 'retail', 'units']),
  /**
   * Parts with no cost on record.
   *
   *  When this is above zero the cost figure is a lower bound — the stock
   *  those parts hold is worth something the books do not say — so the
   *  screen warns rather than presenting the figure as the whole.
   */
  partsWithoutCost: z.number().int().min(0),
})
export type StockValuation = z.infer<typeof stockValuation>

/** One part in the low-stock list.
 *
 *  The same rule the KPI counts use — `on_hand <= reorder_level` — so the
 *  number on the tile and the length of the list below it are the same
 *  measurement, not two.
 */
export const lowStockRow = z.object({
  _id: z.string(),
  sku: z.string(),
  name: z.string(),
  onHand: z.number().int(),
  reserved: z.number().int(),
  available: z.number().int(),
  reorderLevel: z.number().int(),
  /** Units short of the reorder point; zero when the part is at or above it. */
  shortfall: z.number().int().min(0),
  /** Null when the role may not see the sell price. */
  priceHalalas: z.number().int().min(0).nullable(),
  /** Null when the role may not see cost. */
  costHalalas: z.number().int().min(0).nullable(),
})
export type LowStockRow = z.infer<typeof lowStockRow>
