/** Stock movements and reservations.
 *
 *  On-hand quantity changes only here, never by a client writing `stock`. Each
 *  movement locks the part row, re-reads the quantity, applies the invariant
 *  and writes a ledger row — so two technicians consuming the same last part
 *  cannot both succeed. The `Idempotency-Key` header is *mandatory* on
 *  movements (F-017): the body carries no natural dedupe key — no job-card
 *  line, no goods-received-note id — so an unkeyed retry would be a second
 *  receipt as far as the server could tell. Refusing the request outright
 *  beats a partial unique index on `(org_id, part_id, type, ref)`, which would
 *  wrongly refuse legitimate repeats (two partial receipts of one PO line) and
 *  protect nothing for the majority of movements that carry no ref at all.
 *
 *  A transfer writes two ledger rows in one transaction — the debit and the
 *  paired credit against the destination branch, sharing a `transferId` — so
 *  stock never leaves the organization's books (F-017). Both rows carry the
 *  *source* branch in `branch_id` (RLS lets a branch-scoped storekeeper write
 *  only into their own branch) and the destination in `to_branch_id`; the
 *  credit is the row whose delta is positive.
 *
 *  A movement is also a valuation: it posts a balanced double entry to the
 *  chart of accounts in the same transaction that writes it, so the stock
 *  ledger and the trial balance describe the same organization
 *  (`accounting/stock-posting.ts`, and the mapping doc §3). `GET
 *  /inventory/:id/movements` reports the entry each movement became.
 *
 *  Since 0137 each movement also moves a branch's shelf (`part_branch_stock`,
 *  `services/branch-stock.ts`): the ledger row's `stock_branch_id` names the
 *  shelf it moved, and a transfer's debit and credit name the source and the
 *  destination.
 */
import { and, desc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  branchStockQuery,
  branchStockResponse,
  fieldHidden,
  IDEMPOTENCY_HEADER,
  idempotencyKey as idempotencyKeySchema,
  lowStockRow,
  movementCreate,
  paged,
  reservationBody,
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
import { writeAudit } from '../audit/audit'
import { postStockMovement, STOCK_POSTING_SOURCE, type StockPostingResult } from '../accounting/stock-posting'
import { branches, inventoryMovements, journalEntries, journalLines, parts } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findReplay, hashBody, recordResult } from '../http/idempotency'
import { collectionByKey } from '../registry'
import { redact, requirePermission, type RedactionRule } from '../security/permissions'
import { requireSodClear } from '../security/sod'
import { presentRow, type RouteDeps } from './collections'
import { crossedReorderPoint, events } from '../notify/events'
import {
  applyShelf,
  drawFromShelf,
  isBranchBound,
  requireLiveBranch,
  resolveShelf,
} from '../services/branch-stock'


