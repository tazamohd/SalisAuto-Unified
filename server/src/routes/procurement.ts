/** Procurement: requisitions, purchase orders and receiving (F-022).
 *
 *  The golden path is requisition → purchase order → receiving, and the money
 *  and stock invariants are enforced here rather than in a screen:
 *
 *   - A requisition is raised (draft), submitted, then approved or rejected.
 *     Its estimated total is summed from the lines by the server.
 *   - A purchase order is raised (optionally from an approved requisition), its
 *     total summed subtotal + VAT from the lines. Approval checks the same
 *     three things the estimate does, in order: the permission, the SAR ceiling
 *     for the role against the PO total, and segregation of duties — the raiser
 *     may not approve (`requireDifferentApprover`, SOD "Raise purchase order" /
 *     "Approve purchase order").
 *   - Receiving books quantities against the order's lines under the invariant
 *     `received ≤ ordered` (§5b). An over-receipt is refused unless it is
 *     explicitly approved by a caller who holds procurement approval authority —
 *     never accepted silently. Receiving is idempotent (`Idempotency-Key`, like
 *     inventory movements), because a retried receipt would otherwise book the
 *     quantity twice.
 *
 *  Receiving moves stock (DF-004). It did not, and the objection recorded here
 *  was a fair one: a PO line's part reference is optional free text that need
 *  not resolve to a `parts` row, so booking stock for the lines that happen to
 *  resolve and *silently* skipping the rest would be half-wired and dishonest.
 *
 *  The answer is to stop it being silent rather than to keep stock unmoved.
 *  Every received line is now reported as one of two outcomes: `stocked`, with
 *  the part it moved and the new on-hand, or `notStocked`, with the reason —
 *  the line names no part, or names one this organization does not carry. Both
 *  lists come back in the response and both go into the audit row, so a
 *  storekeeper can see exactly what did and did not reach the shelf. Two
 *  ledgers that never reconcile were the worse failure: `received_qty` said the
 *  goods had arrived while `parts.on_hand` said they had not, and nothing
 *  compared them.
 *
 *  Gated on `procurement`. Money is integer halalas; no total is client-sent.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { nextDocumentCode } from '../db/document-sequences'
import {
  IDEMPOTENCY_HEADER,
  idempotencyKey as idempotencyKeySchema,
  purchaseOrderApproveBody,
  purchaseOrderCreate,
  purchaseOrderReceiveBody,
  purchaseOrderSendBody,
  purchaseOrderUpdate,
  requisitionApproveBody,
  requisitionCreate,
  requisitionUpdate,
} from '@salis/contract'
import {
  checkPurchaseOrderApprovable,
  checkPurchaseOrderSendable,
  checkReceive,
  nextMovingAverageCost,
  purchaseOrderTotals,
  requisitionEstimatedTotalHalalas,
} from '@salis/contract/rules'
import { postJournalEntry } from '../accounting/posting'
import { supplierDocumentPosting } from '../accounting/accounts'
import { writeAudit } from '../audit/audit'
import {
  inventoryMovements,
  parts,
  purchaseOrderLines,
  purchaseOrders,
  requisitionLines,
  requisitions,
  suppliers,
} from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import {
  activeChainProblem,
  approveStep,
  liveRun,
  presentRun,
  rejectRun,
  runsForSubject,
  startRun,
} from '../workflow/runner'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { applyShelf, defaultShelf } from '../services/branch-stock'
import { metaOf, principalOf } from '../http/context'
import { findReplay, hashBody, recordResult } from '../http/idempotency'
import { collectionByKey } from '../registry'
import {
  hasPermission,
  requireApproval,
  requireDifferentApprover,
  requirePermission,
} from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { requireAnyPermission } from './workshop-ops/shared'
import { assertTransition } from '../writers'

const MODULE = 'procurement'

function reqDef() {
  const found = collectionByKey('requisitions')
  if (!found) throw new Error('collection "requisitions" is not registered')
  return found
}

function poDef() {
  const found = collectionByKey('purchaseOrders')
  if (!found) throw new Error('collection "purchaseOrders" is not registered')
  return found
}

export function registerProcurementRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ═══════════════════════════════════════════════════════════ requisitions */

  app.post('/procurement/requisitions', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const parsed = requisitionCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid requisition.', issue?.path.join('.'))
    }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      const estimatedTotalHalalas = requisitionEstimatedTotalHalalas(input.lines)
      const id = ulid()
      const [row] = await tx
        .insert(requisitions)
        .values({
          id,
          orgId: principal.orgId,
          branchId: principal.branchId,
          code: await nextCode(tx, 'REQ'),
          requesterName: input.requesterName,
          department: input.department ?? null,
          priority: input.priority ?? 'normal',
          status: 'draft',
          neededBy: input.neededBy ?? null,
          estimatedTotalHalalas,
          notes: input.notes ?? null,
          submittedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Requisition')

      await insertRequisitionLines(tx, principal, id, input.lines)
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'requisition',
        entityId: id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(reqDef(), principal, row as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  app.patch('/procurement/requisitions/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = requisitionUpdate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid requisition.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadRequisition(tx, id)
      if (before.status !== 'draft') {
        throw conflict('Only a draft requisition can be edited.')
      }

      const patch: Record<string, unknown> = { updatedBy: principal.userId }
      if (parsed.data.requesterName) patch.requesterName = parsed.data.requesterName
      if (parsed.data.department !== undefined) patch.department = parsed.data.department
      if (parsed.data.priority) patch.priority = parsed.data.priority
      if (parsed.data.neededBy !== undefined) patch.neededBy = parsed.data.neededBy
      if (parsed.data.notes !== undefined) patch.notes = parsed.data.notes
      if (parsed.data.lines) {
        patch.estimatedTotalHalalas = requisitionEstimatedTotalHalalas(parsed.data.lines)
        await tx.delete(requisitionLines).where(eq(requisitionLines.requisitionId, before.id))
        await insertRequisitionLines(tx, principal, before.id, parsed.data.lines)
      }

      const after = await updateRow(tx, requisitions, before, patch)
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'requisition',
        entityId: after.id,
        before,
        after,
        ...metaOf(request),
      })
      return presentRow(reqDef(), principal, after as Record<string, unknown>)
    })
  })

  app.post('/procurement/requisitions/:id/submit', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadRequisition(tx, id, { forUpdate: true })
      /* Submitting twice is a 409 (it already happened; reload). Any other
       * non-draft state is a 422 from the lifecycle table
       * (`REQUISITION_STATUS_TRANSITIONS`); see `rules/transitions.ts` for the
       * 409/422 split every lifecycle route follows. */
      if (before.status === 'submitted') throw conflict('This requisition is already submitted.')
      assertTransition('requisition', before.status, 'submitted', { allowSame: false })
      const after = await updateRow(tx, requisitions, before, {
        status: 'submitted',
        submittedBy: principal.userId,
        updatedBy: principal.userId,
      })
      /* If the organization has drawn an active approval chain for
       * requisitions, this submission starts a run and approval walks it
       * (V5-09). With no chain, `startRun` returns null and everything below
       * — and the approve route — behaves exactly as it did before. */
      const run = await startRun(tx, principal, {
        subjectKind: 'requisition',
        subjectId: after.id,
        subjectReference: after.code,
        /* The requisition's own organization, not the caller's: for a
         * platform-scoped principal the two differ, and the chain that applies
         * is the one belonging to the organization the request is for. */
        orgId: after.orgId,
        branchId: after.branchId ?? null,
        amountHalalas: after.estimatedTotalHalalas,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'requisition',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status, workflowRunId: run?.run.id ?? null },
        ...metaOf(request),
      })
      return {
        ...(presentRow(reqDef(), principal, after as Record<string, unknown>) as Record<
          string,
          unknown
        >),
        workflow: run ? presentRun(run) : null,
      }
    })
  })

  app.post('/procurement/requisitions/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const parsed = requisitionApproveBody.safeParse(request.body ?? {})
    if (!parsed.success) throw badRequest('Invalid approval body.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadRequisition(tx, id, { forUpdate: true })
      /* Approving twice is a 409; draft, rejected and ordered cannot reach
       * approved and are a 422 from the lifecycle table. */
      if (before.status === 'approved') throw conflict('This requisition is already approved.')
      assertTransition('requisition', before.status, 'approved', { allowSame: false })

      /* An approval chain, if this submission started one (V5-09). The chain
       * decides *who* approves and *in what order*; it never relaxes the two
       * checks below, which `approveStep` applies against the amount the run
       * froze at submission. Mid-chain the requisition deliberately stays
       * `submitted` — a request that has cleared two of three signatures is
       * not approved, and saying so would be the dishonest half of this
       * feature. */
      const run = await liveRun(tx, 'requisition', before.id, before.orgId, { forUpdate: true })
      if (run) {
        const outcome = await approveStep(tx, principal, run, MODULE, parsed.data.reason ?? null)
        if (!outcome.finished) {
          await writeAudit(tx, {
            actor: principal,
            action: 'approve',
            entity: 'requisition',
            entityId: before.id,
            before: { status: before.status, workflowStep: run.run.currentStep },
            after: { status: before.status, workflowStep: outcome.view.run.currentStep },
            reason: parsed.data.reason ?? null,
            ...metaOf(request),
          })
          return {
            ...(presentRow(reqDef(), principal, before as Record<string, unknown>) as Record<
              string,
              unknown
            >),
            workflow: presentRun(outcome.view),
          }
        }
        /* The last step cleared: fall through and settle the requisition, so
         * the approved state, its stamps and its audit row are written by the
         * one path that has always written them. */
        const after = await updateRow(tx, requisitions, before, {
          status: 'approved',
          approvedBy: principal.userId,
          approvedAt: sql`now()`,
          updatedBy: principal.userId,
        })
        await writeAudit(tx, {
          actor: principal,
          action: 'approve',
          entity: 'requisition',
          entityId: after.id,
          before: { status: before.status, estimatedTotalHalalas: before.estimatedTotalHalalas },
          after: {
            status: after.status,
            approvedBy: after.approvedBy,
            workflowRunId: outcome.view.run.id,
          },
          reason: parsed.data.reason ?? null,
          ...metaOf(request),
        })
        return {
          ...(presentRow(reqDef(), principal, after as Record<string, unknown>) as Record<
            string,
            unknown
          >),
          workflow: presentRun(outcome.view),
        }
      }

      /* No chain: the single-step approval, unchanged.
       * Ceiling first (against the estimated total), then segregation of duties —
       * the same order as the estimate approval. */
      requireApproval(principal, before.estimatedTotalHalalas, MODULE)
      requireDifferentApprover(principal, before.submittedBy)

      const after = await updateRow(tx, requisitions, before, {
        status: 'approved',
        approvedBy: principal.userId,
        approvedAt: sql`now()`,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'approve',
        entity: 'requisition',
        entityId: after.id,
        before: { status: before.status, estimatedTotalHalalas: before.estimatedTotalHalalas },
        after: { status: after.status, approvedBy: after.approvedBy },
        reason: parsed.data.reason ?? null,
        ...metaOf(request),
      })
      return {
        ...(presentRow(reqDef(), principal, after as Record<string, unknown>) as Record<
          string,
          unknown
        >),
        workflow: null,
      }
    })
  })

  app.post('/procurement/requisitions/:id/reject', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const { id } = request.params as { id: string }
    const reason = (request.body as { reason?: string } | undefined)?.reason
    if (!reason) throw badRequest('A rejection must say why.', 'reason')

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadRequisition(tx, id, { forUpdate: true })
      /* Rejecting twice is a 409 (it used to be accepted, writing a second
       * reject audit row); approved and ordered cannot reach rejected and are
       * a 422 from the lifecycle table. */
      if (before.status === 'rejected') throw conflict('This requisition is already rejected.')
      assertTransition('requisition', before.status, 'rejected', { allowSame: false })

      /* A rejection ends the chain wherever it had reached: the current step
       * records who rejected it and why, and the steps after it become
       * `skipped` rather than staying pending beside a settled run (V5-09).
       * One rejection is enough — a chain exists to add approvers, not to make
       * a refusal need seconding. */
      const run = await liveRun(tx, 'requisition', before.id, before.orgId, { forUpdate: true })
      const settled = run ? await rejectRun(tx, principal, run, MODULE, reason) : null

      const after = await updateRow(tx, requisitions, before, {
        status: 'rejected',
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'reject',
        entity: 'requisition',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status, workflowRunId: settled?.run.id ?? null },
        reason,
        ...metaOf(request),
      })
      return {
        ...(presentRow(reqDef(), principal, after as Record<string, unknown>) as Record<
          string,
          unknown
        >),
        workflow: settled ? presentRun(settled) : null,
      }
    })
  })

  /* The approval chain for one requisition: every run it has walked, each with
   * its steps and their decisions, plus — when the organization has an active
   * definition the runner cannot read — the reason it is not executable, so a
   * screen can say "this chain does not run" rather than implying none was
   * drawn. Gated on `procurement:v`, the same grant that shows the
   * requisition: who had to sign off on a request is part of the request. */
  app.get('/procurement/requisitions/:id/workflow', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const requisition = await loadRequisition(tx, id)
      const runs = await runsForSubject(tx, 'requisition', requisition.id, requisition.orgId)
      const live = runs.find((r) => r.run.status === 'running') ?? null
      return {
        requisitionId: requisition.id,
        reference: requisition.code,
        /* Null when no chain is deciding this requisition right now — either
         * none was active when it was submitted, it has not been submitted, or
         * the chain it walked has settled. `runs` still holds the history. */
        current: live ? presentRun(live) : null,
        runs: runs.map(presentRun),
        chainProblem: await activeChainProblem(tx, 'requisition', requisition.orgId),
      }
    })
  })

  app.get('/procurement/requisitions/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const requisition = await loadRequisition(tx, id)
      const rows = await tx
        .select()
        .from(requisitionLines)
        .where(and(eq(requisitionLines.requisitionId, requisition.id), isNull(requisitionLines.deletedAt)))
        .orderBy(requisitionLines.sort)
      return { rows }
    })
  })

  /* ═══════════════════════════════════════════════════════ purchase orders */

  app.post('/procurement/purchase-orders', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const parsed = purchaseOrderCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid purchase order.', issue?.path.join('.'))
    }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      /* A named supplier row must exist in the caller's tenant — RLS makes
       * another tenant's supplier invisible, so this 404s rather than leaks. */
      let supplierName = input.supplierName ?? null
      if (input.supplierId) {
        const supplier = await loadSupplier(tx, input.supplierId)
        supplierName = supplierName ?? supplier.name
      }
      if (!supplierName) throw badRequest('A purchase order needs a supplier.', 'supplierName')

      /* Raising from a requisition: it must be approved and in this tenant, and
       * it is marked ordered so it cannot be raised twice. */
      let requisitionId: string | null = null
      if (input.requisitionId) {
        const requisition = await loadRequisition(tx, input.requisitionId, { forUpdate: true })
        if (requisition.status !== 'approved') {
          throw ruleViolated(
            'A purchase order can only be raised from an approved requisition.',
            'requisitionId',
          )
        }
        requisitionId = requisition.id
      }

      const totals = purchaseOrderTotals(input.lines)
      const id = ulid()
      const [row] = await tx
        .insert(purchaseOrders)
        .values({
          id,
          orgId: principal.orgId,
          branchId: principal.branchId,
          code: await nextCode(tx, 'PO'),
          supplierId: input.supplierId ?? null,
          supplierName,
          requisitionId,
          status: 'draft',
          subtotalHalalas: totals.subtotalHalalas,
          taxHalalas: totals.taxHalalas,
          totalHalalas: totals.totalHalalas,
          notes: input.notes ?? null,
          orderedAt: input.place ? sql`now()` : null,
          expectedAt: input.expectedDate ? new Date(`${input.expectedDate}T00:00:00Z`) : null,
          submittedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Purchase order')

      await insertPurchaseOrderLines(tx, principal, id, input.lines)

      if (requisitionId) {
        const requisition = await loadRequisition(tx, requisitionId, { forUpdate: true })
        /* Backstop: the approved check above (422 on `requisitionId`) is what
         * a caller meets; this cannot fire for legal data. */
        assertTransition('requisition', requisition.status, 'ordered')
        await updateRow(tx, requisitions, requisition, {
          status: 'ordered',
          updatedBy: principal.userId,
        })
      }

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'purchase_order',
        entityId: id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(poDef(), principal, row as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  app.patch('/procurement/purchase-orders/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = purchaseOrderUpdate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid purchase order.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadPurchaseOrder(tx, id)
      if (before.status !== 'draft') {
        throw conflict('Only a draft purchase order can be edited.')
      }

      const patch: Record<string, unknown> = { updatedBy: principal.userId }
      if (parsed.data.supplierId) {
        const supplier = await loadSupplier(tx, parsed.data.supplierId)
        patch.supplierId = supplier.id
        patch.supplierName = parsed.data.supplierName ?? supplier.name
      } else if (parsed.data.supplierName) {
        patch.supplierName = parsed.data.supplierName
      }
      if (parsed.data.expectedDate !== undefined) {
        patch.expectedAt = parsed.data.expectedDate
          ? new Date(`${parsed.data.expectedDate}T00:00:00Z`)
          : null
      }
      if (parsed.data.notes !== undefined) patch.notes = parsed.data.notes
      if (parsed.data.lines) {
        const totals = purchaseOrderTotals(parsed.data.lines)
        patch.subtotalHalalas = totals.subtotalHalalas
        patch.taxHalalas = totals.taxHalalas
        patch.totalHalalas = totals.totalHalalas
        await tx.delete(purchaseOrderLines).where(eq(purchaseOrderLines.purchaseOrderId, before.id))
        await insertPurchaseOrderLines(tx, principal, before.id, parsed.data.lines)
      }

      const after = await updateRow(tx, purchaseOrders, before, patch)
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'purchase_order',
        entityId: after.id,
        before,
        after,
        ...metaOf(request),
      })
      return presentRow(poDef(), principal, after as Record<string, unknown>)
    })
  })

  app.post('/procurement/purchase-orders/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const parsed = purchaseOrderApproveBody.safeParse(request.body ?? {})
    if (!parsed.success) throw badRequest('Invalid approval body.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadPurchaseOrder(tx, id, { forUpdate: true })
      /* Approving twice is a 409 with the guard's own words; any other
       * non-draft state is a 422 from the lifecycle table. */
      const notApprovable = checkPurchaseOrderApprovable(before.status)
      if (notApprovable) {
        if (before.status === 'approved') throw conflict(notApprovable.message)
        assertTransition('purchaseOrder', before.status, 'approved', { allowSame: false })
      }

      /* The invariant: a purchase order cannot exceed the approver's ceiling.
       * Ceiling first (against the server-computed total), then segregation of
       * duties — the raiser may not approve. */
      requireApproval(principal, before.totalHalalas, MODULE)
      requireDifferentApprover(principal, before.submittedBy)

      const after = await updateRow(tx, purchaseOrders, before, {
        status: 'approved',
        approvedBy: principal.userId,
        approvedAt: sql`now()`,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'approve',
        entity: 'purchase_order',
        entityId: after.id,
        before: { status: before.status, totalHalalas: before.totalHalalas },
        after: { status: after.status, approvedBy: after.approvedBy },
        reason: parsed.data.reason ?? null,
        ...metaOf(request),
      })
      return presentRow(poDef(), principal, after as Record<string, unknown>)
    })
  })

  /* Sending is the handoff to the supplier: the order is published to the
   * supplier's portal, which is where the supplier sees it (`0069_portal_scopes`
   * grants a supplier the orders whose `supplier_id` is theirs, and only those
   * whose status is sent or later). Until an order is sent, the supplier never
   * sees it at all — the order sits in the buyer's books and nobody else knows
   * it exists.
   *
   *  It is a separate action, not part of the approval, for two reasons. The
   *  approval is the control — the ceiling and the segregation of duties that
   *  keep a commitment honest — and it must not be bypassed by a shortcut. And
   *  the send is an operational act with its own permission: `procurement:e`,
   *  the right that edits the order, is held by the procurement officer, while
   *  the approval right (`procurement:a`) is often held by someone else. */
  app.post('/procurement/purchase-orders/:id/send', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const parsed = purchaseOrderSendBody.safeParse(request.body ?? {})
    if (!parsed.success) throw badRequest('Invalid send body.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadPurchaseOrder(tx, id, { forUpdate: true })
      /* Sending twice is a 409 with the guard's own words; any other state is
       * a 422 from the lifecycle table — an unapproved order is never sent. */
      const notSendable = checkPurchaseOrderSendable(before.status)
      if (notSendable) {
        if (before.status === 'sent') throw conflict(notSendable.message)
        assertTransition('purchaseOrder', before.status, 'sent', { allowSame: false })
      }

      /* The supplier portal reads `supplier_id`, so an order carrying only a
       * free-text supplier name has no portal audience: sending it would put
       * the order where nobody can see it. Name the supplier first. */
      if (!before.supplierId) {
        throw ruleViolated(
          'Choose a supplier from the directory before sending this order to them.',
          'supplierId',
        )
      }

      /* `orderedAt` is when the order was placed with the supplier. An order
       * raised as placed already carries it; one raised as a draft is stamped
       * now, because this is the moment it was placed. */
      const after = await updateRow(tx, purchaseOrders, before, {
        status: 'sent',
        orderedAt: before.orderedAt ?? sql`now()`,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'issue',
        entity: 'purchase_order',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status, supplierId: after.supplierId },
        reason: parsed.data.reason ?? null,
        ...metaOf(request),
      })
      return presentRow(poDef(), principal, after as Record<string, unknown>)
    })
  })

  app.post('/procurement/purchase-orders/:id/receive', async (request, reply) => {
    const principal = principalOf(request)
    /* A receipt is the storekeeper's act, not an order edit: `receiving:e`
     * books one without opening the rest of `procurement:e`. Reading the
     * order still needs `procurement:v`, which every receiving role holds. */
    requireAnyPermission(principal, [
      [MODULE, 'e'],
      ['receiving', 'e'],
    ])
    requirePermission(principal, MODULE, 'v')
    const parsed = purchaseOrderReceiveBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid receipt.', issue?.path.join('.'))
    }
    const input = parsed.data
    const { id } = request.params as { id: string }

    /* Mandatory idempotency, like inventory movements: a receipt carries no
     * natural dedupe key, so a retry without one would book the quantity twice. */
    const rawKey = request.headers[IDEMPOTENCY_HEADER]
    const parsedKey = idempotencyKeySchema.safeParse(typeof rawKey === 'string' ? rawKey : '')
    if (!parsedKey.success) {
      throw badRequest(
        'Receiving requires an Idempotency-Key header of 8–128 characters, so a retry cannot book the receipt twice.',
      )
    }
    const key = parsedKey.data

    const outcome = await withTenant(deps.db, principal, async (tx) => {
      const endpoint = 'POST /procurement/purchase-orders/:id/receive'
      const requestHash = hashBody({ id, body: request.body })
      const replay = await findReplay(tx, { orgId: principal.orgId, key, endpoint, requestHash })
      if (replay) return replay

      /* After the replay lookup, so an idempotent retry still returns the
       * stored response even if the order has moved on since. Approved, sent
       * and receiving (a further partial receipt, a same-state move) may
       * receive; draft, received and closed are a 422 from the lifecycle
       * table — its sentence says why, where the old "Approve it first" was
       * wrong for an order already received. */
      const order = await loadPurchaseOrder(tx, id, { forUpdate: true })
      assertTransition('purchaseOrder', order.status, 'receiving')

      /* An over-receipt is only allowed when it is explicitly approved AND the
       * caller holds procurement approval authority — never silent (§5b). */
      if (input.overReceiptApproved && !hasPermission(principal, MODULE, 'a')) {
        throw ruleViolated(
          'An over-receipt must be approved by someone who can approve on procurement.',
        )
      }

      /* Lock every line under one SELECT … FOR UPDATE, so the received quantity
       * checked is the quantity written against — two concurrent receipts of the
       * same last unit cannot both pass. */
      const lines = await tx
        .select()
        .from(purchaseOrderLines)
        .where(
          and(
            eq(purchaseOrderLines.purchaseOrderId, order.id),
            isNull(purchaseOrderLines.deletedAt),
          ),
        )
        .orderBy(purchaseOrderLines.sort)
        .for('update')
      const byId = new Map(lines.map((line) => [line.id, line]))

      /* One id for this receipt event. It is not a stored entity — receiving
       * books against the order's lines — but the ledger posting needs a
       * source id to be traceable back to what produced it. */
      const receiptId = ulid()

      /* Where the received goods went. Every line lands in exactly one of
       * these, and both are reported — that is what stops the skip being
       * silent. */
      const stocked: {
        lineId: string
        partSku: string
        partId: string
        qty: number
        onHand: number
      }[] = []
      const notStocked: { lineId: string; partSku: string | null; reason: string }[] = []
      let stockedValueHalalas = 0
      let unstockedValueHalalas = 0

      for (const receipt of input.lines) {
        const line = byId.get(receipt.lineId)
        if (!line) throw badRequest('That line is not on this purchase order.', 'lineId')
        const outcome = checkReceive({
          orderedQty: line.qty,
          receivedQty: line.receivedQty,
          incomingQty: receipt.qty,
        })
        if (outcome.kind === 'invalid') throw ruleViolated(outcome.message, 'qty')
        if (outcome.kind === 'over' && !input.overReceiptApproved) {
          throw ruleViolated(outcome.message, 'qty')
        }
        await tx
          .update(purchaseOrderLines)
          .set({ receivedQty: line.receivedQty + receipt.qty, updatedBy: principal.userId })
          .where(eq(purchaseOrderLines.id, line.id))
        /* Keep the locked snapshot current. A body may name the same line more
         * than once; each entry must be checked against — and added to — what
         * the entries before it received, or 6 + 6 against 10 ordered passes
         * the over-receipt check twice, stocks 12 and records 6. */
        byId.set(line.id, { ...line, receivedQty: line.receivedQty + receipt.qty })

        const lineValue = receipt.qty * line.unitPriceHalalas

        /* DF-004: the receipt now reaches the shelf. The part is located by SKU
         * under the caller's RLS context, so another tenant's part is simply
         * invisible, and locked for update so the on-hand this receipt adds to
         * is the on-hand it writes back — the same discipline the movement
         * endpoint uses. */
        if (!line.partSku) {
          notStocked.push({
            lineId: line.id,
            partSku: null,
            reason: 'This line names no part, so there is nothing to stock.',
          })
          unstockedValueHalalas += lineValue
          continue
        }

        const [part] = await tx
          .select()
          .from(parts)
          .where(and(eq(parts.sku, line.partSku), isNull(parts.deletedAt)))
          .limit(1)
          .for('update')

        if (!part) {
          notStocked.push({
            lineId: line.id,
            partSku: line.partSku,
            reason: `No part with SKU ${line.partSku} exists here, so the receipt could not be stocked.`,
          })
          unstockedValueHalalas += lineValue
          continue
        }

        /* The goods land on the shelf of the branch that ordered them (0137),
         * or, for an organization-level order, where a movement that names no
         * branch would put them (`defaultShelf`). No branch at all means the
         * stock is unallocated until someone transfers it. */
        const shelf = order.branchId ?? defaultShelf(principal, part)
        if (shelf) await applyShelf(tx, part.id, shelf, receipt.qty)

        /* D-02: the receipt states what the goods cost — the order line's
         * agreed unit price — so it feeds the part's moving-average cost with
         * the same rule `bookMovement` applies to an inbound movement that
         * states a cost. Without it the part keeps its old (or no) cost and
         * every later issue is valued wrong. The ledger entry for the receipt
         * is posted once, below, at receipt level; `bookMovement` is not
         * called here because it would post a second Dr 1200 / Cr 2000 for the
         * same goods. A line priced at zero states no cost, so it leaves the
         * basis alone rather than averaging free stock in. */
        const costHalalas =
          line.unitPriceHalalas > 0
            ? nextMovingAverageCost({
                onHand: part.onHand,
                costHalalas: part.costHalalas,
                incomingQty: receipt.qty,
                incomingUnitCostHalalas: line.unitPriceHalalas,
              })
            : part.costHalalas

        const [movedPart] = await tx
          .update(parts)
          .set({ onHand: part.onHand + receipt.qty, costHalalas, updatedBy: principal.userId })
          .where(eq(parts.id, part.id))
          .returning()
        if (!movedPart) throw notFound('Part')

        await tx.insert(inventoryMovements).values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: principal.branchId,
          partId: part.id,
          type: 'in',
          qty: receipt.qty,
          delta: receipt.qty,
          ref: order.code,
          reason: input.reason ?? `Goods receipt against ${order.code}`,
          toBranchId: null,
          stockBranchId: shelf,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })

        stocked.push({
          lineId: line.id,
          partSku: line.partSku,
          partId: part.id,
          qty: receipt.qty,
          onHand: movedPart.onHand,
        })
        stockedValueHalalas += lineValue
      }

      /* The order's status follows the lines: fully received when every line has
       * met (or, with approval, exceeded) its ordered quantity, otherwise
       * receiving. Re-read under the same lock. */
      const after = await tx
        .select()
        .from(purchaseOrderLines)
        .where(
          and(
            eq(purchaseOrderLines.purchaseOrderId, order.id),
            isNull(purchaseOrderLines.deletedAt),
          ),
        )
      const complete = after.every((line) => line.receivedQty >= line.qty)
      const nextStatus = complete ? 'received' : 'receiving'
      /* Backstop against the table; the entry check above already admitted
       * the order, so legal data cannot trip it. */
      assertTransition('purchaseOrder', order.status, nextStatus)
      /* `receivedAt` (BLK-013 wave 2) is the moment the order finished
       * arriving — derived from this transition, never posted — so the
       * lead-time report can read order → receipt. Set once: a later approved
       * over-receipt on a received order does not move it. */
      const updated = await updateRow(tx, purchaseOrders, order, {
        status: nextStatus,
        ...(complete && !order.receivedAt ? { receivedAt: sql`now()` } : {}),
        updatedBy: principal.userId,
      })

      /* DF-001: a receipt is the moment the organization owes the supplier, so
       * the ledger hears about it here. Dr inventory for what reached the
       * shelf; Dr operating expenses for what did not, because a purchase that
       * is not carried as stock is consumed when it arrives; Cr accounts
       * payable for the whole invoiced value either way.
       *
       * Expensing the unstocked remainder is an accounting *policy*, not a
       * derivation — it is the standard default, and it is stated here rather
       * than buried so that a finance owner can disagree with it knowingly.
       * VAT is deliberately absent: the PO total carries it, but the input-tax
       * claim belongs to the supplier's tax invoice, which this system does not
       * yet capture. */
      /* No `alreadyPosted` check here: `receiptId` is minted above, so it could
       * not already be posted. What prevents a retried receipt from posting
       * twice is the `Idempotency-Key` this route already requires — a replay
       * returns the stored response without re-entering this block at all. */
      const receiptValue = stockedValueHalalas + unstockedValueHalalas
      if (receiptValue > 0) {
        /* F1-05: the vendor's partner id, and its own payable account (else
         * the default payable), so a bill that clears this accrual and its
         * payment move the same account. */
        const receivedOn = new Date().toISOString().slice(0, 10)
        const counterparty = await supplierDocumentPosting(tx, order.orgId, order.supplierId, receivedOn, receivedOn)
        await postJournalEntry(tx, principal, {
          journal: 'BILL',
          entryDate: new Date().toISOString().slice(0, 10),
          ref: order.code,
          narration: `Goods received against ${order.code}`,
          source: 'goods_receipt',
          sourceId: receiptId,
          /* A plain entry (Odoo books the receipt as a stock move, not a bill).
           * An order with a free-text supplier has no partner. The accrued
           * payable matures when the bill arrives, so it carries the receipt
           * date. */
          partnerId: counterparty.partnerId,
          lines: [
            { role: 'inventory', debitHalalas: stockedValueHalalas, name: `Receipt ${order.code}` },
            { role: 'expense', debitHalalas: unstockedValueHalalas, name: `Receipt ${order.code}` },
            {
              ...counterparty.payable,
              creditHalalas: receiptValue,
              partnerId: counterparty.partnerId,
              name: `Receipt ${order.code}`,
              dateMaturity: receivedOn,
            },
          ],
        })
      }

      await writeAudit(tx, {
        actor: principal,
        action: 'receive',
        entity: 'purchase_order',
        entityId: order.id,
        before: { status: order.status },
        after: {
          status: updated.status,
          received: input.lines.map((line: (typeof input.lines)[number]) => ({ lineId: line.lineId, qty: line.qty })),
          overReceiptApproved: input.overReceiptApproved ?? false,
          /* Both outcomes on the audit row, not just the happy one: "which of
           * these actually reached the shelf" has to be answerable afterwards
           * from the log alone. */
          stocked,
          notStocked,
        },
        reason: input.reason ?? null,
        ...metaOf(request),
      })

      const body = {
        ...(presentRow(poDef(), principal, updated as Record<string, unknown>) as Record<string, unknown>),
        stocked,
        notStocked,
      }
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

    reply.code(outcome.status)
    return outcome.body
  })

  app.get('/procurement/purchase-orders/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const order = await loadPurchaseOrder(tx, id)
      const rows = await tx
        .select()
        .from(purchaseOrderLines)
        .where(
          and(eq(purchaseOrderLines.purchaseOrderId, order.id), isNull(purchaseOrderLines.deletedAt)),
        )
        .orderBy(purchaseOrderLines.sort)
      return {
        rows: rows.map((line) => ({
          _id: line.id,
          partSku: line.partSku,
          description: line.description,
          descriptionAr: line.descriptionAr,
          qty: line.qty,
          receivedQty: line.receivedQty,
          unitPriceHalalas: line.unitPriceHalalas,
          lineTotalHalalas: line.qty * line.unitPriceHalalas,
          sort: line.sort,
        })),
      }
    })
  })
}

