/** The approved work on a job card, line by line (workshop flow phase 4).
 *
 *    GET   /jobs/:id/work-lines                  jobcards:v  the approved lines and which are done
 *    POST  /jobs/:id/work-lines/:lineId/done     jobcards:e  mark a line done (at repair)
 *    POST  /jobs/:id/work-lines/:lineId/undone   jobcards:e  take it back (at repair)
 *
 *  "Approved work" is read, never copied: the live lines of every estimate on
 *  the card the shop approved. A line the customer declined was soft-deleted by
 *  their signature and is not asked for. `approvedWorkLines` is also what the
 *  repair → qc gate counts (D-216), so the checklist and the gate agree.
 *
 *  Prices are not returned: the technician needs the work, not the bill, and
 *  the technician role does not hold `invoices:v`. Under a technician's scope,
 *  RLS (`job_cards.r_own`, and 0143's `r_own`) limits all of it to their own
 *  cards; another card reads as not found.
 */
import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import { jobWorkLineDone, type JobWorkLine } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { estimateLines, estimates, jobCards, jobLineProgress } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

/** The live lines of the card's approved estimates, each with its live
 *  progress row if any. */
export async function approvedWorkLines(tx: Tx, jobCardId: string): Promise<JobWorkLine[]> {
  const rows = await tx
    .select({
      lineId: estimateLines.id,
      estimateId: estimates.id,
      estimateCode: estimates.code,
      description: estimateLines.description,
      descriptionAr: estimateLines.descriptionAr,
      kind: estimateLines.kind,
      qty: estimateLines.qty,
      doneAt: jobLineProgress.doneAt,
      doneBy: jobLineProgress.doneBy,
      note: jobLineProgress.note,
    })
    .from(estimateLines)
    .innerJoin(estimates, eq(estimates.id, estimateLines.estimateId))
    .leftJoin(
      jobLineProgress,
      and(eq(jobLineProgress.estimateLineId, estimateLines.id), isNull(jobLineProgress.deletedAt)),
    )
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        isNull(estimates.deletedAt),
        isNull(estimateLines.deletedAt),
        /* Job core (0171): a line on a version is work once its payer approved
         * it (in full or adjusted) or it is rework, and its version is live; a
         * pending supplement line waits and a rejected one is not done. A line
         * with no version is the legacy shape and follows its estimate. */
        sql`(
          (${estimateLines.versionId} is null and ${estimates.status} = 'approved')
          or (
            ${estimateLines.versionId} is not null
            and (${estimateLines.payerDecision} in ('approved','adjusted') or ${estimateLines.isRework})
            and exists (select 1 from estimate_versions v
                         where v.id = ${estimateLines.versionId} and v.status <> 'superseded' and v.deleted_at is null)
          )
        )`,
      ),
    )
    .orderBy(asc(estimates.createdAt), asc(estimateLines.sort))
  return rows.map((row) => ({
    lineId: row.lineId,
    estimateId: row.estimateId,
    estimateCode: row.estimateCode,
    description: row.description,
    descriptionAr: row.descriptionAr ?? null,
    kind: row.kind === 'labour' ? 'labour' : 'part',
    qty: Number(row.qty),
    done: row.doneAt !== null,
    doneAt: row.doneAt ? new Date(row.doneAt).toISOString() : null,
    doneBy: row.doneBy ?? null,
    note: row.note ?? null,
  }))
}

/** The job card by ULID or code, under the caller's RLS. Local rather than
 *  `workshop.ts`'s `loadJob`, because `stage-gates.ts` imports this module and
 *  `workshop.ts` imports `stage-gates.ts`. */
async function loadJob(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}) {
  const base = tx
    .select()
    .from(jobCards)
    .where(and(isNull(jobCards.deletedAt), sql`(${jobCards.id} = ${ref} or ${jobCards.code} = ${ref})`))
    .limit(1)
  const [row] = options.forUpdate ? await base.for('update') : await base
  if (!row) throw notFound('Job card')
  return row
}

export function registerJobWorkLineRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/jobs/:id/work-lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const job = await loadJob(tx, id)
      return { jobCardId: job.id, stage: job.stage, rows: await approvedWorkLines(tx, job.id) }
    })
  })

  /** Marks or unmarks one line, only while the card is at repair: before it
   *  the work has not started, after it quality control owns the car. */
  async function setDone(request: FastifyRequest, done: boolean) {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id, lineId } = request.params as { id: string; lineId: string }
    const body = jobWorkLineDone.safeParse(request.body ?? {})
    if (!body.success) throw badRequest(body.error.issues[0]?.message ?? 'Invalid note.', 'note')

    return withTenant(deps.db, principal, async (tx) => {
      const job = await loadJob(tx, id, { forUpdate: true })
      if (job.stage !== 'repair') {
        throw ruleViolated(`Job card ${job.code} is at ${job.stage}; lines are marked done during repair.`, 'stage')
      }
      const line = (await approvedWorkLines(tx, job.id)).find((row) => row.lineId === lineId)
      if (!line) throw notFound('Approved line on this job card')

      if (done && !line.done) {
        const row = {
          id: ulid(),
          orgId: principal.orgId,
          branchId: job.branchId,
          jobCardId: job.id,
          estimateLineId: line.lineId,
          doneBy: principal.userId,
          note: body.data.note ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        }
        await tx.insert(jobLineProgress).values(row)
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'job_line_progress',
          entityId: row.id,
          after: { jobCardId: job.id, estimateLineId: line.lineId, note: row.note },
          ...metaOf(request),
        })
      } else if (!done && line.done) {
        const [undone] = await tx
          .update(jobLineProgress)
          .set({ deletedAt: new Date(), updatedBy: principal.userId })
          .where(
            and(
              eq(jobLineProgress.estimateLineId, line.lineId),
              eq(jobLineProgress.jobCardId, job.id),
              isNull(jobLineProgress.deletedAt),
            ),
          )
          .returning({ id: jobLineProgress.id })
        if (undone) {
          await writeAudit(tx, {
            actor: principal,
            action: 'delete',
            entity: 'job_line_progress',
            entityId: undone.id,
            before: { jobCardId: job.id, estimateLineId: line.lineId, doneAt: line.doneAt, doneBy: line.doneBy },
            ...metaOf(request),
          })
        }
      }
      /* Idempotent either way: marking a done line done, or an open line
       * undone, changes nothing and answers with the current state. */
      return { jobCardId: job.id, stage: job.stage, rows: await approvedWorkLines(tx, job.id) }
    })
  }

  app.post('/jobs/:id/work-lines/:lineId/done', (request) => setDone(request, true))
  app.post('/jobs/:id/work-lines/:lineId/undone', (request) => setDone(request, false))
}
