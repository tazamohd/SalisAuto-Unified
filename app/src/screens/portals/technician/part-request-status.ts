import type { PartRequest } from '@/data/repository'

/** How a technician part request's state reads (GL-05), shared by the
 *  technician's Parts screen and the staff panel on Inventory Management so
 *  the two never describe one request differently.
 *
 *  The badge keys are the design's status pills (`ST_BADGE`), so a request
 *  reads in the same blue/orange as every other workflow: waiting and declined
 *  are orange, approved and issued are blue. The labels are `t()` keys. */
export const PART_REQUEST_BADGE: Record<PartRequest['status'], string> = {
  requested: 'pending',
  approved: 'assigned',
  declined: 'cancelled',
  issued: 'completed',
}

export const PART_REQUEST_LABEL: Record<PartRequest['status'], string> = {
  requested: 'Awaiting approval',
  approved: 'Approved — awaiting issue',
  declined: 'Declined',
  issued: 'Issued',
}