/* --------------------------------------------------------------- helpers */

type RequisitionRow = typeof requisitions.$inferSelect
type PurchaseOrderRow = typeof purchaseOrders.$inferSelect
type SupplierRow = typeof suppliers.$inferSelect

export async function insertRequisitionLines(
  tx: Tx,
  principal: { orgId: string; branchId: string | null; userId: string },
  requisitionId: string,
  lines: readonly {
    partSku?: string
    description: string
    descriptionAr?: string
    qty: number
    estUnitPriceHalalas: number
  }[],
): Promise<void> {
  await tx.insert(requisitionLines).values(
    lines.map((line, index) => ({
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      requisitionId,
      partSku: line.partSku ?? null,
      description: line.description,
      descriptionAr: line.descriptionAr ?? null,
      qty: line.qty,
      estUnitPriceHalalas: line.estUnitPriceHalalas,
      sort: index,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
}

async function insertPurchaseOrderLines(
  tx: Tx,
  principal: { orgId: string; branchId: string | null; userId: string },
  purchaseOrderId: string,
  lines: readonly {
    partSku?: string
    description: string
    descriptionAr?: string
    qty: number
    unitPriceHalalas: number
  }[],
): Promise<void> {
  await tx.insert(purchaseOrderLines).values(
    lines.map((line, index) => ({
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      purchaseOrderId,
      partSku: line.partSku ?? null,
      description: line.description,
      descriptionAr: line.descriptionAr ?? null,
      qty: line.qty,
      receivedQty: 0,
      unitPriceHalalas: line.unitPriceHalalas,
      sort: index,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
}

async function loadRequisition(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<RequisitionRow> {
  const base = tx
    .select()
    .from(requisitions)
    .where(
      and(
        isNull(requisitions.deletedAt),
        sql`(${requisitions.id} = ${ref} or ${requisitions.code} = ${ref})`,
      ),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Requisition')
  return row
}

async function loadPurchaseOrder(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<PurchaseOrderRow> {
  const base = tx
    .select()
    .from(purchaseOrders)
    .where(
      and(
        isNull(purchaseOrders.deletedAt),
        sql`(${purchaseOrders.id} = ${ref} or ${purchaseOrders.code} = ${ref})`,
      ),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Purchase order')
  return row
}

async function loadSupplier(tx: Tx, ref: string): Promise<SupplierRow> {
  const [row] = await tx
    .select()
    .from(suppliers)
    .where(and(isNull(suppliers.deletedAt), sql`(${suppliers.id} = ${ref} or ${suppliers.code} = ${ref})`))
    .limit(1)
  if (!row) throw notFound('Supplier')
  return row
}

/** An optimistic-concurrency update guarded on the row's version, audited by
 *  the caller. Returns the new row or throws a 409 if it changed underfoot.
 *  Only the three procurement tables are passed here, all of which carry `id`
 *  and `version`; the cast keeps the call sites clean without a generic that
 *  the driver's column types fight. */
async function updateRow<T extends { id: string; version: number }>(
  tx: Tx,
  table: typeof requisitions | typeof purchaseOrders,
  before: T,
  patch: Record<string, unknown>,
): Promise<T> {
  const [after] = await tx
    .update(table)
    .set(patch)
    .where(and(eq(table.id, before.id), eq(table.version, before.version)))
    .returning()
  if (!after) throw conflict('This record changed since you loaded it.')
  return after as unknown as T
}

/** The next `REQ-NNNN` / `PO-NNNN` in the organization, from the org-wide
 *  `document_sequences` counter, so two rows never collide on the unique
 *  `(org_id, code)` index — which a branch-narrowed `count(*)` under RLS, or
 *  two concurrent requests, used to make them do. */
export async function nextCode(tx: Tx, prefix: 'REQ' | 'PO'): Promise<string> {
  return nextDocumentCode(tx, prefix, { yearly: false })
}
