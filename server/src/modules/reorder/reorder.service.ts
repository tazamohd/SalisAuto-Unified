/** Auto-reorder (BLK-013 wave 2, pack AB): which rules are due, and turning
 *  the due ones into **draft** requisitions.
 *
 *  What "due" and "already covered" mean, what a run creates and what it
 *  never does, are described on the route, `routes/reorder.ts`. Queries live
 *  in `reorder.repository.ts`; the grants (`inventory:v`, `procurement:v`,
 *  `procurement:c`) and the staff-only check are made by the route.
 */
import { ulid } from 'ulid'
import { ORG_DECISIONS, type ReorderEvaluationResult } from '@salis/contract'
import { requisitionEstimatedTotalHalalas } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { readOrgDecision } from '../../services/org-decisions'
import { insertRequisitionLines, nextCode } from '../../services/procurement'
import * as repo from './reorder.repository'
import type { RuleState } from './reorder.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const LEAD_TIME_KEY = 'procurement.reorderLeadTimeDays' as const

function iso(value: Date | string | null): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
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

/** Every live rule with its standing, and the counts over all of them. */
export async function status(tx: Tx, principal: Principal) {
  const leadTimeDays = await readOrgDecision(tx, principal.orgId, LEAD_TIME_KEY)
  const states = await repo.loadRuleStates(tx)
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
}

/** Drafts one requisition per due rule; skips the paused, the not-due and the
 *  covered. */
export async function evaluate(tx: Tx, principal: Principal, meta: AuditMeta = {}): Promise<ReorderEvaluationResult> {
  /* Serialise evaluations per organization: the second run waits here and
   * then sees the first run's drafts as covering documents. */
  await repo.lockEvaluation(tx, principal.orgId)

  const leadTimeDays = await readOrgDecision(tx, principal.orgId, LEAD_TIME_KEY)
  const neededBy = leadTimeDays === null ? null : daysFromToday(leadTimeDays)
  const evaluatedAt = new Date().toISOString()
  const states = await repo.loadRuleStates(tx)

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
    const created = await repo.insertRequisition(tx, {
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
    await insertRequisitionLines(tx, principal, id, [line])

    await repo.markRuleTriggered(tx, rule.id, id, principal.userId)

    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'requisition',
      entityId: id,
      after: created,
      reason: `Auto-reorder: rule ${rule.id} for ${rule.sku}`,
      ...meta,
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
    ...meta,
  })

  return result
}
