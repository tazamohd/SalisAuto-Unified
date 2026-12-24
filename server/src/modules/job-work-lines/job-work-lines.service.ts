/** Job work lines rules: the approved lines on a card and which are done,
 *  and marking one done or taking it back — only while the card is at
 *  repair, idempotently, with an audit row for each real change.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route). The approved lines are `approvedWorkLines` from the stage-gates
 *  module (the same list the repair → qc gate counts), the job card is
 *  `loadJob` from the workshop module, and the progress writes live in
 *  `job-work-lines.repository.ts`. The route has already checked the
 *  `jobcards` grant and the note before any of this runs; the "why" is
 *  written at the top of `routes/job-work-lines.ts`.
 */
import { ulid } from 'ulid'
import type { JobDeclinedWork, JobWorkLines } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound, ruleViolated } from '../../http/errors'
import { approvedWorkLines } from '../stage-gates/stage-gates.service'
import { loadJob } from '../workshop/workshop.service'
import * as repo from './job-work-lines.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const sameWork = (text: string) => text.trim().toLocaleLowerCase()

/** What the customer turned down and has not approved since, each work named
 *  once however often it was refused. A line staff declined stays on its
 *  estimate, so it can be approved work and declined work at once: both are
 *  said, because the technician has to ask before fitting it. */
async function declinedWork(tx: Tx, jobCardId: string): Promise<JobDeclinedWork[]> {
  const declined = new Map<string, JobDeclinedWork>()
  for (const row of await repo.listDeclinedWork(tx, jobCardId)) {
    const work = sameWork(row.description)
    if (!declined.has(work)) {
      declined.set(work, { id: row.id, description: row.description, descriptionAr: row.descriptionAr ?? null })
    }
  }
  return [...declined.values()]
}

async function readCard(tx: Tx, job: { id: string; stage: string }): Promise<JobWorkLines> {
  return {
    jobCardId: job.id,
    stage: job.stage,
    rows: await approvedWorkLines(tx, job.id),
    declined: await declinedWork(tx, job.id),
    loggedMinutes: await repo.sumLoggedMinutes(tx, job.id),
  }
}

/** The approved lines on a card, by ULID or code, under the caller's RLS,
 *  with the card's stage; each line says whether it is done. Beside them, the
 *  work the customer declined and the time already logged. */
export async function workLinesOnCard(
  tx: Tx,
  ref: string,
): Promise<JobWorkLines> {
  return readCard(tx, await loadJob(tx, ref))
}

/** Marks or unmarks one line, only while the card is at repair: before it
 *  the work has not started, after it quality control owns the car. */
export async function setWorkLineDone(
  tx: Tx,
  principal: Principal,
  ref: string,
  lineId: string,
  done: boolean,
  note: string | undefined,
  meta: AuditMeta = {},
): Promise<JobWorkLines> {
  const job = await loadJob(tx, ref, { forUpdate: true })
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
      note: note ?? null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    }
    await repo.insertLineProgress(tx, row)
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'job_line_progress',
      entityId: row.id,
      after: { jobCardId: job.id, estimateLineId: line.lineId, note: row.note },
      ...meta,
    })
  } else if (!done && line.done) {
    const undone = await repo.softDeleteLineProgress(tx, job.id, line.lineId, principal.userId)
    if (undone) {
      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: 'job_line_progress',
        entityId: undone.id,
        before: { jobCardId: job.id, estimateLineId: line.lineId, doneAt: line.doneAt, doneBy: line.doneBy },
        ...meta,
      })
    }
  }
  /* Idempotent either way: marking a done line done, or an open line
   * undone, changes nothing and answers with the current state. */
  return readCard(tx, job)
}
