/** Auto-reorder: which rules are due, and turning the due ones into **draft**
 *  requisitions (BLK-013 wave 2, pack AB — `Parts-Auto-Reorder`,
 *  `Automated-Reordering`).
 *
 *  `GET  /procurement/reorder/status`    every live rule, joined to its part's
 *                                         stock and to any open document that
 *                                         already carries the SKU
 *  `POST /procurement/reorder/evaluate`  drafts one requisition per due rule
 *
 *  **What "due" means, precisely.** A rule is due when it is `active`, its part
 *  is live, and the part's available stock — `on_hand - reserved`, the same
 *  figure `parts`' own `present()` calls `available` — is at or below the
 *  rule's recorded `reorder_point`. Both numbers are recorded; nothing here is
 *  a threshold the code chose.
 *
 *  **What "already covered" means.** A due rule is skipped when an open
 *  document already carries its SKU: a requisition that is `draft`,
 *  `submitted` or `approved` (an `ordered` one has a purchase order, checked
 *  next), or a purchase order that is `draft`, `approved`, `sent` or
 *  `receiving` with a line still short of its ordered quantity. Existence, not
 *  quantity: whether an open order for 5 is enough is a purchasing judgement,
 *  and the screen names the covering document so a person can make it rather
 *  than this route second-guessing it. This is also what makes the evaluation
 *  idempotent — the draft a run creates is the open requisition the next run
 *  finds.
 *
 *  **What it creates, and what it never does.** One draft requisition per due
 *  rule, through the same table, code sequence and line model
 *  `routes/procurement.ts` uses for a hand-raised one: `status = 'draft'`,
 *  `approvedBy = null`, `submittedBy` = the person who ran the evaluation (the
 *  raiser, exactly as the manual create records it, so segregation of duties
 *  still stops them approving it). It never submits, approves, raises a
 *  purchase order or contacts a supplier. Those are human steps on the draft.
 *
 *  **Priced from the record or not at all.** The estimated unit price is the
 *  last purchase-order price recorded for the SKU. With none, the estimate is
 *  zero and the requisition's notes say so; the part's cost is deliberately
 *  *not* used, because `FIELD_RULES` hides "Part cost / margin" from roles —
 *  a supplier among them — that can read requisitions.
 *
 *  **Needed-by from configuration.** `procurement.reorderLeadTimeDays`
 *  (`[D]` D-030). Unset, drafts carry no needed-by date rather than a guessed
 *  one, and the status response says the lead time is not configured.
 *
 *  **Concurrency.** Two evaluations at once would each see no draft and both
 *  create one. A transaction-scoped advisory lock keyed on the organization
 *  serialises them, so the second waits, then finds the first one's drafts and
 *  skips as covered.
 *
 *  RBAC: status needs `inventory:v` and `procurement:v` (it shows stock and
 *  requisition codes side by side); evaluate additionally needs
 *  `procurement:c`, the grant a hand-raised requisition needs. No cell in the
 *  matrix moved. */
import { and, eq, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { ORG_DECISIONS, type ReorderEvaluationResult } from '@salis/contract'
import { requisitionEstimatedTotalHalalas } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { reorderRules, requisitions } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { readOrgDecision } from '../services/org-decisions'
import { insertRequisitionLines, nextCode } from '../services/procurement'

const LEAD_TIME_KEY = 'procurement.reorderLeadTimeDays' as const

/** Requisition statuses that still mean "we are going to buy this". */
const OPEN_REQUISITION = sql`('draft','submitted','approved')`
/** Purchase-order statuses whose short lines are still inbound. */
const OPEN_PURCHASE_ORDER = sql`('draft','approved','sent','receiving')`

interface RuleState {
  id: string
  part_id: string
  reorder_point: number
  reorder_qty: number
  preferred_supplier_id: string | null
  status: 'active' | 'paused'
  paused_at: Date | string | null
  last_triggered_at: Date | string | null
  last_requisition_id: string | null
  notes: string | null
  version: number
  sku: string
  part_name: string
  on_hand: number
  reserved: number
  reorder_level: number
  supplier_name: string | null
  supplier_code: string | null
  last_requisition_code: string | null
  last_requisition_status: string | null
  open_requisition_code: string | null
  open_po_code: string | null
  last_po_price: number | string | null
}

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function iso(value: Date | string | null): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
}

/** Every live rule on a live part, with the facts "is it due?" and "is it
 *  covered?" need. Read under the caller's RLS context, so another tenant's
 *  rules, parts and documents simply do not exist here. */
