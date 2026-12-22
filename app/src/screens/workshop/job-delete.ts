import { rules } from '@contract'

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
