/** Inventory rules: stock movements, reservations, the cross-branch stock
 *  view and the stock reports.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `inventory.repository.ts`. The route has already checked the `inventory`
 *  grant before any of this runs. The "why" of the movement design — the
 *  mandatory Idempotency-Key, transfers as paired ledger rows, the posting
 *  to the chart of accounts — is written at the top of `routes/inventory.ts`.
 */
import { monotonicFactory, ulid } from 'ulid'
import {
  branchStockResponse,
  fieldHidden,
  lowStockRow,
  paged,
  stockValuation,
  type MovementCreate,
} from '@salis/contract'
import {
  checkMovement,
  checkReservation,
  checkReservationRelease,
  movementDelta,
  nextMovingAverageCost,
} from '@salis/contract/rules'
import { postStockMovement, type StockPostingResult } from '../../accounting/stock-posting'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound, ruleViolated } from '../../http/errors'
import { crossedReorderPoint } from '../../notifications/events'
import { requireSodClear } from '../../security/sod'
import {
  applyShelf,
  drawFromShelf,
  isBranchBound,
  requireLiveBranch,
  resolveShelf,
} from '../../services/branch-stock'
import * as repo from './inventory.repository'
import type { MovementRow, PartRow } from './inventory.repository'

export type { MovementRow, PartRow } from './inventory.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Ids for `inventory_movements` rows. Strictly increasing within this
 *  process, so rows written in one transaction keep their write order when
 *  the ledger sorts ties on `created_at` by id. */
const nextMovementId = monotonicFactory()

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** The SOD activity a movement type evidences, if any. Only `out` and the two
 *  adjust types sit on a declared pair; a receipt, return or transfer is not
 *  an activity the SOD table names, and mapping it to "Adjust stock count" —
 *  as this route once did for everything that was not `out` — locked a
 *  storekeeper who had issued stock out of *receiving* stock into the same
 *  part, which no rule declares. */
function sodActivityOf(type: MovementCreate['type']): string | null {
  if (type === 'out') return 'Issue stock'
  if (type === 'adjust' || type === 'adjust_down') return 'Adjust stock count'
  return null
}

async function lockPart(tx: Tx, ref: string): Promise<PartRow> {
  const row = await repo.lockPart(tx, ref)
  if (!row) throw notFound('Part')
  return row
}

async function loadPart(tx: Tx, ref: string): Promise<PartRow> {
  const row = await repo.findPart(tx, ref)
  if (!row) throw notFound('Part')
  return row
}

/* ──────────────────────────────────────────────────────────── movements */

export interface BookedMovement {
  /** The part as it was locked, before the movement. */
  before: PartRow
  /** The part after the movement. */
  updated: PartRow
  /** The ledger row this movement wrote (the debit, for a transfer). */
  movementId: string
  /** Set only when the movement took the part to or below its reorder point. */
  lowStock: { sku: string; branchId: string | null } | null
  /** What the movement posted to the chart of accounts. */
  posting: StockPostingResult
}

/** Books one stock movement against the part `ref` (id or SKU): the row lock,
 *  the segregation-of-duties check, the stock rule, the on-hand update, the
 *  ledger row(s) and the audit entry, all in the caller's transaction.
 *
 *  The only writer of `inventory_movements`. `POST /inventory/:id/movement`
 *  wraps it in its idempotency record; issuing an approved part request
 *  (`routes/part-requests.ts`) calls it with an `out` movement, so a part
 *  issued against a job obeys exactly the rules a counter issue does and
 *  leaves the same ledger and audit trail — including the "Issue stock" SOD
 *  evidence that a later count adjustment is checked against. */