async function loadRuleStates(tx: Tx): Promise<RuleState[]> {
  return rows<RuleState>(
    tx,
    sql`
      select rr.id, rr.part_id, rr.reorder_point, rr.reorder_qty, rr.preferred_supplier_id,
             rr.status, rr.paused_at, rr.last_triggered_at, rr.last_requisition_id, rr.notes,
             rr.version,
             p.sku, p.name as part_name, p.on_hand, p.reserved, p.reorder_level,
             s.name as supplier_name, s.code as supplier_code,
             lr.code as last_requisition_code, lr.status as last_requisition_status,
             (select r.code
                from requisition_lines l
                join requisitions r on r.id = l.requisition_id
               where l.part_sku = p.sku and l.deleted_at is null and r.deleted_at is null
                 and r.status in ${OPEN_REQUISITION}
               order by r.created_at desc
               limit 1) as open_requisition_code,
             (select po.code
                from purchase_order_lines l
                join purchase_orders po on po.id = l.purchase_order_id
               where l.part_sku = p.sku and l.deleted_at is null and po.deleted_at is null
                 and po.status in ${OPEN_PURCHASE_ORDER} and l.received_qty < l.qty
               order by po.created_at desc
               limit 1) as open_po_code,
             (select l.unit_price_halalas
                from purchase_order_lines l
                join purchase_orders po on po.id = l.purchase_order_id
               where l.part_sku = p.sku and l.deleted_at is null and po.deleted_at is null
               order by po.created_at desc, l.sort asc
               limit 1) as last_po_price
        from reorder_rules rr
        join parts p on p.id = rr.part_id and p.deleted_at is null
        left join suppliers s on s.id = rr.preferred_supplier_id and s.deleted_at is null
        left join requisitions lr on lr.id = rr.last_requisition_id and lr.deleted_at is null
       where rr.deleted_at is null
       order by p.name asc, p.sku asc`,
  )
}

type Standing = 'paused' | 'not_due' | 'covered' | 'due'

function standingOf(rule: RuleState): { standing: Standing; available: number; coveredBy: string | null } {
  const available = Number(rule.on_hand) - Number(rule.reserved)
  const coveredBy = rule.open_requisition_code ?? rule.open_po_code ?? null
  if (rule.status === 'paused') return { standing: 'paused', available, coveredBy }
  if (available > Number(rule.reorder_point)) return { standing: 'not_due', available, coveredBy }
  if (coveredBy) return { standing: 'covered', available, coveredBy }
  return { standing: 'due', available, coveredBy }
}

/** `YYYY-MM-DD`, `days` after today in UTC — the zone every date in this API
 *  is presented in (`present.ts`). */
