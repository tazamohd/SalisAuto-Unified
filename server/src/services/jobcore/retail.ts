/** The retail payer: the customer at the counter pays for their own car.
 *
 *  - Work may start once the estimate's base version has no pending line.
 *  - Release adds no check of its own beyond job core's.
 *  - Extra work is a supplement the customer decides, like any other payer.
 *  - Release produces one B2C invoice draft of the billable lines.
 *  - A retail version never approves itself. */
import type { GateCheck, InvoiceDraft, LineType, PayerDecision } from '@salis/contract'
import { billableLineInputs, computeInvoiceTotals } from '@salis/contract/rules'
import { createSupplement, liveLinesOfJob } from './versions'
import { registerPayerStrategy, type PayerStrategy } from './payer-strategy'
import { jobCoreApplies } from './release-gate'

export const retailPayerStrategy: PayerStrategy = {
  payerType: 'retail',

  async canStartWork({ tx, job }): Promise<GateCheck[]> {
    /* A retail card that predates job core (no estimate version, no QC
     * round) starts work exactly as it did before 0171. */
    if (!(await jobCoreApplies(tx, job))) return []
    const lines = await liveLinesOfJob(tx, job.id)
    const pending = lines.filter((l) => !l.isRework && l.payerDecision === 'pending').length
    return [
      pending === 0
        ? { key: 'customer_decided', ok: true, blockingReason: null, blockingReasonAr: null }
        : {
            key: 'customer_decided',
            ok: false,
            blockingReason: `${pending} line(s) are waiting on the customer's decision.`,
            blockingReasonAr: `${pending} بند بانتظار قرار العميل.`,
          },
    ]
  },

  async releaseChecks(): Promise<GateCheck[]> {
    return []
  },

  onExtraWork({ tx, principal, meta }, input) {
    return createSupplement(tx, principal, { estimateId: input.estimateId, lines: input.lines, note: input.note ?? null }, meta)
  },

  async invoicesOnRelease({ tx, job }): Promise<InvoiceDraft[]> {
    const lines = await liveLinesOfJob(tx, job.id)
    const billable = billableLineInputs(
      lines.map((l) => ({
        row: l,
        qty: Number(l.qty),
        unitHalalas: l.unitPriceHalalas,
        decision: l.payerDecision as PayerDecision,
        approvedHalalas: l.approvedHalalas ?? null,
        rework: l.isRework,
      })),
    )
    if (billable.length === 0) return []
    const totals = computeInvoiceTotals(billable.map((b) => b.input))
    return [
      {
        kind: 'b2c',
        payerPartnerId: null,
        lines: billable.map(({ line, input }) => ({
          description: line.row.description,
          descriptionAr: line.row.descriptionAr ?? null,
          type: (line.row.lineType ?? line.row.kind) as LineType,
          qty: input.qty,
          unitHalalas: input.unitPriceHalalas,
          partSku: line.row.partSku ?? null,
          sourceLineId: line.row.id,
        })),
        totals: { subtotalHalalas: totals.subtotalHalalas, vatHalalas: totals.taxHalalas, totalHalalas: totals.totalHalalas },
      },
    ]
  },

  async autoApproval() {
    return null
  },
}

registerPayerStrategy(retailPayerStrategy)
