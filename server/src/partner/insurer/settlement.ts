/** What the insurer owes each workshop, derived and never typed.
 *
 *  For every APPROVED review: the amount it decided to pay (frozen on the
 *  review at the decision), set against the total of the invoice the workshop
 *  linked to the repair case. They agree → `ready`. They differ → `mismatch`,
 *  and the difference is shown to a person; nothing is paid or adjusted
 *  automatically. No usable invoice → `no_invoice`. In a batch → `batched`,
 *  and `paid` once someone recorded the transfer.
 *
 *  Only invoices the workshop has issued and not yet settled count
 *  (`unpaid`, `partial`, `overdue`): a draft, a rejected or cancelled one is
 *  not something to pay. */
import { and, eq, isNull } from 'drizzle-orm'
import type { InsurerSettlementItem } from '@salis/contract'
import { insurerBatchItems, insurerClaimReviews, invoices, organizations, repairCases } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import type { PartnerContext } from '../context'

const PAYABLE_INVOICE_STATUSES = ['unpaid', 'partial', 'overdue']

/** The contract item plus the invoice it was matched against, which a batch
 *  needs and a screen does not. */
export type SettlementRow = InsurerSettlementItem & { invoiceId: string | null }

export async function settlementItems(tx: Tx, ctx: PartnerContext): Promise<SettlementRow[]> {
  const rows = await tx
    .select({
      review: insurerClaimReviews,
      claimRef: repairCases.claimRef,
      caseNumber: repairCases.caseNumber,
      invoiceId: repairCases.insurerInvoiceId,
      invoiceTotal: invoices.totalHalalas,
      invoiceStatus: invoices.status,
      batchId: insurerBatchItems.batchId,
      paidAt: insurerBatchItems.paidAt,
      workshopName: organizations.name,
    })
    .from(insurerClaimReviews)
    .innerJoin(repairCases, eq(repairCases.id, insurerClaimReviews.repairCaseId))
    .leftJoin(invoices, and(eq(invoices.id, repairCases.insurerInvoiceId), isNull(invoices.deletedAt)))
    .leftJoin(insurerBatchItems, and(eq(insurerBatchItems.reviewId, insurerClaimReviews.id), isNull(insurerBatchItems.deletedAt)))
    .leftJoin(organizations, eq(organizations.id, insurerClaimReviews.orgId))
    .where(
      and(
        eq(insurerClaimReviews.insurerPartnerId, ctx.partnerOrgId),
        eq(insurerClaimReviews.status, 'approved'),
        isNull(insurerClaimReviews.deletedAt),
        isNull(repairCases.deletedAt),
      ),
    )

  return rows.map((r): SettlementRow => {
    const payable = r.review.payableHalalas ?? 0
    const usable = r.invoiceTotal !== null && r.invoiceStatus !== null && PAYABLE_INVOICE_STATUSES.includes(r.invoiceStatus)
    const difference = usable ? (r.invoiceTotal as number) - payable : null
    let state: InsurerSettlementItem['state']
    if (r.batchId) state = r.paidAt ? 'paid' : 'batched'
    else if (!usable) state = 'no_invoice'
    else state = difference === 0 ? 'ready' : 'mismatch'
    return {
      reviewId: r.review.id,
      claimRef: r.claimRef,
      caseNumber: r.caseNumber,
      workshopOrgId: r.review.orgId,
      workshopName: r.workshopName ?? '',
      payableHalalas: payable,
      invoiceTotalHalalas: usable ? r.invoiceTotal : null,
      differenceHalalas: difference,
      state,
      batchId: r.batchId,
      invoiceId: usable ? r.invoiceId : null,
    }
  })
}