export async function bookMovement(
  db: Database,
  tx: Tx,
  principal: Principal,
  meta: AuditMeta,
  ref: string,
  input: MovementCreate,
): Promise<BookedMovement> {
  /* Without the lock, two concurrent movements both read the old on-hand and
   * both pass a check that only one of them should. */
  const part = await lockPart(tx, ref)

  /* "Issue stock" / "Adjust stock count" is the SOD pair the permission
   * matrix cannot express at all — both duties are `inventory:e`, so no
   * grant separates them. The audit log does: the movement type is on the
   * row, so the person who issued stock from this part cannot also be the
   * one who later adjusts its count to make the shortfall disappear. */
  const activity = sodActivityOf(input.type)
  if (activity) {
    await requireSodClear(db, tx, principal, {
      activity,
      entity: 'part',
      entityId: part.id,
      ...meta,
    })
  }

  const failure = checkMovement({
    type: input.type,
    qty: input.qty,
    onHand: part.onHand,
    reserved: part.reserved,
    backorderable: part.backorderable,
    fromReservation: input.fromReservation,
  })
  if (failure) throw ruleViolated(failure.message, failure.field)

  const delta = movementDelta(input.type, input.qty)
  const isTransfer = input.type === 'transfer'

  /* Which shelves move (2030-XBS, 0137). `parts.on_hand` is the
   * organization's total; `part_branch_stock` is its split by branch. A
   * transfer takes from the source branch's shelf (or, for an
   * organization-wide account, from stock no shelf holds yet) and puts it
   * on the destination's — so "five went to Jeddah" is now also "Jeddah
   * holds five more". Every other movement adds to, or draws from, the
   * shelf of the branch it is booked at. */
  let shelf: string | null = null
  let source: string | null = null
  let destination: string | null = null
  if (isTransfer) {
    destination = input.toBranchId as string
    await requireLiveBranch(tx, destination, 'toBranchId')
    source = await resolveShelf(tx, principal, part, input.fromBranchId, 'fromBranchId')
    if (destination === source) {
      throw ruleViolated('Stock is already at that branch.', 'toBranchId')
    }
    /* A part homed at one branch is invisible to every other branch's
     * staff (`r_branch` on `parts`). Once its stock sits on another
     * branch's shelf, the people at that shelf must be able to issue it,
     * so the part moves to the organization catalog (`branch_id` null) —
     * which also shows its sell price to every branch and lets their
     * editors change it. That is a catalog decision, not a stock
     * movement, so only an organization-wide account makes it, and the
     * audit row records it. */
    if (part.branchId !== null && part.branchId !== destination && isBranchBound(principal)) {
      throw ruleViolated(
        'This part belongs to your branch only. An organization-wide account has to add it to the organization catalog, by making its first transfer, before branches can send it to each other.',
        'toBranchId',
      )
    }
    await drawFromShelf(tx, part, source, input.qty, { strict: true })
    await applyShelf(tx, part.id, destination, input.qty)
  } else {
    shelf = await resolveShelf(tx, principal, part, input.branchId, 'branchId')
    if (delta > 0) {
      if (shelf) await applyShelf(tx, part.id, shelf, delta)
    } else {
      await drawFromShelf(tx, part, shelf, -delta)
    }
  }

  const promotes = isTransfer && part.branchId !== null && part.branchId !== destination

  /* A transfer relocates stock; it does not consume it. The debit and the
   * paired credit sum to zero, so the organization's on-hand is unchanged
   * and `TransferIn` stops being structurally zero. Consuming from a
   * reservation releases it as it goes. */
  const onHandDelta = isTransfer ? 0 : delta
  const reservedDelta = input.type === 'out' && input.fromReservation ? -input.qty : 0
  /* What the part is worth after this movement, and whether that figure is an
   * estimate rather than a cost the books carry.
   *
   *  Three cases, in order:
   *
   *  1. The movement states its own cost — a receipt that knows what it was
   *     bought for. That is a real cost: the shared moving-average rule turns
   *     it into the part's basis, and where the books now carry a cost it
   *     supersedes an estimate.
   *  2. The part already carries a cost. It is kept as it is, estimate flag
   *     and all.
   *  3. The part has no cost on record (task 3.3.1, decision D2). The last
   *     price recorded for it on a purchase order is the best estimate
   *     available — so it becomes the cost, marked as an estimate, so that
   *     every screen showing a cost can say so.
   *     With no prior purchase there is nothing to fall back to: the cost
   *     stays null, because an unknown cost is not a zero cost, and the
   *     movement is recorded without being posted. */
  let costHalalas: number | null
  let costIsEstimated = part.costIsEstimated
  if (input.unitCostHalalas !== undefined) {
    costHalalas = nextMovingAverageCost({
      onHand: part.onHand,
      costHalalas: part.costHalalas,
      incomingQty: input.qty,
      incomingUnitCostHalalas: input.unitCostHalalas,
    })
    /* A real cost supersedes an estimate — but only where one is now carried:
     * an unknown cost stays unknown rather than becoming one. */
    if (costHalalas !== null) costIsEstimated = false
  } else if (part.costHalalas !== null) {
    costHalalas = part.costHalalas
  } else {
    const lastPrice = await repo.lastPurchasePriceForPart(tx, part.sku)
    costHalalas = lastPrice?.unitPriceHalalas ?? null
    costIsEstimated = costHalalas !== null
  }

  const updated = await repo.updatePart(tx, part.id, {
    onHand: part.onHand + onHandDelta,
    reserved: part.reserved + reservedDelta,
    costHalalas,
    costIsEstimated,
    ...(promotes ? { branchId: null } : {}),
    updatedBy: principal.userId,
  })
  if (!updated) throw notFound('Part')
  /* The branch that held the part, not the catalog it may just have joined:
   * an alert addressed to no branch reaches the wrong people. */
  const lowStock = crossedReorderPoint(part.onHand, updated.onHand, updated.reorderLevel)
    ? { sku: updated.sku, branchId: part.branchId ?? shelf }
    : null

  const common = {
    orgId: principal.orgId,
    branchId: principal.branchId,
    partId: part.id,
    qty: input.qty,
    ref: input.ref ?? null,
    reason: input.reason ?? null,
    toBranchId: input.toBranchId ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  }
  const transferId = isTransfer ? ulid() : null
  /* Both legs of a transfer are written in one transaction, so they share
   * `created_at`, and the ledger read (`GET /inventory/:id/movements`) falls
   * back to the id to order them. A plain `ulid()` randomises the tail of two
   * ids made in the same millisecond, which put the in-leg before the out-leg
   * about half the time. Ids from the monotonic factory strictly increase, so
   * the out-leg written first always sorts first. */
  const movementId = nextMovementId()
  await repo.insertMovement(tx, {
    id: movementId,
    ...common,
    type: input.type,
    delta,
    transferId,
    stockBranchId: isTransfer ? source : shelf,
  })
  if (isTransfer) {
    await repo.insertMovement(tx, {
      id: nextMovementId(),
      ...common,
      type: 'transfer',
      delta: input.qty,
      transferId,
      stockBranchId: destination,
    })
  }

  /* The movement reaches the chart of accounts in the same transaction that
   * writes it, or not at all: a movement that is in the stock ledger and
   * missing from the books is a ledger that disagrees with itself, and a
   * half-posted one is worse than an unposted one.
   *
   *  What a unit is worth is the cost the books already carry, except where
   *  the movement states its own — a receipt that knows what it was bought
   *  for, a return that knows what it came back at. The contract refuses a
   *  stated cost on the movements that *release* stock, so the cost of sales
   *  is never the issuer's to choose.
   *
   *  A part with no cost on record cannot be valued, and an unknown cost is
   *  not a zero cost: the movement is recorded, the stock is right, and the
   *  entry is not posted. The reason travels back with the movement. */
  const posting = await postStockMovement(tx, principal, {
    movementId,
    type: input.type,
    qty: input.qty,
    unitCostHalalas: input.unitCostHalalas ?? costHalalas,
    partSku: part.sku,
    ref: input.ref ?? null,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'movement',
    entity: 'part',
    entityId: part.id,
    before: { onHand: part.onHand, reserved: part.reserved },
    after: {
      onHand: updated.onHand,
      reserved: updated.reserved,
      type: input.type,
      qty: input.qty,
      /* What it posted, or why it posted nothing — the audit trail has to
       * carry the accounting consequence too, not only the quantity. */
      journalEntryId: posting.entryId,
      valuedHalalas: posting.valueHalalas,
      /* The cost the part now carries, and whether it is an estimate: a
       * trail that says a movement was valued without saying at what leaves
       * the reader to guess. */
      costHalalas: updated.costHalalas,
      costIsEstimated: updated.costIsEstimated,
      ...(posting.reason ? { postingReason: posting.reason } : {}),
      ...(transferId ? { transferId, fromBranchId: source, toBranchId: input.toBranchId } : {}),
      ...(transferId ? {} : { stockBranchId: shelf }),
      ...(promotes ? { homeBranchId: null, previousHomeBranchId: part.branchId } : {}),
    },
    reason: input.reason ?? null,
    ...meta,
  })

  return { before: part, updated, movementId, lowStock, posting }
}

