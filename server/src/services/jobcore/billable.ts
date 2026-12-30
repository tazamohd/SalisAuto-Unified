/** A job card's billable lines as invoice-draft lines, the way every payer
 *  strategy bills them: approved lines in full, adjusted lines at the
 *  approved amount, rejected, pending and rework lines never, and never a part
 *  that was returned. */
import type { InvoiceDraftLine, LineType, PayerDecision } from '@salis/contract'
import { billableLineInputs } from '@salis/contract/rules'
import type { Tx } from '../../db/tenant'
import { returnedPartLineIds } from './returned-parts'
import { liveLinesOfJob } from './versions'

export async function billableDraftLines(tx: Tx, jobCardId: string): Promise<InvoiceDraftLine[]> {
  const live = await liveLinesOfJob(tx, jobCardId)
  const returned = await returnedPartLineIds(tx, live.map((l) => l.id))
  const lines = live.filter((l) => !returned.has(l.id))
  return billableLineInputs(
    lines.map((l) => ({
      row: l,
      qty: Number(l.qty),
      unitHalalas: l.unitPriceHalalas,
      decision: l.payerDecision as PayerDecision,
      approvedHalalas: l.approvedHalalas ?? null,
      rework: l.isRework,
    })),
  ).map(({ line, input }) => ({
    description: line.row.description,
    descriptionAr: line.row.descriptionAr ?? null,
    type: (line.row.lineType ?? line.row.kind) as LineType,
    qty: input.qty,
    unitHalalas: input.unitPriceHalalas,
    partSku: line.row.partSku ?? null,
    sourceLineId: line.row.id,
  }))
}