function daysFromToday(days: number): string {
  const date = new Date()
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** The status endpoint returns at most this many rules; the counts always
 *  cover every rule, so a truncated table never shrinks a tile. */
const MAX_STATUS_ROWS = 500

/** These are the workshop's own purchasing views. A portal principal — a
 *  supplier (`external`) or a customer (`self`) — may hold `procurement:v` or
 *  `inventory:v` for its portal's own reads, but a cross-supplier task list,
 *  spend report or reorder position is not its business, whatever its row
 *  scope. Refused outright rather than left to row narrowing. */
function requireStaff(principal: { scope: string }): void {
  if (principal.scope === 'external' || principal.scope === 'self') {
    throw forbidden('This view is for workshop staff.')
  }
}

export function registerReorderRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/procurement/reorder/status', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    requirePermission(principal, 'procurement', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const leadTimeDays = await readOrgDecision(tx, principal.orgId, LEAD_TIME_KEY)
      const states = await loadRuleStates(tx)
      const counts = { rules: states.length, active: 0, paused: 0, due: 0, covered: 0, notDue: 0 }
      const presented = states.map((rule) => {
        const { standing, available, coveredBy } = standingOf(rule)
        if (rule.status === 'active') counts.active += 1
        if (standing === 'paused') counts.paused += 1
        else if (standing === 'due') counts.due += 1
        else if (standing === 'covered') counts.covered += 1
        else counts.notDue += 1
        return {
          _id: rule.id,
          _version: rule.version,
          partId: rule.part_id,
          partSku: rule.sku,
          partName: rule.part_name,
          onHand: Number(rule.on_hand),
          reserved: Number(rule.reserved),
          available,
          /* The part's own low-stock alert level, shown beside the rule's
           * reorder point so a divergence between the two is visible. */
          partReorderLevel: Number(rule.reorder_level),
          reorderPoint: Number(rule.reorder_point),
          reorderQty: Number(rule.reorder_qty),
          preferredSupplierId: rule.preferred_supplier_id,
          preferredSupplierName: rule.supplier_name,
          preferredSupplierCode: rule.supplier_code,
          status: rule.status,
          pausedAt: iso(rule.paused_at),
          standing,
          coveredBy,
          lastTriggeredAt: iso(rule.last_triggered_at),
          lastRequisitionId: rule.last_requisition_id,
          lastRequisitionCode: rule.last_requisition_code,
          lastRequisitionStatus: rule.last_requisition_status,
          notes: rule.notes,
        }
      })
      return {
        leadTime: {
          key: LEAD_TIME_KEY,
          decision: ORG_DECISIONS[LEAD_TIME_KEY].decision,
          configured: leadTimeDays !== null,
          days: leadTimeDays,
        },
        counts,
        rows: presented.slice(0, MAX_STATUS_ROWS),
        truncated: presented.length > MAX_STATUS_ROWS,
      }
    })
  })

  app.post('/procurement/reorder/evaluate', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    requirePermission(principal, 'procurement', 'v')
    requirePermission(principal, 'procurement', 'c')

    return withTenant(deps.db, principal, async (tx): Promise<ReorderEvaluationResult> => {
      /* Serialise evaluations per organization: the second run waits here and
       * then sees the first run's drafts as covering documents. */
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${`reorder-evaluate:${principal.orgId}`}, 0))`,
      )

      const leadTimeDays = await readOrgDecision(tx, principal.orgId, LEAD_TIME_KEY)
      const neededBy = leadTimeDays === null ? null : daysFromToday(leadTimeDays)
      const evaluatedAt = new Date().toISOString()
      const states = await loadRuleStates(tx)

      const result: ReorderEvaluationResult = {
        evaluatedAt,
        rulesEvaluated: states.length,
        created: [],
        covered: [],
        notDue: 0,
        paused: 0,
        leadTimeDays,
      }

      for (const rule of states) {
        const { standing, available, coveredBy } = standingOf(rule)
        if (standing === 'paused') {
          result.paused += 1
          continue
        }
        if (standing === 'not_due') {
          result.notDue += 1
          continue
        }
        if (standing === 'covered') {
          result.covered.push({ ruleId: rule.id, partSku: rule.sku, coveredBy: coveredBy ?? '' })
          continue
        }

        const lastPrice = rule.last_po_price == null ? null : Number(rule.last_po_price)
        const estUnitPriceHalalas = lastPrice ?? 0
        const line = {
          partSku: rule.sku,
          description: rule.part_name,
          qty: Number(rule.reorder_qty),
          estUnitPriceHalalas,
        }
        const notes = [
          `Drafted automatically by the reorder rule for ${rule.sku}: available ${available} is at or below the reorder point ${Number(rule.reorder_point)}.`,
          rule.supplier_name
            ? `Preferred supplier: ${rule.supplier_name}${rule.supplier_code ? ` (${rule.supplier_code})` : ''}.`
            : null,
          lastPrice === null
            ? 'No purchase-order price is recorded for this SKU, so the estimate is zero until someone enters one.'
            : 'Estimated at the last purchase-order price recorded for this SKU.',
          'This is a draft: nothing has been submitted, approved or ordered.',
        ]
          .filter(Boolean)
          .join(' ')

        const id = ulid()
        const code = await nextCode(tx, 'REQ')
        const [created] = await tx
          .insert(requisitions)
          .values({
            id,
            orgId: principal.orgId,
            branchId: principal.branchId,
            code,
            requesterName: (principal.name ? `Auto-reorder (${principal.name})` : 'Auto-reorder').slice(0, 200),
            department: null,
            /* The model's own default, exactly what a hand-raised requisition
             * gets when no priority is chosen — not a new decision. */
            priority: 'normal',
            /* Always a draft. Never submitted, never approved. */
            status: 'draft',
            neededBy,
            estimatedTotalHalalas: requisitionEstimatedTotalHalalas([line]),
            notes,
            submittedBy: principal.userId,
            approvedBy: null,
            approvedAt: null,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
        await insertRequisitionLines(tx, principal, id, [line])

        await tx
          .update(reorderRules)
          .set({ lastTriggeredAt: sql`now()`, lastRequisitionId: id, updatedBy: principal.userId })
          .where(and(eq(reorderRules.id, rule.id)))

        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'requisition',
          entityId: id,
          after: created,
          reason: `Auto-reorder: rule ${rule.id} for ${rule.sku}`,
          ...metaOf(request),
        })

        result.created.push({
          ruleId: rule.id,
          partSku: rule.sku,
          requisitionId: id,
          requisitionCode: code,
          qty: line.qty,
          priceSource: lastPrice === null ? 'none' : 'last_purchase_order',
        })
      }

      await writeAudit(tx, {
        actor: principal,
        action: 'evaluate',
        entity: 'reorder_rule',
        entityId: null,
        after: {
          rulesEvaluated: result.rulesEvaluated,
          created: result.created.map((c) => ({ partSku: c.partSku, requisitionCode: c.requisitionCode, qty: c.qty })),
          covered: result.covered,
          notDue: result.notDue,
          paused: result.paused,
          leadTimeDays,
        },
        ...metaOf(request),
      })

      return result
    })
  })
}