/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function def() {
  const found = collectionByKey('parts')
  if (!found) throw new Error('collection "parts" is not registered')
  return found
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

export function registerInventoryRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/inventory/:id/movement', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'e')
    const parsed = movementCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid movement.', issue?.path.join('.'))
    }
    const input = parsed.data
    const { id } = request.params as { id: string }

    /* Mandatory. See the file comment: no key means a retried receipt is a
     * double receipt. */
    const rawKey = request.headers[IDEMPOTENCY_HEADER]
    const parsedKey = idempotencyKeySchema.safeParse(typeof rawKey === 'string' ? rawKey : '')
    if (!parsedKey.success) {
      throw badRequest(
        'Stock movements require an Idempotency-Key header of 8–128 characters, so a retry cannot book the movement twice.',
      )
    }
    const key = parsedKey.data
    /* Set only when this movement — not a replay of it — took the part to or
     * below its reorder point. */
    let lowStock = null as { sku: string; branchId: string | null } | null

    const outcome = await withTenant(deps.db, principal, async (tx) => {
      const endpoint = 'POST /inventory/:id/movement'
      const requestHash = hashBody({ id, body: request.body })
      const replay = await findReplay(tx, {
        orgId: principal.orgId,
        key,
        endpoint,
        requestHash,
      })
      if (replay) return replay

      const booked = await bookMovement(deps.db, tx, principal, metaOf(request), id, input)
      const updated = booked.updated
      lowStock = booked.lowStock

      const body = presentRow(def(), principal, updated as Record<string, unknown>)
      await recordResult(tx, {
        orgId: principal.orgId,
        key,
        endpoint,
        requestHash,
        status: 200,
        body,
      })
      return { status: 200, body }
    })

    if (lowStock) {
      const { sku, branchId } = lowStock
      await deps.notifier?.emit(
        { orgId: principal.orgId, branchId, actorUserId: principal.userId },
        events.stockLow(sku),
        metaOf(request),
      )
    }
    reply.code(outcome.status)
    return outcome.body
  })

  /* Reservations: the writes that make `parts.reserved` real (F-017). The
   * quantity is held under the same row lock the movements take, and the
   * already-written `checkReservation` rule finally has a caller. */
  app.post('/inventory/:id/reservation', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'e')
    const parsed = reservationBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid reservation.', issue?.path.join('.'))
    }
    const input = parsed.data
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const part = await lockPart(tx, id)
      const failure = checkReservation({
        qty: input.qty,
        onHand: part.onHand,
        reserved: part.reserved,
      })
      if (failure) throw ruleViolated(failure.message, failure.field)
      return applyReservation(tx, principal, request, part, input, part.reserved + input.qty, 'reserve')
    })
  })

  app.delete('/inventory/:id/reservation', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'e')
    const parsed = reservationBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid release.', issue?.path.join('.'))
    }
    const input = parsed.data
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const part = await lockPart(tx, id)
      const failure = checkReservationRelease({ qty: input.qty, reserved: part.reserved })
      if (failure) throw ruleViolated(failure.message, failure.field)
      return applyReservation(tx, principal, request, part, input, part.reserved - input.qty, 'release')
    })
  })

  /* The cross-branch stock view (2030-XBS). Every branch's quantity of every
   * part in the organization, to any account that may view inventory — a
   * branch-scoped storekeeper included, which is the point: "branch B has
   * three" is what lets branch A ask for them. Quantities only: the response
   * schema has no field for price or cost, and `stock_network()` selects
   * neither. Reads through the function rather than `parts` because `r_branch`
   * would hide other branches' parts from a branch-scoped caller. */
  app.get('/inventory/branch-stock', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'v')
    const parsed = branchStockQuery.safeParse(request.query)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid query.', issue?.path.join('.'))
    }
    const query = parsed.data
    return withTenant(deps.db, principal, async (tx) => {
      const branchRows = await tx
        .select({ id: branches.id, name: branches.name, nameAr: branches.nameAr, isMain: branches.isMain })
        .from(branches)
        .where(isNull(branches.deletedAt))
        .orderBy(desc(branches.isMain), branches.name, branches.id)
      const network = (await tx.execute(sql`
        select * from stock_network(${query.q ?? null}, ${query.low}, ${query.limit}, ${query.offset})
      `)) as unknown as NetworkRow[]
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
    })
  })

  app.get('/inventory/:id/movements', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const part = await loadPart(tx, id)
      const rows = await tx
        .select()
        .from(inventoryMovements)
        .where(eq(inventoryMovements.partId, part.id))
        .orderBy(inventoryMovements.createdAt, inventoryMovements.id)
      /* What each movement posted to the chart of accounts, so the ledger can
       * be read as what it is: a movement is a quantity *and* an entry, and a
       * row that moved stock without reaching the books has to say so rather
       * than look the same as one that did. */
      const postings = await postingsOf(tx, rows.map((row) => row.id))
      /* The posted value is the movement's quantity at the part's unit cost,
       * so it is the part's cost on the wire: a role the "Part cost / margin"
       * rule hides `costHalalas` from (`REDACTIONS.parts`) receives null here
       * too, or `valuedHalalas / qty` would hand back the cost it may not see. */
      return {
        rows: rows.map((row) => {
          const posting = postings.get(row.id)
          return redact(
            principal,
            {
              ...row,
              journalEntryId: posting?.entryId ?? null,
              journalEntryCode: posting?.code ?? null,
              valuedHalalas: posting?.valueHalalas ?? 0,
              postedAccounts: posting?.accounts ?? [],
            },
            MOVEMENT_REDACTIONS,
          )
        }),
      }
    })
  })
  /* ═══════════════════════════════════════════════════════════════ reports */

  /* The stock valuation and the low-stock list — the figures the Inventory
   *  board (D-Inventory) and the Inventory Management dashboard (F-054)
   *  print.
   *
   *  Aggregated here, not in the browser (§A10). The collection endpoint caps
   *  `pageSize` at 200, so a screen summing the rows it holds reports a
   *  page's worth of stock as the whole. Both figures are SQL aggregates over
   *  every part the caller can see — under the same row-level security the
   *  collection read is subject to — so the tile and the list can never
   *  disagree about which parts are in scope.
   *
   *  Money is integer halalas: `cost_halalas * on_hand` is summed by the
   *  database as a bigint, so no total passes through a float.
   *
   *  The rule both reports use is `on_hand <= reorder_level` — the rule the
   *  Inventory screen's own level chip draws — so the number on the tile is
   *  the length of the list below it rather than a second opinion about which
   *  parts are low. */

  app.get('/inventory/reports/valuation', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'v')
    /* `FIELD_RULES` decides what this role may see, and the server decides it
     * here rather than letting the browser hide a number the wire already
     * carried: cost is hidden from a role that may not see margin, the sell
     * price from a role that may not see purchase prices. A null is "this
     * role may not see it", never "it is zero". */
    const costVisible = !fieldHidden('Part cost / margin', principal.role)
    const priceVisible = !fieldHidden('Supplier purchase price', principal.role)

    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<{
        tracked: number
        units_on_hand: string | number
        units_reserved: string | number
        low_count: number
        out_count: number
        in_stock_count: number
        cost_value: string | number
        without_cost: number
        retail_value: string | number
      }>(
        tx,
        sql`select
              count(*)::int                                                    as tracked,
              coalesce(sum(p.on_hand), 0)::bigint                             as units_on_hand,
              coalesce(sum(p.reserved), 0)::bigint                            as units_reserved,
              count(*) filter (where p.on_hand <= p.reorder_level)::int       as low_count,
              count(*) filter (where p.on_hand <= 0)::int                     as out_count,
              count(*) filter (where p.on_hand > p.reorder_level)::int        as in_stock_count,
              coalesce(sum(p.cost_halalas * p.on_hand), 0)::bigint             as cost_value,
              count(*) filter (where p.cost_halalas is null)::int              as without_cost,
              coalesce(sum(p.price_halalas * p.on_hand), 0)::bigint           as retail_value
            from parts p
           where p.deleted_at is null`,
      )
      const tracked = num(totals?.tracked)
      const withoutCost = num(totals?.without_cost)
      const unitsOnHand = num(totals?.units_on_hand)
      const unitsReserved = num(totals?.units_reserved)
      /* Which figure the screen prints. The server decides it, so the screen
       * and the API cannot disagree: cost when the role may see it and every
       * part carries one; the sell price when the role may see that and the
       * cost is not usable; the units on hand when the role may see neither. */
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
    })
  })

  app.get('/inventory/reports/low-stock', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'v')
    const query = (request.query ?? {}) as Record<string, unknown>
    const page = query.page === undefined ? 1 : Number(query.page)
    const pageSize = query.pageSize === undefined ? 25 : Number(query.pageSize)
    if (!Number.isInteger(page) || page < 1) {
      throw badRequest('"page" must be a positive whole number.', 'page')
    }
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200) {
      throw badRequest('"pageSize" must be between 1 and 200.', 'pageSize')
    }
    const q = typeof query.q === 'string' ? query.q.trim() : ''
    const search = q ? sql`and (p.name ilike ${'%' + q + '%'} or p.sku ilike ${'%' + q + '%'})` : sql``
    const costVisible = !fieldHidden('Part cost / margin', principal.role)
    const priceVisible = !fieldHidden('Supplier purchase price', principal.role)

    return withTenant(deps.db, principal, async (tx) => {
      interface LowStockRow {
        id: string
        sku: string
        name: string
        on_hand: number
        reserved: number
        reorder_level: number
        price_halalas: string | number
        cost_halalas: string | number | null
        shortfall: number
        total: number
      }
      const found = await rows<LowStockRow>(
        tx,
        sql`select p.id, p.sku, p.name, p.on_hand, p.reserved, p.reorder_level,
                   p.price_halalas, p.cost_halalas,
                   greatest(p.reorder_level - p.on_hand, 0)::int as shortfall,
                   count(*) over ()::int as total
              from parts p
             where p.deleted_at is null
               and p.on_hand <= p.reorder_level
               ${search}
             order by shortfall desc, p.name asc, p.sku asc
             limit ${pageSize} offset ${(page - 1) * pageSize}`,
      )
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
    })
  })
}

