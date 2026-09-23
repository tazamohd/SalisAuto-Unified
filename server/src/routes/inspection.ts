/** Inspection findings: the recorded verdicts behind a job card's estimate.
 *
 *  Findings are a sub-resource of the job card, reached through the job's own
 *  path so the job's visibility decides the findings' visibility — an
 *  own-scoped technician who cannot see a job card cannot read or re-record
 *  its findings either, because the job resolves first under their RLS
 *  context. That is also why there is no generic `inspection_findings`
 *  collection: a collection route would read the rows directly and bypass the
 *  job-scoped narrowing `job_cards` carries.
 *
 *  Submitting replaces the whole checklist in one transaction — re-recording
 *  (a job sent back to inspection) must never leave two verdicts for the same
 *  item. Once work has started the record is history: the route refuses
 *  while the job is past its estimate stage, because rewriting what an
 *  estimate was priced from after the fact is exactly the tampering the
 *  stage machine exists to prevent. */
import { and, asc, count, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { inspectionFindingsBody } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { inspectionFindings } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { loadJob } from './workshop'
import type { RouteDeps } from './collections'

/** The stages whose findings may still be (re-)recorded. `checkin` is allowed
 *  because recording early harms nothing; everything from `repair` on is the
 *  work the findings priced. */
const RECORDABLE_STAGES: readonly string[] = ['checkin', 'inspection', 'estimate']

export function registerInspectionRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/jobs/:id/findings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      /* The job resolves first, under the caller's own RLS context: another
       * organization's id is a 404 here, and an own-scoped technician's
       * stranger-job is too, before a single finding is read. */
      const job = await loadJob(tx, id)
      const rows = await tx
        .select()
        .from(inspectionFindings)
        .where(
          and(eq(inspectionFindings.jobCardId, job.id), isNull(inspectionFindings.deletedAt)),
        )
        .orderBy(asc(inspectionFindings.createdAt), asc(inspectionFindings.id))
      return { rows }
    })
  })

  app.post('/jobs/:id/findings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const parsed = inspectionFindingsBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid findings.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const job = await loadJob(tx, id, { forUpdate: true })
      if (!RECORDABLE_STAGES.includes(job.stage)) {
        throw ruleViolated(
          'Findings cannot be re-recorded once work has started on this job card.',
          'to',
        )
      }

      const [{ value: previous }] = await tx
        .select({ value: count() })
        .from(inspectionFindings)
        .where(eq(inspectionFindings.jobCardId, job.id))

      /* Line-item semantics, like estimate lines: a re-submit replaces the
       * earlier rows rather than merging with them, in the same transaction,
       * so the record always reads as one inspection. */
      await tx.delete(inspectionFindings).where(eq(inspectionFindings.jobCardId, job.id))
      const inserted = await tx
        .insert(inspectionFindings)
        .values(
          parsed.data.findings.map((finding) => ({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            jobCardId: job.id,
            system: finding.system,
            item: finding.item,
            verdict: finding.verdict,
            note: finding.note ?? null,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })),
        )
        .returning()

      const failures = inserted.filter((row) => row.verdict === 'fail').length
      await writeAudit(tx, {
        actor: principal,
        action: 'record',
        entity: 'job_card',
        entityId: job.id,
        before: { findings: previous },
        after: { findings: inserted.length, failures },
        reason: `inspection ${inserted.length} findings, ${failures} fail`,
        ...metaOf(request),
      })
      return { rows: inserted }
    })
  })
}
