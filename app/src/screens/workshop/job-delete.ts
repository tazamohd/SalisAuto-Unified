import { rules } from '@contract'

/** Whether cancelling is offered: the shared rule's stages. The server also
 *  refuses a card with money, issued parts or a running timer on it. */
export function jobCancellable(job: { st?: string; stage?: string }): boolean {
  return (
    (job.st === 'pending' || job.st === 'in_progress') &&
    (rules.JOB_CANCELLABLE_STAGES as readonly string[]).includes(job.stage ?? 'checkin')
  )
}

/** Whether Delete is offered on this card. A card that has passed QC
 *  (delivery, invoiced, closed) is the record of finished work and the server
 *  refuses to delete it; the shared rule keeps the screen from offering what
 *  the server would refuse.
 *
 *  Its own module rather than `stages.ts`, which the public waiting-room board
 *  imports: `@contract` is the whole zod package, and that board should not
 *  carry it for a rule it never uses. */
export function jobDeletable(job: { st?: string; stage?: string }): boolean {
  return rules.checkJobDeletable({ stage: job.stage ?? '', status: job.st ?? '' }) === null
}