/** The movement ledger's share of the part-cost rule. */
const MOVEMENT_REDACTIONS: readonly RedactionRule[] = [
  { ruleField: 'Part cost / margin', rowKeys: ['valuedHalalas'] },
]

interface MovementPosting {
  entryId: string
  code: string
  /** What the movement was worth, in halalas. */
  valueHalalas: number
  /** The accounts it posted to, in posting order. */
  accounts: string[]
}

/** The journal entries the given movements posted, keyed by movement id.
 *
 *  One query for the whole ledger rather than one per movement: the drawer
 *  asks for every row of a part at once, and a stock ledger of a few hundred
 *  rows should not be a few hundred round trips. */
async function postingsOf(
  tx: Tx,
  movementIds: readonly string[],
): Promise<Map<string, MovementPosting>> {
  const postings = new Map<string, MovementPosting>()
  if (movementIds.length === 0) return postings
  const lines = await tx
    .select({
      sourceId: journalEntries.sourceId,
      entryId: journalEntries.id,
      code: journalEntries.code,
      accountCode: journalLines.accountCode,
      debitHalalas: journalLines.debitHalalas,
    })
    .from(journalEntries)
    .innerJoin(journalLines, eq(journalLines.journalEntryId, journalEntries.id))
    .where(
      and(
        eq(journalEntries.source, STOCK_POSTING_SOURCE),
        inArray(journalEntries.sourceId, [...movementIds]),
        isNull(journalEntries.deletedAt),
      ),
    )
    .orderBy(journalLines.sort)
  for (const line of lines) {
    /* `source_id` is nullable in the schema; a row filed under a source always
     * has one, and the query above only asks for that source. */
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

type PartRow = typeof parts.$inferSelect

/** One row of `stock_network()` (`drizzle/0137`), as the driver returns it. */
interface NetworkRow {
  part_id: string
  sku: string
  name: string
  reorder_level: number
  total_on_hand: number
  reserved: number
  home_branch_id: string | null
  by_branch: Record<string, number> | null
  allocated: string | number
  total_count: string | number
}

async function lockPart(tx: Tx, ref: string): Promise<PartRow> {
  const [row] = await tx
    .select()
    .from(parts)
    .where(and(isNull(parts.deletedAt), sql`(${parts.id} = ${ref} or ${parts.sku} = ${ref})`))
    .limit(1)
    .for('update')
  if (!row) throw notFound('Part')
  return row
}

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
  db: RouteDeps['db'],
  tx: Tx,
  principal: Principal,
  meta: ReturnType<typeof metaOf>,
  ref: string,
  input: MovementCreate,
): Promise<BookedMovement> {
  /* SELECT … FOR UPDATE: the quantity we check is the quantity we write
   * against. Without the lock, two concurrent movements both read the old
   * on-hand and both pass a check that only one of them should. */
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
  /* A stated inbound cost values this movement and becomes the basis for later
   * releases. Keep it on the part in the same row lock and transaction; without
   * this update a first receipt posts to the ledger but its later issue cannot
   * be valued. Existing known stock uses the shared moving-average rule. */
  const costHalalas = input.unitCostHalalas === undefined
    ? part.costHalalas
    : nextMovingAverageCost({
        onHand: part.onHand,
        costHalalas: part.costHalalas,
        incomingQty: input.qty,
        incomingUnitCostHalalas: input.unitCostHalalas,
      })

  const [updated] = await tx
    .update(parts)
    .set({
      onHand: part.onHand + onHandDelta,
      reserved: part.reserved + reservedDelta,
      costHalalas,
      ...(promotes ? { branchId: null } : {}),
      updatedBy: principal.userId,
    })
    .where(eq(parts.id, part.id))
    .returning()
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
  const movementId = ulid()
  await tx.insert(inventoryMovements).values({
    id: movementId,
    ...common,
    type: input.type,
    delta,
    transferId,
    stockBranchId: isTransfer ? source : shelf,
  })
  if (isTransfer) {
    await tx.insert(inventoryMovements).values({
      id: ulid(),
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
    unitCostHalalas: input.unitCostHalalas ?? part.costHalalas,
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

async function loadPart(tx: Tx, ref: string): Promise<PartRow> {
  const [row] = await tx
    .select()
    .from(parts)
    .where(and(isNull(parts.deletedAt), sql`(${parts.id} = ${ref} or ${parts.sku} = ${ref})`))
    .limit(1)
  if (!row) throw notFound('Part')
  return row
}

/** Holds (or releases) `qty` of part `ref` for a job's parts request (C4):
 *  the same row lock, rule and audit row as `POST/DELETE
 *  /inventory/:id/reservation`, in the caller's transaction. */
export async function holdStock(
  tx: Tx,
  principal: Principal,
  request: Parameters<typeof metaOf>[0],
  ref: string,
  qty: number,
  action: 'reserve' | 'release',
  reason: { ref: string; reason: string },
): Promise<PartRow> {
  const part = await lockPart(tx, ref)
  const failure =
    action === 'reserve'
      ? checkReservation({ qty, onHand: part.onHand, reserved: part.reserved })
      : checkReservationRelease({ qty, reserved: part.reserved })
  if (failure) throw ruleViolated(failure.message, failure.field)
  const next = action === 'reserve' ? part.reserved + qty : part.reserved - qty
  await applyReservation(tx, principal, request, part, { qty, ...reason }, next, action)
  return { ...part, reserved: next }
}

async function applyReservation(
  tx: Tx,
  principal: Principal,
  request: Parameters<typeof metaOf>[0],
  part: PartRow,
  input: { qty: number; ref?: string; reason?: string },
  nextReserved: number,
  action: 'reserve' | 'release',
) {
  const [updated] = await tx
    .update(parts)
    .set({ reserved: nextReserved, updatedBy: principal.userId })
    .where(eq(parts.id, part.id))
    .returning()
  if (!updated) throw notFound('Part')

  await writeAudit(tx, {
    actor: principal,
    action,
    entity: 'part',
    entityId: part.id,
    before: { reserved: part.reserved },
    after: { reserved: updated.reserved, qty: input.qty, ref: input.ref ?? null },
    reason: input.reason ?? null,
    ...metaOf(request),
  })
  return presentRow(def(), principal, updated as Record<string, unknown>)
}