interface MovementPosting {
  entryId: string
  code: string
  /** What the movement was worth, in halalas. */
  valueHalalas: number
  /** The accounts it posted to, in posting order. */
  accounts: string[]
}

/** The journal entries the given movements posted, keyed by movement id. */
async function postingsOf(tx: Tx, movementIds: readonly string[]): Promise<Map<string, MovementPosting>> {
  const postings = new Map<string, MovementPosting>()
  if (movementIds.length === 0) return postings
  for (const line of await repo.stockPostingLines(tx, movementIds)) {
    /* `source_id` is nullable in the schema; a row filed under a source always
     * has one, and the query only asks for that source. */
    if (!line.sourceId) continue
    const posting = postings.get(line.sourceId) ?? {
      entryId: line.entryId,
      code: line.code,
      valueHalalas: 0,
      accounts: [],
    }
    posting.valueHalalas += line.debitHalalas
    posting.accounts.push(line.accountCode)
    postings.set(line.sourceId, posting)
  }
  return postings
}

export type LedgerRow = MovementRow & {
  journalEntryId: string | null
  journalEntryCode: string | null
  valuedHalalas: number
  postedAccounts: string[]
}

/** A part's stock ledger, each movement with the entry it became — a row that
 *  moved stock without reaching the books says so rather than looking the
 *  same as one that did. The route redacts `valuedHalalas` for a role that
 *  may not see part cost. */
