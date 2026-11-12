/** Whether a customer may take its vehicle on account (finance F1-07, D1).
 *
 *  A corporate, insurer or fleet partner settles its invoices later, so the
 *  gate pass may be issued while they are open on its receivable — as long as
 *  what is open stays within its credit limit, when one is set. What is open
 *  is the sum of the residuals of the partner's posted receivable lines
 *  (`journal_line_reconcile_state`), so a payment registered on account
 *  (matched or not) lowers it at once.
 */
import { and, eq, isNotNull, isNull, notInArray, or, sql } from 'drizzle-orm'
import { isCorporateCustomerKind } from '@salis/contract'
import { chartOfAccounts, invoices, journalEntries, journalLineReconcileState, journalLines, partners } from '../db/schema'
import type { Tx } from '../db/tenant'

export interface OnAccountStanding {
  eligible: boolean
  creditLimitHalalas: number | null
  openReceivableHalalas: number
  exceeded: boolean
  partnerName: string | null
  partnerNameAr: string | null
}

const NOT_ELIGIBLE: OnAccountStanding = {
  eligible: false,
  creditLimitHalalas: null,
  openReceivableHalalas: 0,
  exceeded: false,
  partnerName: null,
  partnerNameAr: null,
}

/** The on-account standing of a customer, by its `customers` id.
 *
 *  With `jobCardId`, every open invoice of that job card must be billed to
 *  this customer: an invoice billed to nobody (or to someone else) is not on
 *  the partner's receivable, so its credit limit says nothing about it and the
 *  vehicle waits for that invoice's payment. */
export async function onAccountStanding(
  tx: Tx,
  orgId: string,
  customerId: string | null,
  options: { jobCardId?: string; ledgerTx?: Tx } = {},
): Promise<OnAccountStanding> {
  if (!customerId) return NOT_ELIGIBLE
  if (options.jobCardId) {
    const [offAccount] = await tx
      .select({ n: sql<string>`count(*)` })
      .from(invoices)
      .where(
        and(
          eq(invoices.orgId, orgId),
          eq(invoices.jobCardId, options.jobCardId),
          isNotNull(invoices.issuedAt),
          isNull(invoices.deletedAt),
          notInArray(invoices.status, ['paid', 'draft', 'cancelled', 'credited']),
          sql`${invoices.customerId} is distinct from ${customerId}`,
        ),
      )
    if (Number(offAccount?.n ?? 0) > 0) return NOT_ELIGIBLE
  }
  const [partner] = await tx
    .select({
      id: partners.id,
      kind: partners.customerKind,
      limit: partners.creditLimitHalalas,
      name: partners.name,
      nameAr: partners.nameAr,
    })
    .from(partners)
    .where(and(eq(partners.orgId, orgId), eq(partners.customerId, customerId), isNull(partners.deletedAt)))
    .limit(1)
  if (!partner || !isCorporateCustomerKind(partner.kind)) {
    return { ...NOT_ELIGIBLE, partnerName: partner?.name ?? null, partnerNameAr: partner?.nameAr ?? null }
  }
  /* The credit limit is the organization's: what is open on the partner's
   * receivable counts across every branch, however narrow the asker's own
   * scope. The caller passes `ledgerTx`, opened org-wide, for this read only —
   * `r_branch` stays as it is. */
  const [open] = await (options.ledgerTx ?? tx)
    .select({ total: sql<string | null>`coalesce(sum(${journalLineReconcileState.amountResidualHalalas}), 0)` })
    .from(journalLineReconcileState)
    .innerJoin(
      journalLines,
      and(eq(journalLines.orgId, journalLineReconcileState.orgId), eq(journalLines.id, journalLineReconcileState.journalLineId)),
    )
    .innerJoin(
      journalEntries,
      and(eq(journalEntries.orgId, journalLines.orgId), eq(journalEntries.id, journalLines.journalEntryId)),
    )
    .innerJoin(
      chartOfAccounts,
      and(eq(chartOfAccounts.orgId, journalLines.orgId), eq(chartOfAccounts.id, journalLines.accountId)),
    )
    .where(
      and(
        eq(journalLineReconcileState.orgId, orgId),
        eq(chartOfAccounts.accountType, 'asset_receivable'),
        eq(journalEntries.status, 'posted'),
        isNull(journalEntries.deletedAt),
        or(eq(journalLines.partnerId, partner.id), eq(journalLines.partnerId, customerId)),
      ),
    )
  const openReceivableHalalas = Math.max(0, Number(open?.total ?? 0))
  const creditLimitHalalas = partner.limit === null ? null : Number(partner.limit)
  return {
    eligible: true,
    creditLimitHalalas,
    openReceivableHalalas,
    exceeded: creditLimitHalalas !== null && openReceivableHalalas > creditLimitHalalas,
    partnerName: partner.name,
    partnerNameAr: partner.nameAr,
  }
}
