/** Estimates: created from lines, approved against a ceiling.
 *
 *  The total is summed from the lines by the server. Approval checks three
 *  things in order — the permission, the SAR ceiling for the role, and
 *  segregation of duties — and an estimate that is already approved is a 409
 *  rather than a second approval on the same record.
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import { declinedJobDeclineBody, estimateApproveBody, estimateCreate, estimateUpdate, fieldHidden } from '@salis/contract'
import { checkEstimateFresh, computeInvoiceTotals, lineAmountHalalas } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { nextDocumentCode } from '../db/document-sequences'
import { declinedJobs, estimateLines, estimates, jobCards } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { autoAdvanceJob } from './stage-gates'
import { collectionByKey } from '../registry'
import { assertFleetContractUsable } from '../fleet-contract'
import { assertTransition } from '../writers'
import {
  requireApproval,
  requireDifferentApprover,
  requirePermission,
} from '../security/permissions'
import { settleFindingsForLines } from '../services/finding-review'
import { presentRow, type RouteDeps } from './collections'

function def() {
  const found = collectionByKey('estimates')
  if (!found) throw new Error('collection "estimates" is not registered')
  return found
}

function declinedJobsDef() {
  const found = collectionByKey('declinedJobs')
  if (!found) throw new Error('collection "declinedJobs" is not registered')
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
    const body = parsed.data

    const created = await withTenant(deps.db, principal, async (tx) => {
      /* Workshop flow phase 3: an estimate opened for a job card is for that
       * card's customer and vehicle. A caller that names only the card (the
       * estimate stage screen) gets them from it, under the caller's own RLS,
       * so the approval link has a phone to go to; what a caller does send is
       * kept. A card the caller cannot see adds nothing. */
      let input = body
      if (input.jobCardId && (!input.customerId || !input.vehicleId)) {
        const [job] = await tx
          .select({ customerId: jobCards.customerId, vehicleId: jobCards.vehicleId })
          .from(jobCards)
          .where(and(eq(jobCards.id, input.jobCardId), isNull(jobCards.deletedAt)))
          .limit(1)
        if (job) {
          input = {
            ...input,
            customerId: input.customerId ?? job.customerId ?? undefined,
            vehicleId: input.vehicleId ?? job.vehicleId ?? undefined,
          }
        }
      }

      /* SALIS §12 rule 2: an estimate for a fleet customer is a transaction
       * raised against its service contract, so the contract must be usable
       * now. A no-op for a walk-in or an individual customer. */
      await assertFleetContractUsable(tx, input.customerId)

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
      /* A status move by edit is checked first, against the lifecycle and its
       * edit whitelist: PATCH may move only among draft, sent and expired.
       * Writing `approved` here used to bypass the ceiling, segregation of
       * duties and freshness checks of `/approve`; writing `rejected` skipped
       * the reason and the declined-job capture; and a rejected estimate could
       * be edited back to life. All three are 422 now. An edit that moves no
       * status on an approved estimate is still the 409 below. */
      if (parsed.data.status && parsed.data.status !== before.status) {
        assertTransition('estimate', before.status, parsed.data.status, { via: 'edit' })
      }
      if (before.status === 'approved') {
        throw conflict('An approved estimate cannot be edited. Raise a revision instead.')
      }

      const patch: Record<string, unknown> = { updatedBy: principal.userId }
      if (parsed.data.customerName) patch.customerName = parsed.data.customerName
      if (parsed.data.vehicleLabel) patch.vehicleLabel = parsed.data.vehicleLabel
      if (parsed.data.notes !== undefined) patch.notes = parsed.data.notes
      if (parsed.data.status) patch.status = parsed.data.status

      if (parsed.data.lines) {
        /* The discount is kept across a line edit rather than recomputed away.
         * `PATCH /invoices/:id` has always done this (`… ?? before.discount…`);
         * without it, saving an estimate after applying a promotion would drop
         * the discount while `discount_code_id` still named the code — a
         * redemption spent for money nobody got. The discount is recomputed
         * against the new lines by `computeInvoiceTotals` either way, so the
         * header still reconciles with the lines that are actually stored. */
        const totals = computeInvoiceTotals(
          parsed.data.lines.map((l: (typeof parsed.data.lines)[number]) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
          before.discountHalalas,
        )
        Object.assign(patch, totals)
        /* C2 follow-up: the replace used to delete every line and mint fresh
         * ids, which orphaned whatever pointed at a line — above all a released
         * inspection finding's `estimateLineId`, dead after any later edit. A
         * submitted line that names an existing live line of THIS estimate by
         * `_id` keeps that id (its fields and position update in place); the
         * rest are inserted fresh, and lines not resubmitted are deleted as
         * before. The lookup runs inside `withTenant` and is bound to
         * `before.id`, so an `_id` from another estimate — or another tenant,
         * which RLS never even shows us — is simply not matched and gets a
         * fresh id, never honoured. A duplicated `_id` keeps it once. */
        const existing = await tx
          .select({ id: estimateLines.id, deletedAt: estimateLines.deletedAt })
          .from(estimateLines)
          .where(eq(estimateLines.estimateId, before.id))
        const liveIds = new Set(existing.filter((row) => row.deletedAt === null).map((row) => row.id))
        const kept = new Set<string>()
        const next = parsed.data.lines.map((line: (typeof parsed.data.lines)[number], index: number) => {
          const claimedId = line._id
          if (claimedId !== undefined && liveIds.has(claimedId) && !kept.has(claimedId)) {
            kept.add(claimedId)
            return { id: claimedId, keep: true, line, sort: index }
          }
          return { id: ulid(), keep: false, line, sort: index }
        })
        const removedIds = existing.filter((row) => !kept.has(row.id)).map((row) => row.id)
        if (removedIds.length > 0) {
          await tx
            .delete(estimateLines)
            .where(and(eq(estimateLines.estimateId, before.id), inArray(estimateLines.id, removedIds)))
        }
        for (const entry of next.filter((candidate) => candidate.keep)) {
          await tx
            .update(estimateLines)
            .set({
              description: entry.line.description,
              descriptionAr: entry.line.descriptionAr ?? null,
              kind: entry.line.kind,
              qty: entry.line.qty,
              unitPriceHalalas: entry.line.unitPriceHalalas,
              partSku: entry.line.partSku ?? null,
              sort: entry.sort,
              updatedBy: principal.userId,
            })
            .where(and(eq(estimateLines.id, entry.id), eq(estimateLines.estimateId, before.id)))
        }
        const inserted = next.filter((candidate) => !candidate.keep)
        if (inserted.length > 0) {
          await tx.insert(estimateLines).values(
            inserted.map((entry) => ({
              id: entry.id,
              orgId: principal.orgId,
              branchId: principal.branchId,
              estimateId: before.id,
              description: entry.line.description,
              descriptionAr: entry.line.descriptionAr ?? null,
              kind: entry.line.kind,
              qty: entry.line.qty,
              unitPriceHalalas: entry.line.unitPriceHalalas,
              partSku: entry.line.partSku ?? null,
              sort: entry.sort,
              createdBy: principal.userId,
              updatedBy: principal.userId,
            })),
          )
        }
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
      /* P0-2: an own-scoped technician reads only the estimates of the jobs
       *  assigned to them. The job_cards select runs under the caller's RLS,
       * where r_own has already narrowed it to those jobs — so an estimate
       * on anyone else's card is simply not found, the same answer the
       * collection detail route gives, not a special one. */
      if (principal.scope === 'own') {
        const [visible] = await tx
          .select({ id: jobCards.id })
          .from(jobCards)
          .where(eq(jobCards.id, estimate.jobCardId ?? ''))
        if (!visible) throw notFound('Estimate')
      }
      const rows = await tx
        .select()
        .from(estimateLines)
        .where(and(eq(estimateLines.estimateId, estimate.id), isNull(estimateLines.deletedAt)))
        .orderBy(estimateLines.sort)
      /* P0-2: the lines' unit prices are the "Estimate prices" field rule —
       * the same rule that nulls the estimate row's totals. A technician
       * reads WHAT was agreed, not what it costs. */
      const hidePrices = fieldHidden('Estimate prices', principal.role)
      return { rows: rows.map((row) => (hidePrices ? { ...row, unitPriceHalalas: null } : row)) }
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
      /* Approving twice is a 409 (it already happened; reload). Any other
       * state the lifecycle does not let reach `approved` — rejected, and an
       * estimate already marked expired whatever its validUntil says — is a
       * 422 from the table. */
      if (before.status === 'approved') throw conflict('This estimate is already approved.')
      assertTransition('estimate', before.status, 'approved', { allowSame: false })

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
      /* Workshop flow: the shop's approval of an estimate the customer has
       * already signed is the last thing repair waits on. */
      if (after.customerSignedAt) {
        await autoAdvanceJob(tx, principal, after.jobCardId, 'estimate', 'repair', 'estimate approved and signed', metaOf(request))
      }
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
      /* Locked like `/approve`, so an approve and a reject racing on the same
       * estimate serialise instead of both reading the old status. Rejecting
       * twice is a 409 (it used to write a second reject audit row and re-run
       * the declined-job capture); rejecting an approved estimate is a 422
       * from the lifecycle table. */
      const before = await loadEstimate(tx, id, { forUpdate: true })
      if (before.status === 'rejected') throw conflict('This estimate is already rejected.')
      assertTransition('estimate', before.status, 'rejected', { allowSame: false })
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

      /* Declined Job Tracking (Sprint 1, P0): a whole-estimate rejection
       * declines every line on it. One row per line, skipping any line a
       * per-line decline already tracks (the unique index would refuse the
       * duplicate anyway; checking first keeps this a clean no-op rather than
       * a swallowed conflict). */
      const lines = await tx
        .select()
        .from(estimateLines)
        .where(and(eq(estimateLines.estimateId, before.id), isNull(estimateLines.deletedAt)))
      const alreadyTracked = await activeDeclinedLineIds(tx, before.orgId, lines.map((l) => l.id))
      for (const line of lines) {
        if (alreadyTracked.has(line.id)) continue
        await insertDeclinedJob(tx, principal, request, {
          estimate: after as EstimateRow,
          line,
          reasonCategory: 'other',
          reasonNotes: reason,
          safetySeverity: 'monitor',
          followUpDate: null,
        })
      }

      /* GL-06: the findings an advisor released onto these lines carry the
       * same answer, stamped as recorded by staff. */
      await settleFindingsForLines(tx, {
        acceptedLineIds: [],
        declinedLineIds: lines.map((l) => l.id),
        source: 'staff',
        actor: principal,
        decidedBy: principal.userId,
        request,
      })

      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })

  app.post('/estimates/:id/lines/:lineId/decline', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'a')
    const parsed = declinedJobDeclineBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid decline.', issue?.path.join('.'))
    }
    const { id, lineId } = request.params as { id: string; lineId: string }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const estimate = await loadEstimate(tx, id)
      if (estimate.status === 'approved') {
        throw conflict('An approved estimate’s lines cannot be declined.')
      }
      const [line] = await tx
        .select()
        .from(estimateLines)
        .where(
          and(
            eq(estimateLines.id, lineId),
            eq(estimateLines.estimateId, estimate.id),
            isNull(estimateLines.deletedAt),
          ),
        )
        .limit(1)
      if (!line) throw notFound('Estimate line')

      const alreadyTracked = await activeDeclinedLineIds(tx, estimate.orgId, [line.id])
      if (alreadyTracked.has(line.id)) {
        throw conflict('This line is already tracked as declined.')
      }

      const declined = await insertDeclinedJob(tx, principal, request, {
        estimate,
        line,
        reasonCategory: parsed.data.reasonCategory,
        reasonNotes: parsed.data.reasonNotes ?? null,
        safetySeverity: parsed.data.safetySeverity,
        followUpDate: parsed.data.followUpDate ?? null,
      })
      /* GL-06: a released finding on this line is declined with it. */
      await settleFindingsForLines(tx, {
        acceptedLineIds: [],
        declinedLineIds: [line.id],
        source: 'staff',
        actor: principal,
        decidedBy: principal.userId,
        request,
      })
      return declined
    })

    reply.code(201)
    return presentRow(declinedJobsDef(), principal, created as Record<string, unknown>)
  })
}