export async function movementLedger(tx: Tx, ref: string): Promise<LedgerRow[]> {
  const part = await loadPart(tx, ref)
  const movements = await repo.listMovements(tx, part.id)
  const postings = await postingsOf(
    tx,
    movements.map((row) => row.id),
  )
  return movements.map((row) => {
    const posting = postings.get(row.id)
    return {
      ...row,
      journalEntryId: posting?.entryId ?? null,
      journalEntryCode: posting?.code ?? null,
      valuedHalalas: posting?.valueHalalas ?? 0,
      postedAccounts: posting?.accounts ?? [],
    }
  })
}

/* ───────────────────────────────────────────────────────── reservations */

type ReservationInput = { qty: number; ref?: string; reason?: string }

async function setReserved(
  tx: Tx,
  principal: Principal,
  part: PartRow,
  input: ReservationInput,
  nextReserved: number,
  action: 'reserve' | 'release',
  meta: AuditMeta,
): Promise<PartRow> {
  const updated = await repo.updatePart(tx, part.id, { reserved: nextReserved, updatedBy: principal.userId })
  if (!updated) throw notFound('Part')
  await writeAudit(tx, {
    actor: principal,
    action,
    entity: 'part',
    entityId: part.id,
    before: { reserved: part.reserved },
    after: { reserved: updated.reserved, qty: input.qty, ref: input.ref ?? null },
    reason: input.reason ?? null,
    ...meta,
  })
  return updated
}

/** Holds stock under the same row lock movements take (F-017). */
export async function reserveStock(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: ReservationInput,
  meta: AuditMeta = {},
): Promise<PartRow> {
  const part = await lockPart(tx, ref)
  const failure = checkReservation({ qty: input.qty, onHand: part.onHand, reserved: part.reserved })
  if (failure) throw ruleViolated(failure.message, failure.field)
  return setReserved(tx, principal, part, input, part.reserved + input.qty, 'reserve', meta)
}

export async function releaseReservation(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: ReservationInput,
  meta: AuditMeta = {},
): Promise<PartRow> {
  const part = await lockPart(tx, ref)
  const failure = checkReservationRelease({ qty: input.qty, reserved: part.reserved })
  if (failure) throw ruleViolated(failure.message, failure.field)
  return setReserved(tx, principal, part, input, part.reserved - input.qty, 'release', meta)
}

/* ──────────────────────────────────────────────────── cross-branch view */

