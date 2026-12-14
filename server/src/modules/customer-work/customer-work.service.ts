/** The rules behind the customer's own view of work on their car (Phase 7,
 *  customer side): the open job cards with their approval, pickup and
 *  invoices, reopening the approval page, and the refused online payment.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `customer-work.repository.ts`. The route has already checked the
 *  `portalcustomer:v` grant and the `self` scope and passes the customer id it
 *  resolved; the "why" is written at the top of `routes/customer-work.ts`.
 *
 *  Asking the payment provider for a charge is not done inside a database
 *  transaction: `startOnlinePayment` takes the invoice the route already read.
 */
import type { CustomerWorkCard, CustomerWorkInvoice, CustomerWorkPickup, CustomerWorkResponse } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, externalDependencyUnavailable, notFound } from '../../http/errors'
import { GovAccessNotConfigured } from '../../gov/ports/document-verifier'
import { onlinePaymentProvider } from '../../gov/ports/online-payment'
import { issueLink, type IssuedLink } from '../../services/approval-link-service'
import { latestGatePasses, pickupOf } from '../../services/customer-gate-pass'
import * as repo from './customer-work.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Pickup is a question only from these stages on. */
const PICKUP_STAGES: readonly string[] = ['delivery', 'invoiced']

/** The balance is `total − paid − credit applied`, floored at zero, computed
 *  from the invoice's own columns. The browser adds nothing. */
function balanceOf(row: {
  totalHalalas: number
  paidHalalas: number
  creditAppliedHalalas: number
}): number {
  return Math.max(0, row.totalHalalas - row.paidHalalas - row.creditAppliedHalalas)
}

/* ─────────────────────────────────────────────────────────────── cards */

export async function workCards(tx: Tx, principal: Principal, customerId: string): Promise<CustomerWorkResponse> {
  const jobs = await repo.openJobCards(tx, customerId)
  if (jobs.length === 0) return { cards: [] }
  const jobIds = jobs.map((job) => job.id)

  const openLinks = await repo.openApprovalLinks(tx, jobIds, customerId)
  const passes = await latestGatePasses(tx, jobIds)
  const invoiceRows = await repo.visibleInvoicesForJobs(tx, jobIds, customerId)

  const now = Date.now()
  const cards: CustomerWorkCard[] = []
  for (const job of jobs) {
    const link = job.stage === 'estimate' ? openLinks.find((l) => l.jobCardId === job.id) : undefined
    const jobInvoices: CustomerWorkInvoice[] = invoiceRows
      .filter((invoice) => invoice.jobCardId === job.id)
      .map((invoice) => ({
        id: invoice.id,
        code: invoice.code,
        status: invoice.status,
        totalHalalas: invoice.totalHalalas,
        paidHalalas: invoice.paidHalalas,
        balanceHalalas: balanceOf(invoice),
      }))

    const pickup: CustomerWorkPickup = PICKUP_STAGES.includes(job.stage)
      ? await pickupOf(tx, principal.orgId, job.id, passes.get(job.id), now)
      : { state: 'not_applicable', code: null, expiresAt: null, usedAt: null, reason: null }

    cards.push({
      jobCardId: job.id,
      code: job.code,
      vehicleLabel: job.vehicleLabel,
      stage: job.stage,
      approval: link
        ? {
            estimateId: link.estimateId,
            estimateCode: link.estimateCode,
            linkExpiresAt: new Date(link.expiresAt).toISOString(),
          }
        : null,
      pickup,
      invoices: jobInvoices,
    })
  }
  return { cards }
}

/* ─────────────────────────────────────────────────────── approval link */

/** A fresh link that supersedes the SMS one — only while an open link
 *  already exists on the customer's own estimate at the `estimate` stage. */
export async function reissueApprovalLink(
  tx: Tx,
  principal: Principal,
  customerId: string,
  jobCardId: string,
  meta: AuditMeta = {},
): Promise<IssuedLink> {
  const job = await repo.findJobCard(tx, jobCardId, customerId)
  if (!job) throw notFound('Job card')
  if (job.stage !== 'estimate') throw conflict('This job is not waiting for an estimate approval.')

  const open = await repo.latestOpenApprovalLink(tx, job.id, customerId)
  if (!open) throw conflict('There is no estimate waiting for your approval on this job.')

  const link = await issueLink(tx, principal, open.estimateId)
  await writeAudit(tx, {
    actor: principal,
    action: 'issue',
    entity: 'approval_link',
    entityId: link.id,
    after: { estimateId: open.estimateId, estimateVersion: link.estimateVersion, source: 'customer_app' },
    ...meta,
  })
  return link
}

/* ──────────────────────────────────────────────────────── paying online */

export type PayableInvoice = NonNullable<Awaited<ReturnType<typeof repo.findVisibleInvoice>>>

export function payableInvoice(tx: Tx, customerId: string, invoiceId: string): Promise<PayableInvoice | undefined> {
  return repo.findVisibleInvoice(tx, invoiceId, customerId)
}

/** Paying online is not a capability: there is no provider, so this answers
 *  through the `OnlinePaymentProvider` port with an explicit refusal. Runs
 *  outside any transaction. */
export async function startOnlinePayment(
  invoice: PayableInvoice | undefined,
  customerId: string,
): Promise<{ redirectUrl: string }> {
  if (!invoice) throw notFound('Invoice')
  const balance = balanceOf(invoice)
  if (balance === 0) throw conflict('This invoice has no balance to pay.')

  try {
    const provider = onlinePaymentProvider()
    const session = await provider.createCharge({
      invoiceId: invoice.id,
      invoiceCode: invoice.code,
      customerId,
      amountHalalas: balance,
    })
    return { redirectUrl: session.redirectUrl }
  } catch (cause) {
    if (cause instanceof GovAccessNotConfigured) {
      throw externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
    }
    throw cause
  }
}
