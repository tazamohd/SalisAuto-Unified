/** The customer's answer on released inspection findings (GL-06).
 *
 *  A finding reaches the customer only as an estimate line: the advisor's
 *  release (`POST /inspection-findings/:id/advisor-release`) appends one line
 *  at the advisor's price and wording, and links the finding to it. The
 *  customer then answers through the estimate's own approval paths — the
 *  public link (`routes/public-approval.ts`), the signed-in OTP signature
 *  (`routes/estimate-otp.ts`) and the staff-recorded rejection or per-line
 *  decline (`routes/estimates.ts`). Each of those already writes the
 *  `declined_jobs` row for a declined line; this module only carries the
 *  same answer back onto the findings behind those lines, with the time and,
 *  where there is one, the signed-in actor.
 *
 *  Only `advisor_released` findings move: the `review_status` predicate in
 *  the UPDATE is the transition table's single legal edge into either
 *  customer state, so a finding the advisor has not released is never
 *  touched, and one already answered is never answered twice. */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { FastifyRequest } from 'fastify'
import type { InspectionFindingDecisionSource } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { inspectionFindings } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { metaOf } from '../http/context'

export interface FindingDecisionInput {
  /** Lines the customer said yes to. */
  acceptedLineIds: readonly string[]
  /** Lines the customer said no to. */
  declinedLineIds: readonly string[]
  source: InspectionFindingDecisionSource
  /** The audit actor. */
  actor: Principal
  /** The signed-in user who recorded the answer; null on the public link. */
  decidedBy: string | null
  request: FastifyRequest
}

export async function settleFindingsForLines(tx: Tx, input: FindingDecisionInput): Promise<void> {
  await settle(tx, input, input.acceptedLineIds, 'customer_approved')
  await settle(tx, input, input.declinedLineIds, 'customer_declined')
}

async function settle(
  tx: Tx,
  input: FindingDecisionInput,
  lineIds: readonly string[],
  outcome: 'customer_approved' | 'customer_declined',
): Promise<void> {
  if (lineIds.length === 0) return
  const decidedAt = new Date()
  const rows = await tx
    .update(inspectionFindings)
    .set({
      reviewStatus: outcome,
      customerDecidedAt: decidedAt,
      customerDecidedBy: input.decidedBy,
      customerDecisionSource: input.source,
      updatedBy: input.decidedBy,
    })
    .where(
      and(
        inArray(inspectionFindings.estimateLineId, [...lineIds]),
        eq(inspectionFindings.reviewStatus, 'advisor_released'),
        isNull(inspectionFindings.deletedAt),
      ),
    )
    .returning({ id: inspectionFindings.id, estimateLineId: inspectionFindings.estimateLineId })

  for (const row of rows) {
    await writeAudit(tx, {
      actor: input.actor,
      action: 'command',
      entity: 'inspection_finding',
      entityId: row.id,
      before: { reviewStatus: 'advisor_released' },
      after: {
        reviewStatus: outcome,
        estimateLineId: row.estimateLineId,
        customerDecisionSource: input.source,
        customerDecidedAt: decidedAt.toISOString(),
      },
      ...metaOf(input.request),
    })
  }
}