/** Every branch's quantity of every part in the organization (2030-XBS).
 *  Quantities only: the response schema has no field for price or cost. */
export async function branchStock(
  tx: Tx,
  principal: Principal,
  query: { q?: string; low: boolean; limit: number; offset: number },
) {
  const branchRows = await repo.listBranches(tx)
  const network = await repo.stockNetwork(tx, {
    q: query.q ?? null,
    low: query.low,
    limit: query.limit,
    offset: query.offset,
  })
  const rows = network.map((row) => {
    const totalOnHand = Number(row.total_on_hand)
    const byBranch: Record<string, number> = {}
    for (const [branchId, qty] of Object.entries(row.by_branch ?? {})) byBranch[branchId] = Number(qty)
    return {
      partId: row.part_id,
      sku: row.sku,
      name: row.name,
      reorderLevel: Number(row.reorder_level),
      totalOnHand,
      reserved: Number(row.reserved),
      homeBranchId: row.home_branch_id,
      byBranch,
      unallocated: totalOnHand - Number(row.allocated),
    }
  })
  return branchStockResponse.parse({
    branches: branchRows,
    rows,
    total: network.length ? Number(network[0]?.total_count) : 0,
    limit: query.limit,
    offset: query.offset,
    viewerBranchId: isBranchBound(principal) ? principal.branchId : null,
  })
}

/* ──────────────────────────────────────────────────────────────── reports */

/** What this role may see of part money. `FIELD_RULES` decides, here on the
 *  server rather than in the browser: cost is hidden from a role that may not
 *  see margin, the sell price from a role that may not see purchase prices.
 *  A null on the wire is "this role may not see it", never "it is zero". */
function moneyVisibility(principal: Principal) {
  return {
    costVisible: !fieldHidden('Part cost / margin', principal.role),
    priceVisible: !fieldHidden('Supplier purchase price', principal.role),
  }
}

export async function stockValuationReport(tx: Tx, principal: Principal) {
  const { costVisible, priceVisible } = moneyVisibility(principal)
  const totals = await repo.valuationTotals(tx)
  const tracked = num(totals?.tracked)
  const withoutCost = num(totals?.without_cost)
  const unitsOnHand = num(totals?.units_on_hand)
  const unitsReserved = num(totals?.units_reserved)
  /* Which figure the screen prints. The server decides it, so the screen and
   * the API cannot disagree: cost when the role may see it and every part
   * carries one; the sell price when the role may see that and the cost is
   * not usable; the units on hand when the role may see neither. */
  const basis: 'cost' | 'retail' | 'units' =
    costVisible && tracked > 0 && withoutCost === 0 ? 'cost' : priceVisible ? 'retail' : 'units'

  return stockValuation.parse({
    asOf: new Date().toISOString(),
    trackedSkus: tracked,
    unitsOnHand,
    unitsReserved,
    unitsAvailable: unitsOnHand - unitsReserved,
    lowCount: num(totals?.low_count),
    outCount: num(totals?.out_count),
    inStockCount: num(totals?.in_stock_count),
    costValueHalalas: costVisible ? num(totals?.cost_value) : null,
    retailValueHalalas: priceVisible ? num(totals?.retail_value) : null,
    basis,
    partsWithoutCost: withoutCost,
  })
}

export async function lowStockReport(
  tx: Tx,
  principal: Principal,
  query: { page: number; pageSize: number; q: string },
) {
  const { costVisible, priceVisible } = moneyVisibility(principal)
  const { page, pageSize } = query
  const found = await repo.lowStockRows(tx, { q: query.q, limit: pageSize, offset: (page - 1) * pageSize })
  const total = num(found[0]?.total)
  return paged(lowStockRow).parse({
    rows: found.map((row) => ({
      _id: row.id,
      sku: row.sku,
      name: row.name,
      onHand: num(row.on_hand),
      reserved: num(row.reserved),
      available: num(row.on_hand) - num(row.reserved),
      reorderLevel: num(row.reorder_level),
      shortfall: num(row.shortfall),
      priceHalalas: priceVisible ? num(row.price_halalas) : null,
      costHalalas: costVisible && row.cost_halalas !== null ? num(row.cost_halalas) : null,
    })),
    page: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      totalIsLowerBound: false,
    },
  })
}