/** Line ids among `lineIds` that already carry an *active* (`status =
 *  'declined'`) tracking row — the same predicate the partial unique index
 *  enforces, read back before the insert so a duplicate is a clean skip or a
 *  friendly 409 rather than a raw constraint violation. */
async function activeDeclinedLineIds(tx: Tx, orgId: string, lineIds: readonly string[]): Promise<Set<string>> {
  if (lineIds.length === 0) return new Set()
  const rows = await tx
    .select({ estimateLineId: declinedJobs.estimateLineId })
    .from(declinedJobs)
    .where(
      and(
        eq(declinedJobs.orgId, orgId),
        eq(declinedJobs.status, 'declined'),
        isNull(declinedJobs.deletedAt),
        inArray(declinedJobs.estimateLineId, lineIds),
      ),
    )
  return new Set(rows.map((r) => r.estimateLineId).filter((v): v is string => v !== null))
}

type EstimateLineRow = typeof estimateLines.$inferSelect

async function insertDeclinedJob(
  tx: Tx,
  principal: Principal,
  request: FastifyRequest,
  input: {
    estimate: EstimateRow
    line: EstimateLineRow
    reasonCategory: string
    reasonNotes: string | null
    safetySeverity: string
    followUpDate: string | null
  },
): Promise<Record<string, unknown>> {
  const { estimate, line } = input
  const id = ulid()
  const [row] = await tx
    .insert(declinedJobs)
    .values({
      id,
      orgId: estimate.orgId,
      branchId: estimate.branchId,
      estimateId: estimate.id,
      estimateLineId: line.id,
      jobCardId: estimate.jobCardId ?? null,
      customerId: estimate.customerId ?? null,
      customerName: estimate.customerName,
      vehicleId: estimate.vehicleId ?? null,
      vehicleLabel: estimate.vehicleLabel,
      advisorId: principal.userId,
      description: line.description,
      reasonCategory: input.reasonCategory,
      reasonNotes: input.reasonNotes,
      safetySeverity: input.safetySeverity,
      valueHalalas: lineAmountHalalas({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas }),
      status: 'declined',
      followUpDate: input.followUpDate,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!row) throw notFound('Declined job')

  await writeAudit(tx, {
    actor: principal,
    action: 'decline',
    entity: 'declined_job',
    entityId: id,
    after: row,
    reason: input.reasonNotes,
    ...metaOf(request),
  })
  return row as Record<string, unknown>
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

/** The next `EST-NNNN` in the organization, from the org-wide
 *  `document_sequences` counter (never resets: the format carries no year).
 *  A branch-narrowed `count(*)` used to reissue another branch's code. */
async function nextEstimateCode(tx: Tx): Promise<string> {
  return nextDocumentCode(tx, 'EST', { yearly: false })
}
