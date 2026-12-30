/** The retail payer: the customer at the counter pays for their own car.
 *
 *  - Work may start once the estimate's base version has no pending line.
 *  - Release adds no check of its own beyond job core's.
 *  - Extra work is a supplement the customer decides, like any other payer.
 *  - Release produces one B2C invoice draft of the billable lines.
 *  - A retail version never approves itself. */
import type { GateCheck, InvoiceDraft } from '@salis/contract'
import { computeInvoiceTotals } from '@salis/contract/rules'
import { billableDraftLines } from './billable'
import { createSupplement, liveLinesOfJob } from './versions'
import { registerPayerStrategy, type PayerStrategy } from './payer-strategy'
import { jobCoreApplies } from './release-gate'

export const retailPayerStrategy: PayerStrategy = {
  payerType: 'retail',

  async canStartWork({ tx, job }): Promise<GateCheck[]> {
    /* A retail card that predates job core (no estimate version, no QC
     * round) starts work exactly as it did before 0228. */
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
    const lines = await billableDraftLines(tx, job.id)
    if (lines.length === 0) return []
    const totals = computeInvoiceTotals(lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitHalalas })))
    return [
      {
        kind: 'b2c',
        payerPartnerId: null,
        lines,
        totals: { subtotalHalalas: totals.subtotalHalalas, vatHalalas: totals.taxHalalas, totalHalalas: totals.totalHalalas },
      },
    ]
  },

  async autoApproval() {
    return null
  },
}

registerPayerStrategy(retailPayerStrategy)
