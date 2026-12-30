/** The insurance payer (C6, HANDOFF §6).
 *
 *  - Repair starts only with the insurer's authorization issued AND the
 *    policyholder's deductible paid (`insuranceRepairChecks`).
 *  - Release adds nothing beyond job core's gate.
 *  - Extra work is a supplement the insurer decides again.
 *  - Release produces two drafts: the insurer's B2B invoice (the approved
 *    lines, the deductible's net as an invoice discount) and the
 *    policyholder's B2C deductible invoice (`insuranceInvoiceSplit`). Rework
 *    is never billed to either.
 *  - An insurer version never approves itself. */
import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import { INSURANCE_FLOW_MESSAGES, type GateCheck, type InvoiceDraft } from '@salis/contract'
import { insuranceInvoiceSplit, insuranceRepairChecks } from '@salis/contract/rules'
import { insuranceClaims } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { ApiError } from '../../http/errors'
import { billableDraftLines } from '../jobcore/billable'
import { registerPayerStrategy, type PayerStrategy } from '../jobcore/payer-strategy'
import { createSupplement } from '../jobcore/versions'

export type ClaimRow = typeof insuranceClaims.$inferSelect

export async function claimOfJob(tx: Tx, jobCardId: string, forUpdate = false): Promise<ClaimRow | null> {
  const q = tx
    .select()
    .from(insuranceClaims)
    .where(and(eq(insuranceClaims.jobCardId, jobCardId), isNull(insuranceClaims.deletedAt)))
    /* The payer's claim before any other linked to the card: the claims
     * screen may link several, and only this one decides the repair. */
    .orderBy(sql`${insuranceClaims.payerPartnerId} is null`, asc(insuranceClaims.createdAt), asc(insuranceClaims.id))
    .limit(1)
  const [row] = forUpdate ? await q.for('update') : await q
  return row ?? null
}

export const insurancePayerStrategy: PayerStrategy = {
  payerType: 'insurance',

  async canStartWork({ tx, job }): Promise<GateCheck[]> {
    const claim = await claimOfJob(tx, job.id)
    return insuranceRepairChecks({
      authorized: Boolean(claim?.authorizationId),
      deductibleHalalas: claim?.customerContributionHalalas ?? 0,
      deductiblePaid: Boolean(claim?.deductiblePaidAt),
    })
  },

  async releaseChecks(): Promise<GateCheck[]> {
    return []
  },

  onExtraWork({ tx, principal, meta }, input) {
    return createSupplement(tx, principal, { estimateId: input.estimateId, lines: input.lines, note: input.note ?? null }, meta)
  },

  async invoicesOnRelease({ tx, job }): Promise<InvoiceDraft[]> {
    const claim = await claimOfJob(tx, job.id)
    const lines = await billableDraftLines(tx, job.id)
    if (!claim || !claim.payerPartnerId || lines.length === 0) return []
    const deductible = claim.customerContributionHalalas
    const split = insuranceInvoiceSplit(
      lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitHalalas })),
      deductible,
    )
    if (!split) {
      const m = INSURANCE_FLOW_MESSAGES.deductibleNotInvoiceable
      throw new ApiError('rule_violated', m.en, { field: 'deductibleHalalas', messages: { en: m.en, ar: m.ar } })
    }
    const drafts: InvoiceDraft[] = []
    if (split.insurer) {
      drafts.push({
        kind: 'b2b',
        payerPartnerId: claim.payerPartnerId,
        lines,
        discountHalalas: split.insurer.discountHalalas,
        totals: { subtotalHalalas: split.insurer.subtotalHalalas, vatHalalas: split.insurer.vatHalalas, totalHalalas: split.insurer.totalHalalas },
      })
    }
    if (split.customer) {
      drafts.push({
        kind: 'b2c',
        payerPartnerId: null,
        /* Beside the insurer's invoice for the same card, never instead of one. */
        ...(split.insurer ? { share: 'deductible' as const } : {}),
        lines: [
          {
            description: `Deductible — insurance claim ${claim.claimNumber}`,
            descriptionAr: `نسبة التحمل — مطالبة التأمين ${claim.claimNumber}`,
            type: 'labour',
            qty: 1,
            unitHalalas: split.customer.subtotalHalalas,
            partSku: null,
            sourceLineId: claim.id,
          },
        ],
        discountHalalas: 0,
        totals: { subtotalHalalas: split.customer.subtotalHalalas, vatHalalas: split.customer.vatHalalas, totalHalalas: split.customer.totalHalalas },
      })
    }
    return drafts
  },

  async autoApproval() {
    return null
  },
}

registerPayerStrategy(insurancePayerStrategy)
