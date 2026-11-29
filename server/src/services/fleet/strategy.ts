/** The fleet payer (C5, HANDOFF §5; owner decisions #06, #15).
 *
 *  - Work may start once the walk-in is confirmed by the fleet and no line
 *    of the job's live versions waits on the fleet's decision.
 *  - Release adds nothing here: the fleet's credit, hold, overdue and
 *    pickup-code checks are the gate pass's (`services/fleet/release.ts`),
 *    because they depend on the invoice the release raises and on who is at
 *    the desk.
 *  - Extra work is a supplement the fleet decides again; it never
 *    auto-approves (`shouldAutoApprove`).
 *  - Release produces one B2B invoice draft to the fleet's partner.
 *  - Auto-approval: only when the fleet manager turned it on with a limit
 *    (incl. VAT), recorded against the manager who set it. Off by default. */
import { and, eq, isNull } from 'drizzle-orm'
import { FLEET_FLOW_MESSAGES, type GateCheck, type InvoiceDraft } from '@salis/contract'
import { computeInvoiceTotals } from '@salis/contract/rules'
import { fleetJobDetails, fleets } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { billableDraftLines } from '../jobcore/billable'
import { registerPayerStrategy, type PayerStrategy } from '../jobcore/payer-strategy'
import { createSupplement, liveLinesOfJob } from '../jobcore/versions'

export async function walkInStatusOf(tx: Tx, jobCardId: string): Promise<string | null> {
  const [row] = await tx
    .select({ status: fleetJobDetails.walkInStatus })
    .from(fleetJobDetails)
    .where(and(eq(fleetJobDetails.jobCardId, jobCardId), isNull(fleetJobDetails.deletedAt)))
    .limit(1)
  return row?.status ?? null
}

export const fleetPayerStrategy: PayerStrategy = {
  payerType: 'fleet',

  async canStartWork({ tx, job }): Promise<GateCheck[]> {
    const checks: GateCheck[] = []
    const walkIn = await walkInStatusOf(tx, job.id)
    const m = FLEET_FLOW_MESSAGES.awaitingFleetConfirmation
    checks.push(
      walkIn === 'awaiting_fleet_confirmation'
        ? { key: 'fleet_walk_in', ok: false, blockingReason: m.en, blockingReasonAr: m.ar }
        : { key: 'fleet_walk_in', ok: true, blockingReason: null, blockingReasonAr: null },
    )
    const lines = await liveLinesOfJob(tx, job.id)
    const pending = lines.filter((l) => !l.isRework && l.payerDecision === 'pending').length
    checks.push(
      pending === 0
        ? { key: 'fleet_decided', ok: true, blockingReason: null, blockingReasonAr: null }
        : {
            key: 'fleet_decided',
            ok: false,
            blockingReason: `${pending} line(s) are waiting on the fleet's decision.`,
            blockingReasonAr: `${pending} بند بانتظار قرار الأسطول.`,
          },
    )
    return checks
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
        kind: 'b2b',
        payerPartnerId: job.payerPartnerId ?? null,
        lines,
        discountHalalas: 0,
        totals: { subtotalHalalas: totals.subtotalHalalas, vatHalalas: totals.taxHalalas, totalHalalas: totals.totalHalalas },
      },
    ]
  },

  async autoApproval({ tx, job }) {
    if (!job.payerPartnerId) return null
    const [fleet] = await tx
      .select({ enabled: fleets.autoApprovalEnabled, limit: fleets.autoApprovalLimitHalalas, setBy: fleets.autoApprovalSetBy })
      .from(fleets)
      .where(and(eq(fleets.partnerId, job.payerPartnerId), isNull(fleets.deletedAt)))
      .limit(1)
    if (!fleet || !fleet.enabled || !fleet.setBy || fleet.limit === null) return null
    return { userId: fleet.setBy, limitHalalas: fleet.limit }
  },
}

registerPayerStrategy(fleetPayerStrategy)
