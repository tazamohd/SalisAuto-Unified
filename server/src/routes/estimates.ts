/** Estimates: created from lines, approved against a ceiling.
 *
 *  The total is summed from the lines by the server. Approval checks three
 *  things in order — the permission, the SAR ceiling for the role, and
 *  segregation of duties — and an estimate that is already approved is a 409
 *  rather than a second approval on the same record.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  estimateApproveBody,
  estimateCreate,
  estimateFromFindingsBody,
  estimateUpdate,
} from '@salis/contract'
import { checkEstimateFresh, computeInvoiceTotals } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { estimateLines, estimates, inspectionFindings } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import {
  requireApproval,
  requireDifferentApprover,
  requirePermission,
} from '../security/permissions'
import { loadJob } from './workshop'
import { presentRow, type RouteDeps } from './collections'

/** The only states an edit may move an estimate between: back to the drawing
 *  board, or forward into the approval queue. */
const PATCHABLE_STATUSES: ReadonlySet<string> = new Set(['draft', 'sent'])

function def() {
  const found = collectionByKey('estimates')
  if (!found) throw new Error('collection "estimates" is not registered')
  return found
}

export function registerEstimateRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/estimates', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'c')
    const parsed = estimateCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid estimate.', issue?.path.join('.'))
    }
    const input = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      const totals = computeInvoiceTotals(
        input.lines.map((line: (typeof input.lines)[number]) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
      )
      const id = ulid()
      const [row] = await tx
        .insert(estimates)
        .values({
          id,
          orgId: principal.orgId,
          branchId: principal.branchId,
          code: await nextEstimateCode(tx),
          jobCardId: input.jobCardId ?? null,
          customerId: input.customerId ?? null,
          customerName: input.customerName,
          vehicleId: input.vehicleId ?? null,
          vehicleLabel: input.vehicleLabel,
          subtotalHalalas: totals.subtotalHalalas,
          taxHalalas: totals.taxHalalas,
          discountHalalas: totals.discountHalalas,
          totalHalalas: totals.totalHalalas,
          status: 'draft',
          validUntil: input.validUntil ? new Date(input.validUntil) : null,
          submittedBy: principal.userId,
          notes: input.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Estimate')

      await tx.insert(estimateLines).values(
        input.lines.map((line: (typeof input.lines)[number], index: number) => ({
          id: ulid(),
          orgId: principal.orgId,
          branchId: principal.branchId,
          estimateId: id,
          description: line.description,
          descriptionAr: line.descriptionAr ?? null,
          kind: line.kind,
          qty: line.qty,
          unitPriceHalalas: line.unitPriceHalalas,
          partSku: line.partSku ?? null,
          sort: index,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })),
      )

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'estimate',
        entityId: id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def(), principal, row as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  /* ------------------------------------------------------- from findings */
  app.post('/jobs/:id/estimate', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'c')
    const parsed = estimateFromFindingsBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid estimate.', issue?.path.join('.'))
    }
    const input = parsed.data
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) => {
      /* The job card is the source of record for who and what the estimate
       * prices: the customer and the vehicle come from it, never from the
       * caller, and the stage gate holds the estimate where the workflow
       * puts it. The `for update` lock is what keeps two advisors from
       * raising two estimates for the one card in the same breath. */
      const job = await loadJob(tx, id, { forUpdate: true })
      if (job.stage !== 'estimate') {
        throw ruleViolated('Estimates are priced at the estimate stage.')
      }

      const [existing] = await tx
        .select({ status: estimates.status })
        .from(estimates)
        .where(and(eq(estimates.jobCardId, job.id), isNull(estimates.deletedAt)))
        .limit(1)
      if (existing && existing.status !== 'rejected') {
        throw conflict(
          'This job card already has an estimate. Edit it rather than raising a second.',
        )
      }

      /* No findings, nothing to price: the inspection must be recorded first,
       * because every line below names a finding. */
      const findings = await tx
        .select()
        .from(inspectionFindings)
        .where(
          and(eq(inspectionFindings.jobCardId, job.id), isNull(inspectionFindings.deletedAt)),
        )
      if (findings.length === 0) {
        throw ruleViolated('Record the inspection findings before pricing the work.')
      }
      const findingById = new Map(findings.map((finding) => [finding.id, finding]))

      for (const line of input.lines) {
        if (!findingById.has(line.findingId)) {
          throw badRequest(
            'Each line must price a finding this job card recorded.',
            'lines.findingId',
          )
        }
      }

      const totals = computeInvoiceTotals(
        input.lines.map((line) => ({
          qty: line.qty,
          unitPriceHalalas: line.unitPriceHalalas,
        })),
      )
      const estimateId = ulid()
      const [row] = await tx
        .insert(estimates)
        .values({
          id: estimateId,
          orgId: principal.orgId,
          branchId: principal.branchId,
          code: await nextEstimateCode(tx),
          jobCardId: job.id,
          customerId: job.customerId,
          customerName: job.customerName,
          vehicleId: job.vehicleId,
          vehicleLabel: job.vehicleLabel,
          subtotalHalalas: totals.subtotalHalalas,
          taxHalalas: totals.taxHalalas,
          discountHalalas: totals.discountHalalas,
          totalHalalas: totals.totalHalalas,
          status: 'draft',
          validUntil: input.validUntil ? new Date(input.validUntil) : null,
          submittedBy: principal.userId,
          notes: input.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Estimate')

      /* The descriptions are derived from the findings, so the estimate can
       * only ever bill work the inspection actually recorded — a line whose
       * wording came from the caller could claim anything. */
      await tx.insert(estimateLines).values(
        input.lines.map((line, index) => {
          const finding = findingById.get(line.findingId)
          return {
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            estimateId,
            description: `${finding?.system} — ${finding?.item}`,
            descriptionAr: null,
            kind: line.kind,
            qty: line.qty,
            unitPriceHalalas: line.unitPriceHalalas,
            partSku: line.partSku ?? null,
            sort: index,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          }
        }),
      )

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'estimate',
        entityId: estimateId,
        after: row,
        reason: `priced from ${input.lines.length} findings on job card ${job.code}`,
        ...metaOf(request),
      })
      return presentRow(def(), principal, row as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  app.patch('/estimates/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'e')
    const parsed = estimateUpdate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid estimate.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadEstimate(tx, id)
      if (before.status === 'approved') {
        throw conflict('An approved estimate cannot be edited. Raise a revision instead.')
      }

      /* A decision is not an edit. `approved` and `rejected` are written only by
       * the approve/reject routes and the customer's signed link, which run the
       * ceiling, segregation-of-duties and evidence checks this route does not;
       * `expired` is a fact about time. Letting a PATCH set any of them would
       * make every one of those checks — and the repair gate that trusts
       * `approved` — optional for anyone holding `estimates:e`. */
      const status = parsed.data.status
      if (status && !PATCHABLE_STATUSES.has(status)) {
        throw ruleViolated(
          `An estimate cannot be set to "${status}" by editing it. Use the approval flow.`,
        )
      }

      const patch: Record<string, unknown> = { updatedBy: principal.userId }
      if (parsed.data.customerName) patch.customerName = parsed.data.customerName
      if (parsed.data.vehicleLabel) patch.vehicleLabel = parsed.data.vehicleLabel
      if (parsed.data.notes !== undefined) patch.notes = parsed.data.notes
      if (status) patch.status = status

      if (parsed.data.lines) {
        const totals = computeInvoiceTotals(
          parsed.data.lines.map((l: (typeof parsed.data.lines)[number]) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
        )
        Object.assign(patch, totals)
        await tx.delete(estimateLines).where(eq(estimateLines.estimateId, before.id))
        await tx.insert(estimateLines).values(
          parsed.data.lines.map((line: (typeof parsed.data.lines)[number], index: number) => ({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            estimateId: before.id,
            description: line.description,
            descriptionAr: line.descriptionAr ?? null,
            kind: line.kind,
            qty: line.qty,
            unitPriceHalalas: line.unitPriceHalalas,
            partSku: line.partSku ?? null,
            sort: index,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })),
        )
      }

      const [after] = await tx
        .update(estimates)
        .set(patch)
        .where(and(eq(estimates.id, before.id), eq(estimates.version, before.version)))
        .returning()
      if (!after) throw conflict('This estimate changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'estimate',
        entityId: after.id,
        before,
        after,
        ...metaOf(request),
      })
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })

  app.get('/estimates/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const estimate = await loadEstimate(tx, id)
      const rows = await tx
        .select()
        .from(estimateLines)
        .where(and(eq(estimateLines.estimateId, estimate.id), isNull(estimateLines.deletedAt)))
        .orderBy(estimateLines.sort)
      return { rows }
    })
  })

  app.post('/estimates/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'a')
    const parsed = estimateApproveBody.safeParse(request.body ?? {})
    if (!parsed.success) throw badRequest('Invalid approval body.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadEstimate(tx, id, { forUpdate: true })
      if (before.status === 'approved') throw conflict('This estimate is already approved.')
      if (before.status === 'rejected') throw conflict('This estimate was rejected.')

      const stale = checkEstimateFresh({
        validUntil: before.validUntil ? before.validUntil.toISOString() : null,
      })
      if (stale) throw ruleViolated(stale.message)

      /* Ceiling first, then segregation of duties. Both are refusals, but they
       * mean different things: one says escalate, the other says find someone
       * else. */
      requireApproval(principal, before.totalHalalas)
      requireDifferentApprover(principal, before.submittedBy)

      const [after] = await tx
        .update(estimates)
        .set({
          status: 'approved',
          approvedBy: principal.userId,
          approvedAt: sql`now()`,
          updatedBy: principal.userId,
        })
        .where(and(eq(estimates.id, before.id), eq(estimates.version, before.version)))
        .returning()
      if (!after) throw conflict('This estimate changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'approve',
        entity: 'estimate',
        entityId: after.id,
        before: { status: before.status, totalHalalas: before.totalHalalas },
        after: { status: after.status, approvedBy: after.approvedBy },
        reason: parsed.data.reason ?? null,
        ...metaOf(request),
      })
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })

  app.post('/estimates/:id/reject', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'a')
    const { id } = request.params as { id: string }
    const reason = (request.body as { reason?: string } | undefined)?.reason
    if (!reason) throw badRequest('A rejection must say why.', 'reason')

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadEstimate(tx, id)
      if (before.status === 'approved') throw conflict('An approved estimate cannot be rejected.')
      const [after] = await tx
        .update(estimates)
        .set({ status: 'rejected', updatedBy: principal.userId })
        .where(and(eq(estimates.id, before.id), eq(estimates.version, before.version)))
        .returning()
      if (!after) throw conflict('This estimate changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'reject',
        entity: 'estimate',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status },
        reason,
        ...metaOf(request),
      })
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })
}

type EstimateRow = typeof estimates.$inferSelect

async function loadEstimate(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<EstimateRow> {
  const base = tx
    .select()
    .from(estimates)
    .where(
      and(isNull(estimates.deletedAt), sql`(${estimates.id} = ${ref} or ${estimates.code} = ${ref})`),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Estimate')
  return row
}

async function nextEstimateCode(tx: Tx): Promise<string> {
  const [row] = await tx.select({ value: sql<number>`count(*)::int` }).from(estimates)
  return `EST-${String((row?.value ?? 0) + 1).padStart(4, '0')}`
}
